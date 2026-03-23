import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { OrderItem, ProductRow } from '../lib/supabase'

type CartLine = OrderItem

type CartContextValue = {
  lines: CartLine[]
  addProduct: (p: ProductRow, qty?: number) => void
  setQty: (productId: string, qty: number) => void
  removeLine: (productId: string) => void
  clear: () => void
  subtotal: number
  itemCount: number
}

const CartContext = createContext<CartContextValue | null>(null)

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([])

  const addProduct = useCallback((p: ProductRow, qty = 1) => {
    setLines((prev) => {
      const i = prev.findIndex((l) => l.productId === p.id)
      if (i === -1) {
        return [
          ...prev,
          {
            productId: p.id,
            name: p.name,
            unitPrice: Number(p.price),
            qty,
            imageUrl: p.image_url ?? null,
          },
        ]
      }
      const next = [...prev]
      next[i] = { ...next[i], qty: next[i].qty + qty }
      return next
    })
  }, [])

  const setQty = useCallback((productId: string, qty: number) => {
    if (qty < 1) {
      setLines((prev) => prev.filter((l) => l.productId !== productId))
      return
    }
    setLines((prev) =>
      prev.map((l) => (l.productId === productId ? { ...l, qty } : l)),
    )
  }, [])

  const removeLine = useCallback((productId: string) => {
    setLines((prev) => prev.filter((l) => l.productId !== productId))
  }, [])

  const clear = useCallback(() => setLines([]), [])

  const subtotal = useMemo(
    () => lines.reduce((s, l) => s + l.unitPrice * l.qty, 0),
    [lines],
  )

  const itemCount = useMemo(
    () => lines.reduce((s, l) => s + l.qty, 0),
    [lines],
  )

  const value = useMemo(
    () => ({
      lines,
      addProduct,
      setQty,
      removeLine,
      clear,
      subtotal,
      itemCount,
    }),
    [lines, addProduct, setQty, removeLine, clear, subtotal, itemCount],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used within CartProvider')
  return ctx
}
