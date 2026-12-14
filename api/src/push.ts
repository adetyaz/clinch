/**
 * Push through Firebase Cloud Messaging (HTTP v1), no Expo account needed.
 * Calm by default: one push per goal per 6 hours, except clinch and danger.
 */
import { importPKCS8, SignJWT } from 'jose'
import { sql } from './db'
import { env } from './env'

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

export interface ServiceAccount {
  project_id: string
  client_email: string
  private_key: string
}

/** The service account key, given as the JSON file's text or as base64 of it. Null if missing or unreadable. */
export function parseServiceAccount(raw: string | undefined): ServiceAccount | null {
  if (!raw?.trim()) return null
  try {
    const text = raw.trim().startsWith('{') ? raw : Buffer.from(raw.trim(), 'base64').toString('utf8')
    const j = JSON.parse(text) as Partial<ServiceAccount>
    if (!j.project_id || !j.client_email || !j.private_key) return null
    return { project_id: j.project_id, client_email: j.client_email, private_key: j.private_key }
  } catch {
    return null
  }
}

/**
 * A data-only message, the shape expo-notifications reads on Android: it shows the
 * notification itself (title, message, channelId) and passes `body` (JSON) to the tap handler.
 */
export function fcmMessage(token: string, title: string, body: string, data: Record<string, unknown>) {
  return {
    message: {
      token,
      data: { title, message: body, channelId: 'coach', body: JSON.stringify(data) },
      android: { priority: 'HIGH' as const },
    },
  }
}

/** Expo tokens from before the switch can't be reached through Firebase. */
export function isFcmToken(token: string | null | undefined): token is string {
  return !!token && token.length >= 20 && !token.startsWith('ExponentPushToken')
}

let account: ServiceAccount | null | undefined
let access: { token: string; until: number } | null = null

async function accessToken(sa: ServiceAccount): Promise<string> {
  if (access && Date.now() < access.until) return access.token
  const key = await importPKCS8(sa.private_key, 'RS256')
  const now = Math.floor(Date.now() / 1000)
  const assertion = await new SignJWT({ scope: 'https://www.googleapis.com/auth/firebase.messaging' })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
    .setIssuer(sa.client_email)
    .setAudience('https://oauth2.googleapis.com/token')
    .setIssuedAt(now)
    .setExpirationTime(now + 3600)
    .sign(key)
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
    signal: AbortSignal.timeout(10_000),
  })
  if (!res.ok) throw new Error(`Google token ${res.status}`)
  const j = (await res.json()) as { access_token: string; expires_in: number }
  access = { token: j.access_token, until: Date.now() + (j.expires_in - 120) * 1000 }
  return access.token
}

/** Send to a wallet's device. Returns true if Firebase accepted it. */
export async function sendPush(wallet: string, title: string, body: string, data: Record<string, unknown>): Promise<boolean> {
  if (account === undefined) {
    account = parseServiceAccount(env().FIREBASE_SERVICE_ACCOUNT)
    if (!account) console.warn('Push is off: FIREBASE_SERVICE_ACCOUNT is not set or not readable')
  }
  if (!account) return false
  const [u] = await sql()<{ push_token: string | null }[]>`select push_token from users where wallet = ${wallet}`
  const token = u?.push_token
  if (!isFcmToken(token)) return false
  try {
    const res = await fetch(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${await accessToken(account)}` },
      body: JSON.stringify(fcmMessage(token, title, body, data)),
      signal: AbortSignal.timeout(10_000),
    })
    if (res.ok) return true
    const err = (await res.json().catch(() => ({}))) as { error?: { status?: string; details?: { errorCode?: string }[] } }
    const code = err.error?.details?.find((d) => d.errorCode)?.errorCode ?? err.error?.status
    // The app was uninstalled or the token rotated: stop sending to it.
    if (res.status === 404 || code === 'UNREGISTERED') {
      await sql()`update users set push_token = null where wallet = ${wallet} and push_token = ${token}`
    } else {
      console.warn('push failed', res.status, code)
    }
    return false
  } catch (e) {
    console.warn('push failed', e instanceof Error ? e.message : e)
    return false
  }
}
