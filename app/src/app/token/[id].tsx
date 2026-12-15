/**
 * A token's page: price, price line, stats and why it got its risk label.
 * Opened from Markets ("Add to a goal") or from a goal's pick (?goalId=…), which
 * adds what you hold in that goal and a Move to Safe for just this token.
 * A tokenized token (?asset=… from its asset page, or found by the API) is compared with its
 * asset's average; a token on Solana shows its DEX price and pools.
 */
import { useQueries, useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { PriceChart } from '../../components/price-chart'
import { SolanaTag } from '../../components/rwa'
import { AgainstCard, NotOnSolanaCard, OnSolanaCard, PoolsSection } from '../../components/token-market'
import {
  Bone,
  Button,
  CoinGeckoAttribution,
  COLOR,
  Icon,
  Money,
  Press,
  QueryError,
  RiskTag,
  Screen,
  T,
  TokenLogo,
  WarnText,
} from '../../components/ui'
import { api } from '../../lib/api'
import type { GoalDetailDto, GoalSummaryDto, OptionDto, PickDto } from '../../lib/api-types'
import { compactUsd, pct, price, tokenAmount, usd } from '../../lib/format'

const RISK_WORD = { low: 'Low', medium: 'Medium', high: 'High' } as const

function Stat({ k, v, color, left, top }: { k: string; v: string; color?: string; left?: boolean; top?: boolean }) {
  return (
    <View
      className={`flex-1 px-3.5 py-2.5 gap-0.5 ${left ? '' : 'border-l border-card2'} ${top ? '' : 'border-t border-card2'}`}
    >
      <T w={500} className="text-muted text-[12.5px]">
        {k}
      </T>
      <T w={700} className="text-[15px]" style={color ? { color } : undefined}>
        {v}
      </T>
    </View>
  )
}

const changeColor = (n: number | null | undefined) => (n == null ? undefined : n >= 0 ? COLOR.good : COLOR.bad)

function Holding({ pick, goalName, growUsd }: { pick: PickDto; goalName: string; growUsd: number }) {
  const share = growUsd > 0 ? Math.round((pick.valueUsd / growUsd) * 100) : 0
  const ch = pick.change24hPct
  const today = ch == null ? null : pick.valueUsd - pick.valueUsd / (1 + ch / 100)
  const amount = pick.amount < 1 ? pick.amount.toPrecision(4) : tokenAmount(pick.amount)
  return (
    <View className="bg-grow-soft rounded-[20px] px-3.5 py-3 gap-1 mt-1">
      <View className="flex-row justify-between items-center">
        <T w={500} className="text-grow-deep text-[12.5px]">
          In {goalName}
        </T>
        <View className="bg-white/60 rounded-full px-2.5 py-[3px]">
          <T w={700} className="text-grow-deep text-[11.5px]">
            {share}% of Grow
          </T>
        </View>
      </View>
      <View className="flex-row items-baseline gap-2">
        <Money value={pick.valueUsd} size={28} />
        {today != null ? (
          <T w={600} className="text-[12.5px]" style={{ color: changeColor(today) }}>
            {usd(today, { cents: true, sign: true })} today
          </T>
        ) : null}
      </View>
      <T w={500} className="text-grow-deep text-[12.5px]">
        {amount} {pick.symbol.toUpperCase()} at {price(pick.price)}
      </T>
    </View>
  )
}

export default function TokenPage() {
  const { id, goalId, asset } = useLocalSearchParams<{ id: string; goalId?: string; asset?: string }>()
  const token = useQuery({ queryKey: ['token', id], queryFn: () => api.token(id), staleTime: 60_000 })
  // Extras load on their own: the page shows without them, and they never block a buy.
  const market = useQuery({
    queryKey: ['token-market', id, asset ?? null],
    queryFn: () => api.tokenMarket(id, asset),
    staleTime: 60_000,
  })
  const m = market.data
  const rwa = m?.rwa ?? null
  const goal = useQuery({
    queryKey: ['goals', goalId],
    queryFn: () => api.goal(goalId!),
    enabled: !!goalId,
  })
  const goals = useQuery({ queryKey: ['goals'], queryFn: api.goals, enabled: !goalId })
  const open = (goals.data?.goals ?? []).filter((x) => x.status !== 'withdrawn')
  // From Markets: look through your goals for this token.
  const details = useQueries({
    queries: (goalId ? [] : open).map((x) => ({ queryKey: ['goals', x.id], queryFn: () => api.goal(x.id) })),
  })
  const [choosing, setChoosing] = useState(false)

  const t = token.data
  const holders = details
    .map((d) => d.data)
    .filter((d): d is GoalDetailDto => !!d && d.picks.some((p) => p.coingeckoId === id))
  const checking = !goalId && (goals.isPending || details.some((d) => d.isPending))
  // The goal this page is about: the one it was opened from, or the only goal holding the token.
  const g = goal.data ?? (holders.length === 1 ? holders[0] : undefined)
  const pick = g?.picks.find((p) => p.coingeckoId === id)

  if (!t) {
    return (
      <Screen back>
        {token.error ? (
          <QueryError error={token.error} onRetry={() => void token.refetch()} />
        ) : (
          <View className="gap-3">
            <Bone w="50%" h={40} r={20} />
            <Bone w="70%" h={44} r={12} />
            <Bone w="100%" h={120} r={16} />
          </View>
        )}
      </Screen>
    )
  }

  const addTo = (gs: GoalSummaryDto) =>
    router.push({ pathname: '/goals/[id]/grow', params: { id: gs.id, add: t.id } })
  const addToGoal = () => {
    if (open.length === 0) router.push('/goals/new')
    else if (open.length === 1) addTo(open[0]!)
    else setChoosing(true)
  }
  const moveToSafe = () => {
    if (!pick || !g) return
    const o: OptionDto = {
      kind: 'move_to_safe',
      label: 'Move to Safe',
      from: [{ coingeckoId: pick.coingeckoId, symbol: pick.symbol, amountUsd: pick.valueUsd }],
    }
    router.push({ pathname: '/goals/[id]/coach', params: { id: g.id, option: JSON.stringify(o) } })
  }

  let footer
  if (holders.length > 1) {
    footer = undefined // held in several goals: each holding card opens that goal's view
  } else if (goalId || pick) {
    footer = pick ? (
      <Button
        kind="safe"
        label={`Move ${usd(pick.valueUsd, { cents: true })} to Safe`}
        onPress={moveToSafe}
        disabled={g?.status === 'withdrawn'}
      />
    ) : undefined
  } else if (choosing) {
    footer = (
      <View className="gap-2">
        <T w={700} className="text-[15px]">
          Add {t.symbol.toUpperCase()} to which goal?
        </T>
        <View className="bg-card rounded-[18px] overflow-hidden">
          {open.map((x, i) => (
            <Press
              key={x.id}
              onPress={() => addTo(x)}
              static
              accessibilityRole="button"
              className={`flex-row items-center gap-3 px-3.5 min-h-[52px] ${i ? 'border-t border-card2' : ''}`}
            >
              <T w={600} className="flex-1 text-[15px]" numberOfLines={1}>
                {x.name}
              </T>
              <T className="text-muted text-[13px]">{usd(x.totalUsd)}</T>
              <Icon name="chevron" size={15} color={COLOR.faint} />
            </Press>
          ))}
        </View>
        <Button kind="ghost" label="Cancel" onPress={() => setChoosing(false)} />
      </View>
    )
  } else {
    footer = <Button label="Add to a goal" onPress={addToGoal} loading={checking} />
  }

  return (
    <Screen
      back
      right={
        g ? (
          <View className="bg-card rounded-full px-3 py-1.5">
            <T w={600} className="text-muted text-[13px]">
              {g.name}
            </T>
          </View>
        ) : rwa ? (
          <Press
            onPress={() => router.push({ pathname: '/asset/[id]', params: { id: rwa.id } })}
            accessibilityRole="button"
            accessibilityLabel={`Open ${rwa.name}`}
            className="bg-card rounded-full px-3 py-1.5"
          >
            <T w={600} className="text-muted text-[13px]">
              {rwa.name}
            </T>
          </Press>
        ) : undefined
      }
      footer={footer}
    >
      <View className="flex-row items-center gap-3">
        <TokenLogo uri={t.image} symbol={t.symbol} size={40} />
        <View className="flex-1">
          <T w={800} className="text-[18px] tracking-[-0.4px]" numberOfLines={1}>
            {t.name}
          </T>
          <View className="flex-row items-center gap-1.5">
            <T className="text-muted text-[13px]">{t.symbol.toUpperCase()}</T>
            <RiskTag risk={t.risk.label} full />
            {m?.solana ? <SolanaTag /> : null}
          </View>
        </View>
      </View>

      <View>
        {t.price >= 1 ? (
          <Money value={t.price} size={40} />
        ) : (
          <T w={800} className="text-[40px] tracking-[-1.6px]">
            {price(t.price)}
          </T>
        )}
        <T w={600} className="text-[13px]" style={{ color: changeColor(t.change24hPct) }}>
          {pct(t.change24hPct, 2)} today{' '}
          <T w={500} className="text-muted text-[13px]">
            · {pct(t.change30dPct, 2)} in 30 days
          </T>
        </T>
      </View>

      {pick && g ? <Holding pick={pick} goalName={g.name} growUsd={g.growUsd} /> : null}
      {holders.length > 1
        ? holders.map((h) => (
            <Press
              key={h.id}
              onPress={() => router.push({ pathname: '/token/[id]', params: { id, goalId: h.id } })}
              accessibilityRole="button"
              accessibilityLabel={`Your ${t.symbol.toUpperCase()} in ${h.name}`}
            >
              <Holding pick={h.picks.find((p) => p.coingeckoId === id)!} goalName={h.name} growUsd={h.growUsd} />
            </Press>
          ))
        : null}

      {rwa ? <AgainstCard rwa={rwa} tokenPrice={t.price} /> : null}
      {m?.solana ? <OnSolanaCard sol={m.solana} rwa={rwa} tokenPrice={t.price} /> : null}
      {rwa && !m?.solana ? <NotOnSolanaCard rwa={rwa} chains={m?.chains ?? []} /> : null}

      <PriceChart id={t.id} />

      <View className="bg-card rounded-[18px] overflow-hidden">
        <View className="flex-row">
          <Stat k="Market cap" v={compactUsd(t.marketCapUsd)} left top />
          <Stat k="7 days" v={pct(t.change7dPct, 2)} color={changeColor(t.change7dPct)} top />
        </View>
        <View className="flex-row">
          <Stat k="30 days" v={pct(t.change30dPct, 2)} color={changeColor(t.change30dPct)} left />
          <Stat k="Risk" v={RISK_WORD[t.risk.label]} />
        </View>
      </View>

      {t.warning ? <WarnText>{t.warning}</WarnText> : null}

      {t.risk.reasons.length ? (
        <View className="bg-card rounded-[18px] px-3.5 py-3 gap-0.5">
          <T w={700} className="text-[13.5px]">
            Why {RISK_WORD[t.risk.label].toLowerCase()} risk
          </T>
          <T className="text-muted text-[12.5px] leading-[18px]">{t.risk.reasons.map((r) => r.replace(/\.$/, '')).join('. ')}.</T>
        </View>
      ) : null}

      {m?.solana ? <PoolsSection sol={m.solana} /> : null}

      {t.categories?.length ? (
        <View className="flex-row flex-wrap gap-1.5">
          {t.categories.slice(0, 4).map((c) => (
            <View key={c} className="bg-card rounded-full px-2.5 py-[5px]">
              <T w={600} className="text-muted text-[11.5px]">
                {c}
              </T>
            </View>
          ))}
        </View>
      ) : null}

      <CoinGeckoAttribution />
    </Screen>
  )
}
