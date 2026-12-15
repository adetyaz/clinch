export function usd(n: number, opts: { cents?: boolean; sign?: boolean } = {}): string {
  const cents = opts.cents ?? (Math.abs(n) < 100 && n % 1 !== 0)
  const s = Math.abs(n).toLocaleString('en-US', {
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 0,
  })
  const sign = n < 0 ? '−' : opts.sign && n > 0 ? '+' : ''
  return `${sign}$${s}`
}

/** Token prices: memecoins need many significant digits. */
export function price(n: number): string {
  if (n >= 1) return usd(n, { cents: true })
  if (n >= 0.01) return `$${n.toFixed(4)}`
  return `$${n.toPrecision(3)}`
}

export function pct(n: number | null | undefined, digits = 1): string {
  if (n == null || !Number.isFinite(n)) return '—'
  const sign = n > 0 ? '+' : n < 0 ? '−' : ''
  return `${sign}${Math.abs(n).toFixed(digits)}%`
}

/** $944.2B, $12.4M, $277K, $1.6K; under $1,000 in full. */
export function compactUsd(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return '—'
  const a = Math.abs(n)
  const sign = n < 0 ? '−' : ''
  if (a >= 1e12) return `${sign}${(a / 1e12).toFixed(2)}T`
  if (a >= 1e9) return `${sign}${(a / 1e9).toFixed(1)}B`
  if (a >= 1e6) return `${sign}${(a / 1e6).toFixed(1)}M`
  if (a >= 1e4) return `${sign}${Math.round(a / 1e3)}K`
  if (a >= 1e3) return `${sign}${(a / 1e3).toFixed(1)}K`
  return usd(n)
}

/** A price as a short label: whole dollars from $1,000 up. */
export function priceLabel(n: number): string {
  return n >= 1000 ? usd(n) : price(n)
}

export function tokenAmount(n: number): string {
  if (n === 0) return '0'
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`
  if (n >= 1_000) return n.toLocaleString('en-US', { maximumFractionDigits: 0 })
  if (n >= 1) return n.toFixed(3)
  return n.toPrecision(3)
}

export function shortDate(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export function timeLeft(days: number): string {
  if (days <= 0) return 'Due'
  if (days === 1) return '1 day left'
  if (days < 60) return `${days} days left`
  const months = Math.round(days / 30.44)
  return `${months} months left`
}

export function ago(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  return `${Math.floor(s / 86400)} d ago`
}

export function short(addr: string, n = 4): string {
  return addr.length > n * 2 + 1 ? `${addr.slice(0, n)}…${addr.slice(-n)}` : addr
}

/** Same schedule as the coach: max share in Grow by time left. */
export function growCapPct(daysLeft: number): number {
  const months = daysLeft / 30.44
  if (months > 12) return 70
  if (months > 6) return 50
  if (months > 3) return 30
  if (months >= 1) return 15
  return 0
}
