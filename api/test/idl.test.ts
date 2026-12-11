/**
 * The API builds program instructions by hand (src/solana/program.ts).
 * This checks every builder against the IDL that `anchor build` generates:
 * discriminator, account count, account order (writable/signer flags) and account layouts.
 */
import { readFileSync } from 'node:fs'
import bs58 from 'bs58'
import { AccountRole, type Address, type Instruction } from '@solana/kit'
import { describe, expect, it } from 'vitest'
import * as P from '../src/solana/program'

interface IdlIx {
  name: string
  discriminator: number[]
  accounts: { name: string; writable?: boolean; signer?: boolean }[]
  args: { name: string; type: unknown }[]
}
interface Idl {
  address: string
  instructions: IdlIx[]
  accounts: { name: string; discriminator: number[] }[]
  types: { name: string; type: { kind: string; fields?: { name: string; type: unknown }[] } }[]
}

const idl = JSON.parse(readFileSync(new URL('../../app/anchor/target/idl/clinch.json', import.meta.url), 'utf8')) as Idl

let n = 0
const A = () => bs58.encode(new Uint8Array(32).fill(++n)) as Address
const any = () => ({
  program: A(),
  admin: A(),
  owner: A(),
  payer: A(),
  user: A(),
  priceAuthority: A(),
  config: A(),
  usdcMint: A(),
  mintAuthority: A(),
  userUsdc: A(),
  ownerUsdc: A(),
  faucetRecord: A(),
  mirror: A(),
  mirrorMint: A(),
  goal: A(),
  safe: A(),
  grow: A(),
  rentReceiver: A(),
})

const built: Record<string, Instruction> = (() => {
  const a = any()
  return {
    init_config: P.initConfigIx({ ...a, faucetAmount: 1n, faucetCooldown: 2n }),
    update_config: P.updateConfigIx({ ...a, faucetAmount: 1n }),
    faucet: P.faucetIx(a),
    register_mirror: P.registerMirrorIx({ ...a, coingeckoId: 'bitcoin', idHash: new Uint8Array(32), decimals: 6 }),
    create_goal: P.createGoalIx({ ...a, goalId: 1n, name: 'Trip', target: 10_000_000n, deadline: 2n, autoClinch: true }),
    deposit: P.depositIx({ ...a, amount: 1n }),
    set_auto_clinch: P.setAutoClinchIx({ ...a, enabled: true }),
    extend_deadline: P.extendDeadlineIx({ ...a, newDeadline: 3n }),
    rebalance: P.rebalanceIx({ ...a, side: 'buy', amount: 1n, price: 2n, priceTs: 3n }),
    clinch: P.clinchIx({ ...a, ownerSigns: false, picks: [], priceTs: 3n }),
    withdraw: P.withdrawIx({ ...a, early: false }),
    close_goal: P.closeGoalIx(a),
  }
})()

const isWritable = (r: AccountRole) => r === AccountRole.WRITABLE || r === AccountRole.WRITABLE_SIGNER
const isSigner = (r: AccountRole) => r === AccountRole.READONLY_SIGNER || r === AccountRole.WRITABLE_SIGNER

describe('hand-written instruction builders match the IDL', () => {
  it('targets the deployed program ID', () => {
    expect(idl.address).toBe('7k6ePvH6AFNQbBmrtKhF9SW8K52MUjRf1Q2G5pDxVhBn')
  })

  it('covers every instruction in the IDL', () => {
    expect(Object.keys(built).sort()).toEqual(idl.instructions.map((i) => i.name).sort())
  })

  for (const ixDef of idl.instructions) {
    it(`${ixDef.name}: discriminator and accounts`, () => {
      const ix = built[ixDef.name]!
      const data = ix.data as Uint8Array
      expect([...data.subarray(0, 8)]).toEqual(ixDef.discriminator)
      const metas = ix.accounts ?? []
      expect(metas.length).toBe(ixDef.accounts.length)
      ixDef.accounts.forEach((def, i) => {
        const role = metas[i]!.role
        expect({ name: def.name, writable: isWritable(role), signer: isSigner(role) }).toEqual({
          name: def.name,
          writable: !!def.writable,
          signer: !!def.signer,
        })
      })
    })
  }

  it('account discriminators match', () => {
    for (const a of idl.accounts) expect([...P.disc('account', a.name)]).toEqual(a.discriminator)
  })

  it('account field order matches the decoders', () => {
    const fields = (name: string) => idl.types.find((t) => t.name === name)!.type.fields!.map((f) => f.name)
    expect(fields('Goal')).toEqual([
      'owner', 'goal_id', 'name', 'target', 'deadline', 'auto_clinch', 'status', 'picks',
      'deposited', 'withdrawn', 'created_at', 'clinched_at', 'rent_payer', 'bump',
    ])
    expect(fields('Config')).toEqual([
      'admin', 'price_authority', 'usdc_mint', 'faucet_amount', 'faucet_cooldown', 'bump', 'usdc_mint_bump', 'mint_authority_bump',
    ])
    expect(fields('Mirror')).toEqual(['coingecko_id', 'id_hash', 'mint', 'decimals', 'bump'])
    expect(fields('FaucetRecord')).toEqual(['user', 'last_claim', 'bump'])
  })

  it('argument order matches the encoders', () => {
    const args = (name: string) => idl.instructions.find((i) => i.name === name)!.args.map((a) => a.name)
    expect(args('init_config')).toEqual(['price_authority', 'faucet_amount', 'faucet_cooldown'])
    expect(args('update_config')).toEqual(['price_authority', 'faucet_amount', 'faucet_cooldown'])
    expect(args('register_mirror')).toEqual(['coingecko_id', 'id_hash', 'decimals'])
    expect(args('create_goal')).toEqual(['goal_id', 'name', 'target', 'deadline', 'auto_clinch'])
    expect(args('rebalance')).toEqual(['side', 'amount', 'price', 'price_ts'])
    expect(args('clinch')).toEqual(['prices', 'price_ts'])
    expect(args('withdraw')).toEqual(['early'])
  })

  it('a decoded Goal round-trips a real layout', () => {
    // Build Goal bytes field by field the way Borsh lays them out.
    const parts: number[] = [...P.disc('account', 'Goal')]
    const owner = new Uint8Array(32).fill(7)
    const u64 = (v: bigint) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(v); return [...b] }
    const i64 = (v: bigint) => { const b = Buffer.alloc(8); b.writeBigInt64LE(v); return [...b] }
    const u32 = (v: number) => { const b = Buffer.alloc(4); b.writeUInt32LE(v); return [...b] }
    parts.push(...owner, ...u64(9n), ...u32(4), ...Buffer.from('Trip'), ...u64(5_000_000_000n), ...i64(1_800_000_000n), 1, 1)
    parts.push(...u32(1), ...new Uint8Array(32).fill(3), ...u64(100n), ...u64(0n), ...i64(1n), ...i64(2n), ...new Uint8Array(32).fill(4), 254)
    const g = P.decodeGoal(new Uint8Array(parts))
    expect(g.goalId).toBe(9n)
    expect(g.name).toBe('Trip')
    expect(g.target).toBe(5_000_000_000n)
    expect(g.status).toBe('clinched')
    expect(g.picks).toHaveLength(1)
    expect(g.deposited).toBe(100n)
    expect(g.clinchedAt).toBe(2n)
    expect(g.bump).toBe(254)
  })
})
