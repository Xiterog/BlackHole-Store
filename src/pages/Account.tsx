import { useEffect, useState } from 'react'
import {
  api,
  type AccountDashboard,
  type AccountOrder,
  type AccountUser,
} from '../lib/api'
import { formatDate, money, statusLabel } from '../lib/format'
import { Link, usePathname, useRouter } from '../lib/router'
import { useSEO } from '../lib/seo'
import { ArrowRight, Check, Lock, Package, Shield } from '../components/Icons'

type Mode = 'login' | 'register'

export function AccountPage() {
  useSEO('My Account', 'Sign in to see your BlackHole MarketPlace purchases, delivery details and order history.')
  const path = usePathname()
  const [user, setUser] = useState<AccountUser | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    api.account
      .me()
      .then((res) => {
        if (!cancelled) setUser(res.user)
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (loading) {
    return (
      <div className="container" style={{ paddingBlock: '4rem' }}>
        <div className="loading-row">
          <span className="spinner" /> Checking your session
        </div>
      </div>
    )
  }

  if (!user) {
    return <AuthCard mode={path === '/register' ? 'register' : 'login'} onDone={setUser} />
  }

  return <Dashboard user={user} onLogout={() => setUser(null)} />
}

function AuthCard({ mode, onDone }: { mode: Mode; onDone: (user: AccountUser) => void }) {
  const { navigate } = useRouter()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const isRegister = mode === 'register'

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    if (isRegister && password !== confirm) {
      setError('Passwords do not match.')
      return
    }
    setBusy(true)
    try {
      const res = isRegister
        ? await api.account.register({ name: name.trim(), email: email.trim(), password })
        : await api.account.login(email.trim(), password)
      onDone(res.user)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="container" style={{ paddingBlock: '3rem 5rem' }}>
      <header className="page-head">
        <nav className="breadcrumb">
          <a href="/">Home</a>
          <span className="sep">/</span>
          <span>{isRegister ? 'Create account' : 'Sign in'}</span>
        </nav>
        <h1>{isRegister ? 'Create your account' : 'Welcome back'}</h1>
        <p>
          Your account keeps every purchase and its unique delivery details in one place. Orders you placed before
          signing up are linked automatically when the email address matches.
        </p>
      </header>

      <div className="support-layout">
        <form className="support-card stack stack-1" onSubmit={submit}>
          {isRegister && (
            <div className="field">
              <label htmlFor="acc-name">Full name</label>
              <input
                id="acc-name"
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                required
              />
            </div>
          )}
          <div className="field">
            <label htmlFor="acc-email">Email address</label>
            <input
              id="acc-email"
              className="input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="you@example.com"
              required
            />
          </div>
          <div className="field">
            <label htmlFor="acc-password">Password</label>
            <input
              id="acc-password"
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              minLength={isRegister ? 8 : undefined}
              required
            />
          </div>
          {isRegister && (
            <div className="field">
              <label htmlFor="acc-confirm">Confirm password</label>
              <input
                id="acc-confirm"
                className="input"
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="new-password"
                required
              />
            </div>
          )}

          {error && (
            <div className="alert alert--error" role="alert">
              <Lock />
              <span>{error}</span>
            </div>
          )}

          <button className="btn btn--accent" type="submit" disabled={busy}>
            {busy ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'} {!busy && <ArrowRight />}
          </button>

          <p className="small text-center">
            {isRegister ? 'Already have an account?' : 'New to BlackHole?'}{' '}
            <button
              type="button"
              className="link-btn"
              onClick={() => navigate(isRegister ? '/login' : '/register')}
            >
              {isRegister ? 'Sign in' : 'Create one'}
            </button>
          </p>
        </form>

        <aside className="support-cards">
          <div className="support-note">
            <Package />
            <div>
              <b>Delivered items stay here</b>
              <p>Every unique code, login or delivery reference you buy is listed on your dashboard.</p>
            </div>
          </div>
          <div className="support-note">
            <Shield />
            <div>
              <b>Private by default</b>
              <p>Delivery details are shown only to you, and only after the payment is verified.</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}

function Dashboard({ user, onLogout }: { user: AccountUser; onLogout: () => void }) {
  const [data, setData] = useState<AccountDashboard | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState<string | null>(null)

  useEffect(() => {
    api.account
      .dashboard()
      .then(setData)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false))
  }, [])

  const logout = async () => {
    try {
      await api.account.logout()
    } finally {
      onLogout()
    }
  }

  return (
    <div className="container" style={{ paddingBlock: '2.5rem 5rem' }}>
      <header className="page-head">
        <nav className="breadcrumb">
          <a href="/">Home</a>
          <span className="sep">/</span>
          <span>My account</span>
        </nav>
        <h1>Hello, {user.name}.</h1>
        <p>Your purchases and delivery details, kept together. Signed in as {user.email}.</p>
      </header>

      {loading && (
        <div className="loading-row">
          <span className="spinner" /> Loading your purchases
        </div>
      )}

      {error && (
        <div className="alert alert--error" role="alert">
          <Lock />
          <span>{error}</span>
        </div>
      )}

      {data && (
        <>
          <div className="stat-grid" style={{ marginBottom: '1.5rem' }}>
            <div className="panel stat">
              <small>Orders</small>
              <b>{data.stats.orders}</b>
            </div>
            <div className="panel stat">
              <small>Paid orders</small>
              <b>{data.stats.paidOrders}</b>
            </div>
            <div className="panel stat">
              <small>Items delivered</small>
              <b>{data.stats.items}</b>
            </div>
            <div className="panel stat">
              <small>Total spent</small>
              <b>{money(data.stats.spent)}</b>
            </div>
          </div>

          <div className="row between" style={{ marginBottom: '1rem' }}>
            <h2 style={{ margin: 0 }}>Order history</h2>
            <button className="btn btn--outline btn--sm" onClick={logout}>
              Sign out
            </button>
          </div>

          {data.orders.length === 0 ? (
            <div className="panel" style={{ textAlign: 'center', padding: '2.5rem 1rem' }}>
              <Package style={{ width: 28, height: 28, opacity: 0.6 }} />
              <h3>No orders yet</h3>
              <p className="small">When you buy something, it appears here with its delivery details.</p>
              <Link to="/products" className="btn btn--accent btn--sm">
                Browse products <ArrowRight />
              </Link>
            </div>
          ) : (
            <div className="stack stack-1">
              {data.orders.map((order) => (
                <OrderCard
                  key={order.orderNumber}
                  order={order}
                  open={open === order.orderNumber}
                  onToggle={() => setOpen((current) => (current === order.orderNumber ? null : order.orderNumber))}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function OrderCard({ order, open, onToggle }: { order: AccountOrder; open: boolean; onToggle: () => void }) {
  const paid = order.paymentStatus === 'paid'
  return (
    <div className="panel">
      <button className="row between" style={{ width: '100%', textAlign: 'left' }} onClick={onToggle} aria-expanded={open}>
        <div>
          <b className="mono">{order.orderNumber}</b>
          <div className="small">
            {formatDate(order.createdAt, true)} · {order.itemCount} item{order.itemCount === 1 ? '' : 's'} ·{' '}
            {money(order.total)}
          </div>
        </div>
        <div className="row">
          <span className={`status-pill status-pill--${order.paymentStatus}`}>{statusLabel(order.paymentStatus)}</span>
          <span className={`status-pill status-pill--${order.status}`}>{statusLabel(order.status)}</span>
        </div>
      </button>

      {open && (
        <div className="stack stack-1" style={{ marginTop: '1rem' }}>
          {order.items.map((item) => (
            <div key={item.id}>
              <div className="order-line">
                <img src={item.image ?? '/images/placeholder.svg'} alt="" width={72} height={72} />
                <div>
                  <b>{item.name}</b>
                  <small>
                    Qty {item.qty} · {money(item.lineTotal)}
                  </small>
                </div>
              </div>
              {paid && item.deliveredItem ? (
                <div className="delivery-box">
                  <strong
                    className="mono"
                    style={{ display: 'block', marginBottom: '0.4rem', fontSize: '0.52rem', letterSpacing: '0.14em' }}
                  >
                    <Package style={{ width: 12, height: 12, display: 'inline', marginRight: 5 }} />
                    Your delivery
                  </strong>
                  <span style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>{item.deliveredItem}</span>
                </div>
              ) : (
                <p className="small" style={{ opacity: 0.7 }}>
                  {paid
                    ? 'This item is being prepared. Our team will add its details shortly.'
                    : 'Delivery details appear here once the payment is verified.'}
                </p>
              )}
            </div>
          ))}
          <div className="row between">
            <span className="small">Purchase date: {formatDate(order.paidAt ?? order.createdAt, true)}</span>
            <Link to={`/track?order=${encodeURIComponent(order.orderNumber)}`} className="mini-btn">
              <Check style={{ width: 12, height: 12, display: 'inline', marginRight: 4 }} /> Track
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
