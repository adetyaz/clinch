/** Applies SQL files in ./migrations once each, in name order. */
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { sql } from './index'

export async function migrate(): Promise<string[]> {
  const db = sql()
  await db`create table if not exists schema_migrations (name text primary key, at timestamptz not null default now())`
  const dir = join(dirname(fileURLToPath(import.meta.url)), 'migrations')
  const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()
  const done = new Set((await db<{ name: string }[]>`select name from schema_migrations`).map((r) => r.name))
  const applied: string[] = []
  for (const f of files) {
    if (done.has(f)) continue
    const text = readFileSync(join(dir, f), 'utf8')
    await db.begin(async (tx) => {
      await tx.unsafe(text)
      await tx`insert into schema_migrations (name) values (${f})`
    })
    applied.push(f)
  }
  return applied
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}` || process.argv[1]?.endsWith('migrate.ts')) {
  migrate()
    .then((a) => {
      console.log(a.length ? `Applied: ${a.join(', ')}` : 'Database is up to date')
      process.exit(0)
    })
    .catch((e) => {
      console.error(e)
      process.exit(1)
    })
}
