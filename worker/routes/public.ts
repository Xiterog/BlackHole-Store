import { Hono } from 'hono'
import { gatewayAvailability } from '../payments'
import {
  findOrder,
  findOrderItems,
  orderTimeline,
  publicOrder,
  fulfilOrder,
  releaseCoupon,
  sendConfirmation,
} from '../orders'
import { initPayment, type GatewayId } from '../payments'
import { createLitecoinQuote, findLitecoinPayment, lookupLitecoinTx } from '../litecoin'
import { createDroploCharge, droploConfigured, verifyDroploPayment } from '../droplo'
import { clientIp, hitRateLimit } from '../rate-limit'
import { notifyOrderPlaced, notifyPaymentClaim, safeNotify } from '../discord'
import { cleanText, isValidEmail, normalizeEmail, nowIso, orderNumber, randomId, safeJsonParse, toInt } from '../util'

export const publicRoutes = new Hono<{ Bindings: Env }>()

// A buyer needs a handful of tries at most; more than this from one address in
// ten minutes is a script, not a customer.
const MANUAL_CLAIM_LIMIT = 10
const MANUAL_CLAIM_WINDOW_MS = 10 * 60 * 1000

interface ProductRow {
  id: string
  slug: string
  name: string
  category: string
  price: number
  description: string
  features: string
  image: string
  stock: number
  active: number
  featured: number
  delivery: string
  delivery_note: string
  sort_order: number
}

const CATEGORY_ART: Record<string, string> = {
  accounts: '/images/art/minecraft-account.webp',
  capes: '/images/art/aurora-cape.webp',
  discord: '/images/art/nitro-1-month-gift.webp',
}

/** Products without their own upload still show artwork for their category. */
function productImage(image: string, category: string) {
  const trimmed = (image ?? '').trim()
  if (!trimmed || trimmed === '/images/placeholder.svg') {
    return CATEGORY_ART[category] ?? '/images/placeholder.svg'
  }
  return trimmed
}

interface CouponRow {
  id: string
  code: string
  kind: string
  value: number
  min_subtotal: number
  max_uses: number
  used_count: number
  active: number
  expires_at: string | null
}

/** BDT per 1 USD for the approximate dollar price shown on products. *
 * With the current conversion 1 USD ≈ 130 BDT, the display figure is price / 130.
 * Checkout still charges the full BDT total by bKash or Litecoin; this is display
 * only. */
function usdtRate(env: Env): number | null {
  const envRate = Number(env.USDT_BDT_RATE ?? '')
  if (Number.isFinite(envRate) && envRate > 0) return envRate
  return 130
}

type CouponResult = { ok: true; discount: number; coupon: CouponRow } | { ok: false; error: string }

/** Checks a code against the database. The discount is always computed server-side. */
async function resolveCoupon(env: Env, rawCode: string, subtotal: number): Promise<CouponResult> {
  const code = cleanText(rawCode, 40).toUpperCase()
  if (!code) return { ok: false, error: 'Enter a coupon code.' }
  const coupon = await env.DB.prepare('SELECT * FROM coupons WHERE code = ?').bind(code).first<CouponRow>()
  if (!coupon || coupon.active !== 1) return { ok: false, error: 'That coupon code is not valid.' }
  if (coupon.expires_at && coupon.expires_at < nowIso()) return { ok: false, error: 'That coupon has expired.' }
  if (coupon.max_uses > 0 && coupon.used_count >= coupon.max_uses) {
    return { ok: false, error: 'That coupon has reached its usage limit.' }
  }
  if (subtotal < coupon.min_subtotal) {
    return {
      ok: false,
      error: `That coupon needs a subtotal of at least ৳${coupon.min_subtotal.toLocaleString('en-US')}.`,
    }
  }
  const raw = coupon.kind === 'percent' ? Math.round((subtotal * coupon.value) / 100) : coupon.value
  const discount = Math.max(0, Math.min(raw, subtotal))
  if (!discount) return { ok: false, error: 'That coupon does not apply to this order.' }
  return { ok: true, discount, coupon }
}

interface StockContext {
  keys: Map<string, number>
  managed: Set<string>
  reserved: Map<string, number>
}

/** Unused delivery keys per product — the real inventory for key/link stock. */
async function keyAvailability(env: Env, ids: string[]): Promise<Map<string, number>> {
  const map = new Map<string, number>()
  if (!ids.length) return map
  const placeholders = ids.map(() => '?').join(',')
  const rows = await env.DB.prepare(
    `SELECT product_id AS id, COUNT(*) AS n FROM product_keys
     WHERE used = 0 AND product_id IN (${placeholders}) GROUP BY product_id`,
  )
    .bind(...ids)
    .all<{ id: string; n: number }>()
  for (const row of rows.results ?? []) map.set(row.id, row.n)
  return map
}

/**
 * Quantity already promised to unpaid orders placed in the last 24 hours. Those
 * buyers may still pay, so the same unit cannot be sold twice. Older unpaid
 * orders stop holding stock, so an abandoned checkout does not lock the
 * catalogue forever.
 */
async function reservedStock(env: Env, ids: string[]): Promise<Map<string, number>> {
  const map = new Map<string, number>()
  if (!ids.length) return map
  const placeholders = ids.map(() => '?').join(',')
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
  const rows = await env.DB.prepare(
    `SELECT oi.product_id AS id, SUM(oi.qty) AS n
     FROM order_items oi JOIN orders o ON o.id = oi.order_id
     WHERE o.payment_status = 'unpaid' AND o.status <> 'cancelled' AND o.created_at > ?
       AND oi.product_id IN (${placeholders})
     GROUP BY oi.product_id`,
  )
    .bind(since, ...ids)
    .all<{ id: string; n: number }>()
  for (const row of rows.results ?? []) map.set(row.id, row.n)
  return map
}

async function managedProducts(env: Env, ids: string[]): Promise<Set<string>> {
  const set = new Set<string>()
  if (!ids.length) return set
  const placeholders = ids.map(() => '?').join(',')
  const rows = await env.DB.prepare(
    `SELECT DISTINCT product_id AS id FROM product_keys WHERE product_id IN (${placeholders})`,
  )
    .bind(...ids)
    .all<{ id: string }>()
  for (const row of rows.results ?? []) set.add(row.id)
  return set
}

async function stockContext(env: Env, ids: string[]): Promise<StockContext> {
  const [keys, managed, reserved] = await Promise.all([
    keyAvailability(env, ids),
    managedProducts(env, ids),
    reservedStock(env, ids),
  ])
  return { keys, managed, reserved }
}

/** A product with stock items sells only those items; older products use the counter. */
function effectiveStock(row: ProductRow, ctx: StockContext): number {
  const base = ctx.managed.has(row.id) ? (ctx.keys.get(row.id) ?? 0) : row.stock
  return Math.max(0, base - (ctx.reserved.get(row.id) ?? 0))
}

function serializeProduct(row: ProductRow, usdt: number | null, stock: number) {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.category,
    price: row.price,
    usdt: usdt ? { rate: usdt, amount: Math.round((row.price / usdt) * 100) / 100 } : null,
    description: row.description,
    features: safeJsonParse<string[]>(row.features, []),
    image: productImage(row.image, row.category),
    stock,
    available: stock > 0 && row.active === 1,
    featured: row.featured === 1,
    delivery: row.delivery,
    deliveryNote: row.delivery_note,
  }
}

function requestOrigin(c: { req: { url: string }; env: Env }) {
  if (c.env.APP_ORIGIN) return c.env.APP_ORIGIN.replace(/\/$/, '')
  return new URL(c.req.url).origin
}

publicRoutes.post('/coupons/validate', async (c) => {
  let body: { code?: string; subtotal?: number }
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid request body' }, 400)
  }
  const subtotal = toInt(body.subtotal, 0)
  if (subtotal < 1) return c.json({ error: 'Add something to your cart first.' }, 400)

  const result = await resolveCoupon(c.env, String(body.code ?? ''), subtotal)
  if (!result.ok) return c.json({ error: result.error }, 400)
  return c.json({
    ok: true,
    code: result.coupon.code,
    kind: result.coupon.kind,
    value: result.coupon.value,
    discount: result.discount,
    subtotal,
    total: subtotal - result.discount,
  })
})

publicRoutes.get('/categories', async (c) => {
  const rows = await c.env.DB.prepare('SELECT id, slug, name, label, sort_order, active FROM categories ORDER BY sort_order ASC, name ASC').all<Record<string, unknown>>()
  return c.json({
    categories: (rows.results ?? []).map((row) => ({
      ...row,
      active: Number(row.active) === 1,
    })),
  })
})

publicRoutes.get('/config', (c) => {
  const gateways = gatewayAvailability(c.env)
  return c.json({
    brand: {
      name: 'BlackHole MarketPlace',
      tagline: 'Your Digital Gaming Store.',
      discord: 'https://discord.gg/HW2qz4g5hV',
      proof: 'https://trustify.fun/u/1503426569769844746',
      supportEmail: c.env.SUPPORT_EMAIL ?? 'support@blackhole.market',
    },
    payments: {
      sslcommerz: gateways.sslcommerz,
      aamarpay: gateways.aamarpay,
      litecoin: gateways.litecoin,
      manual: gateways.manual,
      bkashAuto: droploConfigured(c.env),
      configured: gateways.sslcommerz || gateways.aamarpay || gateways.litecoin,
      bkashNumber: c.env.BKASH_NUMBER ?? null,
      ltcAddress: c.env.LTC_ADDRESS ?? null,
    },
  })
})

publicRoutes.get('/products', async (c) => {
  const category = cleanText(c.req.query('category'), 40)
  const search = cleanText(c.req.query('q'), 80)
  const sort = cleanText(c.req.query('sort'), 30) || 'featured'

  const where: string[] = ['active = 1']
  const params: unknown[] = []
  if (category && ['accounts', 'capes', 'discord'].includes(category)) {
    where.push('category = ?')
    params.push(category)
  }
  if (search) {
    where.push('(name LIKE ? OR description LIKE ? OR category LIKE ?)')
    const like = `%${search}%`
    params.push(like, like, like)
  }

  const orders: Record<string, string> = {
    featured: 'featured DESC, sort_order ASC',
    'price-asc': 'price ASC',
    'price-desc': 'price DESC',
    name: 'name ASC',
    newest: 'created_at DESC',
  }
  const orderBy = orders[sort] || orders.featured

  const rows = await c.env.DB.prepare(
    `SELECT * FROM products WHERE ${where.join(' AND ')} ORDER BY ${orderBy}`,
  )
    .bind(...params)
    .all<ProductRow>()
  const list = rows.results ?? []
  const rate = usdtRate(c.env)
  const stock = await stockContext(
    c.env,
    list.map((row) => row.id),
  )

  return c.json({
    products: list.map((row) => serializeProduct(row, rate, effectiveStock(row, stock))),
    count: list.length,
  })
})

publicRoutes.get('/products/:slug', async (c) => {
  const slug = c.req.param('slug')
  const row = await c.env.DB.prepare('SELECT * FROM products WHERE slug = ? AND active = 1')
    .bind(slug)
    .first<ProductRow>()
  if (!row) return c.json({ error: 'Product not found' }, 404)

  const related = await c.env.DB.prepare(
    'SELECT * FROM products WHERE category = ? AND id != ? AND active = 1 ORDER BY featured DESC, sort_order ASC LIMIT 4',
  )
    .bind(row.category, row.id)
    .all<ProductRow>()

  const rate = usdtRate(c.env)
  const relatedRows = related.results ?? []
  const stock = await stockContext(
    c.env,
    [row, ...relatedRows].map((item) => item.id),
  )
  return c.json({
    product: serializeProduct(row, rate, effectiveStock(row, stock)),
    related: relatedRows.map((item) => serializeProduct(item, rate, effectiveStock(item, stock))),
  })
})

interface CartInput {
  id?: string
  qty?: number
}

publicRoutes.post('/orders', async (c) => {
  let body: Record<string, unknown>
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid request body' }, 400)
  }

  const limiter = await hitRateLimit(c.env, `order-create:${clientIp(c)}`, 12, 10 * 60 * 1000)
  if (limiter.limited) {
    return c.json({ error: 'Too many orders from this connection. Please wait a few minutes.' }, 429)
  }

  const rawItems = Array.isArray(body.items) ? (body.items as CartInput[]) : []
  if (!rawItems.length) return c.json({ error: 'Your cart is empty.' }, 400)
  if (rawItems.length > 20) return c.json({ error: 'Too many items in one order.' }, 400)

  const name = cleanText(body.name, 80)
  const email = normalizeEmail(cleanText(body.email, 160))
  const discord = cleanText(body.discord, 60)
  const gateway = cleanText(body.gateway, 20) as GatewayId | ''

  if (name.length < 2) return c.json({ error: 'Please enter your full name.' }, 400)
  if (!isValidEmail(email)) return c.json({ error: 'Please enter a valid email address.' }, 400)

  const ids = [...new Set(rawItems.map((i) => String(i?.id ?? '')).filter(Boolean))]
  if (!ids.length) return c.json({ error: 'Your cart is empty.' }, 400)

  const placeholders = ids.map(() => '?').join(',')
  const found = await c.env.DB.prepare(`SELECT * FROM products WHERE id IN (${placeholders}) AND active = 1`)
    .bind(...ids)
    .all<ProductRow>()
  const productMap = new Map((found.results ?? []).map((p) => [p.id, p]))
  const stock = await stockContext(c.env, ids)

  const lines: { product: ProductRow; qty: number }[] = []
  for (const raw of rawItems) {
    const id = String(raw?.id ?? '')
    const product = productMap.get(id)
    const qty = toInt(raw?.qty, 1)
    if (!product) return c.json({ error: 'One of the products is no longer available.' }, 409)
    if (qty < 1 || qty > 10) return c.json({ error: 'Quantity must be between 1 and 10.' }, 400)
    const available = effectiveStock(product, stock)
    if (available < qty) {
      return c.json(
        {
          error:
            available > 0
              ? `Only ${available} of ${product.name} left.`
              : `${product.name} is out of stock.`,
          productId: product.id,
        },
        409,
      )
    }
    lines.push({ product, qty })
  }

  const subtotal = lines.reduce((sum, line) => sum + line.product.price * line.qty, 0)

  let discount = 0
  let couponCode: string | null = null
  const rawCoupon = cleanText(body.couponCode, 40)
  if (rawCoupon) {
    const coupon = await resolveCoupon(c.env, rawCoupon, subtotal)
    if (!coupon.ok) return c.json({ error: coupon.error }, 400)
    discount = coupon.discount
    couponCode = coupon.coupon.code
  }
  const total = subtotal - discount

  const id = randomId(12)
  const number = orderNumber()
  const accessToken = randomId(24)
  const stamp = nowIso()
  const { currentUser } = await import('../user-auth')
  const user = await currentUser(c as any)

  // Claim the coupon atomically before the order exists. A usage limit cannot
  // be exceeded by two checkouts racing for the last use; the use is given back
  // if this order is later cancelled or refunded.
  if (couponCode) {
    const claim = await c.env.DB.prepare(
      `UPDATE coupons SET used_count = used_count + 1, updated_at = ?
       WHERE code = ? AND active = 1 AND (max_uses = 0 OR used_count < max_uses)`,
    )
      .bind(stamp, couponCode)
      .run()
    if (!claim.meta?.changes) {
      return c.json({ error: 'That coupon has reached its usage limit.' }, 409)
    }
  }

  const statements: D1PreparedStatement[] = [
    c.env.DB.prepare(
      `INSERT INTO orders (id, order_number, access_token, customer_name, customer_email, customer_discord, user_id,
        subtotal, discount, coupon_code, total, currency, status, payment_status, payment_gateway, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'BDT', 'pending_payment', 'unpaid', ?, ?, ?)`,
    ).bind(
      id,
      number,
      accessToken,
      name,
      email,
      discord || null,
      user?.id ?? null,
      subtotal,
      discount,
      couponCode,
      total,
      gateway || null,
      stamp,
      stamp,
    ),
  ]

  for (const line of lines) {
    statements.push(
      c.env.DB.prepare(
        `INSERT INTO order_items (id, order_id, product_id, name, category, unit_price, qty, line_total)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        randomId(),
        id,
        line.product.id,
        line.product.name,
        line.product.category,
        line.product.price,
        line.qty,
        line.product.price * line.qty,
      ),
    )
  }

  try {
    await c.env.DB.batch(statements)
  } catch (err) {
    if (couponCode) await releaseCoupon(c.env, couponCode)
    throw err
  }

  // A Discord outage must never fail a checkout.
  await safeNotify(() =>
    notifyOrderPlaced(c.env, {
      orderNumber: number,
      customerName: name,
      customerEmail: email,
      customerDiscord: discord || null,
      total,
      paymentGateway: gateway || null,
      paymentStatus: 'unpaid',
      items: lines.map((line) => ({
        name: line.product.name,
        qty: line.qty,
        lineTotal: line.product.price * line.qty,
      })),
    }),
  )

  // bKash automatic payment: make the Droplo payment page now and send the
  // buyer straight to it. Any failure leaves the order on the manual bKash
  // path, so checkout never breaks because the gateway is down.
  let redirectUrl: string | undefined
  if (gateway === 'bkash' && droploConfigured(c.env)) {
    const returnUrl = `${requestOrigin(c)}/pay/manual?order=${encodeURIComponent(number)}&token=${encodeURIComponent(accessToken)}`
    const charge = await createDroploCharge(
      c.env,
      { order_number: number, total, customer_name: name, customer_email: email },
      returnUrl,
    )
    if (charge.paymentUrl) {
      redirectUrl = charge.paymentUrl
      // Keep the invoice id on the order: a payment that is still pending can
      // be checked again later, even when the buyer reopens this page without
      // the invoice id in the link.
      await c.env.DB.prepare(
        "UPDATE orders SET payment_method = 'droplo', payment_invoice_id = ?, updated_at = ? WHERE id = ?",
      )
        .bind(charge.invoiceId ?? null, nowIso(), id)
        .run()
    }
  }

  return c.json({
    orderNumber: number,
    token: accessToken,
    subtotal,
    discount,
    couponCode,
    total,
    currency: 'BDT',
    paymentStatus: 'unpaid',
    redirectUrl,
  })
})

publicRoutes.post('/orders/:orderNumber/pay', async (c) => {
  const number = c.req.param('orderNumber')
  let body: { token?: string; gateway?: string }
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid request body' }, 400)
  }

  const order = await findOrder(c.env, number)
  if (!order || order.access_token !== String(body.token ?? '')) {
    return c.json({ error: 'Order not found.' }, 404)
  }
  if (order.payment_status === 'paid') {
    return c.json({ error: 'This order is already paid.', alreadyPaid: true }, 409)
  }
  if (order.status === 'cancelled') return c.json({ error: 'This order was cancelled.' }, 409)

  const gateway = String(body.gateway ?? '') as GatewayId | 'litecoin'
  if (gateway !== 'sslcommerz' && gateway !== 'aamarpay' && gateway !== 'litecoin') {
    return c.json({ error: 'Select a valid payment method.' }, 400)
  }

  if (gateway === 'litecoin') {
    const quote = await createLitecoinQuote(c.env, order)
    if (!quote.quote) {
      return c.json(
        { error: quote.error, code: quote.code, orderNumber: number, token: order.access_token },
        quote.code === 'gateway_not_configured' ? 503 : 502,
      )
    }
    return c.json({ litecoin: quote.quote })
  }

  await c.env.DB.prepare('UPDATE orders SET payment_gateway = ?, updated_at = ? WHERE id = ?')
    .bind(gateway, nowIso(), order.id)
    .run()

  const result = await initPayment(c.env, order, gateway, requestOrigin(c))
  if (result.error) {
    return c.json(
      { error: result.error, code: result.code, orderNumber: number, token: order.access_token },
      result.code === 'gateway_not_configured' ? 503 : 502,
    )
  }
  return c.json({ redirectUrl: result.redirectUrl })
})

/**
 * Manual payment claim: the buyer sends bKash or LTC on their own, then submits
 * the transaction ID. Nothing is released here — an admin checks the payment
 * and marks the order paid from the dashboard.
 */
publicRoutes.post('/orders/:orderNumber/manual', async (c) => {
  const number = c.req.param('orderNumber')
  let body: { token?: string; reference?: string }
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid request body' }, 400)
  }

  const limiter = await hitRateLimit(
    c.env,
    `manual-claim:${clientIp(c)}`,
    MANUAL_CLAIM_LIMIT,
    MANUAL_CLAIM_WINDOW_MS,
  )
  if (limiter.limited) {
    return c.json(
      { error: 'Too many payment submissions from this connection. Please wait a few minutes and try again.' },
      429,
    )
  }

  const order = await findOrder(c.env, number)
  if (!order || order.access_token !== String(body.token ?? '')) {
    return c.json({ error: 'Order not found.' }, 404)
  }
  if (order.payment_status === 'paid') return c.json({ error: 'This order is already paid.', alreadyPaid: true }, 409)
  if (order.status === 'cancelled') return c.json({ error: 'This order was cancelled.' }, 409)
  if (order.payment_gateway !== 'bkash' && order.payment_gateway !== 'litecoin') {
    return c.json({ error: 'Choose bKash or Litecoin at checkout first.' }, 409)
  }

  const reference = cleanText(body.reference, 80)
  if (reference.length < 6) {
    return c.json({ error: 'Enter the transaction ID from your payment (at least 6 characters).' }, 400)
  }
  if (order.payment_gateway === 'litecoin' && !/^[0-9a-f]{64}$/i.test(reference)) {
    return c.json({ error: 'Enter the 64-character Litecoin transaction ID from your wallet.' }, 400)
  }

  const reused = await c.env.DB.prepare(
    'SELECT order_number FROM orders WHERE LOWER(payment_ref) = LOWER(?) AND id != ?',
  )
    .bind(reference, order.id)
    .first<{ order_number: string }>()
  if (reused) return c.json({ error: 'That transaction ID is already attached to another order.' }, 409)

  const stamp = nowIso()
  await c.env.DB.batch([
    c.env.DB.prepare(
      `UPDATE orders SET payment_ref = ?, payment_method = 'manual', updated_at = ?
       WHERE id = ? AND payment_status <> 'paid'`,
    ).bind(reference, stamp, order.id),
    c.env.DB.prepare(
      `INSERT INTO payment_events (id, order_id, gateway, event_type, status, amount, payload, created_at)
       VALUES (?, ?, ?, 'claim', 'submitted', ?, ?, ?)`,
    ).bind(
      randomId(),
      order.order_number,
      order.payment_gateway,
      Math.round(order.total),
      JSON.stringify({ reference, method: order.payment_gateway }),
      stamp,
    ),
  ])

  // The order is already saved, so a Discord outage must not fail this request.
  await safeNotify(async () => {
    const items = await findOrderItems(c.env, order.id)
    return notifyPaymentClaim(c.env, {
      orderNumber: order.order_number,
      customerName: order.customer_name,
      customerEmail: order.customer_email,
      customerDiscord: order.customer_discord,
      total: order.total,
      paymentGateway: order.payment_gateway,
      paymentStatus: order.payment_status,
      reference,
      items: items.map((item) => ({ name: item.name, qty: item.qty, lineTotal: item.line_total })),
    })
  })

  return c.json({ ok: true, reference, awaitingVerification: true })
})

publicRoutes.get('/orders/track', async (c) => {
  const limiter = await hitRateLimit(c.env, `order-track:${clientIp(c)}`, 20, 10 * 60 * 1000)
  if (limiter.limited) {
    return c.json({ error: 'Too many lookups from this connection. Please wait a few minutes.' }, 429)
  }

  const number = cleanText(c.req.query('order'), 40).toUpperCase()
  const email = normalizeEmail(cleanText(c.req.query('email'), 160))
  if (!number || !email) return c.json({ error: 'Order number and email are required.' }, 400)

  const order = await c.env.DB.prepare('SELECT * FROM orders WHERE order_number = ? COLLATE NOCASE')
    .bind(number)
    .first<import('../orders').OrderRow>()
  if (!order || order.customer_email.toLowerCase() !== email) {
    return c.json({ error: 'No order matches that number and email.' }, 404)
  }
  const items = await findOrderItems(c.env, order.id)
  return c.json({
    order: publicOrder(order, items, order.payment_status === 'paid'),
    timeline: orderTimeline(order),
  })
})

publicRoutes.get('/orders/:orderNumber', async (c) => {
  const number = c.req.param('orderNumber')
  const token = cleanText(c.req.query('token'), 80)
  const order = await findOrder(c.env, number)
  if (!order || !token || order.access_token !== token) return c.json({ error: 'Order not found.' }, 404)
  const items = await findOrderItems(c.env, order.id)
  return c.json({
    order: publicOrder(order, items, order.payment_status === 'paid'),
    timeline: orderTimeline(order),
  })
})

publicRoutes.post('/orders/:orderNumber/crypto-check', async (c) => {
  const number = c.req.param('orderNumber')
  let body: { token?: string; txid?: string }
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid request body' }, 400)
  }

  const order = await findOrder(c.env, number)
  if (!order || order.access_token !== String(body.token ?? '')) {
    return c.json({ error: 'Order not found.' }, 404)
  }
  if (order.payment_status === 'paid') return c.json({ paid: true, alreadyPaid: true })
  if (order.payment_gateway !== 'litecoin' || !order.crypto_amount || !order.crypto_address) {
    return c.json({ error: 'Start a Litecoin payment for this order first.' }, 409)
  }

  const txid = cleanText(body.txid, 80).toLowerCase()
  const reused = await c.env.DB.prepare('SELECT order_number FROM orders WHERE payment_ref = ? AND id != ?')
    .bind(txid, order.id)
    .first<{ order_number: string }>()
  if (reused) return c.json({ error: 'That transaction is already attached to another order.' }, 409)

  const lookup = await lookupLitecoinTx(c.env, txid, order.crypto_address, Number(order.crypto_amount))
  if (!lookup.ok) {
    return c.json({ error: lookup.reason, confirmations: lookup.confirmations ?? 0, pending: true }, 409)
  }

  const result = await fulfilOrder(c.env, order.order_number, {
    gateway: 'litecoin',
    amount: order.total,
    reference: txid,
    payload: lookup.payload,
    origin: requestOrigin(c),
  })
  if (!result.ok) return c.json({ error: result.reason ?? 'Could not settle this payment.' }, 409)

  const fresh = (await findOrder(c.env, number))!
  const items = await findOrderItems(c.env, fresh.id)
  return c.json({ order: publicOrder(fresh, items, true), verified: true })
})

// Watches the wallet address for this order, so the buyer never has to paste a
// transaction ID. The chain and the amount decide; nothing here trusts the
// browser.
publicRoutes.post('/orders/:orderNumber/crypto-watch', async (c) => {
  const number = c.req.param('orderNumber')
  let body: { token?: string }
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid request body' }, 400)
  }

  const order = await findOrder(c.env, number)
  if (!order || order.access_token !== String(body.token ?? '')) {
    return c.json({ error: 'Order not found.' }, 404)
  }
  if (order.payment_status === 'paid') return c.json({ paid: true, alreadyPaid: true })
  if (order.payment_gateway !== 'litecoin' || !order.crypto_amount || !order.crypto_address) {
    return c.json({ error: 'Start a Litecoin payment for this order first.' }, 409)
  }

  const since = Date.parse(order.created_at) || Date.now() - 24 * 60 * 60 * 1000
  const usedRows = await c.env.DB.prepare(
    "SELECT payment_ref FROM orders WHERE payment_gateway = 'litecoin' AND payment_ref IS NOT NULL AND id != ?",
  )
    .bind(order.id)
    .all<{ payment_ref: string }>()
  const used = new Set((usedRows.results ?? []).map((row) => row.payment_ref))

  const found = await findLitecoinPayment(c.env, order.crypto_address, Number(order.crypto_amount), since, used)
  if (!found.ok || !found.txid) {
    return c.json({ pending: true, error: found.reason }, 409)
  }

  const result = await fulfilOrder(c.env, order.order_number, {
    gateway: 'litecoin',
    amount: order.total,
    reference: found.txid,
    payload: found.payload,
    origin: requestOrigin(c),
  })
  if (!result.ok) return c.json({ error: result.reason ?? 'Could not settle this payment.' }, 409)

  const fresh = (await findOrder(c.env, number))!
  const items = await findOrderItems(c.env, fresh.id)
  return c.json({ order: publicOrder(fresh, items, true), verified: true })
})

// bKash automatic payment: start a new payment for an order whose payment was
// cancelled or never started. The new invoice replaces the old one, so a paid
// old invoice can no longer settle this order.
publicRoutes.post('/orders/:orderNumber/bkash-start', async (c) => {
  const number = c.req.param('orderNumber')
  let body: { token?: string }
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid request body' }, 400)
  }

  const order = await findOrder(c.env, number)
  if (!order || order.access_token !== String(body.token ?? '')) {
    return c.json({ error: 'Order not found.' }, 404)
  }
  if (order.payment_status === 'paid') return c.json({ error: 'This order is already paid.', alreadyPaid: true }, 409)
  if (order.status === 'cancelled') return c.json({ error: 'This order was cancelled.' }, 409)
  if (order.payment_gateway !== 'bkash') {
    return c.json({ error: 'Start a bKash payment for this order first.' }, 409)
  }
  if (!droploConfigured(c.env)) {
    return c.json({ error: 'bKash automatic payment is not configured yet.' }, 503)
  }

  const limiter = await hitRateLimit(c.env, `bkash-start:${clientIp(c)}`, 10, 10 * 60 * 1000)
  if (limiter.limited) {
    return c.json({ error: 'Too many bKash payment attempts from this connection. Please wait a few minutes.' }, 429)
  }

  const returnUrl = `${requestOrigin(c)}/pay/manual?order=${encodeURIComponent(number)}&token=${encodeURIComponent(order.access_token)}`
  const charge = await createDroploCharge(
    c.env,
    {
      order_number: order.order_number,
      total: order.total,
      customer_name: order.customer_name,
      customer_email: order.customer_email,
    },
    returnUrl,
  )
  if (!charge.paymentUrl) {
    return c.json({ error: charge.error ?? 'Could not start the bKash payment page.' }, 502)
  }

  await c.env.DB.prepare(
    "UPDATE orders SET payment_method = 'droplo', payment_invoice_id = ?, updated_at = ? WHERE id = ?",
  )
    .bind(charge.invoiceId ?? null, nowIso(), order.id)
    .run()

  return c.json({ redirectUrl: charge.paymentUrl })
})

// bKash automatic payment: the buyer comes back from the Droplo page with an
// invoice_id. The invoice is checked server-to-server; the URL decides nothing.
publicRoutes.post('/orders/:orderNumber/bkash-check', async (c) => {
  const number = c.req.param('orderNumber')
  let body: { token?: string; invoice_id?: string }
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid request body' }, 400)
  }

  const order = await findOrder(c.env, number)
  if (!order || order.access_token !== String(body.token ?? '')) {
    return c.json({ error: 'Order not found.' }, 404)
  }
  if (order.payment_status === 'paid') return c.json({ paid: true, alreadyPaid: true })
  if (order.payment_gateway !== 'bkash') {
    return c.json({ error: 'Start a bKash payment for this order first.' }, 409)
  }

  const limiter = await hitRateLimit(c.env, `bkash-check:${clientIp(c)}`, 60, 10 * 60 * 1000)
  if (limiter.limited) {
    return c.json({ error: 'Too many payment checks from this connection. Please wait a minute.' }, 429)
  }

  // The link from Droplo carries the invoice id. When it is missing, the id
  // saved on the order is used, so a pending payment can be checked again.
  const invoiceId = cleanText(body.invoice_id, 128) || cleanText(order.payment_invoice_id, 128)
  if (!invoiceId) {
    return c.json(
      { error: 'No bKash payment was started for this order.', notStarted: true },
      409,
    )
  }
  if (order.payment_invoice_id !== invoiceId) {
    await c.env.DB.prepare(
      "UPDATE orders SET payment_invoice_id = ?, updated_at = ? WHERE id = ? AND (payment_invoice_id IS NULL OR payment_invoice_id = '')",
    )
      .bind(invoiceId, nowIso(), order.id)
      .run()
  }

  const payment = await verifyDroploPayment(c.env, invoiceId)
  if ('error' in payment) return c.json({ error: payment.error, pending: true }, 502)

  if (payment.status !== 'COMPLETED') {
    return c.json(
      {
        error: `bKash has not completed this payment${payment.status ? ` (${payment.status})` : ''}. This page checks again every 20 seconds.`,
        pending: true,
        status: payment.status,
      },
      409,
    )
  }
  if (payment.orderNumber && payment.orderNumber !== order.order_number) {
    return c.json({ error: 'That payment belongs to another order.' }, 409)
  }
  if (!payment.amount || payment.amount + 0.5 < order.total) {
    return c.json(
      { error: `The payment amount is ৳${Math.round(payment.amount ?? 0)} but this order needs ৳${order.total}.` },
      409,
    )
  }

  const reference = payment.reference || `droplo:${invoiceId}`
  const reused = await c.env.DB.prepare('SELECT order_number FROM orders WHERE payment_ref = ? AND id != ?')
    .bind(reference, order.id)
    .first<{ order_number: string }>()
  if (reused) return c.json({ error: 'That payment is already attached to another order.' }, 409)

  const result = await fulfilOrder(c.env, order.order_number, {
    gateway: 'bkash',
    amount: payment.amount,
    reference,
    payload: payment.payload,
    origin: requestOrigin(c),
  })
  if (!result.ok) return c.json({ error: result.reason ?? 'Could not settle this payment.' }, 409)

  const fresh = (await findOrder(c.env, number))!
  const items = await findOrderItems(c.env, fresh.id)
  return c.json({ order: publicOrder(fresh, items, true), verified: true })
})

publicRoutes.post('/support', async (c) => {
  let body: Record<string, unknown>
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid request body' }, 400)
  }

  const limiter = await hitRateLimit(c.env, `support:${clientIp(c)}`, 5, 60 * 60 * 1000)
  if (limiter.limited) {
    return c.json({ error: 'Too many requests from this connection. Please try again later.' }, 429)
  }

  const name = cleanText(body.name, 80)
  const email = normalizeEmail(cleanText(body.email, 160))
  const subject = cleanText(body.subject, 120)
  const message = cleanText(body.message, 4000)
  const orderRef = cleanText(body.orderNumber, 40)

  if (name.length < 2) return c.json({ error: 'Please enter your name.' }, 400)
  if (!isValidEmail(email)) return c.json({ error: 'Please enter a valid email address.' }, 400)
  if (subject.length < 3) return c.json({ error: 'Please add a short subject.' }, 400)
  if (message.length < 10) return c.json({ error: 'Please describe your issue in a little more detail.' }, 400)

  const ticketNumber = `BH-SUP-${Math.floor(1000 + Math.random() * 9000)}`
  await c.env.DB.prepare(
    `INSERT INTO support_tickets (id, ticket_number, name, email, subject, message, order_number, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)`,
  )
    .bind(randomId(), ticketNumber, name, email, subject, message, orderRef || null, nowIso(), nowIso())
    .run()

  return c.json({ ticketNumber, message: 'Your request is with our team. We reply within a few hours.' })
})

export async function resendConfirmation(env: Env, orderNumberValue: string, origin: string) {
  const order = await findOrder(env, orderNumberValue)
  if (!order) return
  const items = await findOrderItems(env, order.id)
  await sendConfirmation(env, order, items, origin)
}
