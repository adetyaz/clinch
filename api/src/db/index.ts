import postgres from 'postgres'
import { env } from '../env'

let client: postgres.Sql | null = null

export function sql(): postgres.Sql {
  if (!client) {
    client = postgres(env().DATABASE_URL, {
      max: 5,
      // Neon/Supabase poolers don't support prepared statements in transaction mode.
      prepare: false,
      types: { bigint: postgres.BigInt },
      onnotice: () => {},
    })
  }
  return client
}
