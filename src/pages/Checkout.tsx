import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { DeliveryMap } from '../components/DeliveryMap'
import { OrderReceipt } from '../components/OrderReceipt'
import {
  canAttemptGeocode,
  formatAddressLine,
  type AddressParts,
} from '../lib/addressBrazil'
import {
  calcularValorFrete,
  freteConfigFromSettings,
} from '../lib/frete'
import { geocodeBrazil, routeDrivingDistanceMeters } from '../lib/geo'
import { randomOrderNumber } from '../lib/orderNumber'
import {
  buildOrderInvoicePlainText,
  buildOrderWhatsAppText,
  onlyDigitsPhone,
  type OrderReceiptPayload,
  waMeUrl,
} from '../lib/whatsapp'
import { sendN8nWebhook } from '../lib/n8nWebhook'
import { supabase, type StoreSettingsRow } from '../lib/supabase'
import { useCart } from '../context/CartContext'
import { useTenant } from '../context/TenantContext'

const PAYMENTS = ['Pix', 'Cartão na entrega', 'Dinheiro']

export function Checkout() {
  const { establishment } = useTenant()
  const { lines, subtotal, setQty, removeLine, clear } = useCart()
  const [settings, setSettings] = useState<StoreSettingsRow | null>(null)

  const [fulfillment, setFulfillment] = useState<'entrega' | 'retirada'>(
    'entrega',
  )
  const [payment, setPayment] = useState(PAYMENTS[0])
  const [deliveryAddr, setDeliveryAddr] = useState<AddressParts>({
    street: '',
    number: '',
    cep: '',
    neighborhood: '',
    city: '',
    state: '',
  })
  const [customerName, setCustomerName] = useState('')
  const [customerWa, setCustomerWa] = useState('')

  /** Distância da rota em metros (OSRM ou Haversine) */
  const [routeDistanceM, setRouteDistanceM] = useState<number | null>(null)
  const [geoStore, setGeoStore] = useState<{ lat: number; lng: number } | null>(
    null,
  )
  const [geoCustomer, setGeoCustomer] = useState<{
    lat: number
    lng: number
  } | null>(null)
  const [feeLoading, setFeeLoading] = useState(false)
  const [feeError, setFeeError] = useState<string | null>(null)

  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState<{
    receipt: OrderReceiptPayload
    storeWhatsapp: string
  } | null>(null)

  useEffect(() => {
    if (!establishment) return
    supabase
      .from('store_settings')
      .select('*')
      .eq('establishment_id', establishment.id)
      .single()
      .then(({ data }) => {
        if (data) setSettings(data as StoreSettingsRow)
      })
  }, [establishment])

  const deliveryFee = useMemo(() => {
    if (fulfillment === 'retirada' || routeDistanceM == null || !settings) return 0
    return calcularValorFrete(
      routeDistanceM,
      freteConfigFromSettings(settings),
    )
  }, [fulfillment, routeDistanceM, settings])

  const total = subtotal + deliveryFee

  const recalcFrete = useCallback(async () => {
    if (!settings || fulfillment !== 'entrega') {
      setRouteDistanceM(null)
      setGeoStore(null)
      setGeoCustomer(null)
      setFeeError(null)
      return
    }

    const storeLat = Number(settings.store_lat)
    const storeLng = Number(settings.store_lng)
    if (!Number.isFinite(storeLat) || !Number.isFinite(storeLng)) {
      setRouteDistanceM(null)
      setGeoStore(null)
      setGeoCustomer(null)
      setFeeError(
        'Cadastre e salve o endereço da loja no Admin para que as coordenadas fiquem gravadas.',
      )
      return
    }
    if (!canAttemptGeocode(deliveryAddr)) {
      setRouteDistanceM(null)
      setGeoStore(null)
      setGeoCustomer(null)
      setFeeError(
        'Informe CEP completo ou cidade + UF (e rua, se possível) para calcular o frete.',
      )
      return
    }

    setFeeLoading(true)
    setFeeError(null)

    const cg = await geocodeBrazil(deliveryAddr)

    if (!cg) {
      setFeeLoading(false)
      setRouteDistanceM(null)
      setGeoStore(null)
      setGeoCustomer(null)
      setFeeError(
        'Não foi possível localizar seu endereço. Confira CEP, número, bairro e cidade.',
      )
      return
    }

    const meters = await routeDrivingDistanceMeters(
      storeLng,
      storeLat,
      cg.lon,
      cg.lat,
    )

    setFeeLoading(false)
    setRouteDistanceM(meters)
    setGeoStore({ lat: storeLat, lng: storeLng })
    setGeoCustomer({ lat: cg.lat, lng: cg.lon })
    setFeeError(null)
  }, [settings, deliveryAddr, fulfillment])

  useEffect(() => {
    if (fulfillment !== 'entrega' || !settings) {
      setRouteDistanceM(null)
      setGeoStore(null)
      setGeoCustomer(null)
      setFeeError(null)
      return
    }
    const slat = Number(settings.store_lat)
    const slng = Number(settings.store_lng)
    if (
      !Number.isFinite(slat) ||
      !Number.isFinite(slng) ||
      !canAttemptGeocode(deliveryAddr)
    ) {
      setRouteDistanceM(null)
      setGeoStore(null)
      setGeoCustomer(null)
      return
    }

    const t = setTimeout(() => {
      void recalcFrete()
    }, 600)
    return () => clearTimeout(t)
  }, [deliveryAddr, fulfillment, settings, recalcFrete])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (lines.length === 0 || !settings || !establishment) return
    const name = customerName.trim()
    const wa = onlyDigitsPhone(customerWa)
    if (!name || wa.length < 10) {
      alert('Informe nome e WhatsApp válido (com DDD).')
      return
    }
    if (fulfillment === 'entrega') {
      const line = formatAddressLine(deliveryAddr).trim()
      if (!line || (!deliveryAddr.city.trim() && !deliveryAddr.street.trim())) {
        alert(
          'Informe o endereço de entrega (rua, número, bairro, cidade — pelo menos rua ou cidade).',
        )
        return
      }
    }
    if (fulfillment === 'entrega' && routeDistanceM == null) {
      alert(
        'Aguarde o cálculo do frete (endereço completo) ou use Calcular frete.',
      )
      return
    }

    setSubmitting(true)
    let orderNumber = ''
    let inserted = false
    for (let attempt = 0; attempt < 12; attempt++) {
      orderNumber = randomOrderNumber()
      const { error } = await supabase.from('orders').insert({
        establishment_id: establishment.id,
        order_number: orderNumber,
        status: 'pendente',
        customer_name: name,
        customer_whatsapp: wa,
        delivery_address:
          fulfillment === 'entrega' ? formatAddressLine(deliveryAddr) : null,
        delivery_lat:
          fulfillment === 'entrega' && geoCustomer ? geoCustomer.lat : null,
        delivery_lng:
          fulfillment === 'entrega' && geoCustomer ? geoCustomer.lng : null,
        fulfillment_mode: fulfillment,
        payment_method: payment,
        items: lines,
        subtotal,
        delivery_fee: deliveryFee,
        route_distance_km:
          fulfillment === 'entrega' && routeDistanceM != null
            ? routeDistanceM / 1000
            : null,
        route_distance_m:
          fulfillment === 'entrega' && routeDistanceM != null
            ? Math.round(routeDistanceM)
            : null,
        total,
      })
      if (!error) {
        inserted = true
        break
      }
      if (error.code !== '23505') {
        alert(error.message)
        setSubmitting(false)
        return
      }
    }

    if (!inserted) {
      alert('Não foi possível registrar o pedido. Tente novamente.')
      setSubmitting(false)
      return
    }

    const payload: OrderReceiptPayload = {
      orderNumber,
      customerName: name,
      customerWhatsapp: wa,
      address:
        fulfillment === 'entrega' ? formatAddressLine(deliveryAddr) : null,
      fulfillmentMode: fulfillment,
      paymentMethod: payment,
      items: lines,
      subtotal,
      deliveryFee,
      total,
      distanceKm:
        fulfillment === 'entrega' && routeDistanceM != null
          ? routeDistanceM / 1000
          : null,
    }
    const text = buildOrderWhatsAppText(payload)
    const invoicePlain = buildOrderInvoicePlainText(payload)

    if (settings.n8n_webhook_url?.trim()) {
      const hook = await sendN8nWebhook(settings.n8n_webhook_url, {
        event: 'order_created',
        establishment_id: establishment.id,
        order_number: orderNumber,
        customer_whatsapp: wa,
        customer_name: name,
        status: 'pendente',
        fulfillment_mode: fulfillment,
        total,
        items: lines,
        message_whatsapp: text,
        invoice_text: invoicePlain,
      })
      if (!hook.ok) {
        console.error('Webhook n8n (novo pedido):', hook.error)
        alert(
          `Pedido registrado, mas o aviso automático (n8n) falhou:\n${hook.error ?? 'erro desconhecido'}\n\nConfira a URL em Admin → Loja, a Edge Function forward-n8n-webhook e o n8n.`,
        )
      }
    }

    setDone({
      receipt: payload,
      storeWhatsapp: settings.store_whatsapp,
    })
    clear()
    setSubmitting(false)
  }

  if (lines.length === 0 && !done) {
    return (
      <div className="page narrow">
        <h1>Carrinho</h1>
        <p className="muted">Seu carrinho está vazio.</p>
        <Link to="/" className="btn primary">
          Voltar ao cardápio
        </Link>
      </div>
    )
  }

  if (!establishment) {
    return (
      <div className="page narrow">
        <h1>Carrinho</h1>
        <p className="muted">
          Selecione uma loja valida para finalizar pedidos.
        </p>
        <Link to="/" className="btn primary">
          Voltar
        </Link>
      </div>
    )
  }

  if (done) {
    const waUrl = waMeUrl(
      done.storeWhatsapp,
      buildOrderWhatsAppText(done.receipt),
    )
    return (
      <div className="page narrow checkout-done">
        <h1 className="center">Pedido registrado</h1>
        <p className="muted center small-gap">
          Confira a nota abaixo. Em seguida envie o resumo para a loja pelo
          WhatsApp.
        </p>

        <OrderReceipt payload={done.receipt} />

        <div className="checkout-done-actions">
          <a
            className="btn primary large"
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Abrir WhatsApp da loja com este pedido
          </a>
          <Link to="/" className="btn secondary">
            Voltar ao cardápio
          </Link>
        </div>
        <p className="muted small center">
          Acompanhe o status em &quot;Buscar pedido&quot; com o código{' '}
          <strong>{done.receipt.orderNumber}</strong>.
        </p>
      </div>
    )
  }

  return (
    <div className="page checkout">
      <h1>Finalizar pedido</h1>

      <section className="card">
        <h2>Itens</h2>
        <ul className="cart-list">
          {lines.map((l) => (
            <li key={l.productId} className="cart-row">
              <div>
                <span>{l.name}</span>
                <div className="qty-row">
                  <button
                    type="button"
                    aria-label="Menos"
                    onClick={() => setQty(l.productId, l.qty - 1)}
                  >
                    −
                  </button>
                  <span>{l.qty}</span>
                  <button
                    type="button"
                    aria-label="Mais"
                    onClick={() => setQty(l.productId, l.qty + 1)}
                  >
                    +
                  </button>
                </div>
              </div>
              <div className="cart-row-right">
                <span>R$ {(l.unitPrice * l.qty).toFixed(2)}</span>
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => removeLine(l.productId)}
                >
                  Remover
                </button>
              </div>
            </li>
          ))}
        </ul>
        <p className="muted">Subtotal: R$ {subtotal.toFixed(2)}</p>
      </section>

      <form className="checkout-form" onSubmit={submit}>
        <section className="card">
          <h2>Entrega ou retirada</h2>
          <div className="radio-row">
            <label>
              <input
                type="radio"
                name="fulfillment"
                checked={fulfillment === 'entrega'}
                onChange={() => setFulfillment('entrega')}
              />
              Entrega
            </label>
            <label>
              <input
                type="radio"
                name="fulfillment"
                checked={fulfillment === 'retirada'}
                onChange={() => {
                  setFulfillment('retirada')
                  setRouteDistanceM(null)
                  setGeoStore(null)
                  setGeoCustomer(null)
                  setFeeError(null)
                }}
              />
              Retirada na loja
            </label>
          </div>
        </section>

        <section className="card">
          <h2>Pagamento</h2>
          <select
            className="input"
            value={payment}
            onChange={(e) => setPayment(e.target.value)}
          >
            {PAYMENTS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </section>

        <section className="card">
          <h2>Seus dados</h2>
          <label className="field">
            <span>Nome completo</span>
            <input
              className="input"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              required
            />
          </label>
          <label className="field">
            <span>WhatsApp (receberá avisos)</span>
            <input
              className="input"
              inputMode="tel"
              placeholder="11999999999"
              value={customerWa}
              onChange={(e) => setCustomerWa(e.target.value)}
              required
            />
          </label>
          {fulfillment === 'entrega' ? (
            <>
              <div className="address-grid">
                <label className="field">
                  <span>Rua</span>
                  <input
                    className="input"
                    value={deliveryAddr.street}
                    onChange={(e) =>
                      setDeliveryAddr({ ...deliveryAddr, street: e.target.value })
                    }
                    autoComplete="street-address"
                  />
                </label>
                <label className="field">
                  <span>Número</span>
                  <input
                    className="input"
                    value={deliveryAddr.number}
                    onChange={(e) =>
                      setDeliveryAddr({ ...deliveryAddr, number: e.target.value })
                    }
                  />
                </label>
                <label className="field">
                  <span>CEP</span>
                  <input
                    className="input"
                    inputMode="numeric"
                    placeholder="00000-000"
                    value={deliveryAddr.cep}
                    onChange={(e) =>
                      setDeliveryAddr({ ...deliveryAddr, cep: e.target.value })
                    }
                  />
                </label>
                <label className="field">
                  <span>Bairro</span>
                  <input
                    className="input"
                    value={deliveryAddr.neighborhood}
                    onChange={(e) =>
                      setDeliveryAddr({
                        ...deliveryAddr,
                        neighborhood: e.target.value,
                      })
                    }
                  />
                </label>
                <label className="field">
                  <span>Cidade</span>
                  <input
                    className="input"
                    value={deliveryAddr.city}
                    onChange={(e) =>
                      setDeliveryAddr({ ...deliveryAddr, city: e.target.value })
                    }
                    autoComplete="address-level2"
                  />
                </label>
                <label className="field">
                  <span>UF</span>
                  <input
                    className="input"
                    maxLength={2}
                    placeholder="SP"
                    value={deliveryAddr.state}
                    onChange={(e) =>
                      setDeliveryAddr({
                        ...deliveryAddr,
                        state: e.target.value.toUpperCase().slice(0, 2),
                      })
                    }
                  />
                </label>
              </div>
              <button
                type="button"
                className="btn secondary"
                onClick={recalcFrete}
                disabled={feeLoading || !settings}
              >
                {feeLoading ? 'Calculando…' : 'Calcular frete'}
              </button>
              {feeError ? <p className="error-msg">{feeError}</p> : null}
              {routeDistanceM != null && settings ? (
                <>
                  <p className="fee-line">
                    Distância (rota): ~{(routeDistanceM / 1000).toFixed(2)} km ·
                    Frete: R$ {deliveryFee.toFixed(2)}
                  </p>
                  <p className="muted small">
                    Taxa: R$ {Number(settings.delivery_fee_per_km).toFixed(2)} por
                    km rodado (aprox.).
                  </p>
                </>
              ) : null}
              {geoStore && geoCustomer && routeDistanceM != null ? (
                <DeliveryMap
                  storeLat={geoStore.lat}
                  storeLng={geoStore.lng}
                  customerLat={geoCustomer.lat}
                  customerLng={geoCustomer.lng}
                />
              ) : null}
            </>
          ) : null}
        </section>

        <section className="card total-card">
          <p>
            <strong>Total</strong>
            <span>R$ {total.toFixed(2)}</span>
          </p>
        </section>

        <button type="submit" className="btn primary large" disabled={submitting}>
          {submitting ? 'Registrando…' : 'Concluir pedido'}
        </button>
        <p className="muted small">
          O pedido é registrado primeiro; na próxima tela você abre o WhatsApp da
          loja. O n8n (se configurado) recebe o pedido automaticamente; no WhatsApp
          é necessário tocar em Enviar.
        </p>
      </form>
    </div>
  )
}
