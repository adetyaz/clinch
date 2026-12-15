/**
 * A token's price line for the token page, with 24H / 7D / 30D / 1Y buttons.
 * Red when the range is down, green when up. High and low labels are plain text
 * over the chart, so they never clip at the edges.
 */
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { View } from 'react-native'
import Svg, { Circle, Line, Path } from 'react-native-svg'
import { api } from '../lib/api'
import type { ChartRange } from '../lib/api-types'
import { priceLabel } from '../lib/format'
import { Bone, COLOR, Press, T } from './ui'

const RANGES: { key: ChartRange; label: string }[] = [
  { key: '1d', label: '24H' },
  { key: '7d', label: '7D' },
  { key: '30d', label: '30D' },
  { key: '1y', label: '1Y' },
]

const H = 92
const PAD_Y = 6
const PAD_X = 4
const LABEL_W = 96

/** `asset`: a tokenized asset's line (the average of its tokens) instead of a coin's. */
export function PriceChart({ id, asset }: { id: string; asset?: boolean }) {
  const [range, setRange] = useState<ChartRange>('30d')
  const [w, setW] = useState(0)
  const q = useQuery({
    queryKey: [asset ? 'rwa-chart' : 'chart', id, range],
    queryFn: () => (asset ? api.rwaChart(id, range) : api.chart(id, range)),
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
  })
  const c = q.data

  let body = null
  if (c && w > 0) {
    const t0 = c.points[0]![0]
    const t1 = c.points[c.points.length - 1]![0]
    const span = Math.max(1, t1 - t0)
    const spread = Math.max(c.high - c.low, c.high * 1e-6)
    const x = (t: number) => PAD_X + ((t - t0) / span) * (w - PAD_X * 2)
    const y = (p: number) => PAD_Y + ((c.high - p) / spread) * (H - PAD_Y * 2)
    const d = c.points.map(([t, p], i) => `${i ? 'L' : 'M'}${x(t).toFixed(1)} ${y(p).toFixed(1)}`).join(' ')
    const color = c.changePct >= 0 ? COLOR.good : COLOR.bad
    const [lt, lp] = c.points[c.points.length - 1]!
    const hiT = c.points.reduce((a, b) => (b[1] > a[1] ? b : a))[0]
    const loT = c.points.reduce((a, b) => (b[1] < a[1] ? b : a))[0]
    const labelLeft = (t: number) => Math.min(Math.max(x(t) - LABEL_W / 2, 0), w - LABEL_W)
    body = (
      <>
        <Svg width={w} height={H}>
          <Line
            x1={0}
            x2={w}
            y1={y(c.points[0]![1])}
            y2={y(c.points[0]![1])}
            stroke={COLOR.card2}
            strokeWidth={1}
            strokeDasharray="2 4"
          />
          <Path d={d} stroke={color} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          <Circle cx={x(lt)} cy={y(lp)} r={4} fill={color} stroke={COLOR.paper} strokeWidth={2} />
        </Svg>
        <T
          mono
          className="absolute -top-4 text-[10px] text-muted"
          style={{ left: labelLeft(hiT), width: LABEL_W, textAlign: 'center' }}
        >
          High {priceLabel(c.high)}
        </T>
        <T
          mono
          className="absolute -bottom-4 text-[10px] text-muted"
          style={{ left: labelLeft(loT), width: LABEL_W, textAlign: 'center' }}
        >
          Low {priceLabel(c.low)}
        </T>
      </>
    )
  }

  return (
    <View className="mt-3">
      <View
        className="mt-4 mb-4"
        style={{ height: H, opacity: q.isPlaceholderData ? 0.5 : 1 }}
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        accessibilityLabel={c ? `Price over ${range}: high ${priceLabel(c.high)}, low ${priceLabel(c.low)}` : 'Price chart'}
      >
        {body ??
          (q.isError ? (
            <View className="flex-1 items-center justify-center">
              <T className="text-muted text-[13px]">Price history is not available right now.</T>
            </View>
          ) : (
            <Bone w="100%" h={H} r={12} />
          ))}
      </View>
      <View className="flex-row gap-1.5 mt-1" accessibilityRole="radiogroup">
        {RANGES.map((r) => {
          const on = r.key === range
          return (
            <View key={r.key} style={{ flex: 1 }}>
              <Press
                onPress={() => setRange(r.key)}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                className={`items-center py-[7px] rounded-full ${on ? 'bg-ink' : ''}`}
              >
                <T w={600} className={`text-[12.5px] ${on ? 'text-paper' : 'text-muted'}`}>
                  {r.label}
                </T>
              </Press>
            </View>
          )
        })}
      </View>
    </View>
  )
}
