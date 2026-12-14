/**
 * Dollar amount and direction for one activity row, seen from the user's wallet.
 * New moves store `amountUsd` when they are sent; older ones only have their
 * summary text, so the amount is read from it ("Created Trip with $1,000").
 */

export type Flow = 'in' | 'out' | 'move'

const FLOW: Record<string, Flow> = {
  faucet: 'in',
  withdraw: 'in',
  create_goal: 'out',
  deposit: 'out',
  buy: 'move',
  sell: 'move',
}

/** First dollar figure in a summary, e.g. "$1,000" or "$12.50". */
export function amountFromSummary(summary: string | undefined): number | null {
  const m = summary?.match(/\$([\d,]+(?:\.\d+)?)/)
  if (!m) return null
  const n = Number(m[1]!.replace(/,/g, ''))
  return Number.isFinite(n) ? n : null
}

export function activityAmount(
  kind: string,
  detail: { amountUsd?: number; summary?: string },
  faucetUsd: number | null,
): { amountUsd: number | null; flow: Flow | null } {
  const flow = FLOW[kind] ?? null
  if (!flow) return { amountUsd: null, flow: null }
  if (typeof detail.amountUsd === 'number' && Number.isFinite(detail.amountUsd)) {
    return { amountUsd: detail.amountUsd, flow }
  }
  const parsed = amountFromSummary(detail.summary)
  if (parsed != null) return { amountUsd: parsed, flow }
  // Faucet claims before amounts were stored: the claim is always the configured amount.
  if (kind === 'faucet' && faucetUsd != null) return { amountUsd: faucetUsd, flow }
  return { amountUsd: null, flow }
}
