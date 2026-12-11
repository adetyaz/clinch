/** PDA derivations. Seeds match programs/clinch/src/constants.rs. */
import { createHash } from 'node:crypto'
import { getAddressEncoder, getProgramDerivedAddress, getU64Encoder, type Address } from '@solana/kit'

const enc = new TextEncoder()
const addr = getAddressEncoder()
const u64 = getU64Encoder()

export const TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA' as Address
export const ATA_PROGRAM = 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL' as Address
export const SYSTEM_PROGRAM = '11111111111111111111111111111111' as Address

export const idHash = (coingeckoId: string) => new Uint8Array(createHash('sha256').update(coingeckoId).digest())

async function pda(programId: Address, seeds: (Uint8Array | string)[]) {
  const [a] = await getProgramDerivedAddress({
    programAddress: programId,
    seeds: seeds.map((s) => (typeof s === 'string' ? enc.encode(s) : s)),
  })
  return a
}

export const configPda = (p: Address) => pda(p, ['config'])
export const usdcMintPda = (p: Address) => pda(p, ['usdc'])
export const mintAuthorityPda = (p: Address) => pda(p, ['mint_authority'])
export const mirrorPda = (p: Address, coingeckoId: string) => pda(p, ['mirror', idHash(coingeckoId)])
export const mirrorMintPda = (p: Address, coingeckoId: string) => pda(p, ['mirror_mint', idHash(coingeckoId)])
export const goalPda = (p: Address, owner: Address, goalId: bigint) =>
  pda(p, ['goal', addr.encode(owner) as Uint8Array, u64.encode(goalId) as Uint8Array])
export const safePda = (p: Address, goal: Address) => pda(p, ['safe', addr.encode(goal) as Uint8Array])
export const growPda = (p: Address, goal: Address, mirrorMint: Address) =>
  pda(p, ['grow', addr.encode(goal) as Uint8Array, addr.encode(mirrorMint) as Uint8Array])
export const faucetPda = (p: Address, user: Address) => pda(p, ['faucet', addr.encode(user) as Uint8Array])

export async function ataAddress(owner: Address, mint: Address) {
  const [a] = await getProgramDerivedAddress({
    programAddress: ATA_PROGRAM,
    seeds: [addr.encode(owner), addr.encode(TOKEN_PROGRAM), addr.encode(mint)],
  })
  return a
}
