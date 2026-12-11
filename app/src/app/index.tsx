/** Entry: connect + sign in, then the faucet if empty, then goals. */
import { useMutation, useQuery } from '@tanstack/react-query'
import { Redirect } from 'expo-router'
import { Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button, ErrorText, Loading, TestMoneyNote } from '../components/ui'
import { api } from '../lib/api'
import { useSession } from '../lib/session'

function connectError(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e)
  if (/found no installed wallet|no wallet|ActivityNotFound|not installed/i.test(m)) {
    return 'Install a Solana wallet to continue. On an emulator, install the Fake Wallet.'
  }
  if (/cancel|declin|reject|-3\b/i.test(m)) return 'Connection cancelled.'
  return m
}

export default function Welcome() {
  const insets = useSafeAreaInsets()
  const session = useSession()
  const connect = useMutation({ mutationFn: session.connectAndSignIn })
  const signIn = useMutation({ mutationFn: session.signIn })

  const me = useQuery({ queryKey: ['me'], queryFn: api.me, enabled: session.signedIn })

  if (session.signedIn) {
    if (me.isLoading) return <Loading label="Loading your goals" />
    if (me.data && me.data.usdc <= 0) return <Redirect href="/faucet" />
    return <Redirect href="/goals" />
  }

  const connectedNotSignedIn = !!session.wallet && !session.restoring

  return (
    <View className="flex-1 bg-paper px-6 justify-between" style={{ paddingTop: insets.top + 48, paddingBottom: insets.bottom + 24 }}>
      <View className="gap-6">
        <View className="h-16 w-16 rounded-3xl bg-ink items-center justify-center">
          <Text className="text-paper text-3xl font-black">C</Text>
        </View>
        <View className="gap-3">
          <Text className="text-5xl font-black text-ink tracking-tight">Clinch</Text>
          <Text className="text-2xl font-bold text-ink">Grow it. Clinch it.</Text>
          <Text className="text-base text-muted leading-6">
            Save for something real. Part of your money stays <Text className="text-safe font-bold">Safe</Text>, part tries to{' '}
            <Text className="text-grow font-bold">Grow</Text>. A coach keeps you on track, and the moment you hit your goal, Clinch locks it in.
          </Text>
        </View>
      </View>

      <View className="gap-3">
        <TestMoneyNote />
        {connectedNotSignedIn ? (
          <>
            <Button label="Sign in with your wallet" sublabel="A free signature. Nothing is spent." onPress={() => signIn.mutate()} loading={signIn.isPending} />
            <ErrorText error={signIn.error ? 'We need a quick signature to sign you in. Nothing is spent.' : null} />
          </>
        ) : (
          <>
            <Button label="Connect wallet" onPress={() => connect.mutate()} loading={connect.isPending || session.restoring} />
            <ErrorText error={connect.error ? connectError(connect.error) : null} />
          </>
        )}
      </View>
    </View>
  )
}
