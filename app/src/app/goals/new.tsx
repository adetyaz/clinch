import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useMemo, useState } from 'react'
import { Alert, Switch, View } from 'react-native'
import { premiumAgainst, shortIssuer, SolanaTag } from '../../components/rwa'
import { TokenPicker } from '../../components/token-picker'
import {
  Button,
  Card,
  Chip,
  COLOR,
  CoinGeckoAttribution,
  Divider,
  ErrorText,
  Field,
  JarBar,
  Label,
  Legend,
  Press,
  RiskDot,
  Row,
  Screen,
  T,
  TestMoneyNote,
} from '../../components/ui'
import { api } from '../../lib/api'
import type { TokenDto } from '../../lib/api-types'
import { compactUsd, growCapPct, price, shortDate, usd } from '../../lib/format'
import { friendlyTxError, useTx } from '../../lib/tx'

const DAY = 86_400_000
const WHEN = [
  { label: '1 week', days: 7 },
  { label: '3 months', days: 91 },
  { label: '6 months', days: 182 },
  { label: '1 year', days: 365 },
  { label: '2 years', days: 730 },
]

function parseMoney(s: string): number {
  const n = Number(s.replace(/[$,\s]/g, ''))
  return Number.isFinite(n) ? n : NaN
}

export default function NewGoal() {
  const params = useLocalSearchParams<{ name?: string }>()
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [name, setName] = useState(params.name ?? '')
  const [target, setTarget] = useState('')
  const [days, setDays] = useState(182)
  const [deposit, setDeposit] = useState('')
  const [growPct, setGrowPct] = useState<number | null>(null)
  const [autoClinch, setAutoClinch] = useState(true)
  const [picks, setPicks] = useState<TokenDto[]>([])
  const [touched, setTouched] = useState(false)
  const [now] = useState(() => Date.now())

  const me = useQuery({ queryKey: ['me'], queryFn: api.me })
  const tx = useTx()

  const deadline = useMemo(() => new Date(now + days * DAY), [now, days])
  const cap = growCapPct(days)
  const grow = growPct ?? cap
  const targetUsd = parseMoney(target)
  const depositUsd = parseMoney(deposit)
  const balance = me.data?.usdc ?? 0
  const growUsd = Number.isFinite(depositUsd) ? Math.floor(depositUsd * grow) / 100 : 0
  const safeUsd = Number.isFinite(depositUsd) ? depositUsd - growUsd : 0

  const errors = {
    name: !name.trim() ? 'Give your goal a name' : name.length > 32 ? 'Keep it under 32 characters' : null,
    target: !(targetUsd >= 10) ? 'Enter an amount above $10' : null,
    deposit: !(depositUsd > 0)
      ? 'Enter a starting deposit'
      : depositUsd > balance
        ? `You have ${usd(balance)} test USDC. Lower the deposit or get more.`
        : Number.isFinite(targetUsd) && depositUsd >= targetUsd
          ? 'Start below the target, or it is already reached'
          : null,
    date: days < 7 ? 'Pick a date at least 7 days away' : null,
  }
  const step1Ok = !errors.name && !errors.target && !errors.deposit && !errors.date

  function submit() {
    const perPick = picks.length ? Math.floor((growUsd / picks.length) * 100) / 100 : 0
    tx.mutate(
      {
        kind: 'create_goal',
        name: name.trim(),
        targetUsd,
        deadline: deadline.toISOString(),
        autoClinch,
        depositUsd,
        picks: grow > 0 ? picks.map((p) => ({ coingeckoId: p.id, usd: perPick })) : [],
      },
      {
        onSuccess: (r) => {
          if (!r.goalId) return
          router.replace(`/goals/${r.goalId}`)
          if (r.warning) Alert.alert('Goal created', r.warning)
        },
      },
    )
  }

  const stepDots = (n: 1 | 2 | 3) => (
    <View className="flex-row gap-1 items-center" accessibilityLabel={`Step ${n} of 3`}>
      {[1, 2, 3].map((i) => (
        <View key={i} className={`h-1 w-[18px] rounded-full ${i <= n ? 'bg-ink' : 'bg-card2'}`} />
      ))}
    </View>
  )

  if (step === 1) {
    return (
      <Screen
        title="New goal"
        back
        right={stepDots(1)}
        footer={
          <>
            <TestMoneyNote />
            <Button
              label={grow > 0 ? 'Next: pick what grows' : 'Next: review'}
              onPress={() => {
                setTouched(true)
                if (step1Ok) setStep(grow > 0 ? 2 : 3)
              }}
            />
          </>
        }
      >
        <Field
          label="What are you saving for?"
          value={name}
          onChangeText={setName}
          placeholder="Zanzibar trip"
          maxLength={32}
          error={touched ? errors.name : null}
        />
        <Field
          label="How much do you need?"
          value={target}
          onChangeText={setTarget}
          placeholder="$5,000"
          keyboardType="decimal-pad"
          error={touched ? errors.target : null}
        />
        <View className="gap-2">
          <T w={600} className="text-sm">
            By when?
          </T>
          <View className="flex-row flex-wrap gap-2">
            {WHEN.map((w) => (
              <Chip
                key={w.days}
                label={w.label}
                on={days === w.days}
                onPress={() => {
                  setDays(w.days)
                  setGrowPct(null)
                }}
              />
            ))}
          </View>
          <T className="text-muted text-sm">{shortDate(deadline)}</T>
          {touched && errors.date ? <T className="text-bad text-sm">{errors.date}</T> : null}
        </View>
        <Field
          label="Starting deposit"
          value={deposit}
          onChangeText={setDeposit}
          placeholder="$1,000"
          keyboardType="decimal-pad"
          hint={`You have ${usd(balance)} test USDC`}
          error={touched ? errors.deposit : null}
        />
        {me.data && (balance <= 0 || depositUsd > balance) ? (
          <Press
            onPress={() => router.push('/faucet')}
            accessibilityRole="button"
            className="self-start flex-row items-center bg-safe-soft rounded-full px-4 h-10 -mt-1"
          >
            <T w={600} className="text-safe text-sm">
              Get free test USDC
            </T>
          </Press>
        ) : null}

        <Card className="gap-3 mt-1">
          <View className="flex-row justify-between items-center">
            <T w={700} className="text-base">
              Safe and Grow
            </T>
            <Label>Cap {cap}%</Label>
          </View>
          <T className="text-muted text-sm leading-5">
            With {days < 60 ? `${days} days` : `${Math.round(days / 30.44)} months`} to go, Clinch suggests up to {cap}%
            in Grow.
          </T>
          <View className="flex-row flex-wrap gap-2">
            {[0, 15, 30, 50, 70]
              .filter((p) => p <= Math.max(cap, 0))
              .map((p) => (
                <Chip
                  key={p}
                  label={p === 0 ? 'All Safe' : `${p}% Grow`}
                  on={grow === p}
                  onPress={() => setGrowPct(p)}
                  tone={p === 0 ? 'ink' : 'grow'}
                />
              ))}
          </View>
          <JarBar safe={safeUsd} grow={growUsd} target={Math.max(safeUsd + growUsd, 1)} track="#ffffff" />
          {Number.isFinite(depositUsd) && depositUsd > 0 ? (
            <View className="flex-row justify-between">
              <T w={700} className="text-safe text-[15px]">
                {usd(safeUsd)} Safe
              </T>
              <T w={700} className="text-grow text-[15px]">
                {usd(growUsd)} Grow
              </T>
            </View>
          ) : (
            <Legend />
          )}
        </Card>

        <Card className="flex-row items-center gap-3">
          <View className="flex-1 gap-1">
            <T w={700} className="text-base">
              Auto-clinch
            </T>
            <T className="text-muted text-sm leading-5">
              The moment you hit your goal, Clinch moves exactly the goal amount to Safe for you. Anything extra keeps
              growing. You can turn this off later.
            </T>
          </View>
          <Switch
            value={autoClinch}
            onValueChange={setAutoClinch}
            trackColor={{ true: COLOR.safe, false: COLOR.card2 }}
            thumbColor="#ffffff"
          />
        </Card>
      </Screen>
    )
  }

  if (step === 2) {
    return (
      <Screen
        title="Pick what grows"
        back
        onBack={() => setStep(1)}
        right={stepDots(2)}
        footer={
          <Button
            label={picks.length ? `Next: review (${picks.length})` : 'Pick at least one'}
            disabled={!picks.length}
            onPress={() => setStep(3)}
          />
        }
      >
        <T className="text-muted text-[15px] leading-6 -mt-2">
          {usd(growUsd)} will be split evenly across your picks. Crypto, gold, stocks and ETFs. Up to 5.
        </T>
        <TokenPicker selected={picks} onChange={setPicks} />
      </Screen>
    )
  }

  const perPick = picks.length ? growUsd / picks.length : 0
  return (
    <Screen
      title="Review"
      back
      onBack={() => setStep(grow > 0 ? 2 : 1)}
      right={stepDots(3)}
      footer={
        <>
          <TestMoneyNote />
          <Button
            label="Create goal and sign"
            sublabel="Your wallet will ask you to approve"
            onPress={submit}
            loading={tx.isPending}
          />
        </>
      }
    >
      <Card tone="ink" className="gap-1.5">
        <Label className="text-white/60">Your goal</Label>
        <T w={800} className="text-paper text-[28px] tracking-[-0.8px] leading-[30px]">
          {name}
        </T>
        <T className="text-white/70 text-[15px]">
          {usd(targetUsd)} by {shortDate(deadline)}
        </T>
      </Card>
      <Card className="gap-3">
        <JarBar safe={safeUsd} grow={growUsd} target={Math.max(targetUsd, 1)} track="#ffffff" />
        <View>
          <Row left="Starting deposit" right={usd(depositUsd)} />
          <Divider />
          <Row left="Safe (USDC)" right={usd(safeUsd)} rightClass="text-safe" />
          <Divider />
          <Row left="Grow" right={usd(growUsd)} rightClass="text-grow" />
          <Divider />
          <Row left="Auto-clinch" right={autoClinch ? 'On' : 'Off'} />
        </View>
      </Card>
      {grow > 0 && picks.length ? (
        <Card className="gap-1">
          <View className="flex-row justify-between items-center mb-1">
            <T w={700} className="text-base">
              Grow picks
            </T>
            <Label>Split evenly</Label>
          </View>
          {picks.map((p) => (
            <View key={p.id} className="flex-row justify-between items-center py-2">
              <View className="gap-1">
                <T w={700}>{p.symbol.toUpperCase()}</T>
                {p.asset ? (
                  <View className="flex-row items-center gap-1.5">
                    <T className="text-muted text-[12.5px]">
                      {p.asset.name}
                      {p.asset.issuer ? ` · ${shortIssuer(p.asset.issuer)}` : ''}
                    </T>
                    {p.asset.onSolana ? <SolanaTag /> : null}
                  </View>
                ) : (
                  <RiskDot risk={p.risk.label} />
                )}
              </View>
              <View className="items-end">
                <T w={600}>{usd(perPick, { cents: true })}</T>
                <T className="text-muted text-xs">@ {price(p.price)}</T>
              </View>
            </View>
          ))}
          {picks
            .filter((p) => p.asset && p.asset.premiumPct != null)
            .map((p) => (
              <View key={`note-${p.id}`} className="bg-paper rounded-[14px] px-3 py-2.5 mt-1">
                <T className="text-muted text-[12.5px] leading-[18px]">
                  {p.symbol.toUpperCase()} is {premiumAgainst(p.asset!.premiumPct!, `the average of ${p.asset!.name}'s ${p.asset!.tokens} tokens`)}.
                  {p.asset!.biggestPoolUsd ? ` Biggest Solana pool ${compactUsd(p.asset!.biggestPoolUsd)}.` : ''}
                </T>
              </View>
            ))}
          <CoinGeckoAttribution note="Bought at the live price when you sign" align="start" />
        </Card>
      ) : null}
      <ErrorText
        error={
          tx.error
            ? /cancel/i.test(friendlyTxError(tx.error))
              ? 'Not created. Nothing was spent.'
              : friendlyTxError(tx.error)
            : null
        }
      />
    </Screen>
  )
}
