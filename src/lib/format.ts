export function money(value: number): string {
  return `৳${Math.round(value).toLocaleString('en-US')}`
}

export function usdt(value: number): string {
  return `≈ $${value.toFixed(2)}`
}

export function formatDate(value: string | null | undefined, withTime = false): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  })
}

export function statusLabel(status: string): string {
  return status
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

export function paymentMethodLabel(method: string | null): string {
  if (!method) return 'Not started'
  if (method === 'bkash') return 'bKash Send Money'
  if (method === 'litecoin') return 'Litecoin'
  if (method === 'manual') return 'Manual'
  if (method === 'sslcommerz') return 'SSLCommerz'
  if (method === 'aamarpay') return 'aamarPay'
  return statusLabel(method)
}

export const CATEGORY_LABELS: Record<string, string> = {
  accounts: 'Minecraft Account',
  capes: 'Minecraft Cape',
  discord: 'Discord Item',
}

export const CATEGORY_NAMES: Record<string, string> = {
  accounts: 'Minecraft Accounts',
  capes: 'Minecraft Capes',
  discord: 'Discord Items',
}
