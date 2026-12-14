/** Account: your wallet, its test USDC and free claim, how prices work, and disconnect. */
import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { openBrowserAsync } from 'expo-web-browser'
import { useState, type ReactNode } from 'react'
import { View } from 'react-native'
import {
  COLOR,
  ErrorText,
  Icon,
  type IconName,
  Mark,
  Money,
  Press,
  Screen,
  T,
  TestMoneyNote,
} from '../../components/ui'
import { api } from '../../lib/api'
import { short, usd } from '../../lib/format'
import { useSession } from '../../lib/session'
import { friendlyTxError, useTx } from '../../lib/tx'

/** Loaded lazily, so a build without the clipboard module still opens this page. */
async function copy(text: string): Promise<boolean> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Clipboard = require('expo-clipboard') as typeof import('expo-clipboard')
    await Clipboard.setStringAsync(text)
    return true
  } catch {
    return false
  }
}

function waitText(iso: string | null | undefined): string {
  if (!iso) return ''
  const ms = new Date(iso).getTime() - Date.now()
  if (ms <= 0) return ''
  const h = Math.floor(ms / 3_600_000)
  const m = Math.ceil((ms % 3_600_000) / 60_000)
  return `${h ? `${h}h ` : ''}${m}m`
}

function SetRow({
  icon,
  label,
  right,
  onPress,
  danger,
  first,
}: {
  icon: IconName
  label: string
  right?: ReactNode
  onPress?: () => void
  danger?: boolean
  first?: boolean
}) {
  const body = (
    <View className={`flex-row items-center gap-3 px-3.5 min-h-[52px] ${first ? '' : 'border-t border-card2'}`}>
      <View className="h-[30px] w-[30px] rounded-[9px] bg-paper items-center justify-center">
        <Icon name={icon} size={16} color={danger ? COLOR.bad : COLOR.ink} />
      </View>
      <T w={500} className={`flex-1 text-[15px] ${danger ? 'text-bad' : ''}`}>
        {label}
      </T>
      {right ?? (onPress ? <Icon name="chevron" size={15} color={COLOR.faint} /> : null)}
    </View>
  )
  if (!onPress) return body
  return (
    <Press onPress={onPress} static accessibilityRole="button" accessibilityLabel={label}>
      {body}
    </Press>
  )
}

export default function Account() {
  const { wallet, signOut } = useSession()
  const me = useQuery({ queryKey: ['me'], queryFn: api.me })
  const tx = useTx()
  const [copied, setCopied] = useState(false)
  const [howOpen, setHowOpen] = useState(false)
  const wait = waitText(me.data?.nextFaucetAt)
  const amount = me.data?.faucetAmount ?? 1000

  return (
    <Screen tabs>
      <View className="items-center gap-2 pt-3 pb-2">
        <View className="h-16 w-16 rounded-full bg-ink items-center justify-center">
          <Mark size={32} color={COLOR.paper} />
        </View>
        {me.data?.name ? (
          <T w={800} className="text-[22px] tracking-[-0.5px] mt-1">
            {me.data.name}
          </T>
        ) : null}
        <T mono w={500} className={me.data?.name ? 'text-muted text-[13px]' : 'text-[14px] mt-1'}>
          {wallet ? short(wallet, 6) : ''}
        </T>
        {wallet ? (
          <Press
            onPress={() =>
              void copy(wallet).then((ok) => {
                setCopied(ok)
                if (ok) setTimeout(() => setCopied(false), 1500)
              })
            }
            accessibilityRole="button"
            className="flex-row items-center gap-1.5 bg-card rounded-full px-3 py-1.5"
          >
            <Icon name={copied ? 'check' : 'copy'} size={13} color={COLOR.muted} stroke={copied ? 1.6 : 2} />
            <T w={600} className="text-muted text-[12.5px]">
              {copied ? 'Copied' : 'Copy address'}
            </T>
          </Press>
        ) : null}
      </View>

      <View className="bg-ink rounded-[24px] p-4">
        <View className="flex-row justify-between items-center">
          <T w={500} className="text-white/60 text-[13px]">
            Test USDC
          </T>
          <T mono className="text-white/55 text-[10.5px] uppercase tracking-[0.5px]">
            Solana devnet
          </T>
        </View>
        {me.data ? (
          <Money value={me.data.usdc} size={38} className="text-paper mt-1.5 mb-3.5" />
        ) : (
          <T w={800} className="text-paper text-[38px] mt-1.5 mb-3.5">
            —
          </T>
        )}
        <View className="flex-row gap-2">
          <View style={{ flex: 1 }}>
            <Press
              onPress={() => tx.mutate({ kind: 'faucet' })}
              disabled={!!wait || tx.isPending || !me.data}
              static={!!wait || tx.isPending}
              accessibilityRole="button"
              accessibilityState={{ disabled: !!wait || !me.data, busy: tx.isPending }}
              className={`h-10 rounded-full bg-paper items-center justify-center ${wait ? 'opacity-40' : ''}`}
            >
              <T w={600} className="text-[14px]">
                {tx.isPending ? 'Claiming…' : tx.isSuccess ? `+${usd(amount)} claimed` : `Get ${usd(amount)} free`}
              </T>
            </Press>
          </View>
          {wait ? (
            <View className="flex-1 h-10 rounded-full bg-white/10 items-center justify-center">
              <T w={600} className="text-paper text-[14px]">
                Next in {wait}
              </T>
            </View>
          ) : null}
        </View>
      </View>
      <ErrorText error={tx.error ? friendlyTxError(tx.error) : null} />

      <View className="bg-card rounded-[20px] overflow-hidden">
        <SetRow
          first
          icon="account"
          label="Your name"
          onPress={() => router.push({ pathname: '/onboarding', params: { only: 'name' } })}
          right={
            <View className="flex-row items-center gap-1.5">
              <T className="text-muted text-[14px]">{me.data?.name ?? 'Add'}</T>
              <Icon name="chevron" size={15} color={COLOR.faint} />
            </View>
          }
        />
        <SetRow
          icon="info"
          label="How prices work"
          onPress={() => setHowOpen((v) => !v)}
          right={
            <View style={{ transform: [{ rotate: howOpen ? '90deg' : '0deg' }] }}>
              <Icon name="chevron" size={15} color={COLOR.faint} />
            </View>
          }
        />
        {howOpen ? (
          <T className="text-muted text-[14px] leading-[21px] px-3.5 pb-3.5 -mt-1">
            Grow tokens are devnet mirrors minted by the Clinch program at the live CoinGecko price. The Clinch server
            signs each price, and the program rejects prices older than 2 minutes. On mainnet, swaps would go through
            Jupiter and prices would come from an oracle such as Pyth.
          </T>
        ) : null}
        {wallet ? (
          <SetRow
            icon="external"
            label="Wallet on Solana Explorer"
            onPress={() => void openBrowserAsync(`https://explorer.solana.com/address/${wallet}?cluster=devnet`)}
          />
        ) : null}
        <SetRow
          icon="external"
          label="Data provided by CoinGecko"
          onPress={() => void openBrowserAsync('https://www.coingecko.com/en/api')}
        />
      </View>

      <View className="bg-card rounded-[20px] overflow-hidden">
        <SetRow
          first
          danger
          icon="withdraw"
          label="Disconnect wallet"
          onPress={() =>
            void signOut().then(() => {
              router.replace('/')
            })
          }
        />
      </View>
      <TestMoneyNote />
    </Screen>
  )
}
