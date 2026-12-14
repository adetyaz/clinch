import { useQuery } from '@tanstack/react-query'
import { useLocalSearchParams } from 'expo-router'
import { openBrowserAsync } from 'expo-web-browser'
import { RefreshControl, View } from 'react-native'
import { Loading, Press, QueryError, Screen, T } from '../components/ui'
import { api } from '../lib/api'
import { ago } from '../lib/format'

const LABEL: Record<string, string> = {
  faucet: 'Test USDC',
  create_goal: 'Goal created',
  deposit: 'Deposit',
  buy: 'Bought into Grow',
  sell: 'Moved to Safe',
  clinch: 'Clinched',
  withdraw: 'Withdrawal',
  close: 'Goal closed',
  settings: 'Settings',
}

const STATUS: Record<string, string> = { confirmed: 'text-good', failed: 'text-bad' }

export default function Activity() {
  const { goalId } = useLocalSearchParams<{ goalId?: string }>()
  const q = useQuery({ queryKey: ['activity', goalId ?? null], queryFn: () => api.activity(goalId) })
  const items = q.data?.items ?? []

  if (q.error && !q.data) {
    return (
      <Screen back scroll={false}>
        <QueryError error={q.error} onRetry={() => void q.refetch()} />
      </Screen>
    )
  }

  return (
    <Screen
      title="Activity"
      back
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} />}
    >
      {q.isLoading ? <Loading label="Loading activity" /> : null}
      {!q.isLoading && items.length === 0 ? (
        <View className="bg-card rounded-[28px] p-6">
          <T w={700} className="text-lg">
            Nothing yet.
          </T>
          <T className="text-muted text-[15px] mt-1">
            Every move you sign shows up here, with a link to Solana Explorer.
          </T>
        </View>
      ) : null}
      {items.map((i) => (
        <Press
          key={i.signature}
          onPress={() => void openBrowserAsync(i.explorerUrl)}
          accessibilityRole="link"
          className="bg-card rounded-[22px] px-4 py-3.5 gap-1"
        >
          <View className="flex-row justify-between items-center">
            <T w={700}>{LABEL[i.kind] ?? i.kind}</T>
            <T mono w={500} className={`text-[11px] uppercase ${STATUS[i.status] ?? 'text-grow'}`}>
              {i.status}
            </T>
          </View>
          <T className="text-[15px]">{i.summary}</T>
          <View className="flex-row justify-between">
            <T className="text-muted text-xs">{i.goalName ?? ''}</T>
            <T className="text-muted text-xs">
              {ago(i.at)} · <T className="text-muted text-xs underline">Explorer</T>
            </T>
          </View>
        </Press>
      ))}
    </Screen>
  )
}
