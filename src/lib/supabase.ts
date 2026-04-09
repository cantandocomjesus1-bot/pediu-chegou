import { createClient } from '@supabase/supabase-js'
import type { BusinessHours } from './businessHours'

const url = import.meta.env.VITE_SUPABASE_URL
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !anon) {
  console.warn('Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no .env')
}

export const supabase = createClient(url ?? '', anon ?? '')

export type OrderStatus = 'pendente' | 'confirmado_preparo' | 'na_rua'

export type ProductRow = {
  id: string
  establishment_id: string
  name: string
  description: string | null
  price: number
  category: string
  image_url: string | null
  active: boolean
  sort_order: number | null
  created_at: string | null
}

export type StoreSettingsRow = {
  id: number
  establishment_id: string
  store_street: string
  store_number: string
  store_cep: string
  store_neighborhood: string
  store_city: string
  store_state: string
  business_hours: BusinessHours
  store_lat: number
  store_lng: number
  /** Taxa de entrega: R$ por km (distância da rota × este valor) */
  delivery_fee_per_km: number
  /** Colunas antigas — mantidas no banco; o app usa só delivery_fee_per_km */
  frete_valor_base?: number
  frete_km_inclusos?: number
  frete_valor_km_extra?: number
  store_whatsapp: string
  n8n_webhook_url: string | null
  /** URL pública da imagem de topo da home (Storage) */
  home_banner_url?: string | null
  updated_at: string | null
}

export type OrderItem = {
  productId: string
  name: string
  unitPrice: number
  qty: number
  /** URL da foto no cardápio (salva no JSON do pedido) */
  imageUrl?: string | null
}

export type OrderRow = {
  id: string
  establishment_id: string
  order_number: string
  status: OrderStatus
  customer_name: string
  customer_whatsapp: string
  delivery_address: string | null
  delivery_lat: number | null
  delivery_lng: number | null
  fulfillment_mode: 'entrega' | 'retirada'
  payment_method: string
  items: OrderItem[]
  subtotal: number
  delivery_fee: number
  route_distance_km: number | null
  /** Metros (rota OSRM / Haversine), persistido no pedido */
  route_distance_m: number | null
  total: number
  created_at: string | null
}

export type EstablishmentStatus = 'active' | 'inactive'

export type EstablishmentRow = {
  id: string
  name: string
  slug: string
  owner_id: string
  logo_url: string | null
  status: EstablishmentStatus
  created_at: string | null
}
