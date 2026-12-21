import { Database } from 'bun:sqlite'
import pg from 'pg'

const source = new Database(process.argv[2] || 'dev.db', { readonly: true })
const url = process.env.DIRECT_URL || process.env.DATABASE_URL
if (!url) throw new Error('DIRECT_URL ou DATABASE_URL est requis.')
const pool = new pg.Pool({ connectionString: url })
const tables = ['User', 'Session', 'Account', 'Verification', 'Event', 'InvitationTemplate', 'TemplateAccess', 'Invitation', 'EventStage', 'InvitationGroup', 'InvitedPerson', 'RSVPResponse', 'CheckIn']
const quote = (name) => `"${name.replaceAll('"', '""')}"`

function convert(value, type) {
  if (value == null) return null
  if (type === 'boolean') return Boolean(Number(value))
  if (type.startsWith('timestamp')) {
    const date = new Date(typeof value === 'number' || /^\d+$/.test(String(value)) ? Number(value) : value)
    if (Number.isNaN(date.getTime())) throw new Error('Date SQLite invalide.')
    return date
  }
  return value
}

const client = await pool.connect()
try {
  await client.query('BEGIN')
  const available = new Set(source.query("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((r) => r.name))
  for (const table of tables) {
    if (!available.has(table)) continue
    const target = await client.query('SELECT column_name, data_type FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = $1 ORDER BY ordinal_position', [table])
    const sourceColumns = new Set(source.query(`PRAGMA table_info(${quote(table)})`).all().map((r) => r.name))
    const columns = target.rows.filter((c) => sourceColumns.has(c.column_name))
    if (!columns.length) throw new Error(`Table PostgreSQL absente : ${table}`)
    const names = columns.map((c) => c.column_name)
    const rows = source.query(`SELECT ${names.map(quote).join(', ')} FROM ${quote(table)}`).all()
    let inserted = 0
    let skipped = 0
    const sql = `INSERT INTO ${quote(table)} (${names.map(quote).join(', ')}) VALUES (${names.map((_, i) => `$${i + 1}`).join(', ')}) ON CONFLICT DO NOTHING RETURNING "id"`
    for (const row of rows) {
      const result = await client.query(sql, columns.map((c) => convert(row[c.column_name], c.data_type)))
      if (result.rowCount) inserted++
      else {
        const existing = await client.query(`SELECT 1 FROM ${quote(table)} WHERE "id" = $1`, [row.id])
        if (!existing.rowCount) throw new Error(`Conflit de données dans ${table}. Import annulé.`)
        skipped++
      }
    }
    console.log(`${table}: ${inserted} importés, ${skipped} déjà présents`)
  }
  await client.query('COMMIT')
  console.log('Import terminé.')
} catch (error) {
  await client.query('ROLLBACK')
  throw error
} finally {
  client.release()
  await pool.end()
  source.close()
}
