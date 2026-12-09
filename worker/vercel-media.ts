// R2Bucket-compatible media store backed by the same Turso database.
//
// Uploaded product images land as base64 BLOB in a `media` table:
//   media(key TEXT PRIMARY KEY, content_type TEXT, cache_control TEXT, data TEXT, created_at TEXT NOT NULL)
//
// `data` holds base64-encoded bytes, so the store stays on one free account
// (Turso) and needs no second storage service.  The table is created during
// schema init on the first request, alongside the rest of the schema.
import type { R2Bucket, R2ObjectBody } from '../src/types'
import type { D1Database } from '../src/types'

interface MediaRow {
  key: string
  content_type: string
  cache_control: string
  data: string | null
}

function b64ToBytes(base64: string): Uint8Array {
  const bin = atob(base64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

function bytesToB64(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i])
  return btoa(s)
}

function mediaFor(db: D1Database): R2Bucket {
  return {
    put(key: string, value: ArrayBuffer | string, options?: Record<string, unknown>): Promise<unknown> {
      const meta = (options?.['httpMetadata'] as Record<string, string>) ?? {}
      const content_type = meta['contentType'] ?? 'application/octet-stream'
      const cache_control = meta['cacheControl'] ?? 'public, max-age=31536000, immutable'
      const data: string =
        value instanceof ArrayBuffer ? bytesToB64(new Uint8Array(value)) : value

      return db.prepare(
        `INSERT OR REPLACE INTO media (key, content_type, cache_control, data, created_at) VALUES (?, ?, ?, ?, ?)`,
      )
        .bind(key, content_type, cache_control, data, new Date().toISOString())
        .run()
        .then(() => undefined)
    },

    async get(key: string): Promise<R2ObjectBody | null> {
      const row = await db.prepare(
        `SELECT key, content_type, cache_control, data FROM media WHERE key = ?`,
      ).bind(key).first<MediaRow>()
      if (!row || !row.data) return null
      const bytes = b64ToBytes(row.data)
      const etag = `"${bytesToB64(bytes)}"`

      const body = new ReadableStream({
        start(controller) {
          controller.enqueue(bytes)
          controller.close()
        },
      })

      return {
        body,
        httpEtag: etag,
        writeHttpMetadata(headers: Headers) {
          headers.set('content-type', row.content_type ?? 'application/octet-stream')
          headers.set('cache-control', row.cache_control ?? 'public, max-age=31536000, immutable')
          headers.set('etag', etag)
        },
      }
    },

    async delete(key: string): Promise<void> {
      await db.prepare(`DELETE FROM media WHERE key = ?`).bind(key).run()
    },
  }
}

export function mediaStore(db: D1Database | null): R2Bucket {
  if (db) return mediaFor(db)
  return mediaFor(null as unknown as D1Database)
}
