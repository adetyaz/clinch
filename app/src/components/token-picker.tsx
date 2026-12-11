/** Browse CoinGecko categories or search, with price, 24h change and risk label. */
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import { api } from '../lib/api'
import type { TokenDto } from '../lib/api-types'
import { pct, price } from '../lib/format'
import { CoinGeckoAttribution, ErrorText, RiskPill } from './ui'

export const MAX_PICKS = 5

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
  const [q, setQ] = useState('')
  const [checking, setChecking] = useState<string | null>(null)
  const [limitMsg, setLimitMsg] = useState<string | null>(null)

  const cats = useQuery({ queryKey: ['categories'], queryFn: api.categories, staleTime: 3_600_000 })
  const search = q.trim().length >= 2 ? q.trim() : ''
  const tokens = useQuery({
    queryKey: ['tokens', category, search],
    queryFn: () => api.tokens({ category: search ? null : category, q: search }),
  })

  const isSelected = (id: string) => selected.some((s) => s.id === id)

  async function toggle(t: TokenDto) {
    setLimitMsg(null)
    if (isSelected(t.id)) {
      onChange(selected.filter((s) => s.id !== t.id))
      return
    }
    const slotsUsed = new Set([...held, ...selected.map((s) => s.id)]).size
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
      onChange([...selected, t])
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
    onChange([...selected, detail ? { ...t, risk: detail.risk } : t])
  }

  return (
    <View className="gap-3">
      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder="Search any token"
        placeholderTextColor="#8f8a7e"
        autoCapitalize="none"
        autoCorrect={false}
        className="min-h-12 rounded-2xl border border-line bg-card px-4 text-base text-ink"
      />
      {!search ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
          {(cats.data?.categories ?? [{ key: 'popular', label: 'Popular', categoryId: null }]).map((c) => {
            const on = c.categoryId === category
            return (
              <Pressable
                key={c.key}
                onPress={() => setCategory(c.categoryId)}
                className={`px-4 py-2 rounded-full border ${on ? 'bg-ink border-ink' : 'bg-card border-line'}`}
              >
                <Text className={`text-sm font-semibold ${on ? 'text-paper' : 'text-ink'}`}>{c.label}</Text>
              </Pressable>
            )
          })}
        </ScrollView>
      ) : null}

      <ErrorText error={limitMsg} />
      <ErrorText error={tokens.error ? "Can't load prices right now. Try again shortly." : null} />
      {tokens.isLoading ? <ActivityIndicator className="py-8" color="#16150f" /> : null}
      {tokens.data?.stale ? <Text className="text-warn text-xs">Prices from a few minutes ago.</Text> : null}

      <View className="gap-2">
        {(tokens.data?.tokens ?? []).map((t) => {
          const on = isSelected(t.id)
          const ch = t.change24hPct
          return (
            <Pressable
              key={t.id}
              onPress={() => void toggle(t)}
              className={`flex-row items-center gap-3 rounded-2xl border px-3 py-3 ${on ? 'border-ink bg-card' : 'border-line bg-card'} active:opacity-80`}
              accessibilityState={{ selected: on }}
            >
              {t.image ? (
                <Image source={{ uri: t.image }} className="h-9 w-9 rounded-full" />
              ) : (
                <View className="h-9 w-9 rounded-full bg-line" />
              )}
              <View className="flex-1">
                <View className="flex-row items-center gap-2">
                  <Text className="font-bold text-ink">{t.symbol.toUpperCase()}</Text>
                  <RiskPill risk={t.risk.label} />
                  {held.includes(t.id) ? <Text className="text-xs text-grow font-semibold">In Grow</Text> : null}
                </View>
                <Text className="text-muted text-xs" numberOfLines={1}>
                  {t.name}
                </Text>
              </View>
              <View className="items-end">
                <Text className="font-semibold text-ink">{price(t.price)}</Text>
                <Text className={`text-xs ${ch == null ? 'text-faint' : ch >= 0 ? 'text-good' : 'text-bad'}`}>
                  {pct(ch)} 24h
                </Text>
              </View>
              <View
                className={`h-7 w-7 rounded-full border-2 items-center justify-center ${on ? 'bg-ink border-ink' : 'border-line'}`}
              >
                {checking === t.id ? (
                  <ActivityIndicator size="small" />
                ) : on ? (
                  <Text className="text-paper text-xs font-black">✓</Text>
                ) : null}
              </View>
            </Pressable>
          )
        })}
      </View>
      <CoinGeckoAttribution />
    </View>
  )
}
