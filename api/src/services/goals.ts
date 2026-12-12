/** Goals: on-chain state + DB history + live prices -> coach plan -> API shapes. */
import type { Address } from '@solana/kit'
import { planGoal, type CoachPlan, type GoalState, type PickState } from '../coach/engine'
import { optionLabel } from '../coach/message'
import { simplePrices, type Price } from '../coingecko/client'
import { sql } from '../db'
import { explorerAddress, fetchAccounts, globals } from '../solana/chain'
import { growPda, safePda } from '../solana/pdas'
import { decodeGoal, tokenAccountAmount, type GoalAccount } from '../solana/program'
import { baseToUsd, tokensToWhole } from '../solana/units'
import type { GoalDetailDto, GoalSummaryDto, OptionDto, PickDto } from '../types'
import { mirrorByMint } from './mirrors'

export const ATTRIBUTION = { text: 'Data provided by CoinGecko', url: 'https://www.coingecko.com/en/api' } as const

export interface ChainPick {
  mint: Address
  grow: Address
  mirror: Address
  coingeckoId: string
  decimals: number
  amount: bigint
}

export interface ChainGoal {
  address: Address
  account: GoalAccount
  safe: Address
  safeAmount: bigint
  picks: ChainPick[]
}

/** Reads goals, their Safe balances and every Grow balance in two RPC calls. */
export async function readChainGoals(addresses: Address[]): Promise<Map<string, ChainGoal | null>> {
  const g = await globals()
  const out = new Map<string, ChainGoal | null>()
  if (addresses.length === 0) return out
  const safes = await Promise.all(addresses.map((a) => safePda(g.program, a)))
  const accs = await fetchAccounts([...addresses, ...safes])

  const partial: { address: Address; account: GoalAccount; safe: Address; safeAmount: bigint }[] = []
  addresses.forEach((address, i) => {
    const raw = accs[i]
    const safeRaw = accs[addresses.length + i]
    if (!raw) {
      out.set(address, null)
      return
    }
    partial.push({ address, account: decodeGoal(raw), safe: safes[i]!, safeAmount: safeRaw ? tokenAccountAmount(safeRaw) : 0n })
  })

  const growKeys: { goal: string; mint: Address; grow: Address }[] = []
  for (const p of partial) {
    for (const mint of p.account.picks) growKeys.push({ goal: p.address, mint, grow: await growPda(g.program, p.address, mint) })
  }
  const growAccs = await fetchAccounts(growKeys.map((k) => k.grow))

  for (const p of partial) {
    const picks: ChainPick[] = []
    for (let i = 0; i < growKeys.length; i++) {
      const k = growKeys[i]!
      if (k.goal !== p.address) continue
      const m = await mirrorByMint(k.mint)
      if (!m) continue // unknown mirror: can't price it
      const raw = growAccs[i]
      picks.push({ mint: k.mint, grow: k.grow, mirror: m.mirror, coingeckoId: m.coingeckoId, decimals: m.decimals, amount: raw ? tokenAccountAmount(raw) : 0n })
    }
    out.set(p.address, { ...p, picks })
  }
  return out
}

interface GoalRow {
  id: string
  owner: string
  name: string
  start_usd: string
  created_at: Date
}

interface PickRow {
  goal_id: string
  coingecko_id: string
  symbol: string
  name: string
  image: string | null
  risk: string | null
  last_liquidity_usd: string | null
}

export interface Valued {
  row: GoalRow
  chain: ChainGoal
  state: GoalState
  plan: CoachPlan
  pickMeta: Map<string, PickRow>
  prices: Map<string, Price>
  pricesAt: number
  pricesStale: boolean
}

/** Value goals with live prices and run the coach plan. Extra per-pick signals can be merged in. */
export async function valueGoals(
  rows: GoalRow[],
  extra?: Map<string, Partial<PickState>>,
  now = new Date(),
): Promise<Valued[]> {
  if (rows.length === 0) return []
  const chain = await readChainGoals(rows.map((r) => r.id as Address))
  const pickRows = await sql()<PickRow[]>`select * from goal_picks where goal_id in ${sql()(rows.map((r) => r.id))}`
  const ids = [...new Set([...chain.values()].flatMap((c) => c?.picks.map((p) => p.coingeckoId) ?? []))]
  const { prices, at, stale } = ids.length ? await simplePrices(ids) : { prices: new Map<string, Price>(), at: Date.now(), stale: false }

  const out: Valued[] = []
  for (const row of rows) {
    const c = chain.get(row.id)
    if (!c) continue
    const meta = new Map(pickRows.filter((p) => p.goal_id === row.id).map((p) => [p.coingecko_id, p]))
    const picks: PickState[] = c.picks.map((p) => {
      const price = prices.get(p.coingeckoId)
      const m = meta.get(p.coingeckoId)
      return {
        coingeckoId: p.coingeckoId,
        symbol: m?.symbol ?? p.coingeckoId,
        amount: tokensToWhole(p.amount, p.decimals),
        price: price?.usd ?? 0,
        change24hPct: price?.change24hPct ?? null,
        prevLiquidityUsd: m?.last_liquidity_usd != null ? Number(m.last_liquidity_usd) : null,
        risk: (m?.risk as PickState['risk']) ?? undefined,
        ...(extra?.get(p.coingeckoId) ?? {}),
      }
    })
    const a = c.account
    const state: GoalState = {
      id: row.id,
      name: a.name,
      targetUsd: baseToUsd(a.target),
      startUsd: Number(row.start_usd),
      createdAt: new Date(Number(a.createdAt) * 1000),
      deadline: new Date(Number(a.deadline) * 1000),
      autoClinch: a.autoClinch,
      status: a.status,
      safeUsd: baseToUsd(c.safeAmount),
      picks,
    }
    out.push({ row, chain: c, state, plan: planGoal(state, now), pickMeta: meta, prices, pricesAt: at, pricesStale: stale })
  }
  return out
}

export function optionDto(o: CoachPlan['options'][number]): OptionDto {
  const base = { kind: o.kind, label: optionLabel(o) }
  switch (o.kind) {
    case 'clinch':
      return base
    case 'top_up':
      return { ...base, amountUsd: o.amountUsd }
    case 'extend_date':
      return { ...base, newDeadline: o.newDeadline.toISOString(), addedDays: o.addedDays }
    case 'move_to_safe':
      return { ...base, amountUsd: o.amountUsd, reason: o.reason, from: o.from }
  }
}

export function summaryDto(v: Valued): GoalSummaryDto {
  const { state: s, plan: p, chain } = v
  return {
    id: v.row.id,
    name: s.name,
    targetUsd: s.targetUsd,
    deadline: s.deadline.toISOString(),
    daysLeft: p.daysLeft,
    status: s.status,
    health: p.status,
    totalUsd: p.totalUsd,
    safeUsd: p.safeUsd,
    growUsd: p.growUsd,
    expectedUsd: p.expectedUsd,
    gapUsd: s.status === 'active' ? Math.max(0, p.gapUsd) : 0,
    progressPct: s.targetUsd > 0 ? Math.min(100, (p.totalUsd / s.targetUsd) * 100) : 0,
    autoClinch: s.autoClinch,
    clinchedAt: chain.account.clinchedAt > 0n ? new Date(Number(chain.account.clinchedAt) * 1000).toISOString() : null,
  }
}

export async function detailDto(v: Valued): Promise<GoalDetailDto> {
  const [msg] = await sql()<{ title: string; message: string; at: Date; kind: string }[]>`
    select title, message, at, kind from suggestions where goal_id = ${v.row.id} order by at desc limit 1`
  const hist = await sql()<{ at: Date; total_usd: string; expected_usd: string }[]>`
    select at, total_usd, expected_usd from (
      select at, total_usd, expected_usd from snapshots where goal_id = ${v.row.id} order by at desc limit 60
    ) t order by at asc`
  const picks: PickDto[] = v.state.picks.map((p) => {
    const m = v.pickMeta.get(p.coingeckoId)
    return {
      coingeckoId: p.coingeckoId,
      symbol: p.symbol,
      name: m?.name ?? p.coingeckoId,
      image: m?.image ?? null,
      amount: p.amount,
      price: p.price,
      valueUsd: p.amount * p.price,
      change24hPct: p.change24hPct,
      risk: (m?.risk as PickDto['risk']) ?? null,
    }
  })
  return {
    ...summaryDto(v),
    picks,
    growPct: v.plan.growPct,
    growCapPct: v.plan.growCapPct,
    options: v.state.status === 'withdrawn' ? [] : v.plan.options.map(optionDto),
    message: msg ? { title: msg.title, body: msg.message, at: msg.at.toISOString(), kind: msg.kind } : null,
    pricesAt: new Date(v.pricesAt).toISOString(),
    pricesStale: v.pricesStale,
    history: hist.map((h) => ({ at: h.at.toISOString(), totalUsd: Number(h.total_usd), expectedUsd: Number(h.expected_usd) })),
    explorerUrl: explorerAddress(v.row.id),
    attribution: ATTRIBUTION,
  }
}

/** Last 20 snapshot totals per goal, oldest first, in one query. */
export async function sparksFor(ids: string[]): Promise<Map<string, number[]>> {
  const out = new Map<string, number[]>()
  if (ids.length === 0) return out
  const rows = await sql()<{ goal_id: string; total_usd: string }[]>`
    select goal_id, total_usd from (
      select goal_id, total_usd, at, row_number() over (partition by goal_id order by at desc) as n
      from snapshots where goal_id in ${sql()(ids)}
    ) t where n <= 20 order by goal_id, at asc`
  for (const r of rows) {
    const list = out.get(r.goal_id) ?? []
    list.push(Number(r.total_usd))
    out.set(r.goal_id, list)
  }
  return out
}

export async function goalRowsFor(owner: string): Promise<GoalRow[]> {
  return sql()<GoalRow[]>`select id, owner, name, start_usd, created_at from goals where owner = ${owner} and status <> 'closed' order by created_at desc`
}

export async function goalRow(id: string): Promise<GoalRow | null> {
  const [r] = await sql()<GoalRow[]>`select id, owner, name, start_usd, created_at from goals where id = ${id}`
  return r ?? null
}
