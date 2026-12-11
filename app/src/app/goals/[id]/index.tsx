import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { openBrowserAsync } from 'expo-web-browser'
import { useEffect, useRef } from 'react'
import { Image, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  Button,
  Card,
  CoinGeckoAttribution,
  ErrorText,
  HealthPill,
  healthColors,
  JarBar,
  Legend,
  Loading,
  RiskPill,
  TestMoneyNote,
} from '../../../components/ui'
import { api } from '../../../lib/api'
import type { GoalDetailDto, OptionDto } from '../../../lib/api-types'
import { ago, pct, price, shortDate, timeLeft, tokenAmount, usd } from '../../../lib/format'

function Sparkline({ history, target }: { history: GoalDetailDto['history']; target: number }) {
  if (history.length < 2) return null
  const max = Math.max(target, ...history.map((h) => Math.max(h.totalUsd, h.expectedUsd)))
  const pts = history.slice(-40)
  return (
    <View className="h-16 flex-row items-end gap-[2px]" accessibilityLabel="Goal value over time">
      {pts.map((h, i) => {
        const ahead = h.totalUsd >= h.expectedUsd
        return (
          <View key={i} className="flex-1 justify-end h-full">
            <View
              className={`rounded-sm ${ahead ? 'bg-safe' : 'bg-warn'}`}
              style={{ height: `${Math.max(4, (h.totalUsd / max) * 100)}%` }}
            />
          </View>
        )
      })}
    </View>
  )
}

function OptionButton({ o, goalId }: { o: OptionDto; goalId: string }) {
  return (
    <Button
      kind={o.kind === 'clinch' ? 'safe' : o.kind === 'move_to_safe' ? 'primary' : 'secondary'}
      label={o.label}
      onPress={() => router.push({ pathname: '/goals/[id]/coach', params: { id: goalId, option: JSON.stringify(o) } })}
    />
  )
}

export default function GoalDetail() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const insets = useSafeAreaInsets()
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
      <View className="flex-1 bg-paper" style={{ paddingTop: insets.top }}>
        {q.error ? <ErrorText error={q.error.message} /> : <Loading label="Loading goal" />}
      </View>
    )
  }

  const clinched = g.status === 'clinched'
  const hc = healthColors[g.health]
  const canWithdraw = g.status !== 'withdrawn'

  return (
    <View className="flex-1 bg-paper">
      <ScrollView
        contentContainerClassName="px-5 gap-4"
        contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 32 }}
        refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} />}
      >
        <View className="flex-row items-center justify-between">
          <Pressable
            onPress={() => router.back()}
            hitSlop={12}
            className="h-11 w-11 -ml-2 items-center justify-center rounded-full active:bg-line"
          >
            <Text className="text-2xl text-ink">‹</Text>
          </Pressable>
          <Pressable onPress={() => router.push(`/goals/${id}/settings`)} hitSlop={12} className="px-3 py-2">
            <Text className="text-muted font-semibold">Settings</Text>
          </Pressable>
        </View>

        <View className="gap-1">
          <View className="flex-row items-center justify-between">
            <Text className="text-2xl font-black text-ink flex-1 mr-2" numberOfLines={2}>
              {g.name}
            </Text>
            <HealthPill health={g.health} clinched={clinched} />
          </View>
          <Text className="text-muted">
            {usd(g.targetUsd)} by {shortDate(g.deadline)} ·{' '}
            {g.status === 'withdrawn' ? 'Withdrawn' : timeLeft(g.daysLeft)}
          </Text>
        </View>

        <Card className="gap-3">
          <Text className="text-muted">Total value</Text>
          <Text className="text-5xl font-black text-ink">{usd(g.totalUsd)}</Text>
          <JarBar safe={g.safeUsd} grow={g.growUsd} target={g.targetUsd} />
          <Legend />
          <View className="flex-row justify-between">
            <View>
              <Text className="text-xs text-muted">Safe</Text>
              <Text className="text-lg font-bold text-safe">{usd(g.safeUsd, { cents: true })}</Text>
            </View>
            <View className="items-end">
              <Text className="text-xs text-muted">Grow</Text>
              <Text className="text-lg font-bold text-grow">{usd(g.growUsd, { cents: true })}</Text>
            </View>
          </View>
          {!clinched && g.status === 'active' ? (
            <View className={`${hc.bg} rounded-2xl px-4 py-3`}>
              <Text className={`${hc.text} font-semibold`}>
                {g.gapUsd > 0.5
                  ? `You're ${usd(g.gapUsd)} behind the path to your goal.`
                  : `On track. ${usd(g.expectedUsd)} expected by today.`}
              </Text>
            </View>
          ) : null}
          {clinched ? (
            <View className="bg-safe-soft rounded-2xl px-4 py-3">
              <Text className="text-safe font-semibold">
                Clinched. {usd(Math.min(g.safeUsd, g.targetUsd))} is safe
                {g.growUsd >= 0.01 ? `. ${usd(g.growUsd)} is still growing.` : '.'}
              </Text>
            </View>
          ) : null}
          <Sparkline history={g.history} target={g.targetUsd} />
        </Card>

        {g.message ? (
          <Card className="gap-2">
            <View className="flex-row justify-between items-center">
              <Text className="font-bold text-ink">Coach</Text>
              <Text className="text-faint text-xs">{ago(g.message.at)}</Text>
            </View>
            <Text className="text-ink leading-6">{g.message.body}</Text>
          </Card>
        ) : null}

        {g.options.length > 0 ? (
          <View className="gap-2">
            {g.options.map((o, i) => (
              <OptionButton key={i} o={o} goalId={id} />
            ))}
          </View>
        ) : null}

        <Card className="gap-3">
          <View className="flex-row justify-between items-center">
            <Text className="font-bold text-ink">Grow picks</Text>
            <Text className="text-xs text-muted">
              {Math.round(g.growPct)}% of goal · cap {g.growCapPct}%
            </Text>
          </View>
          {g.picks.length === 0 ? <Text className="text-muted">Nothing in Grow. Everything is in Safe.</Text> : null}
          {g.picks.map((p) => (
            <View key={p.coingeckoId} className="flex-row items-center gap-3 py-1">
              {p.image ? (
                <Image source={{ uri: p.image }} className="h-9 w-9 rounded-full" />
              ) : (
                <View className="h-9 w-9 rounded-full bg-line" />
              )}
              <View className="flex-1">
                <View className="flex-row items-center gap-2">
                  <Text className="font-bold text-ink">{p.symbol.toUpperCase()}</Text>
                  <RiskPill risk={p.risk} />
                </View>
                <Text className="text-xs text-muted">
                  {tokenAmount(p.amount)} @ {price(p.price)}
                </Text>
              </View>
              <View className="items-end">
                <Text className="font-semibold text-ink">{usd(p.valueUsd, { cents: true })}</Text>
                <Text
                  className={`text-xs ${p.change24hPct == null ? 'text-faint' : p.change24hPct >= 0 ? 'text-good' : 'text-bad'}`}
                >
                  {pct(p.change24hPct)} 24h
                </Text>
              </View>
            </View>
          ))}
          {g.status !== 'withdrawn' ? (
            <View className="flex-row gap-2 pt-1">
              <View className="flex-1">
                <Button
                  kind="secondary"
                  label="Top up"
                  onPress={() =>
                    router.push({
                      pathname: '/goals/[id]/coach',
                      params: { id, option: JSON.stringify({ kind: 'top_up', label: 'Top up' }) },
                    })
                  }
                />
              </View>
              <View className="flex-1">
                <Button kind="secondary" label="Add to Grow" onPress={() => router.push(`/goals/${id}/grow`)} />
              </View>
            </View>
          ) : null}
          {g.status !== 'withdrawn' && g.picks.length > 0 ? (
            <Button
              kind="secondary"
              label="Move to Safe"
              onPress={() =>
                router.push({
                  pathname: '/goals/[id]/coach',
                  params: {
                    id,
                    option: JSON.stringify({
                      kind: 'move_to_safe',
                      label: 'Move to Safe',
                      from: g.picks.map((p) => ({
                        coingeckoId: p.coingeckoId,
                        symbol: p.symbol,
                        amountUsd: p.valueUsd,
                      })),
                    }),
                  },
                })
              }
            />
          ) : null}
          <CoinGeckoAttribution note={g.pricesStale ? `Prices from ${ago(g.pricesAt)}` : 'Live prices'} />
        </Card>

        {canWithdraw ? (
          <Button kind="ghost" label="Withdraw" onPress={() => router.push(`/goals/${id}/withdraw`)} />
        ) : null}
        <Pressable onPress={() => void openBrowserAsync(g.explorerUrl)} className="items-center py-1">
          <Text className="text-faint text-xs underline">View goal vault on Solana Explorer (devnet)</Text>
        </Pressable>
        <Pressable
          onPress={() => router.push({ pathname: '/activity', params: { goalId: id } })}
          className="items-center py-1"
        >
          <Text className="text-muted font-semibold">History</Text>
        </Pressable>
        <TestMoneyNote />
      </ScrollView>
    </View>
  )
}
