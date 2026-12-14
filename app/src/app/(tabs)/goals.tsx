/**
 * Home: everything you have saved, how it is split, quick actions, and your goals.
 * The route stays /goals so links from the rest of the app still land here.
 */
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo } from 'react'
import { router } from 'expo-router'
import { RefreshControl, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { GoalChart, type ChartData } from '../../components/goal-chart'
import {
  ActionButton,
  Bone,
  Button,
  COLOR,
  CoinGeckoAttribution,
  ErrorText,
  GoalListSkeleton,
  HealthPill,
  JarBar,
  Mark,
  Money,
  Press,
  ProgressRing,
  QueryError,
  SectionHead,
  T,
} from '../../components/ui'
import { api } from '../../lib/api'
import type { GoalDetailDto, GoalSummaryDto, OptionDto } from '../../lib/api-types'
import { short, usd } from '../../lib/format'
import { useSession } from '../../lib/session'

function greeting(d = new Date()): string {
  const h = d.getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

function monthDay(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

/** Several goals as one line: totals added snapshot by snapshot, newest aligned. */
function combine(details: GoalDetailDto[]): ChartData | null {
  if (details.length === 0) return null
  if (details.length === 1) return details[0]!
  const n = Math.min(60, ...details.map((d) => d.history.length))
  if (n < 2) return null
  const longest = details.reduce((a, b) => (b.history.length > a.history.length ? b : a))
  const history = Array.from({ length: n }, (_, i) => {
    const at = longest.history[longest.history.length - n + i]!.at
    let totalUsd = 0
    let expectedUsd = 0
    for (const d of details) {
      const h = d.history[d.history.length - n + i]!
      totalUsd += h.totalUsd
      expectedUsd += h.expectedUsd
    }
    return { at, totalUsd, expectedUsd }
  })
  const sum = (f: (d: GoalDetailDto) => number) => details.reduce((s, d) => s + f(d), 0)
  return {
    history,
    deadline: details.map((d) => d.deadline).sort().at(-1)!,
    targetUsd: sum((d) => d.targetUsd),
    expectedUsd: sum((d) => d.expectedUsd),
    totalUsd: sum((d) => d.totalUsd),
    gapUsd: sum((d) => Math.max(0, d.gapUsd)),
    status: 'active',
  }
}

function openOption(goalId: string, o: OptionDto) {
  router.push({ pathname: '/goals/[id]/coach', params: { id: goalId, option: JSON.stringify(o) } })
}

function GoalRow({ g }: { g: GoalSummaryDto }) {
  const clinched = g.status === 'clinched'
  return (
    <Press
      onPress={() => router.push(`/goals/${g.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`${g.name}, ${usd(g.totalUsd)} of ${usd(g.targetUsd)}`}
      className="bg-card rounded-[22px] flex-row items-center gap-3 py-3 pl-3 pr-3.5"
    >
      <ProgressRing safe={g.safeUsd} grow={g.growUsd} target={g.targetUsd} />
      <View className="flex-1 min-w-0">
        <T w={700} className="text-[15.5px]" numberOfLines={1}>
          {g.name}
        </T>
        <T className="text-muted text-[13px]" numberOfLines={1}>
          {usd(g.totalUsd)} of {usd(g.targetUsd)} · {g.status === 'withdrawn' ? 'Withdrawn' : monthDay(g.deadline)}
        </T>
      </View>
      <HealthPill health={g.health} clinched={clinched} />
    </Press>
  )
}

export default function Home() {
  const insets = useSafeAreaInsets()
  const { wallet } = useSession()
  const goals = useQuery({ queryKey: ['goals'], queryFn: api.goals, refetchInterval: 60_000 })
  const me = useQuery({ queryKey: ['me'], queryFn: api.me })
  const name = me.data?.name
  const list = useMemo(() => goals.data?.goals ?? [], [goals.data])
  const held = list.filter((g) => g.status !== 'withdrawn')
  const active = list.filter((g) => g.status === 'active')

  // Each goal's page loads in the background, so opening one is instant and the chart has its history.
  const qc = useQueryClient()
  const ids = list.map((g) => g.id).join(',')
  useEffect(() => {
    for (const id of ids ? ids.split(',').slice(0, 10) : []) {
      void qc.prefetchQuery({ queryKey: ['goals', id], queryFn: () => api.goal(id), staleTime: 60_000 })
    }
  }, [ids, qc])
  const details = useQueries({
    queries: active.slice(0, 10).map((g) => ({
      queryKey: ['goals', g.id],
      queryFn: () => api.goal(g.id),
      staleTime: 60_000,
    })),
  })
  const loaded = details.map((d) => d.data).filter((d): d is GoalDetailDto => !!d)
  const chart = loaded.length > 0 && loaded.length === Math.min(active.length, 10) ? combine(loaded) : null

  const total = held.reduce((s, g) => s + g.totalUsd, 0)
  const safe = held.reduce((s, g) => s + g.safeUsd, 0)
  const grow = held.reduce((s, g) => s + g.growUsd, 0)
  const target = active.reduce((s, g) => s + g.targetUsd, 0)
  const gap = active.reduce((s, g) => s + Math.max(0, g.gapUsd), 0)

  // Add money and To Safe act on the goal that needs it most: the furthest behind, else the first.
  const focus = [...active].sort((a, b) => b.gapUsd - a.gapUsd)[0]
  const focusPicks = loaded.find((d) => d.id === focus?.id)?.picks ?? []

  if (goals.error && !goals.data) {
    return (
      <View className="flex-1 bg-paper px-5" style={{ paddingTop: insets.top + 8, paddingBottom: 16 }}>
        <QueryError error={goals.error} onRetry={() => void goals.refetch()} />
      </View>
    )
  }

  return (
    <ScrollView
      className="flex-1 bg-paper"
      contentContainerClassName="px-5 gap-3"
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: 28 }}
      refreshControl={<RefreshControl refreshing={goals.isRefetching} onRefresh={() => void goals.refetch()} />}
    >
      <Press
        onPress={() => router.navigate('/account')}
        accessibilityRole="button"
        accessibilityLabel="Account"
        className="h-12 flex-row items-center gap-2.5 self-start"
      >
        <View className="h-10 w-10 rounded-full bg-ink items-center justify-center">
          <Mark size={20} color={COLOR.paper} />
        </View>
        <View>
          <T className="text-muted text-[12.5px]">{greeting()}</T>
          {name ? (
            <T w={800} className="text-[17px] leading-[20px] tracking-[-0.3px]">
              {name}
            </T>
          ) : (
            <T mono w={500} className="text-[12.5px]">
              {wallet ? short(wallet) : ''}
            </T>
          )}
        </View>
      </Press>

      <View>
        <T w={500} className="text-muted text-[13px]">
          Total saved
        </T>
        {goals.isLoading ? (
          <Bone w="55%" h={46} r={12} className="mt-1" />
        ) : (
          <Money value={total} size={46} className="mt-0.5" />
        )}
        {active.length > 0 ? (
          <T w={600} className={`text-[13.5px] mt-1 ${gap > 0.5 ? 'text-bad' : 'text-good'}`}>
            {gap > 0.5 ? `${usd(gap, { cents: true })} below the path` : 'On track'}
            <T className="text-muted text-[13.5px]">
              {' '}
              · {Math.round((total / Math.max(target, 1)) * 100)}% of {usd(target)}
            </T>
          </T>
        ) : null}
      </View>

      {chart ? <GoalChart g={chart} bg={COLOR.paper} /> : null}

      {held.length > 0 ? (
        <View className="gap-2">
          <View className="flex-row justify-between">
            <View className="flex-row items-center gap-1.5">
              <View className="h-2 w-2 rounded-[3px] bg-safe" />
              <T className="text-muted text-[13px]">Safe</T>
              <T w={700} className="text-[14px]">
                {usd(safe, { cents: true })}
              </T>
            </View>
            <View className="flex-row items-center gap-1.5">
              <View className="h-2 w-2 rounded-[3px] bg-grow" />
              <T className="text-muted text-[13px]">Grow</T>
              <T w={700} className="text-[14px]">
                {usd(grow, { cents: true })}
              </T>
            </View>
          </View>
          <JarBar safe={safe} grow={grow} target={safe + grow} height={6} />
        </View>
      ) : null}

      <View className="flex-row justify-between mt-2">
        <ActionButton icon="plus" label="New goal" primary onPress={() => router.push('/goals/new')} />
        <ActionButton
          icon="get"
          label="Add money"
          disabled={!focus}
          onPress={() => focus && openOption(focus.id, { kind: 'top_up', label: 'Top up' })}
        />
        <ActionButton
          icon="shield"
          label="To Safe"
          disabled={!focus || focusPicks.length === 0}
          onPress={() =>
            focus &&
            openOption(focus.id, {
              kind: 'move_to_safe',
              label: 'Move to Safe',
              from: focusPicks.map((p) => ({ coingeckoId: p.coingeckoId, symbol: p.symbol, amountUsd: p.valueUsd })),
            })
          }
        />
        <ActionButton icon="wallet" label="Get USDC" onPress={() => router.push('/faucet')} />
      </View>

      <SectionHead title="Goals" note={list.length > 0 ? `${active.length} active` : undefined} />
      {goals.isLoading ? <GoalListSkeleton /> : null}
      <ErrorText error={goals.error ? goals.error.message : null} />

      {!goals.isLoading && list.length === 0 && !goals.error ? (
        <View className="bg-card rounded-[22px] p-5 gap-2">
          <T w={800} className="text-[22px] tracking-[-0.5px]">
            Start your first goal
          </T>
          <T className="text-muted text-[15px] leading-6 mb-2">
            A trip, rent, a laptop. Set the amount and the date, and Clinch keeps you on track.
          </T>
          <Button label="Create a goal" onPress={() => router.push('/goals/new')} />
        </View>
      ) : null}

      {list.map((g) => (
        <GoalRow key={g.id} g={g} />
      ))}

      {list.length > 0 ? <CoinGeckoAttribution note="Live prices" /> : null}
    </ScrollView>
  )
}
