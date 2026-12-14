/** Entry: connect + sign in, then goals. Test USDC is offered where it is needed, not here. */
import { useMutation, useQuery } from '@tanstack/react-query'
import { Redirect } from 'expo-router'
import { useEffect, useState } from 'react'
import { Animated, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button, ErrorText, T, TestMoneyNote, Wordmark } from '../components/ui'
import { api, ApiError } from '../lib/api'
import { EASE_OUT, useReducedMotion } from '../lib/motion'
import { useSession } from '../lib/session'

function connectError(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e)
  if (/found no installed wallet|no wallet|ActivityNotFound|not installed/i.test(m)) {
    return 'Install a Solana wallet to continue. On an emulator, install the Fake Wallet.'
  }
  if (/cancel|declin|reject|-3\b/i.test(m)) return 'Connection cancelled.'
  return m
}

/** API failures (offline, server error) say so; anything else is the wallet signature. */
function signInError(e: unknown): string {
  if (e instanceof ApiError) return e.message
  return 'We need a quick signature to sign you in. Nothing is spent.'
}

/** Three example goals, dealt out from a stack on first launch (rare: the delight budget). */
const EXAMPLES = [
  {
    name: 'New laptop',
    amount: '$1,200',
    date: 'Oct 2, 2027',
    bg: 'bg-grow-soft',
    text: 'text-ink',
    tag: 'bg-ink',
    tagText: 'text-paper',
    x: -112,
    y: 34,
    r: -9,
    safe: 0.5,
    grow: 0.12,
  },
  {
    name: 'Zanzibar trip',
    amount: '$5,000',
    date: 'Jun 14, 2027',
    bg: 'bg-ink',
    text: 'text-paper',
    tag: 'bg-paper',
    tagText: 'text-ink',
    x: 0,
    y: 0,
    r: 3,
    safe: 0.46,
    grow: 0.18,
  },
  {
    name: 'Rent cushion',
    amount: '$2,000',
    date: 'Clinched',
    bg: 'bg-safe-soft',
    text: 'text-ink',
    tag: 'bg-ink',
    tagText: 'text-paper',
    x: 112,
    y: 40,
    r: 11,
    safe: 1,
    grow: 0,
  },
] as const

function GoalFan() {
  const reduce = useReducedMotion()
  const [anims] = useState(() => EXAMPLES.map(() => new Animated.Value(0)))
  useEffect(() => {
    // 500ms spring-like ease, 60ms stagger. Never blocks Connect wallet.
    Animated.stagger(
      60,
      anims.map((a) =>
        Animated.timing(a, { toValue: 1, duration: reduce ? 200 : 500, easing: EASE_OUT, useNativeDriver: true }),
      ),
    ).start()
  }, [anims, reduce])

  return (
    <View
      className="flex-1 items-center justify-center -mx-5"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {EXAMPLES.map((e, i) => {
        const a = anims[i]!
        // Reduced motion: cards sit in place and only fade in.
        const transform = reduce
          ? [{ translateX: e.x }, { translateY: e.y }, { rotate: `${e.r}deg` }]
          : [
              { translateX: a.interpolate({ inputRange: [0, 1], outputRange: [0, e.x] }) },
              { translateY: a.interpolate({ inputRange: [0, 1], outputRange: [16, e.y] }) },
              { rotate: a.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${e.r}deg`] }) },
            ]
        return (
          <Animated.View
            key={e.name}
            className={`absolute w-[150px] h-[176px] rounded-[26px] p-3.5 justify-between ${e.bg}`}
            style={{ zIndex: i === 1 ? 2 : 1, opacity: a, transform }}
          >
            <View className={`self-start rounded-lg px-2 py-1 ${e.tag}`}>
              <T w={600} className={`text-[11px] ${e.tagText}`}>
                {e.date}
              </T>
            </View>
            <View className="gap-1.5">
              <T w={700} className={`text-lg leading-5 ${e.text}`}>
                {e.name}
              </T>
              <T w={800} className={`text-2xl tracking-[-0.8px] ${e.text}`}>
                {e.amount}
              </T>
              <View className={`h-2 rounded-full overflow-hidden flex-row ${i === 1 ? 'bg-white/20' : 'bg-black/10'}`}>
                <View className="bg-safe" style={{ width: `${e.safe * 100}%` }} />
                <View className="bg-grow" style={{ width: `${e.grow * 100}%` }} />
              </View>
            </View>
          </Animated.View>
        )
      })}
    </View>
  )
}

/** Waits for /me once to know whether onboarding is done. An older API or an error goes to Home. */
function SignedIn() {
  const me = useQuery({ queryKey: ['me'], queryFn: api.me })
  if (me.isPending) return <View className="flex-1 bg-paper" />
  return <Redirect href={me.data?.onboarded === false ? '/onboarding' : '/goals'} />
}

export default function Welcome() {
  const insets = useSafeAreaInsets()
  const session = useSession()
  const connect = useMutation({ mutationFn: session.connectAndSignIn })
  const signIn = useMutation({ mutationFn: session.signIn })

  // Signed in: first run goes through onboarding, then Home. Home shows its own loading shape.
  if (session.signedIn) return <SignedIn />

  const connectedNotSignedIn = !!session.wallet && !session.restoring

  return (
    <View className="flex-1 bg-paper px-5" style={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }}>
      <View className="h-12 justify-center mb-5">
        <Wordmark size={24} />
      </View>
      <T w={800} className="text-[52px] leading-[50px] tracking-[-2.3px]">
        Grow it.{'\n'}Clinch it.
      </T>
      <T className="text-muted text-base leading-6 mt-4">
        Save for something real. Part of your money stays{' '}
        <T w={700} className="text-safe">
          Safe
        </T>
        , part tries to{' '}
        <T w={700} className="text-grow">
          Grow
        </T>
        . A coach keeps you on track, and the moment you hit your goal, Clinch locks it in.
      </T>

      <GoalFan />

      <View className="gap-2.5">
        <TestMoneyNote />
        {connectedNotSignedIn ? (
          <>
            <Button
              label="Sign in with your wallet"
              sublabel="A free signature. Nothing is spent."
              onPress={() => signIn.mutate()}
              loading={signIn.isPending}
            />
            <ErrorText error={signIn.error ? signInError(signIn.error) : null} />
          </>
        ) : (
          <>
            <Button
              label="Connect wallet"
              onPress={() => connect.mutate()}
              loading={connect.isPending || session.restoring}
            />
            <ErrorText error={connect.error ? connectError(connect.error) : null} />
          </>
        )}
      </View>
    </View>
  )
}
