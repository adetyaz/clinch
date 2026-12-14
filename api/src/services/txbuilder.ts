/**
 * Builds every user transaction. The backend pays fees and rent and, for
 * priced moves, co-signs the CoinGecko price. The wallet adds the owner's
 * signature; /tx/send checks the message is unchanged, then sends.
 */
import type { Address, Base64EncodedWireTransaction, Instruction } from '@solana/kit'
import { simplePrices } from '../coingecko/client'
import { coin } from '../coingecko/client'
import { riskLabel } from '../coach/risk'
import { sql } from '../db'
import {
  authority,
  buildPartial,
  ChainTxError,
  explorerTx,
  finalizeUserTx,
  globals,
  newBuildId,
  programErrorName,
  readConfig,
  sendWire,
  simulate,
  type Built,
  type SimResult,
} from '../solana/chain'
import { ataAddress, faucetPda, goalPda, growPda, safePda } from '../solana/pdas'
import {
  clinchIx,
  closeGoalIx,
  createGoalIx,
  depositIx,
  extendDeadlineIx,
  faucetIx,
  rebalanceIx,
  setAutoClinchIx,
  withdrawIx,
} from '../solana/program'
import { priceToScaled, tokensForUsdcCeil, tokensToUsdc, usdcToTokens, usdToBase } from '../solana/units'
import type { BuildRequest, BuildResponse, SendResponse } from '../types'
import { ensureMirror, mirrorById } from './mirrors'
import { readChainGoals, type ChainGoal } from './goals'

export class UserError extends Error {
  constructor(
    message: string,
    readonly status = 400,
    readonly code?: string,
  ) {
    super(message)
  }
}

/** Program rejects prices older than 120 s; leave room for the wallet. */
const PRICE_VALID_MS = 105_000
const MAX_BUYS_PER_TX = 3

interface PendingTx extends Built {
  kind: string
  summary: string
  /** Dollars this transaction moves, for the activity list. */
  amountUsd?: number
}

interface PendingBuild {
  wallet: string
  goalId?: string
  txs: PendingTx[]
  expiresAt: number
  createdAt: number
  /** Runs once every tx in the build is confirmed. */
  onConfirmed?: (signatures: string[]) => Promise<void>
}

const builds = new Map<string, PendingBuild>()

function gc() {
  const now = Date.now()
  for (const [k, b] of builds) if (now - b.createdAt > 10 * 60_000) builds.delete(k)
}

async function freshPrices(ids: string[]) {
  if (ids.length === 0) return { prices: new Map<string, { usd: number }>(), at: Date.now() }
  const r = await simplePrices(ids)
  if (r.stale || Date.now() - r.at > 30_000) {
    // Force a refetch for anything older than 30 s: priced moves need fresh quotes.
    const again = await simplePrices(ids)
    if (again.stale) throw new UserError("Can't get a live price right now. Your money is safe. Try again shortly.", 503, 'no_price')
    return again
  }
  return r
}

async function ownGoal(wallet: string, goalId: string): Promise<ChainGoal> {
  const c = (await readChainGoals([goalId as Address])).get(goalId)
  if (!c) throw new UserError('Goal not found', 404)
  if (c.account.owner !== wallet) throw new UserError('Not your goal', 403)
  return c
}

/** Sell instruction amounts for a "move to Safe" request. */
function sellAmount(p: { amount: bigint; decimals: number }, price: bigint, usd?: number, all?: boolean): bigint {
  if (all || usd == null) return p.amount
  const tokens = tokensForUsdcCeil(usdToBase(usd), price, p.decimals)
  return tokens >= p.amount ? p.amount : tokens
}

export async function build(wallet: string, req: BuildRequest): Promise<BuildResponse> {
  gc()
  const g = await globals()
  const pa = await authority()
  const owner = wallet as Address
  const ownerUsdc = await ataAddress(owner, g.usdcMint)
  const txs: PendingTx[] = []
  let expiresAt = Date.now() + 5 * 60_000
  let goalId: string | undefined
  let onConfirmed: PendingBuild['onConfirmed']
  let summary = ''

  const push = async (ixs: Instruction[], kind: string, desc: string, cu?: number, amountUsd?: number) => {
    txs.push({ ...(await buildPartial(ixs, desc, { computeUnits: cu })), kind, summary: desc, amountUsd })
  }

  /** Rebalance instructions for a set of buys/sells, chunked into transactions. */
  const rebalances = async (
    goal: Address,
    rentReceiver: Address,
    moves: { coingeckoId: string; side: 'buy' | 'sell'; amount: bigint; price: bigint; usd: number }[],
    priceTs: bigint,
    kind: string,
    describe: (n: number) => string,
  ) => {
    const safe = await safePda(g.program, goal)
    const ixs: Instruction[] = []
    for (const m of moves) {
      const mirror = await mirrorById(m.coingeckoId)
      if (!mirror) throw new UserError(`Unknown token ${m.coingeckoId}`)
      ixs.push(
        rebalanceIx({
          program: g.program,
          owner,
          priceAuthority: pa.address,
          payer: pa.address,
          config: g.config,
          goal,
          usdcMint: g.usdcMint,
          safe,
          mirror: mirror.mirror,
          mirrorMint: mirror.mint,
          grow: await growPda(g.program, goal, mirror.mint),
          mintAuthority: g.mintAuthority,
          rentReceiver,
          side: m.side,
          amount: m.amount,
          price: m.price,
          priceTs,
        }),
      )
    }
    for (let i = 0; i < ixs.length; i += MAX_BUYS_PER_TX) {
      const chunk = ixs.slice(i, i + MAX_BUYS_PER_TX)
      const usd = moves.slice(i, i + MAX_BUYS_PER_TX).reduce((s, m) => s + m.usd, 0)
      await push(chunk, kind, describe(chunk.length), 200_000 * chunk.length, usd)
    }
  }

  switch (req.kind) {
    case 'faucet': {
      const cfg = await readConfig()
      await push(
        [
          faucetIx({
            program: g.program,
            user: owner,
            payer: pa.address,
            config: g.config,
            usdcMint: g.usdcMint,
            mintAuthority: g.mintAuthority,
            userUsdc: ownerUsdc,
            faucetRecord: await faucetPda(g.program, owner),
          }),
        ],
        'faucet',
        'Claimed test USDC',
        undefined,
        cfg ? Number(cfg.faucetAmount) / 1e6 : undefined,
      )
      summary = 'Get test USDC'
      break
    }

    case 'create_goal': {
      const name = req.name.trim()
      if (!name || name.length > 32) throw new UserError('Name must be 1 to 32 characters')
      if (!(req.targetUsd >= 10)) throw new UserError('Enter an amount above $10')
      const deadline = new Date(req.deadline)
      if (!(deadline.getTime() > Date.now() + 6 * 86_400_000)) throw new UserError('Pick a date at least 7 days away')
      if (!(req.depositUsd > 0)) throw new UserError('Enter a starting deposit')
      if (req.picks.length > 5) throw new UserError('Up to 5 picks per goal.')
      const growTotal = req.picks.reduce((s, p) => s + p.usd, 0)
      if (growTotal > req.depositUsd + 0.001) throw new UserError('Grow is bigger than the deposit')

      const onchainId = BigInt(Date.now())
      const goal = await goalPda(g.program, owner, onchainId)
      const safe = await safePda(g.program, goal)
      goalId = goal

      await push(
        [
          createGoalIx({
            program: g.program,
            owner,
            payer: pa.address,
            config: g.config,
            goal,
            usdcMint: g.usdcMint,
            safe,
            goalId: onchainId,
            name,
            target: usdToBase(req.targetUsd),
            deadline: BigInt(Math.floor(deadline.getTime() / 1000)),
            autoClinch: req.autoClinch,
          }),
          depositIx({ program: g.program, owner, config: g.config, goal, usdcMint: g.usdcMint, ownerUsdc, safe, amount: usdToBase(req.depositUsd) }),
        ],
        'create_goal',
        `Created ${name} with ${fmt(req.depositUsd)}`,
        undefined,
        req.depositUsd,
      )

      const picks = req.picks.filter((p) => p.usd >= 0.01)
      let meta: { id: string; symbol: string; name: string; image: string | null; risk: string }[] = []
      if (picks.length) {
        const { prices, at } = await freshPrices(picks.map((p) => p.coingeckoId))
        expiresAt = at + PRICE_VALID_MS
        const moves = []
        for (const p of picks) {
          const pr = prices.get(p.coingeckoId)
          if (!pr) throw new UserError(`No CoinGecko price for ${p.coingeckoId}`)
          await ensureMirror(p.coingeckoId, pr.usd)
          moves.push({ coingeckoId: p.coingeckoId, side: 'buy' as const, amount: usdToBase(p.usd), price: priceToScaled(pr.usd), usd: p.usd })
        }
        await rebalances(goal, pa.address, moves, BigInt(Math.floor(at / 1000)), 'buy', (n) => `Bought ${n} Grow pick${n > 1 ? 's' : ''}`)
        meta = await Promise.all(picks.map((p) => pickMeta(p.coingeckoId)))
      }

      summary = `Create ${name}`
      onConfirmed = async () => {
        await sql()`insert into users (wallet) values (${wallet}) on conflict do nothing`
        await sql()`insert into goals (id, owner, onchain_goal_id, name, target_usd, start_usd, deadline, auto_clinch)
          values (${goal}, ${wallet}, ${onchainId.toString()}, ${name}, ${req.targetUsd}, ${req.depositUsd}, ${deadline}, ${req.autoClinch})
          on conflict (id) do nothing`
        for (const m of meta) {
          const mirror = await mirrorById(m.id)
          await sql()`insert into goal_picks (goal_id, coingecko_id, symbol, name, image, mirror_mint, risk)
            values (${goal}, ${m.id}, ${m.symbol}, ${m.name}, ${m.image}, ${mirror?.mint ?? null}, ${m.risk})
            on conflict (goal_id, coingecko_id) do nothing`
        }
      }
      break
    }

    case 'deposit': {
      const c = await ownGoal(wallet, req.goalId)
      if (c.account.status === 'withdrawn') throw new UserError('This goal has been withdrawn')
      if (!(req.usd > 0)) throw new UserError('Enter an amount')
      goalId = req.goalId
      await push(
        [depositIx({ program: g.program, owner, config: g.config, goal: c.address, usdcMint: g.usdcMint, ownerUsdc, safe: c.safe, amount: usdToBase(req.usd) })],
        'deposit',
        `Topped up ${fmt(req.usd)}`,
        undefined,
        req.usd,
      )
      summary = `Top up ${fmt(req.usd)}`
      break
    }

    case 'buy': {
      const c = await ownGoal(wallet, req.goalId)
      if (c.account.status === 'withdrawn') throw new UserError('This goal has been withdrawn')
      if (!req.picks.length || req.picks.some((p) => !(p.usd >= 0.01))) throw new UserError('Enter an amount')
      goalId = req.goalId
      const { prices, at } = await freshPrices(req.picks.map((p) => p.coingeckoId))
      expiresAt = at + PRICE_VALID_MS
      const current = new Set(c.picks.map((p) => p.coingeckoId))
      if (new Set([...current, ...req.picks.map((p) => p.coingeckoId)]).size > 5) throw new UserError('Up to 5 picks per goal.')
      const moves = []
      for (const p of req.picks) {
        const pr = prices.get(p.coingeckoId)
        if (!pr) throw new UserError(`No CoinGecko price for ${p.coingeckoId}`)
        await ensureMirror(p.coingeckoId, pr.usd)
        moves.push({ coingeckoId: p.coingeckoId, side: 'buy' as const, amount: usdToBase(p.usd), price: priceToScaled(pr.usd), usd: p.usd })
      }
      const spend = moves.reduce((s, m) => s + m.amount, 0n)
      if (spend > c.safeAmount) throw new UserError('Not enough in Safe for that.')
      if (c.account.status === 'clinched' && c.safeAmount - spend < c.account.target)
        throw new UserError('A clinched goal keeps its target in Safe. Only the extra above it can go into Grow.')
      await rebalances(c.address, c.account.rentPayer, moves, BigInt(Math.floor(at / 1000)), 'buy', (n) => `Bought ${n} Grow pick${n > 1 ? 's' : ''}`)
      const meta = await Promise.all(req.picks.filter((p) => !current.has(p.coingeckoId)).map((p) => pickMeta(p.coingeckoId)))
      onConfirmed = async () => {
        for (const m of meta) {
          const mirror = await mirrorById(m.id)
          await sql()`insert into goal_picks (goal_id, coingecko_id, symbol, name, image, mirror_mint, risk)
            values (${c.address}, ${m.id}, ${m.symbol}, ${m.name}, ${m.image}, ${mirror?.mint ?? null}, ${m.risk})
            on conflict (goal_id, coingecko_id) do nothing`
        }
      }
      summary = 'Buy into Grow'
      break
    }

    case 'move_to_safe': {
      const c = await ownGoal(wallet, req.goalId)
      goalId = req.goalId
      const { prices, at } = await freshPrices(req.from.map((f) => f.coingeckoId))
      expiresAt = at + PRICE_VALID_MS
      const moves = []
      let totalUsdc = 0n
      const names: string[] = []
      for (const f of req.from) {
        const p = c.picks.find((x) => x.coingeckoId === f.coingeckoId)
        if (!p || p.amount === 0n) continue
        const pr = prices.get(f.coingeckoId)
        if (!pr) throw new UserError(`No CoinGecko price for ${f.coingeckoId}`)
        const price = priceToScaled(pr.usd)
        const amount = sellAmount(p, price, f.usd, f.all)
        if (amount === 0n) continue
        const usdc = tokensToUsdc(amount, price, p.decimals)
        totalUsdc += usdc
        moves.push({ coingeckoId: f.coingeckoId, side: 'sell' as const, amount, price, usd: Number(usdc) / 1e6 })
        names.push(f.coingeckoId)
      }
      if (moves.length === 0) throw new UserError('Nothing to move')
      const usd = Number(totalUsdc) / 1e6
      const symbols = await symbolsFor(c.address, names)
      const desc = `Moved ${fmt(usd)} from ${symbols.join(', ')} to Safe`
      await rebalances(c.address, c.account.rentPayer, moves, BigInt(Math.floor(at / 1000)), 'sell', () => desc)
      summary = desc
      break
    }

    case 'clinch': {
      const c = await ownGoal(wallet, req.goalId)
      if (c.account.status !== 'active') throw new UserError('This goal is already clinched')
      goalId = req.goalId
      const ix = await clinchInstruction(c, true)
      expiresAt = ix.at + PRICE_VALID_MS
      await push([ix.ix], 'clinch', 'Clinched the goal', 400_000)
      summary = 'Clinch'
      break
    }

    case 'withdraw': {
      const c = await ownGoal(wallet, req.goalId)
      if (c.picks.some((p) => p.amount > 0n)) throw new UserError('Move Grow to Safe first', 400, 'grow_not_empty')
      goalId = req.goalId
      await push(
        [withdrawIx({ program: g.program, owner, config: g.config, goal: c.address, usdcMint: g.usdcMint, safe: c.safe, ownerUsdc, early: req.early })],
        'withdraw',
        `Withdrew ${fmt(Number(c.safeAmount) / 1e6)}`,
        undefined,
        Number(c.safeAmount) / 1e6,
      )
      onConfirmed = async () => {
        await sql()`update goals set status = 'withdrawn' where id = ${c.address}`
      }
      summary = 'Withdraw'
      break
    }

    case 'close': {
      const c = await ownGoal(wallet, req.goalId)
      goalId = req.goalId
      await push([closeGoalIx({ program: g.program, owner, goal: c.address, safe: c.safe, rentReceiver: c.account.rentPayer })], 'close', 'Closed the goal')
      onConfirmed = async () => {
        await sql()`update goals set status = 'closed' where id = ${c.address}`
      }
      summary = 'Close goal'
      break
    }

    case 'settings': {
      const c = await ownGoal(wallet, req.goalId)
      goalId = req.goalId
      const ixs: Instruction[] = []
      const parts: string[] = []
      if (req.autoClinch != null && req.autoClinch !== c.account.autoClinch) {
        ixs.push(setAutoClinchIx({ program: g.program, owner, goal: c.address, enabled: req.autoClinch }))
        parts.push(`Auto-clinch ${req.autoClinch ? 'on' : 'off'}`)
      }
      if (req.deadline) {
        const d = BigInt(Math.floor(new Date(req.deadline).getTime() / 1000))
        if (d <= c.account.deadline) throw new UserError('The new date must be later')
        ixs.push(extendDeadlineIx({ program: g.program, owner, goal: c.address, newDeadline: d }))
        parts.push(`New date ${new Date(req.deadline).toDateString()}`)
      }
      if (ixs.length === 0) throw new UserError('Nothing to change')
      await push(ixs, 'settings', parts.join(', '))
      onConfirmed = async () => {
        if (req.autoClinch != null) await sql()`update goals set auto_clinch = ${req.autoClinch} where id = ${c.address}`
        if (req.deadline) await sql()`update goals set deadline = ${new Date(req.deadline)} where id = ${c.address}`
      }
      summary = parts.join(', ')
      break
    }
  }

  const buildId = newBuildId()
  // Simulate before the wallet is asked to sign. Only the first transaction: later ones
  // in a build (e.g. pick buys after create_goal) depend on it landing first.
  if (txs[0]) await preflight(txs[0].base64)

  builds.set(buildId, { wallet, goalId, txs, expiresAt, createdAt: Date.now(), onConfirmed })
  return { buildId, txs: txs.map((t) => ({ tx: t.base64, description: t.description })), expiresAt, goalId, summary }
}

/** Clinch instruction with fresh prices. Picks are sold riskiest first. */
export async function clinchInstruction(c: ChainGoal, ownerSigns: boolean) {
  const g = await globals()
  const pa = await authority()
  const ids = c.picks.map((p) => p.coingeckoId)
  const { prices, at } = await freshPrices(ids)
  const risk = await sql()<{ coingecko_id: string; risk: string | null }[]>`select coingecko_id, risk from goal_picks where goal_id = ${c.address}`
  const rank = (id: string) => ({ high: 0, medium: 1, low: 2 })[risk.find((r) => r.coingecko_id === id)?.risk ?? 'medium'] ?? 1
  const ordered = [...c.picks].sort((a, b) => rank(a.coingeckoId) - rank(b.coingeckoId))
  const picks = []
  for (const p of ordered) {
    const pr = prices.get(p.coingeckoId)
    if (!pr) throw new UserError(`No CoinGecko price for ${p.coingeckoId}`, 503, 'no_price')
    picks.push({ mirror: p.mirror, mirrorMint: p.mint, grow: p.grow, price: priceToScaled(pr.usd) })
  }
  const ix = clinchIx({
    program: g.program,
    priceAuthority: pa.address,
    owner: c.account.owner,
    ownerSigns,
    config: g.config,
    goal: c.address,
    usdcMint: g.usdcMint,
    safe: c.safe,
    mintAuthority: g.mintAuthority,
    rentReceiver: c.account.rentPayer,
    picks,
    priceTs: BigInt(Math.floor(at / 1000)),
  })
  return { ix, at, prices }
}

export async function send(wallet: string, buildId: string, signed: string[]): Promise<SendResponse> {
  const b = builds.get(buildId)
  if (!b || b.wallet !== wallet) throw new UserError('This request expired. Try again.', 410, 'expired')
  if (signed.length !== b.txs.length) throw new UserError('Wrong number of transactions', 400)
  if (Date.now() > b.expiresAt) throw new UserError('Price changed. Get a new quote and try again.', 409, 'expired')
  builds.delete(buildId)

  const signatures: string[] = []
  for (let i = 0; i < b.txs.length; i++) {
    const t = b.txs[i]!
    const wire = await finalizeUserTx(signed[i]!, t.messageHash)
    try {
      const sig = await sendWire(wire)
      signatures.push(sig)
      await recordTx(sig, b.goalId ?? null, wallet, t.kind, 'confirmed', { summary: t.summary, amountUsd: t.amountUsd })
    } catch (e) {
      const sig = e instanceof ChainTxError ? e.signature : null
      if (sig) await recordTx(sig, b.goalId ?? null, wallet, t.kind, 'failed', { summary: t.summary, amountUsd: t.amountUsd, error: String(e) }).catch(() => {})
      const name = programErrorName(String(e instanceof Error ? e.message : e))
      const reason = name ? friendly(name) : 'Devnet is busy. Try again in a minute.'
      // The goal was created and funded, only the pick buys failed: report success with a warning.
      if (signatures.length > 0 && b.txs[0]?.kind === 'create_goal') {
        if (b.onConfirmed) await b.onConfirmed(signatures).catch(() => {})
        return {
          signatures,
          explorerUrls: signatures.map(explorerTx),
          goalId: b.goalId,
          warning: `Your goal is created and your deposit is in Safe, but buying your picks failed. ${reason} You can add picks from the goal screen.`,
        }
      }
      if (t.kind === 'create_goal') throw new UserError(`Couldn't create the goal. Nothing was spent. ${name ? reason : ''}`.trim(), 502, name ?? 'send_failed')
      throw new UserError(reason, 502, name ?? 'send_failed')
    }
  }
  if (b.onConfirmed) await b.onConfirmed(signatures)
  return { signatures, explorerUrls: signatures.map(explorerTx), goalId: b.goalId }
}

async function preflight(base64: Base64EncodedWireTransaction) {
  let sim: SimResult
  try {
    sim = await simulate(base64)
  } catch (e) {
    // The RPC couldn't simulate (network). Don't block the move; the send step still checks.
    console.warn('simulate failed, continuing:', e instanceof Error ? e.message : e)
    return
  }
  if (sim.ok) return
  const name = programErrorName(sim.err ?? '')
  if (name) throw new UserError(friendly(name), 400, name)
  console.warn('simulation failed:', sim.err, sim.logs.slice(-8).join('\n'))
  if (/InsufficientFundsForFee|InsufficientFundsForRent|AccountNotFound/.test(sim.err ?? ''))
    throw new UserError("Clinch's devnet fee account is low on SOL. Try again later. Nothing was spent.", 503, 'fee_payer_empty')
  throw new UserError("This move would fail on devnet right now. Nothing was spent.", 400, 'simulation_failed')
}

export async function recordTx(sig: string, goalId: string | null, wallet: string | null, kind: string, status: string, detail: object) {
  // Goal rows may not exist yet (create_goal records before the goal insert).
  const known = goalId ? (await sql()`select 1 from goals where id = ${goalId}`).length > 0 : false
  await sql()`insert into txs (signature, goal_id, wallet, kind, status, detail)
    values (${sig}, ${known ? goalId : null}, ${wallet}, ${kind}, ${status}, ${sql().json({ ...detail, goalId } as never)})
    on conflict (signature) do update set status = excluded.status`
}

function friendly(name: string): string {
  const m: Record<string, string> = {
    StalePrice: 'Price changed. Get a new quote and try again.',
    FuturePrice: 'Price changed. Get a new quote and try again.',
    FaucetCooldown: 'You can claim test USDC again later.',
    InsufficientSafe: 'Not enough in Safe for that.',
    InsufficientGrow: 'Not enough of that pick in Grow.',
    WouldBreakClinch: 'A clinched goal keeps its target in Safe.',
    TooManyPicks: 'Up to 5 picks per goal.',
    BelowTarget: "The goal dipped below its target, so it wasn't clinched.",
    GoalNotActive: 'This goal is already clinched.',
    GoalWithdrawn: 'This goal has been withdrawn.',
    DeadlineNotReached: 'Your goal date has not come yet.',
    GrowNotEmpty: 'Move Grow to Safe first.',
    AmountTooSmall: 'That amount is too small to trade.',
  }
  return m[name] ?? `Transaction failed (${name}). Nothing was spent.`
}

const fmt = (n: number) => `$${n.toLocaleString('en-US', { maximumFractionDigits: n < 100 ? 2 : 0 })}`

async function symbolsFor(goal: string, ids: string[]): Promise<string[]> {
  const rows = await sql()<{ coingecko_id: string; symbol: string }[]>`select coingecko_id, symbol from goal_picks where goal_id = ${goal}`
  return ids.map((id) => (rows.find((r) => r.coingecko_id === id)?.symbol ?? id).toUpperCase())
}

async function pickMeta(id: string) {
  try {
    const c = (await coin(id)).value
    const md = c.market_data
    const risk = riskLabel({
      change24hPct: md?.price_change_percentage_24h,
      change7dPct: md?.price_change_percentage_7d,
      change30dPct: md?.price_change_percentage_30d,
      marketCapUsd: md?.market_cap?.usd,
      categories: c.categories ?? [],
    })
    return { id, symbol: c.symbol, name: c.name, image: c.image?.small ?? c.image?.large ?? null, risk: risk.label }
  } catch {
    return { id, symbol: id, name: id, image: null, risk: 'medium' }
  }
}

// Exposed for the coach and tests.
export { usdcToTokens }
