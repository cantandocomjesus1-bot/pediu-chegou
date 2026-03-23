import type { OrderReceiptPayload } from '../lib/whatsapp'

type Props = {
  payload: OrderReceiptPayload
}

export function OrderReceipt({ payload }: Props) {
  const { orderNumber } = payload
  return (
    <article className="order-receipt" aria-label="Resumo do pedido">
      <header className="order-receipt-head">
        <p className="order-receipt-kicker">Pedido</p>
        <p className="order-receipt-number">{orderNumber}</p>
      </header>

      <div className="order-receipt-divider" />

      <dl className="order-receipt-meta">
        <div>
          <dt>Cliente</dt>
          <dd>{payload.customerName}</dd>
        </div>
        <div>
          <dt>WhatsApp</dt>
          <dd>{payload.customerWhatsapp}</dd>
        </div>
        <div>
          <dt>Entrega</dt>
          <dd>
            {payload.fulfillmentMode === 'entrega'
              ? 'Entrega no endereço'
              : 'Retirada na loja'}
          </dd>
        </div>
        {payload.fulfillmentMode === 'entrega' && payload.address ? (
          <div className="order-receipt-full">
            <dt>Endereço</dt>
            <dd>{payload.address}</dd>
          </div>
        ) : null}
        {payload.distanceKm != null ? (
          <div>
            <dt>Distância (rota)</dt>
            <dd>~{payload.distanceKm.toFixed(2)} km</dd>
          </div>
        ) : null}
        <div>
          <dt>Pagamento</dt>
          <dd>{payload.paymentMethod}</dd>
        </div>
      </dl>

      <div className="order-receipt-divider" />

      <ul className="order-receipt-items">
        {payload.items.map((it) => (
          <li key={it.productId}>
            <span className="order-receipt-item-name">
              {it.name} <span className="muted">×{it.qty}</span>
            </span>
            <span>R$ {(it.unitPrice * it.qty).toFixed(2)}</span>
          </li>
        ))}
      </ul>

      <div className="order-receipt-divider" />

      <dl className="order-receipt-totals">
        <div>
          <dt>Subtotal</dt>
          <dd>R$ {payload.subtotal.toFixed(2)}</dd>
        </div>
        <div>
          <dt>Taxa de entrega</dt>
          <dd>R$ {payload.deliveryFee.toFixed(2)}</dd>
        </div>
        <div className="order-receipt-total-row">
          <dt>Total</dt>
          <dd>R$ {payload.total.toFixed(2)}</dd>
        </div>
      </dl>
    </article>
  )
}
