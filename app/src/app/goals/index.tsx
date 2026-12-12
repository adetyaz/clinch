import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, router } from 'expo-router'
import { RefreshControl, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle, Path } from 'react-native-svg'
import {
  Button,
  COLOR,
  CoinGeckoAttribution,
  ErrorText,
  HealthPill,
  healthColors,
  Icon,
  JarBar,
  Loading,
  Mark,
  Money,
  Press,
  QueryError,
  T,
} from '../../components/ui'
import { api } from '../../lib/api'
import type { GoalDetailDto, GoalSummaryDto } from '../../lib/api-types'
import { short, timeLeft, usd } from '../../lib/format'
import { useSession } from '../../lib/session'

/** A thin line of the goal's recent value, ending in a dot in the health colour. */
function Spark({ values, color }: { values: number[]; color: string }) {
  const pts = values.slice(-20)
  if (pts.length < 2) return null
  const vals = pts
  const lo = Math.min(...vals)
  const hi = Math.max(...vals)
  const W = 72
  const H = 30
  const xy = vals.map(
    (v, i) => [(i / (vals.length - 1)) * (W - 4), H - 3 - ((v - lo) / Math.max(hi - lo, 1)) * (H - 6)] as const,
  )
  const d = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  const [lx, ly] = xy[xy.length - 1]!
  return (
    <Svg width={W} height={H}>
      <Path d={d} fill="none" stroke={COLOR.ink} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={lx} cy={ly} r={3} fill={color} />
    </Svg>
  )
}

function GoalCard({ g }: { g: GoalSummaryDto }) {
  // The API sends recent totals with the list; an older API may not, so fall back to a cached detail.
  const cached = useQueryClient().getQueryData<GoalDetailDto>(['goals', g.id])?.history
  const spark = g.spark?.length ? g.spark : (cached ?? []).map((h) => h.totalUsd)
  const clinched = g.status === 'clinched'
  const behind = !clinched && g.status === 'active' && g.gapUsd > 0.5
  return (
    <Link href={`/goals/${g.id}`} asChild>
      <Press
        className="bg-card rounded-[28px] px-[18px] py-4"
        accessibilityRole="button"
        accessibilityLabel={`${g.name}, ${usd(g.totalUsd)} of ${usd(g.targetUsd)}`}
      >
        <View className="flex-row justify-between items-center gap-2">
          <T w={700} className="text-[17px] flex-1" numberOfLines={1}>
            {g.name}
          </T>
          <HealthPill health={g.health} clinched={clinched} />
        </View>
        <View className="flex-row justify-between items-end my-2.5">
          <View className="flex-row items-baseline gap-1.5 flex-1">
            <Money value={g.totalUsd} size={clinched ? 30 : 34} cents={false} />
            <T className="text-muted text-sm">{clinched ? 'is safe' : `of ${usd(g.targetUsd)}`}</T>
          </View>
          {!clinched ? <Spark values={spark} color={healthColors[g.health].color} /> : null}
        </View>
        {!clinched ? (
          <>
            <JarBar safe={g.safeUsd} grow={g.growUsd} target={g.targetUsd} />
            <View className="flex-row justify-between mt-2.5">
              <T className="text-muted text-[13.5px]">
                {g.status === 'withdrawn' ? 'Withdrawn' : timeLeft(g.daysLeft)}
              </T>
              {behind ? (
                <T w={700} className={`text-[13.5px] ${g.health === 'red' ? 'text-bad' : 'text-grow'}`}>
                  {usd(g.gapUsd)} behind
                </T>
              ) : (
                <T w={700} className="text-[13.5px]">
                  {Math.round(g.progressPct)}%
                </T>
              )}
            </View>
          </>
        ) : null}
      </Press>
    </Link>
  )
}

export default function Goals() {
  const insets = useSafeAreaInsets()
  const { wallet } = useSession()
  const goals = useQuery({ queryKey: ['goals'], queryFn: api.goals, refetchInterval: 60_000 })
  const me = useQuery({ queryKey: ['me'], queryFn: api.me })
  const list = goals.data?.goals ?? []

  // Nothing to show and the list failed: a full error page instead of an empty home.
  if (goals.error && !goals.data) {
    return (
      <View className="flex-1 bg-paper px-5" style={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }}>
        <QueryError error={goals.error} onRetry={() => void goals.refetch()} />
      </View>
    )
  }

  return (
    <View className="flex-1 bg-paper">
      <ScrollView
        contentContainerClassName="px-5 gap-3"
        contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 130 }}
        refreshControl={<RefreshControl refreshing={goals.isRefetching} onRefresh={() => void goals.refetch()} />}
      >
        <View className="h-12 flex-row justify-between items-center mb-1">
          <T w={800} className="text-[30px] tracking-[-0.9px]">
            Your goals
          </T>
          <Press
            onPress={() => router.push('/settings')}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Account"
            className="bg-card rounded-full pl-1.5 pr-3 py-1.5 flex-row items-center gap-2"
          >
            <View className="h-7 w-7 rounded-full bg-ink items-center justify-center">
              <Mark size={16} color={COLOR.paper} />
            </View>
            <T mono className="text-xs">
              {wallet ? short(wallet) : ''}
            </T>
          </Press>
        </View>

        {me.data ? (
          <Press
            onPress={() => router.push('/faucet')}
            accessibilityRole="button"
            className="flex-row justify-between items-center bg-card rounded-full h-[50px] px-[18px]"
          >
            <T className="text-muted">Wallet test USDC</T>
            <View className="flex-row items-center gap-1">
              <T w={700}>{usd(me.data.usdc, { cents: true })}</T>
              <Icon name="chevron" size={16} color={COLOR.muted} />
            </View>
          </Press>
        ) : null}

        {goals.isLoading ? <Loading label="Loading your goals" /> : null}
        <ErrorText error={goals.error ? goals.error.message : null} />

        {!goals.isLoading && list.length === 0 && !goals.error ? (
          <View className="bg-card rounded-[28px] p-6 gap-2 mt-2">
            <T w={800} className="text-[24px] tracking-[-0.6px]">
              Start your first goal
            </T>
            <T className="text-muted text-[15px] leading-6">
              A trip, rent, a laptop. Set the amount and the date, and Clinch keeps you on track.
            </T>
          </View>
        ) : null}

        {list.map((g) => (
          <GoalCard key={g.id} g={g} />
        ))}

        <Press
          onPress={() => router.push('/activity')}
          hitSlop={8}
          className="self-center px-4 py-2"
          accessibilityRole="link"
        >
          <T w={600} className="text-muted">
            Activity
          </T>
        </Press>
        {list.length > 0 ? <CoinGeckoAttribution note="Live prices" /> : null}
      </ScrollView>

      <View className="absolute left-5 right-5" style={{ bottom: insets.bottom + 16 }}>
        <Button label="+ New goal" onPress={() => router.push('/goals/new')} />
      </View>
    </View>
  )
}
