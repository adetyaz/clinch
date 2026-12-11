import { serve } from '@hono/node-server'
import cron from 'node-cron'
import { createApp } from './app'
import { stablecoinIds } from './coingecko/client'
import { migrate } from './db/migrate'
import { env } from './env'
import { runCoach } from './services/coach'

async function main() {
  const e = env()
  const applied = await migrate()
  if (applied.length) console.log(`Migrations applied: ${applied.join(', ')}`)

  const app = createApp()
  void stablecoinIds() // warm the cache so the first token list is fast
  serve({ fetch: app.fetch, port: e.PORT, hostname: '0.0.0.0' }, (info) => {
    console.log(`Clinch API on :${info.port} (program ${e.PROGRAM_ID})`)
  })

  if (e.COACH_ENABLED) {
    cron.schedule(e.COACH_CRON, () => {
      runCoach()
        .then((r) => console.log(`coach: ${r.goals} goals, ${r.pushes} pushes, ${r.clinched} clinched`))
        .catch((err) => console.error('coach run failed', err))
    })
    console.log(`Coach scheduled: ${e.COACH_CRON}`)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
