import { router } from 'expo-router'
import { openBrowserAsync } from 'expo-web-browser'
import type { ReactNode } from 'react'
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View, type TextInputProps } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { Health, RiskLabel } from '../lib/api-types'

export function Screen({
  children,
  title,
  back,
  right,
  scroll = true,
  footer,
  onBack,
}: {
  children: ReactNode
  title?: string
  back?: boolean
  right?: ReactNode
  scroll?: boolean
  footer?: ReactNode
  /** Override the back button, e.g. to go to the previous step of a form. */
  onBack?: () => void
}) {
  const insets = useSafeAreaInsets()
  const header =
    title || back ? (
      <View className="flex-row items-center justify-between px-5 pb-2" style={{ paddingTop: insets.top + 8 }}>
        <View className="flex-row items-center gap-2 flex-1">
          {back ? (
            <Pressable
              onPress={() => (onBack ? onBack() : router.canGoBack() ? router.back() : router.replace('/'))}
              hitSlop={12}
              className="h-11 w-11 -ml-2 items-center justify-center rounded-full active:bg-line"
              accessibilityLabel="Back"
            >
              <Text className="text-2xl text-ink">‹</Text>
            </Pressable>
          ) : null}
          {title ? (
            <Text className="text-xl font-bold text-ink flex-1" numberOfLines={1}>
              {title}
            </Text>
          ) : null}
        </View>
        {right}
      </View>
    ) : (
      <View style={{ height: insets.top + 8 }} />
    )

  return (
    <View className="flex-1 bg-paper">
      {header}
      {scroll ? (
        <ScrollView className="flex-1" contentContainerClassName="px-5 pb-8 gap-4" keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View className="flex-1 px-5 gap-4">{children}</View>
      )}
      {footer ? (
        <View className="px-5 pt-3 border-t border-line bg-paper" style={{ paddingBottom: insets.bottom + 12 }}>
          {footer}
        </View>
      ) : (
        <View style={{ height: insets.bottom }} />
      )}
    </View>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <View className={`bg-card rounded-3xl border border-line p-5 ${className}`}>{children}</View>
}

type ButtonKind = 'primary' | 'secondary' | 'danger' | 'ghost' | 'safe'

export function Button({
  label,
  onPress,
  kind = 'primary',
  disabled,
  loading,
  sublabel,
}: {
  label: string
  onPress: () => void
  kind?: ButtonKind
  disabled?: boolean
  loading?: boolean
  sublabel?: string
}) {
  const styles: Record<ButtonKind, { box: string; text: string }> = {
    primary: { box: 'bg-ink active:opacity-80', text: 'text-paper' },
    safe: { box: 'bg-safe active:opacity-80', text: 'text-white' },
    secondary: { box: 'bg-card border border-line active:bg-line', text: 'text-ink' },
    danger: { box: 'bg-bad active:opacity-80', text: 'text-white' },
    ghost: { box: 'active:bg-line', text: 'text-ink' },
  }
  const s = styles[kind]
  const off = disabled || loading
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      className={`min-h-14 rounded-2xl px-5 py-3 items-center justify-center ${s.box} ${off ? 'opacity-50' : ''}`}
    >
      {loading ? (
        <ActivityIndicator color={kind === 'secondary' || kind === 'ghost' ? '#16150f' : '#fff'} />
      ) : (
        <>
          <Text className={`text-base font-bold ${s.text}`}>{label}</Text>
          {sublabel ? <Text className={`text-xs mt-0.5 ${s.text} opacity-80`}>{sublabel}</Text> : null}
        </>
      )}
    </Pressable>
  )
}

export const healthColors: Record<Health, { bg: string; text: string; bar: string; label: string }> = {
  green: { bg: 'bg-good-soft', text: 'text-good', bar: 'bg-good', label: 'On track' },
  amber: { bg: 'bg-warn-soft', text: 'text-warn', bar: 'bg-warn', label: 'Slipping' },
  red: { bg: 'bg-bad-soft', text: 'text-bad', bar: 'bg-bad', label: 'Behind' },
}

export function HealthPill({ health, clinched }: { health: Health; clinched?: boolean }) {
  if (clinched) {
    return (
      <View className="bg-safe-soft rounded-full px-3 py-1">
        <Text className="text-safe text-xs font-bold">Clinched</Text>
      </View>
    )
  }
  const c = healthColors[health]
  return (
    <View className={`${c.bg} rounded-full px-3 py-1 flex-row items-center gap-1.5`}>
      <View className={`h-2 w-2 rounded-full ${c.bar}`} />
      <Text className={`${c.text} text-xs font-bold`}>{c.label}</Text>
    </View>
  )
}

export function RiskPill({ risk }: { risk: RiskLabel | null | undefined }) {
  if (!risk) return null
  const m = {
    low: { bg: 'bg-good-soft', text: 'text-good', label: 'Low risk' },
    medium: { bg: 'bg-warn-soft', text: 'text-warn', label: 'Medium risk' },
    high: { bg: 'bg-bad-soft', text: 'text-bad', label: 'High risk' },
  }[risk]
  return (
    <View className={`${m.bg} rounded-full px-2.5 py-0.5`}>
      <Text className={`${m.text} text-xs font-semibold`}>{m.label}</Text>
    </View>
  )
}

/** Progress with Safe and Grow segments. */
export function JarBar({ safe, grow, target }: { safe: number; grow: number; target: number }) {
  const t = Math.max(target, safe + grow, 1)
  const sp = Math.min(100, (safe / t) * 100)
  const gp = Math.min(100 - sp, (grow / t) * 100)
  return (
    <View
      className="h-4 w-full rounded-full bg-line overflow-hidden flex-row"
      accessibilityLabel={`Safe ${Math.round(sp)}%, Grow ${Math.round(gp)}%`}
    >
      <View className="h-full bg-safe" style={{ width: `${sp}%` }} />
      <View className="h-full bg-grow" style={{ width: `${gp}%` }} />
    </View>
  )
}

export function Legend() {
  return (
    <View className="flex-row gap-4">
      <View className="flex-row items-center gap-1.5">
        <View className="h-2.5 w-2.5 rounded-full bg-safe" />
        <Text className="text-xs text-muted">Safe (USDC)</Text>
      </View>
      <View className="flex-row items-center gap-1.5">
        <View className="h-2.5 w-2.5 rounded-full bg-grow" />
        <Text className="text-xs text-muted">Grow</Text>
      </View>
    </View>
  )
}

/** Required wherever CoinGecko data is shown. */
export function CoinGeckoAttribution({ note }: { note?: string }) {
  return (
    <Pressable
      onPress={() => void openBrowserAsync('https://www.coingecko.com/en/api')}
      hitSlop={8}
      className="py-2 items-center"
    >
      <Text className="text-xs text-faint">
        {note ? `${note} · ` : ''}Data provided by <Text className="underline font-semibold text-muted">CoinGecko</Text>
      </Text>
    </Pressable>
  )
}

export function TestMoneyNote() {
  return (
    <View className="bg-warn-soft rounded-2xl px-4 py-2.5">
      <Text className="text-warn text-xs font-semibold text-center">Devnet test money. Not real USDC.</Text>
    </View>
  )
}

export function ErrorText({ error }: { error: string | null | undefined }) {
  if (!error) return null
  return (
    <View className="bg-bad-soft rounded-2xl px-4 py-3">
      <Text className="text-bad text-sm">{error}</Text>
    </View>
  )
}

export function Field({
  label,
  error,
  hint,
  ...props
}: TextInputProps & { label: string; error?: string | null; hint?: string }) {
  return (
    <View className="gap-1.5">
      <Text className="text-sm font-semibold text-ink">{label}</Text>
      <TextInput
        placeholderTextColor="#8f8a7e"
        className={`min-h-14 rounded-2xl border bg-card px-4 text-lg text-ink ${error ? 'border-bad' : 'border-line'}`}
        {...props}
      />
      {error ? (
        <Text className="text-bad text-sm">{error}</Text>
      ) : hint ? (
        <Text className="text-faint text-xs">{hint}</Text>
      ) : null}
    </View>
  )
}

export function Loading({ label }: { label?: string }) {
  return (
    <View className="py-16 items-center gap-3">
      <ActivityIndicator color="#16150f" />
      {label ? <Text className="text-muted">{label}</Text> : null}
    </View>
  )
}

export function Row({ left, right, sub }: { left: string; right: string; sub?: string }) {
  return (
    <View className="flex-row justify-between items-baseline py-1.5">
      <View>
        <Text className="text-muted">{left}</Text>
        {sub ? <Text className="text-faint text-xs">{sub}</Text> : null}
      </View>
      <Text className="text-ink font-semibold">{right}</Text>
    </View>
  )
}
