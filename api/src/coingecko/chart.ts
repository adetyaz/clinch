/** Price history for the token page: CoinGecko /market_chart, thinned to a phone-sized line. */
import { cached, cgGet } from './client'

export const RANGES = { '1d': 1, '7d': 7, '30d': 30, '1y': 365 } as const
export type ChartRange = keyof typeof RANGES

/** How long each range stays fresh: short ranges move faster. */
const TTL: Record<ChartRange, number> = { '1d': 5 * 60_000, '7d': 30 * 60_000, '30d': 60 * 60_000, '1y': 6 * 3_600_000 }
export const MAX_POINTS = 120

export interface ChartDto {
  range: ChartRange
  /** [time in ms, price in USD], oldest first. */
  points: [number, number][]
  high: number
  low: number
  /** Change from the first point to the last, in percent. */
  changePct: number
}

/** Keeps the first and last point and evenly spaced ones between, at most `max`. */
export function thin(points: [number, number][], max = MAX_POINTS): [number, number][] {
  if (points.length <= max) return points
  const out: [number, number][] = []
  const step = (points.length - 1) / (max - 1)
  for (let i = 0; i < max; i++) out.push(points[Math.round(i * step)]!)
  return out
}

export function summarize(range: ChartRange, raw: [number, number][]): ChartDto | null {
  const clean = raw.filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]) && p[1] > 0)
  if (clean.length < 2) return null
  const points = thin(clean)
  const prices = clean.map((p) => p[1])
  const first = clean[0]![1]
  const last = clean[clean.length - 1]![1]
  return { range, points, high: Math.max(...prices), low: Math.min(...prices), changePct: ((last - first) / first) * 100 }
}

export async function priceChart(id: string, range: ChartRange): Promise<ChartDto | null> {
  const r = await cached(`chart:${id}:${range}`, TTL[range], () =>
    cgGet<{ prices: [number, number][] }>(`/coins/${encodeURIComponent(id)}/market_chart`, {
      vs_currency: 'usd',
      days: RANGES[range],
      interval: range === '1y' ? 'daily' : undefined,
    }),
  )
  return summarize(range, r.value.prices ?? [])
}
