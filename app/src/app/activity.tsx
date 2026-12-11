import { useQuery } from '@tanstack/react-query'
import { useLocalSearchParams } from 'expo-router'
import { openBrowserAsync } from 'expo-web-browser'
import { Pressable, Text, View } from 'react-native'
import { ErrorText, Loading, Screen } from '../components/ui'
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

export default function Activity() {
  const { goalId } = useLocalSearchParams<{ goalId?: string }>()
  const q = useQuery({ queryKey: ['activity', goalId ?? null], queryFn: () => api.activity(goalId) })
  const items = q.data?.items ?? []

  return (
    <Screen title="Activity" back>
      {q.isLoading ? <Loading /> : null}
      <ErrorText error={q.error ? q.error.message : null} />
      {!q.isLoading && items.length === 0 ? <Text className="text-muted">Nothing yet.</Text> : null}
      {items.map((i) => (
        <Pressable
          key={i.signature}
          onPress={() => void openBrowserAsync(i.explorerUrl)}
          className="bg-card border border-line rounded-2xl px-4 py-3 gap-1 active:opacity-80"
        >
          <View className="flex-row justify-between">
            <Text className="font-bold text-ink">{LABEL[i.kind] ?? i.kind}</Text>
            <Text className={`text-xs font-semibold ${i.status === 'confirmed' ? 'text-good' : i.status === 'failed' ? 'text-bad' : 'text-warn'}`}>
              {i.status}
            </Text>
          </View>
          <Text className="text-ink">{i.summary}</Text>
          <View className="flex-row justify-between">
            <Text className="text-faint text-xs">{i.goalName ?? ''}</Text>
            <Text className="text-faint text-xs">
              {ago(i.at)} · <Text className="underline">Explorer</Text>
            </Text>
          </View>
        </Pressable>
      ))}
    </Screen>
  )
}
