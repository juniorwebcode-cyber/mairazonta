import { Order, PaymentMethod } from '../types.ts';

export function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function getPaymentLabel(method: PaymentMethod): string {
  switch (method) {
    case 'pix':
      return 'Pix';
    case 'dinheiro':
      return 'Dinheiro';
    case 'debito':
      return 'Cartão de Débito';
    case 'credito':
      return 'Cartão de Crédito';
    case 'cartao':
      return 'Cartão via link';
    default:
      return 'Combinar no WhatsApp';
  }
}

export function buildWhatsAppOrderUrl(whatsappNumber: string, order: Order): string {
  const digits = whatsappNumber.replace(/\D/g, '');
  const lines: string[] = [
    order.origin === 'pdv'
      ? `Olá ${order.customerName}! Obrigada por escolher a Maira Zonta Semijoias. Segue seu comprovante *${order.orderNumber}*:`
      : `Olá Maira Zonta Semijoias! Acabei de fazer o pedido *${order.orderNumber}* na loja:`,
    '',
    ...order.items.map((item) => {
      const modeLabel = item.mode === 'atacado' ? 'Atacado' : 'Varejo';
      const pers = item.personalization ? ` | Detalhe: ${item.personalization}` : '';
      return `• ${item.quantity}x ${item.productName} (${item.size} · ${modeLabel})${pers} — ${formatBRL(
        item.unitPrice * item.quantity
      )}`;
    }),
    '',
  ];
  if (order.discount && order.discount > 0 && order.subtotal !== undefined) {
    lines.push(`*Subtotal:* ${formatBRL(order.subtotal)}`);
    lines.push(`*Desconto:* -${formatBRL(order.discount)}`);
  }
  lines.push(`*Total:* ${formatBRL(order.total)}`);
  lines.push(`*Pagamento:* ${getPaymentLabel(order.paymentMethod)}`);
  if (order.paymentMethod === 'dinheiro' && order.amountPaid !== undefined) {
    lines.push(`*Recebido:* ${formatBRL(order.amountPaid)} · *Troco:* ${formatBRL(order.change || 0)}`);
  }
  if (order.origin !== 'pdv') {
    lines.push(`*Cliente:* ${order.customerName}`);
    lines.push(`*WhatsApp:* ${order.customerPhone}`);
  }
  if (order.customerCity) lines.push(`*Cidade/UF:* ${order.customerCity}`);
  if (order.customerAddress) lines.push(`*Endereço:* ${order.customerAddress}`);
  if (order.customerCep) lines.push(`*CEP:* ${order.customerCep}`);
  if (order.notes) lines.push(`*Obs:* ${order.notes}`);

  const encoded = encodeURIComponent(lines.join('\n'));
  return digits
    ? `https://wa.me/${digits}?text=${encoded}`
    : `https://api.whatsapp.com/send?text=${encoded}`;
}

export function buildWhatsAppDirectUrl(whatsappNumber: string, message: string): string {
  const digits = whatsappNumber.replace(/\D/g, '');
  const encoded = encodeURIComponent(message);
  return digits
    ? `https://wa.me/${digits}?text=${encoded}`
    : `https://api.whatsapp.com/send?text=${encoded}`;
}

export function getVideoEmbedInfo(url?: string):
  | { kind: 'none' }
  | { kind: 'direct'; src: string }
  | { kind: 'youtube'; src: string }
  | { kind: 'external'; src: string } {
  const raw = (url || '').trim();
  if (!raw) return { kind: 'none' };

  const ytMatch = raw.match(
    /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{6,})/
  );
  if (ytMatch) {
    return {
      kind: 'youtube',
      src: `https://www.youtube.com/embed/${ytMatch[1]}?rel=0`,
    };
  }

  if (
    raw.startsWith('/uploads/') ||
    raw.startsWith('/assets/') ||
    /\.(mp4|webm|mov|m4v|ogg)(\?.*)?$/i.test(raw)
  ) {
    return { kind: 'direct', src: raw };
  }

  return { kind: 'external', src: raw };
}

export function slugifyId(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}
