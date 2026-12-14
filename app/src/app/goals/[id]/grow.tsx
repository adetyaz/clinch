/** Add to Grow: pick tokens (new or already held) and buy them with money from Safe. */
import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { openBrowserAsync } from 'expo-web-browser'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { TokenPicker } from '../../../components/token-picker'
import {
  AfterCard,
  Appear,
  Button,
  Card,
  COLOR,
  CoinGeckoAttribution,
  ErrorState,
  ErrorText,
  Field,
  Icon,
  Label,
  GoalSkeleton,
  QueryError,
  RiskDot,
  Screen,
  T,
  WarnText,
} from '../../../components/ui'
import { api } from '../../../lib/api'
import type { TokenDto } from '../../../lib/api-types'
import { price, usd } from '../../../lib/format'
import { friendlyTxError, useTx } from '../../../lib/tx'

const MIN_PER_PICK = 1

export default function AddToGrow() {
  const { id, add } = useLocalSearchParams<{ id: string; add?: string }>()
  const goal = useQuery({ queryKey: ['goals', id], queryFn: () => api.goal(id) })
  const tx = useTx([['goals'], ['goals', id], ['me'], ['activity']])
  const [step, setStep] = useState<1 | 2>(1)
  // null until you change the selection; until then a token page's ?add= token is chosen.
  const [picked, setPicks] = useState<TokenDto[] | null>(null)
  const adding = useQuery({ queryKey: ['token', add], queryFn: () => api.token(add!), enabled: !!add })
  const fits =
    !!adding.data &&
    !!goal.data &&
    (goal.data.picks.some((p) => p.coingeckoId === adding.data.id) || goal.data.picks.length < 5)
  const picks = picked ?? (fits && adding.data ? [adding.data] : [])
  const [amount, setAmount] = useState('')
  const g = goal.data

  if (!g) {
    return (
      <Screen back scroll={false}>
        {goal.error ? (
          <QueryError error={goal.error} onRetry={() => void goal.refetch()} />
        ) : (
          <GoalSkeleton />
        )}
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
      <Screen back scroll={false}>
        <ErrorState
          kind="missing"
          title="This goal has been withdrawn."
          body="Its money is back in your wallet, so there is nothing left to grow."
          action="Back to goal"
          onAction={() => router.back()}
        />
      </Screen>
    )
  }

  if (step === 1) {
    return (
      <Screen
        title="Add to Grow"
        subtitle={g.name}
        back
        footer={
          <Button
            label={picks.length ? `Next: amount (${picks.length})` : 'Pick at least one'}
            disabled={!picks.length}
            onPress={() => setStep(2)}
          />
        }
      >
        <T className="text-muted text-[15px] leading-6 -mt-2">
          Pick something new, or tap one you already hold to buy more. The money comes from Safe. Up to 5 picks per
          goal.
        </T>
        <TokenPicker selected={picks} onChange={setPicks} held={held} />
      </Screen>
    )
  }

  const done = tx.data
  if (done) {
    return (
      <Screen
        title="Added to Grow"
        footer={
          <Appear>
            <Button label="Back to goal" onPress={() => router.back()} />
          </Appear>
        }
      >
        <Appear className="gap-4 pt-2">
          <View className="h-14 w-14 rounded-full bg-grow-soft items-center justify-center">
            <Icon name="check" size={24} color={COLOR.grow} />
          </View>
          <T w={800} className="text-[26px] leading-[30px] tracking-[-0.6px]">
            Moved {usd(perPick * picks.length, { cents: true })} from Safe into{' '}
            {picks.map((p) => p.symbol.toUpperCase()).join(', ')}.
          </T>
          {done.explorerUrls.map((u, i) => (
            <Pressable key={u} onPress={() => void openBrowserAsync(u)} accessibilityRole="link" hitSlop={6}>
              <T className="text-muted underline">
                View transaction {done.explorerUrls.length > 1 ? `${i + 1} ` : ''}on Explorer
              </T>
            </Pressable>
          ))}
        </Appear>
      </Screen>
    )
  }

  return (
    <Screen
      title="How much?"
      subtitle={g.name}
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

      <Card tone="grow" className="gap-1">
        <View className="flex-row justify-between items-center mb-1">
          <Label className="text-grow-deep">Into Grow</Label>
          <T className="text-grow-deep text-[13px]">Split evenly</T>
        </View>
        {picks.map((p) => (
          <View key={p.id} className="flex-row items-center justify-between py-2">
            <View className="gap-1">
              <T w={700} className="text-grow-deep">
                {p.symbol.toUpperCase()}
              </T>
              <RiskDot risk={p.risk.label} />
            </View>
            <View className="items-end">
              <T w={600} className="text-grow-deep">
                {usd(perPick, { cents: true })}
              </T>
              <T className="text-grow-deep text-xs opacity-75">@ {price(p.price)}</T>
            </View>
          </View>
        ))}
      </Card>

      <AfterCard
        safeBefore={g.safeUsd}
        growBefore={g.growUsd}
        safeAfter={Math.max(0, g.safeUsd - perPick * picks.length)}
        growAfter={g.growUsd + perPick * picks.length}
        target={g.targetUsd}
      />

      {amountUsd > 0 && growAfterPct > g.growCapPct ? (
        <WarnText>
          Grow would be {Math.round(growAfterPct)}% of your goal. With the time left, the coach suggests at most{' '}
          {g.growCapPct}%.
        </WarnText>
      ) : null}
      <T className="text-muted text-[13px] leading-5 px-1">
        Bought at the live CoinGecko price. The quote holds for 2 minutes.
      </T>
      <CoinGeckoAttribution align="start" />

      <ErrorText error={tx.error ? friendlyTxError(tx.error) : null} />
    </Screen>
  )
}
