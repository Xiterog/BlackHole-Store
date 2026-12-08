import { nowIso } from './util'

const EXPLORER_FALLBACK = 'https://litecoinspace.org/api'
const RATE_CACHE_MS = 5 * 60 * 1000

export function litecoinConfigured(env: Env): boolean {
  return Boolean(env.LTC_ADDRESS)
}

export interface LitecoinQuote {
  address: string
  amount: string
  amountLtc: number
  rate: number
  expiresAt: string
}

export interface LitecoinOrderRef {
  id: string
  order_number: string
  total: number
  payment_gateway: string | null
  crypto_amount: string | null
  crypto_rate: string | null
  crypto_address: string | null
  crypto_expires_at: string | null
}

/**
 * BDT per LTC. Prefers a merchant-set fixed rate, then a 5 minute database
 * cache, then CoinGecko. A fixed rate is recommended for production so a
 * payment quote cannot be manipulated by an exchange outage.
 */
export async function getLtcRate(env: Env): Promise<number> {
  const fixed = Number(env.LTC_BDT_RATE)
  if (Number.isFinite(fixed) && fixed > 0) return fixed

  const cached = await env.DB.prepare(`SELECT value FROM settings WHERE key = 'ltc_rate'`).first<{ value: string }>()
  if (cached) {
    try {
      const parsed = JSON.parse(cached.value) as { rate?: number; at?: number }
      if (parsed.rate && parsed.at && Date.now() - parsed.at < RATE_CACHE_MS) return Number(parsed.rate)
    } catch {
      /* refresh below */
    }
  }

  const res = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=litecoin&vs_currencies=bdt', {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) throw new Error('Litecoin exchange rate is unavailable right now.')
  const data = (await res.json()) as { litecoin?: { bdt?: number } }
  const rate = Number(data.litecoin?.bdt)
  if (!Number.isFinite(rate) || rate <= 0) throw new Error('Litecoin exchange rate is unavailable right now.')

  await env.DB.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('ltc_rate', ?)`)
    .bind(JSON.stringify({ rate, at: Date.now() }))
    .run()
  return rate
}

/**
 * Prices the order in LTC and stores the quote. The amount is rounded up to
 * one satoshi at most, so the customer never overpays a meaningful amount.
 */
export async function createLitecoinQuote(
  env: Env,
  order: LitecoinOrderRef,
): Promise<{ quote?: LitecoinQuote; error?: string; code?: string }> {
  if (!env.LTC_ADDRESS) {
    return {
      code: 'gateway_not_configured',
      error:
        'Litecoin is not configured yet. Add a Litecoin wallet address (LTC_ADDRESS) to the server environment, then retry.',
    }
  }

  // Never replace a quote that is still valid — the customer may already have
  // sent the displayed amount.
  if (
    order.payment_gateway === 'litecoin' &&
    order.crypto_amount &&
    order.crypto_address &&
    order.crypto_expires_at &&
    new Date(order.crypto_expires_at).getTime() > Date.now()
  ) {
    return {
      quote: {
        address: order.crypto_address,
        amount: order.crypto_amount,
        amountLtc: Number(order.crypto_amount),
        rate: Number(order.crypto_rate ?? 0),
        expiresAt: order.crypto_expires_at,
      },
    }
  }

  let rate: number
  try {
    rate = await getLtcRate(env)
  } catch (err) {
    return { code: 'rate_unavailable', error: (err as Error).message }
  }

  const base = order.total / rate
  const amountLtc = Math.ceil(base * 1e8) / 1e8
  if (amountLtc <= 0) return { code: 'invalid_amount', error: 'Order total is too small for a Litecoin payment.' }

  const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString()
  const amount = amountLtc.toFixed(8)

  await env.DB.prepare(
    `UPDATE orders SET payment_gateway = 'litecoin', crypto_amount = ?, crypto_rate = ?, crypto_address = ?,
       crypto_expires_at = ?, updated_at = ?
     WHERE id = ? AND payment_status = 'unpaid'`,
  )
    .bind(amount, String(rate), env.LTC_ADDRESS, expiresAt, nowIso(), order.id)
    .run()

  return {
    quote: {
      address: env.LTC_ADDRESS,
      amount,
      amountLtc,
      rate,
      expiresAt,
    },
  }
}

export interface LtcLookup {
  ok: boolean
  reason?: string
  received?: number
  confirmations?: number
  reference?: string
  payload?: unknown
}

/**
 * Verifies the transaction against the public Litecoin chain, not the browser:
 * exact txid, an output to our address, at least the quoted amount within a 1%
 * tolerance, and the configured number of confirmations.
 */
export async function lookupLitecoinTx(
  env: Env,
  txid: string,
  address: string,
  expectedLtc: number,
): Promise<LtcLookup> {
  if (!/^[0-9a-fA-F]{64}$/.test(txid)) {
    return { ok: false, reason: 'That does not look like a Litecoin transaction ID (64 hex characters).' }
  }
  const explorer = (env.LTC_EXPLORER_API || EXPLORER_FALLBACK).replace(/\/+$/, '')

  let tx: {
    status?: { confirmed?: boolean; block_height?: number }
    vout?: { value?: number; scriptPubKey?: { address?: string } }[]
  }
  try {
    const res = await fetch(`${explorer}/tx/${txid}`, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    })
    if (res.status === 404) {
      return { ok: false, reason: 'That transaction is not on the Litecoin network yet. Give it a minute and retry.' }
    }
    if (!res.ok) return { ok: false, reason: 'The Litecoin explorer is unavailable right now. Try again shortly.' }
    tx = (await res.json()) as typeof tx
  } catch {
    return { ok: false, reason: 'Could not reach the Litecoin explorer. Try again shortly.' }
  }

  const received = (tx.vout ?? [])
    .filter((out) => out?.scriptPubKey?.address === address)
    .reduce((sum, out) => sum + Number(out.value ?? 0), 0)

  if (received <= 0) {
    return { ok: false, reason: 'That transaction has no output to our Litecoin address.' }
  }
  if (received + 1e-8 < expectedLtc * 0.99) {
    return {
      ok: false,
      received,
      reason: `Underpaid: the transaction sends ${received.toFixed(8)} LTC but this order needs ${expectedLtc.toFixed(
        8,
      )} LTC. Contact support with the transaction ID.`,
    }
  }

  let confirmations = 0
  if (tx.status?.confirmed && tx.status.block_height) {
    try {
      const tipRes = await fetch(`${explorer}/blocks/tip/height`, {
        headers: { accept: 'text/plain' },
        signal: AbortSignal.timeout(8000),
      })
      const tip = Number(await tipRes.text())
      if (Number.isFinite(tip)) confirmations = Math.max(1, tip - tx.status.block_height + 1)
    } catch {
      confirmations = 1
    }
  }

  const required = Math.max(0, Number(env.LTC_CONFIRMATIONS ?? '1') || 0)
  if (!tx.status?.confirmed || confirmations < required) {
    return {
      ok: false,
      received,
      confirmations,
      reason: `Payment seen on-chain with ${confirmations} confirmation${
        confirmations === 1 ? '' : 's'
      }. Waiting for ${required}. This usually takes a couple of minutes.`,
      payload: tx,
    }
  }

  return { ok: true, received, confirmations, reference: txid, payload: tx }
}
