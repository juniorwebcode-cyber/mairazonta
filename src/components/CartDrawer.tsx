import { CheckCircle2, MessageCircle, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { buildWhatsAppOrderUrl, formatBRL } from '../lib/format.ts';
import type { CartItem, Order, PaymentMethod, StoreSettings } from '../types.ts';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  settings: StoreSettings;
  onClose: () => void;
  onUpdateQty: (key: string, delta: number) => void;
  onRemoveItem: (key: string) => void;
  onClearBag: () => void;
  onOrderCreated: (order: Order) => void;
}

export function CartDrawer({
  open,
  items,
  settings,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearBag,
  onOrderCreated,
}: CartDrawerProps) {
  const [step, setStep] = useState<'bag' | 'checkout' | 'done'>('bag');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerCity, setCustomerCity] = useState('');
  const [customerCep, setCustomerCep] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  if (!open) return null;

  const subtotal = items.reduce((acc, item) => acc + item.unitPrice * item.quantity, 0);
  const totalUnits = items.reduce((acc, item) => acc + item.quantity, 0);

  const handleClose = () => {
    if (step === 'done') {
      setStep('bag');
      setConfirmedOrder(null);
    }
    setError('');
    onClose();
  };

  const handleCheckoutSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (customerName.trim().length < 2) {
      setError('Informe seu nome completo.');
      return;
    }
    if (customerPhone.replace(/\D/g, '').length < 8) {
      setError('Informe um WhatsApp válido com DDD.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          customerCity: customerCity.trim(),
          customerCep: customerCep.trim(),
          customerAddress: customerAddress.trim(),
          paymentMethod,
          notes: notes.trim(),
          items: items.map((item) => ({
            productId: item.productId,
            size: item.size,
            quantity: item.quantity,
            mode: item.mode,
            personalization: item.personalization,
          })),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'Não foi possível finalizar o pedido.');
        return;
      }

      const order = data.order as Order;
      setConfirmedOrder(order);
      onOrderCreated(order);
      onClearBag();
      setStep('done');
    } catch {
      setError('Erro de conexão ao registrar o pedido. Tente novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#120D10]/65 backdrop-blur-xs"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label="Sacola de compras"
    >
      <div
        className="w-full max-w-md bg-[#FAF7F4] h-[100dvh] max-h-[100dvh] flex flex-col shadow-2xl border-l border-[#E3DAD1]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-[#E3DAD1] flex items-center justify-between">
          <div>
            <h2 className="font-display text-[26px] font-medium text-[#161114] leading-none">
              {step === 'bag'
                ? 'Sua sacola'
                : step === 'checkout'
                ? 'Finalizar pedido'
                : 'Pedido confirmado'}
            </h2>
            {step === 'bag' && totalUnits > 0 && (
              <p className="text-xs text-[#685D60] tabular-nums mt-1">
                {totalUnits} {totalUnits === 1 ? 'peça selecionada' : 'peças selecionadas'}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Fechar sacola"
            className="w-9 h-9 flex items-center justify-center text-[#685D60] hover:bg-[#F2ECE6] hover:text-[#161114] cursor-pointer"
          >
            <X className="w-5 h-5 stroke-[1.6]" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {step === 'done' && confirmedOrder ? (
            <div className="space-y-6 py-4">
              <div className="text-center space-y-2">
                <CheckCircle2 className="w-12 h-12 text-[#2E7D5B] mx-auto" />
                <h3 className="font-display text-2xl font-semibold text-[#241B1E]">
                  Pedido {confirmedOrder.orderNumber} registrado
                </h3>
                <p className="text-sm text-[#6E5F64]">
                  Obrigada, {confirmedOrder.customerName}. Seu pedido já está no painel da{' '}
                  {settings.storeName}. Envie o resumo no WhatsApp para agilizar o pagamento e a
                  entrega discreta.
                </p>
              </div>

              <div className="bg-[#FCFAFB] border border-[#EAE0E3] rounded-xl p-4 space-y-2 text-sm">
                {confirmedOrder.items.map((item, idx) => (
                  <div
                    key={`${item.productId}-${idx}`}
                    className="flex items-start justify-between gap-3 py-1 border-b border-[#EAE0E3] last:border-b-0"
                  >
                    <div>
                      <p className="font-medium text-[#241B1E]">
                        {item.quantity}x {item.productName}
                      </p>
                      <p className="text-xs text-[#6E5F64]">
                        {item.size} · {item.mode === 'atacado' ? 'Atacado' : 'Varejo'}
                        {item.personalization ? ` · ${item.personalization}` : ''}
                      </p>
                    </div>
                    <span className="tabular-nums font-medium text-[#241B1E] whitespace-nowrap">
                      {formatBRL(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                ))}
                <div className="flex items-center justify-between pt-2 font-semibold text-[#241B1E]">
                  <span>Total</span>
                  <span className="tabular-nums">{formatBRL(confirmedOrder.total)}</span>
                </div>
              </div>

              <a
                href={buildWhatsAppOrderUrl(settings.whatsappNumber, confirmedOrder)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium text-white bg-[#241B1E] rounded-lg hover:bg-[#3A2D31] transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Enviar pedido no WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={handleClose}
                className="w-full py-2.5 text-sm font-medium text-[#6E5F64] hover:text-[#241B1E] cursor-pointer"
              >
                Continuar comprando
              </button>
            </div>
          ) : step === 'checkout' ? (
            <form id="checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-4">
              {error && (
                <div className="p-3 rounded-lg bg-[#FDF0F3] border border-[#EBC7D2] text-sm text-[#9C2F55]">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#241B1E] mb-1">
                  Nome completo *
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Seu nome"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg focus:outline-none focus:border-[#B83B66]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#241B1E] mb-1">
                  WhatsApp com DDD *
                </label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="(62) 99999-9999"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg focus:outline-none focus:border-[#B83B66]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#241B1E] mb-1">
                    Cidade / UF
                  </label>
                  <input
                    type="text"
                    value={customerCity}
                    onChange={(e) => setCustomerCity(e.target.value)}
                    placeholder="São Paulo / SP"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg focus:outline-none focus:border-[#B83B66]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#241B1E] mb-1">CEP</label>
                  <input
                    type="text"
                    value={customerCep}
                    onChange={(e) => setCustomerCep(e.target.value)}
                    placeholder="00000-000"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg focus:outline-none focus:border-[#B83B66]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#241B1E] mb-1">
                  Endereço e bairro
                </label>
                <input
                  type="text"
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  placeholder="Rua, número, complemento e bairro"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg focus:outline-none focus:border-[#B83B66]"
                />
              </div>

              <div>
                <p className="text-xs font-medium text-[#241B1E] mb-2">Forma de pagamento</p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'pix', label: 'Pix' },
                      { id: 'cartao', label: 'Cartão' },
                      { id: 'whatsapp', label: 'WhatsApp' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPaymentMethod(opt.id)}
                      className={`py-2.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        paymentMethod === opt.id
                          ? 'bg-[#241B1E] text-white border-[#241B1E]'
                          : 'bg-white text-[#241B1E] border-[#EAE0E3] hover:border-[#B83B66]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#241B1E] mb-1">
                  Observações (opcional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Cor preferida, recado de presente ou observação do tamanho..."
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg focus:outline-none focus:border-[#B83B66] resize-none"
                />
              </div>

              <button
                type="button"
                onClick={() => setStep('bag')}
                className="text-xs font-medium text-[#6E5F64] hover:text-[#241B1E] underline cursor-pointer"
              >
                Voltar para a sacola
              </button>
            </form>
          ) : items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-3">
              <ShoppingBag className="w-9 h-9 text-[#B08D57] stroke-[1.4]" />
              <p className="font-display text-2xl text-[#161114]">Sua sacola está vazia</p>
              <p className="text-sm text-[#685D60] max-w-xs">
                Escolha colares, brincos orgânicos, pulseiras riviera, braceletes ou lenços de cetim para montar seu pedido.
              </p>
              <button
                type="button"
                onClick={handleClose}
                className="mt-3 px-6 py-3 text-[12px] tracking-[0.08em] uppercase font-medium text-[#FAF7F4] bg-[#120D10] hover:bg-[#7A1F3D] cursor-pointer"
              >
                Ver coleção
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#E3DAD1]">
              {items.map((item) => (
                <div key={item.key} className="py-4 first:pt-0 flex gap-3.5">
                  <img
                    src={item.imageUrl}
                    alt={item.productName}
                    referrerPolicy="no-referrer"
                    className="w-20 h-24 object-cover bg-[#F2ECE6] border border-[#E3DAD1] shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-[18px] font-medium text-[#161114] leading-snug">
                        {item.productName}
                      </h3>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.key)}
                        aria-label={`Remover ${item.productName}`}
                        className="text-[#685D60] hover:text-[#7A1F3D] p-1 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4 stroke-[1.5]" />
                      </button>
                    </div>
                    <p className="text-xs text-[#685D60] mt-0.5">
                      {item.size} · {item.mode === 'atacado' ? 'Atacado' : 'Varejo'}
                      {item.personalization ? ` · ${item.personalization}` : ''}
                    </p>
                    <div className="flex items-center justify-between mt-3">
                      <div className="inline-flex items-center border border-[#DED4CA] bg-white">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.key, -1)}
                          aria-label="Diminuir"
                          className="w-7 h-7 flex items-center justify-center text-[#161114] hover:bg-[#F2ECE6] cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-7 text-center text-xs font-semibold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.key, 1)}
                          aria-label="Aumentar"
                          className="w-7 h-7 flex items-center justify-center text-[#161114] hover:bg-[#F2ECE6] cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <span className="text-sm font-semibold text-[#161114] tabular-nums">
                        {formatBRL(item.unitPrice * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {step !== 'done' && items.length > 0 && (
          <div className="px-6 py-5 border-t border-[#E3DAD1] bg-white space-y-3.5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#685D60]">Subtotal (frete a combinar)</span>
              <span className="text-lg font-semibold text-[#161114] tabular-nums">
                {formatBRL(subtotal)}
              </span>
            </div>
            {step === 'bag' ? (
              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="w-full py-3.5 text-[12px] tracking-[0.09em] uppercase font-medium text-[#FAF7F4] bg-[#120D10] hover:bg-[#7A1F3D] transition-colors cursor-pointer"
              >
                Continuar para entrega
              </button>
            ) : (
              <button
                type="submit"
                form="checkout-form"
                disabled={submitting}
                className="w-full py-3.5 text-[12px] tracking-[0.09em] uppercase font-medium text-[#FAF7F4] bg-[#7A1F3D] hover:bg-[#5E162E] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {submitting ? 'Registrando pedido...' : 'Confirmar pedido'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
