import type { Context, Next } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { getSetting } from './schema'
import { b64url, fromB64url, nowIso, randomId } from './util'

const COOKIE = 'bh_admin'
const SESSION_TTL_MS = 1000 * 60 * 60 * 12

export interface AdminRow {
  id: string
  email: string
  password_hash: string
  created_at: string
}

type AdminContext = { Bindings: Env; Variables: { admin: AdminRow } }

async function sessionKey(env: Env): Promise<CryptoKey> {
  const secret = env.SESSION_SECRET || (await getSetting(env, 'session_secret')) || 'blackhole-fallback'
  return crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
    'verify',
  ])
}

async function sign(env: Env, value: string): Promise<string> {
  const key = await sessionKey(env)
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value))
  return b64url(sig)
}

// Cloudflare Workers' WebCrypto rejects PBKDF2 above 100,000 iterations
// (NotSupportedError), so 100,000 is the strongest value the runtime allows.
const PBKDF2_ITERATIONS = 100_000
const PBKDF2_MAX = 100_000

export async function hashPassword(password: string): Promise<string> {
  const salt = randomId(16)
  const iterations = PBKDF2_ITERATIONS
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations, hash: 'SHA-256' },
    key,
    256,
  )
  return `pbkdf2$${iterations}$${salt}$${b64url(bits)}`
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split('$')
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false
  const iterations = Number(parts[1])
  const salt = parts[2]
  const expected = parts[3]
  // Too few rounds is a weak hash; above the runtime cap the derivation throws.
  if (!Number.isFinite(iterations) || iterations < 10_000 || iterations > PBKDF2_MAX) return false
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations, hash: 'SHA-256' },
    key,
    256,
  )
  const actual = b64url(bits)
  // constant-time-ish comparison
  if (actual.length !== expected.length) return false
  let diff = 0
  for (let i = 0; i < actual.length; i++) diff |= actual.charCodeAt(i) ^ expected.charCodeAt(i)
  return diff === 0
}

export async function createSession(c: Context<AdminContext>, adminId: string) {
  const expires = Date.now() + SESSION_TTL_MS
  const payload = `${adminId}.${expires}`
  const token = `${payload}.${await sign(c.env, payload)}`
  const secure = new URL(c.req.url).protocol === 'https:'
  setCookie(c, COOKIE, token, {
    httpOnly: true,
    sameSite: 'Lax',
    secure,
    path: '/',
    maxAge: SESSION_TTL_MS / 1000,
  })
}

export function clearSession(c: Context<AdminContext>) {
  deleteCookie(c, COOKIE, { path: '/' })
}

export async function currentAdmin(c: Context<AdminContext>): Promise<AdminRow | null> {
  const token = getCookie(c, COOKIE)
  if (!token) return null
  const parts = token.split('.')
  if (parts.length !== 3) return null
  const [adminId, expires, sig] = parts
  if (!adminId || !expires || Number(expires) < Date.now()) return null
  const expected = await sign(c.env, `${adminId}.${expires}`)
  if (expected !== sig) return null
  const admin = await c.env.DB.prepare('SELECT id, email, password_hash, created_at FROM admins WHERE id = ?')
    .bind(adminId)
    .first<AdminRow>()
  return admin ?? null
}

export async function requireAdmin(c: Context<AdminContext>, next: Next) {
  const admin = await currentAdmin(c)
  if (!admin) return c.json({ error: 'Authentication required' }, 401)
  c.set('admin', admin)
  await next()
}

export async function throttleLogin(env: Env, identifier: string, limit = 8, windowMs = 15 * 60 * 1000) {
  const since = new Date(Date.now() - windowMs).toISOString()
  const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM login_attempts WHERE identifier = ? AND created_at > ?')
    .bind(identifier, since)
    .first<{ n: number }>()
  return (row?.n ?? 0) < limit
}

export async function recordLoginAttempt(env: Env, identifier: string) {
  await env.DB.prepare('INSERT INTO login_attempts (id, identifier, created_at) VALUES (?, ?, ?)')
    .bind(randomId(), identifier, nowIso())
    .run()
}

export async function clearLoginAttempts(env: Env, identifier: string) {
  await env.DB.prepare('DELETE FROM login_attempts WHERE identifier = ?').bind(identifier).run()
}

export async function adminCount(env: Env): Promise<number> {
  const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM admins').first<{ n: number }>()
  return row?.n ?? 0
}

export function decodePayload(value: string): string {
  return fromB64url(value)
}
