import { describe, expect, it } from 'vitest'
import { activityAmount, amountFromSummary } from '../src/services/activity'

describe('amountFromSummary', () => {
  it('reads the first dollar figure', () => {
    expect(amountFromSummary('Created Home Depot with $1,000')).toBe(1000)
    expect(amountFromSummary('Moved $12.50 from BTC to Safe')).toBe(12.5)
  })
  it('returns null when there is none', () => {
    expect(amountFromSummary('Bought 2 Grow picks')).toBeNull()
    expect(amountFromSummary(undefined)).toBeNull()
  })
})

describe('activityAmount', () => {
  it('prefers the stored amount', () => {
    expect(activityAmount('buy', { amountUsd: 150, summary: 'Bought 2 Grow picks' }, null)).toEqual({ amountUsd: 150, flow: 'move' })
  })
  it('falls back to the summary for older rows', () => {
    expect(activityAmount('create_goal', { summary: 'Created Trip with $1,000' }, null)).toEqual({ amountUsd: 1000, flow: 'out' })
    expect(activityAmount('withdraw', { summary: 'Withdrew $2,400' }, null)).toEqual({ amountUsd: 2400, flow: 'in' })
  })
  it('uses the configured claim for older faucet rows', () => {
    expect(activityAmount('faucet', { summary: 'Claimed test USDC' }, 1000)).toEqual({ amountUsd: 1000, flow: 'in' })
  })
  it('leaves older buys without an amount', () => {
    expect(activityAmount('buy', { summary: 'Bought 3 Grow picks' }, 1000)).toEqual({ amountUsd: null, flow: 'move' })
  })
  it('has no amount for moves that are not money', () => {
    expect(activityAmount('settings', { summary: 'Auto-clinch off' }, 1000)).toEqual({ amountUsd: null, flow: null })
    expect(activityAmount('clinch', { summary: 'Clinched the goal' }, 1000)).toEqual({ amountUsd: null, flow: null })
  })
})
