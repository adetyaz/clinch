/**
 * Goal value against the expected path. The dashed line runs from the first
 * snapshot's expected value to the target on the deadline; today is a dot in
 * green (on or above the path) or red (below), and the target is an open dot.
 * Labels are normal text over the drawing, so they never clip at the edges.
 * It never animates: this is information to read (docs/design-preview.html).
 */
import { useState } from 'react'
import { View } from 'react-native'
import Svg, { Circle, Line, Path } from 'react-native-svg'
import type { GoalDetailDto } from '../lib/api-types'
import { usd } from '../lib/format'
import { COLOR, T } from './ui'

const H = 96
const PAD_TOP = 26
const PAD_BOTTOM = 22
const PAD_X = 6

/** What the chart reads: one goal's detail, or several goals added together. */
export type ChartData = Pick<
  GoalDetailDto,
  'history' | 'deadline' | 'targetUsd' | 'expectedUsd' | 'totalUsd' | 'gapUsd' | 'status'
>

export function GoalChart({ g, bg = COLOR.card }: { g: ChartData; bg?: string }) {
  const [w, setW] = useState(0)
  const pts = g.history.slice(-60)
  if (pts.length < 2) return null

  const t0 = new Date(pts[0]!.at).getTime()
  const tEnd = Math.max(new Date(g.deadline).getTime(), new Date(pts[pts.length - 1]!.at).getTime() + 1)
  const yMax = Math.max(g.targetUsd, ...pts.map((p) => Math.max(p.totalUsd, p.expectedUsd))) * 1.02
  const x = (t: number) => PAD_X + ((t - t0) / (tEnd - t0)) * (w - PAD_X * 2)
  const y = (v: number) => PAD_TOP + (1 - v / yMax) * (H - PAD_TOP - PAD_BOTTOM)

  const xy = pts.map((p) => [x(new Date(p.at).getTime()), y(p.totalUsd)] as const)
  const line = xy.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`).join(' ')
  const [lx, ly] = xy[xy.length - 1]!
  const behind = g.status === 'active' && g.gapUsd > 0.5
  const dot = behind ? COLOR.bad : COLOR.good
  const endX = w - PAD_X
  const endY = y(g.targetUsd)
  const due = new Date(g.deadline).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  // Today's label sits beside the dot, on whichever side has room.
  const todayRight = lx < w * 0.6

  return (
    <View
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={{ height: H }}
      accessibilityLabel={`Goal value ${usd(g.totalUsd)} against ${usd(g.expectedUsd)} expected by today`}
    >
      {w > 0 ? (
        <>
          <Svg width={w} height={H}>
            <Line
              x1={PAD_X}
              y1={y(pts[0]!.expectedUsd)}
              x2={endX}
              y2={endY}
              stroke={COLOR.faint}
              strokeWidth={1.5}
              strokeDasharray="3 4"
            />
            <Path d={line} fill="none" stroke={COLOR.ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
            <Circle cx={endX - 1} cy={endY} r={3.5} fill={bg} stroke={COLOR.ink} strokeWidth={1.6} />
            <Circle cx={lx} cy={ly} r={4.5} fill={dot} stroke={bg} strokeWidth={2} />
          </Svg>
          <T mono className="absolute right-0 top-0 text-[11px] text-muted">
            {usd(g.targetUsd)} · {due}
          </T>
          <T
            mono
            className="absolute text-[11px] text-muted"
            style={todayRight ? { left: lx + 10, top: ly + 6 } : { right: w - lx + 10, top: ly + 6 }}
          >
            Today{behind ? <T mono w={500} className="text-[11px] text-bad">{`  −${usd(g.gapUsd, { cents: true })}`}</T> : null}
          </T>
        </>
      ) : null}
    </View>
  )
}
