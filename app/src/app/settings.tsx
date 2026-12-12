import { router } from 'expo-router'
import { openBrowserAsync } from 'expo-web-browser'
import { Pressable, View } from 'react-native'
import { Button, Card, Divider, Row, Screen, T, TestMoneyNote, Wordmark } from '../components/ui'
import { short } from '../lib/format'
import { useSession } from '../lib/session'

export default function Settings() {
  const { wallet, signOut } = useSession()
  return (
    <Screen
      title="Account"
      back
      footer={
        <Button
          kind="secondary"
          label="Disconnect"
          onPress={() =>
            void signOut().then(() => {
              router.replace('/')
            })
          }
        />
      }
    >
      <Card>
        <Row left="Wallet" right={wallet ? short(wallet, 6) : '—'} />
        <Divider />
        <Row left="Network" right="Solana devnet" />
      </Card>
      <TestMoneyNote />
      <Card className="gap-2">
        <T w={700} className="text-base">
          How prices work on devnet
        </T>
        <T className="text-muted text-[15px] leading-6">
          Grow tokens are devnet mirrors minted by the Clinch program at the live CoinGecko price. The Clinch server
          signs each price, and the program rejects prices older than 2 minutes. On mainnet, swaps would go through
          Jupiter and prices would come from an oracle such as Pyth.
        </T>
        <Pressable
          onPress={() => void openBrowserAsync('https://www.coingecko.com/en/api')}
          accessibilityRole="link"
          hitSlop={6}
          className="self-start py-1"
        >
          <T className="text-muted underline">Data provided by CoinGecko</T>
        </Pressable>
      </Card>
      <View className="items-center pt-6 opacity-40">
        <Wordmark size={18} />
      </View>
    </Screen>
  )
}
