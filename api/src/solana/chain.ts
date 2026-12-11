/** RPC, the backend signer, account reads, and building / sending transactions. */
import { createHash, randomUUID } from 'node:crypto'
import {
  appendTransactionMessageInstructions,
  createKeyPairSignerFromBytes,
  createSolanaRpc,
  createTransactionMessage,
  getBase64Decoder,
  getBase64EncodedWireTransaction,
  getBase64Encoder,
  getSignatureFromTransaction,
  getTransactionDecoder,
  partiallySignTransactionMessageWithSigners,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  type Address,
  type Base64EncodedWireTransaction,
  type Instruction,
  type KeyPairSigner,
  type Signature,
  type Transaction,
} from '@solana/kit'
import { getSetComputeUnitLimitInstruction } from '@solana-program/compute-budget'
import { env } from '../env'
import { configPda, mintAuthorityPda, usdcMintPda } from './pdas'
import { decodeConfig, type ConfigAccount } from './program'

let rpcClient: ReturnType<typeof createSolanaRpc> | null = null
export const rpc = () => (rpcClient ??= createSolanaRpc(env().SOLANA_RPC_URL))

export const programId = () => env().PROGRAM_ID as Address

let signerP: Promise<KeyPairSigner> | null = null
/** Price authority. Also the fee payer and rent payer for user transactions. */
export const authority = () => (signerP ??= createKeyPairSignerFromBytes(Uint8Array.from(JSON.parse(env().PRICE_AUTHORITY_SECRET) as number[])))

export interface Globals {
  program: Address
  config: Address
  usdcMint: Address
  mintAuthority: Address
}

let globalsP: Promise<Globals> | null = null
export function globals(): Promise<Globals> {
  return (globalsP ??= (async () => {
    const program = programId()
    return {
      program,
      config: await configPda(program),
      usdcMint: await usdcMintPda(program),
      mintAuthority: await mintAuthorityPda(program),
    }
  })())
}

export async function readConfig(): Promise<ConfigAccount | null> {
  const g = await globals()
  const [a] = await fetchAccounts([g.config])
  return a ? decodeConfig(a) : null
}

/** getMultipleAccounts in chunks of 100. Null for missing accounts. */
export async function fetchAccounts(addresses: Address[]): Promise<(Uint8Array | null)[]> {
  const out: (Uint8Array | null)[] = []
  const b64 = getBase64Encoder()
  for (let i = 0; i < addresses.length; i += 100) {
    const chunk = addresses.slice(i, i + 100)
    const { value } = await rpc().getMultipleAccounts(chunk, { encoding: 'base64', commitment: 'confirmed' }).send()
    for (const acc of value) out.push(acc ? new Uint8Array(b64.encode(acc.data[0])) : null)
  }
  return out
}

// ------------------------------------------------------------------ building

export interface Built {
  base64: Base64EncodedWireTransaction
  messageHash: string
  description: string
}

const hashMessage = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')

/**
 * Compile with the backend as fee payer and sign with every backend-held
 * signer (fee payer / price authority). The wallet adds the owner's signature.
 */
export async function buildPartial(instructions: Instruction[], description: string, opts: { computeUnits?: number } = {}): Promise<Built> {
  const payer = await authority()
  const { value: blockhash } = await rpc().getLatestBlockhash({ commitment: 'confirmed' }).send()
  const all = opts.computeUnits ? [getSetComputeUnitLimitInstruction({ units: opts.computeUnits }), ...instructions] : instructions
  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(payer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
    (m) => appendTransactionMessageInstructions(all, m),
  )
  const tx = await partiallySignTransactionMessageWithSigners(message)
  return {
    base64: getBase64EncodedWireTransaction(tx),
    messageHash: hashMessage(new Uint8Array(tx.messageBytes)),
    description,
  }
}

/** Backend-only transaction (e.g. register_mirror, auto-clinch): build, sign, send, confirm. */
export async function sendAsAuthority(instructions: Instruction[], opts: { computeUnits?: number } = {}): Promise<Signature> {
  const built = await buildPartial(instructions, 'backend', opts)
  return sendWire(built.base64)
}

// ------------------------------------------------------------------ simulating

export interface SimResult {
  ok: boolean
  /** Raw runtime error, e.g. {"InstructionError":[1,{"Custom":6017}]} or "InsufficientFundsForFee". */
  err: string | null
  logs: string[]
}

/**
 * Dry-run a partly signed transaction before the wallet sees it, so a move that
 * would fail on-chain is reported up front instead of after the user signs.
 * Signatures aren't checked (the owner hasn't signed yet).
 */
export async function simulate(base64: Base64EncodedWireTransaction): Promise<SimResult> {
  const { value } = await rpc()
    .simulateTransaction(base64, { encoding: 'base64', sigVerify: false, replaceRecentBlockhash: false, commitment: 'confirmed' })
    .send()
  const err = value.err ? JSON.stringify(value.err, (_, v) => (typeof v === 'bigint' ? v.toString() : v)) : null
  return { ok: !err, err, logs: [...(value.logs ?? [])] }
}

// ------------------------------------------------------------------ sending

const txDecoder = getTransactionDecoder()

export function decodeWire(base64: string): Transaction {
  return txDecoder.decode(getBase64Encoder().encode(base64))
}

/**
 * Takes a wallet-signed transaction that we built. Re-attaches our signature
 * if the wallet dropped it (some wallets do), then returns the wire form.
 */
export async function finalizeUserTx(base64: string, expectedHash: string): Promise<Base64EncodedWireTransaction> {
  const tx = decodeWire(base64)
  if (hashMessage(new Uint8Array(tx.messageBytes)) !== expectedHash) {
    throw new Error('Transaction was changed after it was built')
  }
  const me = await authority()
  let signatures = tx.signatures
  if (!signatures[me.address]) {
    const [mine] = await me.signTransactions([tx as Parameters<typeof me.signTransactions>[0][number]])
    signatures = { ...signatures, ...mine }
  }
  const missing = Object.entries(signatures).filter(([, s]) => !s)
  if (missing.length) throw new Error('The wallet did not sign')
  const full = { ...tx, signatures } as Transaction
  return getBase64EncodedWireTransaction(full as Parameters<typeof getBase64EncodedWireTransaction>[0])
}

export async function sendWire(wire: Base64EncodedWireTransaction, timeoutMs = 60_000): Promise<Signature> {
  const tx = decodeWire(wire)
  const sig = getSignatureFromTransaction(tx as Parameters<typeof getSignatureFromTransaction>[0])
  await rpc().sendTransaction(wire, { encoding: 'base64', preflightCommitment: 'confirmed', maxRetries: 3n }).send()
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    const { value } = await rpc().getSignatureStatuses([sig]).send()
    const st = value[0]
    if (st?.err) throw new ChainTxError(sig, JSON.stringify(st.err, (_, v) => (typeof v === 'bigint' ? v.toString() : v)))
    if (st && (st.confirmationStatus === 'confirmed' || st.confirmationStatus === 'finalized')) return sig
    await new Promise((r) => setTimeout(r, 800))
  }
  throw new ChainTxError(sig, 'Timed out waiting for confirmation')
}

export class ChainTxError extends Error {
  constructor(
    readonly signature: string,
    message: string,
  ) {
    super(message)
  }
}

/** Map program error codes (custom 6000+) to their names, for friendly messages. */
const ERROR_NAMES = [
  'MathOverflow',
  'ZeroPrice',
  'StalePrice',
  'FuturePrice',
  'WrongPriceAuthority',
  'NotOwner',
  'OwnerSignatureRequired',
  'FaucetCooldown',
  'InvalidName',
  'InvalidCoingeckoId',
  'CoingeckoIdHashMismatch',
  'InvalidDecimals',
  'TargetTooSmall',
  'DeadlineInPast',
  'DeadlineNotLater',
  'ZeroAmount',
  'AmountTooSmall',
  'InsufficientSafe',
  'InsufficientGrow',
  'WouldBreakClinch',
  'TooManyPicks',
  'NotAPick',
  'GoalNotActive',
  'GoalWithdrawn',
  'BelowTarget',
  'PicksMismatch',
  'InvalidAccount',
  'DeadlineNotReached',
  'GrowNotEmpty',
  'NotWithdrawn',
  'SafeNotEmpty',
]

export function programErrorName(message: string): string | null {
  const m = /"Custom":(\d+)/.exec(message) ?? /custom program error: 0x([0-9a-f]+)/i.exec(message)
  if (!m) return null
  const code = m[0].includes('0x') ? parseInt(m[1]!, 16) : Number(m[1])
  return ERROR_NAMES[code - 6000] ?? null
}

export const explorerTx = (sig: string) => `https://explorer.solana.com/tx/${sig}?cluster=devnet`
export const explorerAddress = (a: string) => `https://explorer.solana.com/address/${a}?cluster=devnet`

export const newBuildId = () => randomUUID()
export const b64ToBytes = (s: string) => new Uint8Array(getBase64Encoder().encode(s))
export const bytesToB64 = (b: Uint8Array) => getBase64Decoder().decode(b)
