/**
 * The coach worker. Every 15 minutes (and right after each transaction):
 * value each goal, snapshot it, decide what to say, push if it matters,
 * and auto-clinch when a goal with auto-clinch on reaches its target.
 */
import { readProfile } from './profile'
import type { Address } from '@solana/kit'
import type { PickState } from '../coach/engine'
import { groqWording, templateMessage, type Message } from '../coach/message'
import { dangerSignals } from '../coingecko/tokens'
import { sql } from '../db'
import { env } from '../env'
import { canPush, lastPushAt, sendPush, type PushKind } from '../push'
import { sendAsAuthority } from '../solana/chain'
import { optionDto, readChainGoals, valueGoals, type Valued } from './goals'
import { clinchInstruction, recordTx } from './txbuilder'

const clinchFailures = new Map<string, number>()
let running = false

interface Row {
  id: string
  owner: string
  name: string
  start_usd: string
  created_at: Date
}

/** Run the coach for all live goals, or just one. */
export async function runCoach(onlyGoalId?: string): Promise<{ goals: number; pushes: number; clinched: number }> {
  if (!onlyGoalId && running) return { goals: 0, pushes: 0, clinched: 0 }
  if (!onlyGoalId) running = true
  try {
    const rows = onlyGoalId
      ? await sql()<Row[]>`select id, owner, name, start_usd, created_at from goals where id = ${onlyGoalId}`
      : await sql()<Row[]>`select id, owner, name, start_usd, created_at from goals where status in ('active', 'clinched')`
    if (rows.length === 0) return { goals: 0, pushes: 0, clinched: 0 }

    // Danger signals per distinct pick (cached in the CoinGecko client).
    const pickIds = await sql()<{ coingecko_id: string }[]>`select distinct coingecko_id from goal_picks where goal_id in ${sql()(rows.map((r) => r.id))}`
    const extra = new Map<string, Partial<PickState>>()
    await Promise.all(
      pickIds.map(async ({ coingecko_id }) => {
        const s = await dangerSignals(coingecko_id)
        extra.set(coingecko_id, { liquidityUsd: s.liquidityUsd, sells1hUsd: s.sells1hUsd, buys1hUsd: s.buys1hUsd })
      }),
    )

    const valued = await valueGoals(rows, extra)
    let pushes = 0
    let clinched = 0
    for (const v of valued) {
      try {
        const r = await coachOne(v)
        pushes += r.pushed ? 1 : 0
        clinched += r.clinched ? 1 : 0
      } catch (e) {
        console.error('coach failed for', v.row.id, e)
      }
    }
    return { goals: valued.length, pushes, clinched }
  } finally {
    if (!onlyGoalId) running = false
  }
}

async function coachOne(v: Valued): Promise<{ pushed: boolean; clinched: boolean }> {
  const { plan, state, row } = v
  const goalId = row.id

  // Keep DB status in step with the chain.
  await sql()`update goals set status = ${state.status}, last_status = ${plan.status},
    auto_clinch = ${state.autoClinch}, deadline = ${state.deadline} where id = ${goalId} and status <> 'closed'`
  if (state.status === 'withdrawn') return { pushed: false, clinched: false }

  // Snapshot for the progress chart.
  await sql()`insert into snapshots (goal_id, safe_usd, grow_usd, total_usd, expected_usd, status)
    values (${goalId}, ${plan.safeUsd}, ${plan.growUsd}, ${plan.totalUsd}, ${plan.expectedUsd}, ${plan.status})`

  // Remember liquidity for next run's drop check.
  for (const p of state.picks) {
    if (p.liquidityUsd != null) {
      await sql()`update goal_picks set last_liquidity_usd = ${p.liquidityUsd} where goal_id = ${goalId} and coingecko_id = ${p.coingeckoId}`
    }
  }

  // ---- Clinch
  if (plan.shouldClinch) {
    if (state.autoClinch) {
      const ok = await autoClinch(v)
      if (ok) return { pushed: true, clinched: true }
      const fails = clinchFailures.get(goalId) ?? 0
      if (fails >= 3) {
        const pushed = await say(v, 'clinch_failed', {
          title: 'You hit your goal',
          body: `${state.name} reached its target. Tap to clinch your goal.`,
          facts: [],
        })
        return { pushed, clinched: false }
      }
      return { pushed: false, clinched: false }
    }
    if (!(await saidRecently(goalId, 'hit_goal', 6))) {
      return { pushed: await say(v, 'hit_goal', templateMessage(state.name, plan)), clinched: false }
    }
    return { pushed: false, clinched: false }
  }

  // ---- Danger (skip if prices are stale: don't alert on old data)
  if (plan.dangers.length > 0 && !v.pricesStale) {
    const key = `danger:${plan.dangers.map((d) => d.coingeckoId).sort().join(',')}`
    if (!(await saidRecently(goalId, key, 24))) {
      return { pushed: await say(v, 'danger', templateMessage(state.name, plan), key), clinched: false }
    }
  }

  if (state.status !== 'active') return { pushed: false, clinched: false }

  // ---- Behind
  if (plan.status !== 'green') {
    return { pushed: await say(v, 'behind', templateMessage(state.name, plan)), clinched: false }
  }

  // ---- Safety schedule
  if (plan.options.some((o) => o.kind === 'move_to_safe' && o.reason === 'schedule')) {
    if (!(await saidRecently(goalId, 'schedule', 24))) {
      return { pushed: await say(v, 'schedule', templateMessage(state.name, plan)), clinched: false }
    }
    return { pushed: false, clinched: false }
  }

  // ---- On track: update the in-app note only.
  await say(v, 'on_track', templateMessage(state.name, plan))
  return { pushed: false, clinched: false }
}

async function autoClinch(v: Valued): Promise<boolean> {
  const goalId = v.row.id
  try {
    // Re-read the chain right before clinching.
    const c = (await readChainGoals([goalId as Address])).get(goalId)
    if (!c || c.account.status !== 'active' || !c.account.autoClinch) return false
    const { ix } = await clinchInstruction(c, false)
    const sig = await sendAsAuthority([ix], { computeUnits: 400_000 })
    clinchFailures.delete(goalId)
    await recordTx(sig, goalId, v.row.owner, 'clinch', 'confirmed', { summary: 'Auto-clinched', auto: true })

    // Value it again for the message (Safe now holds the target).
    const [after] = await valueGoals([v.row])
    const safe = after ? Math.min(after.plan.safeUsd, after.state.targetUsd) : v.state.targetUsd
    const grow = after ? after.plan.growUsd + Math.max(0, after.plan.safeUsd - after.state.targetUsd) : 0
    await sql()`update goals set status = 'clinched', clinched_at = now() where id = ${goalId}`
    await say(after ?? v, 'clinched', templateMessage(v.state.name, (after ?? v).plan, { clinched: true, clinchedSafeUsd: safe, clinchedGrowUsd: grow }))
    return true
  } catch (e) {
    // "Price falls before clinch lands": the program rejects it (BelowTarget). Retry next run.
    clinchFailures.set(goalId, (clinchFailures.get(goalId) ?? 0) + 1)
    console.warn('auto-clinch failed', goalId, e instanceof Error ? e.message : e)
    return false
  }
}

async function saidRecently(goalId: string, kind: string, hours: number): Promise<boolean> {
  const r = await sql()`select 1 from suggestions where goal_id = ${goalId} and kind = ${kind}
    and at > now() - make_interval(hours => ${hours}) limit 1`
  return r.length > 0
}

const wording = () => groqWording(env().GROQ_API_KEY, env().GROQ_MODEL)

/** Store the message; push it if the kind and timing allow. Returns whether a push went out. */
async function say(v: Valued, kind: PushKind, m: Message, storeKind: string = kind): Promise<boolean> {
  const goalId = v.row.id
  const [last] = await sql()<{ message: string; kind: string }[]>`select message, kind from suggestions where goal_id = ${goalId} order by at desc limit 1`
  const options = v.plan.options.map(optionDto)

  const wantPush = canPush(kind, await lastPushAt(goalId))
  // Don't repeat the same in-app note every 15 minutes.
  if (!wantPush && last && last.kind === storeKind) {
    await sql()`update suggestions set message = ${m.body}, at = now() where id = (select id from suggestions where goal_id = ${goalId} order by at desc limit 1)`
    return false
  }

  const person = wantPush ? (await readProfile(v.row.owner)).name : null
  const body = wantPush ? ((await wording().reword(m, v.state.name, person)) ?? m.body) : m.body
  let pushed = false
  if (wantPush) {
    pushed = await sendPush(v.row.owner, m.title, body, { goalId, screen: kind === 'clinched' ? 'clinched' : 'goal' })
  }
  await sql()`insert into suggestions (goal_id, kind, options_json, title, message, pushed)
    values (${goalId}, ${storeKind}, ${sql().json(options as never)}, ${m.title}, ${body}, ${pushed})`
  return pushed
}
