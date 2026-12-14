export interface Product {
  id: string
  slug: string
  name: string
  category: 'accounts' | 'capes' | 'discord'
  price: number
  usdt: { rate: number; amount: number } | null
  description: string
  features: string[]
  image: string
  stock: number
  available: boolean
  featured: boolean
  delivery: 'instant' | 'manual' | 'key'
  deliveryNote: string
}

export interface OrderItem {
  id: string
  name: string
  category: string
  unitPrice: number
  qty: number
  lineTotal: number
  image: string | null
  deliveryNote: string | null
  deliveredItem: string | null
}

export interface Order {
  orderNumber: string
  customerName: string
  customerEmail: string
  subtotal: number
  discount: number
  couponCode: string | null
  total: number
  currency: string
  status: string
  paymentStatus: string
  paymentGateway: string | null
  paymentMethod: string | null
  paymentRef: string | null
  paymentInvoiceId: string | null
  litecoin: LitecoinQuote | null
  paidAt: string | null
  createdAt: string
  updatedAt: string
  items: OrderItem[]
}

export interface SiteConfig {
  brand: {
    name: string
    tagline: string
    discord: string
    proof: string
    supportEmail: string
  }
  payments: {
    sslcommerz: boolean
    aamarpay: boolean
    litecoin: boolean
    manual: boolean
    bkashAuto: boolean
    configured: boolean
    bkashNumber: string | null
    ltcAddress: string | null
  }
}

export interface LitecoinQuote {
  address: string
  amount: string
  rate: number
  expiresAt: string
  usdt?: number
  usdtRate?: number
}

export class ApiError extends Error {
  status: number
  code?: string
  data: Record<string, unknown>

  constructor(message: string, status: number, data: Record<string, unknown> = {}) {
    super(message)
    this.status = status
    this.code = typeof data.code === 'string' ? data.code : undefined
    this.data = data
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: 'same-origin',
    cache: 'no-store',
    headers: init?.body && !(init.body instanceof FormData) ? { 'content-type': 'application/json' } : undefined,
    ...init,
  })
  let data: Record<string, unknown> = {}
  try {
    data = (await res.json()) as Record<string, unknown>
  } catch {
    data = {}
  }
  if (!res.ok) throw new ApiError(String(data.error ?? 'Something went wrong.'), res.status, data)
  return data as T
}

export const api = {
  config: () => request<SiteConfig>('/api/config'),

  products: (params: { category?: string; q?: string; sort?: string } = {}) => {
    const search = new URLSearchParams()
    if (params.category) search.set('category', params.category)
    if (params.q) search.set('q', params.q)
    if (params.sort) search.set('sort', params.sort)
    const qs = search.toString()
    return request<{ products: Product[]; count: number }>(`/api/products${qs ? `?${qs}` : ''}`)
  },

  product: (slug: string) =>
    request<{ product: Product; related: Product[] }>(`/api/products/${encodeURIComponent(slug)}`),

  createOrder: (payload: {
    items: { id: string; qty: number }[]
    name: string
    email: string
    discord?: string
    gateway?: string
    couponCode?: string
  }) =>
    request<{
      orderNumber: string
      token: string
      subtotal: number
      discount: number
      couponCode: string | null
      total: number
      currency: string
      redirectUrl?: string
    }>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  validateCoupon: (code: string, subtotal: number) =>
    request<{ ok: boolean; code: string; kind: string; value: number; discount: number; subtotal: number; total: number }>(
      '/api/coupons/validate',
      { method: 'POST', body: JSON.stringify({ code, subtotal }) },
    ),

  pay: (orderNumber: string, token: string, gateway: string) =>
    request<{ redirectUrl?: string; litecoin?: LitecoinQuote }>(`/api/orders/${encodeURIComponent(orderNumber)}/pay`, {
      method: 'POST',
      body: JSON.stringify({ token, gateway }),
    }),

  submitManual: (orderNumber: string, token: string, reference: string) =>
    request<{ ok: boolean; reference: string; awaitingVerification: boolean }>(
      `/api/orders/${encodeURIComponent(orderNumber)}/manual`,
      { method: 'POST', body: JSON.stringify({ token, reference }) },
    ),

  checkBkash: (orderNumber: string, token: string, invoiceId: string) =>
    request<{ order?: Order; verified?: boolean; paid?: boolean }>(
      `/api/orders/${encodeURIComponent(orderNumber)}/bkash-check`,
      { method: 'POST', body: JSON.stringify({ token, invoice_id: invoiceId }) },
    ),

  startBkash: (orderNumber: string, token: string) =>
    request<{ redirectUrl: string }>(`/api/orders/${encodeURIComponent(orderNumber)}/bkash-start`, {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),

  checkLitecoin: (orderNumber: string, token: string, txid: string) =>
    request<{ order?: Order; verified?: boolean }>(`/api/orders/${encodeURIComponent(orderNumber)}/crypto-check`, {
      method: 'POST',
      body: JSON.stringify({ token, txid }),
    }),

  watchLitecoin: (orderNumber: string, token: string) =>
    request<{ order?: Order; verified?: boolean; paid?: boolean }>(
      `/api/orders/${encodeURIComponent(orderNumber)}/crypto-watch`,
      { method: 'POST', body: JSON.stringify({ token }) },
    ),

  order: (orderNumber: string, token: string) =>
    request<{ order: Order; timeline: TimelineStep[] }>(
      `/api/orders/${encodeURIComponent(orderNumber)}?token=${encodeURIComponent(token)}`,
    ),

  track: (order: string, email: string) =>
    request<{ order: Order; timeline: TimelineStep[] }>(
      `/api/orders/track?order=${encodeURIComponent(order)}&email=${encodeURIComponent(email)}`,
    ),

  support: (payload: { name: string; email: string; subject: string; message: string; orderNumber?: string }) =>
    request<{ ticketNumber: string; message: string }>('/api/support', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  account: {
    me: () => request<{ user: AccountUser | null; paidOrders?: number }>('/api/account/me'),
    register: (payload: { name: string; email: string; password: string }) =>
      request<{ ok: boolean; user: AccountUser }>('/api/account/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    login: (email: string, password: string) =>
      request<{ ok: boolean; user: AccountUser }>('/api/account/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }),
    logout: () => request<{ ok: boolean }>('/api/account/logout', { method: 'POST' }),
    dashboard: () => request<AccountDashboard>('/api/account/dashboard'),
    orders: () => request<{ user: AccountUser; orders: AccountOrder[] }>('/api/account/orders'),
    order: (orderNumber: string) =>
      request<{ order: Order; timeline: TimelineStep[] }>(
        `/api/account/orders/${encodeURIComponent(orderNumber)}`,
      ),
    updateProfile: (name: string) =>
      request<{ ok: boolean; user: AccountUser }>('/api/account/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name }),
      }),
  },

  admin: {
    setupStatus: () => request<{ needsSetup: boolean; requiresToken: boolean }>('/api/admin/setup-status'),
    setup: (email: string, password: string, token?: string) =>
      request<{ ok: boolean }>('/api/admin/setup', {
        method: 'POST',
        body: JSON.stringify({ email, password, token }),
      }),
    login: (email: string, password: string) =>
      request<{ ok: boolean }>('/api/admin/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
    logout: () => request<{ ok: boolean }>('/api/admin/logout', { method: 'POST' }),
    me: () => request<{ admin: { id: string; email: string } | null }>('/api/admin/me'),
    overview: () => request<AdminOverview>('/api/admin/overview'),
    products: () => request<{ products: AdminProduct[] }>('/api/admin/products'),
    createProduct: (payload: Partial<AdminProduct>) =>
      request<{ ok: boolean; id: string }>('/api/admin/products', { method: 'POST', body: JSON.stringify(payload) }),
    updateProduct: (id: string, payload: Partial<AdminProduct>) =>
      request<{ ok: boolean }>(`/api/admin/products/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
    deleteProduct: (id: string) =>
      request<{ ok: boolean; mode: string }>(`/api/admin/products/${id}`, { method: 'DELETE' }),
    addKeys: (id: string, keys: string) =>
      request<{ ok: boolean; added: number }>(`/api/admin/products/${id}/keys`, {
        method: 'POST',
        body: JSON.stringify({ keys }),
      }),
    keyStats: (id: string) => request<{ available: number; used: number }>(`/api/admin/products/${id}/keys`),
    inventory: () => request<AdminInventory>('/api/admin/inventory'),
    stock: (id: string) =>
      request<{ product: { id: string; name: string; stock: number }; available: number; sold: number; items: AdminStockItem[] }>(
        `/api/admin/products/${id}/stock`,
      ),
    addStock: (id: string, payload: { items?: string; quantity?: number }) =>
      request<{ ok: boolean; added: number }>(`/api/admin/products/${id}/stock`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    updateStockItem: (itemId: string, secret: string) =>
      request<{ ok: boolean }>(`/api/admin/stock/${itemId}`, {
        method: 'PATCH',
        body: JSON.stringify({ secret }),
      }),
    deleteStockItem: (itemId: string) =>
      request<{ ok: boolean }>(`/api/admin/stock/${itemId}`, { method: 'DELETE' }),
    orders: (params: { q?: string; status?: string } = {}) => {
      const search = new URLSearchParams()
      if (params.q) search.set('q', params.q)
      if (params.status) search.set('status', params.status)
      const qs = search.toString()
      return request<{ orders: AdminOrder[] }>(`/api/admin/orders${qs ? `?${qs}` : ''}`)
    },
    order: (orderNumber: string) =>
      request<{ order: Order; timeline: TimelineStep[] }>(`/api/admin/orders/${encodeURIComponent(orderNumber)}`),
    updateOrder: (orderNumber: string, payload: { status?: string; note?: string }) =>
      request<{ ok: boolean }>(`/api/admin/orders/${encodeURIComponent(orderNumber)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    markPaid: (orderNumber: string, reference?: string) =>
      request<{ ok: boolean }>(`/api/admin/orders/${encodeURIComponent(orderNumber)}/mark-paid`, {
        method: 'POST',
        body: JSON.stringify({ reference }),
      }),
    refund: (orderNumber: string) =>
      request<{ ok: boolean }>(`/api/admin/orders/${encodeURIComponent(orderNumber)}/refund`, { method: 'POST' }),
    verifyCrypto: (orderNumber: string, txid: string) =>
      request<{ ok: boolean }>(`/api/admin/orders/${encodeURIComponent(orderNumber)}/verify-crypto`, {
        method: 'POST',
        body: JSON.stringify({ txid }),
      }),
    tickets: () => request<{ tickets: AdminTicket[] }>('/api/admin/support'),
    emails: () => request<{ emails: AdminEmail[] }>('/api/admin/email-outbox'),
    discordStatus: () =>
      request<{ configured: boolean; via: 'bot' | 'webhook' | null; channelId: boolean }>('/api/admin/discord'),
    testDiscord: () => request<{ ok: boolean; via?: string }>('/api/admin/discord/test', { method: 'POST' }),
    updateTicket: (id: string, payload: { status?: string; reply?: string }) =>
      request<{ ok: boolean }>(`/api/admin/support/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
    coupons: () => request<{ coupons: AdminCoupon[] }>('/api/admin/coupons'),
    createCoupon: (payload: Partial<AdminCoupon>) =>
      request<{ ok: boolean; code: string }>('/api/admin/coupons', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    updateCoupon: (id: string, payload: Partial<AdminCoupon>) =>
      request<{ ok: boolean }>(`/api/admin/coupons/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
    deleteCoupon: (id: string) => request<{ ok: boolean }>(`/api/admin/coupons/${id}`, { method: 'DELETE' }),
    upload: async (file: File) => {
      const form = new FormData()
      form.append('file', file)
      return request<{ ok: boolean; url: string }>('/api/admin/upload', { method: 'POST', body: form })
    },
    categories: () => request<{ categories: AdminCategory[] }>('/api/admin/categories'),
    createCategory: (payload: AdminCategoryForm) =>
      request<{ ok: boolean; id: string; slug: string }>('/api/admin/categories', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    updateCategory: (id: string, payload: AdminCategoryForm) =>
      request<{ ok: boolean }>(`/api/admin/categories/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    deleteCategory: (id: string) => request<{ ok: boolean; mode: string }>(`/api/admin/categories/${id}`, { method: 'DELETE' }),
  },
}

export interface TimelineStep {
  key: string
  label: string
  at: string | null
}

export interface AdminProduct {
  id: string
  slug: string
  name: string
  category: string
  price: number
  description: string
  features: string[]
  image: string
  stock: number
  active: boolean
  featured: boolean
  delivery: string
  delivery_note: string
  sort_order: number
  available_items?: number
  sold_items?: number
}

export interface AdminOrder {
  id: string
  order_number: string
  customer_name: string
  customer_email: string
  total: number
  status: string
  payment_status: string
  payment_gateway: string | null
  created_at: string
  paid_at: string | null
}

export interface AccountUser {
  id: string
  name: string
  email: string
  createdAt: string
}

export interface AccountOrderItem {
  id: string
  name: string
  category: string
  qty: number
  unitPrice: number
  lineTotal: number
  image: string | null
  deliveryNote: string | null
  deliveredItem: string | null
}

export interface AccountOrder {
  orderNumber: string
  total: number
  currency: string
  status: string
  paymentStatus: string
  createdAt: string
  paidAt: string | null
  itemCount: number
  items: AccountOrderItem[]
}

export interface AccountDashboard {
  user: AccountUser
  stats: { orders: number; paidOrders: number; spent: number; items: number }
  orders: AccountOrder[]
}

export interface AdminStockItem {
  id: string
  secret: string
  used: number
  used_at: string | null
  created_at: string
  order_number: string | null
  customer_email: string | null
}

export interface AdminInventoryProduct {
  id: string
  name: string
  slug: string
  category: string
  price: number
  stock: number
  available: number
  sold: number
  active: boolean
  delivery: string
  low: boolean
  outOfStock: boolean
}

export interface AdminInventory {
  summary: { products: number; available: number; sold: number; lowStock: number; outOfStock: number }
  products: AdminInventoryProduct[]
  recent: {
    item_id: string
    secret: string
    used: number
    used_at: string | null
    created_at: string
    product_name: string
    order_number: string | null
    customer_email: string | null
    paid_at: string | null
  }[]
}

export interface AdminCategory {
  id: string
  slug: string
  name: string
  label: string
  image: string
  sort_order: number
  active: boolean
  created_at: string
}

export interface AdminCategoryForm {
  name: string
  slug: string
  label?: string
  image?: string
  sortOrder: number
  active: boolean
}

export interface AdminCoupon {
  id: string
  code: string
  kind: 'percent' | 'fixed'
  value: number
  min_subtotal: number
  max_uses: number
  used_count: number
  active: boolean
  expires_at: string | null
  created_at: string
}

export interface AdminEmail {
  id: string
  order_id: string | null
  recipient: string
  subject: string
  status: string
  error: string | null
  created_at: string
}

export interface AdminTicket {
  id: string
  ticket_number: string
  name: string
  email: string
  subject: string
  message: string
  order_number: string | null
  status: string
  admin_reply: string | null
  created_at: string
}

export interface AdminOverview {
  orders: { total: number; paid: number; pending: number }
  revenue: number
  openTickets: number
  daily: { day: string; orders: number; revenue: number }[]
  topProducts: { name: string; qty: number; revenue: number }[]
  recentOrders: { order_number: string; customer_name: string; total: number; status: string; payment_status: string; created_at: string }[]
  lowStock: { id: string; name: string; stock: number }[]
  gateways: { sslcommerz: boolean; aamarpay: boolean; litecoin: boolean; manual: boolean }
}
