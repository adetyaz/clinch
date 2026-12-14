/**
 * Coach wording. Templates are the source of truth; Groq may reword them,
 * but only if every number survives. If Groq fails or drops a number, the
 * template is used.
 */
import type { CoachOption, CoachPlan, DangerReason } from './engine'

export const usd = (n: number, cents = false) =>
  `$${Math.abs(n).toLocaleString('en-US', {
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 0,
  })}`

const monthsOrDays = (days: number) =>
  days >= 60 ? `${Math.round(days / 30.44)} months` : days === 1 ? '1 day' : `${days} days`

const shortDate = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })

export function optionLabel(o: CoachOption): string {
  switch (o.kind) {
    case 'clinch':
      return 'Clinch it now'
    case 'move_to_safe':
      return o.from.length === 1
        ? `Move ${usd(o.amountUsd)} from ${o.from[0]!.symbol.toUpperCase()} to Safe`
        : `Move ${usd(o.amountUsd)} to Safe`
    case 'top_up':
      return `Top up ${usd(o.amountUsd)}`
    case 'extend_date':
      return `Move the date to ${shortDate(o.newDeadline)}`
  }
}

function dangerLine(symbol: string, r: DangerReason): string {
  const s = symbol.toUpperCase()
  switch (r.kind) {
    case 'price_drop':
      return `${s} dropped ${Math.round(r.pct)}% today.`
    case 'liquidity_drop':
      return `${s}'s real liquidity fell ${Math.round(r.pct)}%.`
    case 'sell_pressure':
      return `${s} has heavy selling: ${usd(r.sellsUsd)} sold vs ${usd(r.buysUsd)} bought in the last hour.`
  }
}

export interface Message {
  title: string
  body: string
  /** Numbers the wording must keep (for LLM output checks). */
  facts: string[]
}

export function templateMessage(goalName: string, plan: CoachPlan, opts: { clinched?: boolean; clinchedSafeUsd?: number; clinchedGrowUsd?: number } = {}): Message {
  const total = usd(plan.totalUsd)
  const target = usd(plan.targetUsd)

  if (opts.clinched) {
    const safe = usd(opts.clinchedSafeUsd ?? plan.safeUsd)
    const grow = usd(opts.clinchedGrowUsd ?? plan.growUsd)
    return {
      title: 'Goal clinched',
      body: `${goalName}: ${safe} is safe. ${grow} is still growing.`,
      facts: [safe, grow],
    }
  }

  if (plan.shouldClinch) {
    return {
      title: 'You hit your goal',
      body: `${goalName} is at ${total}. Clinch it to lock it in Safe.`,
      facts: [total],
    }
  }

  const danger = plan.dangers[0]
  if (danger) {
    const line = dangerLine(danger.symbol, danger.reasons[0]!)
    const move = plan.options.find((o): o is Extract<CoachOption, { kind: 'move_to_safe' }> => o.kind === 'move_to_safe')
    const ask = move ? ` ${optionLabel(move)}?` : ''
    return {
      title: `${danger.symbol.toUpperCase()} alert`,
      body: `${line}${ask}`,
      facts: [move ? usd(move.amountUsd) : ''].filter(Boolean),
    }
  }

  const left = monthsOrDays(plan.daysLeft)
  if (plan.status === 'green') {
    const schedule = plan.options.find(
      (o): o is Extract<CoachOption, { kind: 'move_to_safe' }> => o.kind === 'move_to_safe' && o.reason === 'schedule',
    )
    if (schedule) {
      const amt = usd(schedule.amountUsd)
      return {
        title: 'Time to play it safer',
        body: `${left} to go on ${goalName}. Move ${amt} from Grow to Safe to protect it.`,
        facts: [amt],
      }
    }
    return {
      title: 'On track',
      body: `On track. ${total} of ${target}, ${left} to go.`,
      facts: [total, target],
    }
  }

  const gap = usd(plan.gapUsd)
  const opts2 = plan.options.filter((o) => o.kind !== 'clinch').slice(0, 3)
  const choices = opts2.map(optionLabel).join(', or ')
  return {
    title: plan.status === 'red' ? `${goalName} is behind` : `${goalName} is slipping`,
    body: `You're ${gap} behind on ${goalName}. ${choices ? `${choices}.` : ''}`.trim(),
    facts: [gap, ...opts2.flatMap((o) => ('amountUsd' in o ? [usd(o.amountUsd)] : []))],
  }
}

export interface Wording {
  reword(m: Message, goalName: string, personName?: string | null): Promise<string | null>
}

/** Groq (OpenAI-compatible). Returns null on any failure. */
export function groqWording(apiKey: string | undefined, model: string): Wording {
  return {
    async reword(m, goalName, personName) {
      if (!apiKey) return null
      try {
        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
          signal: AbortSignal.timeout(6_000),
          body: JSON.stringify({
            model,
            temperature: 0.4,
            // gpt-oss models think before answering; leave room for that, and keep the thinking short.
            max_tokens: 400,
            ...(model.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' } : {}),
            messages: [
              {
                role: 'system',
                content:
                  'You write push notifications for a savings app. Write one short, friendly message under 40 words. Use these numbers exactly. No advice beyond these options. No emojis. Plain words. Reply with the message only.',
              },
              { role: 'user', content: `${personName ? `Name: ${personName} (you may greet them by it)\n` : ''}Goal: ${goalName}\nFacts: ${m.body}` },
            ],
          }),
        })
        if (!res.ok) return null
        const json = (await res.json()) as { choices?: { message?: { content?: string } }[] }
        const text = json.choices?.[0]?.message?.content?.trim().replace(/^"|"$/g, '')
        if (!text) return null
        return acceptReword(text, m) ? text : null
      } catch {
        return null
      }
    },
  }
}

/** Keep the LLM honest: under 40 words and every fact still present. */
export function acceptReword(text: string, m: Message): boolean {
  const words = text.split(/\s+/).filter(Boolean).length
  if (words === 0 || words > 40) return false
  return m.facts.every((f) => text.includes(f))
}
