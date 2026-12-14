import { Hono } from 'hono'
import { findOrder, fulfilOrder } from '../orders'
import { verifyDroploPayment } from '../droplo'
import { verifyAamarpay, verifySslcommerzByValId } from '../payments'
import { nowIso, randomId } from '../util'

export const webhookRoutes = new Hono<{ Bindings: Env }>()

function originOf(c: { req: { url: string }; env: Env }) {
  return c.env.APP_ORIGIN ? c.env.APP_ORIGIN.replace(/\/$/, '') : new URL(c.req.url).origin
}

async function alreadyProcessed(env: Env, id: string): Promise<boolean> {
  const row = await env.DB.prepare('SELECT id FROM webhook_events WHERE id = ?').bind(id).first<{ id: string }>()
  return Boolean(row)
}

async function remember(env: Env, id: string, gateway: string, orderNumber: string | null) {
  await env.DB.prepare('INSERT OR IGNORE INTO webhook_events (id, gateway, order_number, received_at) VALUES (?, ?, ?, ?)')
    .bind(id, gateway, orderNumber, nowIso())
    .run()
}

/**
 * SSLCommerz IPN. Payload values are never trusted: the transaction is
 * re-validated server-to-server with the merchant validator API before the
 * order is marked paid. Always answers 200 so retries stop for bad payloads.
 */
webhookRoutes.post('/sslcommerz', async (c) => {
  let form: FormData
  try {
    form = await c.req.formData()
  } catch {
    return c.text('Invalid payload', 400)
  }

  const tranId = String(form.get('tran_id') ?? '')
  const valId = String(form.get('val_id') ?? '')
  const status = String(form.get('status') ?? '')
  if (!tranId || !valId) return c.text('Missing transaction reference', 400)

  const eventId = `sslcommerz:${valId}:${status}`
  if (await alreadyProcessed(c.env, eventId)) return c.text('Already processed')

  const verification = await verifySslcommerzByValId(c.env, valId)
  // Only remember the event once the validator answered. A transient outage
  // must not permanently swallow the gateway's retry.
  const definite = verification.ok || Boolean(verification.payload)
  if (definite) await remember(c.env, eventId, 'sslcommerz', tranId)

  if (verification.ok) {
    await fulfilOrder(c.env, tranId, {
      gateway: 'sslcommerz',
      amount: verification.amount ?? 0,
      reference: verification.reference ?? valId,
      payload: verification.payload,
      origin: originOf(c),
    })
  } else {
    await c.env.DB.prepare(
      `INSERT INTO payment_events (id, order_id, gateway, event_type, status, payload, created_at)
       VALUES (?, ?, 'sslcommerz', 'webhook', ?, ?, ?)`,
    )
      .bind(randomId(), tranId, verification.reason ?? 'invalid', JSON.stringify(verification.payload ?? {}).slice(0, 2000), nowIso())
      .run()
  }

  return c.text('IPN received')
})

/**
 * Droplo Pay webhook (bKash/Nagad/Rocket). The body only names an invoice; the
 * invoice is verified with the API before the order can be released.
 */
webhookRoutes.post('/droplo', async (c) => {
  let payload: Record<string, unknown> | null = null
  try {
    payload = (await c.req.json()) as Record<string, unknown>
  } catch {
    payload = null
  }
  const invoiceId = String(payload?.invoice_id ?? c.req.query('invoice_id') ?? '')
    .replace(/[^A-Za-z0-9_-]/g, '')
    .slice(0, 128)
  if (!invoiceId) return c.text('Missing invoice id', 400)

  const eventId = `droplo:${invoiceId}`
  if (await alreadyProcessed(c.env, eventId)) return c.text('Already processed')

  const payment = await verifyDroploPayment(c.env, invoiceId)
  // A gateway or network error must not swallow the webhook: answer 200 so
  // Droplo stops retrying, and let the return page ask again.
  if ('error' in payment) return c.text('Pending', 200)
  await remember(c.env, eventId, 'droplo', payment.orderNumber ?? null)

  if (payment.status !== 'COMPLETED') return c.text('Pending', 200)
  if (!payment.orderNumber) return c.text('Missing order reference', 400)

  const order = await findOrder(c.env, payment.orderNumber)
  if (!order) return c.text('Unknown order', 400)

  if (!order.payment_invoice_id) {
    await c.env.DB.prepare('UPDATE orders SET payment_invoice_id = ?, updated_at = ? WHERE id = ?')
      .bind(invoiceId, nowIso(), order.id)
      .run()
  }

  await fulfilOrder(c.env, order.order_number, {
    gateway: 'bkash',
    amount: payment.amount ?? 0,
    reference: payment.reference || `droplo:${invoiceId}`,
    payload: payment.payload,
    origin: originOf(c),
  })
  return c.text('OK')
})

webhookRoutes.post('/aamarpay', async (c) => {
  let form: FormData
  try {
    form = await c.req.formData()
  } catch {
    return c.text('Invalid payload', 400)
  }

  const payStatus = String(form.get('pay_status') ?? form.get('status') ?? '')
  const tranId = String(form.get('mer_txnid') ?? form.get('tran_id') ?? '')
  if (!tranId) return c.text('Missing transaction reference', 400)

  const eventId = `aamarpay:${tranId}:${payStatus}`
  if (await alreadyProcessed(c.env, eventId)) return c.text('Already processed')

  if (payStatus !== 'Successful') {
    await remember(c.env, eventId, 'aamarpay', tranId)
    return c.text('Ignored')
  }

  const verification = await verifyAamarpay(c.env, tranId)
  if (verification.ok || verification.payload) await remember(c.env, eventId, 'aamarpay', tranId)
  if (verification.ok) {
    await fulfilOrder(c.env, tranId, {
      gateway: 'aamarpay',
      amount: verification.amount ?? 0,
      reference: verification.reference ?? tranId,
      payload: verification.payload,
      origin: originOf(c),
    })
  }
  return c.text('IPN received')
})
