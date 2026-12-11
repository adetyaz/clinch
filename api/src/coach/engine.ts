/**
 * The coach: rules decide, the LLM only words it.
 * Pure functions, no I/O. Every number a user sees comes from here.
 */

export type Status = 'green' | 'amber' | 'red'
export type RiskLabel = 'low' | 'medium' | 'high'

export interface PickState {
  coingeckoId: string
  symbol: string
  /** Whole tokens held in Grow. */
  amount: number
  /** USD per whole token. */
  price: number
  change24hPct: number | null
  /** Real liquidity now and at the last check (Solana pools only). */
  liquidityUsd?: number | null
  prevLiquidityUsd?: number | null
  /** USD volume of sells and buys in the last hour on the top pool. */
  sells1hUsd?: number | null
  buys1hUsd?: number | null
  risk?: RiskLabel
}

export interface GoalState {
  id: string
  name: string
  targetUsd: number
  /** Value at creation (starting deposit). Start of the straight-line path. */
  startUsd: number
  createdAt: Date
  deadline: Date
  autoClinch: boolean
  status: 'active' | 'clinched' | 'withdrawn'
  safeUsd: number
  picks: PickState[]
}

export type DangerReason =
  | { kind: 'price_drop'; pct: number }
  | { kind: 'liquidity_drop'; pct: number; nowUsd: number }
  | { kind: 'sell_pressure'; sellsUsd: number; buysUsd: number }

export interface Danger {
  coingeckoId: string
  symbol: string
  valueUsd: number
  reasons: DangerReason[]
}

export interface MoveFrom {
  coingeckoId: string
  symbol: string
  amountUsd: number
}

export type CoachOption =
  | { kind: 'move_to_safe'; amountUsd: number; from: MoveFrom[]; reason: 'danger' | 'schedule' }
  | { kind: 'top_up'; amountUsd: number }
  | { kind: 'extend_date'; newDeadline: Date; addedDays: number }
  | { kind: 'clinch' }

export interface CoachPlan {
  goalId: string
  targetUsd: number
  totalUsd: number
  safeUsd: number
  growUsd: number
  expectedUsd: number
  /** Positive when behind the path. */
  gapUsd: number
  status: Status
  daysLeft: number
  growPct: number
  growCapPct: number
  excessGrowUsd: number
  dangers: Danger[]
  options: CoachOption[]
  /** Total has reached the target and the goal isn't clinched yet. */
  shouldClinch: boolean
  pickValues: { coingeckoId: string; symbol: string; valueUsd: number }[]
}

const DAY_MS = 86_400_000
const MONTH_DAYS = 30.44

export const DANGER = {
  priceDropPct: 20,
  liquidityDropPct: 30,
  /** Sells must exceed buys by this factor, and be at least minSellsUsd. */
  sellPressureRatio: 3,
  minSellsUsd: 5_000,
} as const

/** Max share of the goal allowed in Grow, by time left. */
export function growCapPct(daysLeft: number): number {
  const months = daysLeft / MONTH_DAYS
  if (months > 12) return 70
  if (months > 6) return 50
  if (months > 3) return 30
  if (months >= 1) return 15
  return 0
}

/** Straight line from the start value to the target over the goal's life. */
export function expectedValue(goal: Pick<GoalState, 'startUsd' | 'targetUsd' | 'createdAt' | 'deadline'>, now: Date): number {
  const total = goal.deadline.getTime() - goal.createdAt.getTime()
  if (total <= 0) return goal.targetUsd
  const elapsed = Math.min(Math.max(now.getTime() - goal.createdAt.getTime(), 0), total)
  return goal.startUsd + ((goal.targetUsd - goal.startUsd) * elapsed) / total
}

export function statusFor(totalUsd: number, expectedUsd: number): Status {
  if (totalUsd >= expectedUsd) return 'green'
  if (totalUsd >= expectedUsd * 0.9) return 'amber'
  return 'red'
}

export function dangerFor(p: PickState, valueUsd: number): Danger | null {
  const reasons: DangerReason[] = []
  if (p.change24hPct != null && p.change24hPct <= -DANGER.priceDropPct) {
    reasons.push({ kind: 'price_drop', pct: Math.abs(p.change24hPct) })
  }
  if (p.liquidityUsd != null && p.prevLiquidityUsd != null && p.prevLiquidityUsd > 0) {
    const drop = ((p.prevLiquidityUsd - p.liquidityUsd) / p.prevLiquidityUsd) * 100
    if (drop > DANGER.liquidityDropPct) {
      reasons.push({ kind: 'liquidity_drop', pct: drop, nowUsd: p.liquidityUsd })
    }
  }
  if (p.sells1hUsd != null && p.buys1hUsd != null) {
    const s = p.sells1hUsd
    const b = p.buys1hUsd
    if (s >= DANGER.minSellsUsd && s > b * DANGER.sellPressureRatio) {
      reasons.push({ kind: 'sell_pressure', sellsUsd: s, buysUsd: b })
    }
  }
  if (reasons.length === 0) return null
  return { coingeckoId: p.coingeckoId, symbol: p.symbol, valueUsd, reasons }
}

/**
 * New deadline where the straight-line path from the start meets today's total.
 * Null if the goal hasn't grown past its start (the path would never meet it).
 */
export function extendedDeadline(goal: GoalState, totalUsd: number, now: Date): Date | null {
  if (totalUsd <= goal.startUsd || totalUsd >= goal.targetUsd) return null
  const elapsed = now.getTime() - goal.createdAt.getTime()
  if (elapsed <= 0) return null
  const span = ((goal.targetUsd - goal.startUsd) * elapsed) / (totalUsd - goal.startUsd)
  const raw = new Date(goal.createdAt.getTime() + span)
  // Round up to a whole day.
  const rounded = new Date(Math.ceil(raw.getTime() / DAY_MS) * DAY_MS)
  if (rounded.getTime() <= goal.deadline.getTime()) return null
  // More than 5 years out isn't a useful suggestion.
  if (rounded.getTime() - now.getTime() > 5 * 365 * DAY_MS) return null
  return rounded
}

const roundCents = (n: number) => Math.round(n * 100) / 100

export function planGoal(goal: GoalState, now: Date = new Date()): CoachPlan {
  const pickValues = goal.picks.map((p) => ({
    coingeckoId: p.coingeckoId,
    symbol: p.symbol,
    valueUsd: p.amount * p.price,
  }))
  const growUsd = pickValues.reduce((s, p) => s + p.valueUsd, 0)
  const totalUsd = goal.safeUsd + growUsd
  const expectedUsd = expectedValue(goal, now)
  const gapUsd = expectedUsd - totalUsd
  const daysLeft = Math.max(0, Math.ceil((goal.deadline.getTime() - now.getTime()) / DAY_MS))
  const capPct = growCapPct(daysLeft)
  const growPct = totalUsd > 0 ? (growUsd / totalUsd) * 100 : 0
  const excessGrowUsd = Math.max(0, growUsd - (totalUsd * capPct) / 100)
  const status = goal.status === 'clinched' ? 'green' : statusFor(totalUsd, expectedUsd)

  const dangers: Danger[] = []
  goal.picks.forEach((p, i) => {
    const d = dangerFor(p, pickValues[i]!.valueUsd)
    if (d) dangers.push(d)
  })

  const options: CoachOption[] = []
  const shouldClinch = goal.status === 'active' && totalUsd >= goal.targetUsd && goal.targetUsd > 0

  if (shouldClinch) {
    options.push({ kind: 'clinch' })
  }

  // Danger first: move the crashing picks to Safe.
  if (dangers.length > 0) {
    const from = dangers
      .filter((d) => d.valueUsd >= 0.01)
      .map((d) => ({ coingeckoId: d.coingeckoId, symbol: d.symbol, amountUsd: roundCents(d.valueUsd) }))
    if (from.length > 0) {
      options.push({
        kind: 'move_to_safe',
        amountUsd: roundCents(from.reduce((s, f) => s + f.amountUsd, 0)),
        from,
        reason: 'danger',
      })
    }
  }

  // Safety schedule: Grow above the cap for the time left.
  if (goal.status === 'active' && !shouldClinch && excessGrowUsd >= 1 && dangers.length === 0) {
    options.push({
      kind: 'move_to_safe',
      amountUsd: roundCents(excessGrowUsd),
      from: spreadAcross(pickValues, excessGrowUsd),
      reason: 'schedule',
    })
  }

  // Catch-up when behind.
  if (goal.status === 'active' && !shouldClinch && status !== 'green') {
    options.push({ kind: 'top_up', amountUsd: Math.ceil(gapUsd) })
    const nd = extendedDeadline(goal, totalUsd, now)
    if (nd) {
      options.push({
        kind: 'extend_date',
        newDeadline: nd,
        addedDays: Math.ceil((nd.getTime() - goal.deadline.getTime()) / DAY_MS),
      })
    }
  }

  return {
    goalId: goal.id,
    targetUsd: goal.targetUsd,
    totalUsd,
    safeUsd: goal.safeUsd,
    growUsd,
    expectedUsd,
    gapUsd,
    status,
    daysLeft,
    growPct,
    growCapPct: capPct,
    excessGrowUsd,
    dangers,
    options,
    shouldClinch,
    pickValues,
  }
}

/** Split an amount across picks in proportion to their value. */
function spreadAcross(picks: { coingeckoId: string; symbol: string; valueUsd: number }[], amountUsd: number): MoveFrom[] {
  const total = picks.reduce((s, p) => s + p.valueUsd, 0)
  if (total <= 0) return []
  return picks
    .filter((p) => p.valueUsd > 0)
    .map((p) => ({
      coingeckoId: p.coingeckoId,
      symbol: p.symbol,
      amountUsd: roundCents(Math.min(p.valueUsd, (amountUsd * p.valueUsd) / total)),
    }))
    .filter((m) => m.amountUsd >= 0.01)
}
