/**
 * One-time setup after deploying the program to devnet:
 * creates Config (price authority, faucet amount/cooldown) and the test USDC mint.
 *
 * Usage (from api/): pnpm setup:devnet [path/to/admin.json]
 * Default admin key: ../keys/admin.json. It needs ~0.05 devnet SOL.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  appendTransactionMessageInstructions,
  createKeyPairSignerFromBytes,
  createSolanaRpc,
  createTransactionMessage,
  getBase64EncodedWireTransaction,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
  type Address,
} from '@solana/kit'
import { configPda, mintAuthorityPda, usdcMintPda } from '../src/solana/pdas'
import { decodeConfig, initConfigIx } from '../src/solana/program'

const FAUCET_AMOUNT = 1_000n * 1_000_000n // 1,000 test USDC
const FAUCET_COOLDOWN = 60n * 60n // 1 hour

async function main() {
  const rpcUrl = process.env.SOLANA_RPC_URL ?? 'https://api.devnet.solana.com'
  const program = process.env.PROGRAM_ID as Address
  if (!program) throw new Error('Set PROGRAM_ID in api/.env')
  const paSecret = process.env.PRICE_AUTHORITY_SECRET
  if (!paSecret) throw new Error('Set PRICE_AUTHORITY_SECRET in api/.env')

  const adminPath = resolve(process.argv[2] ?? '../keys/admin.json')
  const admin = await createKeyPairSignerFromBytes(Uint8Array.from(JSON.parse(readFileSync(adminPath, 'utf8')) as number[]))
  const pa = await createKeyPairSignerFromBytes(Uint8Array.from(JSON.parse(paSecret) as number[]))
  const rpc = createSolanaRpc(rpcUrl)

  const config = await configPda(program)
  const existing = await rpc.getAccountInfo(config, { encoding: 'base64' }).send()
  if (existing.value) {
    const cfg = decodeConfig(new Uint8Array(Buffer.from(existing.value.data[0], 'base64')))
    console.log('Config already exists:')
    console.log({ ...cfg, faucetAmount: cfg.faucetAmount.toString(), faucetCooldown: cfg.faucetCooldown.toString() })
    if (cfg.priceAuthority !== pa.address) console.warn(`! Price authority on-chain (${cfg.priceAuthority}) differs from PRICE_AUTHORITY_SECRET (${pa.address})`)
    return
  }

  for (const [label, who] of [
    ['admin', admin.address],
    ['price authority', pa.address],
  ] as const) {
    const bal = await rpc.getBalance(who).send()
    console.log(`${label} ${who}: ${Number(bal.value) / 1e9} SOL`)
  }

  const ix = initConfigIx({
    program,
    admin: admin.address,
    config,
    usdcMint: await usdcMintPda(program),
    mintAuthority: await mintAuthorityPda(program),
    priceAuthority: pa.address,
    faucetAmount: FAUCET_AMOUNT,
    faucetCooldown: FAUCET_COOLDOWN,
  })
  const { value: blockhash } = await rpc.getLatestBlockhash().send()
  const tx = await signTransactionMessageWithSigners(
    pipe(
      createTransactionMessage({ version: 0 }),
      (m) => setTransactionMessageFeePayerSigner(admin, m),
      (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
      (m) => appendTransactionMessageInstructions([ix], m),
    ),
  )
  const sig = await rpc.sendTransaction(getBase64EncodedWireTransaction(tx), { encoding: 'base64' }).send()
  console.log(`init_config sent: https://explorer.solana.com/tx/${sig}?cluster=devnet`)
  for (let i = 0; i < 30; i++) {
    const { value } = await rpc.getSignatureStatuses([sig]).send()
    if (value[0]?.err) throw new Error(`init_config failed: ${JSON.stringify(value[0].err)}`)
    if (value[0]?.confirmationStatus === 'confirmed' || value[0]?.confirmationStatus === 'finalized') {
      console.log('Done. Test USDC mint:', await usdcMintPda(program))
      return
    }
    await new Promise((r) => setTimeout(r, 1000))
  }
  throw new Error('Timed out waiting for confirmation')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
