/** Your name, first-run state, and your Seeker ID (.skr name), looked up on mainnet. */
import { TldParser } from '@onsol/tldparser'
import { Connection, PublicKey } from '@solana/web3.js'
import { sql } from '../db'
import { env } from '../env'

export const NAME_MAX = 30

/** Trims and collapses spaces; empty means no name. */
export function cleanName(raw: string | null | undefined): string | null {
  const s = (raw ?? '').replace(/\s+/g, ' ').trim()
  return s ? s.slice(0, NAME_MAX) : null
}

/** "sam.skr" -> "sam"; anything else as is. */
export function nameFromSkr(domain: string): string {
  return domain.replace(/\.skr$/i, '')
}

export async function readProfile(wallet: string): Promise<{ name: string | null; onboarded: boolean }> {
  const [r] = await sql()<{ name: string | null; onboarded_at: Date | null }[]>`select name, onboarded_at from users where wallet = ${wallet}`
  return { name: r?.name ?? null, onboarded: !!r?.onboarded_at }
}

export async function saveProfile(wallet: string, p: { name?: string | null; onboarded?: boolean }): Promise<void> {
  await sql()`insert into users (wallet) values (${wallet}) on conflict (wallet) do nothing`
  if (p.name !== undefined) await sql()`update users set name = ${cleanName(p.name)} where wallet = ${wallet}`
  if (p.onboarded) await sql()`update users set onboarded_at = coalesce(onboarded_at, now()) where wallet = ${wallet}`
}

/** Seeker IDs live on mainnet even though Clinch runs on devnet. Helius keys work on both. */
function mainnetUrl(): string {
  const u = env().SOLANA_RPC_URL
  if (/devnet\.helius-rpc\.com/.test(u)) return u.replace('devnet.helius-rpc.com', 'mainnet.helius-rpc.com')
  return 'https://api.mainnet-beta.solana.com'
}

const cache = new Map<string, { at: number; value: string | null }>()
const TTL = 60 * 60 * 1000

/** The wallet's .skr name: its main name if that's a .skr, else the first by name. Null if none or on error. */
export async function seekerId(wallet: string): Promise<string | null> {
  const hit = cache.get(wallet)
  if (hit && Date.now() - hit.at < TTL) return hit.value
  let value: string | null = null
  try {
    const parser = new TldParser(new Connection(mainnetUrl(), 'confirmed'))
    const key = new PublicKey(wallet)
    const main = await parser.getMainDomain(key).catch(() => null)
    if (main && /^\.?skr$/i.test(String(main.tld))) value = `${main.domain}.skr`
    if (!value) {
      const all = (await parser.getParsedAllUserDomainsFromTld(key, 'skr')).map((d) => d.domain).sort()
      value = all[0] ?? null
    }
    if (value && !value.endsWith('.skr')) value = `${value}.skr`
  } catch {
    return null // don't cache failures
  }
  cache.set(wallet, { at: Date.now(), value })
  return value
}
