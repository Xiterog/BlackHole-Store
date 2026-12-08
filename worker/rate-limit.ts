import { randomId } from './util'

export interface RateLimitResult {
  limited: boolean
  count: number
  limit: number
}

/** Client address as seen by Cloudflare, falling back to a proxy header locally. */
export function clientIp(c: { req: { header: (name: string) => string | undefined } }): string {
  const direct = c.req.header('cf-connecting-ip')
  if (direct) return direct.trim()
  const forwarded = c.req.header('x-forwarded-for')
  const first = forwarded?.split(',')[0]
  if (first) return first.trim()
  return 'unknown'
}

/**
 * Fixed-window counter in D1: record this request, then count the key's
 * requests inside the window. Deliberately simple — a rare double-admit under
 * concurrency is fine for abuse dampening, which must never be treated as an
 * authorization check.
 */
export async function hitRateLimit(
  env: Env,
  key: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitResult> {
  const now = Date.now()
  const since = new Date(now - windowMs).toISOString()
  const cutoff = new Date(now - 24 * 60 * 60 * 1000).toISOString()

  await env.DB.batch([
    env.DB.prepare('INSERT INTO rate_limits (id, key, created_at) VALUES (?, ?, ?)').bind(
      randomId(),
      key,
      new Date(now).toISOString(),
    ),
    // Keep the table small; nothing older than a day can affect a window.
    env.DB.prepare('DELETE FROM rate_limits WHERE created_at < ?').bind(cutoff),
  ])

  const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM rate_limits WHERE key = ? AND created_at > ?')
    .bind(key, since)
    .first<{ n: number }>()
  const count = row?.n ?? 0
  return { limited: count > limit, count, limit }
}
