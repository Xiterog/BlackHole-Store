// Turso-backed D1Database adapter over the libSQL compat client.
//
// The compat module uses only `fetch`, has no native dependency, and exposes:
//   client.execute(sql, args?)      -> ResultSet   (args: InArgs = Array<InValue> | Record<string,InValue>)
//   client.batch(stmts, mode?)      -> BatchResultSet[]
//
// These are mapped onto the D1 shapes in src/types.d.ts so the Worker's
// `db.prepare(sql).bind(...)` calls keep working unchanged.
//
// Errors: a failing query throws; the Worker's ensureSchema guard + the
// general middleware turn that into a 503/400 just as on Cloudflare.

import { createClient, type InValue } from '@tursodatabase/serverless/compat'
import type { D1Database, D1PreparedStatement, D1Result } from '../src/types'

class TursoPrepared implements D1PreparedStatement {
  sql: string
  args: InValue[]
  client: ReturnType<typeof createClient>
  next: TursoPrepared | null = null

  constructor(client: ReturnType<typeof createClient>, sql: string, args: InValue[]) {
    this.client = client
    this.sql = sql
    this.args = args
  }

  bind(...values: unknown[]): D1PreparedStatement {
    const typed = values.map(normalizeArg)
    const next = new TursoPrepared(this.client, this.sql, [...this.args, ...typed])
    this.next = next
    return next
  }

  async first<T = Record<string, unknown>>(column?: string): Promise<T | null> {
    const result = await this._execute()
    const rows = toObjects(result.rows, result.columns)
    if (rows.length === 0) return null
    const row = rows[0]
    if (column) {
      const val = row[column]
      if (val === undefined || val === null) return null
      return val as T
    }
    return row as T
  }

  async all<T = Record<string, unknown>>(): Promise<D1Result<T>> {
    const result = await this._execute()
    return {
      results: toObjects(result.rows, result.columns) as T[],
      success: true,
      meta: { duration: 0, changes: 0, last_row_id: 0 },
    }
  }

  async run(): Promise<D1Result> {
    const result = await this._execute()
    return {
      results: [],
      success: true,
      meta: {
        duration: 0,
        changes: result.rowsAffected ?? 0,
        last_row_id: Number((result as any).lastInsertRowid ?? 0),
      },
    }
  }

  async _execute() {
    return this.client.execute(this.sql, this.args as Parameters<ReturnType<typeof createClient>['execute']>[1])
  }
}

/** The compat client returns rows as arrays plus a separate `columns` list. */
function toObjects(
  rows: unknown[] | undefined,
  columns: string[] | undefined,
): Record<string, unknown>[] {
  const names = columns ?? []
  return (rows ?? []).map((row) => {
    if (!Array.isArray(row)) return row as Record<string, unknown>
    const plain: Record<string, unknown> = {}
    names.forEach((name, i) => {
      plain[name] = row[i]
    })
    return plain
  })
}

function normalizeArg(value: unknown): InValue {
  if (value === null || value === undefined) return null
  if (typeof value === 'boolean') return value ? 1 : 0
  if (typeof value === 'number') return Math.round(value)
  if (typeof value === 'string') return value
  if (value instanceof ArrayBuffer) return new Uint8Array(value)
  if (value instanceof Uint8Array) return value
  if (typeof value === 'bigint') return value
  if (value instanceof Date) return value
  return String(value)
}

async function batch(client: ReturnType<typeof createClient>, stmts: D1PreparedStatement[]): Promise<D1Result[]> {
  if (stmts.length === 0) return []
  // `batch()` is already atomic on libSQL, and explicit BEGIN/COMMIT is
  // rejected there, so send the statements as they are.
  const list: Array<{ sql: string; args?: InValue[] | undefined }> = stmts.map((s) => ({
    sql: s.sql,
    args: s.args as InValue[],
  }))
  const results = await client.batch(list)
  return (results ?? []).map((r) => ({
    results: toObjects(r.rows, r.columns),
    success: true,
    meta: { duration: 0, changes: r.rowsAffected ?? 0, last_row_id: Number((r as any).lastInsertRowid ?? 0) },
  }))
}

async function exec(client: ReturnType<typeof createClient>, sql: string): Promise<{ count: number }> {
  const r = await client.execute(sql, [])
  return { count: r.rowsAffected ?? 0 }
}

export function adaptTurso(url: string, token: string): D1Database {
  if (!url || !token) throw new Error('Turso credentials missing')
  const client = createClient({ url, authToken: token })
  return {
    prepare(sql: string): D1PreparedStatement {
      return new TursoPrepared(client, sql, [])
    },
    async batch(stmts: D1PreparedStatement[]): Promise<D1Result[]> {
      return batch(client, stmts)
    },
    async exec(sql: string): Promise<{ count: number }> {
      return exec(client, sql)
    },
  } as D1Database
}
