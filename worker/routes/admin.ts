import { Hono } from 'hono'
import {
  adminCount,
  clearLoginAttempts,
  clearSession,
  createSession,
  currentAdmin,
  hashPassword,
  recordLoginAttempt,
  requireAdmin,
  throttleLogin,
  verifyPassword,
  type AdminRow,
} from '../auth'
import { findOrder, findOrderItems, fulfilOrder, orderTimeline, publicOrder, releaseCoupon } from '../orders'
import { gatewayAvailability } from '../payments'
import { lookupLitecoinTx } from '../litecoin'
import { cleanText, isValidEmail, normalizeEmail, nowIso, randomId, safeJsonParse, toInt } from '../util'
import { clientIp, hitRateLimit } from '../rate-limit'
import { discordConfigured, notifyTest } from '../discord'

type AdminContext = { Bindings: Env; Variables: { admin: AdminRow } }

export const adminRoutes = new Hono<AdminContext>()

const CATEGORIES = ['accounts', 'capes', 'discord']
const DELIVERY_TYPES = ['instant', 'manual', 'key']
const ORDER_STATUSES = ['pending_payment', 'processing', 'delivered', 'cancelled', 'refunded']

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}

function clientKey(c: { req: { header(name: string): string | undefined } }): string {
  return c.req.header('cf-connecting-ip') || c.req.header('x-forwarded-for') || 'local'
}

/** Constant-time comparison for the one-time setup token. */
function sameSecret(expected: string, given: string): boolean {
  if (expected.length !== given.length) return false
  let diff = 0
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ given.charCodeAt(i)
  return diff === 0
}

adminRoutes.get('/setup-status', async (c) => {
  const count = await adminCount(c.env)
  return c.json({ needsSetup: count === 0, requiresToken: Boolean(c.env.ADMIN_SETUP_TOKEN) })
})

adminRoutes.post('/setup', async (c) => {
  const limiter = await hitRateLimit(c.env, `admin-setup:${clientIp(c)}`, 10, 10 * 60 * 1000)
  if (limiter.limited) {
    return c.json({ error: 'Too many setup attempts. Try again in a few minutes.' }, 429)
  }

  const count = await adminCount(c.env)
  if (count > 0) return c.json({ error: 'An administrator account already exists.' }, 403)

  let body: { email?: string; password?: string; token?: string }
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid request body' }, 400)
  }

  // A public deployment must prove it is the owner. Cloudflare always adds a
  // client-IP header; a host without one is local development, where the
  // one-time form stays available. ADMIN_EMAIL + ADMIN_PASSWORD is the other
  // supported path and creates the account before the site is reachable.
  if (c.env.ADMIN_SETUP_TOKEN) {
    if (!sameSecret(c.env.ADMIN_SETUP_TOKEN, String(body.token ?? ''))) {
      return c.json({ error: 'Setup token is incorrect.' }, 403)
    }
  } else if (c.req.header('cf-connecting-ip') || c.req.header('x-forwarded-for')) {
    return c.json(
      {
        error:
          'Admin setup is locked. Set ADMIN_SETUP_TOKEN (or ADMIN_EMAIL and ADMIN_PASSWORD) in the server environment, then reload.',
      },
      403,
    )
  }

  const email = normalizeEmail(cleanText(body.email, 160))
  const password = String(body.password ?? '')
  if (!isValidEmail(email)) return c.json({ error: 'Enter a valid email address.' }, 400)
  if (password.length < 10) return c.json({ error: 'Use a password of at least 10 characters.' }, 400)

  const id = randomId()
  const hash = await hashPassword(password)
  await c.env.DB.prepare('INSERT INTO admins (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)')
    .bind(id, email, hash, nowIso())
    .run()
  await createSession(c, id)
  return c.json({ ok: true, admin: { id, email } })
})

adminRoutes.post('/login', async (c) => {
  let body: { email?: string; password?: string }
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid request body' }, 400)
  }
  const email = normalizeEmail(cleanText(body.email, 160))
  const password = String(body.password ?? '')
  const identifier = `${clientKey(c)}:${email}`

  if (!(await throttleLogin(c.env, identifier))) {
    return c.json({ error: 'Too many attempts. Try again in 15 minutes.' }, 429)
  }

  const admin = await c.env.DB.prepare('SELECT * FROM admins WHERE email = ?').bind(email).first<AdminRow>()
  const valid = admin ? await verifyPassword(password, admin.password_hash) : false
  if (!admin || !valid) {
    await recordLoginAttempt(c.env, identifier)
    return c.json({ error: 'Invalid email or password.' }, 401)
  }

  await clearLoginAttempts(c.env, identifier)
  await createSession(c, admin.id)
  return c.json({ ok: true, admin: { id: admin.id, email: admin.email } })
})

adminRoutes.post('/logout', (c) => {
  clearSession(c)
  return c.json({ ok: true })
})

adminRoutes.get('/me', async (c) => {
  const admin = await currentAdmin(c)
  return c.json({ admin: admin ? { id: admin.id, email: admin.email } : null })
})

adminRoutes.use('/*', requireAdmin)

adminRoutes.get('/overview', async (c) => {
  const db = c.env.DB
  const [all, paid, pending, tickets] = await Promise.all([
    db.prepare('SELECT COUNT(*) AS n FROM orders').first<{ n: number }>(),
    db.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(total), 0) AS revenue FROM orders WHERE payment_status = 'paid'`).first<{
      n: number
      revenue: number
    }>(),
    db.prepare(`SELECT COUNT(*) AS n FROM orders WHERE payment_status = 'unpaid'`).first<{ n: number }>(),
    db.prepare(`SELECT COUNT(*) AS n FROM support_tickets WHERE status = 'open'`).first<{ n: number }>(),
  ])

  const since = new Date(Date.now() - 13 * 86400000).toISOString()
  const daily = await db
    .prepare(
      `SELECT substr(paid_at, 1, 10) AS day, COUNT(*) AS orders, COALESCE(SUM(total), 0) AS revenue
       FROM orders WHERE payment_status = 'paid' AND paid_at >= ?
       GROUP BY day ORDER BY day ASC`,
    )
    .bind(since)
    .all<{ day: string; orders: number; revenue: number }>()

  const top = await db
    .prepare(
      `SELECT oi.name AS name, SUM(oi.qty) AS qty, SUM(oi.line_total) AS revenue
       FROM order_items oi JOIN orders o ON o.id = oi.order_id
       WHERE o.payment_status = 'paid'
       GROUP BY oi.name ORDER BY revenue DESC LIMIT 6`,
    )
    .all<{ name: string; qty: number; revenue: number }>()

  const recent = await db
    .prepare('SELECT order_number, customer_name, total, status, payment_status, created_at FROM orders ORDER BY created_at DESC LIMIT 8')
    .all()
  const lowStock = await db
    .prepare('SELECT id, name, stock FROM products WHERE active = 1 AND stock <= 3 ORDER BY stock ASC LIMIT 6')
    .all()

  return c.json({
    orders: { total: all?.n ?? 0, paid: paid?.n ?? 0, pending: pending?.n ?? 0 },
    revenue: paid?.revenue ?? 0,
    openTickets: tickets?.n ?? 0,
    daily: daily.results ?? [],
    topProducts: top.results ?? [],
    recentOrders: recent.results ?? [],
    lowStock: lowStock.results ?? [],
    gateways: gatewayAvailability(c.env),
  })
})

adminRoutes.get('/products', async (c) => {
  const rows = await c.env.DB.prepare(
    `SELECT p.*,
       (SELECT COUNT(*) FROM product_keys k WHERE k.product_id = p.id AND k.used = 0) AS available_items,
       (SELECT COUNT(*) FROM product_keys k WHERE k.product_id = p.id AND k.used = 1) AS sold_items
     FROM products p ORDER BY p.sort_order ASC, p.created_at ASC`,
  ).all<Record<string, unknown>>()
  const products = (rows.results ?? []).map((row) => ({
    ...row,
    features: safeJsonParse<string[]>(String(row.features ?? '[]'), []),
    active: Number(row.active) === 1,
    featured: Number(row.featured) === 1,
    available_items: Number(row.available_items ?? 0),
    sold_items: Number(row.sold_items ?? 0),
  }))
  return c.json({ products })
})

adminRoutes.post('/products', async (c) => {
  let body: Record<string, unknown>
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid request body' }, 400)
  }

  const name = cleanText(body.name, 120)
  const category = cleanText(body.category, 20)
  const price = toInt(body.price, 0)
  if (name.length < 2) return c.json({ error: 'Product name is required.' }, 400)
  if (!CATEGORIES.includes(category)) return c.json({ error: 'Choose a valid category.' }, 400)
  if (price < 1) return c.json({ error: 'Price must be at least ৳1.' }, 400)

  let slug = slugify(cleanText(body.slug, 60) || name)
  const clash = await c.env.DB.prepare('SELECT id FROM products WHERE slug = ?').bind(slug).first()
  if (clash) slug = `${slug}-${Math.floor(Math.random() * 9000 + 1000)}`

  const features = Array.isArray(body.features) ? (body.features as unknown[]).map((f) => cleanText(f, 160)).slice(0, 8) : []
  const delivery = DELIVERY_TYPES.includes(String(body.delivery)) ? String(body.delivery) : 'manual'
  const id = randomId(10)
  const stamp = nowIso()

  await c.env.DB.prepare(
    `INSERT INTO products (id, slug, name, category, price, description, features, image, stock, active, featured,
       delivery, delivery_note, sort_order, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      id,
      slug,
      name,
      category,
      price,
      cleanText(body.description, 2000),
      JSON.stringify(features),
      cleanText(body.image, 500) || '/images/placeholder.svg',
      Math.max(0, toInt(body.stock, 0)),
      body.active === false ? 0 : 1,
      body.featured ? 1 : 0,
      delivery,
      cleanText(body.deliveryNote, 500),
      toInt(body.sortOrder, 50),
      stamp,
      stamp,
    )
    .run()

  return c.json({ ok: true, id, slug })
})

adminRoutes.patch('/products/:id', async (c) => {
  const id = c.req.param('id')
  let body: Record<string, unknown>
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid request body' }, 400)
  }

  const existing = await c.env.DB.prepare('SELECT * FROM products WHERE id = ?').bind(id).first<Record<string, unknown>>()
  if (!existing) return c.json({ error: 'Product not found.' }, 404)

  const sets: string[] = []
  const values: unknown[] = []
  const set = (column: string, value: unknown) => {
    sets.push(`${column} = ?`)
    values.push(value)
  }

  if (body.name !== undefined) {
    const name = cleanText(body.name, 120)
    if (name.length < 2) return c.json({ error: 'Product name is required.' }, 400)
    set('name', name)
  }
  if (body.category !== undefined) {
    if (!CATEGORIES.includes(String(body.category))) return c.json({ error: 'Invalid category.' }, 400)
    set('category', String(body.category))
  }
  if (body.price !== undefined) {
    const price = toInt(body.price, 0)
    if (price < 1) return c.json({ error: 'Price must be at least ৳1.' }, 400)
    set('price', price)
  }
  if (body.stock !== undefined) set('stock', Math.max(0, toInt(body.stock, 0)))
  if (body.description !== undefined) set('description', cleanText(body.description, 2000))
  if (body.deliveryNote !== undefined) set('delivery_note', cleanText(body.deliveryNote, 500))
  if (body.image !== undefined) set('image', cleanText(body.image, 500))
  if (body.features !== undefined) {
    const features = Array.isArray(body.features)
      ? (body.features as unknown[]).map((f) => cleanText(f, 160)).filter(Boolean).slice(0, 8)
      : []
    set('features', JSON.stringify(features))
  }
  if (body.active !== undefined) set('active', body.active ? 1 : 0)
  if (body.featured !== undefined) set('featured', body.featured ? 1 : 0)
  if (body.delivery !== undefined) {
    if (!DELIVERY_TYPES.includes(String(body.delivery))) return c.json({ error: 'Invalid delivery type.' }, 400)
    set('delivery', String(body.delivery))
  }
  if (body.sortOrder !== undefined) set('sort_order', toInt(body.sortOrder, 50))

  if (!sets.length) return c.json({ error: 'Nothing to update.' }, 400)
  set('updated_at', nowIso())
  values.push(id)

  await c.env.DB.prepare(`UPDATE products SET ${sets.join(', ')} WHERE id = ?`)
    .bind(...values)
    .run()
  return c.json({ ok: true })
})

adminRoutes.delete('/products/:id', async (c) => {
  const id = c.req.param('id')
  const used = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM order_items WHERE product_id = ?')
    .bind(id)
    .first<{ n: number }>()
  if (used && used.n > 0) {
    await c.env.DB.prepare('UPDATE products SET active = 0, updated_at = ? WHERE id = ?').bind(nowIso(), id).run()
    return c.json({ ok: true, mode: 'archived' })
  }
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM product_keys WHERE product_id = ?').bind(id),
    c.env.DB.prepare('DELETE FROM products WHERE id = ?').bind(id),
  ])
  return c.json({ ok: true, mode: 'deleted' })
})

adminRoutes.post('/products/:id/keys', async (c) => {
  const id = c.req.param('id')
  const product = await c.env.DB.prepare('SELECT id FROM products WHERE id = ?').bind(id).first()
  if (!product) return c.json({ error: 'Product not found.' }, 404)

  let body: { keys?: unknown }
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid request body' }, 400)
  }
  const raw = Array.isArray(body.keys) ? body.keys : String(body.keys ?? '').split('\n')
  const keys = raw.map((k) => cleanText(k, 300)).filter(Boolean).slice(0, 200)
  if (!keys.length) return c.json({ error: 'Paste at least one delivery key.' }, 400)

  const stamp = nowIso()
  const statements = keys.map((secret) =>
    c.env.DB.prepare(
      `INSERT INTO product_keys (id, product_id, secret, used, created_at) VALUES (?, ?, ?, 0, ?)`,
    ).bind(randomId(), id, secret, stamp),
  )
  await c.env.DB.batch(statements)
  await syncProductStock(c.env, id)
  return c.json({ ok: true, added: keys.length })
})

adminRoutes.get('/products/:id/keys', async (c) => {
  const id = c.req.param('id')
  const available = await c.env.DB.prepare(
    'SELECT COUNT(*) AS n FROM product_keys WHERE product_id = ? AND used = 0',
  )
    .bind(id)
    .first<{ n: number }>()
  const used = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM product_keys WHERE product_id = ? AND used = 1')
    .bind(id)
    .first<{ n: number }>()
  return c.json({ available: available?.n ?? 0, used: used?.n ?? 0 })
})

/** Adds stock items to a product. One line is one unique delivery item. */
async function addStockItems(env: Env, productId: string, raw: unknown): Promise<number> {
  const list = Array.isArray(raw) ? raw : String(raw ?? '').split('\n')
  const items = list
    .map((item) => cleanText(item, 2000))
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 500)
  if (!items.length) return 0
  const stamp = nowIso()
  await env.DB.batch(
    items.map((secret) =>
      env.DB.prepare('INSERT INTO product_keys (id, product_id, secret, used, created_at) VALUES (?, ?, ?, 0, ?)').bind(
        randomId(),
        productId,
        secret,
        stamp,
      ),
    ),
  )
  await syncProductStock(env, productId)
  return items.length
}

/** A product that uses stock items keeps products.stock equal to the unused count. */
async function syncProductStock(env: Env, productId: string) {
  await env.DB.prepare(
    `UPDATE products SET stock = CASE
       WHEN EXISTS (SELECT 1 FROM product_keys WHERE product_id = products.id)
         THEN (SELECT COUNT(*) FROM product_keys WHERE product_id = products.id AND used = 0)
       ELSE stock END,
       updated_at = ?
     WHERE id = ?`,
  )
    .bind(nowIso(), productId)
    .run()
}

adminRoutes.get('/inventory', async (c) => {
  const db = c.env.DB
  const [products, totals, recent] = await Promise.all([
    db
      .prepare(
        `SELECT p.id, p.name, p.slug, p.category, p.price, p.stock, p.active, p.delivery,
           (SELECT COUNT(*) FROM product_keys k WHERE k.product_id = p.id AND k.used = 0) AS available_items,
           (SELECT COUNT(*) FROM product_keys k WHERE k.product_id = p.id) AS key_count,
           (SELECT COALESCE(SUM(oi.qty), 0) FROM order_items oi JOIN orders o ON o.id = oi.order_id
             WHERE oi.product_id = p.id AND o.payment_status = 'paid') AS sold_items
         FROM products p ORDER BY p.sort_order ASC, p.name ASC`,
      )
      .all<Record<string, unknown>>(),
    db
      .prepare(
        'SELECT COUNT(*) AS products FROM products',
      )
      .first<{ products: number }>(),
    db
      .prepare(
        `SELECT k.id AS item_id, k.secret, k.used, k.used_at, k.created_at, p.name AS product_name,
           o.order_number, o.customer_email, o.paid_at
         FROM product_keys k
         JOIN products p ON p.id = k.product_id
         LEFT JOIN orders o ON o.id = k.order_id
         ORDER BY k.used DESC, COALESCE(k.used_at, k.created_at) DESC LIMIT 20`,
      )
      .all<Record<string, unknown>>(),
  ])

  const list = (products.results ?? []).map((row) => {
    // A product with stock items sells those items; older products keep using
    // the numeric stock counter they were created with.
    const managed = Number(row.key_count ?? 0) > 0
    const available = managed ? Number(row.available_items ?? 0) : Number(row.stock ?? 0)
    const sold = Number(row.sold_items ?? 0)
    return {
      ...row,
      available,
      sold,
      stock: available,
      active: Number(row.active) === 1,
      low: available > 0 && available <= 3,
      outOfStock: available <= 0,
    }
  })

  return c.json({
    summary: {
      products: totals?.products ?? list.length,
      available: list.reduce((sum, item) => sum + item.available, 0),
      sold: list.reduce((sum, item) => sum + item.sold, 0),
      lowStock: list.filter((p) => p.low).length,
      outOfStock: list.filter((p) => p.outOfStock).length,
    },
    products: list,
    recent: recent.results ?? [],
  })
})

adminRoutes.get('/products/:id/stock', async (c) => {
  const id = c.req.param('id')
  const product = await c.env.DB.prepare('SELECT id, name, stock FROM products WHERE id = ?').bind(id).first()
  if (!product) return c.json({ error: 'Product not found.' }, 404)
  const rows = await c.env.DB.prepare(
    `SELECT k.id, k.secret, k.used, k.used_at, k.created_at, o.order_number, o.customer_email
     FROM product_keys k LEFT JOIN orders o ON o.id = k.order_id
     WHERE k.product_id = ? ORDER BY k.used ASC, k.rowid DESC`,
  )
    .bind(id)
    .all()
  const items = rows.results ?? []
  return c.json({
    product,
    available: items.filter((item) => Number((item as Record<string, unknown>).used) === 0).length,
    sold: items.filter((item) => Number((item as Record<string, unknown>).used) === 1).length,
    items,
  })
})

adminRoutes.post('/products/:id/stock', async (c) => {
  const id = c.req.param('id')
  const product = await c.env.DB.prepare('SELECT id FROM products WHERE id = ?').bind(id).first()
  if (!product) return c.json({ error: 'Product not found.' }, 404)

  let body: { items?: unknown; keys?: unknown; quantity?: number }
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid request body' }, 400)
  }

  // Quantity presets (1, 2, 5, 10 or custom) create placeholder items when no
  // unique details are pasted. They can be edited later with the real details.
  const quantity = Math.min(500, Math.max(0, toInt(body.quantity, 0)))
  const raw = body.items ?? body.keys
  let added = await addStockItems(c.env, id, raw)
  if (!added && quantity > 0) {
    const placeholders = Array.from({ length: quantity }, (_, i) => `${i + 1}`)
    added = await addStockItems(c.env, id, placeholders)
  }
  if (!added) return c.json({ error: 'Paste at least one stock item, or choose a quantity.' }, 400)
  return c.json({ ok: true, added })
})

adminRoutes.patch('/stock/:itemId', async (c) => {
  const itemId = c.req.param('itemId')
  let body: { secret?: string }
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid request body' }, 400)
  }
  const secret = cleanText(body.secret, 2000).trim()
  if (!secret) return c.json({ error: 'Stock details cannot be empty.' }, 400)
  const item = await c.env.DB.prepare('SELECT id, product_id, used FROM product_keys WHERE id = ?')
    .bind(itemId)
    .first<{ id: string; product_id: string; used: number }>()
  if (!item) return c.json({ error: 'Stock item not found.' }, 404)
  if (Number(item.used) === 1) {
    return c.json({ error: 'A sold item cannot be edited. Add a new item instead.' }, 409)
  }
  await c.env.DB.prepare('UPDATE product_keys SET secret = ? WHERE id = ?').bind(secret, itemId).run()
  return c.json({ ok: true })
})

adminRoutes.delete('/stock/:itemId', async (c) => {
  const itemId = c.req.param('itemId')
  const item = await c.env.DB.prepare('SELECT id, product_id, used FROM product_keys WHERE id = ?')
    .bind(itemId)
    .first<{ id: string; product_id: string; used: number }>()
  if (!item) return c.json({ error: 'Stock item not found.' }, 404)
  if (Number(item.used) === 1) {
    return c.json({ error: 'A sold item cannot be removed. It belongs to a customer order.' }, 409)
  }
  await c.env.DB.prepare('DELETE FROM product_keys WHERE id = ? AND used = 0').bind(itemId).run()
  await syncProductStock(c.env, item.product_id)
  return c.json({ ok: true })
})

const CATEGORY_SLUG_RE = /^[a-z0-9][a-z0-9-]{0,49}$/

adminRoutes.get('/categories', async (c) => {
  const rows = await c.env.DB.prepare('SELECT id, slug, name, label, image, sort_order, active, created_at FROM categories ORDER BY sort_order ASC, name ASC').all<Record<string, unknown>>()
  return c.json({
    categories: (rows.results ?? []).map((row) => ({
      ...row,
      active: Number(row.active) === 1,
    })),
  })
})

adminRoutes.post('/categories', async (c) => {
  let body: Record<string, unknown>
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid request body' }, 400)
  }

  const name = cleanText(body.name, 60)
  const slug = cleanText(body.slug, 50) || slugify(name)
  if (name.length < 2) return c.json({ error: 'Category name is required.' }, 400)
  if (!CATEGORY_SLUG_RE.test(slug)) {
    return c.json({ error: 'Category slug may only use lowercase letters, numbers and hyphens.' }, 400)
  }
  const label = cleanText(body.label, 80) || name
  const image = cleanText(body.image, 500) || ''
  const sortOrder = toInt(body.sortOrder, 0)

  const clash = await c.env.DB.prepare('SELECT id FROM categories WHERE slug = ?').bind(slug).first()
  if (clash) {
    return c.json({ error: 'That category slug is already in use. Pick another, or reuse the existing category.' }, 409)
  }

  const id = `cat-${slug}`
  const stamp = nowIso()
  await c.env.DB.prepare(
    `INSERT INTO categories (id, slug, name, label, image, sort_order, active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`,
  )
    .bind(id, slug, name, label, image, sortOrder, stamp, stamp)
    .run()

  return c.json({ ok: true, id, slug })
})

adminRoutes.patch('/categories/:id', async (c) => {
  const id = c.req.param('id')
  let body: Record<string, unknown>
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid request body' }, 400)
  }

  const existing = await c.env.DB.prepare('SELECT * FROM categories WHERE id = ?').bind(id).first<Record<string, unknown>>()
  if (!existing) return c.json({ error: 'Category not found.' }, 404)

  const sets: string[] = []
  const values: unknown[] = []
  const set = (column: string, value: unknown) => {
    sets.push(`${column} = ?`)
    values.push(value)
  }

  if (body.name !== undefined) {
    const name = cleanText(body.name, 60)
    if (name.length < 2) return c.json({ error: 'Category name is required.' }, 400)
    set('name', name)
  }
  if (body.label !== undefined) set('label', cleanText(body.label, 80) || String(existing.label ?? name))
  if (body.image !== undefined) set('image', cleanText(String(body.image), 500))
  if (body.sortOrder !== undefined) set('sort_order', toInt(body.sortOrder, 0))
  if (body.active !== undefined) set('active', body.active ? 1 : 0)

  if (body.slug !== undefined) {
    const slug = cleanText(String(body.slug), 50)
    if (!CATEGORY_SLUG_RE.test(slug)) {
      return c.json({ error: 'Category slug may only use lowercase letters, numbers and hyphens.' }, 400)
    }
    const clash = await c.env.DB.prepare('SELECT id FROM categories WHERE slug = ? AND id != ?').bind(slug, id).first()
    if (clash) {
      return c.json({ error: 'That category slug is already in use.' }, 409)
    }
    set('slug', slug)
  }

  if (!sets.length) return c.json({ error: 'Nothing to update.' }, 400)
  set('updated_at', nowIso())
  values.push(id)

  await c.env.DB.prepare(`UPDATE categories SET ${sets.join(', ')} WHERE id = ?`).bind(...values).run()
  return c.json({ ok: true })
})

adminRoutes.delete('/categories/:id', async (c) => {
  const id = c.req.param('id')
  const used = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM products WHERE category = (SELECT slug FROM categories WHERE id = ?)')
    .bind(id)
    .first<{ n: number }>()
  if (used && used.n > 0) {
    return c.json({ error: 'Cannot delete a category that still has products. Hide it instead, or move its products first.' }, 409)
  }
  await c.env.DB.prepare('DELETE FROM categories WHERE id = ?').bind(id).run()
  return c.json({ ok: true, mode: 'deleted' })
})

const COUPON_KINDS = ['percent', 'fixed']

adminRoutes.get('/coupons', async (c) => {
  const rows = await c.env.DB.prepare('SELECT * FROM coupons ORDER BY created_at DESC').all<Record<string, unknown>>()
  return c.json({
    coupons: (rows.results ?? []).map((row) => ({ ...row, active: Number(row.active) === 1 })),
  })
})

adminRoutes.post('/coupons', async (c) => {
  let body: Record<string, unknown>
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid request body' }, 400)
  }

  const code = cleanText(body.code, 40).toUpperCase().replace(/[^A-Z0-9_-]/g, '')
  const kind = COUPON_KINDS.includes(String(body.kind)) ? String(body.kind) : 'percent'
  const value = toInt(body.value, 0)
  if (code.length < 2) {
    return c.json({ error: 'Coupon code must be at least 2 characters (letters, numbers, - or _).' }, 400)
  }
  if (kind === 'percent' && (value < 1 || value > 100)) {
    return c.json({ error: 'Percent discount must be between 1 and 100.' }, 400)
  }
  if (kind === 'fixed' && value < 1) return c.json({ error: 'Fixed discount must be at least ৳1.' }, 400)

  const stamp = nowIso()
  try {
    await c.env.DB.prepare(
      `INSERT INTO coupons (id, code, kind, value, min_subtotal, max_uses, used_count, active, expires_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)`,
    )
      .bind(
        randomId(),
        code,
        kind,
        value,
        Math.max(0, toInt(body.minSubtotal, 0)),
        Math.max(0, toInt(body.maxUses, 0)),
        body.active === false ? 0 : 1,
        cleanText(body.expiresAt, 40) || null,
        stamp,
        stamp,
      )
      .run()
  } catch (err) {
    if (String((err as Error).message ?? '').toLowerCase().includes('unique')) {
      return c.json({ error: 'A coupon with that code already exists.' }, 409)
    }
    throw err
  }
  return c.json({ ok: true, code })
})

adminRoutes.patch('/coupons/:id', async (c) => {
  const id = c.req.param('id')
  const existing = await c.env.DB.prepare('SELECT * FROM coupons WHERE id = ?').bind(id).first<Record<string, unknown>>()
  if (!existing) return c.json({ error: 'Coupon not found.' }, 404)

  let body: Record<string, unknown>
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid request body' }, 400)
  }

  const sets: string[] = []
  const values: unknown[] = []
  const set = (column: string, value: unknown) => {
    sets.push(`${column} = ?`)
    values.push(value)
  }

  if (body.code !== undefined) {
    const code = cleanText(body.code, 40).toUpperCase().replace(/[^A-Z0-9_-]/g, '')
    if (code.length < 2) return c.json({ error: 'Coupon code must be at least 2 characters.' }, 400)
    set('code', code)
  }
  if (body.kind !== undefined) {
    if (!COUPON_KINDS.includes(String(body.kind))) return c.json({ error: 'Invalid coupon type.' }, 400)
    set('kind', String(body.kind))
  }
  if (body.value !== undefined) {
    const value = toInt(body.value, 0)
    const kind = body.kind !== undefined ? String(body.kind) : String(existing.kind)
    if (kind === 'percent' && (value < 1 || value > 100)) {
      return c.json({ error: 'Percent discount must be between 1 and 100.' }, 400)
    }
    if (kind === 'fixed' && value < 1) return c.json({ error: 'Fixed discount must be at least ৳1.' }, 400)
    set('value', value)
  }
  if (body.minSubtotal !== undefined) set('min_subtotal', Math.max(0, toInt(body.minSubtotal, 0)))
  if (body.maxUses !== undefined) set('max_uses', Math.max(0, toInt(body.maxUses, 0)))
  if (body.active !== undefined) set('active', body.active ? 1 : 0)
  if (body.expiresAt !== undefined) set('expires_at', cleanText(body.expiresAt, 40) || null)

  if (!sets.length) return c.json({ error: 'Nothing to update.' }, 400)
  set('updated_at', nowIso())
  values.push(id)

  try {
    await c.env.DB.prepare(`UPDATE coupons SET ${sets.join(', ')} WHERE id = ?`)
      .bind(...values)
      .run()
  } catch (err) {
    if (String((err as Error).message ?? '').toLowerCase().includes('unique')) {
      return c.json({ error: 'A coupon with that code already exists.' }, 409)
    }
    throw err
  }
  return c.json({ ok: true })
})

adminRoutes.delete('/coupons/:id', async (c) => {
  await c.env.DB.prepare('DELETE FROM coupons WHERE id = ?').bind(c.req.param('id')).run()
  return c.json({ ok: true })
})

adminRoutes.get('/orders', async (c) => {
  const q = cleanText(c.req.query('q'), 80)
  const status = cleanText(c.req.query('status'), 30)
  const where: string[] = []
  const params: unknown[] = []
  if (q) {
    where.push('(order_number LIKE ? OR customer_email LIKE ? OR customer_name LIKE ?)')
    const like = `%${q}%`
    params.push(like, like, like)
  }
  if (status && ORDER_STATUSES.includes(status)) {
    where.push('status = ?')
    params.push(status)
  }
  const sql = `SELECT id, order_number, customer_name, customer_email, total, status, payment_status, payment_gateway,
    created_at, paid_at FROM orders ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY created_at DESC LIMIT 200`
  const rows = await c.env.DB.prepare(sql).bind(...params).all()
  return c.json({ orders: rows.results ?? [] })
})

adminRoutes.get('/orders/:orderNumber', async (c) => {
  const order = await findOrder(c.env, c.req.param('orderNumber'))
  if (!order) return c.json({ error: 'Order not found.' }, 404)
  const items = await findOrderItems(c.env, order.id)
  return c.json({ order: publicOrder(order, items, true), timeline: orderTimeline(order) })
})

adminRoutes.patch('/orders/:orderNumber', async (c) => {
  const order = await findOrder(c.env, c.req.param('orderNumber'))
  if (!order) return c.json({ error: 'Order not found.' }, 404)

  let body: { status?: string; note?: string }
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid request body' }, 400)
  }

  const sets: string[] = []
  const values: unknown[] = []
  if (body.status !== undefined) {
    if (!ORDER_STATUSES.includes(body.status)) return c.json({ error: 'Invalid status.' }, 400)
    // Refunds must go through the refund action so payment status and stock stay consistent.
    if (body.status === 'refunded') return c.json({ error: 'Use the refund action to refund an order.' }, 400)
    sets.push('status = ?')
    values.push(body.status)
  }
  if (body.note !== undefined) {
    sets.push('note = ?')
    values.push(cleanText(body.note, 1000))
  }
  if (!sets.length) return c.json({ error: 'Nothing to update.' }, 400)
  sets.push('updated_at = ?')
  values.push(nowIso(), order.order_number)

  await c.env.DB.prepare(`UPDATE orders SET ${sets.join(', ')} WHERE order_number = ?`)
    .bind(...values)
    .run()
  // A cancelled unpaid order gives its reserved coupon use back.
  if (
    body.status === 'cancelled' &&
    order.status !== 'cancelled' &&
    order.payment_status !== 'paid' &&
    order.coupon_code
  ) {
    await releaseCoupon(c.env, order.coupon_code)
  }
  return c.json({ ok: true })
})

adminRoutes.post('/orders/:orderNumber/verify-crypto', async (c) => {
  const order = await findOrder(c.env, c.req.param('orderNumber'))
  if (!order) return c.json({ error: 'Order not found.' }, 404)
  if (order.payment_status === 'paid') return c.json({ ok: true, alreadyPaid: true })
  if (!order.crypto_amount || !order.crypto_address) {
    return c.json({ error: 'This order has no Litecoin quote.' }, 409)
  }

  let body: { txid?: string }
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid request body' }, 400)
  }
  const txid = cleanText(body.txid, 80).toLowerCase()
  const reused = await c.env.DB.prepare('SELECT order_number FROM orders WHERE payment_ref = ? AND id != ?')
    .bind(txid, order.id)
    .first<{ order_number: string }>()
  if (reused) return c.json({ error: 'That transaction is already attached to another order.' }, 409)

  const lookup = await lookupLitecoinTx(c.env, txid, order.crypto_address, Number(order.crypto_amount))
  if (!lookup.ok) return c.json({ error: lookup.reason, confirmations: lookup.confirmations ?? 0 }, 409)

  const result = await fulfilOrder(c.env, order.order_number, {
    gateway: 'litecoin',
    amount: order.total,
    reference: txid,
    payload: lookup.payload,
    origin: c.env.APP_ORIGIN ? c.env.APP_ORIGIN.replace(/\/$/, '') : new URL(c.req.url).origin,
  })
  if (!result.ok) return c.json({ error: result.reason ?? 'Could not settle this payment.' }, 409)
  return c.json({ ok: true })
})

/** Manual settlement: the admin has checked the bKash/LTC transfer by hand. */
adminRoutes.post('/orders/:orderNumber/mark-paid', async (c) => {
  const order = await findOrder(c.env, c.req.param('orderNumber'))
  if (!order) return c.json({ error: 'Order not found.' }, 404)
  if (order.payment_status === 'paid') return c.json({ ok: true, alreadyPaid: true })

  let body: { reference?: string } = {}
  try {
    body = await c.req.json()
  } catch {
    // The reference is optional — fall back to the one the buyer submitted.
  }
  const reference = cleanText(body.reference, 80) || order.payment_ref || `manual-${order.order_number}`
  const gateway =
    order.payment_gateway === 'litecoin'
      ? 'litecoin'
      : order.payment_gateway === 'bkash'
        ? 'bkash'
        : 'manual'

  const result = await fulfilOrder(c.env, order.order_number, {
    gateway,
    amount: order.total,
    reference,
    payload: { source: 'admin-manual-check', method: gateway, reference },
    origin: c.env.APP_ORIGIN ? c.env.APP_ORIGIN.replace(/\/$/, '') : new URL(c.req.url).origin,
  })
  if (!result.ok) return c.json({ error: result.reason ?? 'Could not release this order.' }, 409)
  return c.json({ ok: true })
})

adminRoutes.post('/orders/:orderNumber/refund', async (c) => {
  const order = await findOrder(c.env, c.req.param('orderNumber'))
  if (!order) return c.json({ error: 'Order not found.' }, 404)
  if (order.payment_status !== 'paid') return c.json({ error: 'Only paid orders can be refunded.' }, 409)

  const items = await findOrderItems(c.env, order.id)
  const statements: D1PreparedStatement[] = [
    c.env.DB.prepare(
      `UPDATE orders SET payment_status = 'refunded', status = 'refunded', updated_at = ? WHERE order_number = ?`,
    ).bind(nowIso(), order.order_number),
    c.env.DB.prepare(
      `INSERT INTO payment_events (id, order_id, gateway, event_type, status, amount, payload, created_at)
       VALUES (?, ?, ?, 'refund', 'refunded', ?, ?, ?)`,
    ).bind(
      randomId(),
      order.order_number,
      order.payment_gateway ?? 'manual',
      order.total,
      JSON.stringify({ note: 'Refund issued from admin dashboard' }),
      nowIso(),
    ),
  ]
  for (const item of items) {
    statements.push(
      c.env.DB.prepare('UPDATE products SET stock = stock + ?, updated_at = ? WHERE id = ?').bind(
        item.qty,
        nowIso(),
        item.product_id,
      ),
    )
  }
  await c.env.DB.batch(statements)
  if (order.coupon_code) await releaseCoupon(c.env, order.coupon_code)
  return c.json({ ok: true })
})

adminRoutes.get('/support', async (c) => {
  const rows = await c.env.DB.prepare('SELECT * FROM support_tickets ORDER BY created_at DESC LIMIT 200').all()
  return c.json({ tickets: rows.results ?? [] })
})

adminRoutes.patch('/support/:id', async (c) => {
  const id = c.req.param('id')
  let body: { status?: string; reply?: string }
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid request body' }, 400)
  }
  const sets: string[] = []
  const values: unknown[] = []
  if (body.status !== undefined) {
    if (!['open', 'in_progress', 'resolved'].includes(body.status)) return c.json({ error: 'Invalid status.' }, 400)
    sets.push('status = ?')
    values.push(body.status)
  }
  if (body.reply !== undefined) {
    sets.push('admin_reply = ?')
    values.push(cleanText(body.reply, 2000))
  }
  if (!sets.length) return c.json({ error: 'Nothing to update.' }, 400)
  sets.push('updated_at = ?')
  values.push(nowIso(), id)
  await c.env.DB.prepare(`UPDATE support_tickets SET ${sets.join(', ')} WHERE id = ?`)
    .bind(...values)
    .run()
  return c.json({ ok: true })
})

adminRoutes.post('/upload', async (c) => {
  if (!c.env.FILES) {
    return c.json({ error: 'Image storage is not configured. Add an R2 FILES bucket to enable uploads.' }, 503)
  }
  let form: FormData
  try {
    form = await c.req.formData()
  } catch {
    return c.json({ error: 'Invalid upload.' }, 400)
  }
  const file = form.get('file')
  if (!(file instanceof File)) return c.json({ error: 'No file received.' }, 400)
  if (file.size > 3 * 1024 * 1024) return c.json({ error: 'Images must be under 3 MB.' }, 400)
  const types: Record<string, string> = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/webp': 'webp',
    'image/gif': 'gif',
  }
  const ext = types[file.type]
  if (!ext) return c.json({ error: 'Use a PNG, JPG, WebP or GIF image.' }, 400)

  const key = `products/${randomId(10)}.${ext}`
  await c.env.FILES.put(key, await file.arrayBuffer(), {
    httpMetadata: { contentType: file.type, cacheControl: 'public, max-age=31536000, immutable' },
  })
  return c.json({ ok: true, url: `/api/media/${key}` })
})

adminRoutes.get('/discord', async (c) => {
  return c.json(discordConfigured(c.env))
})

adminRoutes.post('/discord/test', async (c) => {
  const status = discordConfigured(c.env)
  if (!status.configured) {
    return c.json({ ok: false, error: 'Discord is not configured. Add DISCORD_BOT_TOKEN and DISCORD_CHANNEL_ID, or DISCORD_WEBHOOK_URL.' }, 400)
  }
  const result = await notifyTest(c.env)
  if (!result.ok) return c.json({ ok: false, error: result.error ?? 'Discord did not accept the message.' }, 502)
  return c.json({ ok: true, via: status.via })
})

adminRoutes.get('/email-outbox', async (c) => {
  const rows = await c.env.DB.prepare(
    'SELECT id, order_id, recipient, subject, status, error, created_at FROM email_outbox ORDER BY created_at DESC LIMIT 50',
  ).all()
  return c.json({ emails: rows.results ?? [] })
})
