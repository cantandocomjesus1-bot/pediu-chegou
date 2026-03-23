import type { OrderItem } from './supabase'

export function onlyDigitsPhone(s: string): string {
  return s.replace(/\D/g, '')
}

/** Dados para montar o resumo / “nota” do pedido (WhatsApp + tela de conclusão). */
export type OrderReceiptPayload = {
  orderNumber: string
  customerName: string
  customerWhatsapp: string
  address: string | null
  fulfillmentMode: 'entrega' | 'retirada'
  paymentMethod: string
  items: OrderItem[]
  subtotal: number
  deliveryFee: number
  total: number
  distanceKm: number | null
}

export function buildOrderWhatsAppText(params: OrderReceiptPayload): string {
  const lines: string[] = [
    '📦 *Novo pedido*',
    `*Nº:* ${params.orderNumber}`,
    '',
    `*Cliente:* ${params.customerName}`,
    `*WhatsApp:* ${params.customerWhatsapp}`,
    `*Entrega:* ${params.fulfillmentMode === 'entrega' ? 'Entrega' : 'Retirada na loja'}`,
  ]
  if (params.fulfillmentMode === 'entrega' && params.address) {
    lines.push(`*Endereço:* ${params.address}`)
  }
  if (params.distanceKm != null) {
    lines.push(`*Distância (rota):* ${params.distanceKm.toFixed(2)} km`)
  }
  lines.push(`*Pagamento:* ${params.paymentMethod}`, '', '*Itens:*')
  for (const it of params.items) {
    lines.push(`• ${it.name} x${it.qty} — R$ ${(it.unitPrice * it.qty).toFixed(2)}`)
  }
  lines.push(
    '',
    `Subtotal: R$ ${params.subtotal.toFixed(2)}`,
    `Taxa entrega: R$ ${params.deliveryFee.toFixed(2)}`,
    `*Total: R$ ${params.total.toFixed(2)}*`,
  )
  return lines.join('\n')
}

/** Mesmo conteúdo da mensagem ao dono, em texto simples (webhook / cópia). */
export function buildOrderInvoicePlainText(params: OrderReceiptPayload): string {
  return buildOrderWhatsAppText(params).replace(/\*/g, '')
}

/** Aviso ao cliente quando o pedido está pronto (último status no admin). */
export function buildCustomerReadyWhatsAppText(params: {
  orderNumber: string
  fulfillmentMode: 'entrega' | 'retirada'
}): string {
  if (params.fulfillmentMode === 'entrega') {
    return [
      `🛵 *Pedido ${params.orderNumber}*`,
      '',
      'Seu pedido *saiu para entrega*. Em breve chega aí!',
    ].join('\n')
  }
  return [
    `✅ *Pedido ${params.orderNumber}*`,
    '',
    'Seu pedido está *pronto para retirada* na loja!',
  ].join('\n')
}

/** Mesma mensagem, sem markdown (APIs de WhatsApp Business). */
export function buildCustomerReadyPlainText(params: {
  orderNumber: string
  fulfillmentMode: 'entrega' | 'retirada'
}): string {
  return buildCustomerReadyWhatsAppText(params).replace(/\*/g, '')
}

/** Tipo de aviso para automações (n8n, etc.). */
export type OrderReadyNotifyType = 'saiu_entrega' | 'pronto_retirada'

export function orderReadyNotifyType(
  fulfillmentMode: 'entrega' | 'retirada',
): OrderReadyNotifyType {
  return fulfillmentMode === 'entrega' ? 'saiu_entrega' : 'pronto_retirada'
}

export function waMeUrl(phoneDigits: string, text: string): string {
  const n = onlyDigitsPhone(phoneDigits)
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`
}
