/**
 * Keeps the last loaded account, goals and activity on the phone, per wallet,
 * so the app opens straight onto them and refreshes in the background.
 * Token prices are not kept: a price shown must be a live one.
 */
import { dehydrate, hydrate, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { useSession } from './session'

type Storage = {
  getItem(key: string): Promise<string | null>
  setItem(key: string, value: string): Promise<void>
  removeItem(key: string): Promise<void>
}

// If this build of the app lacks the native storage module, run without the cache.
let storage: Storage | null = null
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  storage = require('@react-native-async-storage/async-storage').default as Storage
} catch {
  storage = null
}

const KEEP = new Set(['me', 'goals', 'activity', 'categories'])
const MAX_AGE = 24 * 60 * 60 * 1000
const keyFor = (wallet: string) => `clinch.cache.v1.${wallet}`

type Saved = { at: number; state: ReturnType<typeof dehydrate> }

/** Restores the signed-in wallet's cache, saves it as it changes, and forgets it on sign-out. */
export function PersistCache() {
  const qc = useQueryClient()
  const { wallet, signedIn } = useSession()
  const active = signedIn && wallet ? wallet : null
  const previous = useRef<string | null>(null)

  useEffect(() => {
    const store = storage
    if (!store) return
    const was = previous.current
    previous.current = active
    // Signed out or switched wallet: the old wallet's goals stay off this phone.
    if (was && was !== active) void store.removeItem(keyFor(was)).catch(() => {})
    if (!active) return

    const key = keyFor(active)
    let alive = true
    let timer: ReturnType<typeof setTimeout> | undefined

    void store
      .getItem(key)
      .then((raw) => {
        if (!alive || !raw) return
        const saved = JSON.parse(raw) as Saved
        // Fresher data already in memory is kept: hydrate never overwrites newer data.
        if (Date.now() - saved.at < MAX_AGE) hydrate(qc, saved.state)
      })
      .catch(() => {})

    const save = () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        const state = dehydrate(qc, {
          shouldDehydrateQuery: (q) => q.state.status === 'success' && KEEP.has(String(q.queryKey[0])),
        })
        void store.setItem(key, JSON.stringify({ at: Date.now(), state } satisfies Saved)).catch(() => {})
      }, 1000)
    }
    const unsubscribe = qc.getQueryCache().subscribe((e) => {
      if (e.type === 'updated' && e.action.type === 'success') save()
    })

    return () => {
      alive = false
      clearTimeout(timer)
      unsubscribe()
    }
  }, [active, qc])

  return null
}
