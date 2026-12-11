/**
 * Every money move: the API builds the transaction(s) and adds its own
 * signature (fee payer, and price authority for priced moves). The wallet
 * signs (Mobile Wallet Adapter), and the API sends and confirms.
 */
import { getBase64Decoder, getBase64Encoder, getTransactionDecoder, getTransactionEncoder, type Transaction } from '@solana/kit'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import * as Haptics from 'expo-haptics'
import { AppState } from 'react-native'
import { api, ApiError } from './api'
import type { BuildRequest, BuildResponse, SendResponse } from './api-types'

const b64enc = getBase64Encoder()
const b64dec = getBase64Decoder()
const txDec = getTransactionDecoder()
const txEnc = getTransactionEncoder()

export type TxPhase = 'idle' | 'building' | 'signing' | 'sending' | 'done' | 'error'

/** Android pauses network while the wallet is in front. Wait until we're back. */
function waitForForeground(): Promise<void> {
  if (AppState.currentState === 'active') return Promise.resolve()
  return new Promise((resolve) => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        sub.remove()
        resolve()
      }
    })
  })
}

export function friendlyTxError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e)
  if (/cancel|declin|reject|denied|not.?signed|-3\b/i.test(msg) && !(e instanceof ApiError)) return 'Nothing changed. You cancelled in your wallet.'
  if (/StalePrice|price changed|expired/i.test(msg)) return 'Price changed. Get a new quote and try again.'
  if (/FaucetCooldown/i.test(msg)) return 'You can claim test USDC again later.'
  if (/InsufficientSafe/i.test(msg)) return 'Not enough in Safe for that.'
  if (/WouldBreakClinch/i.test(msg)) return 'A clinched goal keeps its target in Safe.'
  if (/BelowTarget/i.test(msg)) return "The goal dipped below its target, so it wasn't clinched."
  if (e instanceof ApiError) return e.message
  if (/blockhash|timeout|429|busy/i.test(msg)) return 'Devnet is busy. Try again in a minute.'
  return msg.length > 140 ? 'Something went wrong. Nothing was spent.' : msg
}

/**
 * Build -> sign in wallet -> send. Returns the signatures.
 * `invalidate` lists query keys to refresh afterwards (also on failure: a tx may have landed).
 */
export function useTx(invalidate: unknown[][] = [['goals'], ['me'], ['activity']]) {
  const { signTransactions } = useMobileWallet()
  const qc = useQueryClient()

  return useMutation<SendResponse & { build: BuildResponse }, Error, BuildRequest>({
    mutationFn: async (req) => {
      const build = await api.build(req)
      const txs: Transaction[] = build.txs.map((t) => txDec.decode(b64enc.encode(t.tx)))

      const signed = await signTransactions(txs)
      await waitForForeground()

      if (Date.now() > build.expiresAt) {
        throw new ApiError('Price changed. Get a new quote and try again.', 409, 'expired')
      }
      const wire = signed.map((tx) => b64dec.decode(txEnc.encode(tx)))
      const sent = await api.send({ buildId: build.buildId, txs: wire })
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      return { ...sent, build }
    },
    onError: () => {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
    },
    onSettled: () => {
      for (const k of invalidate) void qc.invalidateQueries({ queryKey: k })
    },
  })
}
