/** Token browsing, risk labels and on-chain danger signals built on CoinGecko. */
import { riskLabel, type Risk } from '../coach/risk'
import { categoriesList, coin, markets, poolFlow1h, search, solanaPools, stablecoinIds, top10HolderPct, type Market } from './client'

/** Featured categories for the picker. Matched against /coins/categories/list at runtime. */
const FEATURED: { key: string; label: string; ids: string[]; namePattern: RegExp }[] = [
  { key: 'popular', label: 'Popular', ids: [], namePattern: /^$/ },
  { key: 'meme', label: 'Memecoins', ids: ['meme-token'], namePattern: /^meme$/i },
  { key: 'gold', label: 'Gold', ids: ['tokenized-gold'], namePattern: /tokenized gold/i },
  { key: 'stocks', label: 'Stocks', ids: ['tokenized-stock'], namePattern: /tokenized stock/i },
  { key: 'rwa', label: 'Real-world assets', ids: ['real-world-assets-rwa'], namePattern: /^real world assets/i },
  { key: 'defi', label: 'DeFi', ids: ['decentralized-finance-defi'], namePattern: /^decentralized finance/i },
  { key: 'ai', label: 'AI', ids: ['artificial-intelligence'], namePattern: /^artificial intelligence/i },
  { key: 'l1', label: 'Layer 1', ids: ['layer-1'], namePattern: /^layer 1/i },
  { key: 'solana', label: 'Solana ecosystem', ids: ['solana-ecosystem'], namePattern: /^solana ecosystem/i },
]

export interface Category {
  key: string
  label: string
  categoryId: string | null
}

export async function featuredCategories(): Promise<Category[]> {
  let list: { category_id: string; name: string }[] = []
  try {
    list = (await categoriesList()).value
  } catch {
    // Without the list, fall back to the known ids.
  }
  const out: Category[] = []
  for (const f of FEATURED) {
    if (f.key === 'popular') {
      out.push({ key: f.key, label: f.label, categoryId: null })
      continue
    }
    const byId = list.find((c) => f.ids.includes(c.category_id))
    const byName = list.find((c) => f.namePattern.test(c.name))
    const id = byId?.category_id ?? byName?.category_id ?? (list.length === 0 ? f.ids[0]! : null)
    if (id) out.push({ key: f.key, label: f.label, categoryId: id })
  }
  return out
}

export interface TokenRow {
  id: string
  symbol: string
  name: string
  image: string
  price: number
  change24hPct: number | null
  change7dPct: number | null
  change30dPct: number | null
  marketCapUsd: number | null
  risk: Risk
}

function toRow(m: Market, categories: string[] = []): TokenRow | null {
  if (!m.current_price || m.current_price <= 0) return null // no price, not listed
  return {
    id: m.id,
    symbol: m.symbol,
    name: m.name,
    image: m.image,
    price: m.current_price,
    change24hPct: m.price_change_percentage_24h,
    change7dPct: m.price_change_percentage_7d_in_currency ?? null,
    change30dPct: m.price_change_percentage_30d_in_currency ?? null,
    marketCapUsd: m.market_cap,
    risk: riskLabel({
      change24hPct: m.price_change_percentage_24h,
      change7dPct: m.price_change_percentage_7d_in_currency,
      change30dPct: m.price_change_percentage_30d_in_currency,
      marketCapUsd: m.market_cap,
      categories,
    }),
  }
}

export async function listTokens(opts: { categoryId?: string | null; q?: string; page?: number }): Promise<{ tokens: TokenRow[]; stale: boolean }> {
  if (opts.q && opts.q.trim().length >= 2) {
    const s = await search(opts.q.trim())
    const ids = s.value.coins.slice(0, 30).map((c) => c.id)
    if (ids.length === 0) return { tokens: [], stale: s.stale }
    const m = await markets({ ids, perPage: 30 })
    // Keep search relevance order.
    const byId = new Map(m.value.map((x) => [x.id, x]))
    const stable = await stablecoinIds()
    const rows = ids.map((id) => byId.get(id)).filter((x): x is Market => !!x && !stable.has(x.id)).map((x) => toRow(x))
    return { tokens: rows.filter((r): r is TokenRow => !!r), stale: m.stale || s.stale }
  }
  const isMeme = !!opts.categoryId && /meme/.test(opts.categoryId)
  const [m, stable] = await Promise.all([markets({ category: opts.categoryId ?? undefined, page: opts.page ?? 1, perPage: 50 }), stablecoinIds()])
  const rows = m.value.filter((x) => !stable.has(x.id)).map((x) => toRow(x, isMeme ? ['meme'] : []))
  return { tokens: rows.filter((r): r is TokenRow => !!r), stale: m.stale }
}

export interface TokenDetail extends TokenRow {
  solanaAddress: string | null
  liquidityUsd: number | null
  top10HolderPct: number | null
  topPool: string | null
  categories: string[]
  /** Shown before adding a high-risk pick. */
  warning: string | null
}

export async function tokenDetail(id: string): Promise<TokenDetail | null> {
  const c = (await coin(id)).value
  const md = c.market_data
  const price = md?.current_price?.usd
  if (!price || price <= 0) return null
  const solanaAddress = c.platforms?.['solana'] || null

  let liquidityUsd: number | null = null
  let topPool: string | null = null
  let holders: number | null = null
  if (solanaAddress) {
    try {
      const pools = (await solanaPools(solanaAddress)).value
      liquidityUsd = pools[0]?.reserveUsd ?? null
      topPool = pools[0]?.address ?? null
    } catch {
      // On-chain data is a bonus; the label still works without it.
    }
    holders = await top10HolderPct(solanaAddress)
  }

  const risk = riskLabel({
    change24hPct: md?.price_change_percentage_24h,
    change7dPct: md?.price_change_percentage_7d,
    change30dPct: md?.price_change_percentage_30d,
    marketCapUsd: md?.market_cap?.usd,
    liquidityUsd,
    top10HolderPct: holders,
    categories: c.categories ?? [],
  })

  let warning: string | null = null
  if (risk.label === 'high') {
    warning =
      liquidityUsd != null && liquidityUsd < 1_000_000
        ? `This token's real liquidity is ${risk.reasons.find((r) => r.startsWith('Real liquidity'))?.replace(/^Real liquidity is (only )?/, '') ?? '$' + Math.round(liquidityUsd)}. Big swings are likely.`
        : risk.reasons[0]?.startsWith('Memecoin')
          ? `${c.symbol.toUpperCase()} is a memecoin. Its price can swing hard on hype, so a big drop could set your goal back.`
          : `${risk.reasons[0] ?? 'This token is high risk'}. Big swings are likely.`
  }

  return {
    id: c.id,
    symbol: c.symbol,
    name: c.name,
    image: c.image?.large ?? c.image?.small ?? '',
    price,
    change24hPct: md?.price_change_percentage_24h ?? null,
    change7dPct: md?.price_change_percentage_7d ?? null,
    change30dPct: md?.price_change_percentage_30d ?? null,
    marketCapUsd: md?.market_cap?.usd ?? null,
    risk,
    solanaAddress,
    liquidityUsd,
    top10HolderPct: holders,
    topPool,
    categories: c.categories ?? [],
    warning,
  }
}

/** Danger inputs for a pick: real liquidity and last-hour flow on its top Solana pool. */
export async function dangerSignals(id: string): Promise<{ liquidityUsd: number | null; sells1hUsd: number | null; buys1hUsd: number | null }> {
  try {
    const c = (await coin(id)).value
    const addr = c.platforms?.['solana']
    if (!addr) return { liquidityUsd: null, sells1hUsd: null, buys1hUsd: null }
    const pools = (await solanaPools(addr)).value
    const top = pools[0]
    if (!top) return { liquidityUsd: null, sells1hUsd: null, buys1hUsd: null }
    const flow = await poolFlow1h(top.address, addr).then((r) => r.value).catch(() => null)
    return { liquidityUsd: top.reserveUsd, sells1hUsd: flow?.sells ?? null, buys1hUsd: flow?.buys ?? null }
  } catch {
    return { liquidityUsd: null, sells1hUsd: null, buys1hUsd: null }
  }
}
