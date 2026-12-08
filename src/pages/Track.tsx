import { useState } from 'react'
import { api, type Order } from '../lib/api'
import { useRouter } from '../lib/router'
import { useSEO } from '../lib/seo'
import { OrderDetail } from '../components/OrderDetail'
import { EmptyState } from '../components/States'
import { ArrowRight, Package, Refresh } from '../components/Icons'
import { StatusPill } from '../components/OrderDetail'
import { paymentMethodLabel } from '../lib/format'

export function TrackPage({ initialOrder = '' }: { initialOrder?: string }) {
  useSEO('Order Tracking', 'Track a BlackHole MarketPlace order with your order ID and email address, and see verified payment status.')

  const { path } = useRouter()
  const params = new URLSearchParams(path.split('?')[1] ?? '')
  const prefill = params.get('order') ?? initialOrder

  const [orderNumber, setOrderNumber] = useState(prefill)
  const [email, setEmail] = useState('')
  const [order, setOrder] = useState<Order | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    setOrder(null)
    setLoading(true)
    try {
      const res = await api.track(orderNumber.trim(), email.trim())
      setOrder(res.order)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container">
      <header className="page-head">
        <nav className="breadcrumb">
          <a href="/">Home</a>
          <span className="sep">/</span>
          <span>Order tracking</span>
        </nav>
        <h1>Track an order</h1>
        <p>
          Enter the order ID from your confirmation together with the email used at checkout. We ask for both so order
          details stay private.
        </p>
      </header>

      <div className="support-layout">
        <div>
          {order ? (
            <div className="support-card stack stack-1">
              <div className="row between" style={{ marginBottom: '1rem' }}>
                <h2>Payment method</h2>
                <StatusPill status={order.paymentStatus} />
              </div>
              <div className="crypto-line">
                <span>Payment method</span>
                <b className="mono">{paymentMethodLabel(order.paymentMethod)}</b>
              </div>
              <div className="crypto-line">
                <span>Payment gateway</span>
                <b className="mono">{paymentMethodLabel(order.paymentGateway)}</b>
              </div>
              {order.paymentRef && (
                <div className="crypto-line crypto-line--column">
                  <span>Transaction reference</span>
                  <b className="mono" style={{ wordBreak: 'break-all', fontSize: '0.78rem' }}>{order.paymentRef}</b>
                </div>
              )}
              {order.litecoin && (
                <div className="crypto-line crypto-line--column">
                  <span>Litecoin amount</span>
                  <b className="mono">{order.litecoin.amount} LTC</b>
                </div>
              )}
            </div>
                      ) : (
              <form className="support-card stack stack-1" onSubmit={submit}>
                <div className="support-note">
                  <Package />
                  <div>
                    <b>How to use this order link</b>
                    <p>
                      Order pages are private. Share only this link with the buyer — it shows payment status and delivery
                      details without letting anyone change them.
                    </p>
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="track-order">Order ID</label>
                  <input
                    id="track-order"
                    className="input"
                    value={orderNumber}
                    onChange={(e) => setOrderNumber(e.target.value)}
                    placeholder="BH-260101-123456"
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="track-email">Email used at checkout</label>
                  <input
                    id="track-email"
                    className="input"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                  />
                </div>
              <button className="btn btn--accent" type="submit" disabled={loading}>
                {loading ? 'Looking it up…' : 'Track order'} {!loading && <ArrowRight />}
              </button>
              {error && (
                <div className="alert alert--error" role="alert">
                  <Package />
                  <span>{error}</span>
                </div>
              )}
            </form>
          )}

          <div className="alert alert--info mt-2">
            <Refresh />
            <span>
              Payment status updates once our team verifies your bKash or Litecoin transfer by hand. If you just paid,
              give us a little time and check again.
            </span>
          </div>
        </div>

        <aside className="support-cards">
          <div className="support-note">
            <Package />
            <div>
              <b>Where is my delivery?</b>
              <p>Paid orders show delivery details on the order page. Account orders are scheduled with you on Discord.</p>
            </div>
          </div>
          <div className="support-note">
            <Refresh />
            <div>
              <b>Order is unpaid but money left my wallet</b>
              <p>Open a support ticket with your order ID and the bKash TrxID or Litecoin txid. We reconcile it against our statement or wallet.</p>
            </div>
          </div>
        </aside>
      </div>

      {order ? (
        <div style={{ paddingBottom: '3rem' }}>
          <OrderDetail order={order} />
        </div>
      ) : (
        <div style={{ paddingBottom: '3rem' }}>
          <EmptyState
            title="Your order details will appear here"
            description="Enter your order ID and checkout email to see the verified payment status, delivery and timeline."
            glyph={<Package />}
          />
        </div>
      )}
    </div>
  )
}
