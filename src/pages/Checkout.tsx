import { useEffect, useRef, useState } from 'react'
import { api, type SiteConfig } from '../lib/api'
import { useCart } from '../lib/cart'
import { money } from '../lib/format'
import { saveOrderToken } from '../lib/orderStore'
import { Link, useRouter } from '../lib/router'
import { useSEO } from '../lib/seo'
import { EmptyState } from '../components/States'
import { ArrowRight, CartIcon, Lock, Shield } from '../components/Icons'

type Gateway = 'bkash' | 'litecoin'

export function CheckoutPage() {
  useSEO(
    'Checkout',
    'Complete your BlackHole MarketPlace order with bKash or Litecoin. Litecoin payments are verified automatically on the blockchain.',
  )

  const { lines, subtotal, clear } = useCart()
  const { navigate } = useRouter()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [discord, setDiscord] = useState('')
  const [gateway, setGateway] = useState<Gateway>('bkash')
  const [config, setConfig] = useState<SiteConfig | null>(null)
  const [configError, setConfigError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [couponCode, setCouponCode] = useState('')
  const [applied, setApplied] = useState<{ code: string; discount: number } | null>(null)
  const [couponError, setCouponError] = useState<string | null>(null)
  const [applyingCoupon, setApplyingCoupon] = useState(false)
  const lastSubtotal = useRef(subtotal)

  // A signed-in shopper does not retype their details; the order is also tied
  // to their account so it appears in their dashboard.
  useEffect(() => {
    api.account
      .me()
      .then((res) => {
        if (!res.user) return
        setName((current) => current || res.user!.name)
        setEmail((current) => current || res.user!.email)
      })
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    api
      .config()
      .then((data) => {
        setConfig(data)
        if (!data.payments.bkashNumber && data.payments.ltcAddress) setGateway('litecoin')
      })
      .catch((err: Error) => setConfigError(err.message))
  }, [])

  // A coupon discount is tied to the cart it was checked against; if the cart
  // changes, ask the buyer to apply it again rather than show a stale amount.
  useEffect(() => {
    if (lastSubtotal.current === subtotal) return
    lastSubtotal.current = subtotal
    setApplied(null)
    setCouponError(null)
  }, [subtotal])

  if (!lines.length) {
    return (
      <div className="container" style={{ paddingBlock: '3rem 4rem' }}>
        <EmptyState
          title="Nothing to check out yet"
          description="Add a product to your cart first, then come back to complete a secure checkout."
          glyph={<CartIcon />}
          action={
            <Link to="/products" className="btn btn--accent">
              Browse products <ArrowRight />
            </Link>
          }
        />
      </div>
    )
  }

  const payments = config?.payments
  const bkashReady = Boolean(payments?.bkashNumber || payments?.bkashAuto)
  const ltcReady = Boolean(payments?.ltcAddress)
  const anyConfigured = bkashReady || ltcReady
  const discount = applied?.discount ?? 0
  const total = Math.max(0, subtotal - discount)

  const applyCoupon = async () => {
    const code = couponCode.trim()
    if (!code) {
      setCouponError('Enter a coupon code.')
      return
    }
    setApplyingCoupon(true)
    setCouponError(null)
    try {
      const res = await api.validateCoupon(code, subtotal)
      setApplied({ code: res.code, discount: res.discount })
      setCouponCode(res.code)
    } catch (err) {
      setApplied(null)
      setCouponError((err as Error).message)
    } finally {
      setApplyingCoupon(false)
    }
  }

  const removeCoupon = () => {
    setApplied(null)
    setCouponCode('')
    setCouponError(null)
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)

    if (!name.trim() || !email.trim()) {
      setError('Please enter your name and email address.')
      return
    }
    if (!config) {
      setError('Payment configuration is still loading. Please wait a moment and try again.')
      return
    }
    if (!anyConfigured) {
      setError('No payment method is configured yet, so this checkout cannot take a payment. See the note below.')
      return
    }

    setSubmitting(true)
    try {
      const order = await api.createOrder({
        items: lines.map((line) => ({ id: line.id, qty: line.qty })),
        name: name.trim(),
        email: email.trim(),
        discord: discord.trim() || undefined,
        gateway,
        couponCode: applied?.code,
      })
      saveOrderToken(order.orderNumber, order.token)
      clear()
      if (order.redirectUrl) {
        window.location.assign(order.redirectUrl)
        return
      }
      navigate(`/pay/manual?order=${encodeURIComponent(order.orderNumber)}`)
    } catch (err) {
      setError((err as Error).message)
      setSubmitting(false)
    }
  }

  return (
    <div className="container">
      <header className="page-head">
        <nav className="breadcrumb">
          <Link to="/">Home</Link>
          <span className="sep">/</span>
          <Link to="/cart">Cart</Link>
          <span className="sep">/</span>
          <span>Checkout</span>
        </nav>
        <h1>Checkout</h1>
        <p>Two minutes, one payment, and the item is on your order page. All prices in Bangladeshi Taka (BDT).</p>
      </header>

      <form className="checkout-layout" onSubmit={submit}>
        <div>
          <div className="checkout-card">
            <div className="form-section">
              <h2>1 · Your details</h2>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="ck-name">Full name</label>
                  <input
                    id="ck-name"
                    className="input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Araf Hossain"
                    autoComplete="name"
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="ck-email">Email address</label>
                  <input
                    id="ck-email"
                    className="input"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    required
                  />
                </div>
                <div className="field span-2">
                  <label htmlFor="ck-discord">Discord username (optional)</label>
                  <input
                    id="ck-discord"
                    className="input"
                    value={discord}
                    onChange={(e) => setDiscord(e.target.value)}
                    placeholder="username — helps us deliver account orders faster"
                  />
                  <p className="form-hint">
                    We only need this to contact you about delivery. Never share a password with us or anyone else.
                  </p>
                </div>
              </div>
            </div>

            <div className="form-section">
              <h2>2 · Payment method</h2>

              {configError && (
                <div className="alert alert--error mb-2">
                  <Shield />
                  <span>Could not load payment configuration: {configError}. Refresh the page and try again.</span>
                </div>
              )}

              <div className="pay-options">
                <label className={`pay-option ${gateway === 'bkash' ? 'is-selected' : ''} ${!bkashReady ? 'is-disabled' : ''}`}>
                  <input
                    type="radio"
                    name="gateway"
                    value="bkash"
                    checked={gateway === 'bkash'}
                    onChange={() => setGateway('bkash')}
                    disabled={!bkashReady}
                    hidden
                  />
                  <span className="pay-option__dot" aria-hidden />
                  <span className="pay-option__body">
                    <strong>bKash — automatic payment</strong>
                    <span className="pay-option__desc">
                      {payments?.bkashAuto
                        ? 'Pay on the secure bKash page. We check the payment automatically and release your order.'
                        : 'Send the exact total to our bKash number, then submit the TrxID from your bKash app.'}
                    </span>
                  </span>
                  <span className="pay-option__tag">{bkashReady ? 'Available' : 'Not configured'}</span>
                </label>

                <label className={`pay-option ${gateway === 'litecoin' ? 'is-selected' : ''} ${!ltcReady ? 'is-disabled' : ''}`}>
                  <input
                    type="radio"
                    name="gateway"
                    value="litecoin"
                    checked={gateway === 'litecoin'}
                    onChange={() => setGateway('litecoin')}
                    disabled={!ltcReady}
                    hidden
                  />
                  <span className="pay-option__dot" aria-hidden />
                  <span className="pay-option__body">
                    <strong>Litecoin (LTC) — on-chain transfer</strong>
                    <span className="pay-option__desc">
                      Send the exact LTC amount to our wallet address, then submit the transaction ID. The order
                      releases automatically once the transfer is confirmed.
                    </span>
                  </span>
                  <span className="pay-option__tag">{ltcReady ? 'Available' : 'Not configured'}</span>
                </label>
              </div>

              {payments && !anyConfigured && (
                <div className="alert alert--info mt-2">
                  <Lock />
                  <span>
                    Checkout is ready, but no manual payment destination is set on the server yet. Add
                    <span className="code-inline">BKASH_NUMBER</span> or <span className="code-inline">LTC_ADDRESS</span>{' '}
                    to the environment, then reload. Orders cannot be marked paid without one.
                  </span>
                </div>
              )}

              <div className="alert alert--info mt-2">
                <Shield />
                <span>
                  {payments?.bkashAuto
                    ? 'bKash payments go to a secure payment page and are checked automatically. Litecoin transfers are checked on the blockchain. '
                    : 'You send the money yourself and submit the transaction ID. '}
                  {payments?.bkashAuto
                    ? 'No card details ever touch this site.'
                    : 'Litecoin payments are checked automatically on the blockchain and release as soon as the transfer is confirmed. bKash payments are checked by a person. No card details ever touch this site.'}
                </span>
              </div>
            </div>

            <div className="form-section">
              <h2>3 · Review and place order</h2>

              <div className="field" style={{ marginBottom: '1rem' }}>
                <label htmlFor="ck-coupon">Coupon code</label>
                <div className="row" style={{ gap: '0.5rem', alignItems: 'stretch' }}>
                  <input
                    id="ck-coupon"
                    className="input mono"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    placeholder="e.g. BLACKHOLE10"
                    autoComplete="off"
                    spellCheck={false}
                    style={{ flex: 1, minWidth: 0 }}
                    disabled={Boolean(applied)}
                  />
                  {applied ? (
                    <button type="button" className="btn btn--outline btn--sm" onClick={removeCoupon}>
                      Remove
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn--outline btn--sm"
                      onClick={applyCoupon}
                      disabled={applyingCoupon}
                    >
                      {applyingCoupon ? 'Checking…' : 'Apply'}
                    </button>
                  )}
                </div>
                {couponError && (
                  <p className="form-hint" style={{ color: 'var(--orange)' }} role="alert">
                    {couponError}
                  </p>
                )}
                {applied && (
                  <p className="form-hint">
                    Coupon <b>{applied.code}</b> applied — you save {money(applied.discount)}.
                  </p>
                )}
              </div>

              {error && (
                <div className="alert alert--error mb-2" role="alert">
                  <Shield />
                  <span>{error}</span>
                </div>
              )}
              <button className="btn btn--accent btn--block" type="submit" disabled={submitting || !config || !anyConfigured}>
                {submitting ? 'Placing your order…' : `Place order · ${money(total)}`}
                {!submitting && <ArrowRight />}
              </button>
              <p className="form-hint text-center" style={{ marginTop: '0.7rem' }}>
                You will see the payment details on the next screen. By placing this order you confirm you understand
                that digital goods are non-returnable once delivered. Refunds are handled case by case through support.
              </p>
            </div>
          </div>
        </div>

        <aside className="checkout-aside">
          <div className="summary">
            <h2>Your order</h2>
            <div className="summary__list">
              {lines.map((line) => (
                <div className="summary__item" key={line.id}>
                  <div>
                    <img src={line.image} alt="" width={76} height={76} />
                    <span>
                      <b>{line.name}</b>
                      <small>Qty {line.qty}</small>
                    </span>
                  </div>
                  <span className="mono" style={{ fontSize: '0.75rem' }}>
                    {money(line.price * line.qty)}
                  </span>
                </div>
              ))}
            </div>
            <div className="summary__row">
              <span>Subtotal</span>
              <span>{money(subtotal)}</span>
            </div>
            <div className="summary__row">
              <span>Delivery</span>
              <span>Digital · ৳0</span>
            </div>
            {discount > 0 && (
              <div className="summary__row" style={{ color: 'var(--orange)' }}>
                <span>Coupon {applied?.code}</span>
                <span>−{money(discount)}</span>
              </div>
            )}
            <div className="summary__row summary__row--total">
              <span>Total</span>
              <span>{money(total)}</span>
            </div>
          </div>

          <div className="secure-strip">
            <Lock /> bKash &amp; Litecoin only · no card data
          </div>
          <div className="secure-strip">
            <Shield /> Litecoin checked automatically · bKash checked by a person
          </div>
        </aside>
      </form>
    </div>
  )
}
