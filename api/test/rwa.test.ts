import { describe, expect, it } from 'vitest'
import type { Pool } from '../src/coingecko/client'
import { candidateAssets, mainPools, matchRwas, premium } from '../src/coingecko/rwa'

const list = [
  { id: 'apple', symbol: 'aapl', name: 'Apple', asset_type: 'stock' },
  { id: 'apple-hospitality', symbol: 'aple', name: 'Apple Hospitality REIT', asset_type: 'stock' },
  { id: 'gold', symbol: 'xau', name: 'Gold', asset_type: 'commodity' },
  { id: 'spdr', symbol: 'spy', name: 'SPDR S&P 500 ETF Trust', asset_type: 'etf' },
]

const SOL = 'So11111111111111111111111111111111111111112'
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
const pool = (base: string, quote: string, reserveUsd: number): Pool => ({ address: base + quote, name: '', reserveUsd, volume24hUsd: 0, dex: null, base, quote })

describe('tokenized assets', () => {
  it('searches by symbol or name, starts-with first', () => {
    expect(matchRwas(list, 'aapl').map((r) => r.id)).toEqual(['apple'])
    expect(matchRwas(list, 'apple').map((r) => r.id)).toEqual(['apple', 'apple-hospitality'])
    expect(matchRwas(list, 's&p').map((r) => r.id)).toEqual(['spdr'])
    expect(matchRwas(list, 'a')).toEqual([])
  })
  it('finds the asset a token is named after, longest name first', () => {
    expect(candidateAssets(list, 'Apple xStock').map((r) => r.id)).toEqual(['apple'])
    expect(candidateAssets(list, 'Apple (Ondo Tokenized Stock)').map((r) => r.id)).toEqual(['apple'])
    expect(candidateAssets(list, 'Apple Hospitality REIT xStock').map((r) => r.id)).toEqual(['apple-hospitality', 'apple'])
    expect(candidateAssets(list, 'Pineapple Coin')).toEqual([])
  })
  it('keeps only pools against SOL, USDC or USDT', () => {
    const pools = [pool('JUNK', 'TOK', 900), pool('TOK', USDC, 500), pool(SOL, 'TOK', 300), pool('TOK', 'OTHER', 800)]
    expect(mainPools(pools, 'TOK').map((p) => p.reserveUsd)).toEqual([500, 300])
  })
  it('measures a token against the average', () => {
    expect(premium(340.39, 339.78)).toBeCloseTo(0.1795, 3)
    expect(premium(null, 339.78)).toBeNull()
  })
})
