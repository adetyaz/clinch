/**
 * Browse CoinGecko categories or search, with price, 24h change and risk label.
 * The Tokenized chip lists stocks, ETFs and commodities; tapping one asks which of its
 * tokens to buy (Apple → AAPLx, Ondo's AAPLon...).
 */
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Alert, Animated, Image, Pressable, ScrollView, TextInput, View } from 'react-native'
import { api } from '../lib/api'
import type { RwaRowDto, RwaType, TokenDto } from '../lib/api-types'
import { price } from '../lib/format'
import { DUR, EASE_ICON, useReducedMotion } from '../lib/motion'
import { AssetChooser } from './asset-chooser'
import { AssetRow, TOKENIZED, TypeTabs, useRwas, withTokenized } from './rwa'
import {
  Change,
  Chip,
  COLOR,
  CoinGeckoAttribution,
  ErrorText,
  FONT,
  Icon,
  Label,
  RiskDot,
  T,
  TokenListSkeleton,
  WarnText,
} from './ui'

export const MAX_PICKS = 5

/** Token lists change with prices; reuse one for a minute before asking again. */
const TOKENS_STALE = 60_000

/** The value, once it has stopped changing for `ms`. Search waits for a pause in typing. */
export function useSettled<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return settled
}

/**
 * `held`: CoinGecko IDs the goal already holds. They count toward the 5-pick limit
 * and can be selected again to buy more without using a new slot.
 */
export function TokenPicker({
  selected,
  onChange,
  held = [],
}: {
  selected: TokenDto[]
  onChange: (next: TokenDto[]) => void
  held?: string[]
}) {
  const [category, setCategory] = useState<string | null>(null)
  const [type, setType] = useState<RwaType>('stock')
  const [chooser, setChooser] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [checking, setChecking] = useState<string | null>(null)
  const [limitMsg, setLimitMsg] = useState<string | null>(null)

  const cats = useQuery({ queryKey: ['categories'], queryFn: api.categories, staleTime: 3_600_000 })
  const typed = q.trim().length >= 2 ? q.trim() : ''
  const search = useSettled(typed, 300)
  const tokenized = category === TOKENIZED && !typed
  const tokens = useQuery({
    queryKey: ['tokens', search ? null : category, search],
    queryFn: () => api.tokens({ category: search ? null : category, q: search }),
    staleTime: TOKENS_STALE,
    // Keep the current list on screen while the next one loads.
    placeholderData: keepPreviousData,
    enabled: !tokenized,
  })
  const rwas = useRwas(type, search, tokenized || !!search)
  const assets: RwaRowDto[] = tokenized || search ? (rwas.data?.assets ?? []) : []
  // Typing ahead of the settled search, or a new list on its way: dim the old one.
  const refreshing = (tokenized ? rwas.isPlaceholderData : tokens.isPlaceholderData) || typed !== search
  const list = tokenized ? [] : (tokens.data?.tokens ?? [])
  const pickedOf = (assetId: string) => selected.find((s) => s.asset?.id === assetId)

  // Load every category in the background, so tapping a chip shows its list at once.
  const qc = useQueryClient()
  useEffect(() => {
    for (const c of cats.data?.categories ?? []) {
      void qc.prefetchQuery({
        queryKey: ['tokens', c.categoryId, ''],
        queryFn: () => api.tokens({ category: c.categoryId, q: '' }),
        staleTime: TOKENS_STALE,
      })
    }
  }, [cats.data, qc])

  const isSelected = (id: string) => selected.some((s) => s.id === id)

  /** `base`: the picks to add to (a switch passes them without the token it replaces). */
  async function toggle(t: TokenDto, base: TokenDto[] = selected) {
    setLimitMsg(null)
    if (base.some((s) => s.id === t.id)) {
      onChange(base.filter((s) => s.id !== t.id))
      return
    }
    const slotsUsed = new Set([...held, ...base.map((s) => s.id)]).size
    if (!held.includes(t.id) && slotsUsed >= MAX_PICKS) {
      setLimitMsg(
        held.length
          ? `Up to ${MAX_PICKS} picks per goal. This goal has ${held.length}.`
          : `Up to ${MAX_PICKS} picks per goal.`,
      )
      return
    }
    // Already in Grow: no need to warn again.
    if (held.includes(t.id)) {
      onChange([...base, t])
      return
    }
    // Always check the full risk (categories, liquidity, holders) before adding: the list
    // label is only a first guess (search results don't know a token is a memecoin).
    setChecking(t.id)
    let detail: Awaited<ReturnType<typeof api.token>> | null = null
    try {
      detail = await api.token(t.id)
    } catch {
      // Can't reach the detail check: use the list label.
    } finally {
      setChecking(null)
    }
    if (detail?.warning) {
      const warning = detail.warning
      const ok = await new Promise<boolean>((resolve) =>
        Alert.alert(`${t.symbol.toUpperCase()} is high risk`, warning, [
          { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
          { text: 'Add anyway', style: 'destructive', onPress: () => resolve(true) },
        ]),
      )
      if (!ok) return
    }
    onChange([...base, detail ? { ...t, risk: detail.risk } : t])
  }

  const current = chooser ? pickedOf(chooser) : undefined
  const addFromAsset = (pick: TokenDto) => {
    setChooser(null)
    void toggle(pick, current ? selected.filter((s) => s.id !== current.id) : selected)
  }

  const slots = new Set([...held, ...selected.map((s) => s.id)]).size

  return (
    <View className="gap-3">
      <View className="flex-row items-center gap-2.5 bg-card rounded-full h-[50px] px-[18px]">
        <Icon name="search" size={18} color={COLOR.faint} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Search any token or stock"
          placeholderTextColor={COLOR.faint}
          autoCapitalize="none"
          autoCorrect={false}
          className="flex-1 text-base text-ink"
          style={{ fontFamily: FONT[400] }}
          accessibilityLabel="Search any token or stock"
        />
      </View>
      {!typed ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="gap-2 pr-5"
          className="-mr-5"
        >
          {withTokenized(cats.data?.categories ?? [{ key: 'popular', label: 'Popular', categoryId: null }]).map((c) => (
            <Chip
              key={c.key}
              label={c.label}
              on={c.categoryId === category}
              onPress={() => setCategory(c.categoryId)}
            />
          ))}
        </ScrollView>
      ) : null}

      {tokenized ? <TypeTabs value={type} onChange={setType} /> : null}

      <Label className="mt-1">
        {slots} of {MAX_PICKS} picked
      </Label>
      <ErrorText error={limitMsg} />
      <ErrorText
        error={(tokenized ? rwas.error : tokens.error) ? "Can't load prices right now. Your money is safe. Try again shortly." : null}
      />
      {(tokenized ? rwas.isLoading : tokens.isLoading) ? <TokenListSkeleton /> : null}
      {(tokenized ? rwas.data?.stale : tokens.data?.stale) ? <WarnText>Prices from a few minutes ago.</WarnText> : null}
      {!tokenized && !tokens.isLoading && !refreshing && !tokens.error && list.length === 0 && assets.length === 0 ? (
        <T className="text-muted py-6 text-center">No tokens match &ldquo;{q.trim()}&rdquo;.</T>
      ) : null}

      {assets.length ? (
        <View style={{ opacity: refreshing ? 0.45 : 1 }} accessibilityState={{ busy: refreshing }}>
          {typed ? (
            <T w={700} className="text-[15px] mb-1">
              Stocks, ETFs and commodities
            </T>
          ) : null}
          {assets.map((a, i) => (
            <AssetRow key={a.id} a={a} first={i === 0} chevron picked={pickedOf(a.id)} onPress={() => setChooser(a.id)} />
          ))}
        </View>
      ) : null}

      <View
        className="gap-1 -mx-2"
        style={{ opacity: refreshing ? 0.45 : 1 }}
        accessibilityState={{ busy: refreshing }}
      >
        {list.map((t) => (
          <TokenRow
            key={t.id}
            t={t}
            on={isSelected(t.id)}
            held={held.includes(t.id)}
            checking={checking === t.id}
            onPress={() => void toggle(t)}
          />
        ))}
      </View>
      <CoinGeckoAttribution />
      <AssetChooser
        key={chooser ?? 'none'}
        assetId={chooser}
        current={current}
        onAdd={addFromAsset}
        onRemove={(p) => {
          setChooser(null)
          onChange(selected.filter((s) => s.id !== p.id))
        }}
        onClose={() => setChooser(null)}
      />
    </View>
  )
}

/** One token. Selected: the avatar cross-fades into a check (200ms, blur-free in RN). */
function TokenRow({
  t,
  on,
  held,
  checking,
  onPress,
}: {
  t: TokenDto
  on: boolean
  held: boolean
  checking: boolean
  onPress: () => void
}) {
  const reduce = useReducedMotion()
  const [a] = useState(() => new Animated.Value(on ? 1 : 0))
  useEffect(() => {
    Animated.timing(a, {
      toValue: on ? 1 : 0,
      duration: reduce ? 0 : DUR.icon,
      easing: EASE_ICON,
      useNativeDriver: true,
    }).start()
  }, [on, reduce, a])
  const inScale = a.interpolate({ inputRange: [0, 1], outputRange: [0.25, 1] })
  const outScale = a.interpolate({ inputRange: [0, 1], outputRange: [1, 0.25] })
  const outOpacity = a.interpolate({ inputRange: [0, 1], outputRange: [1, 0] })

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on, busy: checking }}
      accessibilityLabel={`${t.symbol.toUpperCase()}, ${t.name}, ${price(t.price)}`}
      className={`flex-row items-center gap-3 rounded-[22px] pl-2 pr-3 py-2.5 ${on ? 'bg-card' : ''}`}
    >
      <View className="h-[42px] w-[42px]">
        <Animated.View
          className="absolute inset-0 items-center justify-center"
          style={{ opacity: outOpacity, transform: [{ scale: outScale }] }}
        >
          {t.image ? (
            <Image source={{ uri: t.image }} className="h-[42px] w-[42px] rounded-full" />
          ) : (
            <View className="h-[42px] w-[42px] rounded-full bg-card items-center justify-center">
              <T w={700}>{t.symbol.slice(0, 1).toUpperCase()}</T>
            </View>
          )}
        </Animated.View>
        <Animated.View
          className="absolute inset-0 rounded-full bg-ink items-center justify-center"
          style={{ opacity: a, transform: [{ scale: inScale }] }}
        >
          <Icon name="check" size={16} color={COLOR.paper} />
        </Animated.View>
        {checking ? (
          <View className="absolute inset-0 rounded-full bg-white/70 items-center justify-center">
            <ActivityIndicator size="small" color={COLOR.ink} />
          </View>
        ) : null}
      </View>
      <View className="flex-1 min-w-0">
        <View className="flex-row items-center gap-2">
          <T w={700} className="text-base">
            {t.symbol.toUpperCase()}
          </T>
          {held ? (
            <View className="bg-grow-soft rounded-full px-2 py-0.5">
              <T w={600} className="text-grow-deep text-[11px]">
                In Grow
              </T>
            </View>
          ) : null}
        </View>
        <View className="flex-row items-center gap-2.5 mt-0.5">
          <T className="text-muted text-[13px] shrink" numberOfLines={1}>
            {t.name}
          </T>
          <RiskDot risk={t.risk.label} />
        </View>
      </View>
      <View className="items-end">
        <T w={600} className="text-[15px]">
          {price(t.price)}
        </T>
        <Change value={t.change24hPct} />
      </View>
    </Pressable>
  )
}
