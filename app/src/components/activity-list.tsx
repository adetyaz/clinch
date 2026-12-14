/** Signed moves, newest first and grouped by day: all of them on the Activity tab, or one goal's from its page. */
import { useQuery } from '@tanstack/react-query'
import { openBrowserAsync } from 'expo-web-browser'
import { useState } from 'react'
import { RefreshControl, ScrollView, View } from 'react-native'
import { ActivitySkeleton, Chip, COLOR, Icon, type IconName, Press, QueryError, Screen, T } from './ui'
import { api } from '../lib/api'
import type { ActivityItem } from '../lib/api-types'
import { usd } from '../lib/format'

type Tone = 'safe' | 'grow' | 'ink'

const KIND: Record<string, { label: string; icon: IconName; tone: Tone; group: Filter }> = {
  faucet: { label: 'Test USDC', icon: 'get', tone: 'safe', group: 'wallet' },
  create_goal: { label: 'Goal created', icon: 'goals', tone: 'ink', group: 'goals' },
  deposit: { label: 'Added money', icon: 'plus', tone: 'safe', group: 'goals' },
  buy: { label: 'Bought into Grow', icon: 'grow', tone: 'grow', group: 'grow' },
  sell: { label: 'Moved to Safe', icon: 'shield', tone: 'safe', group: 'grow' },
  clinch: { label: 'Clinched', icon: 'check', tone: 'safe', group: 'goals' },
  withdraw: { label: 'Withdrawal', icon: 'withdraw', tone: 'ink', group: 'goals' },
  close: { label: 'Goal closed', icon: 'goals', tone: 'ink', group: 'goals' },
  settings: { label: 'Settings', icon: 'settings', tone: 'ink', group: 'goals' },
}

const TONE: Record<Tone, { bg: string; color: string }> = {
  safe: { bg: 'bg-safe-soft', color: COLOR.safe },
  grow: { bg: 'bg-grow-soft', color: '#7d4c04' },
  ink: { bg: 'bg-card', color: COLOR.ink },
}

type Filter = 'all' | 'goals' | 'grow' | 'wallet'
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'goals', label: 'Goals' },
  { key: 'grow', label: 'Grow' },
  { key: 'wallet', label: 'Wallet' },
]

const STATUS: Record<ActivityItem['status'], { text: string; color: string }> = {
  confirmed: { text: 'Confirmed', color: COLOR.faint },
  pending: { text: 'Pending', color: COLOR.grow },
  failed: { text: 'Failed', color: COLOR.bad },
}

function dayLabel(iso: string): string {
  const d = new Date(iso)
  const today = new Date()
  const yesterday = new Date(today.getTime() - 86_400_000)
  if (d.toDateString() === today.toDateString()) return 'Today'
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday'
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
}

function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

function Item({ i, first }: { i: ActivityItem; first: boolean }) {
  const k = KIND[i.kind] ?? { label: i.kind, icon: 'activity' as const, tone: 'ink' as const, group: 'goals' as const }
  const t = TONE[k.tone]
  const s = STATUS[i.status] ?? STATUS.pending
  // Skip the goal name when the summary already says it ("Created Home Depot with $1,000").
  const sub = i.goalName && !i.summary.includes(i.goalName) ? `${i.summary} · ${i.goalName}` : i.summary
  // An API from before amounts were added sends neither field.
  const amount = i.amountUsd ?? null
  const flow = i.flow ?? null
  return (
    <Press
      onPress={() => void openBrowserAsync(i.explorerUrl)}
      accessibilityRole="link"
      accessibilityLabel={`${k.label}. ${sub}.${amount != null ? ` ${usd(amount, { cents: true })}.` : ''} ${s.text}. Opens Solana Explorer.`}
      className={`flex-row items-center gap-3 py-2.5 ${first ? '' : 'border-t border-card'}`}
    >
      <View className={`h-[38px] w-[38px] rounded-full items-center justify-center ${t.bg}`}>
        <Icon name={k.icon} size={17} color={t.color} />
      </View>
      <View className="flex-1 min-w-0">
        <T w={700} className="text-[15px]" numberOfLines={1}>
          {k.label}
        </T>
        <T className="text-muted text-[13px]" numberOfLines={1}>
          {sub}
        </T>
      </View>
      <View className="items-end">
        {amount != null ? (
          <T w={600} className="text-[14.5px]" style={{ color: flow === 'in' ? COLOR.safe : COLOR.ink }}>
            {flow === 'in' ? '+' : flow === 'out' ? '−' : ''}
            {usd(amount, { cents: true })}
          </T>
        ) : (
          <T w={500} className="text-muted text-[13.5px]">
            {clock(i.at)}
          </T>
        )}
        <T w={500} className="text-[12.5px]" style={{ color: s.color }}>
          {s.text}
        </T>
      </View>
    </Press>
  )
}

export function ActivityList({ goalId, tabs }: { goalId?: string; tabs?: boolean }) {
  const q = useQuery({ queryKey: ['activity', goalId ?? null], queryFn: () => api.activity(goalId) })
  const [filter, setFilter] = useState<Filter>('all')
  const items = (q.data?.items ?? []).filter((i) => filter === 'all' || (KIND[i.kind]?.group ?? 'goals') === filter)

  // This calendar month's confirmed money in and out of the wallet, across all moves.
  const now = new Date()
  const month = (q.data?.items ?? []).filter((i) => {
    const d = new Date(i.at)
    return i.status === 'confirmed' && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
  })
  const sumFlow = (f: ActivityItem['flow']) => month.reduce((s, i) => s + (i.flow === f ? (i.amountUsd ?? 0) : 0), 0)
  const hasAmounts = (q.data?.items ?? []).some((i) => i.amountUsd != null)

  // Newest first, one group per day.
  const days: { label: string; items: ActivityItem[] }[] = []
  for (const i of items) {
    const label = dayLabel(i.at)
    const last = days[days.length - 1]
    if (last && last.label === label) last.items.push(i)
    else days.push({ label, items: [i] })
  }

  if (q.error && !q.data) {
    return (
      <Screen back={!tabs} tabs={tabs} scroll={false}>
        <QueryError error={q.error} onRetry={() => void q.refetch()} />
      </Screen>
    )
  }

  return (
    <Screen
      title={goalId ? 'History' : 'Activity'}
      back={!tabs}
      tabs={tabs}
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} />}
    >
      {!goalId && hasAmounts ? (
        <View className="flex-row gap-2 -mt-2">
          <View className="flex-1 bg-card rounded-[18px] px-3.5 py-3">
            <T w={500} className="text-muted text-[12.5px]">
              In this month
            </T>
            <T w={700} className="text-safe text-[17px] mt-0.5">
              +{usd(sumFlow('in'), { cents: true })}
            </T>
          </View>
          <View className="flex-1 bg-card rounded-[18px] px-3.5 py-3">
            <T w={500} className="text-muted text-[12.5px]">
              Into goals
            </T>
            <T w={700} className="text-[17px] mt-0.5">
              {usd(sumFlow('out'), { cents: true })}
            </T>
          </View>
        </View>
      ) : null}
      {!goalId ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 pr-5" className={`-mr-5 ${hasAmounts ? '' : '-mt-2'}`}>
          {FILTERS.map((f) => (
            <Chip small key={f.key} label={f.label} on={filter === f.key} onPress={() => setFilter(f.key)} />
          ))}
        </ScrollView>
      ) : null}
      {q.isLoading ? <ActivitySkeleton /> : null}
      {!q.isLoading && items.length === 0 ? (
        <View className="bg-card rounded-[22px] p-5">
          <T w={700} className="text-lg">
            Nothing yet.
          </T>
          <T className="text-muted text-[15px] mt-1">
            Every move you sign shows up here, with a link to Solana Explorer.
          </T>
        </View>
      ) : null}
      {days.map((d) => (
        <View key={d.label}>
          <T w={600} className="text-muted text-[12.5px] mt-1 mb-0.5 px-0.5">
            {d.label}
          </T>
          {d.items.map((i, n) => (
            <Item key={i.signature} i={i} first={n === 0} />
          ))}
        </View>
      ))}
      {items.length > 0 ? (
        <T className="text-faint text-xs text-center mt-1">Tap any move to open it on Solana Explorer</T>
      ) : null}
    </Screen>
  )
}
