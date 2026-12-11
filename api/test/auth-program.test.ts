import { generateKeyPairSync, sign } from 'node:crypto'
import bs58 from 'bs58'
import { describe, expect, it } from 'vitest'
import { isAddress, siwsMessage, verifyEd25519 } from '../src/auth'
import { createGoalIx, decodeGoal, disc, rebalanceIx } from '../src/solana/program'
import type { Address } from '@solana/kit'

function keypair() {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  const raw = new Uint8Array(publicKey.export({ format: 'der', type: 'spki' }).subarray(-32))
  return { raw, privateKey, address: bs58.encode(raw) }
}

describe('sign-in signature check', () => {
  it('accepts a real Ed25519 signature and rejects tampering', () => {
    const k = keypair()
    const msg = new TextEncoder().encode(siwsMessage('clinch.app', k.address, 'abc123', '2026-12-11T00:00:00Z'))
    const sig = new Uint8Array(sign(null, msg, k.privateKey))
    expect(verifyEd25519(msg, sig, k.raw)).toBe(true)
    const bad = msg.slice()
    bad[0] = bad[0]! ^ 1
    expect(verifyEd25519(bad, sig, k.raw)).toBe(false)
    expect(verifyEd25519(msg, sig, keypair().raw)).toBe(false)
  })

  it('validates addresses', () => {
    expect(isAddress(keypair().address)).toBe(true)
    expect(isAddress('not-an-address')).toBe(false)
  })
})

const A = (n: number) => bs58.encode(new Uint8Array(32).fill(n)) as Address

describe('program encoding', () => {
  it('uses Anchor discriminators', () => {
    // sha256("global:create_goal")[..8]
    expect(Buffer.from(disc('global', 'create_goal')).toString('hex')).toHaveLength(16)
    const ix = createGoalIx({
      program: A(1),
      owner: A(2),
      payer: A(3),
      config: A(4),
      goal: A(5),
      usdcMint: A(6),
      safe: A(7),
      goalId: 42n,
      name: 'Trip',
      target: 5_000_000_000n,
      deadline: 1_800_000_000n,
      autoClinch: true,
    })
    const d = ix.data as Uint8Array
    expect(Buffer.from(d.subarray(0, 8))).toEqual(Buffer.from(disc('global', 'create_goal')))
    // goal_id u64 LE
    expect(Buffer.from(d.subarray(8, 16)).readBigUInt64LE()).toBe(42n)
    // name: u32 len + utf8
    expect(Buffer.from(d.subarray(16, 20)).readUInt32LE()).toBe(4)
    expect(Buffer.from(d.subarray(20, 24)).toString()).toBe('Trip')
    expect(d[d.length - 1]).toBe(1) // auto_clinch
    expect(ix.accounts?.map((a) => a.role)).toEqual([2, 3, 0, 1, 0, 1, 0, 0]) // signer, signer+writable, ro, w, ro, w, ro, ro
  })

  it('rebalance encodes side, amount, price, timestamp', () => {
    const ix = rebalanceIx({
      program: A(1),
      owner: A(2),
      priceAuthority: A(3),
      payer: A(3),
      config: A(4),
      goal: A(5),
      usdcMint: A(6),
      safe: A(7),
      mirror: A(8),
      mirrorMint: A(9),
      grow: A(10),
      mintAuthority: A(11),
      rentReceiver: A(3),
      side: 'sell',
      amount: 7n,
      price: 9n,
      priceTs: 11n,
    })
    const d = Buffer.from(ix.data as Uint8Array)
    expect(d[8]).toBe(1)
    expect(d.readBigUInt64LE(9)).toBe(7n)
    expect(d.readBigUInt64LE(17)).toBe(9n)
    expect(d.readBigInt64LE(25)).toBe(11n)
    expect(ix.accounts).toHaveLength(14)
  })

  it('decodes a Goal account', () => {
    const name = Buffer.from('Zanzibar')
    const parts = [
      Buffer.from(disc('account', 'Goal')),
      Buffer.alloc(32, 2), // owner
      u64(7n),
      u32(name.length),
      name,
      u64(5_000_000_000n),
      i64(1_800_000_000n),
      Buffer.from([1]), // auto
      Buffer.from([1]), // status clinched
      u32(1),
      Buffer.alloc(32, 9), // one pick
      u64(4_000_000_000n),
      u64(0n),
      i64(1_700_000_000n),
      i64(1_750_000_000n),
      Buffer.alloc(32, 3),
      Buffer.from([254]),
    ]
    const g = decodeGoal(new Uint8Array(Buffer.concat(parts)))
    expect(g.name).toBe('Zanzibar')
    expect(g.status).toBe('clinched')
    expect(g.picks).toHaveLength(1)
    expect(g.target).toBe(5_000_000_000n)
    expect(g.bump).toBe(254)
  })
})

function u64(n: bigint) {
  const b = Buffer.alloc(8)
  b.writeBigUInt64LE(n)
  return b
}
function i64(n: bigint) {
  const b = Buffer.alloc(8)
  b.writeBigInt64LE(n)
  return b
}
function u32(n: number) {
  const b = Buffer.alloc(4)
  b.writeUInt32LE(n)
  return b
}
