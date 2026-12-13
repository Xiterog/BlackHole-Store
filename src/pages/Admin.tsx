import { useEffect, useMemo, useRef, useState } from 'react'
import {
  api,
  type AdminCategory,
  type AdminCoupon,
  type AdminInventory,
  type AdminStockItem,
  type AdminEmail,
  type AdminOrder,
  type AdminOverview,
  type AdminProduct,
  type AdminTicket,
  type Order,
} from '../lib/api'
import { formatDate, money, paymentMethodLabel, statusLabel } from '../lib/format'
import { Link } from '../lib/router'
import { useSEO } from '../lib/seo'
import { StatusPill } from '../components/OrderDetail'
import { BrandMark } from '../components/BrandMark'
import { Check, Close, Grid, Logout, Mail, Package, Percent, Plus, Refresh, SearchIcon, Tag, Ticket } from '../components/Icons'

type Tab = 'overview' | 'products' | 'inventory' | 'categories' | 'orders' | 'coupons' | 'support' | 'emails'

export function AdminPage() {
  useSEO('Admin', 'BlackHole MarketPlace administration.')
  const [status, setStatus] = useState<'loading' | 'setup' | 'login' | 'ready'>('loading')
  const [admin, setAdmin] = useState<{ id: string; email: string } | null>(null)
  const [requiresToken, setRequiresToken] = useState(false)
  const [bootError, setBootError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([api.admin.me(), api.admin.setupStatus()])
      .then(([me, setup]) => {
        if (cancelled) return
        if (me.admin) {
          setAdmin(me.admin)
          setStatus('ready')
        } else {
          setRequiresToken(Boolean(setup.requiresToken))
          setStatus(setup.needsSetup ? 'setup' : 'login')
        }
      })
      .catch((err: Error) => {
        if (cancelled) return
        setBootError(err.message)
        setStatus('login')
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (status === 'loading') {
    return (
      <div className="login-shell">
        <div className="loading-row">
          <span className="spinner" /> Checking session
        </div>
      </div>
    )
  }

  if (status === 'ready' && admin) {
    return <Dashboard admin={admin} onLogout={() => { setAdmin(null); setStatus('login') }} />
  }

  return (
    <AuthScreen
      mode={status === 'setup' ? 'setup' : 'login'}
      requiresToken={requiresToken}
      bootError={bootError}
      onDone={(nextAdmin) => {
        setAdmin(nextAdmin)
        setStatus('ready')
      }}
    />
  )
}

function AuthScreen({
  mode,
  requiresToken,
  bootError,
  onDone,
}: {
  mode: 'setup' | 'login'
  requiresToken: boolean
  bootError: string | null
  onDone: (admin: { id: string; email: string }) => void
}) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [token, setToken] = useState('')
  const [error, setError] = useState<string | null>(bootError)
  const [busy, setBusy] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    if (mode === 'setup' && password !== confirm) {
      setError('Passwords do not match.')
      return
    }
    setBusy(true)
    try {
      if (mode === 'setup') await api.admin.setup(email.trim(), password, token.trim())
      else await api.admin.login(email.trim(), password)
      const me = await api.admin.me()
      if (me.admin) onDone(me.admin)
      else setError('Session was not created. Please try again.')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login-shell">
      <div className="login-card">
        <Link to="/" className="brand">
          <BrandMark />
          <span className="brand__text">
            <strong>BLACKHOLE</strong>
            <em>MARKETPLACE</em>
          </span>
        </Link>

        <h1>{mode === 'setup' ? 'Create the administrator.' : 'Admin sign in.'}</h1>
        <p>
          {mode === 'setup'
            ? 'This is the one-time setup screen. It stops working the moment the first admin account exists, so use a strong password and a mailbox you control.'
            : 'Restricted area. Sessions are signed, HTTP-only and expire after 12 hours.'}
        </p>

        <form onSubmit={submit}>
          {mode === 'setup' && requiresToken && (
            <div className="field">
              <label htmlFor="admin-token">Setup token</label>
              <input
                id="admin-token"
                className="input mono"
                type="password"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                autoComplete="off"
                required
              />
              <p className="form-hint">The value of ADMIN_SETUP_TOKEN in the server environment.</p>
            </div>
          )}
          <div className="field">
            <label htmlFor="admin-email">Email</label>
            <input
              id="admin-email"
              className="input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
              required
            />
          </div>
          <div className="field">
            <label htmlFor="admin-password">Password</label>
            <input
              id="admin-password"
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'setup' ? 'new-password' : 'current-password'}
              minLength={mode === 'setup' ? 10 : undefined}
              required
            />
          </div>
          {mode === 'setup' && (
            <div className="field">
              <label htmlFor="admin-confirm">Confirm password</label>
              <input
                id="admin-confirm"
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
              <Tag />
              <span>{error}</span>
            </div>
          )}
          <button className="btn btn--accent btn--block" type="submit" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'setup' ? 'Create admin account' : 'Sign in'}
          </button>
        </form>

        <p className="small mt-2 text-center">
          <Link to="/" style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}>
            Return to the store
          </Link>
        </p>
      </div>
    </div>
  )
}

function Dashboard({ admin, onLogout }: { admin: { email: string }; onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>('overview')
  const [overview, setOverview] = useState<AdminOverview | null>(null)
  const [products, setProducts] = useState<AdminProduct[] | null>(null)
  const [orders, setOrders] = useState<AdminOrder[] | null>(null)
  const [tickets, setTickets] = useState<AdminTicket[] | null>(null)
  const [coupons, setCoupons] = useState<AdminCoupon[] | null>(null)
  const [categories, setCategories] = useState<AdminCategory[] | null>(null)
  const [emails, setEmails] = useState<AdminEmail[] | null>(null)
  const [flash, setFlash] = useState<{ type: 'ok' | 'err'; message: string } | null>(null)
  const [loading, setLoading] = useState(false)

  const [editing, setEditing] = useState<AdminProduct | 'new' | null>(null)
  const [keysFor, setKeysFor] = useState<AdminProduct | null>(null)
  const [editingCategory, setEditingCategory] = useState<AdminCategory | 'new' | null>(null)
  const [editingCoupon, setEditingCoupon] = useState<AdminCoupon | 'new' | null>(null)
  const [orderView, setOrderView] = useState<{ order: Order } | null>(null)

  const [orderQuery, setOrderQuery] = useState('')
  const [productQuery, setProductQuery] = useState('')
  const [orderStatus, setOrderStatus] = useState('')

  const flashTimer = useRef<number | undefined>(undefined)
  const notify = (message: string, type: 'ok' | 'err' = 'ok') => {
    setFlash({ type, message })
    window.clearTimeout(flashTimer.current)
    flashTimer.current = window.setTimeout(() => setFlash(null), 4500)
  }

  useEffect(() => () => window.clearTimeout(flashTimer.current), [])

  const loadOverview = async () => {
    setLoading(true)
    try {
      setOverview(await api.admin.overview())
    } catch (err) {
      notify((err as Error).message, 'err')
    } finally {
      setLoading(false)
    }
  }

  const loadProducts = async () => {
    setLoading(true)
    try {
      const res = await api.admin.products()
      setProducts(res.products)
    } catch (err) {
      notify((err as Error).message, 'err')
    } finally {
      setLoading(false)
    }
  }

  const loadOrders = async (q = orderQuery, status = orderStatus) => {
    setLoading(true)
    try {
      const res = await api.admin.orders({ q: q || undefined, status: status || undefined })
      setOrders(res.orders)
    } catch (err) {
      notify((err as Error).message, 'err')
    } finally {
      setLoading(false)
    }
  }

  const loadTickets = async () => {
    setLoading(true)
    try {
      const res = await api.admin.tickets()
      setTickets(res.tickets)
    } catch (err) {
      notify((err as Error).message, 'err')
    } finally {
      setLoading(false)
    }
  }

  const loadCoupons = async () => {
    setLoading(true)
    try {
      const res = await api.admin.coupons()
      setCoupons(res.coupons)
    } catch (err) {
      notify((err as Error).message, 'err')
    } finally {
      setLoading(false)
    }
  }

  const loadCategories = async () => {
    setLoading(true)
    try {
      const res = await api.admin.categories()
      setCategories(res.categories)
    } catch (err) {
      notify((err as Error).message, 'err')
    } finally {
      setLoading(false)
    }
  }

  const loadEmails = async () => {
    setLoading(true)
    try {
      const res = await api.admin.emails()
      setEmails(res.emails)
    } catch (err) {
      notify((err as Error).message, 'err')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (tab === 'overview' && !overview) void loadOverview()
    if (tab === 'products' && !products) void loadProducts()
    if (tab === 'orders' && !orders) void loadOrders()
    if (tab === 'coupons' && !coupons) void loadCoupons()
    if (tab === 'categories' && !categories) void loadCategories()
    if (tab === 'support' && !tickets) void loadTickets()
    if (tab === 'emails' && !emails) void loadEmails()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  useEffect(() => {
    if (tab !== 'orders') return
    const timer = setTimeout(() => {
      void loadOrders(orderQuery, orderStatus)
    }, 320)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderQuery, orderStatus])

  const logout = async () => {
    try {
      await api.admin.logout()
    } finally {
      onLogout()
    }
  }

  const refresh = () => {
    if (tab === 'overview') void loadOverview()
    if (tab === 'products') void loadProducts()
    if (tab === 'orders') void loadOrders()
    if (tab === 'coupons') void loadCoupons()
    if (tab === 'categories') void loadCategories()
    if (tab === 'support') void loadTickets()
    if (tab === 'emails') void loadEmails()
  }

  const openOrder = async (orderNumber: string) => {
    try {
      const res = await api.admin.order(orderNumber)
      setOrderView({ order: res.order })
    } catch (err) {
      notify((err as Error).message, 'err')
    }
  }

  const nav: { key: Tab; label: string; icon: typeof Grid }[] = [
    { key: 'overview', label: 'Overview', icon: Grid },
    { key: 'products', label: 'Products', icon: Tag },
    { key: 'inventory', label: 'Inventory', icon: Package },
    { key: 'categories', label: 'Categories', icon: Tag },
    { key: 'orders', label: 'Orders', icon: Package },
    { key: 'coupons', label: 'Coupons', icon: Percent },
    { key: 'support', label: 'Support', icon: Ticket },
    { key: 'emails', label: 'Emails', icon: Mail },
  ] as const

  const filteredProducts = useMemo(() => {
    if (!products) return null
    const q = productQuery.trim().toLowerCase()
    if (!q) return products
    return products.filter((p) => p.name.toLowerCase().includes(q) || p.category.includes(q))
  }, [products, productQuery])

  const categoryLabel: Record<string, string> = useMemo(
    () => Object.fromEntries(categories?.map((c) => [c.slug, c.label]) ?? []),
    [categories],
  )

  return (
    <div className="admin">
      <aside className="admin__side">
        <Link to="/" className="admin__brand">
          <BrandMark size={30} />
          <span>
            <strong>BlackHole</strong>
            <span className="mono" style={{ display: 'block', fontSize: '0.45rem', opacity: 0.55, letterSpacing: '0.3em' }}>
              ADMIN
            </span>
          </span>
        </Link>

        <nav className="admin__nav" aria-label="Admin sections">
          {nav.map((item) => {
            const Icon = item.icon
            return (
              <button key={item.key} className={tab === item.key ? 'is-active' : ''} onClick={() => setTab(item.key)}>
                <Icon /> {item.label}
              </button>
            )
          })}
        </nav>

        <div className="admin__side-foot">
          <span style={{ wordBreak: 'break-all' }}>{admin.email}</span>
          <button className="mini-btn" onClick={logout} style={{ color: 'inherit', borderColor: 'rgba(237,226,204,.3)' }}>
            <Logout style={{ width: 12, height: 12, display: 'inline', marginRight: 4 }} /> Sign out
          </button>
          <Link to="/" className="mini-btn" style={{ color: 'inherit', borderColor: 'rgba(237,226,204,.3)', display: 'inline-block' }}>
            View store
          </Link>
        </div>
      </aside>

      <main className="admin__main">
        <div className="admin__topbar">
          <div>
            <h1>{nav.find((n) => n.key === tab)?.label}</h1>
            <p>
              {tab === 'overview' && 'Revenue, orders and stock at a glance'}
              {tab === 'products' && 'Catalogue, prices and inventory'}
              {tab === 'inventory' && 'Stock levels, unique delivery items and recent sales'}
              {tab === 'orders' && 'Search, verify and fulfil orders'}
              {tab === 'coupons' && 'Discount codes for the storefront'}
              {tab === 'categories' && 'Shop sections and their storefront labels'}
              {tab === 'support' && 'Customer requests and replies'}
              {tab === 'emails' && 'Order confirmation emails'}
            </p>
          </div>
          <div className="row">
            {overview?.gateways && (
              <span className="mono" style={{ fontSize: '0.5rem', opacity: 0.55 }}>
                {[
                  overview.gateways.sslcommerz ? 'SSLCommerz' : null,
                  overview.gateways.aamarpay ? 'aamarPay' : null,
                  overview.gateways.litecoin ? 'Litecoin' : null,
                  overview.gateways.manual ? 'Manual bKash/LTC' : null,
                ]
                  .filter(Boolean)
                  .join(' + ') || 'No gateway configured'}
              </span>
            )}
            <button className="icon-btn" onClick={refresh} aria-label="Refresh" disabled={loading}>
              <Refresh />
            </button>
          </div>
        </div>

        {flash && (
          <div className={`alert ${flash.type === 'err' ? 'alert--error' : 'alert--success'}`} style={{ marginBottom: '1rem' }}>
            <Check />
            <span>{flash.message}</span>
          </div>
        )}

        {tab === 'overview' && (
          <OverviewTab
            overview={overview}
            loading={loading}
            onOpenOrder={openOrder}
            onLoad={loadOverview}
            notify={notify}
          />
        )}

        {tab === 'products' && (
          <section>
            <div className="admin-toolbar">
              <label className="search-field">
                <SearchIcon />
                <input
                  placeholder="Filter products"
                  value={productQuery}
                  onChange={(e) => setProductQuery(e.target.value)}
                />
              </label>
              <button className="btn btn--accent btn--sm" onClick={() => setEditing('new')}>
                <Plus style={{ width: 13, height: 13 }} /> Add product
              </button>
              <span className="mono" style={{ fontSize: '0.52rem', opacity: 0.5, marginLeft: 'auto' }}>
                {filteredProducts?.length ?? 0} products
              </span>
            </div>

            <div className="panel panel--flush table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Category</th>
                    <th>Price</th>
                    <th>Stock</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {(filteredProducts ?? []).map((product) => (
                    <tr key={product.id}>
                      <td>
                        <div className="cell-title">
                          <img src={product.image} alt="" />
                          <span>
                            <b>{product.name}</b>
                            <small>{product.slug}</small>
                          </span>
                        </div>
                      </td>
                      <td>{statusLabel(product.category)}</td>
                      <td className="mono">{money(product.price)}</td>
                      <td>
                        <span className={product.stock <= 3 ? 'mono' : 'mono'} style={{ color: product.stock <= 3 ? 'var(--orange)' : 'inherit' }}>
                          {product.stock}
                        </span>
                      </td>
                      <td>
                        <span className={`status-pill status-pill--${product.active ? 'delivered' : 'cancelled'}`}>
                          {product.active ? 'Live' : 'Hidden'}
                        </span>
                      </td>
                      <td>
                        <div className="row-actions">
                          <button className="mini-btn" onClick={() => setEditing(product)}>
                            Edit
                          </button>
                          <button className="mini-btn" onClick={() => setKeysFor(product)}>
                            Keys
                          </button>
                          <button
                            className="mini-btn mini-btn--danger"
                            onClick={async () => {
                              if (!window.confirm(`Delete or archive “${product.name}”?`)) return
                              try {
                                const res = await api.admin.deleteProduct(product.id)
                                notify(res.mode === 'archived' ? 'Product archived (it has orders).' : 'Product deleted.')
                                void loadProducts()
                                void loadOverview()
                              } catch (err) {
                                notify((err as Error).message, 'err')
                              }
                            }}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!products && (
                    <tr>
                      <td colSpan={6}>
                        <div className="loading-row">
                          <span className="spinner" /> Loading products
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === 'inventory' && <InventoryTab notify={notify} />}

        {tab === 'orders' && (
          <section>
            <div className="admin-toolbar">
              <label className="search-field">
                <SearchIcon />
                <input
                  placeholder="Search order ID, email or name"
                  value={orderQuery}
                  onChange={(e) => setOrderQuery(e.target.value)}
                />
              </label>
              <span className="select-field">
                <select value={orderStatus} onChange={(e) => setOrderStatus(e.target.value)}>
                  <option value="">All statuses</option>
                  {['pending_payment', 'processing', 'delivered', 'cancelled', 'refunded'].map((status) => (
                    <option key={status} value={status}>
                      {statusLabel(status)}
                    </option>
                  ))}
                </select>
              </span>
            </div>

            <div className="panel panel--flush table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Total</th>
                    <th>Payment</th>
                    <th>Status</th>
                    <th>Date</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {(orders ?? []).map((order) => (
                    <tr key={order.id}>
                      <td className="mono" style={{ fontSize: '0.62rem' }}>
                        {order.order_number}
                      </td>
                      <td>
                        <b style={{ fontWeight: 500, fontSize: '0.78rem' }}>{order.customer_name}</b>
                        <div className="mono" style={{ fontSize: '0.52rem', opacity: 0.5 }}>
                          {order.customer_email}
                        </div>
                      </td>
                      <td className="mono">{money(order.total)}</td>
                      <td>
                        <StatusPill status={order.payment_status} />
                      </td>
                      <td>
                        <StatusPill status={order.status} />
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatDate(order.created_at)}</td>
                      <td>
                        <button className="mini-btn" onClick={() => openOrder(order.order_number)}>
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                  {orders && orders.length === 0 && (
                    <tr>
                      <td colSpan={7}>
                        <div className="loading-row" style={{ padding: '2rem' }}>
                          No orders match that search.
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === 'categories' && (
          <section>
            <div className="admin-toolbar">
              <span className="mono" style={{ fontSize: '0.52rem', opacity: 0.5 }}>
                {categories ? `${categories.length} categories` : 'Loading categories'}
              </span>
              <button
                className="btn btn--accent btn--sm"
                onClick={() => setEditingCategory('new')}
                style={{ marginLeft: 'auto' }}
              >
                <Plus style={{ width: 13, height: 13 }} /> Add category
              </button>
            </div>

            <div className="panel panel--flush table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Slug</th>
                    <th>Storefront label</th>
                    <th>Sort</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {(categories ?? []).map((category) => (
                    <tr key={category.id}>
                      <td>
                        <b>{category.name}</b>
                      </td>
                      <td className="mono" style={{ fontSize: '0.62rem' }}>
                        {category.slug}
                      </td>
                      <td className="mono">{category.label || '—'}</td>
                      <td className="mono">{category.sort_order}</td>
                      <td>
                        <span className={`status-pill status-pill--${category.active ? 'delivered' : 'cancelled'}`}>
                          {category.active ? 'Live' : 'Hidden'}
                        </span>
                      </td>
                      <td>
                        <div className="row-actions">
                          <button className="mini-btn" onClick={() => setEditingCategory(category)}>
                            Edit
                          </button>
                          <button
                            className="mini-btn"
                            onClick={async () => {
                              try {
                                await api.admin.updateCategory(category.id, { name: category.name, slug: category.slug, sortOrder: category.sort_order, active: !category.active, label: category.label, image: category.image })
                                notify(category.active ? 'Category hidden.' : 'Category shown.')
                                void loadCategories()
                              } catch (err) {
                                notify((err as Error).message, 'err')
                              }
                            }}
                          >
                            {category.active ? 'Hide' : 'Show'}
                          </button>
                          <button
                            className="mini-btn mini-btn--danger"
                            onClick={async () => {
                              const inUse = categories?.some((c) => c.id !== category.id && c.slug === category.slug && c.active)
                                && products?.some((p) => p.category === category.slug)
                              if (inUse) {
                                notify('A live category with this slug is still attached to products. Edit the slug instead of deleting.', 'err')
                                return
                              }
                              if (!window.confirm(`Delete category “${category.name}”?`)) return
                              try {
                                const res = await api.admin.deleteCategory(category.id)
                                if (res.mode === 'deleted') {
                                  notify('Category deleted.')
                                  void loadCategories()
                                }
                              } catch (err) {
                                notify((err as Error).message, 'err')
                              }
                            }}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!categories && (
                    <tr>
                      <td colSpan={6}>
                        <div className="loading-row">
                          <span className="spinner" /> Loading categories
                        </div>
                      </td>
                    </tr>
                  )}
                  {categories && categories.length === 0 && (
                    <tr>
                      <td colSpan={6}>
                        <div className="loading-row" style={{ padding: '2rem' }}>
                          No categories yet. Add one to build a shop section, then attach products to it.
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === 'coupons' && (
          <section>
            <div className="admin-toolbar">
              <span className="mono" style={{ fontSize: '0.52rem', opacity: 0.5 }}>
                {coupons ? `${coupons.length} coupon codes` : 'Loading coupons'}
              </span>
              <button
                className="btn btn--accent btn--sm"
                onClick={() => setEditingCoupon('new')}
                style={{ marginLeft: 'auto' }}
              >
                <Plus style={{ width: 13, height: 13 }} /> Add coupon
              </button>
            </div>

            <div className="panel panel--flush table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Discount</th>
                    <th>Min spend</th>
                    <th>Used</th>
                    <th>Expires</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {(coupons ?? []).map((coupon) => {
                    const expired = Boolean(
                      coupon.expires_at && coupon.expires_at < new Date().toISOString(),
                    )
                    return (
                      <tr key={coupon.id}>
                        <td className="mono">{coupon.code}</td>
                        <td>{coupon.kind === 'percent' ? `${coupon.value}%` : money(coupon.value)}</td>
                        <td className="mono">{coupon.min_subtotal ? money(coupon.min_subtotal) : '—'}</td>
                        <td className="mono">
                          {coupon.used_count}
                          {coupon.max_uses ? ` / ${coupon.max_uses}` : ''}
                        </td>
                        <td>{coupon.expires_at ? formatDate(coupon.expires_at) : 'Never'}</td>
                        <td>
                          <span
                            className={`status-pill status-pill--${
                              !coupon.active || expired ? 'cancelled' : 'delivered'
                            }`}
                          >
                            {expired ? 'Expired' : coupon.active ? 'Active' : 'Paused'}
                          </span>
                        </td>
                        <td>
                          <div className="row-actions">
                            <button className="mini-btn" onClick={() => setEditingCoupon(coupon)}>
                              Edit
                            </button>
                            <button
                              className="mini-btn"
                              onClick={async () => {
                                try {
                                  await api.admin.updateCoupon(coupon.id, { active: !coupon.active })
                                  notify(coupon.active ? 'Coupon paused.' : 'Coupon activated.')
                                  void loadCoupons()
                                } catch (err) {
                                  notify((err as Error).message, 'err')
                                }
                              }}
                            >
                              {coupon.active ? 'Pause' : 'Activate'}
                            </button>
                            <button
                              className="mini-btn mini-btn--danger"
                              onClick={async () => {
                                if (!window.confirm(`Delete coupon “${coupon.code}”?`)) return
                                try {
                                  await api.admin.deleteCoupon(coupon.id)
                                  notify('Coupon deleted.')
                                  void loadCoupons()
                                } catch (err) {
                                  notify((err as Error).message, 'err')
                                }
                              }}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                  {!coupons && (
                    <tr>
                      <td colSpan={7}>
                        <div className="loading-row">
                          <span className="spinner" /> Loading coupons
                        </div>
                      </td>
                    </tr>
                  )}
                  {coupons && coupons.length === 0 && (
                    <tr>
                      <td colSpan={7}>
                        <div className="loading-row" style={{ padding: '2rem' }}>
                          No coupon codes yet. Add one to run a discount.
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === 'emails' && (
          <section>
            <div className="admin-toolbar">
              <span className="mono" style={{ fontSize: '0.52rem', opacity: 0.5 }}>
                {emails ? `${emails.length} messages` : 'Loading messages'}
              </span>
            </div>

            <div className="alert alert--info" style={{ marginBottom: '1rem' }}>
              <Mail />
              <span>
                Confirmations are sent through Resend. Without <span className="code-inline">RESEND_API_KEY</span>{' '}
                they stay queued here and are not emailed — buyers can still open their order page or use Track an
                order.
              </span>
            </div>

            <div className="panel panel--flush table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Recipient</th>
                    <th>Subject</th>
                    <th>Status</th>
                    <th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {(emails ?? []).map((mail) => (
                    <tr key={mail.id}>
                      <td className="mono" style={{ fontSize: '0.6rem' }}>
                        {mail.recipient}
                      </td>
                      <td>{mail.subject}</td>
                      <td>
                        <span
                          className={`status-pill status-pill--${
                            mail.status === 'sent' ? 'delivered' : 'pending_payment'
                          }`}
                        >
                          {statusLabel(mail.status)}
                        </span>
                        {mail.error && (
                          <div className="mono" style={{ fontSize: '0.5rem', opacity: 0.6, marginTop: 3 }}>
                            {mail.error}
                          </div>
                        )}
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatDate(mail.created_at, true)}</td>
                    </tr>
                  ))}
                  {!emails && (
                    <tr>
                      <td colSpan={4}>
                        <div className="loading-row">
                          <span className="spinner" /> Loading messages
                        </div>
                      </td>
                    </tr>
                  )}
                  {emails && emails.length === 0 && (
                    <tr>
                      <td colSpan={4}>
                        <div className="loading-row" style={{ padding: '2rem' }}>
                          No confirmation emails yet.
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === 'support' && (
          <section className="admin-list">
            {tickets && tickets.length === 0 && (
              <div className="panel">
                <div className="loading-row" style={{ padding: '1rem' }}>
                  No support requests yet.
                </div>
              </div>
            )}
            {(tickets ?? []).map((ticket) => (
              <TicketCard
                key={ticket.id}
                ticket={ticket}
                notify={notify}
                onChanged={() => {
                  void loadTickets()
                  void loadOverview()
                }}
              />
            ))}
            {!tickets && (
              <div className="panel">
                <div className="loading-row">
                  <span className="spinner" /> Loading requests
                </div>
              </div>
            )}
          </section>
        )}
      </main>

      {editing && (
        <ProductModal
          product={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          notify={notify}
          onSaved={() => {
            setEditing(null)
            void loadProducts()
            void loadOverview()
          }}
        />
      )}

      {keysFor && (
        <KeysModal
          product={keysFor}
          onClose={() => setKeysFor(null)}
          notify={notify}
        />
      )}

      {editingCoupon && (
        <CouponModal
          coupon={editingCoupon === 'new' ? null : editingCoupon}
          onClose={() => setEditingCoupon(null)}
          notify={notify}
          onSaved={() => {
            setEditingCoupon(null)
            void loadCoupons()
          }}
        />
      )}

      {editingCategory && (
        <CategoryModal
          category={editingCategory === 'new' ? null : editingCategory}
          onClose={() => setEditingCategory(null)}
          notify={notify}
          onSaved={() => {
            setEditingCategory(null)
            void loadCategories()
            void loadProducts()
          }}
        />
      )}

      {orderView && (
        <OrderModal
          order={orderView.order}
          onClose={() => setOrderView(null)}
          notify={notify}
          onChanged={() => {
            void loadOrders()
            void loadOverview()
            void openOrder(orderView.order.orderNumber)
          }}
        />
      )}
    </div>
  )
}

function OverviewTab({
  overview,
  loading,
  onOpenOrder,
  onLoad,
  notify,
}: {
  overview: AdminOverview | null
  loading: boolean
  onOpenOrder: (orderNumber: string) => void
  onLoad: () => void
  notify: (message: string, type?: 'ok' | 'err') => void
}) {
  const [discord, setDiscord] = useState<{ configured: boolean; via: 'bot' | 'webhook' | null } | null>(null)
  const [testing, setTesting] = useState(false)

  useEffect(() => {
    api.admin.discordStatus().then(setDiscord).catch(() => setDiscord(null))
  }, [])

  const sendDiscordTest = async () => {
    setTesting(true)
    try {
      await api.admin.testDiscord()
      notify('Test alert sent to Discord.')
    } catch (err) {
      notify((err as Error).message, 'err')
    } finally {
      setTesting(false)
    }
  }

  if (!overview) {
    return (
      <div className="panel">
        <div className="loading-row">
          {loading ? <span className="spinner" /> : null} Loading overview
        </div>
        {!loading && (
          <div className="text-center">
            <button className="btn btn--outline btn--sm" onClick={onLoad}>
              Retry
            </button>
          </div>
        )}
      </div>
    )
  }

  const days = Array.from({ length: 14 }, (_, i) => {
    const date = new Date()
    date.setDate(date.getDate() - (13 - i))
    return date.toISOString().slice(0, 10)
  })
  const revenueMap = new Map(overview.daily.map((d) => [d.day, d.revenue]))
  const values = days.map((day) => revenueMap.get(day) ?? 0)
  const max = Math.max(...values, 1)

  return (
    <>
      <div className="admin-cards">
        <div className="admin-card">
          <span>Revenue (verified)</span>
          <strong>{money(overview.revenue)}</strong>
          <small>Paid orders only</small>
        </div>
        <div className="admin-card">
          <span>Paid orders</span>
          <strong>{overview.orders.paid}</strong>
          <small>of {overview.orders.total} total</small>
        </div>
        <div className="admin-card">
          <span>Awaiting payment</span>
          <strong>{overview.orders.pending}</strong>
          <small>Unpaid orders</small>
        </div>
        <div className="admin-card">
          <span>Open tickets</span>
          <strong>{overview.openTickets}</strong>
          <small>Support requests</small>
        </div>
      </div>

      <div className="admin-panels">
        <div className="panel">
          <div className="panel__head">
            <h2>Revenue · last 14 days</h2>
            <span>BDT</span>
          </div>
          <div className="bars">
            {days.map((day, i) => (
              <div className="bars__item" key={day} title={`${day}: ${money(values[i])}`}>
                <div
                  className="bars__bar"
                  style={{ height: `${Math.max(3, Math.round((values[i] / max) * 100))}%` }}
                />
                <span>{day.slice(8)}/{day.slice(5, 7)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="panel">
          <div className="panel__head">
            <h2>Top products</h2>
            <span>By revenue</span>
          </div>
          {overview.topProducts.length === 0 && <p className="small">No paid orders yet.</p>}
          <div className="admin-list">
            {overview.topProducts.map((product) => (
              <div key={product.name} className="row between" style={{ fontSize: '0.78rem' }}>
                <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {product.name}
                </span>
                <span className="mono" style={{ fontSize: '0.65rem', flex: 'none' }}>
                  {money(product.revenue)}
                </span>
              </div>
            ))}
          </div>

          <div className="panel__head" style={{ marginTop: '1.2rem' }}>
            <h2>Low stock</h2>
            <span>≤ 3 left</span>
          </div>
          {overview.lowStock.length === 0 && <p className="small">All products stocked above 3.</p>}
          <div className="admin-list">
            {overview.lowStock.map((product) => (
              <div key={product.id} className="row between" style={{ fontSize: '0.78rem' }}>
                <span>{product.name}</span>
                <span className="mono" style={{ fontSize: '0.65rem', color: 'var(--orange)' }}>
                  {product.stock}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="panel" style={{ marginBottom: '1rem' }}>
        <div className="panel__head">
          <h2>Discord alerts</h2>
          <span>{discord?.configured ? (discord.via === 'bot' ? 'Bot connected' : 'Webhook connected') : 'Not connected'}</span>
        </div>
        <div className="row between" style={{ gap: '1rem' }}>
          <p className="small" style={{ maxWidth: '64ch', margin: 0 }}>
            {discord?.configured
              ? 'New orders, submitted payment references and verified payments post to your Discord channel.'
              : 'Set DISCORD_BOT_TOKEN and DISCORD_CHANNEL_ID (or DISCORD_WEBHOOK_URL) to send new-order alerts to Discord.'}
          </p>
          <button
            className="btn btn--outline btn--sm"
            onClick={sendDiscordTest}
            disabled={testing || !discord?.configured}
          >
            {testing ? 'Sending…' : 'Send test alert'}
          </button>
        </div>
      </div>

      <div className="panel panel--flush table-wrap">
        <div className="panel__head" style={{ padding: '1rem 1rem 0', marginBottom: '0.6rem' }}>
          <h2>Recent orders</h2>
          <span>Latest 8</span>
        </div>
        <table className="data">
          <thead>
            <tr>
              <th>Order</th>
              <th>Customer</th>
              <th>Total</th>
              <th>Payment</th>
              <th>Status</th>
              <th>Date</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {overview.recentOrders.map((order) => (
              <tr key={order.order_number}>
                <td className="mono" style={{ fontSize: '0.6rem' }}>
                  {order.order_number}
                </td>
                <td>{order.customer_name}</td>
                <td className="mono">{money(order.total)}</td>
                <td>
                  <StatusPill status={order.payment_status} />
                </td>
                <td>
                  <StatusPill status={order.status} />
                </td>
                <td style={{ whiteSpace: 'nowrap' }}>{formatDate(order.created_at)}</td>
                <td>
                  <button className="mini-btn" onClick={() => onOpenOrder(order.order_number)}>
                    View
                  </button>
                </td>
              </tr>
            ))}
            {overview.recentOrders.length === 0 && (
              <tr>
                <td colSpan={7}>
                  <div className="loading-row" style={{ padding: '1.5rem' }}>
                    No orders yet — the storefront is live and waiting.
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}

function TicketCard({
  ticket,
  notify,
  onChanged,
}: {
  ticket: AdminTicket
  notify: (message: string, type?: 'ok' | 'err') => void
  onChanged: () => void
}) {
  const [reply, setReply] = useState(ticket.admin_reply ?? '')
  const [busy, setBusy] = useState(false)

  const save = async (status?: string) => {
    setBusy(true)
    try {
      await api.admin.updateTicket(ticket.id, { reply, status })
      notify('Ticket updated.')
      onChanged()
    } catch (err) {
      notify((err as Error).message, 'err')
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className="ticket">
      <div className="ticket__head">
        <div>
          <div className="row" style={{ gap: '0.6rem' }}>
            <h3>{ticket.subject}</h3>
            <span className={`status-pill status-pill--${ticket.status === 'resolved' ? 'delivered' : 'pending_payment'}`}>
              {statusLabel(ticket.status)}
            </span>
          </div>
          <span className="mono" style={{ fontSize: '0.52rem', opacity: 0.55 }}>
            {ticket.ticket_number} · {ticket.name} · {ticket.email}
            {ticket.order_number ? ` · ${ticket.order_number}` : ''}
          </span>
        </div>
        <span className="mono" style={{ fontSize: '0.52rem', opacity: 0.45 }}>
          {formatDate(ticket.created_at, true)}
        </span>
      </div>
      <p>{ticket.message}</p>
      {ticket.admin_reply && (
        <div className="ticket__reply">
          <strong className="mono" style={{ fontSize: '0.52rem', letterSpacing: '0.12em' }}>
            Reply on file
          </strong>
          <div>{ticket.admin_reply}</div>
        </div>
      )}
      <textarea
        className="textarea"
        placeholder="Write a reply note for this ticket…"
        value={reply}
        onChange={(e) => setReply(e.target.value)}
      />
      <div className="row mt-1">
        <button className="mini-btn" onClick={() => save()} disabled={busy}>
          Save reply
        </button>
        <button className="mini-btn" onClick={() => save('in_progress')} disabled={busy}>
          In progress
        </button>
        <button className="mini-btn" onClick={() => save('resolved')} disabled={busy}>
          Resolve
        </button>
      </div>
    </article>
  )
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal__panel">
        <div className="modal__head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <Close />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

function ProductModal({
  product,
  onClose,
  onSaved,
  notify,
}: {
  product: AdminProduct | null
  onClose: () => void
  onSaved: () => void
  notify: (message: string, type?: 'ok' | 'err') => void
}) {
  const [form, setForm] = useState({
    name: product?.name ?? '',
    category: product?.category ?? 'capes',
    price: product?.price ?? 0,
    stock: product?.stock ?? 0,
    description: product?.description ?? '',
    features: (product?.features ?? []).join('\n'),
    image: product?.image ?? '/images/placeholder.svg',
    active: product?.active ?? true,
    featured: product?.featured ?? false,
    delivery: product?.delivery ?? 'instant',
    deliveryNote: product?.delivery_note ?? '',
    sortOrder: product?.sort_order ?? 50,
  })
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((current) => ({ ...current, [key]: value }))

  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    try {
      const payload = {
        name: form.name,
        category: form.category,
        price: Number(form.price),
        stock: Number(form.stock),
        description: form.description,
        features: form.features.split('\n').map((f) => f.trim()).filter(Boolean),
        image: form.image,
        active: form.active,
        featured: form.featured,
        delivery: form.delivery,
        deliveryNote: form.deliveryNote,
        sortOrder: Number(form.sortOrder),
      }
      if (product) await api.admin.updateProduct(product.id, payload)
      else await api.admin.createProduct(payload)
      notify(product ? 'Product updated.' : 'Product created.')
      onSaved()
    } catch (err) {
      notify((err as Error).message, 'err')
      setBusy(false)
    }
  }

  const upload = async (file: File | null) => {
    if (!file) return
    setUploading(true)
    try {
      const res = await api.admin.upload(file)
      update('image', res.url)
      notify('Image uploaded.')
    } catch (err) {
      notify((err as Error).message, 'err')
    } finally {
      setUploading(false)
    }
  }

  return (
    <Modal title={product ? 'Edit product' : 'New product'} onClose={onClose}>
      <form onSubmit={save} className="stack stack-1">
        <div className="modal__grid">
          <div className="field span-2">
            <label htmlFor="p-name">Name</label>
            <input id="p-name" className="input" value={form.name} onChange={(e) => update('name', e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="p-category">Category</label>
            <select id="p-category" className="select" value={form.category} onChange={(e) => update('category', e.target.value)}>
              <option value="accounts">Minecraft Accounts</option>
              <option value="capes">Minecraft Capes</option>
              <option value="discord">Discord Items</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="p-price">Price (BDT)</label>
            <input
              id="p-price"
              className="input"
              type="number"
              min={1}
              value={form.price}
              onChange={(e) => update('price', Number(e.target.value))}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="p-stock">Stock</label>
            <input
              id="p-stock"
              className="input"
              type="number"
              min={0}
              value={form.stock}
              onChange={(e) => update('stock', Number(e.target.value))}
            />
          </div>
          <div className="field">
            <label htmlFor="p-delivery">Delivery type</label>
            <select id="p-delivery" className="select" value={form.delivery} onChange={(e) => update('delivery', e.target.value)}>
              <option value="instant">Instant (note)</option>
              <option value="manual">Manual handover</option>
              <option value="key">Key / link stock</option>
            </select>
          </div>
          <div className="field span-2">
            <label htmlFor="p-image">Image URL</label>
            <input id="p-image" className="input" value={form.image} onChange={(e) => update('image', e.target.value)} />
            <div className="row" style={{ marginTop: '0.4rem' }}>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={(e) => void upload(e.target.files?.[0] ?? null)}
                style={{ fontSize: '0.7rem' }}
              />
              {uploading && <span className="mono" style={{ fontSize: '0.55rem' }}>Uploading…</span>}
            </div>
          </div>
          <div className="field span-2">
            <label htmlFor="p-description">Description</label>
            <textarea
              id="p-description"
              className="textarea"
              value={form.description}
              onChange={(e) => update('description', e.target.value)}
            />
          </div>
          <div className="field span-2">
            <label htmlFor="p-features">Features (one per line)</label>
            <textarea
              id="p-features"
              className="textarea"
              style={{ minHeight: 90 }}
              value={form.features}
              onChange={(e) => update('features', e.target.value)}
            />
          </div>
          <div className="field span-2">
            <label htmlFor="p-note">Delivery note</label>
            <textarea
              id="p-note"
              className="textarea"
              style={{ minHeight: 80 }}
              value={form.deliveryNote}
              onChange={(e) => update('deliveryNote', e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="p-sort">Sort order</label>
            <input
              id="p-sort"
              className="input"
              type="number"
              value={form.sortOrder}
              onChange={(e) => update('sortOrder', Number(e.target.value))}
            />
          </div>
          <div className="field" style={{ justifyContent: 'flex-end' }}>
            <label className="row" style={{ gap: '0.5rem', textTransform: 'none', letterSpacing: 0 }}>
              <input type="checkbox" checked={form.active} onChange={(e) => update('active', e.target.checked)} />
              <span style={{ fontSize: '0.8rem', opacity: 1 }}>Visible in store</span>
            </label>
            <label className="row" style={{ gap: '0.5rem', textTransform: 'none', letterSpacing: 0 }}>
              <input type="checkbox" checked={form.featured} onChange={(e) => update('featured', e.target.checked)} />
              <span style={{ fontSize: '0.8rem', opacity: 1 }}>Featured on homepage</span>
            </label>
          </div>
        </div>

        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn--outline btn--sm" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn--accent btn--sm" disabled={busy}>
            {busy ? 'Saving…' : product ? 'Save changes' : 'Create product'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function KeysModal({
  product,
  onClose,
  notify,
}: {
  product: AdminProduct
  onClose: () => void
  notify: (message: string, type?: 'ok' | 'err') => void
}) {
  const [keys, setKeys] = useState('')
  const [stats, setStats] = useState<{ available: number; used: number } | null>(null)
  const [busy, setBusy] = useState(false)

  const loadStats = () => {
    api.admin
      .keyStats(product.id)
      .then(setStats)
      .catch((err: Error) => notify(err.message, 'err'))
  }

  useEffect(loadStats, [product.id])

  const add = async () => {
    if (!keys.trim()) return
    setBusy(true)
    try {
      const res = await api.admin.addKeys(product.id, keys)
      notify(`${res.added} delivery keys added.`)
      setKeys('')
      loadStats()
    } catch (err) {
      notify((err as Error).message, 'err')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={`Delivery stock · ${product.name}`} onClose={onClose}>
      <p className="small mb-2">
        Keys or links are handed out automatically, one per quantity, when a paid order is verified. They are never
        shown to anyone without the order link or the matching email.
      </p>
      <div className="row mb-2">
        <span className="status-pill status-pill--delivered">{stats?.available ?? 0} available</span>
        <span className="status-pill">{stats?.used ?? 0} used</span>
      </div>
      <div className="field">
        <label htmlFor="keys-input">Add keys (one per line)</label>
        <textarea
          id="keys-input"
          className="textarea"
          placeholder={'https://discord.gift/xxxx\nhttps://discord.gift/yyyy'}
          value={keys}
          onChange={(e) => setKeys(e.target.value)}
        />
      </div>
      <div className="row mt-2" style={{ justifyContent: 'flex-end' }}>
        <button className="btn btn--outline btn--sm" onClick={onClose}>
          Close
        </button>
        <button className="btn btn--accent btn--sm" onClick={add} disabled={busy || !keys.trim()}>
          {busy ? 'Adding…' : 'Add keys'}
        </button>
      </div>
    </Modal>
  )
}

function CouponModal({
  coupon,
  onClose,
  onSaved,
  notify,
}: {
  coupon: AdminCoupon | null
  onClose: () => void
  onSaved: () => void
  notify: (message: string, type?: 'ok' | 'err') => void
}) {
  const [form, setForm] = useState({
    code: coupon?.code ?? '',
    kind: coupon?.kind ?? 'percent',
    value: coupon?.value ?? 10,
    minSubtotal: coupon?.min_subtotal ?? 0,
    maxUses: coupon?.max_uses ?? 0,
    active: coupon?.active ?? true,
    expiresAt: coupon?.expires_at ? coupon.expires_at.slice(0, 10) : '',
  })
  const [busy, setBusy] = useState(false)

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((current) => ({ ...current, [key]: value }))

  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    try {
      const payload = {
        code: form.code,
        kind: form.kind,
        value: Number(form.value),
        minSubtotal: Number(form.minSubtotal),
        maxUses: Number(form.maxUses),
        active: form.active,
        expiresAt: form.expiresAt ? new Date(`${form.expiresAt}T23:59:59.000Z`).toISOString() : null,
      }
      if (coupon) await api.admin.updateCoupon(coupon.id, payload)
      else await api.admin.createCoupon(payload)
      notify(coupon ? 'Coupon updated.' : 'Coupon created.')
      onSaved()
    } catch (err) {
      notify((err as Error).message, 'err')
      setBusy(false)
    }
  }

  return (
    <Modal title={coupon ? 'Edit coupon' : 'New coupon'} onClose={onClose}>
      <form onSubmit={save} className="stack stack-1">
        <div className="modal__grid">
          <div className="field">
            <label htmlFor="c-code">Code</label>
            <input
              id="c-code"
              className="input mono"
              value={form.code}
              onChange={(e) => update('code', e.target.value.toUpperCase())}
              placeholder="BLACKHOLE10"
              required
            />
          </div>
          <div className="field">
            <label htmlFor="c-kind">Type</label>
            <select
              id="c-kind"
              className="select"
              value={form.kind}
              onChange={(e) => update('kind', e.target.value as 'percent' | 'fixed')}
            >
              <option value="percent">Percent off</option>
              <option value="fixed">Fixed BDT off</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="c-value">{form.kind === 'percent' ? 'Percent off' : 'BDT off'}</label>
            <input
              id="c-value"
              className="input"
              type="number"
              min={1}
              max={form.kind === 'percent' ? 100 : undefined}
              value={form.value}
              onChange={(e) => update('value', Number(e.target.value))}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="c-min">Minimum subtotal (BDT)</label>
            <input
              id="c-min"
              className="input"
              type="number"
              min={0}
              value={form.minSubtotal}
              onChange={(e) => update('minSubtotal', Number(e.target.value))}
            />
          </div>
          <div className="field">
            <label htmlFor="c-max">Usage limit (0 = unlimited)</label>
            <input
              id="c-max"
              className="input"
              type="number"
              min={0}
              value={form.maxUses}
              onChange={(e) => update('maxUses', Number(e.target.value))}
            />
          </div>
          <div className="field">
            <label htmlFor="c-expires">Expires on (optional)</label>
            <input
              id="c-expires"
              className="input"
              type="date"
              value={form.expiresAt}
              onChange={(e) => update('expiresAt', e.target.value)}
            />
          </div>
          <div className="field span-2">
            <label className="row" style={{ gap: '0.5rem', textTransform: 'none', letterSpacing: 0 }}>
              <input type="checkbox" checked={form.active} onChange={(e) => update('active', e.target.checked)} />
              <span style={{ fontSize: '0.8rem', opacity: 1 }}>Active — customers can use this code</span>
            </label>
          </div>
        </div>

        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn--outline btn--sm" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn--accent btn--sm" disabled={busy}>
            {busy ? 'Saving…' : coupon ? 'Save changes' : 'Create coupon'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function CategoryModal({
  category,
  onClose,
  onSaved,
  notify,
}: {
  category: AdminCategory | null
  onClose: () => void
  onSaved: () => void
  notify: (message: string, type?: 'ok' | 'err') => void
}) {
  const [form, setForm] = useState({
    name: category?.name ?? '',
    slug: category?.slug ?? '',
    label: category?.label ?? '',
    image: category?.image ?? '',
    sortOrder: category?.sort_order ?? 0,
    active: category?.active ?? true,
  })
  const [busy, setBusy] = useState(false)

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((current) => ({ ...current, [key]: value }))

  const slugChanged = (next: string) => {
    update('slug', next.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/^-+|-+$/g, '').slice(0, 50))
  }

  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    try {
      const payload: import('../lib/api').AdminCategoryForm = {
        name: form.name,
        slug: form.slug || form.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 50),
        label: form.label || form.name,
        image: form.image,
        sortOrder: Number(form.sortOrder),
        active: form.active,
      }
      if (category) await api.admin.updateCategory(category.id, payload)
      else await api.admin.createCategory(payload)
      notify(category ? 'Category updated.' : 'Category created.')
      onSaved()
    } catch (err) {
      notify((err as Error).message, 'err')
      setBusy(false)
    }
  }

  return (
    <Modal title={category ? 'Edit category' : 'New category'} onClose={onClose}>
      <form onSubmit={save} className="stack stack-1">
        <div className="modal__grid">
          <div className="field">
            <label htmlFor="cat-name">Name</label>
            <input
              id="cat-name"
              className="input"
              value={form.name}
              onChange={(e) => {
                update('name', e.target.value)
                if (!form.slug) slugChanged(e.target.value)
              }}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="cat-slug">Slug (the shop URL and product category)</label>
            <input
              id="cat-slug"
              className="input mono"
              value={form.slug}
              onChange={(e) => slugChanged(e.target.value)}
              placeholder="accounts, capes, discord"
              required
            />
            <p className="form-hint">
              Products use a category slug in the database. Changing this will reassign every product currently in
              this category.
            </p>
          </div>
          <div className="field span-2">
            <label htmlFor="cat-label">Storefront label</label>
            <input
              id="cat-label"
              className="input"
              value={form.label}
              onChange={(e) => update('label', e.target.value)}
              placeholder="Minecraft Accounts"
            />
            <p className="form-hint">
              What the category reads as on the storefront. Leave blank and it inherits the name.
            </p>
          </div>
          <div className="field span-2">
            <label htmlFor="cat-image">Category image (optional)</label>
            <input
              id="cat-image"
              className="input"
              value={form.image}
              onChange={(e) => update('image', e.target.value)}
              placeholder="/images/capes.svg"
            />
            <p className="form-hint">
              A URL or an uploaded path. Used by the storefront when a category has one.
            </p>
          </div>
          <div className="field">
            <label htmlFor="cat-sort">Sort order</label>
            <input
              id="cat-sort"
              className="input"
              type="number"
              value={form.sortOrder}
              onChange={(e) => update('sortOrder', Number(e.target.value))}
            />
          </div>
          <div className="field" style={{ justifyContent: 'flex-end' }}>
            <label className="row" style={{ gap: '0.5rem', textTransform: 'none', letterSpacing: 0 }}>
              <input type="checkbox" checked={form.active} onChange={(e) => update('active', e.target.checked)} />
              <span style={{ fontSize: '0.8rem', opacity: 1 }}>Live in the store</span>
            </label>
          </div>
        </div>

        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn--outline btn--sm" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn--accent btn--sm" disabled={busy}>
            {busy ? 'Saving…' : category ? 'Save changes' : 'Create category'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function OrderModal({
  order,
  onClose,
  onChanged,
  notify,
}: {
  order: Order
  onClose: () => void
  onChanged: () => void
  notify: (message: string, type?: 'ok' | 'err') => void
}) {
  const [status, setStatus] = useState(order.status)
  const [busy, setBusy] = useState(false)
  const [txid, setTxid] = useState('')
  const [verifying, setVerifying] = useState(false)
  const [markingPaid, setMarkingPaid] = useState(false)

  const saveStatus = async () => {
    setBusy(true)
    try {
      await api.admin.updateOrder(order.orderNumber, { status })
      notify('Order status updated.')
      onChanged()
    } catch (err) {
      notify((err as Error).message, 'err')
    } finally {
      setBusy(false)
    }
  }

  const refund = async () => {
    if (!window.confirm('Mark this order refunded and return stock to inventory?')) return
    setBusy(true)
    try {
      await api.admin.refund(order.orderNumber)
      notify('Refund recorded and stock restored.')
      onChanged()
    } catch (err) {
      notify((err as Error).message, 'err')
    } finally {
      setBusy(false)
    }
  }

  const verifyCrypto = async () => {
    setVerifying(true)
    try {
      await api.admin.verifyCrypto(order.orderNumber, txid.trim())
      notify('Litecoin transaction verified and the order released.')
      onChanged()
    } catch (err) {
      notify((err as Error).message, 'err')
    } finally {
      setVerifying(false)
    }
  }

  const markPaid = async () => {
    if (
      !window.confirm(
        'Mark this order paid and release delivery? Only do this after you have checked the bKash statement or Litecoin wallet yourself.',
      )
    ) {
      return
    }
    setMarkingPaid(true)
    try {
      await api.admin.markPaid(order.orderNumber, order.paymentRef ?? undefined)
      notify('Order marked paid and delivery released.')
      onChanged()
    } catch (err) {
      notify((err as Error).message, 'err')
    } finally {
      setMarkingPaid(false)
    }
  }

  return (
    <Modal title={`Order ${order.orderNumber}`} onClose={onClose}>
      <div className="row mb-2" style={{ gap: '0.6rem' }}>
        <StatusPill status={order.status} />
        <StatusPill status={order.paymentStatus} />
        <span className="mono" style={{ fontSize: '0.55rem', opacity: 0.55 }}>
          {paymentMethodLabel(order.paymentGateway)}
        </span>
      </div>

      <div className="meta-list mb-2">
        <div>
          <span>Customer</span>
          <b>{order.customerName}</b>
        </div>
        <div>
          <span>Email</span>
          <b>{order.customerEmail}</b>
        </div>
        <div>
          <span>Placed</span>
          <b>{formatDate(order.createdAt, true)}</b>
        </div>
        <div>
          <span>Total</span>
          <b>{money(order.total)}</b>
        </div>
        {order.paymentRef && (
          <div>
            <span>Payment ref</span>
            <b className="mono" style={{ fontSize: '0.66rem' }}>
              {order.paymentRef}
            </b>
          </div>
        )}
      </div>

      <div className="panel panel--flush" style={{ background: 'var(--cream)' }}>
        {order.items.map((item) => (
          <div key={item.id} className="row between" style={{ padding: '0.7rem 1rem', borderBottom: '1px solid var(--line)' }}>
            <div>
              <b style={{ fontSize: '0.8rem', fontWeight: 500 }}>{item.name}</b>
              <div className="mono" style={{ fontSize: '0.5rem', opacity: 0.5 }}>
                Qty {item.qty}
              </div>
              {item.deliveredItem && (
                <div className="mono" style={{ fontSize: '0.55rem', opacity: 0.6, marginTop: 4, maxWidth: '40ch', wordBreak: 'break-all' }}>
                  {item.deliveredItem.slice(0, 120)}
                </div>
              )}
            </div>
            <span className="mono" style={{ fontSize: '0.7rem' }}>
              {money(item.lineTotal)}
            </span>
          </div>
        ))}
      </div>

      {order.paymentStatus !== 'paid' && (
        <div className="panel" style={{ marginTop: '0.8rem' }}>
          <div className="panel__head">
            <h2 style={{ fontSize: '1rem' }}>Manual payment</h2>
            <span>
              {order.paymentGateway === 'litecoin'
                ? 'Litecoin'
                : order.paymentGateway === 'bkash'
                  ? 'bKash Send Money'
                  : 'Manual'}
            </span>
          </div>
          <p className="small" style={{ marginBottom: '0.6rem' }}>
            {order.paymentRef ? (
              <>
                Submitted reference: <b className="mono">{order.paymentRef}</b>. Match it against your bKash
                statement or Litecoin wallet before releasing.
              </>
            ) : (
              'The buyer has not submitted a transaction ID yet. Check your statement or wallet before releasing.'
            )}
          </p>
          <button className="mini-btn" onClick={markPaid} disabled={markingPaid}>
            {markingPaid ? 'Releasing…' : 'Mark paid & deliver'}
          </button>
        </div>
      )}

      {order.litecoin && order.paymentStatus !== 'paid' && (
        <div className="panel" style={{ marginTop: '0.8rem' }}>
          <div className="panel__head">
            <h2 style={{ fontSize: '1rem' }}>Check txid on-chain (optional)</h2>
            <span>{order.litecoin.amount} LTC</span>
          </div>
          <p className="mono" style={{ fontSize: '0.58rem', wordBreak: 'break-all', opacity: 0.7 }}>
            {order.litecoin.address}
          </p>
          <div className="row mt-1">
            <input
              className="input mono"
              placeholder="Transaction ID (txid)"
              value={txid}
              onChange={(e) => setTxid(e.target.value.trim())}
              style={{ flex: 1, minWidth: '13rem', fontSize: '0.7rem' }}
            />
            <button
              className="mini-btn"
              onClick={verifyCrypto}
              disabled={verifying || txid.trim().length < 10}
            >
              {verifying ? 'Checking…' : 'Verify txid'}
            </button>
          </div>
        </div>
      )}

      <div className="row mt-2" style={{ alignItems: 'flex-end' }}>
        <div className="field" style={{ flex: 1 }}>
          <label htmlFor="order-status">Fulfilment status</label>
          <select id="order-status" className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
            {['pending_payment', 'processing', 'delivered', 'cancelled', 'refunded'].map((value) => (
              <option key={value} value={value}>
                {statusLabel(value)}
              </option>
            ))}
          </select>
        </div>
        <button className="btn btn--accent btn--sm" onClick={saveStatus} disabled={busy}>
          Update
        </button>
      </div>

      <div className="row mt-2 between">
        <span className="mono" style={{ fontSize: '0.5rem', opacity: 0.5 }}>
          Only mark paid after checking the transfer yourself.
        </span>
        <button
          className="mini-btn mini-btn--danger"
          onClick={refund}
          disabled={busy || order.paymentStatus !== 'paid'}
        >
          Refund order
        </button>
      </div>
    </Modal>
  )
}

function InventoryTab({ notify }: { notify: (message: string, type?: 'ok' | 'err') => void }) {
  const [data, setData] = useState<AdminInventory | null>(null)
  const [loading, setLoading] = useState(true)
  const [managing, setManaging] = useState<{ id: string; name: string } | null>(null)

  const load = () => {
    setLoading(true)
    api.admin
      .inventory()
      .then(setData)
      .catch((err: Error) => notify(err.message, 'err'))
      .finally(() => setLoading(false))
  }

  useEffect(load, [])

  return (
    <section className="stack stack-1">
      <div className="stat-grid">
        <div className="panel stat">
          <small>Products</small>
          <b>{data?.summary.products ?? '—'}</b>
        </div>
        <div className="panel stat">
          <small>Available stock</small>
          <b>{data?.summary.available ?? '—'}</b>
        </div>
        <div className="panel stat">
          <small>Sold items</small>
          <b>{data?.summary.sold ?? '—'}</b>
        </div>
        <div className="panel stat">
          <small>Low stock</small>
          <b>{data?.summary.lowStock ?? '—'}</b>
        </div>
        <div className="panel stat">
          <small>Out of stock</small>
          <b>{data?.summary.outOfStock ?? '—'}</b>
        </div>
      </div>

      <div className="admin-toolbar">
        <h2 style={{ margin: 0, fontSize: '1.2rem' }}>Stock by product</h2>
        <button className="icon-btn" onClick={load} aria-label="Refresh inventory" disabled={loading}>
          <Refresh />
        </button>
      </div>

      <div className="panel panel--flush table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Product</th>
              <th>Available</th>
              <th>Sold</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {(data?.products ?? []).map((product) => (
              <tr key={product.id}>
                <td>
                  <div className="cell-title">
                    <span>
                      <b>{product.name}</b>
                      <small>{product.category}</small>
                    </span>
                  </div>
                </td>
                <td>
                  <b>{product.available}</b>
                  <small style={{ display: 'block', opacity: 0.55 }}>{product.stock} listed</small>
                </td>
                <td>{product.sold}</td>
                <td>
                  {product.outOfStock ? (
                    <span className="status-pill status-pill--cancelled">Out of stock</span>
                  ) : product.low ? (
                    <span className="status-pill status-pill--pending_payment">Low stock</span>
                  ) : (
                    <span className="status-pill status-pill--paid">In stock</span>
                  )}
                </td>
                <td>
                  <button
                    className="mini-btn"
                    onClick={() => setManaging({ id: product.id, name: product.name })}
                  >
                    Manage stock
                  </button>
                </td>
              </tr>
            ))}
            {!data?.products.length && (
              <tr>
                <td colSpan={5} style={{ textAlign: 'center', opacity: 0.6 }}>
                  {loading ? 'Loading inventory…' : 'No products yet.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="panel">
        <div className="panel__head">
          <h2>Recent stock activity</h2>
          <span>Newest first</span>
        </div>
        {data?.recent.length ? (
          <div className="stack stack-1">
            {data.recent.map((row) => (
              <div key={row.item_id} className="row between small" style={{ gap: '1rem' }}>
                <span>
                  <b>{row.product_name}</b>{' '}
                  {row.used ? (
                    <span className="mono" style={{ opacity: 0.6 }}>
                      sold · {row.order_number ?? '—'}
                    </span>
                  ) : (
                    <span className="mono" style={{ opacity: 0.6 }}>added</span>
                  )}
                </span>
                <span className="mono" style={{ opacity: 0.55 }}>
                  {new Date(row.used_at ?? row.created_at).toLocaleString('en-GB')}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="small">No stock activity yet. Add stock items from a product below.</p>
        )}
      </div>

      {managing && (
        <StockModal
          product={managing}
          onClose={() => setManaging(null)}
          notify={notify}
          onChanged={load}
        />
      )}
    </section>
  )
}

function StockModal({
  product,
  onClose,
  notify,
  onChanged,
}: {
  product: { id: string; name: string }
  onClose: () => void
  notify: (message: string, type?: 'ok' | 'err') => void
  onChanged: () => void
}) {
  const [items, setItems] = useState<AdminStockItem[]>([])
  const [available, setAvailable] = useState(0)
  const [sold, setSold] = useState(0)
  const [busy, setBusy] = useState(false)
  const [adding, setAdding] = useState('')
  const [quantity, setQuantity] = useState<number | ''>('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editValue, setEditValue] = useState('')

  const load = () => {
    api.admin
      .stock(product.id)
      .then((res) => {
        setItems(res.items)
        setAvailable(res.available)
        setSold(res.sold)
      })
      .catch((err: Error) => notify(err.message, 'err'))
  }

  useEffect(load, [product.id])

  const refresh = () => {
    load()
    onChanged()
  }

  const add = async () => {
    const qty = typeof quantity === 'number' ? quantity : 0
    if (!adding.trim() && qty <= 0) {
      notify('Paste at least one stock item, or choose a quantity.', 'err')
      return
    }
    setBusy(true)
    try {
      const res = await api.admin.addStock(product.id, {
        items: adding,
        quantity: qty,
      })
      notify(`${res.added} stock item${res.added === 1 ? '' : 's'} added.`)
      setAdding('')
      setQuantity('')
      refresh()
    } catch (err) {
      notify((err as Error).message, 'err')
    } finally {
      setBusy(false)
    }
  }

  const saveEdit = async (itemId: string) => {
    if (!editValue.trim()) return
    setBusy(true)
    try {
      await api.admin.updateStockItem(itemId, editValue)
      notify('Stock item updated.')
      setEditingId(null)
      refresh()
    } catch (err) {
      notify((err as Error).message, 'err')
    } finally {
      setBusy(false)
    }
  }

  const remove = async (itemId: string) => {
    if (!window.confirm('Remove this stock item? This cannot be undone.')) return
    setBusy(true)
    try {
      await api.admin.deleteStockItem(itemId)
      notify('Stock item removed.')
      refresh()
    } catch (err) {
      notify((err as Error).message, 'err')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={`Inventory · ${product.name}`} onClose={onClose}>
      <div className="row mb-2">
        <span className="status-pill status-pill--delivered">{available} available</span>
        <span className="status-pill">{sold} sold</span>
      </div>

      <div className="field">
        <label htmlFor="stock-items">Add stock items (one unique delivery per line)</label>
        <textarea
          id="stock-items"
          className="textarea"
          placeholder={'user@example.com:password\nhttps://discord.gift/xxxx\nOR paste one code per line'}
          value={adding}
          onChange={(e) => setAdding(e.target.value)}
        />
        <p className="form-hint">
          Each line becomes one item and is handed to exactly one buyer after a verified payment.
        </p>
      </div>

      <div className="field">
        <label>Quick add quantity</label>
        <div className="qty-row">
          {[1, 2, 5, 10].map((value) => (
            <button
              key={value}
              type="button"
              className="mini-btn"
              onClick={() => setQuantity((current) => (current === value ? '' : value))}
              style={quantity === value ? { borderColor: 'var(--orange)', color: 'var(--orange)' } : undefined}
            >
              +{value}
            </button>
          ))}
          <input
            className="input"
            type="number"
            min={1}
            max={500}
            placeholder="Custom"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value === '' ? '' : Number(e.target.value))}
            style={{ width: 110 }}
          />
        </div>
        <p className="form-hint">
          Quantity only adds placeholder items when no details are pasted. Edit each one with its real details.
        </p>
      </div>

      <div className="row mb-2" style={{ justifyContent: 'flex-end' }}>
        <button className="btn btn--accent btn--sm" onClick={add} disabled={busy}>
          {busy ? 'Adding…' : 'Add stock'}
        </button>
      </div>

      <div className="stack stack-1" style={{ maxHeight: '40vh', overflowY: 'auto' }}>
        {items.map((item) => (
          <div key={item.id} className="inv-item">
            <span className={`status-pill ${item.used ? 'status-pill--cancelled' : 'status-pill--paid'}`}>
              {item.used ? 'Sold' : 'Available'}
            </span>
            <div className="inv-item__body">
              {editingId === item.id ? (
                <textarea
                  className="textarea"
                  style={{ minHeight: 70 }}
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                />
              ) : (
                <>
                  <code>{item.secret}</code>
                  {item.used && (
                    <small style={{ display: 'block', opacity: 0.6 }}>
                      {item.order_number ?? 'order'} · {item.customer_email ?? 'customer'}
                    </small>
                  )}
                </>
              )}
            </div>
            {!item.used && (
              <div className="row" style={{ gap: '0.3rem' }}>
                {editingId === item.id ? (
                  <>
                    <button className="mini-btn" onClick={() => void saveEdit(item.id)} disabled={busy}>
                      Save
                    </button>
                    <button className="mini-btn" onClick={() => setEditingId(null)}>
                      Cancel
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      className="mini-btn"
                      onClick={() => {
                        setEditingId(item.id)
                        setEditValue(item.secret)
                      }}
                    >
                      Edit
                    </button>
                    <button className="mini-btn mini-btn--danger" onClick={() => void remove(item.id)} disabled={busy}>
                      Remove
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        ))}
        {!items.length && <p className="small">No stock items yet for this product.</p>}
      </div>

      <div className="row mt-2" style={{ justifyContent: 'flex-end' }}>
        <button className="btn btn--outline btn--sm" onClick={onClose}>
          Close
        </button>
      </div>
    </Modal>
  )
}
