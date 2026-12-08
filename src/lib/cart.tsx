import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Product } from './api'

export interface CartLine {
  id: string
  slug: string
  name: string
  price: number
  image: string
  category: string
  qty: number
  maxQty: number
}

interface CartValue {
  lines: CartLine[]
  count: number
  subtotal: number
  add: (product: Product, qty?: number) => void
  setQty: (id: string, qty: number) => void
  remove: (id: string) => void
  clear: () => void
  justAdded: string | null
}

const CartContext = createContext<CartValue | null>(null)
const STORAGE_KEY = 'bh_cart_v1'

function read(): CartLine[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (line): line is CartLine =>
        line && typeof line.id === 'string' && typeof line.price === 'number' && typeof line.qty === 'number',
    )
  } catch {
    return []
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(read)
  const [justAdded, setJustAdded] = useState<string | null>(null)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lines))
    } catch {
      /* storage may be unavailable */
    }
  }, [lines])

  useEffect(() => {
    if (!justAdded) return
    const timer = setTimeout(() => setJustAdded(null), 2400)
    return () => clearTimeout(timer)
  }, [justAdded])

  const add = useCallback((product: Product, qty = 1) => {
    setLines((current) => {
      const existing = current.find((line) => line.id === product.id)
      if (existing) {
        return current.map((line) =>
          line.id === product.id
            ? { ...line, qty: Math.min(product.stock || line.maxQty, line.qty + qty) }
            : line,
        )
      }
      return [
        ...current,
        {
          id: product.id,
          slug: product.slug,
          name: product.name,
          price: product.price,
          image: product.image,
          category: product.category,
          qty: Math.min(qty, Math.max(1, product.stock)),
          maxQty: Math.max(1, product.stock),
        },
      ]
    })
    setJustAdded(product.name)
  }, [])

  const setQty = useCallback((id: string, qty: number) => {
    setLines((current) =>
      current.map((line) => (line.id === id ? { ...line, qty: Math.max(1, Math.min(qty, line.maxQty || 10)) } : line)),
    )
  }, [])

  const remove = useCallback((id: string) => {
    setLines((current) => current.filter((line) => line.id !== id))
  }, [])

  const clear = useCallback(() => setLines([]), [])

  const value = useMemo<CartValue>(() => {
    const count = lines.reduce((sum, line) => sum + line.qty, 0)
    const subtotal = lines.reduce((sum, line) => sum + line.price * line.qty, 0)
    return { lines, count, subtotal, add, setQty, remove, clear, justAdded }
  }, [lines, add, setQty, remove, clear, justAdded])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const value = useContext(CartContext)
  if (!value) throw new Error('useCart must be used inside CartProvider')
  return value
}
