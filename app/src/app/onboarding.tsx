/**
 * First run, after sign-in: your name, how Clinch works, test USDC, your first goal.
 * Skip on any step goes to Home. Opened with ?only=name it edits your name and goes back.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState, type ReactNode } from 'react'
import { BackHandler, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  Appear,
  Button,
  Chip,
  COLOR,
  ErrorText,
  FONT,
  Icon,
  IconButton,
  Mark,
  Money,
  Press,
  T,
  TestMoneyNote,
} from '../components/ui'
import { api } from '../lib/api'
import type { Me } from '../lib/api-types'
import { short, usd } from '../lib/format'
import { useSession } from '../lib/session'
import { friendlyTxError, useTx } from '../lib/tx'

type Step = 0 | 1 | 2 | 3
const STEPS = 4

/** Quick picks, and the goal name each one starts the form with. */
const IDEAS = [
  { label: 'A trip', name: 'Trip' },
  { label: 'A laptop', name: 'New laptop' },
  { label: 'Rent', name: 'Rent' },
  { label: 'Emergency fund', name: 'Emergency fund' },
  { label: 'School fees', name: 'School fees' },
  { label: 'A car', name: 'New car' },
] as const

function waitText(iso: string | null | undefined): string {
  if (!iso) return ''
  const ms = new Date(iso).getTime() - Date.now()
  if (ms <= 0) return ''
  return `${Math.ceil(ms / 60_000)}m`
}

function Title({ children }: { children: ReactNode }) {
  return (
    <T w={800} className="text-[30px] leading-[32px] tracking-[-0.9px] mt-2.5">
      {children}
    </T>
  )
}

function Lead({ children }: { children: ReactNode }) {
  return <T className="text-muted text-[15px] leading-[22px] mt-2.5">{children}</T>
}

function HowRow({ mark, title, children }: { mark: ReactNode; title: string; children: ReactNode }) {
  return (
    <View className="flex-row gap-3 items-start">
      {mark}
      <View className="flex-1">
        <T w={700} className="text-[15.5px]">
          {title}
        </T>
        <T className="text-muted text-[13.5px] leading-[19px] mt-0.5">{children}</T>
      </View>
    </View>
  )
}

function Num({ n }: { n: number }) {
  return (
    <View className="h-[30px] w-[30px] rounded-full bg-card items-center justify-center">
      <T w={700} className="text-[13px]">
        {n}
      </T>
    </View>
  )
}

export default function Onboarding() {
  const insets = useSafeAreaInsets()
  const { wallet } = useSession()
  const qc = useQueryClient()
  const editName = useLocalSearchParams<{ only?: string }>().only === 'name'
  const me = useQuery({ queryKey: ['me'], queryFn: api.me })
  const seeker = useQuery({ queryKey: ['seeker-id'], queryFn: api.seekerId, staleTime: Infinity, retry: 0 })
  const tx = useTx()
  const [step, setStep] = useState<Step>(0)
  const [typed, setTyped] = useState<string | null>(null)
  const [idea, setIdea] = useState<string | null>(IDEAS[0].name)
  const [own, setOwn] = useState('')

  const name = (typed ?? me.data?.name ?? '').trim()
  const amount = me.data?.faucetAmount || 1000
  const wait = waitText(me.data?.nextFaucetAt)

  const save = useMutation({
    mutationFn: api.saveProfile,
    onSuccess: (p) => qc.setQueryData<Me>(['me'], (m) => (m ? { ...m, ...p } : m)),
  })

  /** Marks onboarding done (in the cache at once, so Welcome doesn't send you back) and leaves. */
  const finish = (to: Parameters<typeof router.replace>[0]) => {
    qc.setQueryData<Me>(['me'], (m) => (m ? { ...m, onboarded: true } : m))
    save.mutate({ onboarded: true })
    router.replace(to)
  }

  // Android back steps back through onboarding instead of leaving it.
  useEffect(() => {
    if (editName) return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step === 0) return false
      setStep((s) => (s - 1) as Step)
      return true
    })
    return () => sub.remove()
  }, [step, editName])

  const saveName = () => {
    save.mutate({ name })
    if (editName) router.back()
    else setStep(1)
  }

  const top = editName ? (
    <View className="h-12 flex-row items-center">
      <IconButton icon="back" label="Back" onPress={() => router.back()} />
    </View>
  ) : (
    <View className="h-12 flex-row items-center justify-between">
      <View className="flex-row gap-1" accessibilityLabel={`Step ${step + 1} of ${STEPS}`}>
        {Array.from({ length: STEPS }, (_, i) => (
          <View key={i} className={`h-[3px] w-[22px] rounded-full ${i <= step ? 'bg-ink' : 'bg-card2'}`} />
        ))}
      </View>
      <Press onPress={() => finish('/goals')} static accessibilityRole="button" className="py-2 pl-4">
        <T w={600} className="text-muted text-[14px]">
          Skip
        </T>
      </Press>
    </View>
  )

  let body: ReactNode
  let footer: ReactNode
  if (step === 0) {
    const suggestion = seeker.data?.name && seeker.data.name !== name ? seeker.data : null
    body = (
      <>
        <Title>{editName ? 'Your name' : 'What should we call you?'}</Title>
        <Lead>{"Your coach uses it, and it's how Home greets you. Only you see it."}</Lead>
        <TextInput
          value={typed ?? me.data?.name ?? ''}
          onChangeText={setTyped}
          placeholder="Your name"
          placeholderTextColor={COLOR.faint}
          autoFocus
          autoCapitalize="words"
          autoComplete="name"
          maxLength={30}
          returnKeyType="done"
          onSubmitEditing={() => name && saveName()}
          className="h-14 rounded-[18px] bg-card px-4 text-[18px] text-ink mt-[22px]"
          style={{ fontFamily: FONT[500] }}
          accessibilityLabel="Your name"
        />
        {suggestion ? (
          <Press
            onPress={() => setTyped(suggestion.name)}
            accessibilityRole="button"
            className="flex-row items-center gap-2 bg-safe-soft rounded-[14px] px-3 py-[9px] mt-2.5"
          >
            <View className="h-[22px] w-[22px] rounded-full bg-paper items-center justify-center">
              <Icon name="account" size={13} color={COLOR.safe} />
            </View>
            <T className="text-safe text-[13.5px]">
              Use your Seeker ID{'  '}
              <T w={700} className="text-safe text-[13.5px]">
                {suggestion.domain}
              </T>
            </T>
          </Press>
        ) : null}
        <View className="flex-1" />
        {wallet ? (
          <View className="self-center flex-row items-center gap-2 bg-card rounded-full py-1.5 pl-1.5 pr-3 mb-2">
            <View className="h-[22px] w-[22px] rounded-full bg-ink items-center justify-center">
              <Mark size={12} color={COLOR.paper} />
            </View>
            <T mono className="text-[12px]">
              {short(wallet)}
            </T>
            <T w={600} className="text-good text-[12px]">
              Connected
            </T>
          </View>
        ) : null}
      </>
    )
    footer = <Button label={editName ? 'Save' : 'Continue'} onPress={saveName} disabled={!name} />
  } else if (step === 1) {
    body = (
      <>
        <Title>How Clinch works{name ? `, ${name}` : ''}</Title>
        <View className="gap-3.5 mt-5">
          <HowRow mark={<Num n={1} />} title="Set a goal">
            An amount and a date. A trip, rent, a laptop.
          </HowRow>
          <HowRow
            mark={
              <View className="h-[30px] w-[30px] rounded-full overflow-hidden flex-row items-center justify-center">
                <View className="absolute left-0 top-0 bottom-0 w-[15px] bg-safe-soft" />
                <View className="absolute right-0 top-0 bottom-0 w-[15px] bg-grow-soft" />
                <T w={700} className="text-[13px]">
                  2
                </T>
              </View>
            }
            title="Split it"
          >
            <T w={700} className="text-safe text-[13.5px]">
              Safe
            </T>{' '}
            stays in USDC.{' '}
            <T w={700} className="text-grow text-[13.5px]">
              Grow
            </T>{' '}
            buys up to 5 tokens you pick.
          </HowRow>
          <HowRow mark={<Num n={3} />} title="Your coach checks in">
            If you slip behind the path, it tells you what to do.
          </HowRow>
          <HowRow
            mark={
              <View className="h-[30px] w-[30px] rounded-full bg-safe items-center justify-center">
                <Icon name="check" size={14} color={COLOR.paper} />
              </View>
            }
            title="Hit it, clinch it"
          >
            {"The moment you reach the target, Grow moves to Safe and it's locked in."}
          </HowRow>
        </View>
        <View className="bg-card rounded-[18px] px-3.5 py-3 mt-[18px] gap-2" accessibilityLabel="Example goal">
          <View className="flex-row justify-between items-center">
            <T w={700} className="text-[14px]">
              Zanzibar trip
            </T>
            <T className="text-muted text-[12px]">$2,300 of $5,000</T>
          </View>
          <View className="h-1.5 rounded-full bg-card2 overflow-hidden flex-row">
            <View className="bg-safe" style={{ width: '34%' }} />
            <View className="bg-grow" style={{ width: '12%' }} />
          </View>
        </View>
      </>
    )
    footer = <Button label="Continue" onPress={() => setStep(2)} />
  } else if (step === 2) {
    body = (
      <>
        <Title>Start with {usd(amount)} to try it</Title>
        <Lead>
          Clinch runs on Solana devnet. This is free test USDC, so you can use every feature without real money. Fees
          are covered.
        </Lead>
        <View className="bg-ink rounded-[24px] p-4 mt-[18px]">
          <View className="flex-row justify-between items-center">
            <T w={500} className="text-white/60 text-[13px]">
              Test USDC
            </T>
            <T mono className="text-white/55 text-[10.5px] uppercase tracking-[0.5px]">
              Solana devnet
            </T>
          </View>
          <Money value={amount} size={40} className="text-paper mt-2 mb-0.5" />
          <T w={500} className="text-white/60 text-[13px]">
            {wait ? `You claimed recently. Next claim in ${wait}.` : 'Free claim, once an hour'}
          </T>
        </View>
        <View className="mt-3">
          <ErrorText error={tx.error ? friendlyTxError(tx.error) : null} />
        </View>
      </>
    )
    footer = (
      <>
        <TestMoneyNote />
        {wait ? (
          <Button label="Continue" onPress={() => setStep(3)} />
        ) : (
          <Button
            label={`Get ${usd(amount)} test USDC`}
            sublabel="A wallet approval. Nothing is spent."
            loading={tx.isPending}
            disabled={!me.data}
            onPress={() => tx.mutate({ kind: 'faucet' }, { onSuccess: () => setStep(3) })}
          />
        )}
      </>
    )
  } else {
    const goalName = own.trim() || idea
    body = (
      <>
        <Title>What are you saving for?</Title>
        <Lead>Pick one to start, or write your own. You can change everything on the next page.</Lead>
        <View className="flex-row flex-wrap gap-2 mt-5">
          {IDEAS.map((i) => (
            <Chip
              key={i.label}
              label={i.label}
              on={!own.trim() && idea === i.name}
              onPress={() => {
                setIdea(i.name)
                setOwn('')
              }}
            />
          ))}
        </View>
        <TextInput
          value={own}
          onChangeText={setOwn}
          placeholder="Something else…"
          placeholderTextColor={COLOR.faint}
          maxLength={40}
          className="h-14 rounded-[18px] bg-card px-4 text-[18px] text-ink mt-3.5"
          style={{ fontFamily: FONT[500] }}
          accessibilityLabel="Something else"
        />
      </>
    )
    footer = (
      <>
        <Button
          label="Set up my goal"
          disabled={!goalName}
          onPress={() => goalName && finish({ pathname: '/goals/new', params: { name: goalName } })}
        />
        <Button kind="ghost" label="I'll do it later" onPress={() => finish('/goals')} />
      </>
    )
  }

  return (
    <View className="flex-1 bg-paper" style={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }}>
      <View className="flex-1 px-5">
        {top}
        <Appear key={step} className="flex-1">
          {body}
        </Appear>
      </View>
      <View className="px-5 pt-3 gap-2.5">{footer}</View>
    </View>
  )
}
