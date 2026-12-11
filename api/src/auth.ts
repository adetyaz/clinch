/**
 * Sign-In With Solana. The app asks for a nonce, the wallet signs a message
 * containing it (MWA sign-in or signMessage), the API verifies the Ed25519
 * signature and returns a session token.
 */
import { createPublicKey, randomBytes, verify } from 'node:crypto'
import bs58 from 'bs58'
import type { Context, Next } from 'hono'
import { jwtVerify, SignJWT } from 'jose'
import { sql } from './db'
import { env } from './env'

const NONCE_TTL_MS = 10 * 60_000
const SPKI_ED25519_PREFIX = Buffer.from('302a300506032b6570032100', 'hex')

export function verifyEd25519(message: Uint8Array, signature: Uint8Array, publicKey: Uint8Array): boolean {
  if (publicKey.length !== 32 || signature.length !== 64) return false
  try {
    const key = createPublicKey({ key: Buffer.concat([SPKI_ED25519_PREFIX, Buffer.from(publicKey)]), format: 'der', type: 'spki' })
    return verify(null, Buffer.from(message), key, Buffer.from(signature))
  } catch {
    return false
  }
}

export function isAddress(s: string): boolean {
  try {
    return bs58.decode(s).length === 32
  } catch {
    return false
  }
}

/** The exact text the wallet signs (SIWS-style). The app shows it as-is. */
export function siwsMessage(domain: string, wallet: string, nonce: string, issuedAt: string): string {
  return [
    `${domain} wants you to sign in with your Solana account:`,
    wallet,
    '',
    'Sign in to Clinch. This is free and sends nothing.',
    '',
    `Nonce: ${nonce}`,
    `Issued At: ${issuedAt}`,
  ].join('\n')
}

export async function createNonce(wallet: string) {
  const nonce = randomBytes(12).toString('hex')
  const issuedAt = new Date().toISOString()
  await sql()`insert into auth_nonces (nonce, wallet) values (${nonce}, ${wallet})`
  await sql()`delete from auth_nonces where created_at < now() - interval '1 hour'`
  return { nonce, issuedAt, domain: env().SIWS_DOMAIN, message: siwsMessage(env().SIWS_DOMAIN, wallet, nonce, issuedAt) }
}

/** Accepts base58 or base64 encodings for the signature and message. */
function decodeFlexible(s: string): Uint8Array {
  if (/^[1-9A-HJ-NP-Za-km-z]+$/.test(s)) {
    try {
      return bs58.decode(s)
    } catch {
      /* fall through */
    }
  }
  return new Uint8Array(Buffer.from(s, 'base64'))
}

export async function verifySignIn(input: { wallet: string; message: string; signature: string; messageEncoding?: 'utf8' | 'base64' }) {
  if (!isAddress(input.wallet)) return { ok: false as const, error: 'Bad wallet address' }
  const messageBytes = input.messageEncoding === 'base64' ? new Uint8Array(Buffer.from(input.message, 'base64')) : new TextEncoder().encode(input.message)
  const text = new TextDecoder().decode(messageBytes)

  const nonce = /Nonce: ([0-9a-f]+)/.exec(text)?.[1]
  if (!nonce) return { ok: false as const, error: 'Message has no nonce' }
  if (!text.includes(input.wallet)) return { ok: false as const, error: 'Message is for another wallet' }
  if (!text.startsWith(`${env().SIWS_DOMAIN} wants you to sign in`)) return { ok: false as const, error: 'Wrong domain' }

  const [row] = await sql()<{ wallet: string; created_at: Date }[]>`delete from auth_nonces where nonce = ${nonce} returning wallet, created_at`
  if (!row || row.wallet !== input.wallet) return { ok: false as const, error: 'Unknown or used nonce' }
  if (Date.now() - row.created_at.getTime() > NONCE_TTL_MS) return { ok: false as const, error: 'Sign-in expired' }

  const sig = decodeFlexible(input.signature)
  if (!verifyEd25519(messageBytes, sig, bs58.decode(input.wallet))) return { ok: false as const, error: 'Bad signature' }

  await sql()`insert into users (wallet) values (${input.wallet}) on conflict (wallet) do nothing`
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(input.wallet)
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(new TextEncoder().encode(env().JWT_SECRET))
  return { ok: true as const, token }
}

export type AuthEnv = { Variables: { wallet: string } }

/** Hono middleware: requires `Authorization: Bearer <token>`. */
export async function requireWallet(c: Context<AuthEnv>, next: Next) {
  const h = c.req.header('authorization')
  const token = h?.startsWith('Bearer ') ? h.slice(7) : null
  if (!token) return c.json({ error: 'Sign in first' }, 401)
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(env().JWT_SECRET))
    if (!payload.sub) throw new Error('no sub')
    c.set('wallet', payload.sub)
  } catch {
    return c.json({ error: 'Session expired. Sign in again.' }, 401)
  }
  await next()
}
