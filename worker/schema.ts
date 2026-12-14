import { CATALOG, CATEGORY_LABELS } from './catalog'
import { nowIso, randomId } from './util'

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS admins (
     id TEXT PRIMARY KEY,
     email TEXT NOT NULL UNIQUE,
     password_hash TEXT NOT NULL,
     created_at TEXT NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS users (
     id TEXT PRIMARY KEY,
     name TEXT NOT NULL,
     email TEXT NOT NULL UNIQUE,
     password_hash TEXT NOT NULL,
     created_at TEXT NOT NULL,
     updated_at TEXT NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS products (
     id TEXT PRIMARY KEY,
     slug TEXT NOT NULL UNIQUE,
     name TEXT NOT NULL,
     category TEXT NOT NULL,
     price INTEGER NOT NULL,
     description TEXT NOT NULL DEFAULT '',
     features TEXT NOT NULL DEFAULT '[]',
     image TEXT NOT NULL DEFAULT '',
     stock INTEGER NOT NULL DEFAULT 0,
     active INTEGER NOT NULL DEFAULT 1,
     featured INTEGER NOT NULL DEFAULT 0,
     delivery TEXT NOT NULL DEFAULT 'manual',
     delivery_note TEXT NOT NULL DEFAULT '',
     sort_order INTEGER NOT NULL DEFAULT 0,
     created_at TEXT NOT NULL,
     updated_at TEXT NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS product_keys (
     id TEXT PRIMARY KEY,
     product_id TEXT NOT NULL,
     secret TEXT NOT NULL,
     used INTEGER NOT NULL DEFAULT 0,
     order_id TEXT,
     created_at TEXT NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS orders (
     id TEXT PRIMARY KEY,
     order_number TEXT NOT NULL UNIQUE,
     access_token TEXT NOT NULL,
     customer_name TEXT NOT NULL,
     customer_email TEXT NOT NULL,
     customer_discord TEXT,
     subtotal INTEGER NOT NULL,
     total INTEGER NOT NULL,
     currency TEXT NOT NULL DEFAULT 'BDT',
     status TEXT NOT NULL DEFAULT 'pending_payment',
     payment_status TEXT NOT NULL DEFAULT 'unpaid',
     payment_gateway TEXT,
     payment_method TEXT,
     payment_ref TEXT,
     payment_invoice_id TEXT,
     crypto_amount TEXT,
     crypto_rate TEXT,
     crypto_address TEXT,
     crypto_expires_at TEXT,
     paid_at TEXT,
     note TEXT,
     coupon_code TEXT,
     discount INTEGER NOT NULL DEFAULT 0,
     created_at TEXT NOT NULL,
     updated_at TEXT NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS order_items (
     id TEXT PRIMARY KEY,
     order_id TEXT NOT NULL,
     product_id TEXT NOT NULL,
     name TEXT NOT NULL,
     category TEXT NOT NULL,
     unit_price INTEGER NOT NULL,
     qty INTEGER NOT NULL,
     line_total INTEGER NOT NULL,
     delivered_item TEXT
   )`,
  `CREATE TABLE IF NOT EXISTS payment_events (
     id TEXT PRIMARY KEY,
     order_id TEXT,
     gateway TEXT,
     event_type TEXT,
     status TEXT,
     amount INTEGER,
     payload TEXT,
     created_at TEXT NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS webhook_events (
     id TEXT PRIMARY KEY,
     gateway TEXT NOT NULL,
     order_number TEXT,
     received_at TEXT NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS support_tickets (
     id TEXT PRIMARY KEY,
     ticket_number TEXT NOT NULL UNIQUE,
     name TEXT NOT NULL,
     email TEXT NOT NULL,
     subject TEXT NOT NULL,
     message TEXT NOT NULL,
     order_number TEXT,
     status TEXT NOT NULL DEFAULT 'open',
     admin_reply TEXT,
     created_at TEXT NOT NULL,
     updated_at TEXT NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS email_outbox (
     id TEXT PRIMARY KEY,
     order_id TEXT,
     recipient TEXT NOT NULL,
     subject TEXT NOT NULL,
     body TEXT NOT NULL,
     status TEXT NOT NULL,
     error TEXT,
     created_at TEXT NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS login_attempts (
     id TEXT PRIMARY KEY,
     identifier TEXT NOT NULL,
     created_at TEXT NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS rate_limits (
     id TEXT PRIMARY KEY,
     key TEXT NOT NULL,
     created_at TEXT NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS coupons (
     id TEXT PRIMARY KEY,
     code TEXT NOT NULL UNIQUE,
     kind TEXT NOT NULL DEFAULT 'percent',
     value INTEGER NOT NULL DEFAULT 0,
     min_subtotal INTEGER NOT NULL DEFAULT 0,
     max_uses INTEGER NOT NULL DEFAULT 0,
     used_count INTEGER NOT NULL DEFAULT 0,
     active INTEGER NOT NULL DEFAULT 1,
     expires_at TEXT,
     created_at TEXT NOT NULL,
     updated_at TEXT NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS categories (
     id TEXT PRIMARY KEY,
     slug TEXT NOT NULL UNIQUE,
     name TEXT NOT NULL,
     label TEXT NOT NULL DEFAULT '',
     image TEXT NOT NULL DEFAULT '',
     sort_order INTEGER NOT NULL DEFAULT 0,
     active INTEGER NOT NULL DEFAULT 1,
     created_at TEXT NOT NULL,
     updated_at TEXT NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS media (
     key TEXT PRIMARY KEY,
     content_type TEXT NOT NULL DEFAULT 'application/octet-stream',
     cache_control TEXT NOT NULL DEFAULT 'public, max-age=31536000, immutable',
     data TEXT NOT NULL,
     created_at TEXT NOT NULL
   )`,
  `CREATE INDEX IF NOT EXISTS idx_categories_slug ON categories(slug)`,
  `CREATE INDEX IF NOT EXISTS idx_products_category ON products(category, active)`,
  `CREATE INDEX IF NOT EXISTS idx_orders_number ON orders(order_number)`,
  `CREATE INDEX IF NOT EXISTS idx_orders_email ON orders(customer_email)`,
  `CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`,
  `CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id)`,
  `CREATE INDEX IF NOT EXISTS idx_keys_product ON product_keys(product_id, used)`,
  `CREATE INDEX IF NOT EXISTS idx_support_status ON support_tickets(status, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_events_order ON payment_events(order_id)`,
  `CREATE INDEX IF NOT EXISTS idx_rate_limits_key ON rate_limits(key, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_coupons_code ON coupons(code, active)`,
]

let ready: Promise<void> | null = null

const ART_VERSION = '2'

/** One-time refresh of the seeded catalogue art, leaving admin-uploaded media alone. */
async function syncProductArt(db: D1Database) {
  const marker = await db
    .prepare(`SELECT value FROM meta WHERE key = 'product_art_version'`)
    .first<{ value: string }>()
  if (marker?.value === ART_VERSION) return
  const stamp = nowIso()
  await db.batch(
    CATALOG.map((p) =>
      db
        .prepare(`UPDATE products SET image = ?, updated_at = ? WHERE id = ? AND image LIKE '/images/%'`)
        .bind(p.image, stamp, p.id),
    ),
  )
  await db
    .prepare(`INSERT OR REPLACE INTO meta (key, value) VALUES ('product_art_version', ?)`)
    .bind(ART_VERSION)
    .run()
}

/** Adds columns introduced after a table already exists (SQLite has no IF NOT EXISTS for columns). */
async function ensureColumns(env: Env) {
  const info = await env.DB.prepare('PRAGMA table_info(orders)').all<{ name: string }>()
  const existing = new Set((info.results ?? []).map((row) => row.name))
  const wanted: [string, string][] = [
    ['user_id', 'TEXT'],
    ['crypto_amount', 'TEXT'],
    ['crypto_rate', 'TEXT'],
    ['crypto_address', 'TEXT'],
    ['crypto_expires_at', 'TEXT'],
    ['coupon_code', 'TEXT'],
    ['discount', 'INTEGER NOT NULL DEFAULT 0'],
    ['payment_invoice_id', 'TEXT'],
  ]
  for (const [name, type] of wanted) {
    if (!existing.has(name)) await env.DB.exec(`ALTER TABLE orders ADD COLUMN ${name} ${type}`)
  }

  // Field added to stock items after the table first shipped.
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id)').run()

  const stockInfo = await env.DB.prepare('PRAGMA table_info(product_keys)').all<{ name: string }>()
  const stockCols = new Set((stockInfo.results ?? []).map((row) => row.name))
  if (!stockCols.has('used_at')) {
    await env.DB.exec('ALTER TABLE product_keys ADD COLUMN used_at TEXT')
  }
}

async function seedCategories(db: D1Database) {
  const count = await db.prepare('SELECT COUNT(*) AS n FROM categories').first<{ n: number }>()
  if (count && count.n > 0) return
  const stamp = nowIso()
  const rows = CATALOG.reduce<{ category: string; label: string }[]>((acc, p) => {
    if (acc.some((r) => r.category === p.category)) return acc
    acc.push({ category: p.category, label: CATEGORY_LABELS[p.category] ?? p.name })
    return acc
  }, [])
  const statements = rows.map((r) =>
    db
      .prepare(
        `INSERT INTO categories (id, slug, name, label, sort_order, active, created_at, updated_at)
         VALUES (?, ?, ?, ?, 0, 1, ?, ?)`,
      )
      .bind(`cat-${r.category}`, r.category, r.label, r.label, stamp, stamp),
  )
  if (statements.length) await db.batch(statements)
}

async function seedProducts(db: D1Database) {
  const stamp = nowIso()
  const statements = CATALOG.map((p) =>
    db
      .prepare(
        `INSERT OR IGNORE INTO products
         (id, slug, name, category, price, description, features, image, stock, active, featured, delivery, delivery_note, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        p.id,
        p.slug,
        p.name,
        p.category,
        p.price,
        p.description,
        JSON.stringify(p.features),
        p.image,
        p.stock,
        p.featured,
        p.delivery,
        p.deliveryNote,
        p.sortOrder,
        stamp,
        stamp,
      ),
  )
  if (statements.length) await db.batch(statements)
}

async function seedAdminFromEnv(env: Env) {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) return
  const existing = await env.DB.prepare('SELECT COUNT(*) AS n FROM admins').first<{ n: number }>()
  if (existing && existing.n > 0) return
  const { hashPassword } = await import('./auth')
  const hash = await hashPassword(env.ADMIN_PASSWORD)
  await env.DB.prepare('INSERT INTO admins (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)')
    .bind(randomId(), env.ADMIN_EMAIL.trim().toLowerCase(), hash, nowIso())
    .run()
}

async function init(env: Env) {
  const statements = SCHEMA_STATEMENTS.map((sql) => env.DB.prepare(sql))
  await env.DB.batch(statements)
  await ensureColumns(env)

  const marker = await env.DB.prepare(`SELECT value FROM meta WHERE key = 'schema_version'`).first<{ value: string }>()
  if (!marker) {
    const now = nowIso()
    await env.DB.batch([
      env.DB.prepare(`INSERT OR REPLACE INTO meta (key, value) VALUES ('schema_version', '1')`),
      env.DB.prepare(`INSERT OR REPLACE INTO meta (key, value) VALUES ('initialized_at', ?)`).bind(now),
    ])
    await seedProducts(env.DB)
    await seedCategories(env.DB)
  }

  await syncProductArt(env.DB)

  const secret = await env.DB.prepare(`SELECT value FROM settings WHERE key = 'session_secret'`).first<{ value: string }>()
  if (!secret) {
    await env.DB.prepare(`INSERT OR IGNORE INTO settings (key, value) VALUES ('session_secret', ?)`)
      .bind(`${randomId(32)}${randomId(32)}`)
      .run()
  }

  // A failed bootstrap must not make the whole storefront unavailable; the
  // one-time setup screen stays the fallback when no admin was created.
  try {
    await seedAdminFromEnv(env)
  } catch (err) {
    console.error('admin bootstrap failed', err)
  }
}

export function ensureSchema(env: Env): Promise<void> {
  if (!ready) {
    ready = init(env).catch((err) => {
      ready = null
      throw err
    })
  }
  return ready
}

export async function getSetting(env: Env, key: string): Promise<string | null> {
  const row = await env.DB.prepare('SELECT value FROM settings WHERE key = ?').bind(key).first<{ value: string }>()
  return row?.value ?? null
}
