/**
 * Shared UI for Clinch. Look and copy follow docs/DESIGN-PRD.md and the
 * approved samples in docs/design-preview.html.
 */
import { router } from 'expo-router'
import { openBrowserAsync } from 'expo-web-browser'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type ViewStyle,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle, Path } from 'react-native-svg'
import type { Health, RiskLabel } from '../lib/api-types'
import { usd } from '../lib/format'
import { DUR, EASE_OUT, useReducedMotion } from '../lib/motion'

/* ------------------------------------------------------------------ type */

export const FONT = {
  400: 'Outfit_400Regular',
  500: 'Outfit_500Medium',
  600: 'Outfit_600SemiBold',
  700: 'Outfit_700Bold',
  800: 'Outfit_800ExtraBold',
  mono: 'DMMono_400Regular',
  monoMedium: 'DMMono_500Medium',
} as const

export const COLOR = {
  ink: '#0c0c0d',
  paper: '#ffffff',
  card: '#f4f4f1',
  card2: '#e9e9e5',
  muted: '#6b6b65',
  faint: '#9c9c95',
  safe: '#0e6b54',
  grow: '#b86e05',
  good: '#1b8a52',
  bad: '#c23d2c',
} as const

type Weight = 400 | 500 | 600 | 700 | 800

/**
 * Text in Outfit. Pass `w` for the weight and `mono` for DM Mono labels.
 * Use this instead of React Native's Text so every string gets the brand font.
 */
const COLOR_CLASS = /(^|\s)text-(ink|paper|muted|faint|safe|grow|good|warn|bad|white|black)\b/

export function T({
  w = 400,
  mono,
  className = '',
  style,
  ...props
}: TextProps & { w?: Weight; mono?: boolean; className?: string }) {
  const fontFamily = mono ? (w >= 500 ? FONT.monoMedium : FONT.mono) : FONT[w]
  // Ink unless the caller picked a colour, so two colour classes never compete.
  const base = COLOR_CLASS.test(className) ? '' : 'text-ink '
  return <Text {...props} className={`${base}${className}`} style={[{ fontFamily }, style]} />
}

/** Small uppercase mono label, as used above amounts. */
export function Label({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <T
      mono
      className={`text-[11px] uppercase tracking-[0.6px] ${COLOR_CLASS.test(className) ? '' : 'text-muted '}${className}`}
    >
      {children}
    </T>
  )
}

/** A dollar amount in heavy type with smaller, lighter cents. */
export function Money({
  value,
  size = 44,
  className = '',
  cents = true,
}: {
  value: number
  size?: number
  className?: string
  cents?: boolean
}) {
  const s = usd(value, { cents: true })
  const [whole, frac] = s.split('.')
  // The cents take the same colour as the whole amount (on dark cards too).
  const colorClass = className.match(COLOR_CLASS)?.[0]?.trim() ?? ''
  return (
    <T w={800} className={className} style={{ fontSize: size, lineHeight: size * 1.05, letterSpacing: -size * 0.035 }}>
      {whole}
      {cents && frac ? (
        <T w={700} className={colorClass} style={{ fontSize: size * 0.5, opacity: 0.45, letterSpacing: 0 }}>
          .{frac}
        </T>
      ) : null}
    </T>
  )
}

/* ----------------------------------------------------------------- icons */

export type IconName =
  | 'back'
  | 'chevron'
  | 'settings'
  | 'check'
  | 'down'
  | 'search'
  | 'plus'
  | 'alert'
  | 'offline'
  | 'compass'
  | 'goals'
  | 'activity'
  | 'wallet'
  | 'account'
  | 'home'
  | 'markets'
  | 'grow'
  | 'shield'
  | 'withdraw'
  | 'get'
  | 'copy'
  | 'info'
  | 'external'

export function Icon({
  name,
  size = 20,
  color = COLOR.ink,
  stroke = 2,
}: {
  name: IconName
  size?: number
  color?: string
  stroke?: number
}) {
  const p = {
    fill: 'none',
    stroke: color,
    strokeWidth: stroke,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'back' ? <Path d="M14.5 5.5L8 12l6.5 6.5" {...p} /> : null}
      {name === 'chevron' ? <Path d="M9.5 5.5L16 12l-6.5 6.5" {...p} /> : null}
      {name === 'settings' ? (
        <>
          <Path d="M4 8h9M19 8h1M4 16h1M11 16h9" {...p} />
          <Circle cx={16} cy={8} r={2.5} {...p} />
          <Circle cx={8} cy={16} r={2.5} {...p} />
        </>
      ) : null}
      {name === 'check' ? <Path d="M5 12.5l4.5 4.5L19 7.5" {...p} strokeWidth={stroke + 1} /> : null}
      {name === 'down' ? <Path d="M12 5v13m0 0l-5.5-5.5M12 18l5.5-5.5" {...p} /> : null}
      {name === 'search' ? (
        <>
          <Circle cx={11} cy={11} r={6.5} {...p} />
          <Path d="M16 16l4 4" {...p} />
        </>
      ) : null}
      {name === 'plus' ? <Path d="M12 5v14M5 12h14" {...p} /> : null}
      {name === 'alert' ? (
        <>
          <Circle cx={12} cy={12} r={8.5} {...p} />
          <Path d="M12 8v4.5M12 16h.01" {...p} />
        </>
      ) : null}
      {name === 'offline' ? (
        <Path
          d="M3 3l18 18M8.5 16.5a5 5 0 017 0M5 12.5a10 10 0 014.3-2.4M14.7 10.1A10 10 0 0119 12.5M2 9a15 15 0 014.1-2.6M12 20h.01"
          {...p}
        />
      ) : null}
      {name === 'compass' ? (
        <>
          <Circle cx={12} cy={12} r={8.5} {...p} />
          <Path d="M15 9l-2 4-4 2 2-4z" {...p} />
        </>
      ) : null}
      {name === 'goals' ? (
        <>
          <Circle cx={12} cy={12} r={8.5} {...p} />
          <Circle cx={12} cy={12} r={4.5} {...p} />
          <Circle cx={12} cy={12} r={0.6} {...p} />
        </>
      ) : null}
      {name === 'activity' ? <Path d="M3.5 12h3.5l2.5-6 4.5 12 2.5-6h4" {...p} /> : null}
      {name === 'wallet' ? (
        <>
          <Path d="M4 7.5A2.5 2.5 0 016.5 5H18a2 2 0 012 2v10a2 2 0 01-2 2H6.5A2.5 2.5 0 014 16.5z" {...p} />
          <Path d="M4 9h16M15.5 14h1.5" {...p} />
        </>
      ) : null}
      {name === 'account' ? (
        <>
          <Circle cx={12} cy={8.5} r={3.5} {...p} />
          <Path d="M5 19.5c1.2-3.3 3.9-5 7-5s5.8 1.7 7 5" {...p} />
        </>
      ) : null}
      {name === 'home' ? <Path d="M4 10.5L12 4l8 6.5V19a1 1 0 01-1 1h-4.5v-5.5h-5V20H5a1 1 0 01-1-1z" {...p} /> : null}
      {name === 'markets' ? <Path d="M4 19h16M7 15l3.5-4 3 2.5L18 8M15 8h3v3" {...p} /> : null}
      {name === 'grow' ? <Path d="M5 16l5-5 3.5 3.5L19 9m0 0h-4.5M19 9v4.5" {...p} /> : null}
      {name === 'shield' ? (
        <>
          <Path d="M12 3.5l7 2.8v5.2c0 4.3-3 7.6-7 9-4-1.4-7-4.7-7-9V6.3z" {...p} />
          <Path d="M9 12l2.2 2.2L15.5 10" {...p} />
        </>
      ) : null}
      {name === 'withdraw' ? (
        <Path d="M14 5h4a1 1 0 011 1v12a1 1 0 01-1 1h-4M10 16.5L5.5 12 10 7.5M5.5 12H15" {...p} />
      ) : null}
      {name === 'get' ? <Path d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M5 20h14" {...p} /> : null}
      {name === 'copy' ? (
        <>
          <Path d="M10.5 8h8A1.5 1.5 0 0120 9.5v8a1.5 1.5 0 01-1.5 1.5h-8A1.5 1.5 0 019 17.5v-8A1.5 1.5 0 0110.5 8z" {...p} />
          <Path d="M16 8V6.5A1.5 1.5 0 0014.5 5h-8A1.5 1.5 0 005 6.5v8A1.5 1.5 0 006.5 16H9" {...p} />
        </>
      ) : null}
      {name === 'info' ? (
        <>
          <Circle cx={12} cy={12} r={8.5} {...p} />
          <Path d="M12 11v5M12 8h.01" {...p} />
        </>
      ) : null}
      {name === 'external' ? (
        <Path d="M14 5h5v5M19 5l-8 8M17 13.5V18a1 1 0 01-1 1H6a1 1 0 01-1-1V8a1 1 0 011-1h4.5" {...p} />
      ) : null}
    </Svg>
  )
}

/** The Clinch mark: a "C" closing around a dot (the goal, held). */
export function Mark({ size = 28, color = COLOR.ink }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Path d="M68.4 31.6A26 26 0 1 0 68.4 68.4" fill="none" stroke={color} strokeWidth={14} strokeLinecap="round" />
      <Circle cx={76} cy={50} r={8.5} fill={color} />
    </Svg>
  )
}

/** Launcher-style app mark: the mark on an ink rounded square. */
export function AppMark({ size = 44, inverted }: { size?: number; inverted?: boolean }) {
  return (
    <View
      className={`items-center justify-center ${inverted ? 'bg-paper' : 'bg-ink'}`}
      style={{ width: size, height: size, borderRadius: size * 0.27 }}
    >
      <Mark size={size * 0.66} color={inverted ? COLOR.ink : COLOR.paper} />
    </View>
  )
}

/** Mark plus the lowercase wordmark. */
export function Wordmark({ size = 24, color = COLOR.ink }: { size?: number; color?: string }) {
  return (
    <View className="flex-row items-center" style={{ gap: size * 0.12 }}>
      <Mark size={size * 1.25} color={color} />
      <T w={700} style={{ fontSize: size, letterSpacing: -size * 0.04, color, lineHeight: size * 1.15 }}>
        clinch
      </T>
    </View>
  )
}

/* ---------------------------------------------------------------- press */

/**
 * Pressable that shrinks to 0.96 while held (160ms ease-out), the app's one
 * press feedback. `static` turns the scale off.
 */
export function Press({
  children,
  style,
  className = '',
  static: isStatic,
  ...props
}: PressableProps & { children: ReactNode; style?: StyleProp<ViewStyle>; className?: string; static?: boolean }) {
  const reduce = useReducedMotion()
  const [scale] = useState(() => new Animated.Value(1))
  const to = (v: number) =>
    Animated.timing(scale, { toValue: v, duration: DUR.press, easing: EASE_OUT, useNativeDriver: true }).start()
  const animate = !isStatic && !reduce
  return (
    <Pressable
      {...props}
      onPressIn={(e) => {
        if (animate) to(0.96)
        props.onPressIn?.(e)
      }}
      onPressOut={(e) => {
        if (animate) to(1)
        props.onPressOut?.(e)
      }}
    >
      <Animated.View className={className} style={[style, { transform: [{ scale }] }]}>
        {children}
      </Animated.View>
    </Pressable>
  )
}

/** Round grey icon button used in the top bar. */
export function IconButton({ icon, onPress, label }: { icon: IconName; onPress: () => void; label: string }) {
  return (
    <Press
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="h-11 w-11 rounded-full bg-card items-center justify-center"
    >
      <Icon name={icon} />
    </Press>
  )
}

/**
 * Round action with a label under it, as in a banking app's quick actions.
 * `primary` is the ink one; at most one per row.
 */
export function ActionButton({
  icon,
  label,
  onPress,
  primary,
  disabled,
}: {
  icon: IconName
  label: string
  onPress: () => void
  primary?: boolean
  disabled?: boolean
}) {
  return (
    <Press
      onPress={onPress}
      disabled={disabled}
      static={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      className={`items-center gap-1.5 w-[72px] ${disabled ? 'opacity-35' : ''}`}
    >
      <View className={`h-[52px] w-[52px] rounded-full items-center justify-center ${primary ? 'bg-ink' : 'bg-card'}`}>
        <Icon name={icon} size={21} color={primary ? COLOR.paper : COLOR.ink} />
      </View>
      <T w={600} className="text-[12px]" numberOfLines={1}>
        {label}
      </T>
    </Press>
  )
}

/** Section title with an optional note or link on the right. */
export function SectionHead({ title, note }: { title: string; note?: string }) {
  return (
    <View className="flex-row justify-between items-baseline mt-3 mb-0.5 px-0.5">
      <T w={700} className="text-[17px] tracking-[-0.2px]">
        {title}
      </T>
      {note ? <T w={500} className="text-muted text-[13px]">{note}</T> : null}
    </View>
  )
}

/** Progress ring: Safe then Grow around the circle, the percent in the middle. */
export function ProgressRing({
  safe,
  grow,
  target,
  size = 46,
}: {
  safe: number
  grow: number
  target: number
  size?: number
}) {
  const stroke = 4
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const t = Math.max(target, safe + grow, 1)
  const sp = Math.min(1, safe / t)
  const gp = Math.min(1 - sp, grow / t)
  const pct = Math.round(((safe + grow) / Math.max(target, 1)) * 100)
  const mid = size / 2
  return (
    <View style={{ width: size, height: size }} className="items-center justify-center">
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={mid} cy={mid} r={r} fill="none" stroke={COLOR.card2} strokeWidth={stroke} />
        {sp > 0 ? (
          <Circle
            cx={mid}
            cy={mid}
            r={r}
            fill="none"
            stroke={COLOR.safe}
            strokeWidth={stroke}
            strokeDasharray={`${sp * c} ${c}`}
          />
        ) : null}
        {gp > 0 ? (
          <Circle
            cx={mid}
            cy={mid}
            r={r}
            fill="none"
            stroke={COLOR.grow}
            strokeWidth={stroke}
            strokeDasharray={`${gp * c} ${c}`}
            strokeDashoffset={-sp * c}
          />
        ) : null}
      </Svg>
      <T w={700} className="text-[11px]">
        {Math.min(pct, 999)}%
      </T>
    </View>
  )
}

/** A token's logo, or its first letter when there is none. */
export function TokenLogo({ uri, symbol, size = 38 }: { uri: string | null | undefined; symbol: string; size?: number }) {
  if (uri) return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2 }} />
  return (
    <View
      className="bg-card items-center justify-center"
      style={{ width: size, height: size, borderRadius: size / 2 }}
    >
      <T w={700}>{symbol.slice(0, 1).toUpperCase()}</T>
    </View>
  )
}

/** Risk as a small coloured dot and one word, for dense rows. */
export function RiskTag({ risk, full }: { risk: RiskLabel | null | undefined; full?: boolean }) {
  if (!risk) return null
  const m = RISK[risk]
  return (
    <View className="flex-row items-center gap-1">
      <View className="h-[5px] w-[5px] rounded-full" style={{ backgroundColor: m.color }} />
      <T w={600} className="text-[11.5px]" style={{ color: m.color }}>
        {full ? m.label : m.label.replace(' risk', '')}
      </T>
    </View>
  )
}

/* --------------------------------------------------------------- screen */

/**
 * Page frame: round back button, large title in the content, scroll area,
 * and a footer pinned above the safe area for the main action.
 */
export function Screen({
  children,
  title,
  subtitle,
  back,
  right,
  scroll = true,
  footer,
  onBack,
  refreshControl,
  tabs,
}: {
  children: ReactNode
  title?: string
  subtitle?: string
  back?: boolean
  right?: ReactNode
  scroll?: boolean
  footer?: ReactNode
  /** Override the back button, e.g. to go to the previous step of a form. */
  onBack?: () => void
  refreshControl?: React.ComponentProps<typeof ScrollView>['refreshControl']
  /** A tab page: the tab bar below already clears the bottom safe area. */
  tabs?: boolean
}) {
  const insets = useSafeAreaInsets()
  const bottom = tabs ? 0 : insets.bottom
  const goBack = () => (onBack ? onBack() : router.canGoBack() ? router.back() : router.replace('/'))
  const head = (
    <>
      {back || right ? (
        <View className="h-12 flex-row items-center justify-between mb-2">
          {back ? <IconButton icon="back" label="Back" onPress={goBack} /> : <View />}
          {right}
        </View>
      ) : null}
      {title ? (
        <View className="mb-5 gap-1">
          <T w={800} className="text-[30px] leading-[33px] tracking-[-0.9px]">
            {title}
          </T>
          {subtitle ? <T className="text-muted text-sm">{subtitle}</T> : null}
        </View>
      ) : null}
    </>
  )

  return (
    <View className="flex-1 bg-paper" style={{ paddingTop: insets.top + 8 }}>
      {scroll ? (
        <ScrollView
          className="flex-1"
          contentContainerClassName="px-5 pb-6"
          keyboardShouldPersistTaps="handled"
          refreshControl={refreshControl}
        >
          {head}
          <View className="gap-3">{children}</View>
        </ScrollView>
      ) : (
        <View className="flex-1 px-5">
          {head}
          <View className="flex-1 gap-3">{children}</View>
        </View>
      )}
      {footer ? (
        <View className="px-5 pt-3 gap-2.5 bg-paper" style={{ paddingBottom: bottom + 16 }}>
          {footer}
        </View>
      ) : (
        <View style={{ height: bottom }} />
      )}
    </View>
  )
}

/* -------------------------------------------------------------- surfaces */

export function Card({
  children,
  className = '',
  tone = 'card',
}: {
  children: ReactNode
  className?: string
  tone?: 'card' | 'safe' | 'grow' | 'ink'
}) {
  const bg = { card: 'bg-card', safe: 'bg-safe-soft', grow: 'bg-grow-soft', ink: 'bg-ink' }[tone]
  return <View className={`${bg} rounded-[28px] p-[18px] ${className}`}>{children}</View>
}

type ButtonKind = 'primary' | 'secondary' | 'danger' | 'ghost' | 'safe' | 'white'

export function Button({
  label,
  onPress,
  kind = 'primary',
  disabled,
  loading,
  sublabel,
  textColor,
}: {
  label: string
  onPress: () => void
  kind?: ButtonKind
  disabled?: boolean
  loading?: boolean
  sublabel?: string
  textColor?: string
}) {
  const styles: Record<ButtonKind, { box: string; text: string; spin: string }> = {
    primary: { box: 'bg-ink', text: 'text-paper', spin: COLOR.paper },
    safe: { box: 'bg-safe', text: 'text-paper', spin: COLOR.paper },
    secondary: { box: 'bg-card', text: 'text-ink', spin: COLOR.ink },
    danger: { box: 'bg-bad', text: 'text-paper', spin: COLOR.paper },
    ghost: { box: '', text: 'text-ink', spin: COLOR.ink },
    white: { box: 'bg-paper', text: 'text-ink', spin: COLOR.ink },
  }
  const s = styles[kind]
  const off = disabled || loading
  return (
    <Press
      onPress={onPress}
      disabled={off}
      static={off}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      className={`${kind === 'ghost' ? 'min-h-11' : 'min-h-14'} rounded-full px-6 py-2.5 items-center justify-center ${s.box} ${disabled && !loading ? 'opacity-40' : ''}`}
    >
      {loading ? (
        <ActivityIndicator color={s.spin} />
      ) : (
        <>
          <T
            w={kind === 'ghost' ? 500 : 600}
            className={`text-base ${s.text}`}
            style={textColor ? { color: textColor } : undefined}
          >
            {label}
          </T>
          {sublabel ? (
            <T className={`text-xs ${s.text} opacity-65`} style={textColor ? { color: textColor } : undefined}>
              {sublabel}
            </T>
          ) : null}
        </>
      )}
    </Press>
  )
}

/* ----------------------------------------------------------------- pills */

export const healthColors: Record<Health, { bg: string; text: string; color: string; label: string }> = {
  green: { bg: 'bg-good-soft', text: 'text-good', color: COLOR.good, label: 'On track' },
  amber: { bg: 'bg-grow-soft', text: 'text-grow-deep', color: COLOR.grow, label: 'Slipping' },
  red: { bg: 'bg-bad-soft', text: 'text-bad', color: COLOR.bad, label: 'Behind' },
}

function Pill({ bg, text, children }: { bg: string; text: string; children: ReactNode }) {
  return (
    <View className={`${bg} rounded-full px-2.5 py-1 self-start`}>
      <T w={600} className={`${text} text-xs`}>
        {children}
      </T>
    </View>
  )
}

export function HealthPill({ health, clinched }: { health: Health; clinched?: boolean }) {
  if (clinched)
    return (
      <Pill bg="bg-safe-soft" text="text-safe">
        Clinched
      </Pill>
    )
  const c = healthColors[health]
  return (
    <Pill bg={c.bg} text={c.text}>
      {c.label}
    </Pill>
  )
}

const RISK = {
  low: { bg: 'bg-good-soft', text: 'text-good', color: COLOR.good, label: 'Low risk' },
  medium: { bg: 'bg-grow-soft', text: 'text-grow-deep', color: COLOR.grow, label: 'Medium risk' },
  high: { bg: 'bg-bad-soft', text: 'text-bad', color: COLOR.bad, label: 'High risk' },
}

export function RiskPill({ risk }: { risk: RiskLabel | null | undefined }) {
  if (!risk) return null
  const m = RISK[risk]
  return (
    <Pill bg={m.bg} text={m.text}>
      {m.label}
    </Pill>
  )
}

/** Risk as a coloured dot and text, for list rows. */
export function RiskDot({ risk }: { risk: RiskLabel | null | undefined }) {
  if (!risk) return null
  const m = RISK[risk]
  return (
    <View className="flex-row items-center gap-1.5">
      <View className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: m.color }} />
      <T w={500} className="text-[13px]" style={{ color: m.color }}>
        {m.label}
      </T>
    </View>
  )
}

/** "+2.1%" in green or "−4.8%" in red. */
export function Change({ value, suffix = '' }: { value: number | null | undefined; suffix?: string }) {
  const s =
    value == null || !Number.isFinite(value)
      ? '—'
      : `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toFixed(1)}%`
  const color = value == null ? COLOR.faint : value >= 0 ? COLOR.good : COLOR.bad
  return (
    <T w={500} className="text-[13px]" style={{ color }}>
      {s}
      {suffix}
    </T>
  )
}

/* --------------------------------------------------------------- jar bar */

/**
 * One bar: Safe segment, then Grow, against the target. Never overflows.
 * When the split changes after mount (for example after Move to Safe), the
 * segments slide to the new split in 350ms instead of jumping.
 */
export function JarBar({
  safe,
  grow,
  target,
  height = 12,
  track = 'rgba(12,12,13,0.09)',
}: {
  safe: number
  grow: number
  target: number
  height?: number
  track?: string
}) {
  const t = Math.max(target, safe + grow, 1)
  const sp = Math.min(1, safe / t)
  const gp = Math.min(1 - sp, grow / t)
  const reduce = useReducedMotion()
  const [w, setW] = useState(0)
  const [aS] = useState(() => new Animated.Value(sp))
  const [aG] = useState(() => new Animated.Value(gp))
  const first = useRef(true)

  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (reduce) {
      aS.setValue(sp)
      aG.setValue(gp)
      return
    }
    Animated.parallel([
      Animated.timing(aS, { toValue: sp, duration: DUR.bar, easing: EASE_OUT, useNativeDriver: true }),
      Animated.timing(aG, { toValue: gp, duration: DUR.bar, easing: EASE_OUT, useNativeDriver: true }),
    ]).start()
  }, [sp, gp, reduce, aS, aG])

  return (
    <View
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      className="w-full rounded-full overflow-hidden"
      style={{ height, backgroundColor: track }}
      accessibilityLabel={`Safe ${Math.round(sp * 100)}%, Grow ${Math.round(gp * 100)}%`}
    >
      {w > 0 ? (
        <>
          <Animated.View
            className="absolute left-0 top-0 bottom-0 bg-safe"
            style={{ width: w, transformOrigin: 'left', transform: [{ scaleX: aS }] }}
          />
          <Animated.View
            className="absolute left-0 top-0 bottom-0 bg-grow"
            style={{
              width: w,
              transformOrigin: 'left',
              transform: [{ translateX: Animated.multiply(aS, w) }, { scaleX: aG }],
            }}
          />
        </>
      ) : null}
    </View>
  )
}

export function Legend() {
  return (
    <View className="flex-row gap-4">
      <View className="flex-row items-center gap-1.5">
        <View className="h-2 w-2 rounded-full bg-safe" />
        <T className="text-xs text-muted">Safe (USDC)</T>
      </View>
      <View className="flex-row items-center gap-1.5">
        <View className="h-2 w-2 rounded-full bg-grow" />
        <T className="text-xs text-muted">Grow</T>
      </View>
    </View>
  )
}

/* ----------------------------------------------------------------- notes */

/** Required wherever CoinGecko data is shown. */
export function CoinGeckoAttribution({ note, align = 'center' }: { note?: string; align?: 'center' | 'start' }) {
  return (
    <Pressable
      onPress={() => void openBrowserAsync('https://www.coingecko.com/en/api')}
      hitSlop={8}
      accessibilityRole="link"
      className={`py-2 ${align === 'center' ? 'items-center' : 'items-start'}`}
    >
      <T className="text-xs text-faint">
        {note ? `${note} · ` : ''}
        <T className="text-xs text-faint underline">Data provided by CoinGecko</T>
      </T>
    </Pressable>
  )
}

export function TestMoneyNote() {
  return (
    <View className="bg-grow-soft rounded-2xl px-3 py-2.5 flex-row items-center justify-center gap-2">
      <View className="h-1.5 w-1.5 rounded-full bg-grow" />
      <T w={500} className="text-grow-deep text-[13px]">
        Devnet test money. Not real USDC.
      </T>
    </View>
  )
}

export function ErrorText({ error }: { error: string | null | undefined }) {
  if (!error) return null
  return (
    <View className="bg-bad-soft rounded-2xl px-4 py-3 flex-row gap-2.5 items-start" accessibilityRole="alert">
      <Icon name="alert" size={18} color={COLOR.bad} />
      <T className="text-bad text-sm flex-1 leading-5">{error}</T>
    </View>
  )
}

/** An amber note, for warnings that don't block. */
export function WarnText({ children }: { children: ReactNode }) {
  return (
    <View className="bg-grow-soft rounded-2xl px-4 py-3">
      <T w={500} className="text-grow-deep text-sm leading-5">
        {children}
      </T>
    </View>
  )
}

/* ---------------------------------------------------------------- inputs */

export function Field({
  label,
  error,
  hint,
  ...props
}: TextInputProps & { label: string; error?: string | null; hint?: string }) {
  return (
    <View className="gap-2">
      <T w={600} className="text-sm">
        {label}
      </T>
      <TextInput
        placeholderTextColor={COLOR.faint}
        className={`min-h-14 rounded-2xl bg-card px-4 text-lg text-ink ${error ? 'border-2 border-bad' : ''}`}
        style={{ fontFamily: FONT[500] }}
        {...props}
      />
      {error ? <T className="text-bad text-sm">{error}</T> : hint ? <T className="text-muted text-xs">{hint}</T> : null}
    </View>
  )
}

/** A pill chip for picking one option. */
export function Chip({
  label,
  on,
  onPress,
  tone = 'ink',
  small,
}: {
  label: string
  on: boolean
  onPress: () => void
  tone?: 'ink' | 'grow'
  /** Compact chip, for filters above a list. */
  small?: boolean
}) {
  return (
    <Press
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      className={`${small ? 'px-3.5 py-[7px]' : 'px-4 py-2.5'} rounded-full ${on ? (tone === 'grow' ? 'bg-grow' : 'bg-ink') : 'bg-card'}`}
    >
      <T w={small ? 600 : 500} className={`${small ? 'text-[13px]' : 'text-sm'} ${on ? 'text-paper' : 'text-ink'}`}>
        {label}
      </T>
    </Press>
  )
}

/**
 * Fades content in and lifts it 8px (200ms ease-out), so a result replaces
 * the numbers in place instead of jumping. Reduced motion: fade only.
 */
export function Appear({
  children,
  delay = 0,
  className = '',
}: {
  children: ReactNode
  delay?: number
  className?: string
}) {
  const reduce = useReducedMotion()
  const [a] = useState(() => new Animated.Value(0))
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: DUR.swap, delay, easing: EASE_OUT, useNativeDriver: true }).start()
  }, [a, delay])
  const translateY = reduce ? 0 : a.interpolate({ inputRange: [0, 1], outputRange: [8, 0] })
  return (
    <Animated.View className={className} style={{ opacity: a, transform: [{ translateY }] }}>
      {children}
    </Animated.View>
  )
}

/** "After this move": the new split, with the old amounts crossed out. */
export function AfterCard({
  safeBefore,
  growBefore,
  safeAfter,
  growAfter,
  target,
}: {
  safeBefore: number
  growBefore: number
  safeAfter: number
  growAfter: number
  target: number
}) {
  const pctOfGoal = target > 0 ? Math.round(((safeAfter + growAfter) / target) * 100) : 0
  return (
    <Card className="gap-3">
      <View className="flex-row justify-between items-center">
        <Label>After this move</Label>
        <T className="text-muted text-[13px]">
          {pctOfGoal}% of {usd(target)}
        </T>
      </View>
      <JarBar safe={safeAfter} grow={growAfter} target={target} track="#ffffff" />
      <View className="flex-row">
        {[
          { k: 'Safe', after: safeAfter, before: safeBefore, cls: 'text-safe', color: COLOR.safe },
          { k: 'Grow', after: growAfter, before: growBefore, cls: 'text-grow', color: COLOR.grow },
        ].map((c, i) => (
          <View key={c.k} className={`flex-1 ${i ? 'pl-3.5 border-l border-card2' : 'pr-3'}`}>
            <View className="flex-row items-center gap-1.5">
              <View className="h-2 w-2 rounded-full" style={{ backgroundColor: c.color }} />
              <T w={600} className={`text-[13px] ${c.cls}`}>
                {c.k}
              </T>
            </View>
            <Money value={c.after} size={24} className={`${c.cls} mt-1`} />
            <T className="text-muted text-xs mt-0.5">
              was <T className="text-muted text-xs line-through">{usd(c.before, { cents: true })}</T>
            </T>
          </View>
        ))}
      </View>
    </Card>
  )
}

/* ---------------------------------------------------------------- states */

/**
 * A grey placeholder in the shape of the content that is on its way. It pulses
 * softly while the data loads; with reduced motion it stays still.
 */
export function Bone({
  w,
  h,
  r = 8,
  on = 'paper',
  className = '',
}: {
  w?: number | `${number}%`
  h: number
  r?: number
  /** `paper` for bones on the white page, `card` for bones inside a card. */
  on?: 'paper' | 'card'
  className?: string
}) {
  const reduce = useReducedMotion()
  const [a] = useState(() => new Animated.Value(1))
  useEffect(() => {
    if (reduce) {
      a.setValue(0.7)
      return
    }
    const ease = Easing.inOut(Easing.sin)
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(a, { toValue: 0.45, duration: 800, easing: ease, useNativeDriver: true }),
        Animated.timing(a, { toValue: 1, duration: 800, easing: ease, useNativeDriver: true }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [reduce, a])
  return (
    <Animated.View
      className={className}
      style={{
        width: w ?? '100%',
        height: h,
        borderRadius: r,
        backgroundColor: on === 'card' ? COLOR.card2 : COLOR.card,
        opacity: a,
      }}
    />
  )
}

/** Wraps a skeleton so screen readers hear one "Loading …" instead of empty shapes. */
function SkeletonGroup({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    <View
      className={className}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityState={{ busy: true }}
    >
      {children}
    </View>
  )
}

/** The goals list while it loads: two goal cards in their real shape. */
export function GoalListSkeleton() {
  return (
    <SkeletonGroup label="Loading your goals" className="gap-3">
      {[0, 1].map((i) => (
        <View key={i} className="bg-card rounded-[28px] px-[18px] py-4 gap-3">
          <View className="flex-row justify-between items-center">
            <Bone w="45%" h={18} on="card" />
            <Bone w={74} h={24} r={12} on="card" />
          </View>
          <View className="flex-row justify-between items-end">
            <Bone w="55%" h={34} r={10} on="card" />
            <Bone w={72} h={30} on="card" />
          </View>
          <Bone h={10} r={5} on="card" />
          <View className="flex-row justify-between">
            <Bone w={90} h={13} on="card" />
            <Bone w={40} h={13} on="card" />
          </View>
        </View>
      ))}
    </SkeletonGroup>
  )
}

/** One goal while it loads: title, the value card and the picks card. */
export function GoalSkeleton() {
  return (
    <SkeletonGroup label="Loading goal" className="gap-3 pt-2">
      <View className="gap-2 mb-1">
        <Bone w="60%" h={28} r={10} />
        <Bone w="45%" h={14} />
      </View>
      <View className="bg-card rounded-[28px] p-[18px] gap-3">
        <Bone w={80} h={11} on="card" />
        <Bone w="50%" h={44} r={12} on="card" />
        <Bone h={120} r={14} on="card" />
        <Bone h={10} r={5} on="card" />
      </View>
      <View className="bg-card rounded-[28px] p-[18px] gap-3">
        <Bone w="35%" h={16} on="card" />
        {[0, 1].map((i) => (
          <View key={i} className="flex-row items-center gap-3">
            <Bone w={36} h={36} r={18} on="card" />
            <View className="flex-1 gap-1.5">
              <Bone w="30%" h={14} on="card" />
              <Bone w="50%" h={12} on="card" />
            </View>
            <Bone w={56} h={14} on="card" />
          </View>
        ))}
      </View>
    </SkeletonGroup>
  )
}

/** Token rows while prices load, in the same shape as a token row. */
export function TokenListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <SkeletonGroup label="Loading tokens" className="gap-1">
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} className="flex-row items-center gap-3 py-2.5">
          <Bone w={42} h={42} r={21} />
          <View className="flex-1 gap-1.5">
            <Bone w="25%" h={15} />
            <Bone w="45%" h={12} />
          </View>
          <View className="items-end gap-1.5">
            <Bone w={64} h={15} />
            <Bone w={40} h={12} />
          </View>
        </View>
      ))}
    </SkeletonGroup>
  )
}

/** Activity rows while they load. */
export function ActivitySkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <SkeletonGroup label="Loading activity" className="gap-3">
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} className="bg-card rounded-[22px] px-4 py-3.5 gap-2">
          <View className="flex-row justify-between">
            <Bone w="35%" h={15} on="card" />
            <Bone w={64} h={11} on="card" />
          </View>
          <Bone w="70%" h={14} on="card" />
          <Bone w="40%" h={11} on="card" />
        </View>
      ))}
    </SkeletonGroup>
  )
}

export function Loading({ label }: { label?: string }) {
  return (
    <View className="py-16 items-center gap-3">
      <ActivityIndicator color={COLOR.ink} />
      {label ? <T className="text-muted">{label}</T> : null}
    </View>
  )
}

export function Row({
  left,
  right,
  sub,
  rightClass = '',
}: {
  left: string
  right: string
  sub?: string
  rightClass?: string
}) {
  return (
    <View className="flex-row justify-between items-center min-h-10 py-1.5">
      <View className="flex-1 pr-3">
        <T className="text-muted text-[15px]">{left}</T>
        {sub ? <T className="text-faint text-xs">{sub}</T> : null}
      </View>
      <T w={600} className={`text-[15px] ${rightClass}`}>
        {right}
      </T>
    </View>
  )
}

/** Thin divider inside a card, for rows only. */
export function Divider() {
  return <View className="h-px bg-card2 my-1" />
}

/**
 * Full-page error state: what happened, whether money is safe, and one way
 * forward. Used when a page can't load at all.
 */
export function ErrorState({
  kind = 'error',
  title,
  body,
  action,
  onAction,
  secondary,
  onSecondary,
}: {
  kind?: 'error' | 'offline' | 'missing'
  title?: string
  body?: string
  action?: string
  onAction?: () => void
  secondary?: string
  onSecondary?: () => void
}) {
  const preset = {
    error: {
      icon: 'alert' as const,
      title: 'Something went wrong.',
      body: 'Nothing was spent and your money is safe. Try again in a moment.',
    },
    offline: {
      icon: 'offline' as const,
      title: "Can't reach Clinch.",
      body: 'Your money is safe. Check your connection and try again shortly.',
    },
    missing: {
      icon: 'compass' as const,
      title: "This page isn't here.",
      body: 'The goal may have been closed, or the link is old.',
    },
  }[kind]
  return (
    <View className="flex-1 justify-center py-10">
      <View className="h-16 w-16 rounded-full bg-card items-center justify-center mb-7">
        <Icon name={preset.icon} size={28} />
      </View>
      <T w={800} className="text-[32px] leading-[34px] tracking-[-1px]">
        {title ?? preset.title}
      </T>
      <T className="text-muted text-base leading-6 mt-3">{body ?? preset.body}</T>
      <View className="gap-1 mt-8">
        {action && onAction ? <Button label={action} onPress={onAction} /> : null}
        {secondary && onSecondary ? <Button kind="ghost" label={secondary} onPress={onSecondary} /> : null}
      </View>
    </View>
  )
}

/** Picks the right error page for a failed query. */
export function QueryError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const code = (error as { code?: string; status?: number }).code
  const status = (error as { status?: number }).status
  if (code === 'offline') return <ErrorState kind="offline" action="Try again" onAction={onRetry} />
  if (status === 404)
    return <ErrorState kind="missing" action="Back to your goals" onAction={() => router.replace('/goals')} />
  return (
    <ErrorState
      body={error.message && error.message.length < 140 ? `${error.message} Your money is safe.` : undefined}
      action="Try again"
      onAction={onRetry}
      secondary="Back to your goals"
      onSecondary={() => router.replace('/goals')}
    />
  )
}
