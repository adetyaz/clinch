/** Markets: live prices by category or search, with today's biggest risers on top. */
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useState } from 'react'
import { RefreshControl, ScrollView, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useSettled } from '../../components/token-picker'
import {
  Change,
  Chip,
  COLOR,
  CoinGeckoAttribution,
  ErrorText,
  FONT,
  Icon,
  Press,
  RiskTag,
  SectionHead,
  T,
  TokenListSkeleton,
  TokenLogo,
  WarnText,
} from '../../components/ui'
import { api } from '../../lib/api'
import type { TokenDto } from '../../lib/api-types'
import { price } from '../../lib/format'

const openCoin = (t: TokenDto) => router.push({ pathname: '/token/[id]', params: { id: t.id } })

function Mover({ t }: { t: TokenDto }) {
  return (
    <Press
      onPress={() => openCoin(t)}
      accessibilityRole="button"
      accessibilityLabel={`${t.symbol.toUpperCase()}, ${price(t.price)}`}
      className="bg-card rounded-[18px] p-3 w-[112px] gap-0.5"
    >
      <View className="mb-1.5">
        <TokenLogo uri={t.image} symbol={t.symbol} size={28} />
      </View>
      <T w={700} className="text-[14px]" numberOfLines={1}>
        {t.symbol.toUpperCase()}
      </T>
      <T className="text-muted text-[12.5px]" numberOfLines={1}>
        {price(t.price)}
      </T>
      <Change value={t.change24hPct} />
    </Press>
  )
}

function TokenRow({ t, first }: { t: TokenDto; first: boolean }) {
  return (
    <Press
      onPress={() => openCoin(t)}
      accessibilityRole="button"
      accessibilityLabel={`${t.name}, ${price(t.price)}`}
      className={`flex-row items-center gap-3 py-2.5 ${first ? '' : 'border-t border-card'}`}
    >
      <TokenLogo uri={t.image} symbol={t.symbol} />
      <View className="flex-1 min-w-0">
        <T w={700} className="text-[15px]" numberOfLines={1}>
          {t.symbol.toUpperCase()}
        </T>
        <View className="flex-row items-center gap-2">
          <T className="text-muted text-[13px] shrink" numberOfLines={1}>
            {t.name}
          </T>
          <RiskTag risk={t.risk.label} />
        </View>
      </View>
      <View className="items-end">
        <T w={600} className="text-[15px]">
          {price(t.price)}
        </T>
        <Change value={t.change24hPct} />
      </View>
    </Press>
  )
}

export default function Markets() {
  const insets = useSafeAreaInsets()
  const [category, setCategory] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const typed = q.trim().length >= 2 ? q.trim() : ''
  const search = useSettled(typed, 300)

  const cats = useQuery({ queryKey: ['categories'], queryFn: api.categories, staleTime: 3_600_000 })
  // Same cache keys as the goal token picker, so lists opened in one are instant in the other.
  const tokens = useQuery({
    queryKey: ['tokens', search ? null : category, search],
    queryFn: () => api.tokens({ category: search ? null : category, q: search }),
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  })
  const refreshing = tokens.isPlaceholderData || typed !== search
  const list = tokens.data?.tokens ?? []
  const movers = [...list]
    .filter((t) => (t.change24hPct ?? 0) > 0)
    .sort((a, b) => (b.change24hPct ?? 0) - (a.change24hPct ?? 0))
    .slice(0, 6)
  const catLabel = cats.data?.categories.find((c) => c.categoryId === category)?.label ?? 'Popular'

  return (
    <ScrollView
      className="flex-1 bg-paper"
      contentContainerClassName="px-5 gap-3"
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: 28 }}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={tokens.isRefetching} onRefresh={() => void tokens.refetch()} />}
    >
      <View className="h-12 justify-center">
        <T w={800} className="text-[30px] tracking-[-0.9px]">
          Markets
        </T>
      </View>

      <View className="flex-row items-center gap-2.5 bg-card rounded-full h-[50px] px-[18px]">
        <Icon name="search" size={18} color={COLOR.faint} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Search any token"
          placeholderTextColor={COLOR.faint}
          autoCapitalize="none"
          autoCorrect={false}
          className="flex-1 text-base text-ink"
          style={{ fontFamily: FONT[400] }}
          accessibilityLabel="Search any token"
        />
      </View>

      {!typed ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 pr-5" className="-mr-5">
          {(cats.data?.categories ?? [{ key: 'popular', label: 'Popular', categoryId: null }]).map((c) => (
            <Chip key={c.key} label={c.label} on={c.categoryId === category} onPress={() => setCategory(c.categoryId)} />
          ))}
        </ScrollView>
      ) : null}

      <ErrorText error={tokens.error ? "Can't load prices right now. Try again shortly." : null} />
      {tokens.data?.stale ? <WarnText>Prices from a few minutes ago.</WarnText> : null}

      {!typed && movers.length > 0 ? (
        <>
          <SectionHead title="Top movers today" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 pr-5" className="-mr-5">
            {movers.map((t) => (
              <Mover key={t.id} t={t} />
            ))}
          </ScrollView>
        </>
      ) : null}

      <SectionHead title={typed ? 'Results' : catLabel} note="24h" />
      {tokens.isLoading ? <TokenListSkeleton /> : null}
      {!tokens.isLoading && !refreshing && !tokens.error && list.length === 0 ? (
        <T className="text-muted py-6 text-center">No tokens match &ldquo;{q.trim()}&rdquo;.</T>
      ) : null}
      <View style={{ opacity: refreshing ? 0.45 : 1 }} accessibilityState={{ busy: refreshing }}>
        {list.map((t, i) => (
          <TokenRow key={t.id} t={t} first={i === 0} />
        ))}
      </View>
      <CoinGeckoAttribution />
    </ScrollView>
  )
}
