/** The app talks only to the Clinch API. No keys live here. */
import type {
  ActivityItem,
  BuildRequest,
  BuildResponse,
  CategoryDto,
  ChartDto,
  ChartRange,
  GoalDetailDto,
  GoalSummaryDto,
  Me,
  OptionDto,
  RwaDetailDto,
  RwasResponse,
  RwaType,
  SendRequest,
  SendResponse,
  TokenDetailDto,
  TokenMarketDto,
  TokensResponse,
} from './api-types'

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:8787').replace(/\/$/, '')

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message)
  }
}

let token: string | null = null
let onUnauthorized: (() => void) | null = null

export function setApiToken(t: string | null) {
  token = t
}
export function setOnUnauthorized(fn: (() => void) | null) {
  onUnauthorized = fn
}

async function request<T>(method: 'GET' | 'POST' | 'PUT', path: string, body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(API_URL + path, {
      method,
      headers: {
        accept: 'application/json',
        ...(body ? { 'content-type': 'application/json' } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError("Can't reach Clinch right now. Your money is safe. Try again shortly.", 0, 'offline')
  }
  const text = await res.text()
  const json = text ? (JSON.parse(text) as unknown) : null
  if (!res.ok) {
    const err = (json ?? {}) as { error?: string; code?: string }
    if (res.status === 401) onUnauthorized?.()
    throw new ApiError(err.error ?? `Request failed (${res.status})`, res.status, err.code)
  }
  return json as T
}

export const api = {
  nonce: (wallet: string) => request<{ message: string }>('POST', '/auth/nonce', { wallet }),
  signIn: (wallet: string, message: string, signature: string) =>
    request<{ token: string }>('POST', '/auth/siws', { wallet, message, signature }),
  me: () => request<Me>('GET', '/me'),
  saveProfile: (p: { name?: string | null; onboarded?: true }) =>
    request<{ name: string | null; onboarded: boolean }>('PUT', '/me/profile', p),
  seekerId: () => request<{ domain: string | null; name: string | null }>('GET', '/me/seeker-id'),
  registerPush: (pushToken: string) => request<{ ok: true }>('POST', '/push/register', { token: pushToken }),

  categories: () => request<{ categories: CategoryDto[] }>('GET', '/tokens/categories'),
  tokens: (p: { category?: string | null; q?: string }) => {
    const qs = new URLSearchParams()
    if (p.category) qs.set('category', p.category)
    if (p.q) qs.set('q', p.q)
    return request<TokensResponse>('GET', `/tokens?${qs.toString()}`)
  },
  token: (id: string) => request<TokenDetailDto>('GET', `/tokens/${encodeURIComponent(id)}`),
  chart: (id: string, range: ChartRange) =>
    request<ChartDto>('GET', `/tokens/${encodeURIComponent(id)}/chart?range=${range}`),
  /** Token page extras: chains, the tokenized asset it tracks, Solana price and pools. */
  tokenMarket: (id: string, rwa?: string | null) =>
    request<TokenMarketDto>('GET', `/tokens/${encodeURIComponent(id)}/market${rwa ? `?rwa=${encodeURIComponent(rwa)}` : ''}`),

  rwas: (p: { type: RwaType; q?: string }) => {
    const qs = new URLSearchParams({ type: p.type })
    if (p.q) qs.set('q', p.q)
    return request<RwasResponse>('GET', `/rwas?${qs.toString()}`)
  },
  rwa: (id: string) => request<RwaDetailDto>('GET', `/rwas/${encodeURIComponent(id)}`),
  rwaChart: (id: string, range: ChartRange) =>
    request<ChartDto>('GET', `/rwas/${encodeURIComponent(id)}/chart?range=${range}`),

  goals: () => request<{ goals: GoalSummaryDto[] }>('GET', '/goals'),
  goal: (id: string) => request<GoalDetailDto>('GET', `/goals/${id}`),
  plan: (id: string) => request<{ options: OptionDto[] }>('POST', `/goals/${id}/plan`),

  build: (b: BuildRequest) => request<BuildResponse>('POST', '/tx/build', b),
  send: (s: SendRequest) => request<SendResponse>('POST', '/tx/send', s),

  activity: (goalId?: string) => request<{ items: ActivityItem[] }>('GET', `/activity${goalId ? `?goalId=${goalId}` : ''}`),
}
