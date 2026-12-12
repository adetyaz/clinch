import { useQuery } from '@tanstack/react-query'
import { useLocalSearchParams } from 'expo-router'
import { Switch, View } from 'react-native'
import { Card, COLOR, ErrorText, Loading, QueryError, Screen, T } from '../../../components/ui'
import { api } from '../../../lib/api'
import { friendlyTxError, useTx } from '../../../lib/tx'

export default function GoalSettings() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const q = useQuery({ queryKey: ['goals', id], queryFn: () => api.goal(id) })
  const tx = useTx([['goals'], ['goals', id]])
  const g = q.data
  const active = g?.status === 'active'

  if (!g) {
    return (
      <Screen back scroll={false}>
        {q.error ? <QueryError error={q.error} onRetry={() => void q.refetch()} /> : <Loading label="Loading goal" />}
      </Screen>
    )
  }

  return (
    <Screen title="Goal settings" subtitle={g.name} back>
      <Card className="flex-row items-center gap-3">
        <View className="flex-1 gap-1">
          <T w={700} className="text-base">
            Auto-clinch
          </T>
          <T className="text-muted text-sm leading-5">
            {active
              ? 'When on, Clinch locks your goal into Safe the moment you hit it, without asking. Changing this needs a signature.'
              : 'This goal is already clinched or withdrawn.'}
          </T>
        </View>
        <Switch
          value={g.autoClinch}
          disabled={!active || tx.isPending}
          onValueChange={(v) => tx.mutate({ kind: 'settings', goalId: id, autoClinch: v })}
          trackColor={{ true: COLOR.safe, false: COLOR.card2 }}
          thumbColor="#ffffff"
          accessibilityLabel="Auto-clinch"
        />
      </Card>
      <ErrorText error={tx.error ? friendlyTxError(tx.error) : null} />
    </Screen>
  )
}
