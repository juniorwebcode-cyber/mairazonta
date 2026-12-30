import {
  Banknote,
  CheckCircle2,
  CreditCard,
  MessageCircle,
  Minus,
  Plus,
  Printer,
  QrCode,
  Search,
  ShoppingCart,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  buildWhatsAppOrderUrl,
  formatBRL,
  getPaymentLabel,
} from '../lib/format.ts';
import {
  DEFAULT_CATEGORIES,
  type Order,
  type PaymentMethod,
  type Product,
  type ProductCategory,
  type StoreCategory,
  type StoreSettings,
} from '../types.ts';

interface AdminPOSProps {
  products: Product[];
  categories?: StoreCategory[];
  settings: StoreSettings | null;
  authHeaders: Record<string, string>;
  onSaleCompleted: (order: Order, updatedProducts: Product[]) => void;
  onNotify: (type: 'ok' | 'err', text: string) => void;
}

interface POSLine {
  key: string;
  productId: string;
  productName: string;
  imageUrl: string;
  size: string;
  quantity: number;
  mode: 'varejo' | 'atacado';
  priceRetail: number;
  priceWholesale: number;
  stock: number;
  personalization?: string;
}

export function AdminPOS({
  products,
  categories = DEFAULT_CATEGORIES,
  settings,
  authHeaders,
  onSaleCompleted,
  onNotify,
}: AdminPOSProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<ProductCategory | 'todos'>('todos');
  const [globalMode, setGlobalMode] = useState<'varejo' | 'atacado'>('varejo');

  const [lines, setLines] = useState<POSLine[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [discountType, setDiscountType] = useState<'value' | 'percent'>('value');
  const [discountValue, setDiscountValue] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix');
  const [amountPaid, setAmountPaid] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Size picker modal when adding a multi-size product
  const [pickerProduct, setPickerProduct] = useState<Product | null>(null);
  const [pickerSize, setPickerSize] = useState('');
  const [pickerNote, setPickerNote] = useState('');

  // Completed sale receipt
  const [receipt, setReceipt] = useState<Order | null>(null);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (category !== 'todos' && p.category !== category) return false;
      if (q) {
        const hay = `${p.name} ${p.id} ${p.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, search, category]);

  const subtotal = useMemo(
    () =>
      lines.reduce((acc, l) => {
        const unit = l.mode === 'atacado' ? l.priceWholesale : l.priceRetail;
        return acc + unit * l.quantity;
      }, 0),
    [lines]
  );

  const discountAmount = useMemo(() => {
    const raw = Math.max(0, Number(discountValue.replace(',', '.')) || 0);
    if (discountType === 'percent') {
      return Math.min(subtotal, (subtotal * Math.min(100, raw)) / 100);
    }
    return Math.min(subtotal, raw);
  }, [discountType, discountValue, subtotal]);

  const total = Math.max(0, Number((subtotal - discountAmount).toFixed(2)));
  const numericPaid = Number(amountPaid.replace(',', '.')) || 0;
  const change =
    paymentMethod === 'dinheiro' && numericPaid > total
      ? Number((numericPaid - total).toFixed(2))
      : 0;
  const cashShort = paymentMethod === 'dinheiro' && amountPaid.trim() !== '' && numericPaid < total;

  const totalUnits = lines.reduce((sum, l) => sum + l.quantity, 0);

  const addLine = (
    product: Product,
    size: string,
    mode: 'varejo' | 'atacado',
    personalization?: string
  ) => {
    const cleanNote = personalization?.trim() || undefined;
    const key = `${product.id}__${size}__${mode}__${cleanNote || ''}`;
    setLines((prev) => {
      const existing = prev.find((l) => l.key === key);
      if (existing) {
        return prev.map((l) =>
          l.key === key ? { ...l, quantity: Math.min(999, l.quantity + 1) } : l
        );
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          productName: product.name,
          imageUrl: product.imageUrl,
          size,
          quantity: 1,
          mode,
          priceRetail: product.priceRetail,
          priceWholesale: product.priceWholesale,
          stock: product.stock,
          personalization: cleanNote,
        },
      ];
    });
  };

  const handleProductClick = (product: Product) => {
    if (product.sizes.length <= 1 && !product.allowPersonalization) {
      addLine(product, product.sizes[0] || 'Único', globalMode);
      return;
    }
    setPickerProduct(product);
    setPickerSize(product.sizes[0] || 'Único');
    setPickerNote('');
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && filteredProducts.length === 1) {
      e.preventDefault();
      handleProductClick(filteredProducts[0]);
      setSearch('');
    }
  };

  const handleApplyGlobalMode = (nextMode: 'varejo' | 'atacado') => {
    setGlobalMode(nextMode);
    setLines((prev) => prev.map((l) => ({ ...l, mode: nextMode })));
  };

  const updateLineQty = (key: string, delta: number) => {
    setLines((prev) =>
      prev
        .map((l) => {
          if (l.key !== key) return l;
          const next = l.quantity + delta;
          return next <= 0 ? null : { ...l, quantity: Math.min(999, next) };
        })
        .filter((l): l is POSLine => l !== null)
    );
  };

  const toggleLineMode = (key: string) => {
    setLines((prev) =>
      prev.map((l) =>
        l.key === key
          ? { ...l, mode: l.mode === 'varejo' ? 'atacado' : 'varejo' }
          : l
      )
    );
  };

  const resetSale = () => {
    setLines([]);
    setCustomerName('');
    setCustomerPhone('');
    setNotes('');
    setDiscountValue('');
    setAmountPaid('');
    setReceipt(null);
  };

  const handleFinishSale = async () => {
    if (lines.length === 0) {
      onNotify('err', 'Adicione pelo menos um produto antes de finalizar.');
      return;
    }
    if (cashShort) {
      onNotify('err', 'O valor recebido em dinheiro é menor que o total.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/pos/sale', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          customerName: customerName.trim() || 'Cliente Balcão',
          customerPhone: customerPhone.trim(),
          notes: notes.trim(),
          discountType,
          discountValue: Number(discountValue.replace(',', '.')) || 0,
          paymentMethod,
          amountPaid:
            paymentMethod === 'dinheiro' && numericPaid > 0 ? numericPaid : total,
          items: lines.map((l) => ({
            productId: l.productId,
            size: l.size,
            quantity: l.quantity,
            mode: l.mode,
            personalization: l.personalization,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify('err', data.error || 'Não foi possível concluir a venda.');
        return;
      }

      const order = data.order as Order;
      const updatedProducts = (data.products || products) as Product[];
      setReceipt(order);
      onSaleCompleted(order, updatedProducts);
      onNotify('ok', `Venda ${order.orderNumber} concluída com baixa no estoque!`);
    } catch {
      onNotify('err', 'Erro de conexão ao registrar venda no PDV.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* LEFT: Fast Product Catalog */}
      <div className="lg:col-span-7 xl:col-span-8 space-y-4">
        <div className="bg-white border border-[#EAE0E3] rounded-xl p-4 space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#6E5F64] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Buscar produto ou código (Enter adiciona se único)..."
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg focus:outline-none focus:border-[#B83B66]"
              />
            </div>

            <div className="inline-flex p-1 bg-[#F6EFF1] rounded-lg shrink-0 self-start">
              <button
                type="button"
                onClick={() => handleApplyGlobalMode('varejo')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  globalMode === 'varejo'
                    ? 'bg-white text-[#241B1E] shadow-xs'
                    : 'text-[#6E5F64] hover:text-[#241B1E]'
                }`}
              >
                Varejo
              </button>
              <button
                type="button"
                onClick={() => handleApplyGlobalMode('atacado')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  globalMode === 'atacado'
                    ? 'bg-white text-[#B83B66] shadow-xs'
                    : 'text-[#6E5F64] hover:text-[#241B1E]'
                }`}
              >
                Atacado
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {[{ id: 'todos', label: 'Todos' }, ...categories].map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  category === cat.id
                    ? 'bg-[#241B1E] text-white border-[#241B1E]'
                    : 'bg-white text-[#6E5F64] border-[#EAE0E3] hover:border-[#B83B66]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Product tiles grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
          {filteredProducts.map((p) => {
            const displayPrice =
              globalMode === 'atacado' ? p.priceWholesale : p.priceRetail;
            const lowStock = p.stock <= 5;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handleProductClick(p)}
                className="group bg-white border border-[#EAE0E3] rounded-xl overflow-hidden text-left hover:border-[#B83B66] hover:shadow-md transition-all cursor-pointer flex flex-col"
              >
                <div className="aspect-square bg-[#F6EFF1] overflow-hidden relative">
                  <img
                    src={p.imageUrl}
                    alt={p.name}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <span
                    className={`absolute top-2 right-2 px-2 py-0.5 rounded-md text-[10px] font-semibold tabular-nums backdrop-blur-sm ${
                      p.stock === 0
                        ? 'bg-[#9C2F55]/90 text-white'
                        : lowStock
                        ? 'bg-amber-500/90 text-white'
                        : 'bg-white/90 text-[#241B1E]'
                    }`}
                  >
                    Est: {p.stock}
                  </span>
                </div>
                <div className="p-2.5 flex-1 flex flex-col justify-between gap-1.5">
                  <p className="text-xs font-medium text-[#241B1E] line-clamp-2 leading-snug">
                    {p.name}
                  </p>
                  <div className="flex items-baseline justify-between gap-1">
                    <span className="text-sm font-semibold text-[#B83B66] tabular-nums">
                      {formatBRL(displayPrice)}
                    </span>
                    <span className="text-[10px] text-[#6E5F64]">
                      {globalMode === 'atacado' ? 'Atac.' : 'Var.'}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {filteredProducts.length === 0 && (
          <div className="bg-white border border-[#EAE0E3] rounded-xl p-10 text-center text-sm text-[#6E5F64]">
            Nenhum produto encontrado para essa busca.
          </div>
        )}
      </div>

      {/* RIGHT: Live POS Register / Cupom */}
      <div className="lg:col-span-5 xl:col-span-4 bg-white border border-[#EAE0E3] rounded-xl overflow-hidden lg:sticky lg:top-4 shadow-xs">
        <div className="px-4 py-3.5 bg-[#1E1518] text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-4 h-4 text-[#E5A7BC]" />
            <span className="font-semibold text-sm">Caixa / PDV</span>
          </div>
          <span className="text-xs text-[#D7C9CE] tabular-nums">
            {totalUnits} {totalUnits === 1 ? 'item' : 'itens'}
          </span>
        </div>

        <div className="p-4 space-y-4">
          {/* Customer quick fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-2.5">
            <div className="relative">
              <User className="w-3.5 h-3.5 text-[#6E5F64] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Cliente (Balcão)"
                className="w-full pl-8 pr-2.5 py-2 text-xs bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg focus:outline-none focus:border-[#B83B66]"
              />
            </div>
            <input
              type="tel"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="WhatsApp (opcional)"
              className="w-full px-3 py-2 text-xs bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg focus:outline-none focus:border-[#B83B66]"
            />
          </div>

          {/* Cart items */}
          <div className="max-h-[260px] overflow-y-auto divide-y divide-[#EAE0E3] border-y border-[#EAE0E3]">
            {lines.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#6E5F64]">
                Toque nos produtos ao lado para lançar no caixa.
              </p>
            ) : (
              lines.map((line) => {
                const unit =
                  line.mode === 'atacado' ? line.priceWholesale : line.priceRetail;
                return (
                  <div key={line.key} className="py-2.5 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#241B1E] truncate">
                          {line.productName}
                        </p>
                        <p className="text-[11px] text-[#6E5F64]">
                          Tam. {line.size}
                          {line.personalization ? ` · ${line.personalization}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setLines((prev) => prev.filter((l) => l.key !== line.key))
                        }
                        aria-label="Remover item"
                        className="text-[#6E5F64] hover:text-[#9C2F55] p-0.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <div className="inline-flex items-center border border-[#EAE0E3] rounded-md bg-[#FCFAFB]">
                          <button
                            type="button"
                            onClick={() => updateLineQty(line.key, -1)}
                            className="w-6 h-6 flex items-center justify-center hover:bg-[#F6EFF1] cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-7 text-center text-xs font-semibold tabular-nums">
                            {line.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateLineQty(line.key, 1)}
                            className="w-6 h-6 flex items-center justify-center hover:bg-[#F6EFF1] cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleLineMode(line.key)}
                          className={`px-2 py-1 text-[10px] font-medium rounded-md border cursor-pointer ${
                            line.mode === 'atacado'
                              ? 'bg-[#FDF0F3] text-[#B83B66] border-[#EBC7D2]'
                              : 'bg-[#FCFAFB] text-[#6E5F64] border-[#EAE0E3]'
                          }`}
                        >
                          {line.mode === 'atacado' ? 'Atacado' : 'Varejo'}
                        </button>
                      </div>

                      <span className="text-xs font-semibold text-[#241B1E] tabular-nums">
                        {formatBRL(unit * line.quantity)}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Discount row */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#6E5F64]">Desconto</span>
            <div className="flex items-center gap-1.5">
              <div className="inline-flex p-0.5 bg-[#F6EFF1] rounded-md">
                <button
                  type="button"
                  onClick={() => setDiscountType('value')}
                  className={`px-2 py-1 text-[11px] font-medium rounded cursor-pointer ${
                    discountType === 'value' ? 'bg-white text-[#241B1E] shadow-xs' : 'text-[#6E5F64]'
                  }`}
                >
                  R$
                </button>
                <button
                  type="button"
                  onClick={() => setDiscountType('percent')}
                  className={`px-2 py-1 text-[11px] font-medium rounded cursor-pointer ${
                    discountType === 'percent' ? 'bg-white text-[#241B1E] shadow-xs' : 'text-[#6E5F64]'
                  }`}
                >
                  %
                </button>
              </div>
              <input
                type="number"
                min="0"
                step="0.01"
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                placeholder="0,00"
                className="w-24 px-2.5 py-1.5 text-xs text-right bg-[#FCFAFB] border border-[#EAE0E3] rounded-md tabular-nums focus:outline-none focus:border-[#B83B66]"
              />
            </div>
          </div>

          {/* Payment method */}
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[#6E5F64]">Forma de pagamento</p>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'pix', label: 'Pix', icon: QrCode },
                  { id: 'dinheiro', label: 'Dinheiro', icon: Banknote },
                  { id: 'debito', label: 'Débito', icon: CreditCard },
                  { id: 'credito', label: 'Crédito', icon: CreditCard },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPaymentMethod(id)}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                    paymentMethod === id
                      ? 'bg-[#241B1E] text-white border-[#241B1E]'
                      : 'bg-white text-[#241B1E] border-[#EAE0E3] hover:border-[#B83B66]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Cash change calculator */}
          {paymentMethod === 'dinheiro' && (
            <div className="p-3 bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-[#241B1E]">
                  Valor recebido (R$)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={amountPaid}
                  onChange={(e) => setAmountPaid(e.target.value)}
                  placeholder={total.toFixed(2)}
                  className="w-28 px-2.5 py-1.5 text-xs text-right bg-white border border-[#EAE0E3] rounded-md tabular-nums focus:outline-none focus:border-[#B83B66]"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[20, 50, 100, 200].map((bill) => (
                  <button
                    key={bill}
                    type="button"
                    onClick={() => setAmountPaid(String(bill))}
                    className="px-2 py-1 text-[10px] font-medium bg-white border border-[#EAE0E3] rounded hover:border-[#B83B66] tabular-nums cursor-pointer"
                  >
                    R$ {bill}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setAmountPaid(total.toFixed(2))}
                  className="px-2 py-1 text-[10px] font-medium bg-[#F6EFF1] text-[#B83B66] rounded hover:bg-[#EFE2E6] cursor-pointer"
                >
                  Exato
                </button>
              </div>
              <div className="flex items-center justify-between text-xs pt-1 border-t border-[#EAE0E3]">
                <span className={cashShort ? 'text-[#9C2F55] font-medium' : 'text-[#6E5F64]'}>
                  {cashShort ? 'Falta' : 'Troco'}
                </span>
                <span
                  className={`font-semibold tabular-nums ${
                    cashShort ? 'text-[#9C2F55]' : 'text-[#216146]'
                  }`}
                >
                  {formatBRL(cashShort ? total - numericPaid : change)}
                </span>
              </div>
            </div>
          )}

          {/* Notes */}
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Observação da venda (opcional)"
            className="w-full px-3 py-2 text-xs bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg focus:outline-none focus:border-[#B83B66]"
          />

          {/* Totals summary */}
          <div className="pt-2 border-t border-[#EAE0E3] space-y-1">
            {discountAmount > 0 && (
              <>
                <div className="flex items-center justify-between text-xs text-[#6E5F64]">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{formatBRL(subtotal)}</span>
                </div>
                <div className="flex items-center justify-between text-xs text-[#216146]">
                  <span>Desconto</span>
                  <span className="tabular-nums">-{formatBRL(discountAmount)}</span>
                </div>
              </>
            )}
            <div className="flex items-center justify-between pt-1">
              <span className="text-sm font-semibold text-[#241B1E]">Total a pagar</span>
              <span className="text-2xl font-bold text-[#1E1518] tabular-nums">
                {formatBRL(total)}
              </span>
            </div>
          </div>

          <div className="flex gap-2">
            {lines.length > 0 && (
              <button
                type="button"
                onClick={resetSale}
                className="px-3.5 py-3 text-xs font-medium text-[#6E5F64] border border-[#EAE0E3] rounded-lg hover:bg-[#F6EFF1] cursor-pointer"
              >
                Limpar
              </button>
            )}
            <button
              type="button"
              disabled={lines.length === 0 || submitting || cashShort}
              onClick={handleFinishSale}
              className="flex-1 py-3 text-sm font-semibold text-white bg-[#B83B66] rounded-lg hover:bg-[#9C2F55] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {submitting ? 'Finalizando...' : 'Finalizar venda'}
            </button>
          </div>
        </div>
      </div>

      {/* Size & personalization quick picker modal */}
      {pickerProduct && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#1E1518]/55 backdrop-blur-xs"
          onClick={() => setPickerProduct(null)}
        >
          <div
            className="bg-white rounded-2xl border border-[#EAE0E3] max-w-sm w-full p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={pickerProduct.imageUrl}
                  alt={pickerProduct.name}
                  className="w-12 h-12 rounded-lg object-cover bg-[#F6EFF1] shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#241B1E] truncate">
                    {pickerProduct.name}
                  </p>
                  <p className="text-xs text-[#B83B66] font-semibold tabular-nums">
                    {formatBRL(
                      globalMode === 'atacado'
                        ? pickerProduct.priceWholesale
                        : pickerProduct.priceRetail
                    )}{' '}
                    ({globalMode})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPickerProduct(null)}
                className="text-[#6E5F64] hover:text-[#241B1E] p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <p className="text-xs font-medium text-[#241B1E] mb-2">Escolha o tamanho</p>
              <div className="flex flex-wrap gap-2">
                {pickerProduct.sizes.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setPickerSize(s)}
                    className={`px-3.5 py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                      pickerSize === s
                        ? 'bg-[#241B1E] text-white border-[#241B1E]'
                        : 'bg-white text-[#241B1E] border-[#EAE0E3] hover:border-[#B83B66]'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {pickerProduct.allowPersonalization && (
              <div>
                <label className="block text-xs font-medium text-[#241B1E] mb-1">
                  Nome / tema (opcional)
                </label>
                <input
                  value={pickerNote}
                  onChange={(e) => setPickerNote(e.target.value)}
                  placeholder="Ex.: Cor champagne, embalar para presente"
                  className="w-full px-3 py-2 text-xs bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg focus:outline-none focus:border-[#B83B66]"
                />
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                addLine(pickerProduct, pickerSize, globalMode, pickerNote);
                setPickerProduct(null);
              }}
              className="w-full py-2.5 text-sm font-medium text-white bg-[#B83B66] rounded-lg hover:bg-[#9C2F55] cursor-pointer"
            >
              Adicionar ao caixa
            </button>
          </div>
        </div>
      )}

      {/* Printable thermal receipt modal */}
      {receipt && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#1E1518]/60 backdrop-blur-xs"
          onClick={resetSale}
        >
          <div
            className="bg-white rounded-2xl border border-[#EAE0E3] max-w-md w-full p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="print-receipt space-y-4">
              <div className="text-center space-y-1 pb-3 border-b border-dashed border-[#D6C7CC]">
                <CheckCircle2 className="w-9 h-9 text-[#216146] mx-auto print:hidden" />
                <p className="font-display text-xl font-bold text-[#1E1518]">
                  {settings?.storeName || 'Maira Zonta'}
                </p>
                <p className="text-xs text-[#6E5F64]">
                  {settings?.instagramHandle || '@mairazonta_semijoias'}
                  {settings?.whatsappDisplay ? ` · ${settings.whatsappDisplay}` : ''}
                </p>
                <p className="text-xs font-semibold text-[#241B1E] pt-1 tabular-nums">
                  Comprovante de Venda {receipt.orderNumber}
                </p>
                <p className="text-[11px] text-[#6E5F64]">
                  {new Date(receipt.createdAt).toLocaleString('pt-BR')}
                </p>
              </div>

              <div className="text-xs space-y-0.5 text-[#5B4D52]">
                <p>
                  <strong className="text-[#1E1518]">Cliente:</strong> {receipt.customerName}
                </p>
                {receipt.customerPhone && (
                  <p>
                    <strong className="text-[#1E1518]">WhatsApp:</strong> {receipt.customerPhone}
                  </p>
                )}
              </div>

              <div className="divide-y divide-dashed divide-[#E5D7DC] border-y border-dashed border-[#D6C7CC] py-2 text-xs">
                {receipt.items.map((item, idx) => (
                  <div key={idx} className="py-1.5 flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-[#1E1518]">
                        {item.quantity}x {item.productName}
                      </p>
                      <p className="text-[11px] text-[#6E5F64]">
                        {item.size} · {item.mode === 'atacado' ? 'Atacado' : 'Varejo'}
                        {item.personalization ? ` · ${item.personalization}` : ''}
                      </p>
                    </div>
                    <span className="font-medium text-[#1E1518] tabular-nums whitespace-nowrap">
                      {formatBRL(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-1 text-xs">
                {receipt.discount && receipt.discount > 0 && receipt.subtotal !== undefined && (
                  <>
                    <div className="flex justify-between text-[#6E5F64]">
                      <span>Subtotal</span>
                      <span className="tabular-nums">{formatBRL(receipt.subtotal)}</span>
                    </div>
                    <div className="flex justify-between text-[#216146]">
                      <span>Desconto</span>
                      <span className="tabular-nums">-{formatBRL(receipt.discount)}</span>
                    </div>
                  </>
                )}
                <div className="flex justify-between text-base font-bold text-[#1E1518] pt-1">
                  <span>Total</span>
                  <span className="tabular-nums">{formatBRL(receipt.total)}</span>
                </div>
                <div className="flex justify-between text-[#6E5F64]">
                  <span>Pagamento</span>
                  <span>{getPaymentLabel(receipt.paymentMethod)}</span>
                </div>
                {receipt.paymentMethod === 'dinheiro' && receipt.amountPaid !== undefined && (
                  <div className="flex justify-between text-[#6E5F64]">
                    <span>Recebido / Troco</span>
                    <span className="tabular-nums">
                      {formatBRL(receipt.amountPaid)} / {formatBRL(receipt.change || 0)}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium text-[#241B1E] bg-[#F6EFF1] rounded-lg hover:bg-[#EFE2E6] cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Imprimir</span>
              </button>
              <a
                href={buildWhatsAppOrderUrl(
                  receipt.customerPhone
                    ? receipt.customerPhone.startsWith('55')
                      ? receipt.customerPhone
                      : `55${receipt.customerPhone.replace(/\D/g, '')}`
                    : settings?.whatsappNumber || '',
                  receipt
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium text-white bg-[#241B1E] rounded-lg hover:bg-[#3A2D31]"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp</span>
              </a>
            </div>

            <button
              type="button"
              onClick={resetSale}
              className="w-full py-2.5 text-sm font-semibold text-white bg-[#B83B66] rounded-lg hover:bg-[#9C2F55] cursor-pointer print:hidden"
            >
              Nova venda
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
