import { describe, expect, it } from 'vitest'
import { summarize, thin } from '../src/coingecko/chart'

const series = (n: number): [number, number][] => Array.from({ length: n }, (_, i) => [i * 1000, 100 + i])

describe('price chart', () => {
  it('thins to at most 120 points, keeping the first and last', () => {
    const t = thin(series(721))
    expect(t).toHaveLength(120)
    expect(t[0]).toEqual([0, 100])
    expect(t.at(-1)).toEqual([720_000, 820])
    expect(thin(series(31))).toHaveLength(31)
  })
  it('summarizes high, low and change from the full series', () => {
    const c = summarize('30d', [[0, 100], [1, 150], [2, 50], [3, 80]])!
    expect(c.high).toBe(150)
    expect(c.low).toBe(50)
    expect(c.changePct).toBeCloseTo(-20)
  })
  it('drops bad points and needs two to draw', () => {
    expect(summarize('1d', [[0, 0], [1, NaN], [2, 5]])).toBeNull()
  })
})
