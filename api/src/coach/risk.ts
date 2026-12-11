/**
 * Risk label for a Grow pick, from CoinGecko data. Plain-language reasons so
 * the app can say exactly why a token is risky.
 */
import type { RiskLabel } from './engine'

export interface RiskInputs {
  /** Price change percentages (signed). */
  change24hPct?: number | null
  change7dPct?: number | null
  change30dPct?: number | null
  marketCapUsd?: number | null
  /** Largest Solana pool reserve, if the token trades on Solana. */
  liquidityUsd?: number | null
  /** Share of supply held by the top 10 wallets, 0 to 100. */
  top10HolderPct?: number | null
  /** CoinGecko categories, lowercased ids or names. */
  categories?: string[]
}

export interface Risk {
  label: RiskLabel
  score: number
  reasons: string[]
}

export function usdShort(n: number): string {
  const a = Math.abs(n)
  if (a >= 1e9) return `$${(n / 1e9).toFixed(1).replace(/\.0$/, '')}B`
  if (a >= 1e6) return `$${(n / 1e6).toFixed(1).replace(/\.0$/, '')}M`
  if (a >= 1e3) return `$${Math.round(n / 1e3)}k`
  return `$${Math.round(n)}`
}

export function riskLabel(i: RiskInputs): Risk {
  let score = 0
  const reasons: string[] = []

  const vol30 = Math.abs(i.change30dPct ?? 0)
  const vol7 = Math.abs(i.change7dPct ?? 0)
  const vol24 = Math.abs(i.change24hPct ?? 0)
  if (vol30 > 50) {
    score += 2
    reasons.push(`Price moved ${Math.round(vol30)}% in 30 days`)
  } else if (vol30 > 25) {
    score += 1
    reasons.push(`Price moved ${Math.round(vol30)}% in 30 days`)
  }
  if (vol7 > 20) {
    score += 1
    reasons.push(`Price moved ${Math.round(vol7)}% in 7 days`)
  }
  if (vol24 > 15) {
    score += 1
    reasons.push(`Price moved ${Math.round(vol24)}% today`)
  }

  if (i.liquidityUsd != null) {
    if (i.liquidityUsd < 100_000) {
      score += 3
      reasons.push(`Real liquidity is only ${usdShort(i.liquidityUsd)}`)
    } else if (i.liquidityUsd < 1_000_000) {
      score += 1
      reasons.push(`Real liquidity is ${usdShort(i.liquidityUsd)}`)
    }
  }

  if (i.top10HolderPct != null) {
    if (i.top10HolderPct > 50) {
      score += 2
      reasons.push(`Top 10 wallets hold ${Math.round(i.top10HolderPct)}%`)
    } else if (i.top10HolderPct > 30) {
      score += 1
      reasons.push(`Top 10 wallets hold ${Math.round(i.top10HolderPct)}%`)
    }
  }

  if (i.marketCapUsd != null && i.marketCapUsd > 0) {
    if (i.marketCapUsd < 10_000_000) {
      score += 2
      reasons.push(`Small market cap (${usdShort(i.marketCapUsd)})`)
    } else if (i.marketCapUsd < 100_000_000) {
      score += 1
      reasons.push(`Market cap ${usdShort(i.marketCapUsd)}`)
    }
  }

  const cats = (i.categories ?? []).map((c) => c.toLowerCase())
  const isMeme = cats.some((c) => c.includes('meme'))
  if (isMeme) {
    score += 1
    reasons.unshift('Memecoin: prices swing on hype')
  }

  let label: RiskLabel = score >= 4 ? 'high' : score >= 2 ? 'medium' : 'low'
  // Spec: memecoins are always high risk, and the app warns before one goes in.
  if (isMeme) label = 'high'
  if (reasons.length === 0) reasons.push('Steady price and deep markets')
  return { label, score, reasons }
}
