/**
 * A tokenized asset (Apple, Gold, an S&P 500 ETF): its average price across every token
 * that tracks it, the price line, tokenized value and perps, and each token compared with
 * the average. A token opens its own page.
 */
import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { View } from 'react-native'
import { PriceChart } from '../../components/price-chart'
import { Chains, Premium, shortIssuer, SolanaTag, useRwa } from '../../components/rwa'
import { Bone, CoinGeckoAttribution, COLOR, Icon, Money, Press, QueryError, Screen, SectionHead, T, TokenLogo } from '../../components/ui'
import { api } from '../../lib/api'
import type { RwaTokenDto } from '../../lib/api-types'
import { compactUsd, pct, price } from '../../lib/format'

const TYPE_WORD = { stock: 'Stock', etf: 'ETF', commodity: 'Commodity' } as const

function Stat({ k, children, left, top }: { k: string; children: React.ReactNode; left?: boolean; top?: boolean }) {
  return (
    <View className={`flex-1 px-3.5 py-2.5 gap-0.5 ${left ? '' : 'border-l border-card2'} ${top ? '' : 'border-t border-card2'}`}>
      <T w={500} className="text-muted text-[12.5px]">
        {k}
      </T>
      {children}
    </View>
  )
}

function TokenLine({ t, assetId, first }: { t: RwaTokenDto; assetId: string; first: boolean }) {
  return (
    <Press
      onPress={() => router.push({ pathname: '/token/[id]', params: { id: t.id, asset: assetId } })}
      accessibilityRole="button"
      accessibilityLabel={`${t.symbol.toUpperCase()} by ${t.issuer ?? 'unknown issuer'}${t.price ? `, ${price(t.price)}` : ''}`}
      className={`flex-row items-center gap-3 py-2.5 ${first ? '' : 'border-t border-card'}`}
    >
      <TokenLogo uri={t.image} symbol={t.symbol} size={36} />
      <View className="flex-1 min-w-0">
        <T w={700} className="text-[14.5px]" numberOfLines={1}>
          {t.symbol.toUpperCase()}
        </T>
        <View className="flex-row items-center gap-1.5 mt-px">
          {t.issuer ? (
            <T className="text-muted text-[12.5px] shrink" numberOfLines={1}>
              {shortIssuer(t.issuer)}
            </T>
          ) : null}
          <Chains chains={t.chains} short />
        </View>
      </View>
      <View className="items-end">
        <T w={600} className="text-[14.5px]">
          {t.price ? price(t.price) : '—'}
        </T>
        <Premium value={t.premiumPct} />
      </View>
      <Icon name="chevron" size={15} color={COLOR.faint} />
    </Press>
  )
}

export default function AssetPage() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const q = useRwa(id)
  // Same query the chart's default 30D range uses, for the 30-day change under the price.
  const month = useQuery({ queryKey: ['rwa-chart', id, '30d'], queryFn: () => api.rwaChart(id, '30d'), staleTime: 60_000 })
  const a = q.data

  if (!a) {
    return (
      <Screen back>
        {q.error ? (
          <QueryError error={q.error} onRetry={() => void q.refetch()} />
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

  const up = (n: number | null | undefined) => (n == null ? COLOR.muted : n >= 0 ? COLOR.good : COLOR.bad)
  const hasPerps = a.perpsVolume24hUsd != null || a.perpsOpenInterestUsd != null

  return (
    <Screen
      back
      right={
        <View className="bg-card rounded-full px-3 py-1.5">
          <T w={600} className="text-muted text-[13px]">
            {TYPE_WORD[a.type]}
          </T>
        </View>
      }
    >
      <View className="flex-row items-center gap-3">
        <TokenLogo uri={a.image} symbol={a.symbol} size={40} />
        <View className="flex-1">
          <T w={800} className="text-[18px] tracking-[-0.4px]" numberOfLines={1}>
            {a.name}
          </T>
          <T className="text-muted text-[13px]">
            {a.symbol.toUpperCase()} · average of {a.tokens ?? a.tokenList.length} tokens
          </T>
        </View>
      </View>

      <View>
        <Money value={a.price} size={40} />
        <T w={600} className="text-[13px]" style={{ color: up(a.change24hPct) }}>
          {pct(a.change24hPct, 2)} today
          {month.data ? (
            <T w={500} className="text-muted text-[13px]">
              {' '}
              · {pct(month.data.changePct, 2)} in 30 days
            </T>
          ) : null}
        </T>
      </View>

      <PriceChart id={a.id} asset />

      <View className="bg-card rounded-[18px] overflow-hidden">
        <View className="flex-row">
          <Stat k="Tokenized value" left top>
            <T w={700} className="text-[15px]">
              {compactUsd(a.marketCapUsd)}
            </T>
          </Stat>
          <Stat k="Tokens" top>
            <View className="flex-row items-center gap-1.5">
              <T w={700} className="text-[15px]">
                {a.tokens ?? a.tokenList.length}
              </T>
              {a.solanaTokens ? <SolanaTag label={`${a.solanaTokens} on Solana`} /> : null}
            </View>
          </Stat>
        </View>
        {hasPerps ? (
          <View className="flex-row">
            <Stat k="Perps volume 24h" left>
              <T w={700} className="text-[15px]">
                {compactUsd(a.perpsVolume24hUsd)}
              </T>
            </Stat>
            <Stat k="Perps open interest">
              <T w={700} className="text-[15px]">
                {compactUsd(a.perpsOpenInterestUsd)}
              </T>
            </Stat>
          </View>
        ) : null}
      </View>

      <SectionHead title="Tokens" note="vs average · by 24h volume" />
      <View>
        {a.tokenList.map((t, i) => (
          <TokenLine key={t.id} t={t} assetId={a.id} first={i === 0} />
        ))}
      </View>

      <CoinGeckoAttribution />
    </Screen>
  )
}
