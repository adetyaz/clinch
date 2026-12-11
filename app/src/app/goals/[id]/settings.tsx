import { useQuery } from '@tanstack/react-query'
import { useLocalSearchParams } from 'expo-router'
import { Switch, Text, View } from 'react-native'
import { Card, ErrorText, Screen } from '../../../components/ui'
import { api } from '../../../lib/api'
import { friendlyTxError, useTx } from '../../../lib/tx'

export default function GoalSettings() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const q = useQuery({ queryKey: ['goals', id], queryFn: () => api.goal(id) })
  const tx = useTx([['goals'], ['goals', id]])
  const g = q.data
  const active = g?.status === 'active'

  return (
    <Screen title="Goal settings" back>
      <Card className="flex-row items-center gap-3">
        <View className="flex-1 gap-1">
          <Text className="font-bold text-ink">Auto-clinch</Text>
          <Text className="text-muted text-sm leading-5">
            {active
              ? 'When on, Clinch locks your goal into Safe the moment you hit it, without asking. Changing this needs a signature.'
              : 'This goal is already clinched or withdrawn.'}
          </Text>
        </View>
        <Switch
          value={g?.autoClinch ?? false}
          disabled={!active || tx.isPending}
          onValueChange={(v) => tx.mutate({ kind: 'settings', goalId: id, autoClinch: v })}
        />
      </Card>
      <ErrorText error={tx.error ? friendlyTxError(tx.error) : null} />
    </Screen>
  )
}
