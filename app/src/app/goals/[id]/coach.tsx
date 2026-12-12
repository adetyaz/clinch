/** Review one coach option with its numbers, then sign. */
import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { openBrowserAsync } from 'expo-web-browser'
import { useMemo, useState } from 'react'
import { Pressable, View } from 'react-native'
import {
  AfterCard,
  Appear,
  Button,
  Card,
  COLOR,
  CoinGeckoAttribution,
  Divider,
  ErrorText,
  Field,
  Icon,
  Label,
  Loading,
  Money,
  QueryError,
  Row,
  Screen,
  T,
  TestMoneyNote,
} from '../../../components/ui'
import { api } from '../../../lib/api'
import type { BuildRequest, OptionDto } from '../../../lib/api-types'
import { shortDate, usd } from '../../../lib/format'
import { friendlyTxError, useTx } from '../../../lib/tx'

function Avatar({ symbol }: { symbol: string }) {
  return (
    <View className="h-10 w-10 rounded-full bg-grow-deep items-center justify-center">
      <T w={700} className="text-paper">
        {symbol.slice(0, 1).toUpperCase()}
      </T>
    </View>
  )
}

export default function CoachAction() {
  const { id, option } = useLocalSearchParams<{ id: string; option: string }>()
  const o = useMemo(() => JSON.parse(option ?? '{}') as OptionDto, [option])
  const goal = useQuery({ queryKey: ['goals', id], queryFn: () => api.goal(id) })
  const me = useQuery({ queryKey: ['me'], queryFn: api.me })
  const tx = useTx([['goals'], ['goals', id], ['me'], ['activity']])
  const [amount, setAmount] = useState(o.amountUsd ? String(Math.ceil(o.amountUsd)) : '')
  const g = goal.data

  if (!g) {
    return (
      <Screen back scroll={false}>
        {goal.error ? (
          <QueryError error={goal.error} onRetry={() => void goal.refetch()} />
        ) : (
          <Loading label="Loading goal" />
        )}
      </Screen>
    )
  }

  const pickValue = (cgId: string) => g.picks.find((p) => p.coingeckoId === cgId)?.valueUsd ?? 0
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
      const add = amountUsd > 0 ? amountUsd : 0
      body = (
        <>
          <Field
            label="Amount"
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="$100"
            hint={`You have ${usd(bal)} test USDC`}
          />
          <T className="text-muted text-sm px-1">Top-ups go into Safe.</T>
          <AfterCard
            safeBefore={g.safeUsd}
            growBefore={g.growUsd}
            safeAfter={g.safeUsd + add}
            growAfter={g.growUsd}
            target={g.targetUsd}
          />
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
      req = {
        kind: 'move_to_safe',
        goalId: id,
        from: from.map((f) =>
          f.all ? { coingeckoId: f.coingeckoId, all: true } : { coingeckoId: f.coingeckoId, usd: f.amountUsd },
        ),
      }
      if (from.length === 0 || total < 0.01) disabledReason = 'Nothing to move'
      title = 'Move to Safe'
      successText =
        from.length === 1
          ? `Moved ${usd(total)} from ${from[0]!.symbol.toUpperCase()} to Safe.`
          : `Moved ${usd(total)} to Safe.`
      body = (
        <>
          <Card tone="grow" className="gap-3">
            <Label className="text-grow-deep">From Grow</Label>
            {from.map((f) => (
              <View key={f.coingeckoId} className="flex-row items-center justify-between">
                <View className="flex-row items-center gap-2.5">
                  <Avatar symbol={f.symbol} />
                  <View>
                    <T w={700} className="text-grow-deep text-[17px]">
                      {f.symbol.toUpperCase()}
                    </T>
                    <T className="text-grow-deep text-[13px] opacity-80">{f.all ? 'All of it' : 'Part of it'}</T>
                  </View>
                </View>
                <Money value={f.amountUsd} size={22} className="text-grow-deep" />
              </View>
            ))}
          </Card>
          <View className="items-center -my-6 z-10">
            <View className="h-11 w-11 rounded-full bg-ink items-center justify-center border-[5px] border-paper">
              <Icon name="down" size={18} color={COLOR.paper} />
            </View>
          </View>
          <Card tone="safe">
            <Label className="text-safe-deep">Into Safe (about)</Label>
            <Money value={total} size={44} className="text-safe-deep mt-1.5" />
          </Card>
          <AfterCard
            safeBefore={g.safeUsd}
            growBefore={g.growUsd}
            safeAfter={g.safeUsd + total}
            growAfter={Math.max(0, g.growUsd - total)}
            target={g.targetUsd}
          />
          <T className="text-muted text-[13px] leading-5 px-1">
            Sold at the live CoinGecko price. The quote holds for 2 minutes.
          </T>
          <CoinGeckoAttribution align="start" />
        </>
      )
      break
    }
    case 'extend_date': {
      title = 'Move the date'
      req = { kind: 'settings', goalId: id, deadline: o.newDeadline }
      successText = `New date: ${o.newDeadline ? shortDate(o.newDeadline) : ''}.`
      body = (
        <>
          <Card>
            <Row left="Current date" right={shortDate(g.deadline)} />
            <Divider />
            <Row
              left="New date"
              right={o.newDeadline ? shortDate(o.newDeadline) : '—'}
              sub={o.addedDays ? `${o.addedDays} more days` : undefined}
            />
          </Card>
          <T className="text-muted text-[15px] leading-6 px-1">
            At this date, today&apos;s total is right on the path to your goal.
          </T>
        </>
      )
      break
    }
    case 'clinch': {
      title = 'Clinch it'
      req = { kind: 'clinch', goalId: id }
      successText = 'Goal clinched.'
      body = (
        <>
          <Card tone="safe" className="gap-2">
            <Label className="text-safe-deep">Into Safe</Label>
            <Money value={g.targetUsd} size={44} className="text-safe-deep" cents={false} />
            <T className="text-safe-deep text-[15px] leading-6">
              Clinch sells just enough Grow to put {usd(g.targetUsd)} in Safe. Anything extra stays in Grow.
            </T>
          </Card>
          <CoinGeckoAttribution align="start" />
        </>
      )
      break
    }
  }

  const done = tx.data
  return (
    <Screen
      title={title}
      subtitle={g.name}
      back
      footer={
        done ? (
          <Appear>
            <Button
              label={o.kind === 'clinch' ? 'Celebrate' : 'Back to goal'}
              kind={o.kind === 'clinch' ? 'safe' : 'primary'}
              onPress={() => (o.kind === 'clinch' ? router.replace(`/goals/${id}/clinched`) : router.back())}
            />
          </Appear>
        ) : (
          <>
            <TestMoneyNote />
            <Button
              label="Review and sign"
              sublabel={disabledReason ?? 'Your wallet will ask you to approve'}
              disabled={!req || !!disabledReason}
              loading={tx.isPending}
              onPress={() => req && tx.mutate(req)}
            />
          </>
        )
      }
    >
      {done ? (
        <Appear className="gap-4 pt-2">
          <View className="h-14 w-14 rounded-full bg-safe-soft items-center justify-center">
            <Icon name="check" size={24} color={COLOR.safe} />
          </View>
          <T w={800} className="text-safe text-[26px] leading-[30px] tracking-[-0.6px]">
            {successText}
          </T>
          {done.explorerUrls.map((u, i) => (
            <Pressable key={u} onPress={() => void openBrowserAsync(u)} accessibilityRole="link" hitSlop={6}>
              <T className="text-muted underline">
                View transaction {done.explorerUrls.length > 1 ? `${i + 1} ` : ''}on Explorer
              </T>
            </Pressable>
          ))}
        </Appear>
      ) : (
        body
      )}
      <ErrorText error={tx.error ? friendlyTxError(tx.error) : null} />
    </Screen>
  )
}
