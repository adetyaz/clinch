/**
 * Tokenized assets (stocks, ETFs, commodities): the Tokenized chip, the type tabs, asset rows
 * and the small Solana and chain tags. Shared by Markets, the asset page, the token page and
 * the goal picker.
 */
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { View } from 'react-native'
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg'
import { api } from '../lib/api'
import type { CategoryDto, RwaRowDto, RwaType, TokenDto } from '../lib/api-types'
import { price } from '../lib/format'
import { Change, COLOR, Icon, Press, T, TokenLogo } from './ui'

/** The chip's "category id". Not a CoinGecko category: it switches the list to tokenized assets. */
export const TOKENIZED = '__tokenized'

/** Puts Tokenized after Popular. It covers the old Stocks and Real-world assets chips. */
export function withTokenized(cats: CategoryDto[]): CategoryDto[] {
  const rest = cats.filter((c) => c.key !== 'stocks' && c.key !== 'rwa')
  const i = rest.findIndex((c) => c.key === 'popular')
  const chip = { key: 'tokenized', label: 'Tokenized', categoryId: TOKENIZED }
  return i < 0 ? [chip, ...rest] : [...rest.slice(0, i + 1), chip, ...rest.slice(i + 1)]
}

export const TYPE_LABEL: Record<RwaType, string> = { stock: 'Stocks', etf: 'ETFs', commodity: 'Commodities' }

/** `enabled`: only while the Tokenized chip is on or a search is running. */
export function useRwas(type: RwaType, search: string, enabled = true) {
  return useQuery({
    queryKey: ['rwas', search ? null : type, search],
    queryFn: () => api.rwas({ type, q: search || undefined }),
    staleTime: 60_000,
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useRwa(id: string | null | undefined) {
  return useQuery({ queryKey: ['rwa', id], queryFn: () => api.rwa(id!), enabled: !!id, staleTime: 60_000 })
}

/** Stocks / ETFs / Commodities. */
export function TypeTabs({ value, onChange }: { value: RwaType; onChange: (t: RwaType) => void }) {
  return (
    <View className="flex-row bg-card rounded-full p-1" accessibilityRole="tablist">
      {(Object.keys(TYPE_LABEL) as RwaType[]).map((k) => {
        const on = k === value
        return (
          // Press styles its inner view, so the equal widths have to come from this wrapper.
          <View key={k} className="flex-1">
            <Press
              static
              onPress={() => onChange(k)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              className={`items-center py-[7px] rounded-full ${on ? 'bg-paper' : ''}`}
              style={on ? { shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 } : undefined}
            >
              <T w={600} className={`text-[13px] ${on ? 'text-ink' : 'text-muted'}`}>
                {TYPE_LABEL[k]}
              </T>
            </Press>
          </View>
        )
      })}
    </View>
  )
}

const SOL_BG = '#ece6fb'
const SOL_INK = '#5b3fc4'
export const SOL_SOFT = '#f3f0fc'
export const SOL_METER = '#7c62d9'

/** The three Solana bars, in its green-to-purple. */
function SolanaMark() {
  return (
    <Svg width={9} height={7} viewBox="0 0 9 7">
      <Defs>
        <LinearGradient id="sol" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#14f195" />
          <Stop offset="1" stopColor="#9945ff" />
        </LinearGradient>
      </Defs>
      <Path d="M1.4 0H9L7.6 2H0ZM1.4 2.5H9L7.6 4.5H0ZM1.4 5H9L7.6 7H0Z" fill="url(#sol)" />
    </Svg>
  )
}

export function SolanaTag({ label = 'Solana' }: { label?: string }) {
  return (
    <View className="flex-row items-center gap-1 rounded-full px-[7px] py-[2px]" style={{ backgroundColor: SOL_BG }}>
      <SolanaMark />
      <T w={700} className="text-[10.5px]" style={{ color: SOL_INK }}>
        {label}
      </T>
    </View>
  )
}

export function ChainTag({ label }: { label: string }) {
  return (
    <View className="bg-card rounded-full px-[7px] py-[2px]">
      <T w={600} className="text-muted text-[10.5px]">
        {label}
      </T>
    </View>
  )
}

const CHAIN_NAME: Record<string, string> = {
  solana: 'Solana',
  ethereum: 'Ethereum',
  base: 'Base',
  robinhood: 'Robinhood Chain',
  'binance-smart-chain': 'BNB Chain',
  'arbitrum-one': 'Arbitrum',
  'optimistic-ethereum': 'Optimism',
  'the-open-network': 'TON',
  'polygon-pos': 'Polygon',
  avalanche: 'Avalanche',
  mantle: 'Mantle',
  hyperevm: 'HyperEVM',
  'x-layer': 'X Layer',
  ink: 'Ink',
  tron: 'Tron',
  'world-chain': 'World Chain',
  plasma: 'Plasma',
}

export function chainName(id: string): string {
  return CHAIN_NAME[id] ?? id.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

/** Solana first when the token is there, then the rest as "+5" or the one other chain's name. */
export function Chains({ chains, short }: { chains: string[]; short?: boolean }) {
  const onSol = chains.includes('solana')
  const others = chains.filter((c) => c !== 'solana')
  return (
    <>
      {onSol ? <SolanaTag /> : null}
      {others.length === 0 ? null : onSol || (short && others.length > 1) ? (
        <ChainTag label={`+${others.length}`} />
      ) : others.length === 1 ? (
        <ChainTag label={chainName(others[0]!).replace(' Chain', '')} />
      ) : (
        <ChainTag label={`${others.length} chains`} />
      )}
    </>
  )
}

/** "+0.18%" against an asset's average, two decimals. Muted when level. */
export function Premium({ value, suffix = '', size = 12.5 }: { value: number | null | undefined; suffix?: string; size?: number }) {
  if (value == null || !Number.isFinite(value)) return null
  const r = Math.round(value * 100) / 100
  const color = r > 0 ? COLOR.good : r < 0 ? COLOR.bad : COLOR.muted
  return (
    <T w={600} style={{ color, fontSize: size }}>
      {r > 0 ? '+' : r < 0 ? '−' : ''}
      {Math.abs(r).toFixed(2)}%{suffix}
    </T>
  )
}

/** "0.18% above the average of Apple's 13 tokens", or "level with" it. */
export function premiumAgainst(v: number, of: string): string {
  const x = Math.round(v * 100) / 100
  return x === 0 ? `level with ${of}` : `${Math.abs(x).toFixed(2)}% ${x > 0 ? 'above' : 'below'} ${of}`
}

/** In words for the comparison cards: "0.18% above average". */
export function premiumWords(v: number): string {
  const r = Math.round(v * 100) / 100
  if (r === 0) return 'Same as the average'
  return `${Math.abs(r).toFixed(2)}% ${r > 0 ? 'above' : 'below'} average`
}

function TokenCount({ a }: { a: RwaRowDto }) {
  if (a.tokens == null) return null
  return (
    <>
      <T className="text-muted text-[12.5px]">
        {a.tokens} token{a.tokens === 1 ? '' : 's'}
      </T>
      {a.solanaTokens ? <SolanaTag label={`${a.solanaTokens} on Solana`} /> : null}
    </>
  )
}

/**
 * One asset: logo, name, how many tokens track it, average price and 24h change.
 * `picked`: a token of this asset is in your picks; the row shows it with a check.
 */
export function AssetRow({
  a,
  first,
  onPress,
  chevron,
  picked,
}: {
  a: RwaRowDto
  first?: boolean
  onPress: () => void
  chevron?: boolean
  picked?: TokenDto
}) {
  const label = picked
    ? `${a.name}, picked as ${picked.symbol.toUpperCase()}, ${price(picked.price)}`
    : `${a.name}, ${a.tokens ?? ''} tokens, average ${price(a.price)}`
  return (
    <Press
      onPress={onPress}
      static={!!picked}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={`flex-row items-center gap-3 py-2.5 ${picked ? 'bg-card rounded-[18px] -mx-2 px-2' : first ? '' : 'border-t border-card'}`}
    >
      {picked ? (
        <View className="h-[38px] w-[38px] rounded-full bg-ink items-center justify-center">
          <Icon name="check" size={16} color={COLOR.paper} />
        </View>
      ) : (
        <TokenLogo uri={a.image} symbol={a.symbol} />
      )}
      <View className="flex-1 min-w-0">
        <T w={700} className="text-[15px]" numberOfLines={1}>
          {picked ? `${a.name} · ${picked.symbol.toUpperCase()}` : a.name}
        </T>
        <View className="flex-row items-center gap-2 mt-px">
          {picked ? (
            <>
              {picked.asset?.issuer ? (
                <T className="text-muted text-[12.5px] shrink" numberOfLines={1}>
                  {shortIssuer(picked.asset.issuer)}
                </T>
              ) : null}
              {picked.asset?.onSolana ? <SolanaTag /> : null}
            </>
          ) : (
            <TokenCount a={a} />
          )}
        </View>
      </View>
      <View className="items-end">
        <T w={600} className="text-[15px]">
          {price(picked ? picked.price : a.price)}
        </T>
        {picked ? <Premium value={picked.asset?.premiumPct} suffix=" vs avg" /> : <Change value={a.change24hPct} />}
      </View>
      {chevron ? <Icon name="chevron" size={15} color={COLOR.faint} /> : null}
    </Press>
  )
}

/** "Robinhood Assets (Jersey) Limited" → "Robinhood"; "BTech Holdings Limited" stays readable. */
export function shortIssuer(s: string): string {
  const known: [RegExp, string][] = [
    [/^robinhood/i, 'Robinhood'],
    [/^btech/i, 'bStocks'],
    [/^ondo/i, 'Ondo'],
    [/^backpack/i, 'Backpack'],
    [/^anchored/i, 'Anchored'],
    [/^eqx/i, 'EQX'],
  ]
  for (const [re, name] of known) if (re.test(s)) return name
  return s.replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+(Limited|Ltd\.?|Inc\.?|LLC|SPC)$/i, '').trim()
}
