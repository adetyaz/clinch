import '../global.css'

import { DMMono_400Regular, DMMono_500Medium } from '@expo-google-fonts/dm-mono'
import {
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
  Outfit_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/outfit'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { type ErrorBoundaryProps, router, Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { type AppIdentity, createSolanaDevnet, MobileWalletProvider } from '@wallet-ui/react-native-kit'
import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { BrandSplash } from '../components/splash'
import { ErrorState } from '../components/ui'
import { PersistCache } from '../lib/cache'
import { SessionProvider, useSession } from '../lib/session'
import { usePush } from '../lib/push'

// Keep the native splash up until fonts are in.
void SplashScreen.preventAutoHideAsync()
SplashScreen.setOptions({ duration: 200, fade: true })

// Clinch runs on devnet with test money.
const devnet = createSolanaDevnet(
  process.env.EXPO_PUBLIC_RPC_URL ? { url: process.env.EXPO_PUBLIC_RPC_URL } : undefined,
)
export const identity: AppIdentity = { name: 'Clinch', uri: 'https://clinchit.vercel.app', icon: 'icon-512.png' }

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 20_000 } },
})

function PushRegistration() {
  const { signedIn } = useSession()
  usePush(signedIn)
  return null
}

/** Holds the brand splash until the saved session has been restored once. */
function LaunchSplash() {
  const { restoring } = useSession()
  const [ready, setReady] = useState(false)
  const done = useRef(false)
  useEffect(() => {
    if (!restoring && !done.current) {
      done.current = true
      setReady(true)
    }
  }, [restoring])
  return <BrandSplash ready={ready} />
}

export default function Layout() {
  const [fontsLoaded, fontError] = useFonts({
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
    Outfit_700Bold,
    Outfit_800ExtraBold,
    DMMono_400Regular,
    DMMono_500Medium,
  })
  const fontsReady = fontsLoaded || !!fontError

  useEffect(() => {
    if (fontsReady) SplashScreen.hide()
  }, [fontsReady])

  if (!fontsReady) return null

  return (
    <QueryClientProvider client={queryClient}>
      <MobileWalletProvider cluster={devnet} identity={identity}>
        <SessionProvider>
          <PersistCache />
          <PushRegistration />
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: '#ffffff' },
              animation: 'slide_from_right',
            }}
          />
          <LaunchSplash />
        </SessionProvider>
      </MobileWalletProvider>
    </QueryClientProvider>
  )
}

/** Shown if any page throws while rendering. */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  const insets = useSafeAreaInsets()
  return (
    <View className="flex-1 bg-paper px-5" style={{ paddingTop: insets.top, paddingBottom: insets.bottom + 16 }}>
      <ErrorState
        title="Something went wrong."
        body="Clinch hit a problem showing this page. Nothing was spent and your money is safe."
        action="Try again"
        onAction={() => void retry()}
        secondary="Back to your goals"
        onSecondary={() => router.replace('/goals')}
      />
    </View>
  )
}
