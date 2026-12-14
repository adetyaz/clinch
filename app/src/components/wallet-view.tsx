/** Test USDC balance and claim: the Wallet tab, and the page the goal form opens for more. */
import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { View } from 'react-native'
import { Button, Card, ErrorText, Label, Money, QueryError, Screen, T, TestMoneyNote, WarnText } from './ui'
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

/**
 * `tabs`: shown as the Wallet tab. Otherwise it was opened from the goal form,
 * and goes back to it with what the user typed still there.
 */
export function WalletView({ tabs }: { tabs?: boolean }) {
  const me = useQuery({ queryKey: ['me'], queryFn: api.me })
  const tx = useTx()
  const cooling = me.data?.nextFaucetAt ? cooldownText(me.data.nextFaucetAt) : ''
  const amount = me.data?.faucetAmount ?? 1000

  if (me.error && !me.data) {
    return (
      <Screen back={!tabs} tabs={tabs} scroll={false}>
        <QueryError error={me.error} onRetry={() => void me.refetch()} />
      </Screen>
    )
  }

  return (
    <Screen
      title="Get test USDC"
      back={!tabs}
      tabs={tabs}
      footer={
        tx.isSuccess ? (
          tabs ? (
            <Button label="Create a goal" onPress={() => router.push('/goals/new')} />
          ) : (
            <Button label="Back to your goal" onPress={() => router.back()} />
          )
        ) : (
          <>
            <TestMoneyNote />
            <Button
              label={`Get ${usd(amount)} test USDC`}
              sublabel={cooling || undefined}
              onPress={() => tx.mutate({ kind: 'faucet' })}
              loading={tx.isPending}
              disabled={!!cooling}
            />
          </>
        )
      }
    >
      <Card className="items-center py-9 gap-2">
        <Label>Your test USDC</Label>
        {me.data ? (
          <Money value={me.data.usdc} size={52} cents={false} />
        ) : (
          <T w={800} className="text-[52px]">
            —
          </T>
        )}
        {tx.isSuccess ? (
          <View className="bg-safe-soft rounded-full px-3 py-1 mt-1">
            <T w={600} className="text-safe text-sm">
              +{usd(amount)} test USDC
            </T>
          </View>
        ) : null}
      </Card>
      <T className="text-muted text-[15px] leading-6 px-1">
        Clinch runs on Solana devnet. This test USDC is minted by the Clinch program so you can try every feature
        without real money. Fees are covered for you.
      </T>
      {cooling ? <WarnText>{cooling}</WarnText> : null}
      <ErrorText error={tx.error ? friendlyTxError(tx.error) : null} />
    </Screen>
  )
}
