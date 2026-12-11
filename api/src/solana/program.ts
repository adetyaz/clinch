/**
 * Clinch program client: instruction builders and account decoders.
 * Account order and argument layout match programs/clinch exactly
 * (Anchor: 8-byte discriminator, then Borsh). Checked against the IDL by
 * test/idl.test.ts.
 */
import { createHash } from 'node:crypto'
import {
  AccountRole,
  addDecoderSizePrefix,
  addEncoderSizePrefix,
  getAddressDecoder,
  getAddressEncoder,
  getArrayDecoder,
  getArrayEncoder,
  getBooleanDecoder,
  getBooleanEncoder,
  getBytesEncoder,
  getI64Decoder,
  getI64Encoder,
  getOptionEncoder,
  getStructDecoder,
  getStructEncoder,
  getU32Decoder,
  getU32Encoder,
  getU64Decoder,
  getU64Encoder,
  getU8Decoder,
  getU8Encoder,
  getUtf8Decoder,
  getUtf8Encoder,
  fixEncoderSize,
  type Address,
  type Decoder,
  type Encoder,
  type Instruction,
  type AccountMeta,
} from '@solana/kit'
import { ATA_PROGRAM, SYSTEM_PROGRAM, TOKEN_PROGRAM } from './pdas'

export const disc = (prefix: 'global' | 'account' | 'event', name: string) =>
  new Uint8Array(createHash('sha256').update(`${prefix}:${name}`).digest().subarray(0, 8))

const str: Encoder<string> = addEncoderSizePrefix(getUtf8Encoder(), getU32Encoder())
const strDec: Decoder<string> = addDecoderSizePrefix(getUtf8Decoder(), getU32Decoder())

function data<T extends object>(name: string, enc: Encoder<T>, args: T): Uint8Array {
  const body = enc.encode(args)
  const d = disc('global', name)
  const out = new Uint8Array(8 + body.length)
  out.set(d, 0)
  out.set(body, 8)
  return out
}

const ro = (address: Address): AccountMeta => ({ address, role: AccountRole.READONLY })
const w = (address: Address): AccountMeta => ({ address, role: AccountRole.WRITABLE })
const s = (address: Address): AccountMeta => ({ address, role: AccountRole.READONLY_SIGNER })
const sw = (address: Address): AccountMeta => ({ address, role: AccountRole.WRITABLE_SIGNER })

const ix = (programAddress: Address, accounts: AccountMeta[], bytes: Uint8Array): Instruction => ({
  programAddress,
  accounts,
  data: bytes,
})

// ------------------------------------------------------------------ instructions

export function initConfigIx(p: {
  program: Address
  admin: Address
  config: Address
  usdcMint: Address
  mintAuthority: Address
  priceAuthority: Address
  faucetAmount: bigint
  faucetCooldown: bigint
}) {
  const enc = getStructEncoder([
    ['priceAuthority', getAddressEncoder()],
    ['faucetAmount', getU64Encoder()],
    ['faucetCooldown', getI64Encoder()],
  ])
  return ix(
    p.program,
    [sw(p.admin), w(p.config), w(p.usdcMint), ro(p.mintAuthority), ro(TOKEN_PROGRAM), ro(SYSTEM_PROGRAM)],
    data('init_config', enc, p),
  )
}

export function updateConfigIx(p: {
  program: Address
  admin: Address
  config: Address
  priceAuthority?: Address
  faucetAmount?: bigint
  faucetCooldown?: bigint
}) {
  const enc = getStructEncoder([
    ['priceAuthority', getOptionEncoder(getAddressEncoder())],
    ['faucetAmount', getOptionEncoder(getU64Encoder())],
    ['faucetCooldown', getOptionEncoder(getI64Encoder())],
  ])
  return ix(
    p.program,
    [s(p.admin), w(p.config)],
    data('update_config', enc, {
      priceAuthority: p.priceAuthority ?? null,
      faucetAmount: p.faucetAmount ?? null,
      faucetCooldown: p.faucetCooldown ?? null,
    }),
  )
}

export function faucetIx(p: {
  program: Address
  user: Address
  payer: Address
  config: Address
  usdcMint: Address
  mintAuthority: Address
  userUsdc: Address
  faucetRecord: Address
}) {
  return ix(
    p.program,
    [
      s(p.user),
      sw(p.payer),
      ro(p.config),
      w(p.usdcMint),
      ro(p.mintAuthority),
      w(p.userUsdc),
      w(p.faucetRecord),
      ro(TOKEN_PROGRAM),
      ro(ATA_PROGRAM),
      ro(SYSTEM_PROGRAM),
    ],
    data('faucet', getStructEncoder([]), {}),
  )
}

export function registerMirrorIx(p: {
  program: Address
  priceAuthority: Address
  config: Address
  mirror: Address
  mirrorMint: Address
  mintAuthority: Address
  coingeckoId: string
  idHash: Uint8Array
  decimals: number
}) {
  const enc = getStructEncoder([
    ['coingeckoId', str],
    ['idHash', fixEncoderSize(getBytesEncoder(), 32)],
    ['decimals', getU8Encoder()],
  ])
  return ix(
    p.program,
    [sw(p.priceAuthority), ro(p.config), w(p.mirror), w(p.mirrorMint), ro(p.mintAuthority), ro(TOKEN_PROGRAM), ro(SYSTEM_PROGRAM)],
    data('register_mirror', enc, p),
  )
}

export function createGoalIx(p: {
  program: Address
  owner: Address
  payer: Address
  config: Address
  goal: Address
  usdcMint: Address
  safe: Address
  goalId: bigint
  name: string
  target: bigint
  deadline: bigint
  autoClinch: boolean
}) {
  const enc = getStructEncoder([
    ['goalId', getU64Encoder()],
    ['name', str],
    ['target', getU64Encoder()],
    ['deadline', getI64Encoder()],
    ['autoClinch', getBooleanEncoder()],
  ])
  return ix(
    p.program,
    [s(p.owner), sw(p.payer), ro(p.config), w(p.goal), ro(p.usdcMint), w(p.safe), ro(TOKEN_PROGRAM), ro(SYSTEM_PROGRAM)],
    data('create_goal', enc, p),
  )
}

export function depositIx(p: {
  program: Address
  owner: Address
  config: Address
  goal: Address
  usdcMint: Address
  ownerUsdc: Address
  safe: Address
  amount: bigint
}) {
  return ix(
    p.program,
    [s(p.owner), ro(p.config), w(p.goal), ro(p.usdcMint), w(p.ownerUsdc), w(p.safe), ro(TOKEN_PROGRAM)],
    data('deposit', getStructEncoder([['amount', getU64Encoder()]]), p),
  )
}

export function setAutoClinchIx(p: { program: Address; owner: Address; goal: Address; enabled: boolean }) {
  return ix(p.program, [s(p.owner), w(p.goal)], data('set_auto_clinch', getStructEncoder([['enabled', getBooleanEncoder()]]), p))
}

export function extendDeadlineIx(p: { program: Address; owner: Address; goal: Address; newDeadline: bigint }) {
  return ix(p.program, [s(p.owner), w(p.goal)], data('extend_deadline', getStructEncoder([['newDeadline', getI64Encoder()]]), p))
}

export type Side = 'buy' | 'sell'

export function rebalanceIx(p: {
  program: Address
  owner: Address
  priceAuthority: Address
  payer: Address
  config: Address
  goal: Address
  usdcMint: Address
  safe: Address
  mirror: Address
  mirrorMint: Address
  grow: Address
  mintAuthority: Address
  rentReceiver: Address
  side: Side
  amount: bigint
  price: bigint
  priceTs: bigint
}) {
  const enc = getStructEncoder([
    ['side', getU8Encoder()],
    ['amount', getU64Encoder()],
    ['price', getU64Encoder()],
    ['priceTs', getI64Encoder()],
  ])
  // payer and price authority are usually the same key; list both, the runtime dedupes.
  return ix(
    p.program,
    [
      s(p.owner),
      s(p.priceAuthority),
      sw(p.payer),
      ro(p.config),
      w(p.goal),
      w(p.usdcMint),
      w(p.safe),
      ro(p.mirror),
      w(p.mirrorMint),
      w(p.grow),
      ro(p.mintAuthority),
      w(p.rentReceiver),
      ro(TOKEN_PROGRAM),
      ro(SYSTEM_PROGRAM),
    ],
    data('rebalance', enc, { side: p.side === 'buy' ? 0 : 1, amount: p.amount, price: p.price, priceTs: p.priceTs }),
  )
}

export function clinchIx(p: {
  program: Address
  priceAuthority: Address
  owner: Address
  ownerSigns: boolean
  config: Address
  goal: Address
  usdcMint: Address
  safe: Address
  mintAuthority: Address
  rentReceiver: Address
  /** In sell order. */
  picks: { mirror: Address; mirrorMint: Address; grow: Address; price: bigint }[]
  priceTs: bigint
}) {
  const enc = getStructEncoder([
    ['prices', getArrayEncoder(getU64Encoder(), { size: getU32Encoder() })],
    ['priceTs', getI64Encoder()],
  ])
  return ix(
    p.program,
    [
      sw(p.priceAuthority),
      p.ownerSigns ? s(p.owner) : ro(p.owner),
      ro(p.config),
      w(p.goal),
      w(p.usdcMint),
      w(p.safe),
      ro(p.mintAuthority),
      w(p.rentReceiver),
      ro(TOKEN_PROGRAM),
      ...p.picks.flatMap((k) => [ro(k.mirror), w(k.mirrorMint), w(k.grow)]),
    ],
    data('clinch', enc, { prices: p.picks.map((k) => k.price), priceTs: p.priceTs }),
  )
}

export function withdrawIx(p: {
  program: Address
  owner: Address
  config: Address
  goal: Address
  usdcMint: Address
  safe: Address
  ownerUsdc: Address
  early: boolean
}) {
  return ix(
    p.program,
    [s(p.owner), ro(p.config), w(p.goal), ro(p.usdcMint), w(p.safe), w(p.ownerUsdc), ro(TOKEN_PROGRAM)],
    data('withdraw', getStructEncoder([['early', getBooleanEncoder()]]), p),
  )
}

export function closeGoalIx(p: { program: Address; owner: Address; goal: Address; safe: Address; rentReceiver: Address }) {
  return ix(p.program, [s(p.owner), w(p.goal), w(p.safe), w(p.rentReceiver), ro(TOKEN_PROGRAM)], data('close_goal', getStructEncoder([]), {}))
}

// ------------------------------------------------------------------ accounts

function withDisc<T>(name: string, dec: Decoder<T>) {
  const d = disc('account', name)
  return (bytes: Uint8Array): T => {
    for (let i = 0; i < 8; i++) if (bytes[i] !== d[i]) throw new Error(`Not a ${name} account`)
    return dec.decode(bytes, 8)
  }
}

export type GoalStatusOnchain = 'active' | 'clinched' | 'withdrawn'
const STATUS: GoalStatusOnchain[] = ['active', 'clinched', 'withdrawn']

export interface GoalAccount {
  owner: Address
  goalId: bigint
  name: string
  target: bigint
  deadline: bigint
  autoClinch: boolean
  status: GoalStatusOnchain
  picks: Address[]
  deposited: bigint
  withdrawn: bigint
  createdAt: bigint
  clinchedAt: bigint
  rentPayer: Address
  bump: number
}

const goalDec = getStructDecoder([
  ['owner', getAddressDecoder()],
  ['goalId', getU64Decoder()],
  ['name', strDec],
  ['target', getU64Decoder()],
  ['deadline', getI64Decoder()],
  ['autoClinch', getBooleanDecoder()],
  ['status', getU8Decoder()],
  ['picks', getArrayDecoder(getAddressDecoder(), { size: getU32Decoder() })],
  ['deposited', getU64Decoder()],
  ['withdrawn', getU64Decoder()],
  ['createdAt', getI64Decoder()],
  ['clinchedAt', getI64Decoder()],
  ['rentPayer', getAddressDecoder()],
  ['bump', getU8Decoder()],
])

export const decodeGoal = (bytes: Uint8Array): GoalAccount => {
  const raw = withDisc('Goal', goalDec)(bytes)
  return { ...raw, status: STATUS[raw.status] ?? 'active' }
}

export interface ConfigAccount {
  admin: Address
  priceAuthority: Address
  usdcMint: Address
  faucetAmount: bigint
  faucetCooldown: bigint
  bump: number
  usdcMintBump: number
  mintAuthorityBump: number
}

export const decodeConfig = withDisc(
  'Config',
  getStructDecoder([
    ['admin', getAddressDecoder()],
    ['priceAuthority', getAddressDecoder()],
    ['usdcMint', getAddressDecoder()],
    ['faucetAmount', getU64Decoder()],
    ['faucetCooldown', getI64Decoder()],
    ['bump', getU8Decoder()],
    ['usdcMintBump', getU8Decoder()],
    ['mintAuthorityBump', getU8Decoder()],
  ]),
) as (b: Uint8Array) => ConfigAccount

export interface MirrorAccount {
  coingeckoId: string
  idHash: Uint8Array
  mint: Address
  decimals: number
  bump: number
}

export const decodeMirror = withDisc(
  'Mirror',
  getStructDecoder([
    ['coingeckoId', strDec],
    ['idHash', getArrayDecoder(getU8Decoder(), { size: 32 })],
    ['mint', getAddressDecoder()],
    ['decimals', getU8Decoder()],
    ['bump', getU8Decoder()],
  ]),
) as unknown as (b: Uint8Array) => MirrorAccount

export const decodeFaucetRecord = withDisc(
  'FaucetRecord',
  getStructDecoder([
    ['user', getAddressDecoder()],
    ['lastClaim', getI64Decoder()],
    ['bump', getU8Decoder()],
  ]),
)

/** SPL token account: amount is at byte 64 (mint 32, owner 32). */
export function tokenAccountAmount(bytes: Uint8Array): bigint {
  return getU64Decoder().decode(bytes, 64)
}
