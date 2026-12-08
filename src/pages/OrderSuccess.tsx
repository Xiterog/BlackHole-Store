import { useEffect, useState } from 'react'
import { api, type Order } from '../lib/api'
import { DISCORD_URL } from '../lib/constants'
import { getOrderToken, lastOrderNumber } from '../lib/orderStore'
import { Link, useRouter } from '../lib/router'
import { useSEO } from '../lib/seo'
import { OrderDetail, OrderHeadline } from '../components/OrderDetail'
import { EmptyState, Loading } from '../components/States'
import { ArrowRight, CartIcon, Discord, Refresh, Shield } from '../components/Icons'

export function OrderSuccessPage() {
  useSEO('Order Status', 'Your BlackHole MarketPlace order status, payment verification and digital delivery details.')

  const { path, navigate } = useRouter()
  const params = new URLSearchParams(path.split('?')[1] ?? '')
  const orderNumber = params.get('order') ?? lastOrderNumber()
  const issue = params.get('issue')

  const [order, setOrder] = useState<Order | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)
  const [notice, setNotice] = useState<string | null>(issue ? decodeURIComponent(issue) : null)

  const token = orderNumber ? getOrderToken(orderNumber) : null

  const load = () => {
    if (!orderNumber) return
    if (!token) {
      setError('missing-token')
      return
    }
    setError(null)
    api
      .order(orderNumber, token)
      .then((res) => setOrder(res.order))
      .catch((err: Error) => setError(err.message))
  }

  useEffect(load, [orderNumber])

  const goToPayment = () => {
    if (!order) return
    navigate(`/pay/manual?order=${encodeURIComponent(order.orderNumber)}`)
  }

  const checkPayment = async () => {
    if (!order || !token) return
    setChecking(true)
    setNotice(null)
    try {
      const res = await api.order(order.orderNumber, token)
      setOrder(res.order)
      setNotice(
        res.order.paymentStatus === 'paid'
          ? 'Payment verified. Delivery has been released.'
          : 'Still awaiting verification. bKash and Litecoin transfers are checked by hand, so this can take a few hours.',
      )
    } catch (err) {
      setNotice((err as Error).message)
    } finally {
      setChecking(false)
    }
  }

  if (!orderNumber || error === 'missing-token') {
    return (
      <div className="container" style={{ paddingBlock: '3rem 4rem' }}>
        <EmptyState
          title="Open your order from this device"
          description="For privacy, order pages need the private link created at checkout. If you are on another device, track the order with your order ID and the email you used."
          glyph={<CartIcon />}
          action={
            <div className="row" style={{ justifyContent: 'center' }}>
              <Link to="/track" className="btn btn--accent">
                Track your order <ArrowRight />
              </Link>
              <Link to="/support" className="btn btn--outline">
                Contact support
              </Link>
            </div>
          }
        />
      </div>
    )
  }

  if (error) {
    return (
      <div className="container" style={{ paddingBlock: '3rem 4rem' }}>
        <EmptyState
          title="We could not load this order"
          description={error}
          action={
            <Link to="/track" className="btn btn--accent">
              Track with order ID <ArrowRight />
            </Link>
          }
        />
      </div>
    )
  }

  if (!order) {
    return (
      <div className="container" style={{ paddingBlock: '3rem' }}>
        <Loading label="Loading your order" />
      </div>
    )
  }

  const paid = order.paymentStatus === 'paid'

  return (
    <div className="container order-shell">
      <OrderHeadline order={order} />

      {notice && (
        <div className={`alert ${paid ? 'alert--success' : 'alert--error'}`} style={{ marginBottom: '1rem' }} role="status">
          <Shield />
          <div>
            <strong style={{ display: 'block', marginBottom: '0.2rem' }}>
              {paid ? 'Payment verified' : 'Payment not completed yet'}
            </strong>
            {notice}
            {!paid && (
              <div className="row mt-1">
                <button className="btn btn--accent btn--sm" onClick={goToPayment}>
                  Payment details <ArrowRight />
                </button>
                <button className="btn btn--outline btn--sm" onClick={checkPayment} disabled={checking}>
                  {checking ? 'Checking…' : 'Check payment status'} <Refresh />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {!paid && !notice && order.paymentRef && (
        <div className="alert alert--info" style={{ marginBottom: '1rem' }}>
          <Shield />
          <div>
            <strong style={{ display: 'block', marginBottom: '0.2rem' }}>Payment submitted — awaiting verification</strong>
            We have your reference <b className="mono">{order.paymentRef}</b>. A person checks it against our bKash
            statement or Litecoin wallet, then releases delivery. There is nothing else you need to send.
            <div className="row mt-1">
              <button className="btn btn--outline btn--sm" onClick={goToPayment}>
                Payment details <ArrowRight />
              </button>
              <button className="btn btn--outline btn--sm" onClick={checkPayment} disabled={checking}>
                {checking ? 'Checking…' : 'Check payment status'} <Refresh />
              </button>
            </div>
          </div>
        </div>
      )}

      {!paid && !notice && !order.paymentRef && (
        <div className="alert alert--info" style={{ marginBottom: '1rem' }}>
          <Shield />
          <div>
            <strong style={{ display: 'block', marginBottom: '0.2rem' }}>Awaiting payment confirmation</strong>
            This order is saved but unpaid. Open the payment details, send the bKash or Litecoin amount and submit
            the transaction ID. We only release delivery after we verify the transfer ourselves.
            <div className="row mt-1">
              <button className="btn btn--accent btn--sm" onClick={goToPayment}>
                Complete payment <ArrowRight />
              </button>
              <button className="btn btn--outline btn--sm" onClick={checkPayment} disabled={checking}>
                {checking ? 'Checking…' : 'Check payment status'} <Refresh />
              </button>
            </div>
          </div>
        </div>
      )}

      <OrderDetail order={order} />

      <div className="row mt-3" style={{ gap: '1rem', flexWrap: 'wrap' }}>
        <Link to="/products" className="btn btn--outline btn--sm">
          Continue shopping
        </Link>
        <a href={DISCORD_URL} target="_blank" rel="noopener noreferrer" className="btn btn--outline btn--sm">
          <Discord style={{ width: 14, height: 14 }} /> Delivery help on Discord
        </a>
        <button
          className="btn btn--outline btn--sm"
          onClick={() => navigate(`/track?order=${encodeURIComponent(order.orderNumber)}`)}
        >
          Order tracking
        </button>
      </div>
    </div>
  )
}
