/** Add to Grow: pick tokens (new or already held) and buy them with money from Safe. */
import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { openBrowserAsync } from 'expo-web-browser'
import { useState } from 'react'
import { Text, View } from 'react-native'
import { TokenPicker } from '../../../components/token-picker'
import {
  Button,
  Card,
  CoinGeckoAttribution,
  ErrorText,
  Field,
  Loading,
  RiskPill,
  Row,
  Screen,
} from '../../../components/ui'
import { api } from '../../../lib/api'
import type { TokenDto } from '../../../lib/api-types'
import { price, usd } from '../../../lib/format'
import { friendlyTxError, useTx } from '../../../lib/tx'

const MIN_PER_PICK = 1

export default function AddToGrow() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const goal = useQuery({ queryKey: ['goals', id], queryFn: () => api.goal(id) })
  const tx = useTx([['goals'], ['goals', id], ['me'], ['activity']])
  const [step, setStep] = useState<1 | 2>(1)
  const [picks, setPicks] = useState<TokenDto[]>([])
  const [amount, setAmount] = useState('')
  const g = goal.data

  if (!g) {
    return (
      <Screen title="Add to Grow" back>
        {goal.error ? <ErrorText error={goal.error.message} /> : <Loading label="Loading goal" />}
      </Screen>
    )
  }

  const held = g.picks.map((p) => p.coingeckoId)
  // A clinched goal keeps its target in Safe: only the extra above it can go into Grow.
  const available = Math.max(0, g.status === 'clinched' ? g.safeUsd - g.targetUsd : g.safeUsd)
  const amountUsd = Number(amount.replace(/[$,\s]/g, ''))
  const perPick = picks.length ? Math.floor((amountUsd / picks.length) * 100) / 100 : 0
  const growAfterPct = g.targetUsd > 0 ? ((g.growUsd + (amountUsd || 0)) / g.targetUsd) * 100 : 0

  let amountError: string | null = null
  if (amount && !(amountUsd > 0)) amountError = 'Enter an amount'
  else if (amountUsd > available + 0.001)
    amountError =
      g.status === 'clinched'
        ? `Only ${usd(available, { cents: true })} is above your target.`
        : `Safe has ${usd(available, { cents: true })}.`
  else if (amountUsd > 0 && perPick < MIN_PER_PICK) amountError = `At least ${usd(MIN_PER_PICK)} per pick.`

  if (g.status === 'withdrawn') {
    return (
      <Screen title="Add to Grow" back>
        <Text className="text-muted">This goal has been withdrawn.</Text>
      </Screen>
    )
  }

  if (step === 1) {
    return (
      <Screen
        title="Add to Grow"
        back
        footer={
          <Button
            label={picks.length ? `Next: amount (${picks.length})` : 'Pick at least one'}
            disabled={!picks.length}
            onPress={() => setStep(2)}
          />
        }
      >
        <Text className="text-muted leading-6">
          Pick something new, or tap one you already hold to buy more. The money comes from Safe. Up to 5 picks per
          goal.
        </Text>
        <TokenPicker selected={picks} onChange={setPicks} held={held} />
      </Screen>
    )
  }

  const done = tx.data
  if (done) {
    return (
      <Screen title="Added to Grow" footer={<Button label="Back to goal" onPress={() => router.back()} />}>
        <Card className="gap-3 items-start">
          <Text className="text-2xl font-black text-good">
            Moved {usd(perPick * picks.length, { cents: true })} from Safe into{' '}
            {picks.map((p) => p.symbol.toUpperCase()).join(', ')}.
          </Text>
          {done.explorerUrls.map((u, i) => (
            <Text key={u} className="text-muted underline" onPress={() => void openBrowserAsync(u)}>
              View transaction {done.explorerUrls.length > 1 ? i + 1 : ''} on Explorer
            </Text>
          ))}
        </Card>
      </Screen>
    )
  }

  return (
    <Screen
      title="How much?"
      back
      onBack={() => setStep(1)}
      footer={
        <Button
          label="Review and sign"
          sublabel={amountError ?? (amountUsd > 0 ? 'Your wallet will ask you to approve' : 'Enter an amount')}
          disabled={!(amountUsd > 0) || !!amountError}
          loading={tx.isPending}
          onPress={() =>
            tx.mutate({ kind: 'buy', goalId: id, picks: picks.map((p) => ({ coingeckoId: p.id, usd: perPick })) })
          }
        />
      }
    >
      <Field
        label="Amount from Safe"
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
        placeholder="$100"
        hint={
          g.status === 'clinched'
            ? `${usd(available, { cents: true })} is above your target`
            : `Safe has ${usd(available, { cents: true })}`
        }
        error={amountError}
      />

      <Card className="gap-1">
        {picks.map((p) => (
          <View key={p.id} className="flex-row items-center justify-between py-1">
            <View className="flex-row items-center gap-2">
              <Text className="font-bold text-ink">{p.symbol.toUpperCase()}</Text>
              <RiskPill risk={p.risk.label} />
            </View>
            <View className="items-end">
              <Text className="font-semibold text-ink">{usd(perPick, { cents: true })}</Text>
              <Text className="text-xs text-muted">@ {price(p.price)}</Text>
            </View>
          </View>
        ))}
        <View className="h-px bg-line my-2" />
        <Row left="Safe after" right={usd(Math.max(0, g.safeUsd - perPick * picks.length), { cents: true })} />
        <Row left="Grow after (about)" right={usd(g.growUsd + perPick * picks.length, { cents: true })} />
        <Text className="text-faint text-xs mt-2">
          Bought at the live CoinGecko price. The quote holds for 2 minutes.
        </Text>
        <CoinGeckoAttribution />
      </Card>

      {amountUsd > 0 && growAfterPct > g.growCapPct ? (
        <View className="bg-warn-soft rounded-2xl px-4 py-3">
          <Text className="text-warn font-semibold">
            Grow would be {Math.round(growAfterPct)}% of your goal. With the time left, the coach suggests at most{' '}
            {g.growCapPct}%.
          </Text>
        </View>
      ) : null}

      <ErrorText error={tx.error ? friendlyTxError(tx.error) : null} />
    </Screen>
  )
}
