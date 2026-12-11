/** Review one coach option with its numbers, then sign. */
import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { openBrowserAsync } from 'expo-web-browser'
import { useMemo, useState } from 'react'
import { Text, View } from 'react-native'
import { Button, Card, CoinGeckoAttribution, ErrorText, Field, Row, Screen } from '../../../components/ui'
import { api } from '../../../lib/api'
import type { BuildRequest, OptionDto } from '../../../lib/api-types'
import { shortDate, usd } from '../../../lib/format'
import { friendlyTxError, useTx } from '../../../lib/tx'

export default function CoachAction() {
  const { id, option } = useLocalSearchParams<{ id: string; option: string }>()
  const o = useMemo(() => JSON.parse(option ?? '{}') as OptionDto, [option])
  const goal = useQuery({ queryKey: ['goals', id], queryFn: () => api.goal(id) })
  const me = useQuery({ queryKey: ['me'], queryFn: api.me })
  const tx = useTx([['goals'], ['goals', id], ['me'], ['activity']])
  const [amount, setAmount] = useState(o.amountUsd ? String(Math.ceil(o.amountUsd)) : '')
  const g = goal.data

  const pickValue = (cgId: string) => g?.picks.find((p) => p.coingeckoId === cgId)?.valueUsd ?? 0
  const amountUsd = Number(amount.replace(/[$,\s]/g, ''))

  let title = o.label
  let body: React.ReactNode = null
  let req: BuildRequest | null = null
  let disabledReason: string | null = null
  let successText = 'Done.'

  switch (o.kind) {
    case 'top_up': {
      title = 'Top up'
      const bal = me.data?.usdc ?? 0
      if (!(amountUsd > 0)) disabledReason = 'Enter an amount'
      else if (amountUsd > bal) disabledReason = `You have ${usd(bal)} test USDC.`
      req = { kind: 'deposit', goalId: id, usd: amountUsd }
      successText = `Added ${usd(amountUsd || 0)} to Safe.`
      body = (
        <>
          <Field label="Amount" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="$100" hint={`You have ${usd(bal)} test USDC`} />
          <Text className="text-muted">Top-ups go into Safe.</Text>
        </>
      )
      break
    }
    case 'move_to_safe': {
      const from = (o.from ?? []).map((f) => {
        const full = pickValue(f.coingeckoId)
        const all = f.amountUsd >= full - 0.01
        return { ...f, all, amountUsd: all ? full : f.amountUsd }
      })
      const total = from.reduce((s, f) => s + f.amountUsd, 0)
      req = { kind: 'move_to_safe', goalId: id, from: from.map((f) => (f.all ? { coingeckoId: f.coingeckoId, all: true } : { coingeckoId: f.coingeckoId, usd: f.amountUsd })) }
      if (from.length === 0 || total < 0.01) disabledReason = 'Nothing to move'
      title = 'Move to Safe'
      successText =
        from.length === 1 ? `Moved ${usd(total)} from ${from[0]!.symbol.toUpperCase()} to Safe.` : `Moved ${usd(total)} to Safe.`
      body = (
        <Card className="gap-1">
          {from.map((f) => (
            <Row key={f.coingeckoId} left={f.symbol.toUpperCase()} right={f.all ? `All (${usd(f.amountUsd, { cents: true })})` : usd(f.amountUsd, { cents: true })} />
          ))}
          <View className="h-px bg-line my-2" />
          <Row left="Into Safe (about)" right={usd(total, { cents: true })} />
          <Text className="text-faint text-xs mt-2">Sold at the live CoinGecko price. The quote holds for 2 minutes.</Text>
          <CoinGeckoAttribution />
        </Card>
      )
      break
    }
    case 'extend_date': {
      title = 'Move the date'
      req = { kind: 'settings', goalId: id, deadline: o.newDeadline }
      successText = `New date: ${o.newDeadline ? shortDate(o.newDeadline) : ''}.`
      body = (
        <Card className="gap-1">
          <Row left="Current date" right={g ? shortDate(g.deadline) : '—'} />
          <Row left="New date" right={o.newDeadline ? shortDate(o.newDeadline) : '—'} sub={o.addedDays ? `${o.addedDays} more days` : undefined} />
          <Text className="text-muted text-sm mt-2">At this date, today&apos;s total is right on the path to your goal.</Text>
        </Card>
      )
      break
    }
    case 'clinch': {
      title = 'Clinch it'
      req = { kind: 'clinch', goalId: id }
      successText = 'Goal clinched.'
      body = (
        <Card className="gap-2">
          <Text className="text-ink leading-6">
            Clinch sells just enough Grow to put {g ? usd(g.targetUsd) : 'your target'} in Safe. Anything extra stays in Grow.
          </Text>
          <CoinGeckoAttribution />
        </Card>
      )
      break
    }
  }

  const done = tx.data
  return (
    <Screen
      title={title}
      back
      footer={
        done ? (
          <Button
            label={o.kind === 'clinch' ? 'Celebrate' : 'Back to goal'}
            onPress={() => (o.kind === 'clinch' ? router.replace(`/goals/${id}/clinched`) : router.back())}
          />
        ) : (
          <Button
            label="Review and sign"
            sublabel={disabledReason ?? 'Your wallet will ask you to approve'}
            disabled={!req || !!disabledReason}
            loading={tx.isPending}
            onPress={() => req && tx.mutate(req)}
          />
        )
      }
    >
      {done ? (
        <Card className="gap-3 items-start">
          <Text className="text-2xl font-black text-good">{successText}</Text>
          {done.explorerUrls.map((u, i) => (
            <Text key={u} className="text-muted underline" onPress={() => void openBrowserAsync(u)}>
              View transaction {done.explorerUrls.length > 1 ? i + 1 : ''} on Explorer
            </Text>
          ))}
        </Card>
      ) : (
        body
      )}
      <ErrorText error={tx.error ? friendlyTxError(tx.error) : null} />
    </Screen>
  )
}
