import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { openBrowserAsync } from 'expo-web-browser'
import { useEffect, useRef } from 'react'
import { Pressable, RefreshControl, View } from 'react-native'
import {
  ActionButton,
  Button,
  Card,
  Change,
  COLOR,
  CoinGeckoAttribution,
  HealthPill,
  healthColors,
  Icon,
  IconButton,
  GoalSkeleton,
  Mark,
  Money,
  Press,
  QueryError,
  RiskTag,
  Screen,
  SectionHead,
  T,
  TestMoneyNote,
  TokenLogo,
} from '../../../components/ui'
import { api } from '../../../lib/api'
import type { GoalDetailDto, OptionDto } from '../../../lib/api-types'
import { ago, shortDate, timeLeft, usd } from '../../../lib/format'

function openOption(goalId: string, o: OptionDto) {
  router.push({ pathname: '/goals/[id]/coach', params: { id: goalId, option: JSON.stringify(o) } })
}

/** The coach's message and its options, in one dark card. The first option is the main one. */
function CoachCard({ g, goalId }: { g: GoalDetailDto; goalId: string }) {
  if (!g.message && g.options.length === 0) return null
  const [first, ...rest] = g.options
  return (
    <View className="bg-ink rounded-[22px] p-4 gap-3">
      <View className="flex-row justify-between items-center">
        <View className="flex-row items-center gap-2">
          <Mark size={16} color={COLOR.paper} />
          <T w={600} className="text-paper text-[13.5px]">
            Coach
          </T>
        </View>
        {g.message ? <T className="text-white/50 text-[12.5px]">{ago(g.message.at)}</T> : null}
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
    </View>
  )
}

/** Three figures side by side in one grey strip. */
function Stats({ items }: { items: { k: string; v: string; color?: string }[] }) {
  return (
    <View className="bg-card rounded-[18px] flex-row">
      {items.map((s, i) => (
        <View key={s.k} className={`flex-1 px-3 py-2.5 ${i ? 'border-l border-card2' : ''}`}>
          <T w={500} className="text-muted text-[12.5px]">
            {s.k}
          </T>
          <T w={700} className="text-[15px] mt-0.5" style={s.color ? { color: s.color } : undefined}>
            {s.v}
          </T>
        </View>
      ))}
    </View>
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
        {q.error ? <QueryError error={q.error} onRetry={() => void q.refetch()} /> : <GoalSkeleton />}
      </Screen>
    )
  }

  const clinched = g.status === 'clinched'
  const withdrawn = g.status === 'withdrawn'
  const hc = healthColors[g.health]
  const pctOfGoal = Math.round(g.progressPct)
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
      <View className="gap-1">
        <View className="flex-row items-start justify-between gap-2">
          <T w={800} className="text-[27px] leading-[30px] tracking-[-0.8px] flex-1" numberOfLines={2}>
            {g.name}
          </T>
          <HealthPill health={g.health} clinched={clinched} />
        </View>
        <T className="text-muted text-[13.5px]">
          {usd(g.targetUsd)} by {shortDate(g.deadline)} · {withdrawn ? 'Withdrawn' : timeLeft(g.daysLeft)}
        </T>
      </View>

      <View className="mt-1">
        <Money value={g.totalUsd} size={42} />
        {g.status === 'active' ? (
          <T w={600} className="text-[13.5px] mt-1" style={{ color: g.gapUsd > 0.5 ? hc.color : COLOR.good }}>
            {g.gapUsd > 0.5 ? `${usd(g.gapUsd, { cents: true })} below the path` : 'On track'}
            <T className="text-muted text-[13.5px]"> · {pctOfGoal}% of goal</T>
          </T>
        ) : null}
        {clinched ? (
          <T w={600} className="text-safe text-[13.5px] mt-1">
            Clinched. {usd(Math.min(g.safeUsd, g.targetUsd))} is safe
            {g.growUsd >= 0.01 ? `. ${usd(g.growUsd)} is still growing.` : '.'}
          </T>
        ) : null}
      </View>

      <Stats
        items={[
          { k: 'Safe', v: usd(g.safeUsd, { cents: true }), color: COLOR.safe },
          { k: 'Grow', v: usd(g.growUsd, { cents: true }), color: COLOR.grow },
          { k: 'Auto-clinch', v: g.autoClinch ? 'On' : 'Off' },
        ]}
      />

      {!withdrawn ? (
        <View className="flex-row justify-between mt-1">
          <ActionButton
            icon="plus"
            label="Add"
            primary
            onPress={() => openOption(id, { kind: 'top_up', label: 'Top up' })}
          />
          <ActionButton icon="grow" label="Grow" onPress={() => router.push(`/goals/${id}/grow`)} />
          <ActionButton icon="shield" label="To Safe" disabled={g.picks.length === 0} onPress={moveAll} />
          <ActionButton icon="withdraw" label="Withdraw" onPress={() => router.push(`/goals/${id}/withdraw`)} />
        </View>
      ) : null}

      <CoachCard g={g} goalId={id} />

      <SectionHead title="Grow picks" note={`${g.picks.length} of 5 · cap ${g.growCapPct}%`} />
      {g.picks.length === 0 ? (
        <Card>
          <T className="text-muted">Nothing in Grow. Everything is in Safe.</T>
        </Card>
      ) : (
        <View>
          {g.picks.map((p, i) => (
            <Press
              key={p.coingeckoId}
              onPress={() => router.push({ pathname: '/token/[id]', params: { id: p.coingeckoId, goalId: id } })}
              accessibilityRole="button"
              accessibilityLabel={`${p.name}, ${usd(p.valueUsd, { cents: true })}`}
              className={`flex-row items-center gap-3 py-2.5 ${i ? 'border-t border-card' : ''}`}
            >
              <TokenLogo uri={p.image} symbol={p.symbol} />
              <View className="flex-1 min-w-0">
                <T w={700} className="text-[15px]">
                  {p.symbol.toUpperCase()}
                </T>
                <View className="flex-row items-center gap-2">
                  <T className="text-muted text-[13px] shrink" numberOfLines={1}>
                    {p.name}
                  </T>
                  <RiskTag risk={p.risk} />
                </View>
              </View>
              <View className="items-end">
                <T w={600} className="text-[15px]">
                  {usd(p.valueUsd, { cents: true })}
                </T>
                <Change value={p.change24hPct} />
              </View>
              <Icon name="chevron" size={15} color={COLOR.faint} />
            </Press>
          ))}
        </View>
      )}
      <CoinGeckoAttribution note={g.pricesStale ? `Prices from ${ago(g.pricesAt)}` : 'Live prices'} />

      <View className="flex-row justify-center gap-6">
        <Pressable onPress={() => router.push(`/goals/${id}/activity`)} hitSlop={8} accessibilityRole="link">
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
