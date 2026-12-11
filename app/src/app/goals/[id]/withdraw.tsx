import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Text } from 'react-native'
import { Button, Card, ErrorText, Row, Screen } from '../../../components/ui'
import { api } from '../../../lib/api'
import { shortDate, usd } from '../../../lib/format'
import { friendlyTxError, useTx } from '../../../lib/tx'

export default function Withdraw() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const q = useQuery({ queryKey: ['goals', id], queryFn: () => api.goal(id) })
  const tx = useTx([['goals'], ['goals', id], ['me'], ['activity']])
  const sell = useTx([['goals'], ['goals', id], ['activity']])
  const [confirmEarly, setConfirmEarly] = useState(false)
  const [now] = useState(() => Date.now())
  const g = q.data
  if (!g) return <Screen title="Withdraw" back>{null}</Screen>

  const early = new Date(g.deadline).getTime() > now
  const hasGrow = g.picks.length > 0

  if (tx.isSuccess) {
    return (
      <Screen title="Withdrawn" back footer={<Button label="Back to goals" onPress={() => router.replace('/goals')} />}>
        <Card className="gap-2">
          <Text className="text-2xl font-black text-good">Done. {usd(g.safeUsd)} is in your wallet.</Text>
        </Card>
      </Screen>
    )
  }

  return (
    <Screen
      title="Withdraw"
      back
      footer={
        hasGrow ? (
          <Button
            label="Move Grow to Safe first"
            sublabel="Sells every pick at the live price"
            loading={sell.isPending}
            onPress={() => sell.mutate({ kind: 'move_to_safe', goalId: id, from: g.picks.map((p) => ({ coingeckoId: p.coingeckoId, all: true })) })}
          />
        ) : early && !confirmEarly ? (
          <Button kind="danger" label="Withdraw early" onPress={() => setConfirmEarly(true)} />
        ) : (
          <Button
            kind={early ? 'danger' : 'primary'}
            label={`Withdraw ${usd(g.safeUsd)}`}
            loading={tx.isPending}
            onPress={() => tx.mutate({ kind: 'withdraw', goalId: id, early })}
          />
        )
      }
    >
      <Card className="gap-1">
        <Row left="Safe" right={usd(g.safeUsd, { cents: true })} />
        <Row left="Grow" right={usd(g.growUsd, { cents: true })} />
        <Row left="Goal date" right={shortDate(g.deadline)} />
      </Card>
      {hasGrow ? <Text className="text-ink leading-6">Move Grow to Safe first. Then you can withdraw everything to your wallet.</Text> : null}
      {!hasGrow && early ? (
        <Text className="text-ink leading-6">
          {confirmEarly
            ? `Your goal date is ${shortDate(g.deadline)}. Withdraw early anyway? The goal will end.`
            : `Your goal date is ${shortDate(g.deadline)}. You can still withdraw early if you really need to.`}
        </Text>
      ) : null}
      {!hasGrow && !early ? <Text className="text-ink leading-6">Withdraw {usd(g.safeUsd)} to your wallet?</Text> : null}
      <ErrorText error={tx.error ? friendlyTxError(tx.error) : sell.error ? friendlyTxError(sell.error) : null} />
    </Screen>
  )
}
