/**
 * CoinGecko client. The API key lives only here (backend env). Everything is
 * cached; concurrent identical requests share one fetch.
 */
import { env } from '../env'

export class CoinGeckoError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}

interface Entry<T> {
  at: number
  value: T
}

const cache = new Map<string, Entry<unknown>>()
const inflight = new Map<string, Promise<unknown>>()

/** Cached GET. On failure, serves the last good value if it's not older than `staleMs`. */
export async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>, staleMs = 30 * 60_000): Promise<{ value: T; at: number; stale: boolean }> {
  const hit = cache.get(key) as Entry<T> | undefined
  const now = Date.now()
  if (hit && now - hit.at < ttlMs) return { value: hit.value, at: hit.at, stale: false }

  let p = inflight.get(key) as Promise<T> | undefined
  if (!p) {
    p = load().finally(() => inflight.delete(key))
    inflight.set(key, p)
  }
  try {
    const value = await p
    cache.set(key, { at: Date.now(), value })
    return { value, at: Date.now(), stale: false }
  } catch (e) {
    if (hit && now - hit.at < staleMs) return { value: hit.value, at: hit.at, stale: true }
    throw e
  }
}

function base(): { root: string; header: string } {
  return env().COINGECKO_PLAN === 'pro'
    ? { root: 'https://pro-api.coingecko.com/api/v3', header: 'x-cg-pro-api-key' }
    : { root: 'https://api.coingecko.com/api/v3', header: 'x-cg-demo-api-key' }
}

export async function cgGet<T>(path: string, params: Record<string, string | number | boolean | undefined> = {}): Promise<T> {
  const { root, header } = base()
  const url = new URL(root + path)
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') url.searchParams.set(k, String(v))
  const res = await fetch(url, {
    headers: { accept: 'application/json', [header]: env().COINGECKO_API_KEY },
    signal: AbortSignal.timeout(10_000),
  })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new CoinGeckoError(`CoinGecko ${res.status} on ${path}: ${text.slice(0, 200)}`, res.status)
  }
  return (await res.json()) as T
}

// ------------------------------------------------------------------ prices

export interface Price {
  usd: number
  change24hPct: number | null
  updatedAt: number | null
}

/** Batched /simple/price. Returns what it got; `stale` if served from cache after an error. */
export async function simplePrices(ids: string[]): Promise<{ prices: Map<string, Price>; at: number; stale: boolean }> {
  const unique = [...new Set(ids)].sort()
  const out = new Map<string, Price>()
  let at = Date.now()
  let stale = false
  for (let i = 0; i < unique.length; i += 250) {
    const chunk = unique.slice(i, i + 250)
    const r = await cached(`price:${chunk.join(',')}`, 45_000, () =>
      cgGet<Record<string, { usd?: number; usd_24h_change?: number; last_updated_at?: number }>>('/simple/price', {
        ids: chunk.join(','),
        vs_currencies: 'usd',
        include_24hr_change: true,
        include_last_updated_at: true,
        precision: 'full',
      }),
    )
    at = Math.min(at, r.at)
    stale ||= r.stale
    for (const [id, v] of Object.entries(r.value)) {
      if (typeof v.usd === 'number' && v.usd > 0) {
        out.set(id, { usd: v.usd, change24hPct: v.usd_24h_change ?? null, updatedAt: v.last_updated_at ?? null })
      }
    }
  }
  return { prices: out, at, stale }
}

// ------------------------------------------------------------------ browse

export interface Market {
  id: string
  symbol: string
  name: string
  image: string
  current_price: number | null
  market_cap: number | null
  total_volume: number | null
  price_change_percentage_24h: number | null
  price_change_percentage_7d_in_currency?: number | null
  price_change_percentage_30d_in_currency?: number | null
}

export async function markets(opts: { category?: string; ids?: string[]; page?: number; perPage?: number }) {
  const key = `markets:${opts.category ?? ''}:${(opts.ids ?? []).join(',')}:${opts.page ?? 1}:${opts.perPage ?? 50}`
  return cached(key, 90_000, () =>
    cgGet<Market[]>('/coins/markets', {
      vs_currency: 'usd',
      category: opts.category,
      ids: opts.ids?.join(','),
      order: 'market_cap_desc',
      per_page: opts.perPage ?? 50,
      page: opts.page ?? 1,
      price_change_percentage: '24h,7d,30d',
      precision: 'full',
    }),
  )
}

/** IDs of the top stablecoins. They can't grow, so they're hidden from Grow picks. */
export async function stablecoinIds(): Promise<Set<string>> {
  try {
    const r = await cached(
      'stablecoins',
      12 * 3_600_000,
      () => cgGet<Market[]>('/coins/markets', { vs_currency: 'usd', category: 'stablecoins', order: 'market_cap_desc', per_page: 250, page: 1 }),
      7 * 86_400_000,
    )
    return new Set(r.value.map((m) => m.id))
  } catch {
    return new Set()
  }
}

export async function categoriesList() {
  return cached('categories', 6 * 3_600_000, () => cgGet<{ category_id: string; name: string }[]>('/coins/categories/list'), 7 * 86_400_000)
}

export async function search(query: string) {
  return cached(`search:${query.toLowerCase()}`, 5 * 60_000, () =>
    cgGet<{ coins: { id: string; name: string; symbol: string; market_cap_rank: number | null; thumb: string; large: string }[] }>('/search', {
      query,
    }),
  )
}

export interface CoinDetail {
  id: string
  symbol: string
  name: string
  categories: string[]
  platforms: Record<string, string>
  detail_platforms?: Record<string, { decimal_place: number | null; contract_address: string }>
  image?: { large?: string; small?: string; thumb?: string }
  market_data?: {
    current_price?: { usd?: number }
    market_cap?: { usd?: number }
    price_change_percentage_24h?: number
    price_change_percentage_7d?: number
    price_change_percentage_30d?: number
  }
}

export async function coin(id: string) {
  return cached(
    `coin:${id}`,
    12 * 3_600_000,
    () =>
      cgGet<CoinDetail>(`/coins/${encodeURIComponent(id)}`, {
        localization: false,
        tickers: false,
        market_data: true,
        sparkline: false,
      }),
    7 * 86_400_000,
  )
}

// ------------------------------------------------------------------ on-chain (Solana)

interface PoolsResponse {
  data: {
    id: string
    attributes: { address: string; name: string; reserve_in_usd: string | null; volume_usd?: { h24?: string | null } }
    relationships?: {
      dex?: { data?: { id: string } }
      base_token?: { data?: { id: string } }
      quote_token?: { data?: { id: string } }
    }
  }[]
}

export interface Pool {
  address: string
  name: string
  reserveUsd: number
  volume24hUsd: number
  dex: string | null
  /** Mint addresses, without GeckoTerminal's "solana_" prefix. */
  base: string | null
  quote: string | null
}

const mint = (id: string | undefined) => (id ? id.replace(/^solana_/, '') : null)

/** Top Solana pools for a token mint, deepest first. */
export async function solanaPools(tokenAddress: string) {
  return cached(`pools:${tokenAddress}`, 10 * 60_000, async (): Promise<Pool[]> => {
    const r = await cgGet<PoolsResponse>(`/onchain/networks/solana/tokens/${tokenAddress}/pools`, { page: 1 })
    return r.data
      .map((p) => ({
        address: p.attributes.address,
        name: p.attributes.name,
        reserveUsd: Number(p.attributes.reserve_in_usd ?? 0),
        volume24hUsd: Number(p.attributes.volume_usd?.h24 ?? 0) || 0,
        dex: p.relationships?.dex?.data?.id ?? null,
        base: mint(p.relationships?.base_token?.data?.id),
        quote: mint(p.relationships?.quote_token?.data?.id),
      }))
      .sort((a, b) => b.reserveUsd - a.reserveUsd)
  })
}

interface OnchainPriceResponse {
  data?: {
    attributes?: {
      token_prices?: Record<string, string | null>
      h24_volume_usd?: Record<string, string | null>
    }
  }
}

/** Solana DEX price and 24h DEX volume for one mint (GeckoTerminal). */
export async function solanaTokenPrice(address: string) {
  return cached(`onchain-price:${address}`, 60_000, async () => {
    const r = await cgGet<OnchainPriceResponse>(`/onchain/simple/networks/solana/token_price/${address}`, { include_24hr_vol: true })
    const pick = (m: Record<string, string | null> | undefined) => {
      const k = Object.keys(m ?? {}).find((x) => x.toLowerCase() === address.toLowerCase())
      const v = k ? Number(m![k]) : NaN
      return Number.isFinite(v) && v > 0 ? v : null
    }
    return { priceUsd: pick(r.data?.attributes?.token_prices), volume24hUsd: pick(r.data?.attributes?.h24_volume_usd) }
  })
}

interface TradesResponse {
  data: { attributes: { kind: 'buy' | 'sell'; volume_in_usd: string; block_timestamp: string } }[]
}

/** Buy and sell USD volume on a pool in the last hour. */
/**
 * Buys and sells of `tokenAddress` in the last hour on one pool. `token` makes buy/sell
 * relative to our token; the default is the pool's base token, which flips them when
 * our token is the quote side (e.g. a "SOL / WIF" pool).
 */
export async function poolFlow1h(poolAddress: string, tokenAddress: string) {
  return cached(`flow:${poolAddress}:${tokenAddress}`, 5 * 60_000, async () => {
    const r = await cgGet<TradesResponse>(`/onchain/networks/solana/pools/${poolAddress}/trades`, { token: tokenAddress })
    const since = Date.now() - 3_600_000
    let buys = 0
    let sells = 0
    for (const t of r.data) {
      if (new Date(t.attributes.block_timestamp).getTime() < since) continue
      const v = Number(t.attributes.volume_in_usd) || 0
      if (t.attributes.kind === 'sell') sells += v
      else buys += v
    }
    return { buys, sells }
  })
}

interface HoldersResponse {
  data: { attributes: { holders: { percentage: string | number }[] } }
}

/** Share of supply held by the top 10 wallets (Analyst plan; null if unavailable). */
export async function top10HolderPct(tokenAddress: string): Promise<number | null> {
  try {
    const r = await cached(`holders:${tokenAddress}`, 3_600_000, () =>
      cgGet<HoldersResponse>(`/onchain/networks/solana/tokens/${tokenAddress}/top_holders`, { holders: 10 }),
    )
    return r.value.data.attributes.holders.slice(0, 10).reduce((s, h) => s + Number(h.percentage || 0), 0)
  } catch {
    return null
  }
}

/** Test hook. */
export function _clearCache() {
  cache.clear()
  inflight.clear()
}
