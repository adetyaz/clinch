import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import {
  Appear,
  Button,
  Card,
  COLOR,
  Divider,
  ErrorText,
  Icon,
  Loading,
  QueryError,
  Row,
  Screen,
  T,
  WarnText,
} from '../../../components/ui'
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
  if (!g) {
    return (
      <Screen back scroll={false}>
        {q.error ? <QueryError error={q.error} onRetry={() => void q.refetch()} /> : <Loading label="Loading goal" />}
      </Screen>
    )
  }

  const early = new Date(g.deadline).getTime() > now
  const hasGrow = g.picks.length > 0

  if (tx.isSuccess) {
    return (
      <Screen
        title="Withdrawn"
        footer={
          <Appear>
            <Button label="Back to goals" onPress={() => router.replace('/goals')} />
          </Appear>
        }
      >
        <Appear className="gap-4 pt-2">
          <View className="h-14 w-14 rounded-full bg-safe-soft items-center justify-center">
            <Icon name="check" size={24} color={COLOR.safe} />
          </View>
          <T w={800} className="text-safe text-[26px] leading-[30px] tracking-[-0.6px]">
            Done. {usd(g.safeUsd)} is in your wallet.
          </T>
        </Appear>
      </Screen>
    )
  }

  return (
    <Screen
      title="Withdraw"
      subtitle={g.name}
      back
      footer={
        hasGrow ? (
          <Button
            label="Move Grow to Safe first"
            sublabel="Sells every pick at the live price"
            loading={sell.isPending}
            onPress={() =>
              sell.mutate({
                kind: 'move_to_safe',
                goalId: id,
                from: g.picks.map((p) => ({ coingeckoId: p.coingeckoId, all: true })),
              })
            }
          />
        ) : early && !confirmEarly ? (
          <Button kind="danger" label="Withdraw early" onPress={() => setConfirmEarly(true)} />
        ) : (
          <Button
            kind={early ? 'danger' : 'primary'}
            label={`Withdraw ${usd(g.safeUsd)}`}
            sublabel="Your wallet will ask you to approve"
            loading={tx.isPending}
            onPress={() => tx.mutate({ kind: 'withdraw', goalId: id, early })}
          />
        )
      }
    >
      <Card>
        <Row left="Safe" right={usd(g.safeUsd, { cents: true })} rightClass="text-safe" />
        <Divider />
        <Row left="Grow" right={usd(g.growUsd, { cents: true })} rightClass="text-grow" />
        <Divider />
        <Row left="Goal date" right={shortDate(g.deadline)} />
      </Card>
      {hasGrow ? (
        <T className="text-[15px] leading-6 px-1">
          Move Grow to Safe first. Then you can withdraw everything to your wallet.
        </T>
      ) : null}
      {!hasGrow && early ? (
        confirmEarly ? (
          <View className="bg-bad-soft rounded-2xl px-4 py-3">
            <T w={500} className="text-bad text-[15px] leading-6">
              Your goal date is {shortDate(g.deadline)}. Withdraw early anyway? The goal will end.
            </T>
          </View>
        ) : (
          <WarnText>
            Your goal date is {shortDate(g.deadline)}. You can still withdraw early if you really need to.
          </WarnText>
        )
      ) : null}
      {!hasGrow && !early ? (
        <T className="text-[15px] leading-6 px-1">Withdraw {usd(g.safeUsd)} to your wallet?</T>
      ) : null}
      <ErrorText error={tx.error ? friendlyTxError(tx.error) : sell.error ? friendlyTxError(sell.error) : null} />
    </Screen>
  )
}
