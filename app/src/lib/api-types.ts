/**
 * API contract. Copied from api/src/types.ts; keep the two in sync.
 */

export type Health = 'green' | 'amber' | 'red'
export type RiskLabel = 'low' | 'medium' | 'high'
export type GoalStatus = 'active' | 'clinched' | 'withdrawn'

export interface Attribution {
  text: 'Data provided by CoinGecko'
  url: 'https://www.coingecko.com/en/api'
}

export interface Me {
  wallet: string
  usdc: number
  faucetAmount: number
  nextFaucetAt: string | null
  programId: string
  /** What the app calls you; null until set. Missing on an older API. */
  name?: string | null
  /** First-run onboarding finished or skipped. Missing on an older API. */
  onboarded?: boolean
}

export interface CategoryDto {
  key: string
  label: string
  categoryId: string | null
}

export interface RiskDto {
  label: RiskLabel
  reasons: string[]
}

export interface TokenDto {
  id: string
  symbol: string
  name: string
  image: string
  price: number
  change24hPct: number | null
  change7dPct: number | null
  change30dPct: number | null
  marketCapUsd: number | null
  risk: RiskDto
}

export interface TokenDetailDto extends TokenDto {
  liquidityUsd: number | null
  top10HolderPct: number | null
  warning: string | null
  categories: string[]
}

export type ChartRange = '1d' | '7d' | '30d' | '1y'

export interface ChartDto {
  range: ChartRange
  /** [time in ms, price in USD], oldest first. */
  points: [number, number][]
  high: number
  low: number
  changePct: number
}

export interface TokensResponse {
  tokens: TokenDto[]
  stale: boolean
  attribution: Attribution
}

export interface OptionDto {
  kind: 'move_to_safe' | 'top_up' | 'extend_date' | 'clinch'
  label: string
  amountUsd?: number
  newDeadline?: string
  addedDays?: number
  reason?: 'danger' | 'schedule'
  from?: { coingeckoId: string; symbol: string; amountUsd: number }[]
}

export interface GoalSummaryDto {
  id: string
  name: string
  targetUsd: number
  deadline: string
  daysLeft: number
  status: GoalStatus
  health: Health
  totalUsd: number
  safeUsd: number
  growUsd: number
  expectedUsd: number
  gapUsd: number
  progressPct: number
  autoClinch: boolean
  clinchedAt: string | null
  /** Goals list only: the last 20 snapshot totals, oldest first, for the card sparkline. */
  spark?: number[]
}

export interface PickDto {
  coingeckoId: string
  symbol: string
  name: string
  image: string | null
  amount: number
  price: number
  valueUsd: number
  change24hPct: number | null
  risk: RiskLabel | null
}

export interface MessageDto {
  title: string
  body: string
  at: string
  kind: string
}

export interface GoalDetailDto extends GoalSummaryDto {
  picks: PickDto[]
  growPct: number
  growCapPct: number
  options: OptionDto[]
  message: MessageDto | null
  pricesAt: string
  pricesStale: boolean
  history: { at: string; totalUsd: number; expectedUsd: number }[]
  explorerUrl: string
  attribution: Attribution
}

export type BuildRequest =
  | { kind: 'faucet' }
  | {
      kind: 'create_goal'
      name: string
      targetUsd: number
      deadline: string
      autoClinch: boolean
      depositUsd: number
      picks: { coingeckoId: string; usd: number }[]
    }
  | { kind: 'deposit'; goalId: string; usd: number }
  | { kind: 'buy'; goalId: string; picks: { coingeckoId: string; usd: number }[] }
  | { kind: 'move_to_safe'; goalId: string; from: { coingeckoId: string; usd?: number; all?: boolean }[] }
  | { kind: 'clinch'; goalId: string }
  | { kind: 'withdraw'; goalId: string; early: boolean }
  | { kind: 'close'; goalId: string }
  | { kind: 'settings'; goalId: string; autoClinch?: boolean; deadline?: string }

export interface BuiltTx {
  /** Base64 wire transaction, already signed by the API (fee payer / price authority). */
  tx: string
  description: string
}

export interface BuildResponse {
  buildId: string
  txs: BuiltTx[]
  /** Unix ms after which prices in these transactions expire (program rejects > 120 s). */
  expiresAt: number
  goalId?: string
  summary: string
}

export interface SendRequest {
  buildId: string
  /** Base64 wire transactions after the wallet signed them, same order as built. */
  txs: string[]
}

export interface SendResponse {
  signatures: string[]
  explorerUrls: string[]
  goalId?: string
  /** Set when only some of the transactions landed (e.g. goal created, pick buys failed). */
  warning?: string
}

export interface ActivityItem {
  signature: string
  kind: string
  status: 'pending' | 'confirmed' | 'failed'
  goalId: string | null
  goalName: string | null
  summary: string
  at: string
  explorerUrl: string
  /** Dollars moved, or null when unknown (older Grow buys) or not money (settings, clinch). */
  amountUsd: number | null
  /** From the wallet's side: in (claims, withdrawals), out (into a goal), move (between Safe and Grow). */
  flow: 'in' | 'out' | 'move' | null
}

export interface ApiErrorBody {
  error: string
  code?: string
}
