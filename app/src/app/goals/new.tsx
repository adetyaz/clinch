import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { Alert, Pressable, Switch, Text, View } from 'react-native'
import { TokenPicker } from '../../components/token-picker'
import {
  Button,
  Card,
  CoinGeckoAttribution,
  ErrorText,
  Field,
  JarBar,
  Legend,
  RiskPill,
  Row,
  Screen,
  TestMoneyNote,
} from '../../components/ui'
import { api } from '../../lib/api'
import type { TokenDto } from '../../lib/api-types'
import { growCapPct, price, shortDate, usd } from '../../lib/format'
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
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [name, setName] = useState('')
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

  if (step === 1) {
    return (
      <Screen
        title="New goal"
        back
        footer={
          <Button
            label={grow > 0 ? 'Next: pick what grows' : 'Next: review'}
            onPress={() => {
              setTouched(true)
              if (step1Ok) setStep(grow > 0 ? 2 : 3)
            }}
          />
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
          <Text className="text-sm font-semibold text-ink">By when?</Text>
          <View className="flex-row flex-wrap gap-2">
            {WHEN.map((w) => (
              <Pressable
                key={w.days}
                onPress={() => {
                  setDays(w.days)
                  setGrowPct(null)
                }}
                className={`px-4 py-3 rounded-2xl border ${days === w.days ? 'bg-ink border-ink' : 'bg-card border-line'}`}
              >
                <Text className={`font-semibold ${days === w.days ? 'text-paper' : 'text-ink'}`}>{w.label}</Text>
              </Pressable>
            ))}
          </View>
          <Text className="text-muted text-sm">{shortDate(deadline)}</Text>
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

        <Card className="gap-3">
          <Text className="font-bold text-ink">Safe and Grow</Text>
          <Text className="text-muted text-sm leading-5">
            With {days < 60 ? `${days} days` : `${Math.round(days / 30.44)} months`} to go, Clinch suggests up to {cap}%
            in Grow.
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {[0, 15, 30, 50, 70]
              .filter((p) => p <= Math.max(cap, 0))
              .map((p) => (
                <Pressable
                  key={p}
                  onPress={() => setGrowPct(p)}
                  className={`px-4 py-2.5 rounded-full border ${grow === p ? 'bg-grow border-grow' : 'bg-card border-line'}`}
                >
                  <Text className={`font-semibold ${grow === p ? 'text-white' : 'text-ink'}`}>{p}% Grow</Text>
                </Pressable>
              ))}
          </View>
          <JarBar safe={safeUsd} grow={growUsd} target={Math.max(safeUsd + growUsd, 1)} />
          <Legend />
          {Number.isFinite(depositUsd) && depositUsd > 0 ? (
            <Text className="text-muted text-sm">
              {usd(safeUsd)} Safe · {usd(growUsd)} Grow
            </Text>
          ) : null}
        </Card>

        <Card className="flex-row items-center gap-3">
          <View className="flex-1 gap-1">
            <Text className="font-bold text-ink">Auto-clinch</Text>
            <Text className="text-muted text-sm leading-5">
              The moment you hit your goal, Clinch moves exactly the goal amount to Safe for you. Anything extra keeps
              growing. You can turn this off later.
            </Text>
          </View>
          <Switch value={autoClinch} onValueChange={setAutoClinch} />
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
        footer={
          <Button
            label={picks.length ? `Next: review (${picks.length})` : 'Pick at least one'}
            disabled={!picks.length}
            onPress={() => setStep(3)}
          />
        }
      >
        <Text className="text-muted leading-6">
          {usd(growUsd)} will be split evenly across your picks. Gold, stocks, memecoins: anything CoinGecko prices. Up
          to 5.
        </Text>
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
      footer={
        <Button
          label="Create goal and sign"
          sublabel="Your wallet will ask you to approve"
          onPress={submit}
          loading={tx.isPending}
        />
      }
    >
      <Card className="gap-1">
        <Text className="text-2xl font-black text-ink">{name}</Text>
        <Text className="text-muted">
          {usd(targetUsd)} by {shortDate(deadline)}
        </Text>
      </Card>
      <Card className="gap-1">
        <Row left="Starting deposit" right={usd(depositUsd)} />
        <Row left="Safe (USDC)" right={usd(safeUsd)} />
        <Row left="Grow" right={usd(growUsd)} />
        <Row left="Auto-clinch" right={autoClinch ? 'On' : 'Off'} />
      </Card>
      {grow > 0 && picks.length ? (
        <Card className="gap-2">
          <Text className="font-bold text-ink">Grow picks</Text>
          {picks.map((p) => (
            <View key={p.id} className="flex-row justify-between items-center py-1">
              <View className="flex-row items-center gap-2">
                <Text className="font-semibold text-ink">{p.symbol.toUpperCase()}</Text>
                <RiskPill risk={p.risk.label} />
              </View>
              <Text className="text-ink">
                {usd(perPick, { cents: true })} <Text className="text-faint">@ {price(p.price)}</Text>
              </Text>
            </View>
          ))}
          <CoinGeckoAttribution note="Bought at the live price when you sign" />
        </Card>
      ) : null}
      <TestMoneyNote />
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
