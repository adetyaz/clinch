/**
 * Tokenized real-world assets (stocks, ETFs, commodities) from CoinGecko's /rwas endpoints,
 * plus the Solana side of a token: DEX price and pools.
 *
 * An asset (Apple) has many tokens (AAPLx, Ondo's AAPLon, Robinhood's AAPL...). Its price is
 * CoinGecko's average across those tokens: CoinGecko doesn't give the exchange price, so that
 * average is the reference each token is compared with.
 */
import { summarize, type ChartDto, type ChartRange } from './chart'
import { cached, cgGet, markets, solanaPools, solanaTokenPrice, type Market, type Pool } from './client'

export const RWA_TYPES = ['stock', 'etf', 'commodity'] as const
export type RwaType = (typeof RWA_TYPES)[number]

const SOL = 'So11111111111111111111111111111111111111112'
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
const USDT = 'Es9vMFrzaCERmJfrUS9w6zXUZpDBY2Ap4H9PvAs1LxEU'
const MAJORS = new Set([SOL, USDC, USDT])

// ------------------------------------------------------------------ raw CoinGecko shapes

interface RwaListItem {
  id: string
  symbol: string
  name: string
  asset_type: string
}

interface TokenizedMarketData {
  current_price?: number | null
  market_cap?: number | null
  price_change_percentage_24h?: number | null
}

interface RwaMarket {
  id: string
  symbol: string
  name: string
  asset_type: string
  image?: string | { large?: string; small?: string } | null
  tokenized_market_data?: TokenizedMarketData | null
}

interface RwaRaw extends RwaMarket {
  tokens?: { id: string; symbol: string; name: string; platforms?: Record<string, string>; issuer_details?: { id: string; name: string } | null }[]
  perps_market_data?: { volume_24h?: number | null; open_interest_24h?: number | null } | null
}

const imageOf = (i: RwaMarket['image']) => (typeof i === 'string' ? i : (i?.large ?? i?.small ?? ''))
const isType = (t: string): t is RwaType => (RWA_TYPES as readonly string[]).includes(t)

// ------------------------------------------------------------------ fetches

export async function rwaList() {
  return cached('rwas:list', 6 * 3_600_000, () => cgGet<RwaListItem[]>('/rwas/list'), 7 * 86_400_000)
}

/** Every token CoinGecko lists for an asset becomes findable from the token's coin id. */
const assetOfToken = new Map<string, string>()

export async function rwaRaw(id: string) {
  const r = await cached(`rwa:${id}`, 10 * 60_000, () =>
    cgGet<RwaRaw>(`/rwas/${encodeURIComponent(id)}`, { tokens: true, tokenized_market_data: true, perps_market_data: true }),
  )
  for (const t of r.value.tokens ?? []) assetOfToken.set(t.id, r.value.id)
  return r
}

// ------------------------------------------------------------------ lists

export interface RwaRow {
  id: string
  symbol: string
  name: string
  image: string
  type: RwaType
  /** Average across the asset's tokens. */
  price: number
  change24hPct: number | null
  tokens: number | null
  solanaTokens: number | null
}

/** Runs `fn` over `items`, at most `n` at a time. */
async function pool<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length)
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (next < items.length) {
        const i = next++
        out[i] = await fn(items[i]!)
      }
    }),
  )
  return out
}

/** Names that best match a search: starts-with first, then contains. */
export function matchRwas(list: RwaListItem[], q: string, max = 20): RwaListItem[] {
  const s = q.trim().toLowerCase()
  if (s.length < 2) return []
  const starts: RwaListItem[] = []
  const contains: RwaListItem[] = []
  for (const r of list) {
    const name = r.name.toLowerCase()
    const sym = r.symbol.toLowerCase()
    if (sym === s || name.startsWith(s)) starts.push(r)
    else if (name.includes(s)) contains.push(r)
  }
  return [...starts, ...contains].slice(0, max)
}

export async function rwaCounts(): Promise<Record<RwaType, number>> {
  const out: Record<RwaType, number> = { stock: 0, etf: 0, commodity: 0 }
  try {
    for (const r of (await rwaList()).value) if (isType(r.asset_type)) out[r.asset_type]++
  } catch {
    // Counts are a label; the list still works without them.
  }
  return out
}

export async function listRwas(opts: { type?: RwaType; q?: string; page?: number }): Promise<{ assets: RwaRow[]; total: number | null; stale: boolean }> {
  let rows: RwaMarket[]
  let stale = false
  let total: number | null = null
  if (opts.q && opts.q.trim().length >= 2) {
    const ids = matchRwas((await rwaList()).value, opts.q).map((r) => r.id)
    if (ids.length === 0) return { assets: [], total: 0, stale: false }
    const m = await cached(`rwas:markets:ids:${ids.join(',')}`, 90_000, () => cgGet<RwaMarket[]>('/rwas/markets', { ids: ids.join(','), per_page: ids.length }))
    const byId = new Map(m.value.map((x) => [x.id, x]))
    rows = ids.map((id) => byId.get(id)).filter((x): x is RwaMarket => !!x)
    stale = m.stale
  } else {
    const type = opts.type ?? 'stock'
    const page = Math.max(1, opts.page ?? 1)
    const m = await cached(`rwas:markets:${type}:${page}`, 90_000, () =>
      cgGet<RwaMarket[]>('/rwas/markets', { asset_type: type, order: 'market_cap_desc', per_page: 25, page }),
    )
    rows = m.value
    stale = m.stale
    total = (await rwaCounts())[type] || null
  }
  const counts = await pool(rows, 6, async (r) => {
    try {
      const toks = (await rwaRaw(r.id)).value.tokens ?? []
      return { tokens: toks.length, solanaTokens: toks.filter((t) => t.platforms?.['solana']).length }
    } catch {
      return { tokens: null, solanaTokens: null }
    }
  })
  const assets: RwaRow[] = []
  rows.forEach((r, i) => {
    const price = r.tokenized_market_data?.current_price
    if (!price || price <= 0 || !isType(r.asset_type)) return
    assets.push({
      id: r.id,
      symbol: r.symbol,
      name: r.name,
      image: imageOf(r.image),
      type: r.asset_type,
      price,
      change24hPct: r.tokenized_market_data?.price_change_percentage_24h ?? null,
      ...counts[i]!,
    })
  })
  return { assets, total, stale }
}

// ------------------------------------------------------------------ one asset

export interface RwaToken {
  /** CoinGecko coin id: what Grow buys. */
  id: string
  symbol: string
  name: string
  image: string | null
  issuer: string | null
  chains: string[]
  solanaAddress: string | null
  price: number | null
  change24hPct: number | null
  volume24hUsd: number | null
  /** Above (+) or below (−) the asset's average, in percent. */
  premiumPct: number | null
  /** Biggest Solana pool pairing this token with SOL, USDC or USDT. */
  biggestPoolUsd: number | null
}

export interface RwaDetail extends RwaRow {
  marketCapUsd: number | null
  perpsVolume24hUsd: number | null
  perpsOpenInterestUsd: number | null
  /** Busiest first. */
  tokenList: RwaToken[]
}

export const premium = (price: number | null | undefined, avg: number) => (price && avg > 0 ? (price / avg - 1) * 100 : null)

/** Pools that trade the token against SOL, USDC or USDT, deepest first. Other pairs are mostly noise. */
export function mainPools(pools: Pool[], address: string): Pool[] {
  return pools.filter((p) => (p.base === address && p.quote && MAJORS.has(p.quote)) || (p.quote === address && p.base && MAJORS.has(p.base)))
}

export async function rwaDetail(id: string): Promise<RwaDetail | null> {
  const raw = (await rwaRaw(id)).value
  const avg = raw.tokenized_market_data?.current_price
  if (!avg || avg <= 0 || !isType(raw.asset_type)) return null
  const toks = raw.tokens ?? []

  let byId = new Map<string, Market>()
  if (toks.length) {
    try {
      byId = new Map((await markets({ ids: toks.map((t) => t.id), perPage: 100 })).value.map((m) => [m.id, m]))
    } catch {
      // Prices are filled in where CoinGecko has them.
    }
  }
  const pools = await pool(toks, 4, async (t) => {
    const addr = t.platforms?.['solana']
    if (!addr) return null
    try {
      return mainPools((await solanaPools(addr)).value, addr)[0]?.reserveUsd ?? 0
    } catch {
      return null
    }
  })

  const tokenList: RwaToken[] = toks.map((t, i) => {
    const m = byId.get(t.id)
    return {
      id: t.id,
      symbol: t.symbol,
      name: t.name,
      image: m?.image ?? null,
      issuer: t.issuer_details?.name ?? null,
      chains: Object.keys(t.platforms ?? {}),
      solanaAddress: t.platforms?.['solana'] || null,
      price: m?.current_price ?? null,
      change24hPct: m?.price_change_percentage_24h ?? null,
      volume24hUsd: m?.total_volume ?? null,
      premiumPct: premium(m?.current_price, avg),
      biggestPoolUsd: pools[i] ?? null,
    }
  })
  tokenList.sort((a, b) => (b.volume24hUsd ?? -1) - (a.volume24hUsd ?? -1))

  return {
    id: raw.id,
    symbol: raw.symbol,
    name: raw.name,
    image: imageOf(raw.image),
    type: raw.asset_type,
    price: avg,
    change24hPct: raw.tokenized_market_data?.price_change_percentage_24h ?? null,
    tokens: toks.length,
    solanaTokens: toks.filter((t) => t.platforms?.['solana']).length,
    marketCapUsd: raw.tokenized_market_data?.market_cap ?? null,
    perpsVolume24hUsd: raw.perps_market_data?.volume_24h ?? null,
    perpsOpenInterestUsd: raw.perps_market_data?.open_interest_24h ?? null,
    tokenList,
  }
}

const DAYS: Record<ChartRange, number> = { '1d': 1, '7d': 7, '30d': 30, '1y': 365 }
const TTL: Record<ChartRange, number> = { '1d': 5 * 60_000, '7d': 30 * 60_000, '30d': 60 * 60_000, '1y': 6 * 3_600_000 }

export async function rwaChart(id: string, range: ChartRange): Promise<ChartDto | null> {
  const r = await cached(`rwa-chart:${id}:${range}`, TTL[range], () =>
    cgGet<{ tokenized_prices?: [number, number][] }>(`/rwas/${encodeURIComponent(id)}/market_chart`, {
      days: DAYS[range],
      interval: range === '1y' ? 'daily' : undefined,
    }),
  )
  return summarize(range, r.value.tokenized_prices ?? [])
}

// ------------------------------------------------------------------ token → asset

/** Assets whose name appears as whole words in a token's name, longest first ("Apple" in "Apple xStock"). */
export function candidateAssets(list: RwaListItem[], tokenName: string, max = 3): RwaListItem[] {
  const n = ` ${tokenName.toLowerCase().replace(/[^a-z0-9&.]+/g, ' ')} `
  return list
    .filter((r) => r.name.length >= 2 && n.includes(` ${r.name.toLowerCase().replace(/[^a-z0-9&.]+/g, ' ').trim()} `))
    .sort((a, b) => b.name.length - a.name.length)
    .slice(0, max)
}

/** The asset a token belongs to, checked against the asset's own token list. `hint` is an asset id the app already knows. */
export async function assetForToken(coinId: string, name: string, hint?: string | null): Promise<string | null> {
  const known = assetOfToken.get(coinId)
  if (known) return known
  const r = await cached(
    `rwa-of:${coinId}:${hint ?? ''}`,
    6 * 3_600_000,
    async () => {
      const tries = hint ? [hint] : candidateAssets((await rwaList()).value, name).map((c) => c.id)
      for (const id of tries) {
        try {
          if ((await rwaRaw(id)).value.tokens?.some((t) => t.id === coinId)) return id
        } catch {
          // Try the next candidate.
        }
      }
      return null
    },
  )
  return r.value
}

// ------------------------------------------------------------------ token page extras

export interface TokenMarketDto {
  chains: string[]
  rwa: {
    id: string
    name: string
    symbol: string
    image: string
    avgPrice: number
    tokens: number
    premiumPct: number | null
    /** The asset's other tokens on Solana, for a token that isn't. */
    onSolana: { id: string; symbol: string; issuer: string | null; image: string | null; premiumPct: number | null }[]
  } | null
  solana: {
    dexPrice: number | null
    volume24hUsd: number | null
    poolCount: number
    pools: { name: string; dex: string | null; liquidityUsd: number; volume24hUsd: number }[]
  } | null
}

export async function tokenMarket(
  coin: { id: string; name: string; price: number; platforms: Record<string, string>; categories: string[] },
  hint?: string | null,
): Promise<TokenMarketDto> {
  const chains = Object.keys(coin.platforms ?? {}).filter((k) => k && coin.platforms[k])
  const solanaAddress = coin.platforms?.['solana'] || null

  let rwa: TokenMarketDto['rwa'] = null
  const tokenized = !!hint || coin.categories.some((c) => /tokeni[sz]ed/i.test(c))
  if (tokenized) {
    const assetId = await assetForToken(coin.id, coin.name, hint).catch(() => null)
    const d = assetId ? await rwaDetail(assetId).catch(() => null) : null
    if (d) {
      rwa = {
        id: d.id,
        name: d.name,
        symbol: d.symbol,
        image: d.image,
        avgPrice: d.price,
        tokens: d.tokens ?? d.tokenList.length,
        premiumPct: premium(coin.price, d.price),
        onSolana: solanaAddress
          ? []
          : d.tokenList
              .filter((t) => t.solanaAddress && t.id !== coin.id)
              .map((t) => ({ id: t.id, symbol: t.symbol, issuer: t.issuer, image: t.image, premiumPct: t.premiumPct })),
      }
    }
  }

  let solana: TokenMarketDto['solana'] = null
  if (solanaAddress) {
    const [price, pools] = await Promise.all([
      solanaTokenPrice(solanaAddress).then((r) => r.value).catch(() => null),
      solanaPools(solanaAddress).then((r) => r.value).catch(() => null),
    ])
    const main = pools ? mainPools(pools, solanaAddress) : []
    solana = {
      dexPrice: price?.priceUsd ?? null,
      volume24hUsd: price?.volume24hUsd ?? null,
      poolCount: pools?.length ?? 0,
      pools: main.slice(0, 4).map((p) => ({ name: p.name, dex: p.dex, liquidityUsd: p.reserveUsd, volume24hUsd: p.volume24hUsd })),
    }
  }
  return { chains, rwa, solana }
}
