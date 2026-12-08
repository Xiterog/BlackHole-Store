import { nowIso, randomId } from './util'

export type GatewayId = 'sslcommerz' | 'aamarpay'

export interface PaymentOrder {
  order_number: string
  total: number
  customer_name: string
  customer_email: string
  customer_discord: string | null
}

export interface PaymentInitResult {
  redirectUrl?: string
  error?: string
  code?: string
}

export function gatewayAvailability(env: Env): {
  sslcommerz: boolean
  aamarpay: boolean
  litecoin: boolean
  manual: boolean
} {
  return {
    sslcommerz: Boolean(env.SSLCOMMERZ_STORE_ID && env.SSLCOMMERZ_STORE_PASSWORD),
    aamarpay: Boolean(env.AAMARPAY_STORE_ID && env.AAMARPAY_SIGNATURE_KEY),
    litecoin: Boolean(env.LTC_ADDRESS),
    manual: Boolean(env.BKASH_NUMBER || env.LTC_ADDRESS),
  }
}

function sslBase(env: Env): string {
  const sandbox = (env.SSLCOMMERZ_SANDBOX ?? 'true') !== 'false'
  return sandbox ? 'https://sandbox.sslcommerz.com' : 'https://securepay.sslcommerz.com'
}

function aamarBase(env: Env): string {
  const sandbox = (env.AAMARPAY_SANDBOX ?? 'true') !== 'false'
  return sandbox ? 'https://sandbox.aamarpay.com' : 'https://secure.aamarpay.com'
}

async function recordEvent(
  env: Env,
  orderNumber: string,
  gateway: string,
  eventType: string,
  status: string,
  amount: number | null,
  payload: unknown,
) {
  try {
    await env.DB.prepare(
      `INSERT INTO payment_events (id, order_id, gateway, event_type, status, amount, payload, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        randomId(),
        orderNumber,
        gateway,
        eventType,
        status,
        amount === null ? null : Math.round(amount),
        JSON.stringify(payload).slice(0, 4000),
        nowIso(),
      )
      .run()
  } catch {
    // Logging must never break payment processing.
  }
}

export async function initPayment(
  env: Env,
  order: PaymentOrder,
  gateway: GatewayId,
  origin: string,
): Promise<PaymentInitResult> {
  const available = gatewayAvailability(env)
  if (!available[gateway]) {
    return {
      code: 'gateway_not_configured',
      error: `${
        gateway === 'sslcommerz' ? 'SSLCommerz' : 'aamarPay'
      } is not configured yet. Add the merchant credentials to the server environment, then retry.`,
    }
  }

  if (gateway === 'sslcommerz') {
    const body = new URLSearchParams({
      store_id: env.SSLCOMMERZ_STORE_ID!,
      store_passwd: env.SSLCOMMERZ_STORE_PASSWORD!,
      total_amount: order.total.toFixed(2),
      currency: 'BDT',
      tran_id: order.order_number,
      success_url: `${origin}/checkout/return?order=${encodeURIComponent(order.order_number)}`,
      fail_url: `${origin}/checkout/return?order=${encodeURIComponent(order.order_number)}&failed=1`,
      cancel_url: `${origin}/checkout/return?order=${encodeURIComponent(order.order_number)}&cancelled=1`,
      ipn_url: `${origin}/api/webhooks/sslcommerz`,
      cus_name: order.customer_name,
      cus_email: order.customer_email,
      cus_add1: 'Dhaka',
      cus_city: 'Dhaka',
      cus_country: 'Bangladesh',
      cus_phone: '01000000000',
      shipping_method: 'NO',
      product_name: `BlackHole MarketPlace order ${order.order_number}`,
      product_category: 'digital goods',
      product_profile: 'non-physical-goods',
      num_of_item: '1',
      value_a: order.order_number,
    })

    try {
      const res = await fetch(`${sslBase(env)}/gwprocess/v4/api.php`, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body,
        signal: AbortSignal.timeout(15000),
      })
      const data = (await res.json()) as { status?: string; GatewayPageURL?: string; failedreason?: string }
      await recordEvent(env, order.order_number, gateway, 'init', data.status ?? 'unknown', order.total, data)
      if (data.status === 'SUCCESS' && data.GatewayPageURL) {
        return { redirectUrl: data.GatewayPageURL }
      }
      return { code: 'gateway_rejected', error: data.failedreason || 'The payment gateway rejected this request.' }
    } catch {
      return { code: 'gateway_unreachable', error: 'Could not reach the payment gateway. Please try again.' }
    }
  }

  const body = {
    store_id: env.AAMARPAY_STORE_ID,
    signature_key: env.AAMARPAY_SIGNATURE_KEY,
    tran_id: order.order_number,
    amount: order.total.toFixed(2),
    currency: 'BDT',
    success_url: `${origin}/checkout/return?order=${encodeURIComponent(order.order_number)}`,
    fail_url: `${origin}/checkout/return?order=${encodeURIComponent(order.order_number)}&failed=1`,
    cancel_url: `${origin}/checkout/return?order=${encodeURIComponent(order.order_number)}&cancelled=1`,
    cus_name: order.customer_name,
    cus_email: order.customer_email,
    cus_phone: '01000000000',
    cus_add1: 'Dhaka',
    cus_city: 'Dhaka',
    cus_country: 'Bangladesh',
    desc: `BlackHole MarketPlace order ${order.order_number}`,
    type: 'json',
  }

  try {
    const res = await fetch(`${aamarBase(env)}/jsonpost.php`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    })
    const data = (await res.json()) as {
      result?: string | { result?: string; payment_url?: string }
      payment_url?: string
      message?: string
    }
    await recordEvent(env, order.order_number, gateway, 'init', String(data.result ?? 'unknown'), order.total, data)
    const nested = typeof data.result === 'object' && data.result ? data.result : null
    const url = data.payment_url || nested?.payment_url
    const ok = String(data.result) === 'true' || (nested && nested.result === 'true')
    if (ok && url) return { redirectUrl: url }
    return { code: 'gateway_rejected', error: data.message || 'The payment gateway rejected this request.' }
  } catch {
    return { code: 'gateway_unreachable', error: 'Could not reach the payment gateway. Please try again.' }
  }
}

export interface VerificationResult {
  ok: boolean
  amount?: number
  reference?: string
  reason?: string
  payload?: unknown
}

/** SSLCommerz IPN: validate the transaction server-to-server with the val_id. */
export async function verifySslcommerzByValId(env: Env, valId: string): Promise<VerificationResult> {
  if (!env.SSLCOMMERZ_STORE_ID || !env.SSLCOMMERZ_STORE_PASSWORD) {
    return { ok: false, reason: 'SSLCommerz is not configured' }
  }
  const url = new URL(`${sslBase(env)}/validator/api/validationserverAPI.php`)
  url.searchParams.set('val_id', valId)
  url.searchParams.set('store_id', env.SSLCOMMERZ_STORE_ID)
  url.searchParams.set('store_passwd', env.SSLCOMMERZ_STORE_PASSWORD)
  url.searchParams.set('format', 'json')
  url.searchParams.set('v', '1')
  try {
    const res = await fetch(url.toString(), { signal: AbortSignal.timeout(12000) })
    const data = (await res.json()) as Record<string, string>
    const ok = (data.status === 'VALID' || data.status === 'VALIDATED') && data.currency === 'BDT'
    return {
      ok,
      amount: Number(data.amount),
      reference: data.bank_tran_id || data.tran_id || valId,
      reason: ok ? undefined : data.status || 'not validated',
      payload: data,
    }
  } catch {
    return { ok: false, reason: 'Validator unreachable' }
  }
}

/** SSLCommerz transaction lookup by merchant tran_id (used by the return page). */
export async function verifySslcommerzByTranId(env: Env, tranId: string): Promise<VerificationResult> {
  if (!env.SSLCOMMERZ_STORE_ID || !env.SSLCOMMERZ_STORE_PASSWORD) {
    return { ok: false, reason: 'SSLCommerz is not configured' }
  }
  const url = new URL(`${sslBase(env)}/validator/api/merchantTransIDvalidationAPI.php`)
  url.searchParams.set('tran_id', tranId)
  url.searchParams.set('store_id', env.SSLCOMMERZ_STORE_ID)
  url.searchParams.set('store_passwd', env.SSLCOMMERZ_STORE_PASSWORD)
  url.searchParams.set('format', 'json')
  try {
    const res = await fetch(url.toString(), { signal: AbortSignal.timeout(12000) })
    const data = (await res.json()) as Record<string, unknown>
    const list = (data.element as Record<string, string>[]) || []
    const hit = list.find((row) => row.tran_id === tranId) || list[0]
    if (!hit) return { ok: false, reason: String(data.APIConnect ?? 'Transaction not found') }
    const ok = (hit.status === 'VALID' || hit.status === 'VALIDATED') && hit.currency === 'BDT'
    return {
      ok,
      amount: Number(hit.amount),
      reference: hit.bank_tran_id || hit.tran_id,
      reason: ok ? undefined : hit.status,
      payload: data,
    }
  } catch {
    return { ok: false, reason: 'Validator unreachable' }
  }
}

/** aamarPay transaction check by merchant transaction id. */
export async function verifyAamarpay(env: Env, tranId: string): Promise<VerificationResult> {
  if (!env.AAMARPAY_STORE_ID || !env.AAMARPAY_SIGNATURE_KEY) {
    return { ok: false, reason: 'aamarPay is not configured' }
  }
  const url = new URL(`${aamarBase(env)}/api/v1/trxcheck/request.php`)
  url.searchParams.set('request_id', tranId)
  url.searchParams.set('store_id', env.AAMARPAY_STORE_ID)
  url.searchParams.set('signature_key', env.AAMARPAY_SIGNATURE_KEY)
  url.searchParams.set('type', 'json')
  try {
    const res = await fetch(url.toString(), { signal: AbortSignal.timeout(12000) })
    const data = (await res.json()) as Record<string, unknown> | Record<string, unknown>[]
    const row = (Array.isArray(data) ? data[0] : data) || {}
    const payStatus = String(row.pay_status ?? row.status ?? '')
    const ok = payStatus === 'Successful' && String(row.currency ?? 'BDT') === 'BDT'
    return {
      ok,
      amount: Number(row.amount ?? 0),
      reference: String(row.pg_txnid ?? row.mmer_txnid ?? tranId),
      reason: ok ? undefined : payStatus || 'not successful',
      payload: data,
    }
  } catch {
    return { ok: false, reason: 'Verification service unreachable' }
  }
}
