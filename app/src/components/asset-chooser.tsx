/**
 * "Which Apple token?": a bottom sheet from the goal picker. Lists every token of a tokenized
 * asset, on any chain, with its price against the average; Solana ones show their biggest pool.
 */
import { router } from 'expo-router'
import { useState } from 'react'
import { Modal, Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { RwaDetailDto, RwaTokenDto, TokenDto } from '../lib/api-types'
import { compactUsd, price } from '../lib/format'
import { Chains, Premium, shortIssuer, SolanaTag, useRwa } from './rwa'
import { Bone, Button, ErrorText, Press, T, TokenLogo } from './ui'

const FIRST = 6

/** A tokenized token as a Grow pick. Risk is a placeholder until the picker checks it. */
export function pickFromAsset(a: RwaDetailDto, t: RwaTokenDto): TokenDto {
  return {
    id: t.id,
    symbol: t.symbol,
    name: t.name,
    image: t.image ?? a.image,
    price: t.price ?? a.price,
    change24hPct: t.change24hPct,
    change7dPct: null,
    change30dPct: null,
    marketCapUsd: null,
    risk: { label: 'medium', reasons: [] },
    asset: {
      id: a.id,
      name: a.name,
      issuer: t.issuer,
      premiumPct: t.premiumPct,
      onSolana: !!t.solanaAddress,
      biggestPoolUsd: t.biggestPoolUsd,
      tokens: a.tokens ?? a.tokenList.length,
    },
  }
}

function Option({ t, on, onPress }: { t: RwaTokenDto; on: boolean; onPress: () => void }) {
  return (
    <Press
      static
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      accessibilityLabel={`${t.symbol.toUpperCase()}${t.issuer ? ` by ${t.issuer}` : ''}, ${t.price ? price(t.price) : 'no price'}`}
      className={`flex-row items-center gap-3 px-2 py-2 rounded-[16px] ${on ? 'bg-card' : ''}`}
    >
      <View
        className={`h-5 w-5 rounded-full items-center justify-center border-2 ${on ? 'border-ink' : 'border-card2'}`}
      >
        {on ? <View className="h-2.5 w-2.5 rounded-full bg-ink" /> : null}
      </View>
      <View className="flex-1 min-w-0">
        <T w={700} className="text-[14px]" numberOfLines={1}>
          {t.symbol.toUpperCase()}
          {t.issuer ? ` · ${shortIssuer(t.issuer)}` : ''}
        </T>
        <View className="flex-row items-center gap-1.5 mt-px">
          {t.solanaAddress ? (
            <>
              <SolanaTag />
              {t.biggestPoolUsd ? (
                <T className="text-muted text-[12px]">Biggest pool {compactUsd(t.biggestPoolUsd)}</T>
              ) : (
                <T className="text-muted text-[12px]">No Solana pool</T>
              )}
            </>
          ) : (
            <Chains chains={t.chains} />
          )}
        </View>
      </View>
      <View className="items-end">
        <T w={600} className="text-[14.5px]">
          {price(t.price!)}
        </T>
        <Premium value={t.premiumPct} />
      </View>
    </Press>
  )
}

export function AssetChooser({
  assetId,
  current,
  onAdd,
  onRemove,
  onClose,
}: {
  assetId: string | null
  /** This asset's token already in your picks, if any. */
  current: TokenDto | undefined
  onAdd: (pick: TokenDto) => void
  onRemove: (pick: TokenDto) => void
  onClose: () => void
}) {
  const insets = useSafeAreaInsets()
  const q = useRwa(assetId)
  const a = q.data
  const [chosen, setChosen] = useState<string | null>(current?.id ?? null)
  const [all, setAll] = useState(false)
  // Only tokens with a price can be bought.
  const options = (a?.tokenList ?? []).filter((t) => t.price && t.price > 0)
  const shown = all ? options : options.slice(0, FIRST)
  const pick = options.find((t) => t.id === chosen)
  const sym = pick?.symbol.toUpperCase()

  const close = () => {
    setAll(false)
    onClose()
  }

  return (
    <Modal visible={!!assetId} transparent animationType="slide" onRequestClose={close} statusBarTranslucent>
      <Pressable className="flex-1 bg-black/45" onPress={close} accessibilityLabel="Close" />
      <View className="bg-paper rounded-t-[30px] px-[18px] pt-2.5" style={{ paddingBottom: insets.bottom + 16, maxHeight: '86%' }}>
        <View className="h-[5px] w-10 rounded-full bg-card2 self-center mb-2" />
        {!a ? (
          q.error ? (
            <ErrorText error="Can't load this asset's tokens right now. Try again shortly." />
          ) : (
            <View className="gap-3 py-2">
              <Bone w="60%" h={40} r={20} />
              <Bone w="100%" h={180} r={16} />
            </View>
          )
        ) : (
          <>
            <View className="flex-row items-center gap-3 mt-1">
              <TokenLogo uri={a.image} symbol={a.symbol} size={40} />
              <View className="flex-1">
                <T w={800} className="text-[18px] tracking-[-0.4px]" numberOfLines={1}>
                  Which {a.name} token?
                </T>
                <T className="text-muted text-[13px]">
                  {a.tokens ?? a.tokenList.length} track {a.name} · average {price(a.price)}
                </T>
              </View>
            </View>
            <View className="flex-row justify-between mt-3.5 mb-1 px-0.5">
              <T w={700} className="text-[13.5px]">
                Token
              </T>
              <T w={500} className="text-muted text-[12.5px]">
                vs average
              </T>
            </View>
            <ScrollView className="grow-0" accessibilityRole="radiogroup">
              {shown.map((t) => (
                <Option key={t.id} t={t} on={t.id === chosen} onPress={() => setChosen(t.id)} />
              ))}
              {!all && options.length > FIRST ? (
                <Press static onPress={() => setAll(true)} accessibilityRole="button" className="items-center py-2">
                  <T w={600} className="text-muted text-[13px]">
                    See all {options.length}
                  </T>
                </Press>
              ) : null}
            </ScrollView>
            <View className="gap-1 mt-2">
              {current && chosen === current.id ? (
                <>
                  <Button label="Done" onPress={close} />
                  <Button kind="ghost" label={`Remove ${current.symbol.toUpperCase()}`} onPress={() => onRemove(current)} />
                </>
              ) : (
                <Button
                  label={pick ? (current ? `Switch to ${sym}` : `Add ${sym}`) : 'Pick a token'}
                  disabled={!pick}
                  onPress={() => pick && onAdd(pickFromAsset(a, pick))}
                />
              )}
              {pick ? (
                <Button
                  kind="ghost"
                  label={`${sym} details`}
                  onPress={() => {
                    close()
                    router.push({ pathname: '/token/[id]', params: { id: pick.id, asset: a.id } })
                  }}
                />
              ) : null}
            </View>
          </>
        )}
      </View>
    </Modal>
  )
}
