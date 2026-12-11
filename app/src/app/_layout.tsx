import '../global.css'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { type AppIdentity, createSolanaDevnet, MobileWalletProvider } from '@wallet-ui/react-native-kit'
import { SessionProvider, useSession } from '../lib/session'
import { usePush } from '../lib/push'

// Clinch runs on devnet with test money.
const devnet = createSolanaDevnet(process.env.EXPO_PUBLIC_RPC_URL ? { url: process.env.EXPO_PUBLIC_RPC_URL } : undefined)
export const identity: AppIdentity = { name: 'Clinch', uri: 'https://clinch.app', icon: 'favicon.ico' }

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 20_000 } },
})

function PushRegistration() {
  const { signedIn } = useSession()
  usePush(signedIn)
  return null
}

export default function Layout() {
  return (
    <QueryClientProvider client={queryClient}>
      <MobileWalletProvider cluster={devnet} identity={identity}>
        <SessionProvider>
          <PushRegistration />
          <StatusBar style="dark" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#f5f2ea' }, animation: 'slide_from_right' }} />
        </SessionProvider>
      </MobileWalletProvider>
    </QueryClientProvider>
  )
}
