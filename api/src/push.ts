/** Expo push. Calm by default: one push per goal per 6 hours, except clinch and danger. */
import { Expo, type ExpoPushMessage } from 'expo-server-sdk'
import { sql } from './db'
import { env } from './env'

let expo: Expo | null = null
const client = () => (expo ??= new Expo({ accessToken: env().EXPO_ACCESS_TOKEN || undefined }))

export const PUSH_GAP_MS = 6 * 3_600_000

export type PushKind = 'on_track' | 'behind' | 'danger' | 'schedule' | 'hit_goal' | 'clinched' | 'clinch_failed'

/** Urgent kinds skip the 6-hour limit. */
export const URGENT: ReadonlySet<PushKind> = new Set(['danger', 'clinched', 'hit_goal', 'clinch_failed'])

export function canPush(kind: PushKind, lastPushAt: Date | null, now = new Date()): boolean {
  if (URGENT.has(kind)) return true
  if (kind === 'on_track') return false // on-track notes stay in the app
  return !lastPushAt || now.getTime() - lastPushAt.getTime() >= PUSH_GAP_MS
}

export async function lastPushAt(goalId: string): Promise<Date | null> {
  const [r] = await sql()<{ at: Date }[]>`select at from suggestions where goal_id = ${goalId} and pushed order by at desc limit 1`
  return r?.at ?? null
}

/** Send to a wallet's device. Returns true if Expo accepted it. */
export async function sendPush(wallet: string, title: string, body: string, data: Record<string, unknown>): Promise<boolean> {
  const [u] = await sql()<{ push_token: string | null }[]>`select push_token from users where wallet = ${wallet}`
  const token = u?.push_token
  if (!token || !Expo.isExpoPushToken(token)) return false
  const msg: ExpoPushMessage = { to: token, title, body, data, sound: 'default', priority: 'high', channelId: 'coach' }
  try {
    const [ticket] = await client().sendPushNotificationsAsync([msg])
    if (ticket?.status === 'error' && ticket.details?.error === 'DeviceNotRegistered') {
      await sql()`update users set push_token = null where wallet = ${wallet}`
    }
    return ticket?.status === 'ok'
  } catch (e) {
    console.warn('push failed', e)
    return false
  }
}
