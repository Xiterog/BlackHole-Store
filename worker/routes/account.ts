import { Hono } from 'hono'
import { verifyPassword } from '../auth'
import { clearUserSession, createUser, createUserSession, currentUser, findUserByEmail, publicUser, requireUser, type UserRow } from '../user-auth'
import { findOrder, findOrderItems, orderTimeline, publicOrder } from '../orders'
import { clientIp, hitRateLimit } from '../rate-limit'
import { cleanText, isValidEmail, normalizeEmail, nowIso, toInt } from '../util'

export const accountRoutes = new Hono<{ Bindings: Env; Variables: { user: UserRow } }>()

const MIN_PASSWORD = 8

// Orders placed as a guest are linked to the account that owns the same email
// address. The delivered item stays hidden until the order is paid.
async function userOrders(env: Env, user: UserRow) {
  const rows = await env.DB.prepare(
    `SELECT * FROM orders
     WHERE user_id = ? OR LOWER(customer_email) = ?
     ORDER BY created_at DESC LIMIT 100`,
  )
    .bind(user.id, user.email)
    .all<import('../orders').OrderRow>()

  const orders = []
  for (const order of rows.results ?? []) {
    const items = await findOrderItems(env, order.id)
    orders.push({
      orderNumber: order.order_number,
      total: order.total,
      currency: order.currency,
      status: order.status,
      paymentStatus: order.payment_status,
      createdAt: order.created_at,
      paidAt: order.paid_at,
      itemCount: items.reduce((sum, item) => sum + item.qty, 0),
      items: items.map((item) => ({
        id: item.id,
        name: item.name,
        category: item.category,
        qty: item.qty,
        unitPrice: item.unit_price,
        lineTotal: item.line_total,
        image: item.image ?? null,
        deliveryNote: item.delivery_note ?? null,
        deliveredItem: order.payment_status === 'paid' ? item.delivered_item : null,
      })),
    })
  }
  return orders
}

accountRoutes.post('/register', async (c) => {
  const limiter = await hitRateLimit(c.env, `register:${clientIp(c)}`, 10, 15 * 60 * 1000)
  if (limiter.limited) return c.json({ error: 'Too many sign-up attempts. Please try again later.' }, 429)

  let body: { name?: string; email?: string; password?: string }
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid request body' }, 400)
  }

  const name = cleanText(body.name, 80)
  const email = normalizeEmail(cleanText(body.email, 160))
  const password = String(body.password ?? '')

  if (name.length < 2) return c.json({ error: 'Please enter your name.' }, 400)
  if (!isValidEmail(email)) return c.json({ error: 'Please enter a valid email address.' }, 400)
  if (password.length < MIN_PASSWORD) {
    return c.json({ error: `Use a password of at least ${MIN_PASSWORD} characters.` }, 400)
  }

  const existing = await findUserByEmail(c.env, email)
  if (existing) return c.json({ error: 'An account with that email already exists. Please sign in.' }, 409)

  const user = await createUser(c.env, name, email, password)
  await c.env.DB.prepare(
    'UPDATE orders SET user_id = ? WHERE user_id IS NULL AND LOWER(customer_email) = ?',
  )
    .bind(user.id, email)
    .run()
  await createUserSession(c, user.id)
  return c.json({ ok: true, user: publicUser(user) })
})

accountRoutes.post('/login', async (c) => {
  let body: { email?: string; password?: string }
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid request body' }, 400)
  }

  const email = normalizeEmail(cleanText(body.email, 160))
  const password = String(body.password ?? '')
  const limiter = await hitRateLimit(c.env, `user-login:${clientIp(c)}:${email}`, 10, 15 * 60 * 1000)
  if (limiter.limited) return c.json({ error: 'Too many attempts. Please try again in 15 minutes.' }, 429)

  const user = email ? await findUserByEmail(c.env, email) : null
  const valid = user ? await verifyPassword(password, user.password_hash) : false
  if (!user || !valid) return c.json({ error: 'Invalid email or password.' }, 401)

  await createUserSession(c, user.id)
  return c.json({ ok: true, user: publicUser(user) })
})

accountRoutes.post('/logout', (c) => {
  clearUserSession(c)
  return c.json({ ok: true })
})

accountRoutes.get('/me', async (c) => {
  const user = await currentUser(c)
  if (!user) return c.json({ user: null })
  const count = await c.env.DB.prepare(
    `SELECT COUNT(*) AS n FROM orders WHERE payment_status = 'paid' AND (user_id = ? OR LOWER(customer_email) = ?)`,
  )
    .bind(user.id, user.email)
    .first<{ n: number }>()
  return c.json({ user: publicUser(user), paidOrders: count?.n ?? 0 })
})

accountRoutes.use('/*', requireUser)

accountRoutes.get('/orders', async (c) => {
  const user = c.get('user')
  return c.json({ user: publicUser(user), orders: await userOrders(c.env, user) })
})

accountRoutes.get('/dashboard', async (c) => {
  const user = c.get('user')
  const orders = await userOrders(c.env, user)
  const paid = orders.filter((order) => order.paymentStatus === 'paid')
  return c.json({
    user: publicUser(user),
    stats: {
      orders: orders.length,
      paidOrders: paid.length,
      spent: paid.reduce((sum, order) => sum + order.total, 0),
      items: paid.reduce((sum, order) => sum + order.itemCount, 0),
    },
    orders,
  })
})

accountRoutes.get('/orders/:orderNumber', async (c) => {
  const user = c.get('user')
  const order = await findOrder(c.env, c.req.param('orderNumber'))
  if (!order) return c.json({ error: 'Order not found.' }, 404)
  const owns =
    order.user_id === user.id || order.customer_email.toLowerCase() === user.email
  if (!owns) return c.json({ error: 'Order not found.' }, 404)
  const items = await findOrderItems(c.env, order.id)
  return c.json({
    order: publicOrder(order, items, order.payment_status === 'paid'),
    timeline: orderTimeline(order),
  })
})

// Updates the profile name only. The email stays fixed because it is the
// delivery address for every past order.
accountRoutes.patch('/profile', async (c) => {
  const user = c.get('user')
  let body: { name?: string }
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid request body' }, 400)
  }
  const name = cleanText(body.name, 80)
  if (name.length < 2) return c.json({ error: 'Please enter your name.' }, 400)
  await c.env.DB.prepare('UPDATE users SET name = ?, updated_at = ? WHERE id = ?')
    .bind(name, nowIso(), user.id)
    .run()
  return c.json({ ok: true, user: { ...publicUser(user), name } })
})

// Kept for the storefront: shows how many delivered items the buyer owns.
accountRoutes.get('/purchases', async (c) => {
  const user = c.get('user')
  const orders = (await userOrders(c.env, user)).filter((order) => order.paymentStatus === 'paid')
  return c.json({
    purchases: orders.map((order) => ({
      orderNumber: order.orderNumber,
      purchaseDate: order.paidAt ?? order.createdAt,
      items: order.items.map((item) => ({
        name: item.name,
        qty: item.qty,
        image: item.image,
        deliveredItem: item.deliveredItem,
      })),
    })),
  })
})

accountRoutes.post('/orders/:orderNumber/claim', async (c) => {
  const user = c.get('user')
  const order = await findOrder(c.env, c.req.param('orderNumber'))
  if (!order) return c.json({ error: 'Order not found.' }, 404)
  const sameEmail = order.customer_email.toLowerCase() === user.email
  if (!sameEmail && order.user_id && order.user_id !== user.id) {
    return c.json({ error: 'Order not found.' }, 404)
  }
  if (order.user_id !== user.id) {
    await c.env.DB.prepare('UPDATE orders SET user_id = ?, updated_at = ? WHERE id = ?')
      .bind(user.id, nowIso(), order.id)
      .run()
  }
  return c.json({ ok: true })
})

// Guards against a body that is not an object at all.
accountRoutes.post('/validate-cart', async (c) => {
  let body: { items?: { id?: string; qty?: number }[] }
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid request body' }, 400)
  }
  const ids = [...new Set((body.items ?? []).map((item) => String(item?.id ?? '')).filter(Boolean))]
  if (!ids.length) return c.json({ ok: false, error: 'Your cart is empty.' }, 400)
  const placeholders = ids.map(() => '?').join(',')
  const rows = await c.env.DB.prepare(
    `SELECT p.id, p.name, p.stock,
       (SELECT COUNT(*) FROM product_keys k WHERE k.product_id = p.id) AS key_count,
       (SELECT COUNT(*) FROM product_keys k WHERE k.product_id = p.id AND k.used = 0) AS key_available
     FROM products p WHERE p.id IN (${placeholders}) AND p.active = 1`,
  )
    .bind(...ids)
    .all<{ id: string; name: string; stock: number; key_count: number; key_available: number }>()
  const problems: string[] = []
  for (const item of body.items ?? []) {
    const row = (rows.results ?? []).find((r) => r.id === String(item?.id ?? ''))
    const qty = toInt(item?.qty, 1)
    if (!row) problems.push('One of the products is no longer available.')
    else {
      const available = row.key_count > 0 ? row.key_available : row.stock
      if (available < qty) problems.push(available > 0 ? `Only ${available} of ${row.name} left.` : `${row.name} is out of stock.`)
    }
  }
  return c.json({ ok: problems.length === 0, problems })
})
