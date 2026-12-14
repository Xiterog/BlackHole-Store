// Droplo Pay: bKash/Nagad/Rocket checkout with automatic SMS verification.
//
// Flow:
//   1. POST /api/checkout-v2 with the order total in BDT -> payment_url.
//   2. The buyer pays on that page and returns to /pay/manual with invoice_id.
//   3. POST /api/verify-payment with invoice_id -> COMPLETED, amount, metadata.
//
// The API key never leaves the server. Verify always decides; a webhook or a
// return URL only says which invoice to check.

const DEFAULT_BASE = 'https://blackhole.droplo.online'
const TIMEOUT_MS = 15000

export function droploConfigured(env: Env): boolean {
  return Boolean(env.DROPLO_API_KEY)
}

function baseUrl(env: Env): string {
  const raw = (env.DROPLO_BASE_URL || DEFAULT_BASE).trim()
  return raw.replace(/\/+$/, '').replace(/\/api$/, '')
}

interface ApiResult {
  data?: Record<string, unknown>
  error?: string
}

async function api(env: Env, endpoint: string, body: Record<string, unknown>): Promise<ApiResult> {
  if (!env.DROPLO_API_KEY) return { error: 'bKash automatic payment is not configured yet.' }
  let res: Response
  try {
    res = await fetch(`${baseUrl(env)}/api/${endpoint}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        'DROPLOPAY-API-KEY': env.DROPLO_API_KEY,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch {
    return { error: 'Could not reach the bKash payment service. Please try again.' }
  }

  let data: Record<string, unknown> | null = null
  try {
    data = (await res.json()) as Record<string, unknown>
  } catch {
    data = null
  }
  if (!data || typeof data !== 'object') {
    return { error: `The bKash payment service answered with an invalid response (HTTP ${res.status}).` }
  }
  if (!res.ok || data.status === false) {
    return {
      data,
      error: typeof data.message === 'string' && data.message ? data.message : `The bKash payment service failed (HTTP ${res.status}).`,
    }
  }
  return { data }
}

export interface DroploOrder {
  order_number: string
  total: number
  customer_name: string
  customer_email: string
}

/**
 * Creates a payment page and returns its URL. Never throws: a failure here must
 * leave the order on the manual bKash path, not break the checkout.
 */
/** Finds the Droplo invoice id in the answer, or in the payment page URL. */
function invoiceIdOf(data: Record<string, unknown>, paymentUrl: string): string | undefined {
  const clean = (value: unknown) =>
    String(value ?? '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 128) || undefined
  const direct = clean(data.invoice_id ?? data.invoiceId ?? data.invoice)
  if (direct) return direct
  try {
    const query = new URL(paymentUrl).searchParams
    return clean(query.get('invoice_id') ?? query.get('invoiceId') ?? query.get('invoice'))
  } catch {
    return undefined
  }
}

export async function createDroploCharge(
  env: Env,
  order: DroploOrder,
  returnUrl: string,
): Promise<{ paymentUrl?: string; invoiceId?: string; error?: string }> {
  const result = await api(env, 'checkout-v2', {
    full_name: order.customer_name || 'Customer',
    email: order.customer_email,
    amount: String(Math.round(order.total)),
    metadata: { order_id: order.order_number, order_number: order.order_number },
    redirect_url: returnUrl,
    // A cancelled payment comes back with this flag, so the page can say that
    // no payment was started instead of waiting for one.
    cancel_url: `${returnUrl}&cancelled=1`,
    webhook_url: `${new URL(returnUrl).origin}/api/webhooks/droplo`,
    return_type: 'GET',
  })
  if (result.error || !result.data) return { error: result.error ?? 'The bKash payment page could not be created.' }
  const url = String(result.data.payment_url ?? '')
  if (!url) return { error: 'The bKash payment service did not return a payment page.' }
  return { paymentUrl: url, invoiceId: invoiceIdOf(result.data, url) }
}

export interface DroploPayment {
  status: string
  amount?: number
  reference?: string
  orderNumber?: string
  payload?: unknown
}

/** Asks Droplo what really happened to one invoice. */
export async function verifyDroploPayment(env: Env, invoiceId: string): Promise<DroploPayment | { error: string }> {
  const id = String(invoiceId ?? '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 128)
  if (!id) return { error: 'Missing payment invoice id.' }

  const result = await api(env, 'verify-payment', { invoice_id: id })
  if (result.error || !result.data) return { error: result.error ?? 'Could not verify this payment.' }

  const data = result.data
  const metadata = (data.metadata ?? {}) as Record<string, unknown>
  const amount = Number(data.amount)
  return {
    status: String(data.status ?? '').toUpperCase(),
    amount: Number.isFinite(amount) ? amount : undefined,
    reference: String(data.transaction_id ?? '') || undefined,
    orderNumber: String(metadata.order_id ?? metadata.order_number ?? '') || undefined,
    payload: data,
  }
}
