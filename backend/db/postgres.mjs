import pg from 'pg'
import { readFile } from 'node:fs/promises'

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required for PostgreSQL.')

// Neon URLs include sslmode=require. Keep the URL intact and do not turn off TLS verification.
export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  connectionTimeoutMillis: 12_000,
  idleTimeoutMillis: 30_000,
})

pool.on('error', (error) => console.error('PostgreSQL idle connection error:', error.message))

export async function ensureSchema() {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('SELECT pg_advisory_xact_lock(19384721)')
    for (const filename of ['schema.sql', 'otp-migration.sql', 'rate-limit-migration.sql', 'consultation-v50.sql', 'consultation-v52.sql']) {
      const script = await readFile(new URL(`./${filename}`, import.meta.url), 'utf8')
      await client.query(script)
    }
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    throw error
  } finally { client.release() }
}

export async function closePool() {
  await pool.end()
}
