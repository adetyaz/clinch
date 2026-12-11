import { describe, expect, it } from 'vitest'
import { mirrorDecimalsFor, priceToScaled, tokensForUsdcCeil, tokensToUsdc, usdcToTokens, usdToBase } from '../src/solana/units'

// Same vectors as programs/clinch/src/math.rs tests, so TS and Rust agree.
describe('units match the program maths', () => {
  it('memecoin', () => {
    const price = priceToScaled(0.00001234)
    expect(price).toBe(12_340_000n)
    expect(usdcToTokens(50_000_000n, price, 6)).toBe(4_051_863_857_374n)
  })

  it('bitcoin', () => {
    const price = priceToScaled(98_765)
    expect(usdcToTokens(1_000_000_000n, price, 9)).toBe(10_125_044n)
  })

  it('partial clinch sale', () => {
    const price = priceToScaled(200)
    expect(tokensForUsdcCeil(300_000_000n, price, 9)).toBe(1_500_000_000n)
    expect(tokensToUsdc(1_500_000_000n, price, 9)).toBe(300_000_000n)
  })

  it('price keeps 12 decimal places and rejects zero', () => {
    expect(priceToScaled(1)).toBe(1_000_000_000_000n)
    expect(priceToScaled(4123.456789)).toBe(4_123_456_789_000_000n)
    expect(() => priceToScaled(0)).toThrow()
    expect(() => priceToScaled(1e-13)).toThrow()
  })

  it('usd to base units', () => {
    expect(usdToBase(5000)).toBe(5_000_000_000n)
    expect(usdToBase(0.1 + 0.2)).toBe(300_000n)
  })

  it('mirror decimals by price', () => {
    expect(mirrorDecimalsFor(98_765)).toBe(9)
    expect(mirrorDecimalsFor(0.5)).toBe(6)
    expect(mirrorDecimalsFor(0.00001)).toBe(3)
  })
})
