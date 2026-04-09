import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useTenant } from '../context/TenantContext'

const statusLabel: Record<string, string> = {
  pendente: 'Pendente',
  confirmado_preparo: 'Pedido confirmado — em preparo',
  na_rua: 'Pedido na rua!',
}

export function OrderLookup() {
  const { establishment } = useTenant()
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(false)
  const [orderNumber, setOrderNumber] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function search(e: React.FormEvent) {
    if (!establishment) {
      setError('Abra primeiro uma loja valida para buscar pedido.')
      return
    }
    e.preventDefault()
    const num = q.trim()
    if (!num) return
    setLoading(true)
    setError(null)
    setOrderNumber(null)
    setStatus(null)
    const { data, error: err } = await supabase
      .from('orders')
      .select('order_number, status')
      .eq('establishment_id', establishment.id)
      .eq('order_number', num)
      .maybeSingle()
    setLoading(false)
    if (err) {
      setError(err.message)
      return
    }
    const row = data
    if (!row) {
      setError('Pedido não encontrado.')
      return
    }
    setOrderNumber(row.order_number as string)
    setStatus(row.status as string)
  }

  return (
    <div className="page narrow">
      <h1>Buscar pedido</h1>
      <p className="muted">
        Digite o número do pedido que você recebeu ao finalizar.
      </p>
      <form className="lookup-form" onSubmit={search}>
        <input
          type="text"
          className="input"
          placeholder="Ex: ABC123"
          value={q}
          onChange={(e) => setQ(e.target.value.toUpperCase())}
          autoComplete="off"
        />
        <button type="submit" className="btn primary" disabled={loading}>
          {loading ? 'Buscando…' : 'Buscar'}
        </button>
      </form>
      {error ? <p className="error-msg">{error}</p> : null}
      {orderNumber && status ? (
        <div className="lookup-result card">
          <p className="muted small">Número do pedido</p>
          <p className="lookup-number">{orderNumber}</p>
          <p className="muted small">Status</p>
          <p className="lookup-status">{statusLabel[status] ?? status}</p>
        </div>
      ) : null}
    </div>
  )
}
