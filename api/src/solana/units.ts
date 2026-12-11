/**
 * Unit conversions. Mirrors programs/clinch/src/math.rs exactly (bigint maths),
 * so quotes shown in the app match what the program will do.
 */

export const USDC_DECIMALS = 6
export const PRICE_SCALE = 1_000_000_000_000n // USD per whole token x 10^12
const USDC_UNIT = 10n ** BigInt(USDC_DECIMALS)

/** USD float -> USDC base units (rounded down to the cent's sub-unit). */
export function usdToBase(usd: number): bigint {
  if (!Number.isFinite(usd) || usd < 0) throw new Error('Bad USD amount')
  return BigInt(Math.floor(usd * 1e6 + 1e-6))
}

export function baseToUsd(base: bigint): number {
  return Number(base) / 1e6
}

/**
 * USD price float -> program price (u64, scaled 10^12). Uses the decimal
 * string so tiny prices keep their digits.
 */
export function priceToScaled(usd: number): bigint {
  if (!Number.isFinite(usd) || usd <= 0) throw new Error('Bad price')
  const [intPart, frac = ''] = usd.toFixed(12).split('.')
  const scaled = BigInt(intPart!) * PRICE_SCALE + BigInt((frac + '000000000000').slice(0, 12))
  if (scaled <= 0n) throw new Error('Price too small to represent')
  if (scaled > 18_446_744_073_709_551_615n) throw new Error('Price too large')
  return scaled
}

/** Mirror decimals so both tiny and huge prices keep precision without overflow. */
export function mirrorDecimalsFor(usdPrice: number): number {
  if (usdPrice >= 1) return 9
  if (usdPrice >= 0.0001) return 6
  return 3
}

export function usdcToTokens(usdc: bigint, price: bigint, decimals: number): bigint {
  if (price <= 0n) throw new Error('Zero price')
  return (usdc * 10n ** BigInt(decimals) * PRICE_SCALE) / (price * USDC_UNIT)
}

export function tokensToUsdc(tokens: bigint, price: bigint, decimals: number): bigint {
  if (price <= 0n) throw new Error('Zero price')
  return (tokens * price * USDC_UNIT) / (10n ** BigInt(decimals) * PRICE_SCALE)
}

export function tokensToWhole(tokens: bigint, decimals: number): number {
  return Number(tokens) / 10 ** decimals
}

/** Tokens to sell so the sale raises at least `usdc` (rounded up), capped at balance. */
export function tokensForUsdcCeil(usdc: bigint, price: bigint, decimals: number): bigint {
  const num = usdc * 10n ** BigInt(decimals) * PRICE_SCALE
  const den = price * USDC_UNIT
  return (num + den - 1n) / den
}
