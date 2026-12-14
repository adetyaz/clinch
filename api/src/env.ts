import { z } from 'zod'

const schema = z.object({
  PORT: z.coerce.number().default(8787),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),

  COINGECKO_API_KEY: z.string().min(1),
  /** analyst (pro-api root) or demo (public root). */
  COINGECKO_PLAN: z.enum(['pro', 'demo']).default('pro'),

  DATABASE_URL: z.string().url(),

  SOLANA_RPC_URL: z.string().url().default('https://api.devnet.solana.com'),
  SOLANA_WS_URL: z.string().url().optional(),
  PROGRAM_ID: z.string().min(32),
  /** JSON array secret key (64 numbers). Signs prices; also pays fees and rent. */
  PRICE_AUTHORITY_SECRET: z.string().min(10),

  GROQ_API_KEY: z.string().optional(),
  GROQ_MODEL: z.string().default('openai/gpt-oss-120b'),

  /** Firebase service account key (the JSON file, as JSON or base64). Without it, no pushes are sent. */
  FIREBASE_SERVICE_ACCOUNT: z.string().optional(),
  JWT_SECRET: z.string().min(32),
  /** Domain the app puts in its Sign-In With Solana message. */
  SIWS_DOMAIN: z.string().default('clinch.app'),

  COACH_CRON: z.string().default('*/15 * * * *'),
  /** Turn the coach timer off (e.g. when running several API instances). */
  COACH_ENABLED: z
    .string()
    .default('true')
    .transform((v) => v === 'true'),
})

export type Env = z.infer<typeof schema>

let cached: Env | null = null

export function env(): Env {
  if (cached) return cached
  // Blank lines in .env (e.g. `SOLANA_WS_URL=`) mean "not set", so defaults and optionals apply.
  const vars = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== undefined && v.trim() !== ''))
  const parsed = schema.safeParse(vars)
  if (!parsed.success) {
    const missing = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n  ')
    throw new Error(`Invalid environment:\n  ${missing}\nSee api/.env.example`)
  }
  cached = parsed.data
  return cached
}
