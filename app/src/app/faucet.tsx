import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { Text, View } from 'react-native'
import { Button, Card, ErrorText, Screen, TestMoneyNote } from '../components/ui'
import { api } from '../lib/api'
import { usd } from '../lib/format'
import { friendlyTxError, useTx } from '../lib/tx'

function cooldownText(iso: string): string {
  const ms = new Date(iso).getTime() - Date.now()
  if (ms <= 0) return ''
  const h = Math.floor(ms / 3_600_000)
  const m = Math.ceil((ms % 3_600_000) / 60_000)
  return `You can claim again in ${h ? `${h}h ` : ''}${m}m.`
}

export default function Faucet() {
  const me = useQuery({ queryKey: ['me'], queryFn: api.me })
  const tx = useTx()
  const cooling = me.data?.nextFaucetAt ? cooldownText(me.data.nextFaucetAt) : ''
  const amount = me.data?.faucetAmount ?? 1000

  return (
    <Screen
      title="Get test USDC"
      back
      footer={
        tx.isSuccess ? (
          <Button label="Create a goal" onPress={() => router.replace('/goals/new')} />
        ) : (
          <Button
            label={`Get ${usd(amount)} test USDC`}
            onPress={() => tx.mutate({ kind: 'faucet' })}
            loading={tx.isPending}
            disabled={!!cooling}
          />
        )
      }
    >
      <TestMoneyNote />
      <Card className="items-center gap-2 py-8">
        <Text className="text-muted">Your test USDC</Text>
        <Text className="text-5xl font-black text-ink">{me.data ? usd(me.data.usdc) : '—'}</Text>
        {tx.isSuccess ? <Text className="text-good font-bold text-lg">+{usd(amount)} test USDC</Text> : null}
      </Card>
      <Text className="text-muted leading-6">
        Clinch runs on Solana devnet. This test USDC is minted by the Clinch program so you can try every feature without real money. Fees are
        covered for you.
      </Text>
      {cooling ? <Text className="text-warn font-semibold">{cooling}</Text> : null}
      <ErrorText error={tx.error ? friendlyTxError(tx.error) : null} />
    </Screen>
  )
}
