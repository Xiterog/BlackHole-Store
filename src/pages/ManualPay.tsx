import { useEffect, useState } from 'react'
import { api, type Order, type SiteConfig } from '../lib/api'
import { DISCORD_URL } from '../lib/constants'
import { formatDate, money } from '../lib/format'
import { getOrderToken } from '../lib/orderStore'
import { Link, useRouter } from '../lib/router'
import { useSEO } from '../lib/seo'
import { EmptyState, Loading } from '../components/States'
import { ArrowRight, Check, ClockIcon, Discord, Lock, Refresh, Shield } from '../components/Icons'

export function ManualPayPage() {
  useSEO(
    'Complete your payment',
    'Pay your BlackHole MarketPlace order by bKash or Litecoin. Litecoin transfers are verified automatically on the blockchain.',
  )

  const { path } = useRouter()
  const params = new URLSearchParams(path.split('?')[1] ?? '')
  const orderNumber = params.get('order') ?? ''
  const token = orderNumber ? getOrderToken(orderNumber) : null

  const [order, setOrder] = useState<Order | null>(null)
  const [config, setConfig] = useState<SiteConfig | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [quoteError, setQuoteError] = useState<string | null>(null)
  const [loadingQuote, setLoadingQuote] = useState(false)
  const [reference, setReference] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [notice, setNotice] = useState<{ type: 'ok' | 'err' | 'wait'; message: string } | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const [checkingBkash, setCheckingBkash] = useState(false)
  const [startingBkash, setStartingBkash] = useState(false)
  const [startError, setStartError] = useState<string | null>(null)
  // Droplo sends the buyer back with ?invoice_id=...; the server verifies it.
  const [invoiceId] = useState(() => {
    const query = new URLSearchParams(path.split('?')[1] ?? '')
    return query.get('invoice_id') ?? ''
  })
  // Droplo comes back with this flag when the buyer closes the payment page
  // without paying.
  const [cancelled, setCancelled] = useState(false)
  useEffect(() => {
    const query = new URLSearchParams(path.split('?')[1] ?? '')
    setCancelled(query.get('cancelled') === '1')
  }, [path])

  const load = async () => {
    if (!orderNumber || !token) {
      setError('missing-token')
      return
    }
    try {
      const res = await api.order(orderNumber, token)
      setOrder(res.order)
      setReference((current) => current || res.order.paymentRef || '')
    } catch (err) {
      setError((err as Error).message)
    }
  }

  useEffect(() => {
    load()
    api
      .config()
      .then(setConfig)
      .catch(() => setConfig(null))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderNumber])

  const requestQuote = async () => {
    if (!order || !token) return
    setLoadingQuote(true)
    setQuoteError(null)
    try {
      const res = await api.pay(order.orderNumber, token, 'litecoin')
      if (res.litecoin) setOrder({ ...order, litecoin: res.litecoin })
    } catch (err) {
      setQuoteError((err as Error).message)
    } finally {
      setLoadingQuote(false)
    }
  }

  useEffect(() => {
    if (order && order.paymentGateway === 'litecoin' && order.paymentStatus !== 'paid' && !order.litecoin) {
      requestQuote()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?.orderNumber, order?.paymentGateway, order?.litecoin])

  const copy = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(key)
      setTimeout(() => setCopied(null), 1800)
    } catch {
      setNotice({ type: 'err', message: 'Copy failed — select the text manually.' })
    }
  }

  // The wallet address is watched on-chain, so the buyer only has to send the
  // coins. Every 20 seconds the server looks for a matching transfer and
  // releases the order by itself — no txid and no admin needed.
  useEffect(() => {
    if (!order || !token) return
    if (order.paymentGateway !== 'litecoin' || order.paymentStatus === 'paid' || !order.litecoin) return
    let stopped = false
    const check = async () => {
      try {
        const res = await api.watchLitecoin(order.orderNumber, token)
        if (stopped || !res.order) return
        setOrder(res.order)
        if (res.order.paymentStatus === 'paid') {
          setNotice({
            type: 'ok',
            message: 'Payment found on the Litecoin network. Your order is delivered — open it to see the details.',
          })
        }
      } catch {
        // No matching transfer yet, or the explorer is busy: keep watching.
      }
    }
    void check()
    const timer = setInterval(check, 20000)
    return () => {
      stopped = true
      clearInterval(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?.orderNumber, order?.paymentStatus, order?.paymentGateway, order?.litecoin, token])

  // bKash automatic payment: ask the server to check the Droplo invoice now,
  // then keep checking while the buyer waits on this page. The invoice id can
  // come from the link or from the order, so a pending payment stays checkable.
  const activeInvoiceId = invoiceId || order?.paymentInvoiceId || ''
  useEffect(() => {
    if (!order || !token || !activeInvoiceId || !config?.payments.bkashAuto) return
    if (order.paymentGateway !== 'bkash' || order.paymentStatus === 'paid') return
    let stopped = false
    const check = async () => {
      try {
        const res = await api.checkBkash(order.orderNumber, token, activeInvoiceId)
        if (stopped) return
        if (res.order?.paymentStatus === 'paid' || res.paid) {
          setOrder(res.order ?? order)
          setNotice({ type: 'ok', message: 'Payment received. Your order is paid — open it to see the delivery.' })
        }
      } catch {
        // Still pending, or the gateway is busy. Keep checking.
      }
    }
    void check()
    const timer = setInterval(check, 20000)
    return () => {
      stopped = true
      clearInterval(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?.orderNumber, order?.paymentStatus, order?.paymentGateway, activeInvoiceId, token, config?.payments.bkashAuto])

  // A cancelled or never-started payment can be started again for the same
  // order: the server makes a new Droplo invoice and we send the buyer to it.
  const startBkashPayment = async () => {
    if (!order || !token) return
    setStartingBkash(true)
    setStartError(null)
    try {
      const res = await api.startBkash(order.orderNumber, token)
      if (!res.redirectUrl) throw new Error('The bKash payment page could not be started.')
      window.location.assign(res.redirectUrl)
      return
    } catch (err) {
      setStartError((err as Error).message)
      setStartingBkash(false)
    }
  }

  const checkBkashNow = async () => {
    if (!order || !token) return
    setCheckingBkash(true)
    try {
      const res = await api.checkBkash(order.orderNumber, token, activeInvoiceId)
      await load()
      setNotice(
        res.order?.paymentStatus === 'paid' || res.paid
          ? { type: 'ok', message: 'Payment received. Your order is paid — open it to see the delivery.' }
          : { type: 'wait', message: 'bKash has not confirmed this payment yet. This page checks again every 20 seconds.' },
      )
    } catch (err) {
      const apiErr = err as Error & { data?: Record<string, unknown> }
      setNotice({
        type: apiErr.data?.notStarted ? 'err' : 'wait',
        message: apiErr.message,
      })
    } finally {
      setCheckingBkash(false)
    }
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!order || !token) return
    setSubmitting(true)
    setNotice(null)
    const txid = reference.trim()
    try {
      if (order.paymentGateway === 'litecoin' && !txid) {
        setNotice({
          type: 'wait',
          message: 'Send the exact amount first. This page checks the Litecoin network every 20 seconds and releases the order by itself.',
        })
        return
      }
      if (order.paymentGateway === 'litecoin') {
        try {
          // The chain decides this, not the browser: a matching transfer with
          // enough confirmations releases the order here and now.
          await api.checkLitecoin(order.orderNumber, token, txid)
          await load()
          setNotice({
            type: 'ok',
            message: 'Payment confirmed on the Litecoin network. Your order is delivered — open it to see the details.',
          })
        } catch (err) {
          // Not confirmed yet: keep the txid on the order so the team and this
          // page can check it again, then show what the network said.
          await api.submitManual(order.orderNumber, token, txid).catch(() => undefined)
          await load()
          setNotice({ type: 'wait', message: (err as Error).message })
        }
        return
      }
      await api.submitManual(order.orderNumber, token, txid)
      await load()
      setNotice({
        type: 'ok',
        message:
          'Payment submitted. We check bKash transfers by hand, then release your order — usually within a few hours.',
      })
    } catch (err) {
      setNotice({ type: 'err', message: (err as Error).message })
    } finally {
      setSubmitting(false)
    }
  }

  if (error === 'missing-token') {
    return (
      <div className="container" style={{ paddingBlock: '3rem 4rem' }}>
        <EmptyState
          title="Open the payment page from this device"
          description="For privacy, the payment page needs the private order link created at checkout. On another device, track the order with your order ID and email."
          action={
            <Link to="/track" className="btn btn--accent">
              Track an order <ArrowRight />
            </Link>
          }
        />
      </div>
    )
  }

  if (error) {
    return (
      <div className="container" style={{ paddingBlock: '3rem 4rem' }}>
        <EmptyState
          title="Could not load this order"
          description={error}
          action={
            <Link to="/track" className="btn btn--accent">
              Track an order
            </Link>
          }
        />
      </div>
    )
  }

  if (!order) {
    return (
      <div className="container" style={{ paddingBlock: '3rem' }}>
        <Loading label="Loading your payment details" />
      </div>
    )
  }

  if (order.paymentStatus === 'paid') {
    return (
      <div className="container" style={{ paddingBlock: '3rem 4rem' }}>
        <EmptyState
          title="This order is already paid"
          description="We verified the payment and your delivery is on the order page."
          glyph={<Check />}
          action={
            <Link to={`/order/success?order=${encodeURIComponent(order.orderNumber)}`} className="btn btn--accent">
              Open order <ArrowRight />
            </Link>
          }
        />
      </div>
    )
  }

  const method = order.paymentGateway
  if (method !== 'bkash' && method !== 'litecoin') {
    return (
      <div className="container" style={{ paddingBlock: '3rem 4rem' }}>
        <EmptyState
          title="Payment was not started"
          description="This order has no manual payment method attached. Track the order or contact support and we will help."
          action={
            <Link to="/support" className="btn btn--accent">
              Contact support <ArrowRight />
            </Link>
          }
        />
      </div>
    )
  }

  const isLitecoin = method === 'litecoin'
  // A cancelled payment counts as not started, even when the old invoice id is
  // still saved on the order, so the page offers the start button again.
  const bkashPaymentStarted = !cancelled && Boolean(invoiceId || order.paymentInvoiceId)
  const quote = order.litecoin
  const bkashNumber = config?.payments.bkashNumber ?? ''
  const canSubmit = !isLitecoin || Boolean(quote)

  return (
    <div className="container order-shell">
      <nav className="breadcrumb" style={{ marginBottom: '1.2rem' }}>
        <Link to="/">Home</Link>
        <span className="sep">/</span>
        <Link to="/cart">Cart</Link>
        <span className="sep">/</span>
        <span>Payment</span>
      </nav>

      <div className="page-head" style={{ borderBottom: 0, paddingTop: 0 }}>
        <p className="eyebrow">
          <span className="eyebrow__index">{isLitecoin ? 'On-chain' : 'Send Money'}</span>
          {isLitecoin ? ' Litecoin (LTC)' : ' bKash'}
        </p>
        <h1>Complete your payment.</h1>
        <p>
          Order <b className="mono">{order.orderNumber}</b> · Pay <b>{money(order.total)}</b>
          {isLitecoin && quote ? (
            <>
              {' '}
              · {quote.amount} LTC
              {quote.usdt ? ` (≈ ${quote.usdt} USDT)` : ''}
            </>
          ) : null}
          . Send the exact amount, then submit the transaction ID below. Litecoin transfers are checked on the
          blockchain automatically; bKash payments are checked {config?.payments.bkashAuto ? 'automatically' : 'by a person'}.
        </p>
      </div>

      <div className="order-grid">
        <div>
          <div className="order-block">
            <h2>Payment details</h2>

            {isLitecoin ? (
              quote ? (
                <>
                  <div className="crypto-line">
                    <span>Amount</span>
                    <div className="crypto-value">
                      <strong>{quote.amount} LTC</strong>
                      <button className="mini-btn" onClick={() => copy(quote.amount, 'amount')}>
                        {copied === 'amount' ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>

                  <div className="crypto-line crypto-line--column">
                    <span>Send to this Litecoin address</span>
                    <div className="crypto-address">{quote.address}</div>
                    <div className="row">
                      <button className="mini-btn" onClick={() => copy(quote.address, 'address')}>
                        {copied === 'address' ? 'Address copied' : 'Copy address'}
                      </button>
                      <a className="mini-btn" href={`litecoin:${quote.address}?amount=${quote.amount}`}>
                        Open in wallet
                      </a>
                    </div>
                  </div>

                  {quote.usdt ? (
                    <div className="crypto-line">
                      <span>Same value in USDT</span>
                      <b className="mono">≈ {quote.usdt} USDT</b>
                    </div>
                  ) : null}
                  <div className="crypto-line">
                    <span>Rate used</span>
                    <b className="mono">1 LTC = {money(quote.rate)}</b>
                  </div>
                  {quote.usdtRate ? (
                    <div className="crypto-line">
                      <span>USDT price</span>
                      <b className="mono">1 USDT = {money(quote.usdtRate)}</b>
                    </div>
                  ) : null}
                  <div className="crypto-line">
                    <span>Quote valid until</span>
                    <b>{formatDate(quote.expiresAt, true)}</b>
                  </div>
                  <div className="crypto-line">
                    <span>Status</span>
                    <b>Watching this address for your payment…</b>
                  </div>

                  <div className="alert alert--info mt-2">
                    <Lock />
                    <span>
                      Send <b>Litecoin (LTC) only</b> — not BTC, not USDT and not BEP-20. Sending another asset to
                      this address will lose the funds. We watch this address for you: send the exact amount and the
                      order releases by itself. You do not need to submit a transaction ID.
                    </span>
                  </div>
                </>
              ) : (
                <div className="alert alert--info">
                  <ClockIcon />
                  <div>
                    <strong style={{ display: 'block', marginBottom: '0.25rem' }}>
                      {loadingQuote ? 'Getting the current Litecoin amount…' : 'Litecoin amount unavailable'}
                    </strong>
                    {quoteError ?? 'We price the order in LTC when this page opens.'}
                    {!loadingQuote && (
                      <div className="row mt-1">
                        <button className="btn btn--accent btn--sm" onClick={requestQuote} disabled={loadingQuote}>
                          Retry <Refresh />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )
            ) : (
              <>
                <div className="crypto-line crypto-line--column">
                  <span>bKash number (Send Money)</span>
                  <div className="crypto-address">{bkashNumber || 'Not configured'}</div>
                  <div className="row">
                    <button className="mini-btn" onClick={() => copy(bkashNumber, 'bkash')} disabled={!bkashNumber}>
                      {copied === 'bkash' ? 'Number copied' : 'Copy number'}
                    </button>
                  </div>
                </div>

                <div className="crypto-line">
                  <span>Amount to send</span>
                  <b>{money(order.total)}</b>
                </div>
                {config?.payments.bkashAuto && (
                  <div className="crypto-line">
                    <span>Status</span>
                    <b>
                      {bkashPaymentStarted
                        ? 'Waiting for bKash to confirm this payment…'
                        : 'Payment was not started'}
                    </b>
                  </div>
                )}
                {config?.payments.bkashAuto && (
                  <div className="row mt-1">
                    <button
                      className="mini-btn"
                      onClick={checkBkashNow}
                      disabled={checkingBkash || !bkashPaymentStarted}
                    >
                      {checkingBkash ? 'Checking…' : 'Check payment now'}
                    </button>
                  </div>
                )}
                {config?.payments.bkashAuto && !bkashPaymentStarted && (
                  <div className="alert alert--info mt-2">
                    <ClockIcon />
                    <span>
                      {cancelled
                        ? 'You closed the bKash payment page, so no payment was started. This order is still unpaid. Start the bKash payment again below, or send the money to our number by hand.'
                        : 'No bKash payment was started for this order. Start the bKash payment below, or send the money to our number by hand.'}
                    </span>
                  </div>
                )}
                {config?.payments.bkashAuto && !bkashPaymentStarted && (
                  <div className="row mt-1">
                    <button className="btn btn--accent btn--sm" onClick={startBkashPayment} disabled={startingBkash}>
                      {startingBkash ? 'Starting the bKash payment…' : 'Start bKash payment'}
                      {!startingBkash && <ArrowRight />}
                    </button>
                  </div>
                )}
                {startError && (
                  <div className="alert alert--error mt-2" role="status">
                    <Shield />
                    <span>{startError}</span>
                  </div>
                )}
                <div className="crypto-line">
                  <span>Reference</span>
                  <div className="crypto-value">
                    <b className="mono">{order.orderNumber}</b>
                    <button className="mini-btn" onClick={() => copy(order.orderNumber, 'ref')}>
                      {copied === 'ref' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>

                <ol className="small" style={{ marginTop: '1rem', paddingLeft: '1.1rem', lineHeight: 1.7 }}>
                  <li>Open bKash and choose <b>Send Money</b> (not Payment or Cash Out).</li>
                  <li>
                    Enter <b>{bkashNumber || 'our number'}</b> and send exactly <b>{money(order.total)}</b>.
                  </li>
                  <li>
                    Put <b className="mono">{order.orderNumber}</b> in the reference, so we can match the transfer.
                  </li>
                  <li>Copy the TrxID from the bKash confirmation SMS and submit it below.</li>
                </ol>

                <div className="alert alert--info mt-2">
                  <Lock />
                  <span>
                    Send Money only — a Payment or Cash Out transfer may not reach us. Double-check the number before
                    confirming.
                  </span>
                </div>
              </>
            )}
          </div>

          <div className="order-block">
            <h2>{isLitecoin ? 'Transaction ID (optional)' : config?.payments.bkashAuto ? 'Paid by hand? Add the TrxID' : 'Submit your transaction ID'}</h2>
            <p className="small" style={{ marginBottom: '0.8rem' }}>
              {isLitecoin
                ? 'We find your payment by itself. Paste the transaction ID only if you want to check it right now.'
                : config?.payments.bkashAuto
                  ? 'Automatic bKash payment needs no TrxID. If you sent money to our number by hand instead, paste the TrxID here so we can match it.'
                  : 'Paste the TrxID from your bKash confirmation so we can match the transfer to this order.'}
            </p>

            {order.paymentRef && (
              <div className="alert alert--success mb-2">
                <Check />
                <span>
                  We already have your reference <b className="mono">{order.paymentRef}</b>.{' '}
                  {isLitecoin
                    ? 'This page checks the Litecoin network every 25 seconds and releases the order when the transfer is confirmed. If you typed it wrong, submit the correct one below.'
                    : 'It is awaiting verification. If you typed it wrong, submit the correct one below.'}
                </span>
              </div>
            )}

            <form onSubmit={submit} className="stack stack-1">
              <div className="field">
                <label htmlFor="manual-ref">{isLitecoin ? 'Litecoin transaction ID' : 'bKash TrxID'}</label>
                <input
                  id="manual-ref"
                  className="input mono"
                  value={reference}
                  onChange={(e) => setReference(e.target.value.trim())}
                  placeholder={isLitecoin ? '64-character transaction hash' : 'e.g. 8N7A2BC3D4'}
                  autoComplete="off"
                  spellCheck={false}
                  required={!isLitecoin}
                />
                <p className="form-hint">
                  {isLitecoin
                    ? 'Find it in your wallet under the transaction details.'
                    : 'It is in the confirmation SMS from bKash, labelled TrxID.'}
                </p>
              </div>

              {notice && (
                <div
                  className={`alert ${
                    notice.type === 'err' ? 'alert--error' : notice.type === 'wait' ? 'alert--info' : 'alert--success'
                  }`}
                  role="status"
                >
                  <Shield />
                  <span>{notice.message}</span>
                </div>
              )}

              <button
                className="btn btn--accent"
                type="submit"
                disabled={submitting || (isLitecoin ? false : reference.trim().length < 6) || !canSubmit}
              >
                {submitting ? 'Checking…' : isLitecoin ? 'Check a transaction ID' : 'Submit for verification'}{' '}
                {!submitting && <ArrowRight />}
              </button>
            </form>

            <p className="small mt-2">
              {isLitecoin
                ? 'The order releases automatically once the Litecoin network confirms the transfer. If it stays pending, support can check it by hand.'
                : 'A person checks every bKash transfer against our statement. Once it matches, your order is marked paid and delivery is released.'}
            </p>
          </div>
        </div>

        <aside>
          <div className="order-block">
            <h2>Order summary</h2>
            {order.items.map((item) => (
              <div className="order-line" key={item.id} style={{ gridTemplateColumns: '1fr auto' }}>
                <div>
                  <b>{item.name}</b>
                  <small>Qty {item.qty}</small>
                </div>
                <span>{money(item.lineTotal)}</span>
              </div>
            ))}
            <div className="summary__row summary__row--total">
              <span>Total</span>
              <span>{money(order.total)}</span>
            </div>
            <div className="summary__row">
              <span>Method</span>
              <span>{isLitecoin ? 'Litecoin (LTC)' : 'bKash Send Money'}</span>
            </div>
            <div className="secure-strip mt-2">
              <Shield />{' '}
              {isLitecoin ? 'Checked on the Litecoin network, not the browser' : 'Checked by a person, not the browser'}
            </div>
          </div>

          <div className="order-block">
            <h2>Need help?</h2>
            <p className="small">
              If you sent the wrong amount or forgot the reference, keep your TrxID or txid and open a support ticket.
              We reconcile it against the wallet by hand.
            </p>
            <div className="row mt-2">
              <Link to="/support" className="btn btn--outline btn--sm">
                Support
              </Link>
              <a href={DISCORD_URL} target="_blank" rel="noopener noreferrer" className="btn btn--outline btn--sm">
                <Discord style={{ width: 14, height: 14 }} /> Discord
              </a>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
