/**
 * Goal value against the expected path. The dashed line runs from the first
 * snapshot's expected value to the target on the deadline; today is a dot in
 * green (on or above the path) or red (below), with the gap labelled.
 * It never animates: this is information to read (docs/design-preview.html).
 */
import { useState } from 'react'
import { View } from 'react-native'
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg'
import type { GoalDetailDto } from '../lib/api-types'
import { usd } from '../lib/format'
import { COLOR, FONT } from './ui'

const H = 104
const PAD_TOP = 16
const PAD_BOTTOM = 16

export function GoalChart({ g }: { g: GoalDetailDto }) {
  const [w, setW] = useState(0)
  const pts = g.history.slice(-60)
  if (pts.length < 2) return null

  const t0 = new Date(pts[0]!.at).getTime()
  const tEnd = Math.max(new Date(g.deadline).getTime(), new Date(pts[pts.length - 1]!.at).getTime() + 1)
  const yMax = Math.max(g.targetUsd, ...pts.map((p) => Math.max(p.totalUsd, p.expectedUsd))) * 1.02
  const x = (t: number) => ((t - t0) / (tEnd - t0)) * w
  const y = (v: number) => PAD_TOP + (1 - v / yMax) * (H - PAD_TOP - PAD_BOTTOM)

  const xy = pts.map((p) => [x(new Date(p.at).getTime()), y(p.totalUsd)] as const)
  const line = xy.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`).join(' ')
  const [lx, ly] = xy[xy.length - 1]!
  const area = `${line} L${lx.toFixed(1)} ${H} L${xy[0]![0].toFixed(1)} ${H} Z`
  const ey = y(g.expectedUsd)
  const behind = g.status === 'active' && g.gapUsd > 0.5
  const dot = behind ? COLOR.bad : COLOR.good
  const labelLeft = lx > w * 0.6

  return (
    <View
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={{ height: H }}
      accessibilityLabel={`Goal value ${usd(g.totalUsd)} against ${usd(g.expectedUsd)} expected by today`}
    >
      {w > 0 ? (
        <Svg width={w} height={H}>
          <Defs>
            <LinearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={COLOR.ink} stopOpacity={0.12} />
              <Stop offset="1" stopColor={COLOR.ink} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Line
            x1={0}
            y1={y(pts[0]!.expectedUsd)}
            x2={w}
            y2={y(g.targetUsd)}
            stroke={COLOR.faint}
            strokeWidth={1.5}
            strokeDasharray="3 4"
          />
          <Path d={area} fill="url(#fill)" />
          <Path d={line} fill="none" stroke={COLOR.ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          {behind ? <Line x1={lx} y1={ey + 4} x2={lx} y2={ly - 5} stroke={COLOR.bad} strokeWidth={1.5} /> : null}
          {behind ? <Circle cx={lx} cy={ey} r={3.5} fill={COLOR.card} stroke={COLOR.faint} strokeWidth={1.5} /> : null}
          <Circle cx={lx} cy={ly} r={4.5} fill={dot} stroke={COLOR.card} strokeWidth={2} />
          <SvgText x={w} y={10} textAnchor="end" fontSize={10} fontFamily={FONT.mono} fill={COLOR.muted}>
            to {usd(g.targetUsd)}
          </SvgText>
          {behind ? (
            <SvgText
              x={labelLeft ? lx - 8 : lx + 8}
              y={ly + 4}
              textAnchor={labelLeft ? 'end' : 'start'}
              fontSize={10}
              fontFamily={FONT.monoMedium}
              fill={COLOR.bad}
            >
              −{usd(g.gapUsd)}
            </SvgText>
          ) : null}
          <SvgText
            x={lx}
            y={H - 2}
            textAnchor={lx > w - 20 ? 'end' : 'middle'}
            fontSize={10}
            fontFamily={FONT.mono}
            fill={COLOR.faint}
          >
            today
          </SvgText>
        </Svg>
      ) : null}
    </View>
  )
}
