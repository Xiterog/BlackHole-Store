import { nowIso } from './util'

const EXPLORER_FALLBACK = 'https://litecoinspace.org/api'
const RATE_CACHE_MS = 5 * 60 * 1000

// The store counts 1 US dollar as 134 BDT for Litecoin payments.
const USD_BDT_FALLBACK = 134

/** BDT per US dollar used to price Litecoin orders. */
export function usdPerDollar(env: Env): number {
  const fixed = Number(env.USD_BDT_RATE ?? '')
  return Number.isFinite(fixed) && fixed > 0 ? fixed : USD_BDT_FALLBACK
}

export function litecoinConfigured(env: Env): boolean {
  return Boolean(env.LTC_ADDRESS)
}

/** BDT per 1 USDT, used only to show the same value in USDT. */
function usdtPerBdt(env: Env): number {
  const rate = Number(env.USDT_BDT_RATE ?? '')
  return Number.isFinite(rate) && rate > 0 ? rate : 130
}

export interface LitecoinQuote {
  address: string
  amount: string
  amountLtc: number
  rate: number
  expiresAt: string
  usdt: number
  usdtRate: number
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
 * USD per LTC. Prefers a merchant-set fixed LTC_USD_RATE, then a 5 minute
 * database cache, then CoinGecko. The order total is then converted to dollars
 * at `USD_BDT_RATE` (134 BDT = $1), so the buyer sends the market value.
 */
async function getLtcUsdRate(env: Env): Promise<number> {
  const fixed = Number(env.LTC_USD_RATE)
  if (Number.isFinite(fixed) && fixed > 0) return fixed

  const cached = await env.DB.prepare(`SELECT value FROM settings WHERE key = 'ltc_usd_rate'`).first<{ value: string }>()
  if (cached) {
    try {
      const parsed = JSON.parse(cached.value) as { usd?: number; at?: number }
      if (parsed.usd && parsed.at && Date.now() - parsed.at < RATE_CACHE_MS) return Number(parsed.usd)
    } catch {
      /* refresh below */
    }
  }

  const res = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=litecoin&vs_currencies=usd', {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) throw new Error('Litecoin exchange rate is unavailable right now.')
  const data = (await res.json()) as { litecoin?: { usd?: number } }
  const usd = Number(data.litecoin?.usd)
  if (!Number.isFinite(usd) || usd <= 0) throw new Error('Litecoin exchange rate is unavailable right now.')

  await env.DB.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('ltc_usd_rate', ?)`)
    .bind(JSON.stringify({ usd, at: Date.now() }))
    .run()
  return usd
}

/** BDT per LTC: the dollar price of LTC times the BDT per dollar rate. */
export async function getLtcRate(env: Env): Promise<number> {
  return (await getLtcUsdRate(env)) * usdPerDollar(env)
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

  // The same order value in USDT, for buyers who think in dollars. Display only.
  const usdtRate = usdtPerBdt(env)
  const usdt = Math.round((order.total / usdtRate) * 100) / 100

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
        usdt,
        usdtRate,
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
      usdt,
      usdtRate,
    },
  }
}

export interface LtcAddressPayment {
  ok: boolean
  reason?: string
  txid?: string
  received?: number
  confirmations?: number
  payload?: unknown
}

interface ExplorerOut {
  value?: number
  scriptpubkey_address?: string
  scriptPubKey?: { address?: string }
}

interface ExplorerTx {
  txid?: string
  status?: { confirmed?: boolean; block_height?: number; block_time?: number }
  vout?: ExplorerOut[]
}

/** Esplora-style APIs use `scriptpubkey_address`; Core-style APIs use `scriptPubKey.address`. */
function outputAddress(out: ExplorerOut): string | undefined {
  return out.scriptpubkey_address ?? out.scriptPubKey?.address
}

/**
 * Finds a transfer to our address that matches this order without asking the
 * buyer for a txid. Only recent, confirmed transfers of at least 99% of the
 * quoted amount qualify, so an old payment cannot pay a new order.
 */
export async function findLitecoinPayment(
  env: Env,
  address: string,
  expectedLtc: number,
  sinceMs: number,
  exclude?: Set<string>,
): Promise<LtcAddressPayment> {
  const explorer = (env.LTC_EXPLORER_API || EXPLORER_FALLBACK).replace(/\/+$/, '')

  let txs: ExplorerTx[]
  try {
    const res = await fetch(`${explorer}/address/${address}/txs`, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) return { ok: false, reason: 'The Litecoin explorer is unavailable right now. We keep trying.' }
    txs = (await res.json()) as ExplorerTx[]
  } catch {
    return { ok: false, reason: 'Could not reach the Litecoin explorer. We keep trying.' }
  }

  const required = Math.max(0, Number(env.LTC_CONFIRMATIONS ?? '1') || 0)
  let tip = 0
  try {
    const tipRes = await fetch(`${explorer}/blocks/tip/height`, {
      headers: { accept: 'text/plain' },
      signal: AbortSignal.timeout(8000),
    })
    tip = Number(await tipRes.text())
  } catch {
    tip = 0
  }

  // Six hours of slack absorbs clock drift between the explorer and us.
  const earliest = sinceMs - 6 * 60 * 60 * 1000
  let best: { tx: ExplorerTx; received: number; confirmations: number } | null = null

  for (const tx of txs ?? []) {
    const received = (tx.vout ?? [])
      .filter((out) => outputAddress(out) === address)
      .reduce((sum, out) => sum + Number(out.value ?? 0), 0)
    if (received <= 0) continue
    if (received < Math.round(expectedLtc * 1e8) * 0.99) continue
    if (!tx.txid || !tx.status?.confirmed) continue
    if (exclude?.has(tx.txid)) continue
    if (tx.status.block_time && tx.status.block_time * 1000 < earliest) continue

    const confirmations =
      tip && tx.status.block_height ? Math.max(1, tip - tx.status.block_height + 1) : 1
    if (confirmations < required) continue

    // Oldest unused transfer wins, so two orders for the same amount each get
    // their own payment.
    if (!best || (tx.status.block_time ?? 0) < (best.tx.status?.block_time ?? 0)) {
      best = { tx, received, confirmations }
    }
  }

  if (!best) {
    return { ok: false, reason: 'No confirmed Litecoin transfer for this order yet. This page checks again every 20 seconds.' }
  }

  return {
    ok: true,
    txid: best.tx.txid,
    received: best.received,
    confirmations: best.confirmations,
    payload: best.tx,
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

  let tx: ExplorerTx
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

  // Explorer values are satoshis, so compare in satoshis.
  const received = (tx.vout ?? [])
    .filter((out) => outputAddress(out) === address)
    .reduce((sum, out) => sum + Number(out.value ?? 0), 0)
  const expectedSats = Math.round(expectedLtc * 1e8)

  if (received <= 0) {
    return { ok: false, reason: 'That transaction has no output to our Litecoin address.' }
  }
  if (received < expectedSats * 0.99) {
    return {
      ok: false,
      received,
      reason: `Underpaid: the transaction sends ${(received / 1e8).toFixed(8)} LTC but this order needs ${expectedLtc.toFixed(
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
