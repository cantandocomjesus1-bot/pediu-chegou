import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { CartProvider } from './context/CartContext'
import { TenantProvider, useTenant } from './context/TenantContext'
import { supabase } from './lib/supabase'
import { Layout } from './components/Layout'
import { Admin } from './pages/Admin'
import { Checkout } from './pages/Checkout'
import { Index } from './pages/Index'
import { OrderLookup } from './pages/OrderLookup'

function AppShell() {
  const [storeWhatsapp, setStoreWhatsapp] = useState('5511999999999')
  const { establishment } = useTenant()

  useEffect(() => {
    if (!establishment) {
      setStoreWhatsapp('5511999999999')
      return
    }
    supabase
      .from('store_settings')
      .select('store_whatsapp')
      .eq('establishment_id', establishment.id)
      .single()
      .then(({ data }) => {
        if (data?.store_whatsapp) setStoreWhatsapp(data.store_whatsapp)
      })
  }, [establishment])

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout storeWhatsapp={storeWhatsapp} />}>
          <Route index element={<Index />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="pedido" element={<OrderLookup />} />
        </Route>
        <Route path="admin" element={<Admin />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default function App() {
  return (
    <CartProvider>
      <TenantProvider>
        <AppShell />
      </TenantProvider>
    </CartProvider>
  )
}
