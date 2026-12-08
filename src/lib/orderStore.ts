const PREFIX = 'bh_order_'

export function saveOrderToken(orderNumber: string, token: string) {
  try {
    sessionStorage.setItem(PREFIX + orderNumber, token)
    sessionStorage.setItem('bh_last_order', orderNumber)
  } catch {
    /* ignore */
  }
}

export function getOrderToken(orderNumber: string): string | null {
  try {
    return sessionStorage.getItem(PREFIX + orderNumber)
  } catch {
    return null
  }
}

export function lastOrderNumber(): string | null {
  try {
    return sessionStorage.getItem('bh_last_order')
  } catch {
    return null
  }
}
