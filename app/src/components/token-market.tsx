/**
 * Token page cards from /tokens/:id/market: the token against its asset's average, its Solana
 * DEX price and pools, or, for a tokenized token on another chain, the asset's tokens on Solana.
 */
import { router } from 'expo-router'
import { View } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import type { TokenMarketDto } from '../lib/api-types'
import { compactUsd, price } from '../lib/format'
import { chainName, Premium, premiumWords, shortIssuer, SOL_METER, SOL_SOFT } from './rwa'
import { COLOR, Icon, Label, Press, SectionHead, T, TokenLogo } from './ui'

type Rwa = NonNullable<TokenMarketDto['rwa']>
type Sol = NonNullable<TokenMarketDto['solana']>

const SOL_LABEL = '#5b3fc4'

function Line({ k, v }: { k: string; v: string }) {
  return (
    <View className="flex-row justify-between items-center">
      <T className="text-muted text-[13px]">{k}</T>
      <T w={700} className="text-[14.5px]">
        {v}
      </T>
    </View>
  )
}

/** Where the token sits between 1% below and 1% above the average. */
function Gauge({ value }: { value: number }) {
  const at = 50 + Math.max(-1, Math.min(1, value)) * 50
  return (
    <View className="mt-3 mb-1">
      <View className="h-1.5 rounded-full overflow-hidden">
        <Svg width="100%" height="6">
          <Defs>
            <LinearGradient id="g" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#f1d3cd" />
              <Stop offset="0.45" stopColor="#e9e9e5" />
              <Stop offset="0.55" stopColor="#e9e9e5" />
              <Stop offset="1" stopColor="#cfe9da" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="6" fill="url(#g)" />
        </Svg>
      </View>
      <View className="absolute top-[-3px] bottom-[-3px] w-0.5 bg-muted" style={{ left: '50%' }} />
      <View
        className="absolute h-3.5 w-3.5 rounded-full bg-ink border-[3px] border-card"
        style={{ top: -4, left: `${at}%`, marginLeft: -7 }}
      />
      <View className="flex-row justify-between mt-1.5">
        <T mono className="text-faint text-[9.5px]">1% below</T>
        <T mono className="text-faint text-[9.5px]">average</T>
        <T mono className="text-faint text-[9.5px]">1% above</T>
      </View>
    </View>
  )
}

export function AgainstCard({ rwa, tokenPrice }: { rwa: Rwa; tokenPrice: number }) {
  return (
    <View className="bg-card rounded-[20px] px-3.5 py-3 gap-2">
      <Label>Against {rwa.name}</Label>
      <Line k="This token" v={price(tokenPrice)} />
      <Line k={`Average of ${rwa.tokens} ${rwa.name} tokens`} v={price(rwa.avgPrice)} />
      {rwa.premiumPct != null ? (
        <>
          <Gauge value={rwa.premiumPct} />
          <Line k="You pay" v={premiumWords(rwa.premiumPct)} />
        </>
      ) : null}
    </View>
  )
}

/** DEX price, its gap to the reference (the asset's average, or CoinGecko's price), volume and biggest pool. */
export function OnSolanaCard({ sol, rwa, tokenPrice }: { sol: Sol; rwa: Rwa | null; tokenPrice: number }) {
  const ref = rwa?.avgPrice ?? tokenPrice
  const gap = sol.dexPrice && ref > 0 ? (sol.dexPrice / ref - 1) * 100 : null
  const cells: { k: string; v: React.ReactNode }[] = [
    { k: 'DEX price', v: <T w={800} className="text-[16px] tracking-[-0.3px]">{sol.dexPrice ? price(sol.dexPrice) : '—'}</T> },
    { k: rwa ? 'vs average' : 'vs market', v: gap == null ? <T w={800} className="text-[16px]">—</T> : <Premium value={gap} size={16} /> },
    { k: 'Traded today', v: <T w={800} className="text-[16px] tracking-[-0.3px]">{compactUsd(sol.volume24hUsd)}</T> },
  ]
  const top = sol.pools[0]
  return (
    <View className="rounded-[20px] px-3.5 py-3" style={{ backgroundColor: SOL_SOFT }}>
      <T mono className="text-[11px] uppercase tracking-[0.6px]" style={{ color: SOL_LABEL }}>
        On Solana
      </T>
      <View className="flex-row mt-2">
        {cells.map((c, i) => (
          <View
            key={c.k}
            className="flex-1 gap-px"
            style={i ? { borderLeftWidth: 1, borderLeftColor: 'rgba(91,63,196,0.15)', paddingLeft: 10 } : undefined}
          >
            <T className="text-muted text-[11.5px]">{c.k}</T>
            {c.v}
          </View>
        ))}
      </View>
      {top ? (
        <View className="flex-row justify-between items-center mt-2.5">
          <T className="text-muted text-[13px]">Biggest Solana pool</T>
          <T w={700} className="text-[13px]">
            {compactUsd(top.liquidityUsd)}
          </T>
        </View>
      ) : null}
    </View>
  )
}

/** A tokenized token on another chain: say so, and point to the asset's tokens that are on Solana. */
export function NotOnSolanaCard({ rwa, chains }: { rwa: Rwa; chains: string[] }) {
  const where = chains.length === 1 ? chainName(chains[0]!) : chains.length ? `${chains.length} other chains` : 'another chain'
  return (
    <View className="bg-card rounded-[20px] px-3.5 py-3 gap-1">
      <Label>Not on Solana</Label>
      <T className="text-muted text-[13px] leading-[19px]">
        This token is on {where}, so there&apos;s no Solana price or pool liquidity to show.
        {rwa.onSolana.length ? ` These ${rwa.name} tokens are on Solana:` : ''}
      </T>
      {rwa.onSolana.map((o) => (
        <Press
          key={o.id}
          onPress={() => router.push({ pathname: '/token/[id]', params: { id: o.id, asset: rwa.id } })}
          accessibilityRole="button"
          accessibilityLabel={`${o.symbol.toUpperCase()}${o.issuer ? ` by ${o.issuer}` : ''}`}
          className="flex-row items-center gap-2.5 bg-paper rounded-[14px] px-2.5 py-2 mt-1"
        >
          <TokenLogo uri={o.image} symbol={o.symbol} size={28} />
          <T w={700} className="flex-1 text-[13.5px]" numberOfLines={1}>
            {o.symbol.toUpperCase()}
            {o.issuer ? ` · ${shortIssuer(o.issuer)}` : ''}
          </T>
          <Premium value={o.premiumPct} />
          <Icon name="chevron" size={15} color={COLOR.faint} />
        </Press>
      ))}
    </View>
  )
}

const DEX: Record<string, [string, string]> = {
  'raydium-clmm': ['Ray', 'Raydium CLMM'],
  raydium: ['Ray', 'Raydium'],
  'raydium-cp': ['Ray', 'Raydium CPMM'],
  orca: ['Orca', 'Orca'],
  meteora: ['Met', 'Meteora'],
  'meteora-damm-v2': ['Met', 'Meteora DAMM'],
  'meteora-dbc': ['Met', 'Meteora DBC'],
  'pump-fun': ['Pump', 'Pump.fun'],
  pumpswap: ['Pump', 'PumpSwap'],
  phoenix: ['Phx', 'Phoenix'],
  lifinity: ['Lif', 'Lifinity'],
}

function dexName(id: string | null): [string, string] {
  if (!id) return ['DEX', 'DEX']
  const known = DEX[id]
  if (known) return known
  const name = id.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
  return [name.slice(0, 4), name]
}

/** The pools: liquidity bars relative to the biggest, 24h volume, and a note on size before buying. */
export function PoolsSection({ sol }: { sol: Sol }) {
  const top = sol.pools[0]
  if (!top) return null
  return (
    <View>
      <SectionHead title="Liquidity on Solana" note={`Top ${sol.pools.length} of ${sol.poolCount} pools`} />
      <T w={800} className="text-[34px] tracking-[-1.2px] mt-1">
        {compactUsd(top.liquidityUsd)}
      </T>
      <T w={500} className="text-muted text-[13px]">
        in the biggest pool{sol.volume24hUsd ? ` · ${compactUsd(sol.volume24hUsd)} traded today` : ''}
      </T>
      <View className="mt-2">
        {sol.pools.map((p, i) => {
          const [abbr, name] = dexName(p.dex)
          return (
            <View key={`${p.name}${i}`} className={`flex-row items-center gap-2.5 py-2.5 ${i ? 'border-t border-card' : ''}`}>
              <View className="h-[34px] w-[34px] rounded-[11px] bg-card items-center justify-center">
                <T w={700} className="text-[11px]">
                  {abbr}
                </T>
              </View>
              <View className="flex-1 min-w-0">
                <T w={700} className="text-[14px]" numberOfLines={1}>
                  {p.name}
                </T>
                <T className="text-muted text-[12.5px]">{name}</T>
                <View className="h-[5px] w-[92px] rounded-full bg-card mt-1 overflow-hidden">
                  <View
                    className="h-full rounded-full"
                    style={{ width: `${Math.max(2, (p.liquidityUsd / top.liquidityUsd) * 100)}%`, backgroundColor: SOL_METER }}
                  />
                </View>
              </View>
              <View className="items-end">
                <T w={600} className="text-[14.5px]">
                  {compactUsd(p.liquidityUsd)}
                </T>
                <T w={500} className="text-faint text-[12.5px]">
                  {compactUsd(p.volume24hUsd)} today
                </T>
              </View>
            </View>
          )
        })}
      </View>
      <View className="bg-grow-soft rounded-[18px] px-3.5 py-3 mt-3">
        <T w={700} className="text-grow-deep text-[13.5px]">
          Before you buy
        </T>
        <T className="text-grow-deep text-[12.5px] leading-[18px]">
          The biggest pool holds {compactUsd(top.liquidityUsd)}. The larger a buy is next to the pool, the more it moves the
          price you get.
        </T>
      </View>
    </View>
  )
}
