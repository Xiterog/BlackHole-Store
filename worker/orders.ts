import { nowIso, randomId } from './util'
import { notifyOrderPaid, safeNotify } from './discord'

export interface OrderRow {
  id: string
  order_number: string
  access_token: string
  customer_name: string
  customer_email: string
  customer_discord: string | null
  subtotal: number
  total: number
  currency: string
  status: string
  payment_status: string
  payment_gateway: string | null
  payment_method: string | null
  payment_ref: string | null
  payment_invoice_id: string | null
  coupon_code: string | null
  discount: number
  crypto_amount: string | null
  crypto_rate: string | null
  crypto_address: string | null
  crypto_expires_at: string | null
  paid_at: string | null
  note: string | null
  created_at: string
  updated_at: string
}

export interface OrderItemRow {
  id: string
  order_id: string
  product_id: string
  name: string
  category: string
  unit_price: number
  qty: number
  line_total: number
  delivered_item: string | null
  image?: string
  delivery?: string
  delivery_note?: string
}

export async function findOrder(env: Env, orderNumber: string): Promise<OrderRow | null> {
  return env.DB.prepare('SELECT * FROM orders WHERE order_number = ?').bind(orderNumber).first<OrderRow>()
}

export async function findOrderItems(env: Env, orderId: string): Promise<OrderItemRow[]> {
  const res = await env.DB.prepare(
    `SELECT oi.*, p.image AS image, p.delivery AS delivery, p.delivery_note AS delivery_note
     FROM order_items oi LEFT JOIN products p ON p.id = oi.product_id
     WHERE oi.order_id = ? ORDER BY oi.rowid`,
  )
    .bind(orderId)
    .all<OrderItemRow>()
  return res.results ?? []
}

export function publicOrder(order: OrderRow, items: OrderItemRow[], revealDelivery: boolean) {
  return {
    orderNumber: order.order_number,
    customerName: order.customer_name,
    customerEmail: order.customer_email,
    subtotal: order.subtotal,
    discount: order.discount ?? 0,
    couponCode: order.coupon_code ?? null,
    total: order.total,
    currency: order.currency,
    status: order.status,
    paymentStatus: order.payment_status,
    paymentGateway: order.payment_gateway,
    paymentMethod: order.payment_method,
    paymentRef: order.payment_ref,
    paymentInvoiceId: order.payment_invoice_id ?? null,
    litecoin:
      order.payment_gateway === 'litecoin' && order.crypto_amount && order.crypto_address
        ? {
            address: order.crypto_address,
            amount: order.crypto_amount,
            rate: Number(order.crypto_rate ?? 0),
            expiresAt: order.crypto_expires_at,
          }
        : null,
    paidAt: order.paid_at,
    createdAt: order.created_at,
    updatedAt: order.updated_at,
    items: items.map((item) => ({
      id: item.id,
      name: item.name,
      category: item.category,
      unitPrice: item.unit_price,
      qty: item.qty,
      lineTotal: item.line_total,
      image: item.image ?? null,
      deliveryNote: item.delivery_note ?? null,
      deliveredItem: revealDelivery ? item.delivered_item : null,
    })),
  }
}

function confirmationTemplate(order: OrderRow, items: OrderItemRow[], origin: string) {
  const lines = items.map((i) => `  • ${i.name} × ${i.qty} — ৳${i.line_total.toLocaleString('en-US')}`)
  const paid = order.payment_status === 'paid'
  const deliveries = paid
    ? items
        .filter((i) => i.delivered_item)
        .flatMap((i) => [
          '',
          `YOUR DELIVERY — ${i.name}`,
          ...String(i.delivered_item)
            .split('\n')
            .map((line, index) => `  ${i.qty > 1 ? `${index + 1}. ` : ''}${line}`),
        ])
    : []
  return [
    `Hello ${order.customer_name},`,
    '',
    paid
      ? `Your payment for order ${order.order_number} has been verified. Thank you for shopping with BlackHole MarketPlace.`
      : `We received your order ${order.order_number}. Our team checks every bKash and Litecoin transfer by hand and will release it once your payment is verified.`,
    '',
    'ORDER SUMMARY',
    ...lines,
    '',
    `Total: ৳${order.total.toLocaleString('en-US')} (BDT)`,
    `Status: ${order.status.replace(/_/g, ' ')}`,
    ...deliveries,
    '',
    paid ? 'Your purchases stay available in your account dashboard.' : '',
    `Track your order: ${origin}/track?order=${encodeURIComponent(order.order_number)}&email=${encodeURIComponent(
      order.customer_email,
    )}`,
    `Your account: ${origin}/account`,
    '',
    'We never ask for your Microsoft or Discord password. If anyone does, it is not us.',
    '',
    '— BlackHole MarketPlace',
    'Your Digital Gaming Store.',
  ].join('\n')
}

export async function sendConfirmation(env: Env, order: OrderRow, items: OrderItemRow[], origin: string) {
  const subject = `Order ${order.order_number} — BlackHole MarketPlace`
  const body = confirmationTemplate(order, items, origin)

  if (!env.RESEND_API_KEY) {
    await env.DB.prepare(
      `INSERT INTO email_outbox (id, order_id, recipient, subject, body, status, created_at)
       VALUES (?, ?, ?, ?, ?, 'queued_no_provider', ?)`,
    )
      .bind(randomId(), order.id, order.customer_email, subject, body, nowIso())
      .run()
    return
  }

  let status = 'sent'
  let error: string | null = null
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${env.RESEND_API_KEY}`,
        'content-type': 'application/json',
      },
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({
        from: env.RESEND_FROM || 'BlackHole MarketPlace <onboarding@resend.dev>',
        to: [order.customer_email],
        subject,
        text: body,
      }),
    })
    if (!res.ok) {
      status = 'failed'
      error = `Resend HTTP ${res.status}`
    }
  } catch {
    status = 'failed'
    error = 'Network error'
  }

  await env.DB.prepare(
    `INSERT INTO email_outbox (id, order_id, recipient, subject, body, status, error, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(randomId(), order.id, order.customer_email, subject, body, status, error, nowIso())
    .run()
}

export interface FulfilInput {
  gateway: string
  amount: number
  reference: string
  payload?: unknown
  origin?: string
}

/**
 * Marks an order paid. The caller must have verified the payment first: either
 * the Litecoin chain lookup or an admin checking the bKash/LTC transfer.
 * Idempotent: repeated settlements cannot duplicate delivery.
 */
export async function fulfilOrder(env: Env, orderNumber: string, input: FulfilInput) {
  const order = await findOrder(env, orderNumber)
  if (!order) return { ok: false, reason: 'Order not found' }

  if (order.payment_status === 'paid') {
    await env.DB.prepare(
      `INSERT INTO payment_events (id, order_id, gateway, event_type, status, amount, payload, created_at)
       VALUES (?, ?, ?, 'duplicate', 'ignored', ?, ?, ?)`,
    )
      .bind(randomId(), order.order_number, input.gateway, Math.round(input.amount), 'already_paid', nowIso())
      .run()
    return { ok: true, alreadyPaid: true }
  }

  if (!Number.isFinite(input.amount) || input.amount + 0.5 < order.total) {
    await env.DB.prepare(
      `INSERT INTO payment_events (id, order_id, gateway, event_type, status, amount, payload, created_at)
       VALUES (?, ?, ?, 'verify', 'amount_mismatch', ?, ?, ?)`,
    )
      .bind(
        randomId(),
        order.order_number,
        input.gateway,
        Math.round(Number(input.amount) || 0),
        JSON.stringify({ expected: order.total, got: input.amount, payload: input.payload }).slice(0, 4000),
        nowIso(),
      )
      .run()
    return { ok: false, reason: 'Amount mismatch' }
  }

  // Claim the order atomically before touching inventory. Two simultaneous
  // settlements cannot both allocate keys or decrement stock for the same order.
  const claimStamp = nowIso()
  const claim = await env.DB.prepare(
    `UPDATE orders SET payment_status = 'paid', payment_gateway = ?, payment_ref = ?, paid_at = ?, updated_at = ?
     WHERE id = ? AND payment_status <> 'paid'`,
  )
    .bind(input.gateway, input.reference, claimStamp, claimStamp, order.id)
    .run()
  if (!claim.meta?.changes) return { ok: true, alreadyPaid: true }

  const items = await findOrderItems(env, order.id)
  const delivered = new Map<string, string[]>()
  let needsManual = false

  // Every stock item is one unique delivery reference. Each one is claimed with
  // a conditional UPDATE, so a row can only ever belong to one order and two
  // simultaneous payments cannot receive the same item.
  for (const item of items) {
    const pool = await env.DB.prepare(
      'SELECT id FROM product_keys WHERE product_id = ? AND used = 0 ORDER BY rowid LIMIT ?',
    )
      .bind(item.product_id, item.qty + 10)
      .all<{ id: string }>()

    const codes: string[] = []
    for (const candidate of pool.results ?? []) {
      if (codes.length >= item.qty) break
      const claimStamp = nowIso()
      const claim = await env.DB.prepare(
        'UPDATE product_keys SET used = 1, order_id = ?, used_at = ? WHERE id = ? AND used = 0',
      )
        .bind(order.id, claimStamp, candidate.id)
        .run()
      if (!claim.meta?.changes) continue
      const row = await env.DB.prepare('SELECT secret FROM product_keys WHERE id = ?')
        .bind(candidate.id)
        .first<{ secret: string }>()
      if (row?.secret) {
        codes.push(row.secret)
      } else {
        // An empty row cannot be delivered; put it back in the pool.
        await env.DB.prepare('UPDATE product_keys SET used = 0, order_id = NULL, used_at = NULL WHERE id = ?')
          .bind(candidate.id)
          .run()
      }
    }
    if (codes.length) delivered.set(item.id, codes)
    if (codes.length < item.qty) needsManual = true
  }

  const statements: D1PreparedStatement[] = []

  for (const item of items) {
    const codes = delivered.get(item.id)
    if (codes && codes.length) {
      statements.push(
        env.DB.prepare('UPDATE order_items SET delivered_item = ? WHERE id = ?').bind(codes.join('\n'), item.id),
      )
    } else {
      const note =
        item.delivery_note ||
        'Our team is preparing your delivery. You will receive it by email and on your order page shortly.'
      statements.push(env.DB.prepare('UPDATE order_items SET delivered_item = ? WHERE id = ?').bind(note, item.id))
    }
    // Products with stock items derive their stock from the unused rows; older
    // products without any row keep the simple counter.
    statements.push(
      env.DB.prepare(
        `UPDATE products SET stock = CASE
           WHEN EXISTS (SELECT 1 FROM product_keys WHERE product_id = products.id)
             THEN (SELECT COUNT(*) FROM product_keys WHERE product_id = products.id AND used = 0)
           ELSE MAX(stock - ?, 0) END,
           updated_at = ?
         WHERE id = ?`,
      ).bind(item.qty, nowIso(), item.product_id),
    )
  }

  const stamp = nowIso()
  statements.push(
    env.DB.prepare(`UPDATE orders SET status = ?, updated_at = ? WHERE id = ?`).bind(
      needsManual ? 'processing' : 'delivered',
      stamp,
      order.id,
    ),
    env.DB.prepare(
      `INSERT INTO payment_events (id, order_id, gateway, event_type, status, amount, payload, created_at)
       VALUES (?, ?, ?, 'verify', 'paid', ?, ?, ?)`,
    ).bind(
      randomId(),
      order.order_number,
      input.gateway,
      Math.round(input.amount),
      JSON.stringify(input.payload ?? {}).slice(0, 4000),
      stamp,
    ),
  )

  await env.DB.batch(statements)

  const updated = (await findOrder(env, orderNumber))!
  const updatedItems = await findOrderItems(env, order.id)
  if (input.origin) await sendConfirmation(env, updated, updatedItems, input.origin)

  const deliveredCount = updatedItems.reduce((sum, item) => {
    const codes = delivered.get(item.id)
    return sum + (codes ? codes.length : 0)
  }, 0)
  await safeNotify(() =>
    notifyOrderPaid(env, {
      orderNumber: updated.order_number,
      customerName: updated.customer_name,
      customerEmail: updated.customer_email,
      customerDiscord: updated.customer_discord,
      total: updated.total,
      paymentGateway: updated.payment_gateway,
      paymentStatus: updated.payment_status,
      status: updated.status,
      items: updatedItems.map((item) => ({ name: item.name, qty: item.qty, lineTotal: item.line_total })),
      deliveredCount,
    }),
  )
  return { ok: true, order: updated }
}

/** Gives a coupon use back when an order is cancelled or refunded. */
export async function releaseCoupon(env: Env, code: string) {
  await env.DB.prepare(
    `UPDATE coupons SET used_count = CASE WHEN used_count > 0 THEN used_count - 1 ELSE 0 END, updated_at = ?
     WHERE code = ?`,
  )
    .bind(nowIso(), code)
    .run()
}

export function orderTimeline(order: OrderRow) {
  const steps = [
    { key: 'created', label: 'Order placed', at: order.created_at },
    { key: 'payment', label: 'Payment verified', at: order.paid_at },
    { key: 'delivery', label: 'Digital delivery', at: order.paid_at },
    { key: 'complete', label: order.status === 'refunded' ? 'Refunded' : 'Completed', at: order.updated_at },
  ]
  return steps
}
