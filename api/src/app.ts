import type { Address } from '@solana/kit'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { z } from 'zod'
import { createNonce, isAddress, requireWallet, verifySignIn, type AuthEnv } from './auth'
import { CoinGeckoError, coin } from './coingecko/client'
import { featuredCategories, listTokens, tokenDetail } from './coingecko/tokens'
import { sql } from './db'
import { explorerTx, fetchAccounts, globals, programId, readConfig } from './solana/chain'
import { ataAddress, faucetPda } from './solana/pdas'
import { decodeFaucetRecord, tokenAccountAmount } from './solana/program'
import { activityAmount, amountFromSummary } from './services/activity'
import { nameFromSkr, readProfile, saveProfile, seekerId } from './services/profile'
import { priceChart } from './coingecko/chart'
import { RWA_TYPES, listRwas, rwaChart, rwaDetail, tokenMarket } from './coingecko/rwa'
import { runCoach } from './services/coach'
import { ATTRIBUTION, detailDto, goalRow, goalRowsFor, optionDto, sparksFor, summaryDto, valueGoals } from './services/goals'
import { build, send, UserError } from './services/txbuilder'
import type { ActivityItem, BuildRequest, Me } from './types'

export function createApp() {
  const app = new Hono<AuthEnv>()
  app.use('*', cors())
  app.use('*', logger())

  app.onError((err, c) => {
    if (err instanceof UserError) return c.json({ error: err.message, code: err.code }, err.status as 400)
    if (err instanceof z.ZodError) return c.json({ error: err.issues[0]?.message ?? 'Bad request', code: 'invalid' }, 400)
    if (err instanceof CoinGeckoError) {
      console.warn(err.message)
      return c.json({ error: "Can't get live prices right now. Your money is safe. Try again shortly.", code: 'coingecko' }, 503)
    }
    console.error(err)
    return c.json({ error: 'Something went wrong. Your money is safe. Try again shortly.' }, 500)
  })

  app.get('/health', async (c) => {
    let db = false
    try {
      await sql()`select 1`
      db = true
    } catch {
      /* reported below */
    }
    return c.json({ ok: db, db, program: programId() })
  })

  // ---------------------------------------------------------------- auth

  app.post('/auth/nonce', async (c) => {
    const { wallet } = z.object({ wallet: z.string() }).parse(await c.req.json())
    if (!isAddress(wallet)) throw new UserError('Bad wallet address')
    const n = await createNonce(wallet)
    return c.json({ message: n.message })
  })

  app.post('/auth/siws', async (c) => {
    const body = z
      .object({ wallet: z.string(), message: z.string(), signature: z.string(), messageEncoding: z.enum(['utf8', 'base64']).optional() })
      .parse(await c.req.json())
    const r = await verifySignIn(body)
    if (!r.ok) return c.json({ error: r.error, code: 'siws' }, 401)
    return c.json({ token: r.token })
  })

  // Everything below needs a session.
  app.use('/me', requireWallet)
  app.use('/me/*', requireWallet)
  app.use('/push/*', requireWallet)
  app.use('/goals', requireWallet)
  app.use('/goals/*', requireWallet)
  app.use('/tx/*', requireWallet)
  app.use('/activity', requireWallet)

  app.get('/me', async (c) => {
    const wallet = c.get('wallet') as Address
    const g = await globals()
    const [cfg, accs, profile] = await Promise.all([
      readConfig(),
      fetchAccounts([await ataAddress(wallet, g.usdcMint), await faucetPda(g.program, wallet)]),
      readProfile(wallet),
    ])
    const usdc = accs[0] ? Number(tokenAccountAmount(accs[0])) / 1e6 : 0
    let nextFaucetAt: string | null = null
    if (accs[1] && cfg) {
      const rec = decodeFaucetRecord(accs[1])
      const next = (Number(rec.lastClaim) + Number(cfg.faucetCooldown)) * 1000
      if (next > Date.now()) nextFaucetAt = new Date(next).toISOString()
    }
    const me: Me = { wallet, usdc, faucetAmount: cfg ? Number(cfg.faucetAmount) / 1e6 : 0, nextFaucetAt, programId: g.program, ...profile }
    return c.json(me)
  })

  app.put('/me/profile', async (c) => {
    const body = z
      .object({ name: z.string().max(200).nullable().optional(), onboarded: z.literal(true).optional() })
      .parse(await c.req.json())
    await saveProfile(c.get('wallet') as string, body)
    return c.json(await readProfile(c.get('wallet') as string))
  })

  /** Your .skr name, to suggest as your name. Looked up on mainnet; null if you have none. */
  app.get('/me/seeker-id', async (c) => {
    const domain = await seekerId(c.get('wallet') as string)
    return c.json({ domain, name: domain ? nameFromSkr(domain) : null })
  })

  app.post('/push/register', async (c) => {
    const { token } = z.object({ token: z.string().min(10) }).parse(await c.req.json())
    await sql()`insert into users (wallet, push_token) values (${c.get('wallet')}, ${token})
      on conflict (wallet) do update set push_token = excluded.push_token`
    return c.json({ ok: true })
  })

  // ---------------------------------------------------------------- tokens (public)

  app.get('/tokens/categories', async (c) => c.json({ categories: await featuredCategories(), attribution: ATTRIBUTION }))

  app.get('/tokens', async (c) => {
    const r = await listTokens({ categoryId: c.req.query('category') || null, q: c.req.query('q'), page: Number(c.req.query('page') ?? 1) })
    return c.json({ ...r, attribution: ATTRIBUTION })
  })

  /** Price history for the token page. range: 1d, 7d, 30d or 1y. */
  app.get('/tokens/:id/chart', async (c) => {
    const range = z.enum(['1d', '7d', '30d', '1y']).catch('30d').parse(c.req.query('range'))
    const chart = await priceChart(c.req.param('id'), range)
    if (!chart) return c.json({ error: 'No price history for this token' }, 404)
    return c.json({ ...chart, attribution: ATTRIBUTION })
  })

  /** Token page extras: chains, the tokenized asset it tracks, and its Solana DEX price and pools. */
  app.get('/tokens/:id/market', async (c) => {
    const cd = (await coin(c.req.param('id'))).value
    const price = cd.market_data?.current_price?.usd
    if (!price || price <= 0) return c.json({ error: 'No CoinGecko price for this token' }, 404)
    const m = await tokenMarket(
      { id: cd.id, name: cd.name, price, platforms: cd.platforms ?? {}, categories: cd.categories ?? [] },
      c.req.query('rwa') || null,
    )
    return c.json({ ...m, attribution: ATTRIBUTION })
  })

  app.get('/tokens/:id', async (c) => {
    const d = await tokenDetail(c.req.param('id'))
    if (!d) return c.json({ error: 'No CoinGecko price for this token' }, 404)
    return c.json({ ...d, attribution: ATTRIBUTION })
  })

  // ---------------------------------------------------------------- tokenized assets (public)

  /** Stocks, ETFs or commodities, or a search across all of them. */
  app.get('/rwas', async (c) => {
    const type = z.enum(RWA_TYPES).catch('stock').parse(c.req.query('type'))
    const r = await listRwas({ type, q: c.req.query('q'), page: Number(c.req.query('page') ?? 1) })
    return c.json({ ...r, attribution: ATTRIBUTION })
  })

  app.get('/rwas/:id/chart', async (c) => {
    const range = z.enum(['1d', '7d', '30d', '1y']).catch('30d').parse(c.req.query('range'))
    const chart = await rwaChart(c.req.param('id'), range)
    if (!chart) return c.json({ error: 'No price history for this asset' }, 404)
    return c.json({ ...chart, attribution: ATTRIBUTION })
  })

  app.get('/rwas/:id', async (c) => {
    const d = await rwaDetail(c.req.param('id'))
    if (!d) return c.json({ error: 'No tokenized price for this asset' }, 404)
    return c.json({ ...d, attribution: ATTRIBUTION })
  })

  // ---------------------------------------------------------------- goals

  app.get('/goals', async (c) => {
    const valued = await valueGoals(await goalRowsFor(c.get('wallet')))
    const sparks = await sparksFor(valued.map((v) => v.row.id))
    return c.json({
      goals: valued.map((v) => ({ ...summaryDto(v), spark: sparks.get(v.row.id) ?? [] })),
      attribution: ATTRIBUTION,
    })
  })

  app.get('/goals/:id', async (c) => {
    const row = await goalRow(c.req.param('id'))
    if (!row || row.owner !== c.get('wallet')) return c.json({ error: 'Goal not found' }, 404)
    const [v] = await valueGoals([row])
    if (!v) return c.json({ error: 'Goal not found on-chain' }, 404)
    return c.json(await detailDto(v))
  })

  app.post('/goals/:id/plan', async (c) => {
    const row = await goalRow(c.req.param('id'))
    if (!row || row.owner !== c.get('wallet')) return c.json({ error: 'Goal not found' }, 404)
    const [v] = await valueGoals([row])
    return c.json({ options: v ? v.plan.options.map(optionDto) : [] })
  })

  // ---------------------------------------------------------------- transactions

  app.post('/tx/build', async (c) => {
    const body = (await c.req.json()) as BuildRequest
    if (!body || typeof body !== 'object' || !('kind' in body)) throw new UserError('Bad request')
    return c.json(await build(c.get('wallet'), body))
  })

  app.post('/tx/send', async (c) => {
    const { buildId, txs } = z.object({ buildId: z.string(), txs: z.array(z.string()).min(1).max(5) }).parse(await c.req.json())
    const r = await send(c.get('wallet'), buildId, txs)
    // Coach right after any transaction (may auto-clinch).
    if (r.goalId) void runCoach(r.goalId).catch((e) => console.warn('post-tx coach failed', e))
    return c.json(r)
  })

  // ---------------------------------------------------------------- activity

  app.get('/activity', async (c) => {
    const goalId = c.req.query('goalId')
    const wallet = c.get('wallet')
    const rows = goalId
      ? await sql()<{ signature: string; kind: string; status: string; goal_id: string | null; detail: { summary?: string; goalId?: string; amountUsd?: number }; at: Date; name: string | null }[]>`
          select t.*, g.name from txs t left join goals g on g.id = coalesce(t.goal_id, t.detail->>'goalId')
          where (t.goal_id = ${goalId} or t.detail->>'goalId' = ${goalId}) and (g.owner = ${wallet} or t.wallet = ${wallet})
          order by t.at desc limit 100`
      : await sql()<{ signature: string; kind: string; status: string; goal_id: string | null; detail: { summary?: string; goalId?: string; amountUsd?: number }; at: Date; name: string | null }[]>`
          select t.*, g.name from txs t left join goals g on g.id = coalesce(t.goal_id, t.detail->>'goalId')
          where t.wallet = ${wallet} or g.owner = ${wallet}
          order by t.at desc limit 100`
    // Older faucet rows have no stored amount; the claim size comes from the program config.
    const needsFaucet = rows.some((r) => r.kind === 'faucet' && r.detail.amountUsd == null && amountFromSummary(r.detail.summary) == null)
    const cfg = needsFaucet ? await readConfig() : null
    const faucetUsd = cfg ? Number(cfg.faucetAmount) / 1e6 : null
    const items: ActivityItem[] = rows.map((r) => ({
      ...activityAmount(r.kind, r.detail, faucetUsd),
      signature: r.signature,
      kind: r.kind,
      status: r.status as ActivityItem['status'],
      goalId: r.goal_id ?? r.detail.goalId ?? null,
      goalName: r.name,
      summary: r.detail.summary ?? r.kind,
      at: r.at.toISOString(),
      explorerUrl: explorerTx(r.signature),
    }))
    return c.json({ items })
  })

  return app
}
