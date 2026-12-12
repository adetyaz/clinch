import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { openBrowserAsync } from 'expo-web-browser'
import { useEffect, useRef } from 'react'
import { Image, Pressable, RefreshControl, View } from 'react-native'
import { GoalChart } from '../../../components/goal-chart'
import {
  Button,
  Card,
  Change,
  COLOR,
  CoinGeckoAttribution,
  HealthPill,
  healthColors,
  Icon,
  IconButton,
  JarBar,
  Label,
  Loading,
  Mark,
  Money,
  Press,
  QueryError,
  RiskDot,
  Screen,
  T,
  TestMoneyNote,
} from '../../../components/ui'
import { api } from '../../../lib/api'
import type { GoalDetailDto, OptionDto } from '../../../lib/api-types'
import { ago, price, shortDate, timeLeft, tokenAmount, usd } from '../../../lib/format'

function openOption(goalId: string, o: OptionDto) {
  router.push({ pathname: '/goals/[id]/coach', params: { id: goalId, option: JSON.stringify(o) } })
}

/** The coach's message and its options, in one dark card. The first option is the main one. */
function CoachCard({ g, goalId }: { g: GoalDetailDto; goalId: string }) {
  if (!g.message && g.options.length === 0) return null
  const [first, ...rest] = g.options
  return (
    <Card tone="ink" className="gap-3">
      <View className="flex-row justify-between items-center">
        <View className="flex-row items-center gap-2">
          <Mark size={18} color={COLOR.paper} />
          <T w={600} className="text-paper">
            Coach
          </T>
        </View>
        {g.message ? <T className="text-white/55 text-[13px]">{ago(g.message.at)}</T> : null}
      </View>
      {g.message ? <T className="text-paper text-[15px] leading-[21px]">{g.message.body}</T> : null}
      {first ? (
        <Button
          kind="white"
          label={first.label}
          textColor={first.kind === 'clinch' ? COLOR.safe : undefined}
          onPress={() => openOption(goalId, first)}
        />
      ) : null}
      {rest.map((o, i) => (
        <Press
          key={i}
          onPress={() => openOption(goalId, o)}
          accessibilityRole="button"
          className="h-11 rounded-[14px] bg-white/10 flex-row items-center justify-between px-3.5"
        >
          <T w={500} className="text-paper text-[14.5px]">
            {o.label}
          </T>
          <Icon name="chevron" size={16} color="rgba(255,255,255,0.6)" />
        </Press>
      ))}
    </Card>
  )
}

export default function GoalDetail() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const q = useQuery({ queryKey: ['goals', id], queryFn: () => api.goal(id), refetchInterval: 30_000 })
  const g = q.data

  // If it was clinched since we last looked, celebrate.
  const prevStatus = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (prevStatus.current === 'active' && g?.status === 'clinched') router.push(`/goals/${id}/clinched`)
    prevStatus.current = g?.status
  }, [g?.status, id])

  if (!g) {
    return (
      <Screen back scroll={false}>
        {q.error ? <QueryError error={q.error} onRetry={() => void q.refetch()} /> : <Loading label="Loading goal" />}
      </Screen>
    )
  }

  const clinched = g.status === 'clinched'
  const withdrawn = g.status === 'withdrawn'
  const hc = healthColors[g.health]
  const moveAll = () =>
    openOption(id, {
      kind: 'move_to_safe',
      label: 'Move to Safe',
      from: g.picks.map((p) => ({ coingeckoId: p.coingeckoId, symbol: p.symbol, amountUsd: p.valueUsd })),
    })

  return (
    <Screen
      back
      right={<IconButton icon="settings" label="Goal settings" onPress={() => router.push(`/goals/${id}/settings`)} />}
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} />}
    >
      <View className="gap-1 mb-1">
        <View className="flex-row items-center justify-between gap-2">
          <T w={800} className="text-[28px] leading-[31px] tracking-[-0.8px] flex-1" numberOfLines={2}>
            {g.name}
          </T>
          <HealthPill health={g.health} clinched={clinched} />
        </View>
        <T className="text-muted text-sm">
          {usd(g.targetUsd)} by {shortDate(g.deadline)} · {withdrawn ? 'Withdrawn' : timeLeft(g.daysLeft)}
        </T>
      </View>

      <Card>
        <Label>Total value</Label>
        <Money value={g.totalUsd} size={44} className="mt-1.5 mb-2" />
        {!clinched && g.status === 'active' ? (
          <T w={500} className="text-sm" style={{ color: hc.color }}>
            {g.gapUsd > 0.5
              ? `You're ${usd(g.gapUsd)} behind the path to your goal.`
              : `On track. ${usd(g.expectedUsd)} expected by today.`}
          </T>
        ) : null}
        {clinched ? (
          <T w={500} className="text-safe text-sm">
            Clinched. {usd(Math.min(g.safeUsd, g.targetUsd))} is safe
            {g.growUsd >= 0.01 ? `. ${usd(g.growUsd)} is still growing.` : '.'}
          </T>
        ) : null}
        <View className="my-2.5">
          <GoalChart g={g} />
        </View>
        <JarBar safe={g.safeUsd} grow={g.growUsd} target={g.targetUsd} />
        <View className="flex-row justify-between mt-2.5">
          <T w={700} className="text-safe text-sm">
            Safe {usd(g.safeUsd, { cents: true })}
          </T>
          <T w={700} className="text-grow text-sm">
            Grow {usd(g.growUsd, { cents: true })}
          </T>
        </View>
      </Card>

      <CoachCard g={g} goalId={id} />

      <Card className="gap-1">
        <View className="flex-row justify-between items-center mb-1">
          <T w={700} className="text-base">
            Grow picks
          </T>
          <T className="text-muted text-xs">
            {Math.round(g.growPct)}% of goal · cap {g.growCapPct}%
          </T>
        </View>
        {g.picks.length === 0 ? <T className="text-muted py-2">Nothing in Grow. Everything is in Safe.</T> : null}
        {g.picks.map((p) => (
          <View key={p.coingeckoId} className="flex-row items-center gap-3 py-2">
            {p.image ? (
              <Image source={{ uri: p.image }} className="h-10 w-10 rounded-full" />
            ) : (
              <View className="h-10 w-10 rounded-full bg-paper items-center justify-center">
                <T w={700}>{p.symbol.slice(0, 1).toUpperCase()}</T>
              </View>
            )}
            <View className="flex-1 min-w-0">
              <View className="flex-row items-center gap-2.5">
                <T w={700}>{p.symbol.toUpperCase()}</T>
                <RiskDot risk={p.risk} />
              </View>
              <T className="text-muted text-[13px]" numberOfLines={1}>
                {tokenAmount(p.amount)} {p.symbol.toUpperCase()} @ {price(p.price)}
              </T>
            </View>
            <View className="items-end">
              <T w={600}>{usd(p.valueUsd, { cents: true })}</T>
              <Change value={p.change24hPct} />
            </View>
          </View>
        ))}
        {!withdrawn ? (
          <View className="gap-2 pt-2">
            <View className="flex-row gap-2">
              <View className="flex-1">
                <Button
                  kind="white"
                  label="Top up"
                  onPress={() => openOption(id, { kind: 'top_up', label: 'Top up' })}
                />
              </View>
              <View className="flex-1">
                <Button kind="white" label="Add to Grow" onPress={() => router.push(`/goals/${id}/grow`)} />
              </View>
            </View>
            {g.picks.length > 0 ? <Button kind="white" label="Move to Safe" onPress={moveAll} /> : null}
          </View>
        ) : null}
        <CoinGeckoAttribution note={g.pricesStale ? `Prices from ${ago(g.pricesAt)}` : 'Live prices'} />
      </Card>

      {!withdrawn ? (
        <Button kind="ghost" label="Withdraw" onPress={() => router.push(`/goals/${id}/withdraw`)} />
      ) : null}
      <View className="flex-row justify-center gap-6">
        <Pressable
          onPress={() => router.push({ pathname: '/activity', params: { goalId: id } })}
          hitSlop={8}
          accessibilityRole="link"
        >
          <T w={600} className="text-muted">
            History
          </T>
        </Pressable>
        <Pressable onPress={() => void openBrowserAsync(g.explorerUrl)} hitSlop={8} accessibilityRole="link">
          <T className="text-muted underline">Goal vault on Explorer (devnet)</T>
        </Pressable>
      </View>
      <TestMoneyNote />
    </Screen>
  )
}
