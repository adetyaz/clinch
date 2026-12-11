/**
 * Wallet session: connect with Mobile Wallet Adapter, then Sign-In With Solana
 * (a free message signature) to get an API session token.
 */
import { getBase58Decoder } from '@solana/kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import * as SecureStore from 'expo-secure-store'
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, setApiToken, setOnUnauthorized } from './api'

const key = (wallet: string) => `clinch.session.${wallet}`

interface SessionValue {
  wallet: string | null
  signedIn: boolean
  /** True while restoring a saved session on launch. */
  restoring: boolean
  connectAndSignIn: () => Promise<void>
  signIn: () => Promise<void>
  signOut: () => Promise<void>
}

const SessionContext = createContext<SessionValue | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const { account, connect, disconnect, signMessage } = useMobileWallet()
  const wallet = account?.address?.toString() ?? null
  const [token, setToken] = useState<string | null>(null)
  const [restoring, setRestoring] = useState(true)

  // Restore a saved token for the connected wallet.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setRestoring(true)
      const saved = wallet ? await SecureStore.getItemAsync(key(wallet)) : null
      if (cancelled) return
      setApiToken(saved)
      setToken(saved)
      setRestoring(false)
    })()
    return () => {
      cancelled = true
    }
  }, [wallet])

  const clear = useCallback(async () => {
    if (wallet) await SecureStore.deleteItemAsync(key(wallet))
    setApiToken(null)
    setToken(null)
  }, [wallet])

  useEffect(() => {
    setOnUnauthorized(() => void clear())
    return () => setOnUnauthorized(null)
  }, [clear])

  const signInAs = useCallback(
    async (address: string) => {
      const { message } = await api.nonce(address)
      const [sig] = await signMessage([new TextEncoder().encode(message)])
      if (!sig) throw new Error('No signature returned')
      // MWA returns the signed payload; the signature is its last 64 bytes.
      const signatureBytes = sig.length > 64 ? sig.slice(sig.length - 64) : sig
      const { token: t } = await api.signIn(address, message, getBase58Decoder().decode(signatureBytes))
      await SecureStore.setItemAsync(key(address), t)
      setApiToken(t)
      setToken(t)
    },
    [signMessage],
  )

  const value = useMemo<SessionValue>(
    () => ({
      wallet,
      signedIn: !!wallet && !!token,
      restoring,
      connectAndSignIn: async () => {
        const acct = await connect()
        const address = acct.address.toString()
        const saved = await SecureStore.getItemAsync(key(address))
        if (saved) {
          setApiToken(saved)
          setToken(saved)
          return
        }
        await signInAs(address)
      },
      signIn: async () => {
        if (!wallet) throw new Error('Connect a wallet first')
        await signInAs(wallet)
      },
      signOut: async () => {
        await clear()
        await disconnect()
      },
    }),
    [wallet, token, restoring, connect, disconnect, signInAs, clear],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession(): SessionValue {
  const v = useContext(SessionContext)
  if (!v) throw new Error('useSession outside SessionProvider')
  return v
}
