import { ExternalLink, Image as ImageIcon, Minus, Play, Plus, ShoppingBag, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatBRL, getVideoEmbedInfo } from '../lib/format.ts';
import { DEFAULT_CATEGORIES, type Product, type StoreCategory } from '../types.ts';

interface ProductModalProps {
  product: Product | null;
  categories?: StoreCategory[];
  onClose: () => void;
  onAddToBag: (payload: {
    product: Product;
    size: string;
    quantity: number;
    mode: 'varejo' | 'atacado';
    personalization?: string;
  }) => void;
}

export function ProductModal({
  product,
  categories = DEFAULT_CATEGORIES,
  onClose,
  onAddToBag,
}: ProductModalProps) {
  const [size, setSize] = useState('');
  const [mode, setMode] = useState<'varejo' | 'atacado'>('varejo');
  const [quantity, setQuantity] = useState(1);
  const [personalization, setPersonalization] = useState('');
  const [mediaTab, setMediaTab] = useState<'photo' | 'video'>('photo');

  useEffect(() => {
    if (!product) return;
    setSize(product.sizes[0] || 'Único');
    setMode('varejo');
    setQuantity(1);
    setPersonalization('');
    setMediaTab('photo');
  }, [product]);

  if (!product) return null;

  const videoInfo = getVideoEmbedInfo(product.videoUrl);
  const hasVideo = videoInfo.kind !== 'none';

  const categoryLabel =
    categories.find((c) => c.id === product.category)?.label || product.category || 'Coleção';
  const unitPrice = mode === 'atacado' ? product.priceWholesale : product.priceRetail;
  const subtotal = unitPrice * quantity;

  const handleModeChange = (nextMode: 'varejo' | 'atacado') => {
    setMode(nextMode);
    if (nextMode === 'atacado' && quantity < product.minWholesaleQty) {
      setQuantity(product.minWholesaleQty);
    } else if (nextMode === 'varejo' && quantity >= product.minWholesaleQty) {
      setQuantity(1);
    }
  };

  const handleSubmit = () => {
    onAddToBag({
      product,
      size: size || product.sizes[0] || 'Único',
      quantity,
      mode,
      personalization: personalization.trim() || undefined,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-[#120D10]/70 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
    >
      <div
        className="relative bg-[#FAF7F4] max-w-4xl w-full max-h-[92dvh] overflow-y-auto grid grid-cols-1 md:grid-cols-2 border border-[#E3DAD1] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar detalhes do produto"
          className="touch-manipulation absolute top-3 right-3 sm:top-4 sm:right-4 z-10 w-10 h-10 bg-[#FAF7F4]/92 border border-[#E3DAD1] flex items-center justify-center text-[#161114] hover:bg-[#120D10] hover:text-[#FAF7F4] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="bg-[#F2ECE6] aspect-[3/4] sm:aspect-[4/3] md:aspect-auto md:min-h-[500px] relative overflow-hidden flex items-center justify-center">
          {mediaTab === 'video' && hasVideo ? (
            videoInfo.kind === 'direct' ? (
              <video
                src={videoInfo.src}
                poster={product.imageUrl}
                controls
                autoPlay
                playsInline
                className="w-full h-full object-contain bg-[#120D10]"
              />
            ) : videoInfo.kind === 'youtube' ? (
              <iframe
                src={videoInfo.src}
                title={`Vídeo de ${product.name}`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full min-h-[340px] border-0 bg-[#1E1518]"
              />
            ) : (
              <div className="p-8 text-center space-y-4">
                <img
                  src={product.imageUrl}
                  alt={product.name}
                  className="w-36 h-36 mx-auto rounded-xl object-cover border border-[#EAE0E3]"
                />
                <p className="text-sm text-[#6E5F64]">
                  Este vídeo está hospedado externamente.
                </p>
                <a
                  href={videoInfo.src}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#B83B66] rounded-full hover:bg-[#9C2F55]"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Abrir vídeo</span>
                </a>
              </div>
            )
          ) : (
            <img
              src={product.imageUrl}
              alt={product.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          )}

          {/* Photo / Video switcher */}
          {hasVideo && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 inline-flex p-1 bg-[#FAF7F4]/95 backdrop-blur-md border border-[#E3DAD1] shadow-md gap-1">
              <button
                type="button"
                onClick={() => setMediaTab('photo')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[11px] tracking-[0.06em] uppercase font-medium transition-colors cursor-pointer ${
                  mediaTab === 'photo'
                    ? 'bg-[#120D10] text-[#FAF7F4]'
                    : 'text-[#685D60] hover:text-[#161114]'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Foto</span>
              </button>
              <button
                type="button"
                onClick={() => setMediaTab('video')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[11px] tracking-[0.06em] uppercase font-medium transition-colors cursor-pointer ${
                  mediaTab === 'video'
                    ? 'bg-[#7A1F3D] text-[#FAF7F4]'
                    : 'text-[#685D60] hover:text-[#161114]'
                }`}
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Vídeo</span>
              </button>
            </div>
          )}
        </div>

        <div className="p-7 md:p-9 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div>
              <p className="text-[11px] tracking-[0.08em] uppercase text-[#7A6B6E] mb-2">
                {categoryLabel}
                {product.badge ? ` · ${product.badge}` : ''}
                {product.stock > 0 ? ` · ${product.stock} em estoque` : ' · Sob encomenda'}
              </p>
              <h2 className="font-display text-3xl md:text-[34px] font-medium text-[#161114] leading-[1.1]">
                {product.name}
              </h2>
            </div>

            <div className="flex items-baseline gap-4 pb-4 border-b border-[#E3DAD1]">
              <span className="text-2xl font-semibold text-[#161114] tabular-nums">
                {formatBRL(unitPrice)}
              </span>
              <span className="text-xs text-[#685D60]">
                {mode === 'atacado'
                  ? `Valor unitário no atacado (mín. ${product.minWholesaleQty} un.)`
                  : `Atacado: ${formatBRL(product.priceWholesale)} a partir de ${product.minWholesaleQty} un.`}
              </span>
            </div>

            <p className="text-[14px] text-[#5B5054] leading-relaxed">{product.description}</p>

            {/* Modality toggle */}
            <div>
              <p className="text-[11px] tracking-[0.08em] uppercase font-medium text-[#161114] mb-2">
                Modalidade de compra
              </p>
              <div className="inline-flex p-1 bg-[#F2ECE6] border border-[#E3DAD1] gap-1">
                <button
                  type="button"
                  onClick={() => handleModeChange('varejo')}
                  className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    mode === 'varejo'
                      ? 'bg-[#120D10] text-[#FAF7F4]'
                      : 'text-[#685D60] hover:text-[#161114]'
                  }`}
                >
                  Varejo · {formatBRL(product.priceRetail)}
                </button>
                <button
                  type="button"
                  onClick={() => handleModeChange('atacado')}
                  className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    mode === 'atacado'
                      ? 'bg-[#120D10] text-[#FAF7F4]'
                      : 'text-[#685D60] hover:text-[#161114]'
                  }`}
                >
                  Atacado · {formatBRL(product.priceWholesale)}
                </button>
              </div>
            </div>

            {/* Sizes */}
            <div>
              <p className="text-[11px] tracking-[0.08em] uppercase font-medium text-[#161114] mb-2">
                Tamanho
              </p>
              <div className="flex flex-wrap gap-2">
                {product.sizes.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setSize(option)}
                    className={`px-4 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                      size === option
                        ? 'bg-[#120D10] text-[#FAF7F4] border-[#120D10]'
                        : 'bg-white text-[#161114] border-[#DED4CA] hover:border-[#7A1F3D]'
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>

            {/* Personalization */}
            {product.allowPersonalization && (
              <div>
                <label
                  htmlFor="product-personalization"
                  className="block text-[11px] tracking-[0.06em] uppercase font-medium text-[#161114] mb-1.5"
                >
                  Embalagem presente ou observação (opcional)
                </label>
                <input
                  id="product-personalization"
                  type="text"
                  maxLength={80}
                  value={personalization}
                  onChange={(e) => setPersonalization(e.target.value)}
                  placeholder="Ex.: Cor marsala, caixa presente ou recado especial"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DED4CA] focus:outline-none focus:border-[#7A1F3D]"
                />
              </div>
            )}
          </div>

          {/* Quantity + CTA */}
          <div className="pt-5 border-t border-[#E3DAD1] flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="inline-flex items-center justify-between border border-[#DED4CA] bg-white">
              <button
                type="button"
                onClick={() =>
                  setQuantity((q) =>
                    Math.max(mode === 'atacado' ? product.minWholesaleQty : 1, q - 1)
                  )
                }
                aria-label="Diminuir quantidade"
                className="w-10 h-12 flex items-center justify-center text-[#161114] hover:bg-[#F2ECE6] cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-10 text-center text-sm font-semibold text-[#161114] tabular-nums">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(500, q + 1))}
                aria-label="Aumentar quantidade"
                className="w-10 h-12 flex items-center justify-center text-[#161114] hover:bg-[#F2ECE6] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleSubmit}
              className="flex-1 inline-flex items-center justify-center gap-2.5 px-6 py-3.5 text-[12px] tracking-[0.08em] uppercase font-medium text-[#FAF7F4] bg-[#120D10] hover:bg-[#7A1F3D] transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 stroke-[1.6]" />
              <span className="tabular-nums">Adicionar · {formatBRL(subtotal)}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
