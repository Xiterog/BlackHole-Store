import type { Context, Next } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { getSetting } from './schema'
import { b64url, nowIso, randomId } from './util'

// Customer sessions are separate from the admin cookie, so a shopper signing
// in can never reach an admin endpoint and the other way round.
const COOKIE = 'bh_user'
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30

export interface UserRow {
  id: string
  name: string
  email: string
  password_hash: string
  created_at: string
  updated_at: string
}

type UserContext = { Bindings: Env; Variables: { user: UserRow } }

async function sessionKey(env: Env): Promise<CryptoKey> {
  const secret = env.SESSION_SECRET || (await getSetting(env, 'session_secret')) || 'blackhole-fallback'
  return crypto.subtle.importKey('raw', new TextEncoder().encode(`${secret}:customer`), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
    'verify',
  ])
}

async function sign(env: Env, value: string): Promise<string> {
  const key = await sessionKey(env)
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value))
  return b64url(sig)
}

export async function createUserSession(c: Context<UserContext>, userId: string) {
  const expires = Date.now() + SESSION_TTL_MS
  const payload = `${userId}.${expires}`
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

export function clearUserSession(c: Context<UserContext>) {
  deleteCookie(c, COOKIE, { path: '/' })
}

export async function currentUser(c: Context<UserContext>): Promise<UserRow | null> {
  const token = getCookie(c, COOKIE)
  if (!token) return null
  const parts = token.split('.')
  if (parts.length !== 3) return null
  const [userId, expires, sig] = parts
  if (!userId || !expires || Number(expires) < Date.now()) return null
  const expected = await sign(c.env, `${userId}.${expires}`)
  if (expected !== sig) return null
  const user = await c.env.DB.prepare(
    'SELECT id, name, email, password_hash, created_at, updated_at FROM users WHERE id = ?',
  )
    .bind(userId)
    .first<UserRow>()
  return user ?? null
}

export async function requireUser(c: Context<UserContext>, next: Next) {
  const user = await currentUser(c)
  if (!user) return c.json({ error: 'Please sign in first.' }, 401)
  c.set('user', user)
  await next()
}

export async function createUser(env: Env, name: string, email: string, password: string): Promise<UserRow> {
  const { hashPassword } = await import('./auth')
  const id = randomId()
  const stamp = nowIso()
  const hash = await hashPassword(password)
  await env.DB.prepare(
    'INSERT INTO users (id, name, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
  )
    .bind(id, name, email, hash, stamp, stamp)
    .run()
  return { id, name, email, password_hash: hash, created_at: stamp, updated_at: stamp }
}

export async function findUserByEmail(env: Env, email: string): Promise<UserRow | null> {
  return env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email).first<UserRow>()
}

export function publicUser(user: UserRow) {
  return { id: user.id, name: user.name, email: user.email, createdAt: user.created_at }
}
