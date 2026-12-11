import { router } from 'expo-router'
import { openBrowserAsync } from 'expo-web-browser'
import { Text } from 'react-native'
import { Button, Card, Row, Screen, TestMoneyNote } from '../components/ui'
import { short } from '../lib/format'
import { useSession } from '../lib/session'

export default function Settings() {
  const { wallet, signOut } = useSession()
  return (
    <Screen title="Account" back>
      <Card className="gap-1">
        <Row left="Wallet" right={wallet ? short(wallet, 6) : '—'} />
        <Row left="Network" right="Solana devnet" />
      </Card>
      <TestMoneyNote />
      <Card className="gap-2">
        <Text className="font-bold text-ink">How prices work on devnet</Text>
        <Text className="text-muted leading-6">
          Grow tokens are devnet mirrors minted by the Clinch program at the live CoinGecko price. The Clinch server signs each price, and the program
          rejects prices older than 2 minutes. On mainnet, swaps would go through Jupiter and prices would come from an oracle such as Pyth.
        </Text>
        <Text className="text-muted underline" onPress={() => void openBrowserAsync('https://www.coingecko.com/en/api')}>
          Data provided by CoinGecko
        </Text>
      </Card>
      <Button
        kind="secondary"
        label="Disconnect"
        onPress={() =>
          void signOut().then(() => {
            router.replace('/')
          })
        }
      />
    </Screen>
  )
}
