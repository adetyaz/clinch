/** Mirror tokens: one devnet mint per CoinGecko ID, registered on first pick. */
import type { Address } from '@solana/kit'
import { sql } from '../db'
import { fetchAccounts, globals, sendAsAuthority, authority } from '../solana/chain'
import { idHash, mirrorMintPda, mirrorPda } from '../solana/pdas'
import { decodeMirror, registerMirrorIx } from '../solana/program'
import { mirrorDecimalsFor } from '../solana/units'

export interface MirrorInfo {
  coingeckoId: string
  mirror: Address
  mint: Address
  decimals: number
}

const byId = new Map<string, MirrorInfo>()
const byMint = new Map<string, MirrorInfo>()

function remember(m: MirrorInfo) {
  byId.set(m.coingeckoId, m)
  byMint.set(m.mint, m)
}

async function loadFromDb(where: { id?: string; mint?: string }): Promise<MirrorInfo | null> {
  const rows = where.id
    ? await sql()<{ coingecko_id: string; mirror_pda: string; mint: string; decimals: number }[]>`select * from mirrors where coingecko_id = ${where.id}`
    : await sql()<{ coingecko_id: string; mirror_pda: string; mint: string; decimals: number }[]>`select * from mirrors where mint = ${where.mint!}`
  const r = rows[0]
  if (!r) return null
  const m = { coingeckoId: r.coingecko_id, mirror: r.mirror_pda as Address, mint: r.mint as Address, decimals: r.decimals }
  remember(m)
  return m
}

export async function mirrorByMint(mint: string): Promise<MirrorInfo | null> {
  return byMint.get(mint) ?? (await loadFromDb({ mint }))
}

export async function mirrorById(id: string): Promise<MirrorInfo | null> {
  return byId.get(id) ?? (await loadFromDb({ id }))
}

const registering = new Map<string, Promise<MirrorInfo>>()

/** Returns the mirror for a CoinGecko ID, registering it on-chain if new. */
export function ensureMirror(coingeckoId: string, usdPrice: number): Promise<MirrorInfo> {
  const existing = registering.get(coingeckoId)
  if (existing) return existing
  const p = (async () => {
    const known = await mirrorById(coingeckoId)
    if (known) return known
    const g = await globals()
    const mirror = await mirrorPda(g.program, coingeckoId)
    const mint = await mirrorMintPda(g.program, coingeckoId)

    // It may exist on-chain already (e.g. DB was reset).
    const [acc] = await fetchAccounts([mirror])
    let decimals: number
    if (acc) {
      decimals = decodeMirror(acc).decimals
    } else {
      decimals = mirrorDecimalsFor(usdPrice)
      const pa = await authority()
      await sendAsAuthority([
        registerMirrorIx({
          program: g.program,
          priceAuthority: pa.address,
          config: g.config,
          mirror,
          mirrorMint: mint,
          mintAuthority: g.mintAuthority,
          coingeckoId,
          idHash: idHash(coingeckoId),
          decimals,
        }),
      ])
    }
    await sql()`insert into mirrors (coingecko_id, mirror_pda, mint, decimals)
      values (${coingeckoId}, ${mirror}, ${mint}, ${decimals}) on conflict (coingecko_id) do nothing`
    const m = { coingeckoId, mirror, mint, decimals }
    remember(m)
    return m
  })().finally(() => registering.delete(coingeckoId))
  registering.set(coingeckoId, p)
  return p
}
