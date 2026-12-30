import {
  ArrowRight,
  Award,
  Calendar,
  Gem,
  Heart,
  Instagram,
  LayoutGrid,
  Lock,
  MapPin,
  MessageCircle,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { CinematicIntro } from './components/CinematicIntro.tsx';
import { FloatingWidgets } from './components/FloatingWidgets.tsx';
import { Header } from './components/Header.tsx';
import { HeroSection } from './components/HeroSection.tsx';
import { ProductCard } from './components/ProductCard.tsx';
import {
  BATH_TYPES,
  BAZAR_EVENT,
  CARE_TIPS,
  CLIENT_HIGHLIGHTS,
  DEFAULT_PRODUCTS,
  DEFAULT_SETTINGS,
  NECKLACE_GUIDE,
} from './data/seed.ts';
import { useScrollReveal } from './hooks/useScrollReveal.ts';
import { syncOrderToFirestore, testConnection } from './lib/firebase.ts';
import { buildWhatsAppDirectUrl } from './lib/format.ts';
import {
  DEFAULT_CATEGORIES,
  type CartItem,
  type Order,
  type Product,
  type ProductCategory,
  type StoreCategory,
  type StoreSettings,
} from './types.ts';

const AdminLoginModal = lazy(() =>
  import('./components/AdminLoginModal.tsx').then((m) => ({ default: m.AdminLoginModal }))
);
const AdminPanel = lazy(() =>
  import('./components/AdminPanel.tsx').then((m) => ({ default: m.AdminPanel }))
);
const CartDrawer = lazy(() =>
  import('./components/CartDrawer.tsx').then((m) => ({ default: m.CartDrawer }))
);
const ProductModal = lazy(() =>
  import('./components/ProductModal.tsx').then((m) => ({ default: m.ProductModal }))
);

const CART_STORAGE_KEY = 'mz_semijoias_bag_v1';
const FAVORITES_STORAGE_KEY = 'mz_semijoias_favorites_v1';
const ADMIN_TOKEN_KEY = 'mz_semijoias_admin_token';

const FALLBACK_CATEGORY_IMAGES: Record<string, string> = {
  'colecao-be-life': '/src/assets/images/mz_editorial_feature_1798653582769.jpg',
  brincos: '/src/assets/images/mz_brinco_organico_1798653583227.jpg',
  'pulseiras-braceletes': '/src/assets/images/mz_bracelete_inspiracao_1798653596283.jpg',
  colares: '/src/assets/images/mz_colar_gota_nylon_1798653583044.jpg',
  'lencos-acessorios': '/src/assets/images/mz_lenco_cetim_1798653595668.jpg',
};

function loadInitialCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadInitialFavorites(): string[] {
  try {
    const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [categories, setCategories] = useState<StoreCategory[]>(DEFAULT_CATEGORIES);
  const [products, setProducts] = useState<Product[]>(DEFAULT_PRODUCTS);
  const [bannerVisible, setBannerVisible] = useState(true);
  const [introVisible, setIntroVisible] = useState(true);
  const [guideTab, setGuideTab] = useState<'cuidados' | 'colares' | 'banhos'>('cuidados');

  const [category, setCategory] = useState<ProductCategory | 'todos' | 'favoritos'>('todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'destaques' | 'menor' | 'maior'>('destaques');
  const [gridCols, setGridCols] = useState<3 | 4>(3);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [bagOpen, setBagOpen] = useState(false);
  const [bagItems, setBagItems] = useState<CartItem[]>(loadInitialCart);
  const [favorites, setFavorites] = useState<string[]>(loadInitialFavorites);
  const [toast, setToast] = useState<string | null>(null);

  // Admin state
  const [adminLoginOpen, setAdminLoginOpen] = useState(false);
  const [adminPanelOpen, setAdminPanelOpen] = useState(false);
  const [adminToken, setAdminToken] = useState<string>(
    () => sessionStorage.getItem(ADMIN_TOKEN_KEY) || ''
  );
  const [adminEmail, setAdminEmail] = useState<string>('');

  const showToast = useCallback((text: string) => {
    setToast(text);
    setTimeout(() => setToast((prev) => (prev === text ? null : prev)), 3000);
  }, []);

  const loadStore = async () => {
    try {
      const res = await fetch('/api/store');
      if (!res.ok) return;
      const data = await res.json();
      if (data.settings) setSettings(data.settings);
      if (Array.isArray(data.categories) && data.categories.length > 0) {
        setCategories(data.categories);
        setCategory((prev) =>
          prev === 'todos' ||
          prev === 'favoritos' ||
          data.categories.some((c: StoreCategory) => c.id === prev)
            ? prev
            : 'todos'
        );
      }
      if (Array.isArray(data.products) && data.products.length > 0) {
        setProducts(data.products);
      }
    } catch {
      // Keeps initial authentic catalog visible immediately
    }
  };

  useEffect(() => {
    testConnection();
    loadStore();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(bagItems));
    } catch {
      // Ignore storage quota errors
    }
  }, [bagItems]);

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
    } catch {
      // Ignore storage quota errors
    }
  }, [favorites]);

  useScrollReveal([products.length, category, guideTab]);

  const handleToggleFavorite = useCallback(
    (productId: string) => {
      setFavorites((prev) => {
        const exists = prev.includes(productId);
        showToast(exists ? 'Removido dos favoritos' : 'Salvo nos seus favoritos');
        return exists ? prev.filter((id) => id !== productId) : [...prev, productId];
      });
    },
    [showToast]
  );

  const handleSelectEditorialCategory = (catId: ProductCategory) => {
    setCategory(catId);
    const el = document.getElementById('colecao');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleOpenAdmin = async () => {
    try {
      const res = await fetch('/api/admin/session', {
        headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : {},
      });
      const data = await res.json();
      if (data.authenticated) {
        setAdminEmail(data.email || 'admin@x.com');
        setAdminPanelOpen(true);
        return;
      }
    } catch {
      // Fallback to login modal
    }
    setAdminLoginOpen(true);
  };

  const handleAdminLoginSuccess = (token: string, email: string) => {
    setAdminToken(token);
    setAdminEmail(email);
    sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
    setAdminLoginOpen(false);
    setAdminPanelOpen(true);
  };

  const handleAdminLogout = async () => {
    try {
      await fetch('/api/admin/logout', { method: 'POST' });
    } catch {
      // Ignore network errors
    }
    setAdminToken('');
    setAdminEmail('');
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    setAdminPanelOpen(false);
  };

  const handleAddToBag = useCallback(
    ({
      product,
      size,
      quantity,
      mode,
      personalization,
    }: {
      product: Product;
      size: string;
      quantity: number;
      mode: 'varejo' | 'atacado';
      personalization?: string;
    }) => {
      const key = `${product.id}__${size}__${mode}__${personalization || ''}`;
      const unitPrice = mode === 'atacado' ? product.priceWholesale : product.priceRetail;

      setBagItems((prev) => {
        const existing = prev.find((item) => item.key === key);
        if (existing) {
          return prev.map((item) =>
            item.key === key ? { ...item, quantity: Math.min(500, item.quantity + quantity) } : item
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
            quantity,
            mode,
            priceRetail: product.priceRetail,
            priceWholesale: product.priceWholesale,
            minWholesaleQty: product.minWholesaleQty,
            unitPrice,
            personalization,
          },
        ];
      });
      showToast(`${product.name} adicionado à sacola`);
    },
    [showToast]
  );

  const handleQuickAdd = useCallback(
    (product: Product) => {
      handleAddToBag({
        product,
        size: product.sizes[0] || 'Único',
        quantity: 1,
        mode: 'varejo',
      });
    },
    [handleAddToBag]
  );

  const handleUpdateQty = useCallback((key: string, delta: number) => {
    setBagItems((prev) =>
      prev
        .map((item) => {
          if (item.key !== key) return item;
          const nextQty = item.quantity + delta;
          if (nextQty <= 0) return null;
          const nextMode =
            item.mode === 'atacado' && nextQty < item.minWholesaleQty ? 'varejo' : item.mode;
          return {
            ...item,
            quantity: nextQty,
            mode: nextMode,
            unitPrice: nextMode === 'atacado' ? item.priceWholesale : item.priceRetail,
          };
        })
        .filter((item): item is CartItem => item !== null)
    );
  }, []);

  const handleRemoveItem = useCallback((key: string) => {
    setBagItems((prev) => prev.filter((item) => item.key !== key));
  }, []);

  const handleOrderCreated = useCallback((order: Order) => {
    syncOrderToFirestore(order).catch(() => {});
  }, []);

  const bagCount = bagItems.reduce((sum, item) => sum + item.quantity, 0);

  const spotlightProduct = useMemo(() => {
    return (
      products.find((p) => p.id === 'bracelete-inspiracao' && p.active) ||
      products.find((p) => p.id === 'pulseira-riviera-baguete' && p.active) ||
      products.find((p) => p.featured && p.active) ||
      products[0] ||
      null
    );
  }, [products]);

  const visibleProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (!p.active) return false;
      if (category === 'favoritos') {
        if (!favorites.includes(p.id)) return false;
      } else if (category !== 'todos' && p.category !== category) {
        return false;
      }
      if (q) {
        const hay = `${p.name} ${p.description} ${p.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'menor') {
      return [...list].sort((a, b) => a.priceRetail - b.priceRetail);
    }
    if (sortBy === 'maior') {
      return [...list].sort((a, b) => b.priceRetail - a.priceRetail);
    }
    return [...list].sort((a, b) => Number(b.featured) - Number(a.featured));
  }, [products, category, favorites, searchQuery, sortBy]);

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#FAF7F6] text-[#1C1417]">
      {introVisible && (
        <CinematicIntro
          storeName={settings.storeName}
          instagramHandle={settings.instagramHandle}
          onComplete={() => setIntroVisible(false)}
        />
      )}

      {/* Slim obsidian announcement bar */}
      {bannerVisible && settings.announcement && (
        <div className="bg-[#160F12] text-[#EED9C4] text-[11px] tracking-[0.09em] py-2 px-10 text-center relative border-b border-[#FAF7F6]/10">
          <p className="truncate">{settings.announcement}</p>
          <button
            type="button"
            onClick={() => setBannerVisible(false)}
            aria-label="Fechar aviso"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#EED9C4]/70 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Header with official Maira Zonta diamond-M logo */}
      <Header
        storeName={settings.storeName}
        bagCount={bagCount}
        onOpenBag={() => setBagOpen(true)}
      />

      <main className="flex-1">
        {/* 1. FULL-BLEED HAUTE-JOAILLERIE CAMPAIGN HERO */}
        <HeroSection
          settings={settings}
          spotlightProduct={spotlightProduct}
          onSelectProduct={setSelectedProduct}
        />

        {/* 2. ASYMMETRIC LOOKBOOK CATEGORY GATEWAYS */}
        <section id="categorias" className="max-w-[1360px] mx-auto px-5 md:px-10 pt-20 md:pt-28">
          <div className="reveal flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
            <div className="space-y-2.5">
              <div className="flex items-center gap-3">
                <span className="h-[1px] w-8 bg-[#B8935A]" aria-hidden="true" />
                <span className="text-[11px] tracking-[0.14em] uppercase text-[#7D6B71] font-medium">
                  Universo {settings.storeName}
                </span>
              </div>
              <h2 className="font-display text-4xl md:text-[50px] font-normal text-[#1C1417] leading-[1.06]">
                Explore nossas <em className="italic text-[#6E2C42]">coleções</em>
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setCategory('todos');
                document.getElementById('colecao')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="group touch-manipulation inline-flex items-center gap-2.5 text-[12px] tracking-[0.08em] uppercase font-medium text-[#1C1417] hover:text-[#6E2C42] transition-colors cursor-pointer pb-1 border-b border-[#1C1417]/30 hover:border-[#6E2C42]"
            >
              <span>Ver toda a vitrine</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-5">
            {categories.slice(0, 4).map((tile, idx) => {
              const tileImage =
                tile.imageUrl ||
                products.find((p) => p.category === tile.id)?.imageUrl ||
                FALLBACK_CATEGORY_IMAGES[tile.id] ||
                '/src/assets/images/mz_editorial_feature_1798653582769.jpg';
              const spanClass =
                idx === 0
                  ? 'lg:col-span-5 aspect-[3/4] lg:aspect-auto lg:min-h-[540px]'
                  : idx === 1
                  ? 'lg:col-span-3 aspect-[3/4] lg:aspect-auto lg:min-h-[540px]'
                  : 'lg:col-span-2 aspect-[3/4] lg:aspect-auto lg:min-h-[540px]';
              return (
                <button
                  key={tile.id}
                  type="button"
                  onClick={() => handleSelectEditorialCategory(tile.id)}
                  style={{ transitionDelay: `${idx * 60}ms` }}
                  className={`reveal group relative overflow-hidden bg-[#F0E6E9] border border-[#E5DADE] text-left cursor-pointer ${spanClass}`}
                >
                  <img
                    src={tileImage}
                    alt={tile.label}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.06]"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#160F12]/88 via-[#160F12]/22 to-transparent"
                  />
                  <div className="absolute inset-x-0 bottom-0 p-6 flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[10px] tracking-[0.14em] uppercase text-[#E7CBA0] mb-1">
                        0{idx + 1}
                      </p>
                      <h3
                        className={`font-display font-normal text-[#FAF7F6] leading-[1.1] ${
                          idx === 0 ? 'text-3xl md:text-[34px]' : 'text-2xl'
                        }`}
                      >
                        {tile.label}
                      </h3>
                      {idx <= 1 && (
                        <p className="text-xs text-[#FAF7F6]/82 mt-1.5 line-clamp-2">
                          {tile.subtitle || 'Ver peças desta linha'}
                        </p>
                      )}
                    </div>
                    <span className="w-9 h-9 border border-[#FAF7F6]/35 flex items-center justify-center text-[#FAF7F6] shrink-0 transition-all duration-300 group-hover:bg-[#E7CBA0] group-hover:border-[#E7CBA0] group-hover:text-[#160F12]">
                      <ArrowRight className="w-4 h-4 stroke-[1.5]" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 3. SEMIJOIAS CATALOG GRID */}
        <section id="colecao" className="max-w-[1360px] mx-auto px-5 md:px-10 py-20 md:py-28">
          <div className="reveal flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
            <div className="space-y-2.5">
              <div className="flex items-center gap-3">
                <span className="h-[1px] w-8 bg-[#B8935A]" aria-hidden="true" />
                <span className="text-[11px] tracking-[0.14em] uppercase text-[#7D6B71] font-medium">
                  Catálogo {settings.instagramHandle}
                </span>
              </div>
              <h2 className="font-display text-4xl md:text-[50px] font-normal text-[#1C1417] leading-[1.06]">
                Peças em <em className="italic text-[#6E2C42]">destaque</em>
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 sm:flex-none">
                <Search className="w-4 h-4 text-[#7D6B71] absolute left-3.5 top-1/2 -translate-y-1/2 stroke-[1.6]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar riviera, brinco, escapulário..."
                  className="w-full sm:w-64 pl-10 pr-4 py-2.5 text-[13px] bg-white border border-[#E0D2D6] focus:outline-none focus:border-[#6E2C42] transition-colors"
                />
              </div>
              <select
                aria-label="Ordenar produtos"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'destaques' | 'menor' | 'maior')}
                className="px-4 py-2.5 text-[13px] bg-white border border-[#E0D2D6] focus:outline-none focus:border-[#6E2C42] cursor-pointer"
              >
                <option value="destaques">Destaques</option>
                <option value="menor">Menor preço</option>
                <option value="maior">Maior preço</option>
              </select>
              <button
                type="button"
                onClick={() => setGridCols((c) => (c === 3 ? 4 : 3))}
                title={gridCols === 3 ? 'Alternar para 4 colunas' : 'Alternar para 3 colunas'}
                className="hidden xl:inline-flex items-center gap-1.5 px-4 py-2.5 text-[12px] tracking-[0.04em] text-[#5D4E53] bg-white border border-[#E0D2D6] hover:border-[#6E2C42] hover:text-[#6E2C42] transition-colors cursor-pointer"
              >
                <LayoutGrid className="w-3.5 h-3.5 stroke-[1.6]" />
                <span className="tabular-nums">{gridCols} col.</span>
              </button>
            </div>
          </div>

          {/* Hairline underline category tabs */}
          <div className="flex items-center gap-7 sm:gap-8 overflow-x-auto border-b border-[#E5DADE] mb-12">
            {[{ id: 'todos', label: 'Todos' }, ...categories].map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`touch-manipulation pb-4 text-[12px] tracking-[0.07em] uppercase font-medium border-b transition-all duration-300 whitespace-nowrap shrink-0 cursor-pointer ${
                  category === cat.id
                    ? 'border-[#6E2C42] text-[#1C1417]'
                    : 'border-transparent text-[#7D6B71] hover:text-[#1C1417]'
                }`}
              >
                {cat.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setCategory('favoritos')}
              className={`touch-manipulation pb-4 inline-flex items-center gap-1.5 text-[12px] tracking-[0.07em] uppercase font-medium border-b transition-all duration-300 whitespace-nowrap shrink-0 cursor-pointer ${
                category === 'favoritos'
                  ? 'border-[#6E2C42] text-[#1C1417]'
                  : 'border-transparent text-[#7D6B71] hover:text-[#1C1417]'
              }`}
            >
              <Heart className="w-3.5 h-3.5 stroke-[1.6]" />
              <span className="tabular-nums">Favoritos ({favorites.length})</span>
            </button>
          </div>

          {visibleProducts.length === 0 ? (
            <div className="bg-white border border-[#E5DADE] p-16 text-center space-y-3">
              <p className="font-display text-3xl font-normal text-[#1C1417]">
                {category === 'favoritos'
                  ? 'Sua lista de favoritos está vazia'
                  : 'Nenhuma peça encontrada'}
              </p>
              <p className="text-sm text-[#6C5D62]">
                {category === 'favoritos'
                  ? 'Toque no coração das peças que você mais gostar para salvá-las aqui.'
                  : 'Limpe a busca ou explore outra categoria da coleção.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setCategory('todos');
                  setSearchQuery('');
                }}
                className="mt-3 px-6 py-3 text-[12px] tracking-[0.08em] uppercase font-medium text-[#FAF7F6] bg-[#160F12] hover:bg-[#6E2C42] transition-colors cursor-pointer"
              >
                Ver todas as peças
              </button>
            </div>
          ) : (
            <div
              className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 ${
                gridCols === 4 ? 'xl:grid-cols-4' : 'xl:grid-cols-3'
              } gap-x-7 gap-y-12`}
            >
              {visibleProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  categories={categories}
                  isFavorite={favorites.includes(product.id)}
                  onToggleFavorite={handleToggleFavorite}
                  onQuickView={setSelectedProduct}
                  onQuickAdd={handleQuickAdd}
                />
              ))}
            </div>
          )}
        </section>

        {/* 4. ESPRESSO-PLUM CAMPAIGN: MANIFESTO + BAZAR DAS AMIGAS & GRUPO VIP */}
        <section
          id="bazar"
          className="cv-auto bg-[#160F12] text-[#FAF7F6] relative overflow-hidden"
        >
          <div
            id="sobre"
            className="relative max-w-[1360px] mx-auto px-5 md:px-10 py-20 md:py-28 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-stretch"
          >
            <div className="reveal lg:col-span-5 flex flex-col">
              <div className="p-3 border border-[#E7CBA0]/25 h-full">
                <div className="w-full h-full min-h-[340px] sm:min-h-[420px] overflow-hidden bg-[#241A1F]">
                  <img
                    src="/src/assets/images/mz_editorial_feature_1798653582769.jpg"
                    alt="Coleção Be Life Maira Zonta — Escapulário em ouro 18k com cruz lisa e cristal"
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-500 hover:scale-[1.04]"
                  />
                </div>
              </div>
            </div>

            <div className="reveal lg:col-span-7 flex flex-col justify-center space-y-8">
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <span className="h-[1px] w-10 bg-[#E7CBA0]" aria-hidden="true" />
                  <span className="text-[11px] tracking-[0.16em] uppercase text-[#E7CBA0] font-normal">
                    {BAZAR_EVENT.eyebrow} · Grupo VIP
                  </span>
                </div>

                <blockquote className="font-display text-3xl sm:text-4xl md:text-[46px] font-normal leading-[1.12] text-[#FAF7F6] italic text-balance">
                  “Use todas as suas semijoias bonitas todos os dias. A ocasião especial é estar
                  com vida.”
                </blockquote>

                <p className="text-[15px] md:text-[16px] text-[#D7C9CC] leading-[1.72] max-w-xl">
                  {BAZAR_EVENT.subtitle}
                </p>
              </div>

              <div className="divide-y divide-[#FAF7F6]/12 border-y border-[#FAF7F6]/12">
                <div className="py-4 flex items-center gap-4">
                  <Calendar className="w-5 h-5 text-[#E7CBA0] stroke-[1.5] shrink-0" />
                  <div>
                    <p className="font-medium text-[#FAF7F6]">{BAZAR_EVENT.title}</p>
                    <p className="text-sm text-[#C7B9BC] mt-0.5">
                      {BAZAR_EVENT.date} · {BAZAR_EVENT.time}
                    </p>
                  </div>
                </div>
                <div className="py-4 flex items-center gap-4">
                  <MapPin className="w-5 h-5 text-[#E7CBA0] stroke-[1.5] shrink-0" />
                  <div>
                    <p className="font-medium text-[#FAF7F6]">Local do Encontro</p>
                    <p className="text-sm text-[#C7B9BC] mt-0.5">{BAZAR_EVENT.address}</p>
                  </div>
                </div>
                <div className="py-4 flex items-center gap-4">
                  <Gem className="w-5 h-5 text-[#E7CBA0] stroke-[1.5] shrink-0" />
                  <div>
                    <p className="font-medium text-[#FAF7F6]">Grupo VIP &amp; Novidades</p>
                    <p className="text-sm text-[#C7B9BC] mt-0.5">
                      Acesso antecipado à Coleção Be Life, reposições Vip Gold @qsbauru e condições
                      especiais.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-1">
                <a
                  href={buildWhatsAppDirectUrl(
                    settings.whatsappNumber,
                    'Olá Maira! Gostaria de entrar no Grupo VIP e saber mais sobre o Bazar das Amigas!'
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="touch-manipulation inline-flex items-center gap-2.5 px-7 py-3.5 text-[12px] tracking-[0.09em] uppercase font-medium text-[#160F12] bg-[#E7CBA0] hover:bg-[#FAF7F6] transition-colors"
                >
                  <MessageCircle className="w-4 h-4 stroke-[1.6]" />
                  <span>Entrar no Grupo VIP</span>
                </a>
                <a
                  href={settings.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="touch-manipulation inline-flex items-center gap-2.5 px-7 py-3.5 text-[12px] tracking-[0.09em] uppercase font-medium text-[#FAF7F6] border border-[#FAF7F6]/28 hover:border-[#E7CBA0] hover:text-[#E7CBA0] transition-colors"
                >
                  <Instagram className="w-4 h-4 stroke-[1.6]" />
                  <span>{settings.instagramHandle}</span>
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* 5. INTERACTIVE EDITORIAL GUIDE: CUIDADOS, QUAL COLAR USAR & TIPOS DE BANHO */}
        <section id="guia" className="cv-auto bg-[#F3ECEE]/75 border-b border-[#E5DADE]">
          <div className="max-w-[1360px] mx-auto px-5 md:px-10 py-20 md:py-24">
            <div className="reveal flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
              <div className="space-y-2.5">
                <div className="flex items-center gap-3">
                  <span className="h-[1px] w-8 bg-[#B8935A]" aria-hidden="true" />
                  <span className="text-[11px] tracking-[0.14em] uppercase text-[#7D6B71] font-medium">
                    Dicas {settings.instagramHandle}
                  </span>
                </div>
                <h2 className="font-display text-4xl md:text-[48px] font-normal text-[#1C1417] leading-[1.06]">
                  Guia de <em className="italic text-[#6E2C42]">cuidados</em> &amp; estilo
                </h2>
              </div>

              <div className="flex items-center gap-6 border-b border-[#DECED3] overflow-x-auto">
                {[
                  { id: 'cuidados', label: 'Cuidados' },
                  { id: 'colares', label: 'Qual colar usar?' },
                  { id: 'banhos', label: 'Tipos de banho' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setGuideTab(tab.id as 'cuidados' | 'colares' | 'banhos')}
                    className={`touch-manipulation pb-3 text-[12px] tracking-[0.07em] uppercase font-medium border-b transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      guideTab === tab.id
                        ? 'border-[#6E2C42] text-[#1C1417]'
                        : 'border-transparent text-[#7D6B71] hover:text-[#1C1417]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {guideTab === 'cuidados' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-[#E5DADE] border border-[#E5DADE]">
                {CARE_TIPS.map((tip) => (
                  <div key={tip.num} className="bg-[#FAF7F6] p-7 space-y-2.5">
                    <span className="font-display text-2xl text-[#B8935A] tabular-nums">
                      {tip.num}.
                    </span>
                    <h3 className="font-display text-2xl font-medium text-[#1C1417]">
                      {tip.title}
                    </h3>
                    <p className="text-sm text-[#6C5D62] leading-relaxed">{tip.text}</p>
                  </div>
                ))}
              </div>
            )}

            {guideTab === 'colares' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-[#E5DADE] border border-[#E5DADE]">
                {NECKLACE_GUIDE.map((item) => (
                  <div key={item.neckline} className="bg-[#FAF7F6] p-6 space-y-2">
                    <p className="text-[11px] tracking-[0.1em] uppercase text-[#6E2C42] font-semibold">
                      Decote
                    </p>
                    <h3 className="font-display text-2xl font-medium text-[#1C1417]">
                      {item.neckline}
                    </h3>
                    <p className="text-sm text-[#6C5D62] leading-relaxed">{item.tip}</p>
                  </div>
                ))}
              </div>
            )}

            {guideTab === 'banhos' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {BATH_TYPES.map((item) => (
                  <div
                    key={item.tier}
                    className={`p-7 border transition-colors ${
                      item.highlighted
                        ? 'bg-[#160F12] text-[#FAF7F6] border-[#E7CBA0]/50'
                        : 'bg-[#FAF7F6] text-[#1C1417] border-[#E5DADE]'
                    }`}
                  >
                    <p
                      className={`text-[10px] tracking-[0.14em] uppercase mb-3 ${
                        item.highlighted ? 'text-[#E7CBA0]' : 'text-[#8C7A80]'
                      }`}
                    >
                      {item.highlighted ? 'Nossa Garantia' : 'Comparativo'}
                    </p>
                    <h3 className="font-display text-2xl font-medium leading-snug mb-2">
                      {item.tier}
                    </h3>
                    <p
                      className={`text-sm leading-relaxed ${
                        item.highlighted ? 'text-[#D7C9CC]' : 'text-[#6C5D62]'
                      }`}
                    >
                      {item.detail}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 6. CLIENT LOOKBOOK */}
        <section id="clientes" className="cv-auto max-w-[1360px] mx-auto px-5 md:px-10 py-20 md:py-28">
          <div className="reveal flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
            <div className="space-y-2.5">
              <div className="flex items-center gap-3">
                <span className="h-[1px] w-8 bg-[#B8935A]" aria-hidden="true" />
                <span className="text-[11px] tracking-[0.14em] uppercase text-[#7D6B71] font-medium">
                  Comunidade {settings.instagramHandle}
                </span>
              </div>
              <h2 className="font-display text-4xl md:text-[48px] font-normal text-[#1C1417] leading-[1.06]">
                Quem brilha com <em className="italic text-[#6E2C42]">Maira Zonta</em>
              </h2>
            </div>

            <a
              href={settings.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center gap-2 text-[12px] tracking-[0.08em] uppercase font-medium text-[#6E2C42] hover:text-[#1C1417] transition-colors"
            >
              <Instagram className="w-4 h-4 stroke-[1.6]" />
              <span className="nav-link-underline">Seguir no Instagram</span>
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {CLIENT_HIGHLIGHTS.map((item, idx) => (
              <figure
                key={item.customerName}
                style={{ transitionDelay: `${idx * 70}ms` }}
                className="reveal group bg-transparent flex flex-col"
              >
                <div className="aspect-[4/3] bg-[#F0E6E9] overflow-hidden border border-[#E5DADE]">
                  <img
                    src={item.imageUrl}
                    alt={`${item.product} — cliente ${item.customerName}`}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.05]"
                  />
                </div>
                <div className="pt-5 flex-1 flex flex-col justify-between gap-5">
                  <div className="space-y-3">
                    <p className="text-[11px] tracking-[0.1em] uppercase text-[#B8935A] font-medium tabular-nums">
                      Avaliação 5,0 / 5 · Cliente Verificada
                    </p>
                    <blockquote className="font-display text-[22px] text-[#1C1417] leading-[1.35] italic">
                      “{item.quote}”
                    </blockquote>
                  </div>
                  <figcaption className="text-[12px] text-[#6C5D62] pt-4 border-t border-[#E5DADE]">
                    <span className="font-semibold text-[#1C1417]">{item.customerName}</span> ·{' '}
                    {item.city}
                    <br />
                    <span className="text-[#87767C]">{item.product}</span>
                  </figcaption>
                </div>
              </figure>
            ))}
          </div>
        </section>

        {/* 7. RESTRAINED ASSURANCE STRIP */}
        <section className="cv-auto border-t border-[#E5DADE] bg-[#F3ECEE]/75">
          <div className="max-w-[1360px] mx-auto px-5 md:px-10 py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="flex items-start gap-3.5">
              <ShieldCheck className="w-5 h-5 text-[#6E2C42] stroke-[1.5] shrink-0 mt-0.5" />
              <div>
                <p className="text-[13px] font-semibold text-[#1C1417] tracking-[0.02em]">
                  Garantia em cada detalhe
                </p>
                <p className="text-xs text-[#6C5D62] mt-1 leading-relaxed">
                  Peças hipoalergênicas com banho de ouro 18k selecionado.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <Award className="w-5 h-5 text-[#6E2C42] stroke-[1.5] shrink-0 mt-0.5" />
              <div>
                <p className="text-[13px] font-semibold text-[#1C1417] tracking-[0.02em]">
                  Vip Gold @qsbauru
                </p>
                <p className="text-xs text-[#6C5D62] mt-1 leading-relaxed">
                  Acabamento de alta joalheria com brilho duradouro.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <Sparkles className="w-5 h-5 text-[#6E2C42] stroke-[1.5] shrink-0 mt-0.5" />
              <div>
                <p className="text-[13px] font-semibold text-[#1C1417] tracking-[0.02em]">
                  Embalagem presenteável
                </p>
                <p className="text-xs text-[#6C5D62] mt-1 leading-relaxed">
                  Cada semijoia acompanha cuidado especial para presentear.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <MessageCircle className="w-5 h-5 text-[#6E2C42] stroke-[1.5] shrink-0 mt-0.5" />
              <div>
                <p className="text-[13px] font-semibold text-[#1C1417] tracking-[0.02em]">
                  WhatsApp direto
                </p>
                <p className="text-xs text-[#6C5D62] mt-1 leading-relaxed">
                  {settings.whatsappDisplay} · consultoria e parcelamento em até 3x.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* COUTURE ESPRESSO-PLUM FOOTER */}
      <footer className="cv-auto bg-[#160F12] text-[#EADFE2] border-t border-[#FAF7F6]/10">
        <div className="max-w-[1360px] mx-auto px-5 md:px-10 pt-16 pb-10">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-14 border-b border-[#FAF7F6]/12">
            <div className="space-y-4">
              <div className="flex items-center gap-3.5">
                <span className="w-12 h-12 rounded-full overflow-hidden bg-[#F6F2F3] ring-1 ring-[#E7CBA0]/45 flex items-center justify-center shrink-0">
                  <img
                    src="/assets/products/logo-maira-zonta.png"
                    alt={`${settings.storeName} Semijoias`}
                    className="w-full h-full object-contain p-0.5"
                  />
                </span>
                <div className="leading-none">
                  <span className="block font-display text-2xl font-normal tracking-[0.03em] text-[#FAF7F6]">
                    {settings.storeName}
                  </span>
                  <span className="block text-[10px] tracking-[0.22em] uppercase text-[#E7CBA0] mt-1">
                    Semijoias
                  </span>
                </div>
              </div>
              <p className="text-[13px] text-[#BFB0B5] leading-relaxed max-w-xs">
                {settings.bio}
              </p>
            </div>

            <div className="space-y-3.5 text-[13px]">
              <p className="text-[11px] tracking-[0.14em] uppercase text-[#E7CBA0] font-medium">
                Coleções
              </p>
              <ul className="space-y-2.5 text-[#CBBBC0]">
                {categories.slice(0, 6).map((cat) => (
                  <li key={cat.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectEditorialCategory(cat.id)}
                      className="hover:text-[#E7CBA0] transition-colors cursor-pointer"
                    >
                      {cat.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3.5 text-[13px]">
              <p className="text-[11px] tracking-[0.14em] uppercase text-[#E7CBA0] font-medium">
                Maira Zonta
              </p>
              <ul className="space-y-2.5 text-[#CBBBC0]">
                <li>
                  <a href="#categorias" className="hover:text-[#E7CBA0] transition-colors">
                    Coleções
                  </a>
                </li>
                <li>
                  <a href="#bazar" className="hover:text-[#E7CBA0] transition-colors">
                    Bazar das Amigas
                  </a>
                </li>
                <li>
                  <a href="#guia" className="hover:text-[#E7CBA0] transition-colors">
                    Guia de cuidados
                  </a>
                </li>
                <li>
                  <a href="#clientes" className="hover:text-[#E7CBA0] transition-colors">
                    Clientes reais
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-3.5 text-[13px]">
              <p className="text-[11px] tracking-[0.14em] uppercase text-[#E7CBA0] font-medium">
                Atendimento
              </p>
              <ul className="space-y-2.5 text-[#CBBBC0]">
                <li>
                  <a
                    href={buildWhatsAppDirectUrl(
                      settings.whatsappNumber,
                      'Olá Maira! Gostaria de fazer um pedido.'
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#E7CBA0] transition-colors"
                  >
                    WhatsApp: {settings.whatsappDisplay}
                  </a>
                </li>
                <li>
                  <a
                    href={settings.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#E7CBA0] transition-colors"
                  >
                    Instagram: {settings.instagramHandle}
                  </a>
                </li>
                <li className="text-[#AFA0A5]">{settings.cityState}</li>
              </ul>
            </div>
          </div>

          <div className="pt-8 flex flex-col items-center gap-3 text-center">
            <p className="text-xs text-[#A6969B]">{settings.footerNote}</p>
            <div className="flex items-center justify-center gap-3 flex-wrap">
              {/* Admin panel access centered cleanly at the bottom of the footer */}
              <button
                type="button"
                onClick={handleOpenAdmin}
                className="touch-manipulation inline-flex items-center gap-1.5 px-4 py-1.5 text-[12px] tracking-[0.04em] text-[#CBBBC0] hover:text-[#E7CBA0] transition-colors border border-[#FAF7F6]/12 hover:border-[#E7CBA0]/40 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Painel Admin</span>
              </button>
              <button
                type="button"
                onClick={() => setIntroVisible(true)}
                className="touch-manipulation inline-flex items-center px-3 py-1.5 text-[11px] tracking-[0.08em] uppercase text-[#A6969B] hover:text-[#E7CBA0] transition-colors cursor-pointer"
              >
                Rever intro
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* Couture toast confirmation */}
      {toast && (
        <div className="fixed top-22 right-5 z-40 animate-fade-up bg-[#160F12] text-[#FAF7F6] border border-[#E7CBA0]/30 text-[13px] px-5 py-3 shadow-[0_14px_36px_rgba(22,15,18,0.34)] flex items-center gap-4">
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => {
              setToast(null);
              setBagOpen(true);
            }}
            className="text-[11px] tracking-[0.08em] uppercase font-medium text-[#E7CBA0] hover:text-white cursor-pointer whitespace-nowrap"
          >
            Ver sacola
          </button>
        </div>
      )}

      <FloatingWidgets settings={settings} />

      <Suspense fallback={null}>
        {selectedProduct && (
          <ProductModal
            product={selectedProduct}
            categories={categories}
            onClose={() => setSelectedProduct(null)}
            onAddToBag={handleAddToBag}
          />
        )}

        {bagOpen && (
          <CartDrawer
            open={bagOpen}
            items={bagItems}
            settings={settings}
            onClose={() => setBagOpen(false)}
            onUpdateQty={handleUpdateQty}
            onRemoveItem={handleRemoveItem}
            onClearBag={() => setBagItems([])}
            onOrderCreated={handleOrderCreated}
          />
        )}

        {adminLoginOpen && (
          <AdminLoginModal
            open={adminLoginOpen}
            onClose={() => setAdminLoginOpen(false)}
            onSuccess={handleAdminLoginSuccess}
          />
        )}

        {adminPanelOpen && (
          <AdminPanel
            open={adminPanelOpen}
            token={adminToken}
            adminEmail={adminEmail || 'admin@x.com'}
            onClose={() => setAdminPanelOpen(false)}
            onLogout={handleAdminLogout}
            onDataChanged={loadStore}
          />
        )}
      </Suspense>
    </div>
  );
}
