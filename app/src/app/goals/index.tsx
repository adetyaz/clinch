import { useQuery } from '@tanstack/react-query'
import { Link, router } from 'expo-router'
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button, CoinGeckoAttribution, ErrorText, HealthPill, JarBar, Loading } from '../../components/ui'
import { api } from '../../lib/api'
import type { GoalSummaryDto } from '../../lib/api-types'
import { short, timeLeft, usd } from '../../lib/format'
import { useSession } from '../../lib/session'

function GoalCard({ g }: { g: GoalSummaryDto }) {
  const clinched = g.status === 'clinched'
  return (
    <Link href={`/goals/${g.id}`} asChild>
      <Pressable className="bg-card rounded-3xl border border-line p-5 gap-3 active:opacity-80" accessibilityRole="button">
        <View className="flex-row justify-between items-center">
          <Text className="text-lg font-bold text-ink flex-1 mr-2" numberOfLines={1}>
            {g.name}
          </Text>
          <HealthPill health={g.health} clinched={clinched} />
        </View>
        <View className="flex-row items-baseline gap-1.5">
          <Text className="text-3xl font-black text-ink">{usd(g.totalUsd)}</Text>
          <Text className="text-muted">of {usd(g.targetUsd)}</Text>
        </View>
        <JarBar safe={g.safeUsd} grow={g.growUsd} target={g.targetUsd} />
        <View className="flex-row justify-between">
          <Text className="text-muted text-sm">{g.status === 'withdrawn' ? 'Withdrawn' : timeLeft(g.daysLeft)}</Text>
          {!clinched && g.status === 'active' && g.gapUsd > 0.5 ? (
            <Text className={`text-sm font-semibold ${g.health === 'red' ? 'text-bad' : 'text-warn'}`}>{usd(g.gapUsd)} behind</Text>
          ) : (
            <Text className="text-sm text-muted">{Math.round(g.progressPct)}%</Text>
          )}
        </View>
      </Pressable>
    </Link>
  )
}

export default function Goals() {
  const insets = useSafeAreaInsets()
  const { wallet } = useSession()
  const goals = useQuery({ queryKey: ['goals'], queryFn: api.goals, refetchInterval: 60_000 })
  const me = useQuery({ queryKey: ['me'], queryFn: api.me })
  const list = goals.data?.goals ?? []

  return (
    <View className="flex-1 bg-paper">
      <ScrollView
        contentContainerClassName="px-5 gap-4"
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 120 }}
        refreshControl={<RefreshControl refreshing={goals.isRefetching} onRefresh={() => void goals.refetch()} />}
      >
        <View className="flex-row justify-between items-center">
          <Text className="text-3xl font-black text-ink">Your goals</Text>
          <Pressable onPress={() => router.push('/settings')} hitSlop={10} className="bg-card border border-line rounded-full px-3 py-2">
            <Text className="text-xs font-semibold text-ink">{wallet ? short(wallet) : ''}</Text>
          </Pressable>
        </View>

        {me.data ? (
          <Pressable onPress={() => router.push('/faucet')} className="flex-row justify-between items-center bg-card rounded-2xl border border-line px-4 py-3">
            <Text className="text-muted">Wallet test USDC</Text>
            <Text className="font-bold text-ink">{usd(me.data.usdc)} ›</Text>
          </Pressable>
        ) : null}

        {goals.isLoading ? <Loading /> : null}
        <ErrorText error={goals.error ? goals.error.message : null} />

        {!goals.isLoading && list.length === 0 && !goals.error ? (
          <View className="bg-card rounded-3xl border border-line p-6 gap-3 items-start">
            <Text className="text-xl font-bold text-ink">Start your first goal</Text>
            <Text className="text-muted leading-6">A trip, rent, a laptop. Set the amount and the date, and Clinch keeps you on track.</Text>
          </View>
        ) : null}

        {list.map((g) => (
          <GoalCard key={g.id} g={g} />
        ))}

        <View className="flex-row justify-center gap-6">
          <Pressable onPress={() => router.push('/activity')} hitSlop={8}>
            <Text className="text-muted font-semibold">Activity</Text>
          </Pressable>
        </View>
        {list.length > 0 ? <CoinGeckoAttribution note="Live prices" /> : null}
      </ScrollView>

      <View className="absolute left-5 right-5" style={{ bottom: insets.bottom + 16 }}>
        <Button label="+ New goal" onPress={() => router.push('/goals/new')} />
      </View>
    </View>
  )
}
