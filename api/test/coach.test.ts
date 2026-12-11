import { describe, expect, it } from 'vitest'
import {
  expectedValue,
  extendedDeadline,
  growCapPct,
  planGoal,
  statusFor,
  type GoalState,
  type PickState,
} from '../src/coach/engine'
import { acceptReword, optionLabel, templateMessage } from '../src/coach/message'
import { riskLabel } from '../src/coach/risk'

const DAY = 86_400_000
const created = new Date('2026-01-01T00:00:00Z')

function goal(over: Partial<GoalState> = {}): GoalState {
  return {
    id: 'g1',
    name: 'Zanzibar',
    targetUsd: 5_000,
    startUsd: 1_000,
    createdAt: created,
    deadline: new Date(created.getTime() + 200 * DAY),
    autoClinch: true,
    status: 'active',
    safeUsd: 1_000,
    picks: [],
    ...over,
  }
}

const pick = (over: Partial<PickState> = {}): PickState => ({
  coingeckoId: 'solana',
  symbol: 'sol',
  amount: 1,
  price: 100,
  change24hPct: 1,
  ...over,
})

describe('path and status', () => {
  it('expected value is a straight line from start to target', () => {
    const g = goal()
    expect(expectedValue(g, created)).toBe(1_000)
    expect(expectedValue(g, new Date(created.getTime() + 100 * DAY))).toBe(3_000)
    expect(expectedValue(g, new Date(created.getTime() + 400 * DAY))).toBe(5_000)
  })

  it('status thresholds: green at or above, amber within 10%, red below', () => {
    expect(statusFor(3_000, 3_000)).toBe('green')
    expect(statusFor(2_700, 3_000)).toBe('amber')
    expect(statusFor(2_699, 3_000)).toBe('red')
  })

  it('safety schedule caps Grow by time left', () => {
    expect(growCapPct(400)).toBe(70)
    expect(growCapPct(300)).toBe(50)
    expect(growCapPct(120)).toBe(30)
    expect(growCapPct(45)).toBe(15)
    expect(growCapPct(20)).toBe(0)
  })
})

describe('planGoal', () => {
  it('on track: green, no catch-up options', () => {
    const now = new Date(created.getTime() + 100 * DAY) // expected 3,000
    const p = planGoal(goal({ safeUsd: 2_000, picks: [pick({ amount: 10, price: 110 })] }), now)
    expect(p.status).toBe('green')
    expect(p.totalUsd).toBe(3_100)
    expect(p.options.find((o) => o.kind === 'top_up')).toBeUndefined()
  })

  it('behind: top up by the gap and offers a later date', () => {
    const now = new Date(created.getTime() + 100 * DAY) // expected 3,000
    const p = planGoal(goal({ safeUsd: 2_000, picks: [pick({ amount: 5, price: 100 })] }), now) // 2,500
    expect(p.status).toBe('red')
    expect(p.gapUsd).toBe(500)
    const top = p.options.find((o) => o.kind === 'top_up')
    expect(top).toEqual({ kind: 'top_up', amountUsd: 500 })
    const ext = p.options.find((o) => o.kind === 'extend_date')
    expect(ext && ext.kind === 'extend_date' && ext.newDeadline.getTime()).toBeGreaterThan(goal().deadline.getTime())
  })

  it('extended deadline puts today on the new straight line', () => {
    const now = new Date(created.getTime() + 100 * DAY)
    const g = goal()
    const nd = extendedDeadline(g, 2_500, now)!
    // Path from 1,000 at day 0 to 5,000 at nd passes 2,500 at day 100 => nd ~ day 267
    const onPath = expectedValue({ ...g, deadline: nd }, now)
    expect(Math.abs(onPath - 2_500)).toBeLessThan(10)
    expect(Math.round((nd.getTime() - created.getTime()) / DAY)).toBe(267)
  })

  it('no extend option when the goal has not grown past its start', () => {
    expect(extendedDeadline(goal(), 900, new Date(created.getTime() + 50 * DAY))).toBeNull()
  })

  it('a crashing pick raises a danger with move-to-Safe first among moves', () => {
    const now = new Date(created.getTime() + 10 * DAY)
    const p = planGoal(
      goal({ safeUsd: 1_000, picks: [pick({ coingeckoId: 'pepe', symbol: 'pepe', amount: 1_000_000, price: 0.0003, change24hPct: -32 })] }),
      now,
    )
    expect(p.dangers).toHaveLength(1)
    const move = p.options.find((o) => o.kind === 'move_to_safe')
    expect(move).toMatchObject({ kind: 'move_to_safe', reason: 'danger', amountUsd: 300 })
    expect(templateMessage('Zanzibar', p).body).toBe('PEPE dropped 32% today. Move $300 from PEPE to Safe?')
  })

  it('liquidity drop and sell pressure count as danger', () => {
    const p = planGoal(
      goal({
        picks: [
          pick({ liquidityUsd: 60_000, prevLiquidityUsd: 100_000 }),
          pick({ coingeckoId: 'x', symbol: 'x', sells1hUsd: 40_000, buys1hUsd: 5_000 }),
        ],
      }),
      new Date(created.getTime() + DAY),
    )
    expect(p.dangers.map((d) => d.reasons[0]!.kind)).toEqual(['liquidity_drop', 'sell_pressure'])
  })

  it('suggests moving the excess over the schedule cap to Safe', () => {
    // 45 days left => cap 15%. Total 4,000 with 2,000 in Grow => excess 1,400.
    const g = goal({ deadline: new Date(created.getTime() + 245 * DAY), safeUsd: 2_000, picks: [pick({ amount: 20, price: 100 })] })
    const p = planGoal(g, new Date(created.getTime() + 200 * DAY))
    expect(p.growCapPct).toBe(15)
    const move = p.options.find((o) => o.kind === 'move_to_safe')
    expect(move).toMatchObject({ reason: 'schedule', amountUsd: 1_400 })
  })

  it('reaching the target says clinch', () => {
    const p = planGoal(goal({ safeUsd: 4_000, picks: [pick({ amount: 13, price: 100 })] }), new Date(created.getTime() + 50 * DAY))
    expect(p.shouldClinch).toBe(true)
    expect(p.options[0]).toEqual({ kind: 'clinch' })
  })

  it('a clinched goal is never re-clinched or told to catch up', () => {
    const p = planGoal(goal({ status: 'clinched', safeUsd: 5_000, picks: [pick({ amount: 3, price: 100 })] }))
    expect(p.shouldClinch).toBe(false)
    expect(p.options.find((o) => o.kind === 'top_up')).toBeUndefined()
  })
})

describe('messages', () => {
  it('behind message carries the gap and options with numbers', () => {
    const now = new Date(created.getTime() + 100 * DAY)
    const p = planGoal(goal({ safeUsd: 2_000, picks: [pick({ amount: 5, price: 100 })] }), now)
    const m = templateMessage('Zanzibar', p)
    expect(m.body).toContain("You're $500 behind on Zanzibar.")
    expect(m.body).toContain('Top up $500')
  })

  it('on-track message', () => {
    const p = planGoal(goal({ safeUsd: 2_340, deadline: new Date(created.getTime() + 150 * DAY) }), new Date(created.getTime() + 28 * DAY))
    expect(templateMessage('Zanzibar', p).body).toBe('On track. $2,340 of $5,000, 4 months to go.')
  })

  it('clinched message', () => {
    const p = planGoal(goal())
    expect(templateMessage('Zanzibar', p, { clinched: true, clinchedSafeUsd: 5_000, clinchedGrowUsd: 300 }).body).toBe(
      'Zanzibar: $5,000 is safe. $300 is still growing.',
    )
  })

  it('LLM rewording must keep every number and stay short', () => {
    const m = { title: 't', body: 'b', facts: ['$500', '$300'] }
    expect(acceptReword('You are $500 behind. Move $300 to Safe?', m)).toBe(true)
    expect(acceptReword('You are a bit behind. Move some to Safe?', m)).toBe(false)
    expect(acceptReword(Array(41).fill('$500 $300').join(' '), m)).toBe(false)
  })

  it('option labels', () => {
    expect(optionLabel({ kind: 'top_up', amountUsd: 180 })).toBe('Top up $180')
    expect(optionLabel({ kind: 'move_to_safe', amountUsd: 300, reason: 'danger', from: [{ coingeckoId: 'solana', symbol: 'sol', amountUsd: 300 }] })).toBe(
      'Move $300 from SOL to Safe',
    )
  })
})

describe('risk labels', () => {
  it('deep, steady assets are low risk', () => {
    expect(riskLabel({ change30dPct: 4, change7dPct: 1, marketCapUsd: 50e9, liquidityUsd: 50e6 }).label).toBe('low')
  })

  it('thin liquidity is high risk with a plain reason', () => {
    const r = riskLabel({ change30dPct: 80, liquidityUsd: 40_000, marketCapUsd: 3e6 })
    expect(r.label).toBe('high')
    expect(r.reasons).toContain('Real liquidity is only $40k')
  })

  it('memecoins are always high risk, with the memecoin reason first', () => {
    const r = riskLabel({ marketCapUsd: 5e9, categories: ['Meme'] })
    expect(r.label).toBe('high')
    expect(r.reasons[0]).toBe('Memecoin: prices swing on hype')
  })
})
