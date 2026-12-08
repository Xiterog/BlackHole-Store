import type { Order } from '../lib/api'
import { formatDate, money, paymentMethodLabel, statusLabel } from '../lib/format'
import { Check, Lock, Package, Shield } from './Icons'

export function StatusPill({ status }: { status: string }) {
  return <span className={`status-pill status-pill--${status}`}>{statusLabel(status)}</span>
}

export function OrderTimeline({ order }: { order: Order }) {
  const paid = order.paymentStatus === 'paid'
  const delivered = order.items.some((item) => item.deliveredItem)
  const steps = [
    { label: 'Order placed', at: order.createdAt, done: true },
    { label: 'Payment verified', at: order.paidAt, done: paid },
    { label: 'Digital delivery', at: paid ? order.updatedAt : null, done: delivered },
    {
      label: order.status === 'refunded' ? 'Refunded' : 'Completed',
      at: order.status === 'delivered' || order.status === 'refunded' ? order.updatedAt : null,
      done: order.status === 'delivered' || order.status === 'refunded',
    },
  ]

  return (
    <ul className="timeline">
      {steps.map((step) => (
        <li key={step.label} className={step.done ? 'is-done' : ''}>
          <div>
            <b>{step.label}</b>
            <small>{step.at ? formatDate(step.at, true) : 'Pending'}</small>
          </div>
        </li>
      ))}
    </ul>
  )
}

export function OrderDetail({ order }: { order: Order }) {
  return (
    <div className="order-grid">
      <div>
        <div className="order-block">
          <div className="row between mb-2">
            <h2 style={{ margin: 0 }}>Items</h2>
            <StatusPill status={order.status} />
          </div>

          {order.items.map((item) => (
            <div key={item.id}>
              <div className="order-line">
                <img src={item.image ?? '/images/placeholder.svg'} alt="" width={108} height={108} />
                <div>
                  <b>{item.name}</b>
                  <small>
                    Qty {item.qty} · {money(item.unitPrice)} each
                  </small>
                </div>
                <span>{money(item.lineTotal)}</span>
              </div>
              {order.paymentStatus === 'paid' && item.deliveredItem && (
                <div className="delivery-box">
                  <strong className="mono" style={{ display: 'block', marginBottom: '0.4rem', fontSize: '0.52rem', letterSpacing: '0.14em' }}>
                    <Package style={{ width: 12, height: 12, display: 'inline', marginRight: 5 }} />
                    Your delivery
                  </strong>
                  {item.deliveredItem}
                </div>
              )}
            </div>
          ))}

          {order.discount > 0 && (
            <>
              <div className="summary__row" style={{ marginTop: '0.6rem' }}>
                <span>Subtotal</span>
                <span>{money(order.subtotal)}</span>
              </div>
              <div className="summary__row">
                <span>Coupon {order.couponCode}</span>
                <span>−{money(order.discount)}</span>
              </div>
            </>
          )}
          <div className="summary__row summary__row--total" style={{ marginTop: '1rem' }}>
            <span>Total paid</span>
            <span>{money(order.total)}</span>
          </div>
        </div>

        <div className="order-block">
          <h2>Progress</h2>
          <OrderTimeline order={order} />
        </div>
      </div>

      <aside>
        <div className="order-block">
          <h2>Order details</h2>
          <div className="meta-list">
            <div>
              <span>Order ID</span>
              <b className="mono">{order.orderNumber}</b>
            </div>
            <div>
              <span>Placed</span>
              <b>{formatDate(order.createdAt, true)}</b>
            </div>
            <div>
              <span>Customer</span>
              <b>{order.customerName}</b>
            </div>
            <div>
              <span>Email</span>
              <b>{order.customerEmail}</b>
            </div>
            <div>
              <span>Payment</span>
              <b>{paymentMethodLabel(order.paymentGateway)}</b>
            </div>
            <div>
              <span>Payment status</span>
              <b>
                <StatusPill status={order.paymentStatus} />
              </b>
            </div>
            {order.litecoin && (
              <div>
                <span>Litecoin amount</span>
                <b className="mono">{order.litecoin.amount} LTC</b>
              </div>
            )}
            {order.paymentRef && (
              <div>
                <span>Payment reference</span>
                <b className="mono" style={{ fontSize: '0.66rem' }}>
                  {order.paymentRef}
                </b>
              </div>
            )}
          </div>
        </div>

        <div className="order-block">
          <h2>Safety notes</h2>
          <ul className="pdp__trust" style={{ marginTop: 0, paddingTop: 0, borderTop: 0 }}>
            <li>
              <Lock /> Never share your account password with us or anyone
            </li>
            <li>
              <Check /> Payment is checked by our team, not the browser
            </li>
            <li>
              <Shield /> Keep this order ID for support or refunds
            </li>
          </ul>
        </div>
      </aside>
    </div>
  )
}

export function OrderHeadline({ order }: { order: Order }) {
  const paid = order.paymentStatus === 'paid'
  return (
    <div className="page-head" style={{ borderBottom: 0 }}>
      <nav className="breadcrumb">
        <a href="/">Home</a>
        <span className="sep">/</span>
        <span>Order</span>
      </nav>
      <div className="page-head--row">
        <div>
          <p className="eyebrow" style={{ marginTop: '1rem' }}>
            <span className="eyebrow__index">{order.orderNumber}</span>
          </p>
          <h1 style={{ fontSize: 'clamp(2.2rem, 5.4vw, 4rem)' }}>
            {paid ? 'Order confirmed.' : 'Order received.'}
          </h1>
          <p>
            {paid
              ? 'Your payment is verified and your delivery is on this page. A confirmation has been sent to your email.'
              : 'We saved your order. It is marked paid once we verify your bKash or Litecoin transfer.'}
          </p>
        </div>
        <StatusPill status={order.status} />
      </div>
    </div>
  )
}
