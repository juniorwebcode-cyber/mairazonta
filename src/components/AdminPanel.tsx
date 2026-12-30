import {
  Calculator,
  Check,
  Cloud,
  Edit2,
  LogOut,
  MessageCircle,
  Package,
  Play,
  Plus,
  Search,
  Settings,
  ShoppingBag,
  Tag,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  FIREBASE_DATABASE_ID,
  FIREBASE_PROJECT_ID,
  auth,
  signInAdminWithGoogle,
  signOutFirebase,
  syncCatalogToFirestore,
} from '../lib/firebase.ts';
import { buildWhatsAppDirectUrl, formatBRL, getPaymentLabel, getVideoEmbedInfo } from '../lib/format.ts';
import {
  DEFAULT_CATEGORIES,
  GALLERY_PRESETS,
  type Order,
  type OrderStatus,
  type Product,
  type ProductCategory,
  type StoreCategory,
  type StoreSettings,
} from '../types.ts';
import { AdminPOS } from './AdminPOS.tsx';

interface AdminPanelProps {
  open: boolean;
  token: string;
  adminEmail: string;
  onClose: () => void;
  onLogout: () => void;
  onDataChanged: () => void;
}

type Tab = 'resumo' | 'pdv' | 'produtos' | 'categorias' | 'pedidos' | 'config' | 'firebase';

const STATUS_LABELS: Record<OrderStatus, string> = {
  pendente: 'Pendente',
  producao: 'Em produção',
  enviado: 'Enviado',
  concluido: 'Concluído',
  cancelado: 'Cancelado',
};

const EMPTY_FORM: {
  id?: string;
  name: string;
  category: ProductCategory;
  description: string;
  priceRetail: string;
  priceWholesale: string;
  minWholesaleQty: string;
  imageUrl: string;
  videoUrl: string;
  sizes: string;
  badge: string;
  stock: string;
  allowPersonalization: boolean;
  featured: boolean;
  active: boolean;
} = {
  name: '',
  category: 'conjuntos',
  description: '',
  priceRetail: '89.90',
  priceWholesale: '64.00',
  minWholesaleQty: '6',
  imageUrl: '/src/assets/images/mz_bracelete_inspiracao_1798653596283.jpg',
  videoUrl: '',
  sizes: 'Único',
  badge: '',
  stock: '20',
  allowPersonalization: false,
  featured: false,
  active: true,
};

export function AdminPanel({
  open,
  token,
  adminEmail,
  onClose,
  onLogout,
  onDataChanged,
}: AdminPanelProps) {
  const [tab, setTab] = useState<Tab>('resumo');
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<StoreCategory[]>(DEFAULT_CATEGORIES);
  const [orders, setOrders] = useState<Order[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Product editor state
  const [searchProduct, setSearchProduct] = useState('');
  const [editingProduct, setEditingProduct] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [savingProduct, setSavingProduct] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);

  // Category editor state
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [catForm, setCatForm] = useState<{ label: string; subtitle: string; imageUrl: string }>({
    label: '',
    subtitle: '',
    imageUrl: '',
  });
  const [savingCategory, setSavingCategory] = useState(false);
  const [uploadingCatImage, setUploadingCatImage] = useState(false);
  const [deletingCategory, setDeletingCategory] = useState<StoreCategory | null>(null);
  const [reassignTargetId, setReassignTargetId] = useState('');

  // Orders filter
  const [orderFilter, setOrderFilter] = useState<OrderStatus | 'todos'>('todos');

  // Firebase sync state
  const [fbUserEmail, setFbUserEmail] = useState<string | null>(auth.currentUser?.email || null);
  const [syncingFb, setSyncingFb] = useState(false);

  const authHeaders = useMemo(
    () => ({
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    }),
    [token]
  );

  const notify = (type: 'ok' | 'err', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 4000);
  };

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/dashboard', { headers: authHeaders });
      if (res.status === 401) {
        onLogout();
        return;
      }
      const data = await res.json();
      setProducts(data.products || []);
      if (Array.isArray(data.categories) && data.categories.length > 0) {
        setCategories(data.categories);
      }
      setOrders(data.orders || []);
      setSettings(data.settings || null);
    } catch {
      notify('err', 'Não foi possível carregar os dados do painel.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    loadDashboard();
    setFbUserEmail(auth.currentUser?.email || null);
  }, [open]);

  if (!open) return null;

  const activeCount = products.filter((p) => p.active).length;
  const videosCount = products.filter((p) => Boolean(p.videoUrl)).length;
  const pendingOrdersCount = orders.filter((o) => o.status === 'pendente').length;
  const todayStr = new Date().toISOString().slice(0, 10);
  const pdvTodayTotal = orders
    .filter(
      (o) =>
        o.origin === 'pdv' &&
        o.status !== 'cancelado' &&
        o.createdAt.slice(0, 10) === todayStr
    )
    .reduce((sum, o) => sum + o.total, 0);
  const pdvTodayCount = orders.filter(
    (o) =>
      o.origin === 'pdv' &&
      o.status !== 'cancelado' &&
      o.createdAt.slice(0, 10) === todayStr
  ).length;
  const totalRevenue = orders
    .filter((o) => o.status !== 'cancelado')
    .reduce((sum, o) => sum + o.total, 0);

  const filteredProducts = products.filter((p) =>
    p.name.toLowerCase().includes(searchProduct.trim().toLowerCase())
  );

  const filteredOrders =
    orderFilter === 'todos' ? orders : orders.filter((o) => o.status === orderFilter);

  const openNewProduct = () => {
    setForm({
      ...EMPTY_FORM,
      category: categories[0]?.id || 'conjuntos',
    });
    setEditingProduct(true);
  };

  const openNewCategoryForm = () => {
    setEditingCategoryId(null);
    setCatForm({ label: '', subtitle: '', imageUrl: '' });
  };

  const openEditCategoryForm = (cat: StoreCategory) => {
    setEditingCategoryId(cat.id);
    setCatForm({
      label: cat.label,
      subtitle: cat.subtitle || '',
      imageUrl: cat.imageUrl || '',
    });
  };

  const handleUploadCategoryImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCatImage(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Falha ao ler arquivo.'));
        reader.readAsDataURL(file);
      });
      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ dataUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify('err', data.error || 'Erro ao enviar imagem.');
        return;
      }
      setCatForm((prev) => ({ ...prev, imageUrl: data.url }));
      notify('ok', 'Imagem da categoria enviada.');
    } catch {
      notify('err', 'Falha no envio da imagem.');
    } finally {
      setUploadingCatImage(false);
    }
  };

  const handleSaveCategory = async (e: FormEvent) => {
    e.preventDefault();
    const label = catForm.label.trim();
    if (label.length < 2) {
      notify('err', 'Informe um nome com pelo menos 2 caracteres.');
      return;
    }
    setSavingCategory(true);
    try {
      const url = editingCategoryId
        ? `/api/admin/categories/${editingCategoryId}`
        : '/api/admin/categories';
      const method = editingCategoryId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: authHeaders,
        body: JSON.stringify({
          label,
          subtitle: catForm.subtitle.trim(),
          imageUrl: catForm.imageUrl.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify('err', data.error || 'Erro ao salvar categoria.');
        return;
      }
      if (Array.isArray(data.categories)) {
        setCategories(data.categories);
      }
      openNewCategoryForm();
      onDataChanged();
      notify('ok', editingCategoryId ? 'Categoria atualizada.' : 'Categoria criada com sucesso.');
    } catch {
      notify('err', 'Erro de conexão ao salvar categoria.');
    } finally {
      setSavingCategory(false);
    }
  };

  const requestDeleteCategory = (cat: StoreCategory) => {
    if (categories.length <= 1) {
      notify('err', 'Mantenha pelo menos uma categoria na loja.');
      return;
    }
    const fallback = categories.find((c) => c.id !== cat.id)?.id || '';
    setReassignTargetId(fallback);
    setDeletingCategory(cat);
  };

  const confirmDeleteCategory = async () => {
    if (!deletingCategory) return;
    try {
      const res = await fetch(`/api/admin/categories/${deletingCategory.id}`, {
        method: 'DELETE',
        headers: authHeaders,
        body: JSON.stringify({ reassignTo: reassignTargetId }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify('err', data.error || 'Não foi possível remover a categoria.');
        return;
      }
      if (Array.isArray(data.categories)) setCategories(data.categories);
      if (Array.isArray(data.products)) setProducts(data.products);
      if (editingCategoryId === deletingCategory.id) openNewCategoryForm();
      const moved = Number(data.movedCount || 0);
      setDeletingCategory(null);
      onDataChanged();
      notify(
        'ok',
        moved > 0
          ? `Categoria removida e ${moved} produto(s) movido(s) automaticamente.`
          : 'Categoria removida com sucesso.'
      );
    } catch {
      notify('err', 'Erro de conexão ao remover categoria.');
    }
  };

  const openEditProduct = (p: Product) => {
    setForm({
      id: p.id,
      name: p.name,
      category: p.category,
      description: p.description,
      priceRetail: String(p.priceRetail),
      priceWholesale: String(p.priceWholesale),
      minWholesaleQty: String(p.minWholesaleQty),
      imageUrl: p.imageUrl,
      videoUrl: p.videoUrl || '',
      sizes: p.sizes.join(', '),
      badge: p.badge || '',
      stock: String(p.stock),
      allowPersonalization: p.allowPersonalization,
      featured: p.featured,
      active: p.active,
    });
    setEditingProduct(true);
  };

  const handleUploadFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Falha ao ler arquivo.'));
        reader.readAsDataURL(file);
      });
      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ dataUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify('err', data.error || 'Erro ao enviar imagem.');
        return;
      }
      setForm((prev) => ({ ...prev, imageUrl: data.url }));
      notify('ok', 'Imagem enviada com sucesso.');
    } catch {
      notify('err', 'Falha no envio da imagem.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleUploadVideo = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      notify('err', 'O vídeo deve ter no máximo 25 MB.');
      return;
    }
    setUploadingVideo(true);
    try {
      const extMatch = file.name.match(/\.([a-zA-Z0-9]+)$/);
      const ext = extMatch ? extMatch[1].toLowerCase() : 'mp4';
      const buffer = await file.arrayBuffer();
      const res = await fetch('/api/admin/upload-video', {
        method: 'POST',
        headers: {
          'Content-Type': file.type || 'video/mp4',
          'X-File-Ext': ext,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: buffer,
      });
      const data = await res.json();
      if (!res.ok) {
        notify('err', data.error || 'Erro ao enviar vídeo.');
        return;
      }
      setForm((prev) => ({ ...prev, videoUrl: data.url }));
      notify('ok', 'Vídeo enviado com sucesso! Salve o produto para publicar na vitrine.');
    } catch {
      notify('err', 'Falha no envio do vídeo.');
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProduct(true);
    const payload = {
      name: form.name.trim(),
      category: form.category,
      description: form.description.trim(),
      priceRetail: Number(form.priceRetail.replace(',', '.')) || 0,
      priceWholesale: Number(form.priceWholesale.replace(',', '.')) || 0,
      minWholesaleQty: Math.max(1, Number(form.minWholesaleQty) || 6),
      imageUrl: form.imageUrl.trim() || '/src/assets/images/mz_bracelete_inspiracao_1798653596283.jpg',
      videoUrl: form.videoUrl.trim(),
      sizes: form.sizes
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      badge: form.badge.trim(),
      stock: Math.max(0, Number(form.stock) || 0),
      allowPersonalization: form.allowPersonalization,
      featured: form.featured,
      active: form.active,
    };

    try {
      const url = form.id ? `/api/admin/products/${form.id}` : '/api/admin/products';
      const method = form.id ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        notify('err', data.error || 'Erro ao salvar produto.');
        return;
      }
      await loadDashboard();
      onDataChanged();
      setEditingProduct(false);
      notify('ok', form.id ? 'Produto atualizado.' : 'Produto adicionado ao catálogo.');
    } catch {
      notify('err', 'Erro de conexão ao salvar produto.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    try {
      const res = await fetch(`/api/admin/products/${product.id}`, {
        method: 'DELETE',
        headers: authHeaders,
      });
      if (!res.ok) {
        notify('err', 'Não foi possível excluir o produto.');
        return;
      }
      await loadDashboard();
      onDataChanged();
      notify('ok', 'Produto removido.');
    } catch {
      notify('err', 'Erro ao excluir produto.');
    }
  };

  const handleToggleActive = async (product: Product) => {
    try {
      const res = await fetch(`/api/admin/products/${product.id}`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({ active: !product.active }),
      });
      if (!res.ok) return;
      await loadDashboard();
      onDataChanged();
    } catch {
      notify('err', 'Erro ao atualizar visibilidade.');
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (!res.ok) {
        notify('err', data.error || 'Erro ao salvar configurações.');
        return;
      }
      setSettings(data.settings);
      onDataChanged();
      notify('ok', 'Configurações da loja salvas e publicadas.');
    } catch {
      notify('err', 'Erro de conexão ao salvar configurações.');
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        notify('err', 'Não foi possível atualizar o status.');
        return;
      }
      await loadDashboard();
      notify('ok', 'Status do pedido atualizado.');
    } catch {
      notify('err', 'Erro ao atualizar pedido.');
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: 'DELETE',
        headers: authHeaders,
      });
      if (!res.ok) return;
      await loadDashboard();
      notify('ok', 'Pedido excluído.');
    } catch {
      notify('err', 'Erro ao excluir pedido.');
    }
  };

  const handleGoogleConnect = async () => {
    try {
      const user = await signInAdminWithGoogle();
      setFbUserEmail(user.email);
      notify('ok', `Conectado ao Firebase como ${user.email}.`);
    } catch (error) {
      notify('err', error instanceof Error ? error.message : 'Falha ao conectar Google.');
    }
  };

  const handleSyncFirestore = async () => {
    if (!settings) return;
    setSyncingFb(true);
    try {
      await syncCatalogToFirestore(products, settings, categories);
      notify('ok', 'Catálogo, categorias e configurações sincronizados no Firestore!');
    } catch (error) {
      notify(
        'err',
        error instanceof Error ? error.message : 'Não foi possível sincronizar com o Firestore.'
      );
    } finally {
      setSyncingFb(false);
    }
  };

  const previewVideoInfo = getVideoEmbedInfo(form.videoUrl);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#FCFAFB] flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Painel Administrativo Maira Zonta Semijoias"
    >
      {/* Top admin bar */}
      <div className="bg-white border-b border-[#EAE0E3] px-6 h-16 flex items-center justify-between gap-4 shrink-0 print:hidden">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/assets/products/logo-maira-zonta.png"
            alt="Maira Zonta Semijoias"
            className="w-9 h-9 rounded-full object-contain p-0.5 bg-[#F6F2F3] ring-1 ring-[#DECAD1] shrink-0"
          />
          <span className="font-display text-xl font-bold text-[#241B1E] whitespace-nowrap">
            Painel Admin
          </span>
          <span className="text-xs text-[#6E5F64] hidden sm:inline truncate">
            · {adminEmail}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#6E5F64] hover:text-[#241B1E] rounded-lg hover:bg-[#F6EFF1] transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sair</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#241B1E] rounded-lg hover:bg-[#3A2D31] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Voltar à loja</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white border-b border-[#EAE0E3] px-6 overflow-x-auto shrink-0 print:hidden">
        <div className="flex items-center gap-6 max-w-[1320px] mx-auto">
          {(
            [
              { id: 'resumo', label: 'Resumo', icon: ShoppingBag },
              { id: 'pdv', label: 'PDV / Caixa', icon: Calculator },
              { id: 'produtos', label: `Produtos (${products.length})`, icon: Package },
              { id: 'categorias', label: `Categorias (${categories.length})`, icon: Tag },
              { id: 'pedidos', label: `Pedidos (${orders.length})`, icon: MessageCircle },
              { id: 'config', label: 'Configurações', icon: Settings },
              { id: 'firebase', label: 'Firebase', icon: Cloud },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setEditingProduct(false);
              }}
              className={`inline-flex items-center gap-2 py-3.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === id
                  ? 'border-[#B83B66] text-[#241B1E]'
                  : 'border-transparent text-[#6E5F64] hover:text-[#241B1E]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Notification bar */}
      {message && (
        <div
          className={`px-6 py-2.5 text-xs font-medium text-center shrink-0 print:hidden ${
            message.type === 'ok'
              ? 'bg-[#EAF5F0] text-[#216146] border-b border-[#C5E3D5]'
              : 'bg-[#FDF0F3] text-[#9C2F55] border-b border-[#EBC7D2]'
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-4 md:px-6 py-6 md:py-8">
        <div className="max-w-[1320px] mx-auto">
          {loading ? (
            <p className="text-sm text-[#6E5F64] py-12 text-center">Carregando dados...</p>
          ) : tab === 'pdv' ? (
            <AdminPOS
              products={products}
              categories={categories}
              settings={settings}
              authHeaders={authHeaders}
              onSaleCompleted={(newOrder, updatedProducts) => {
                setOrders((prev) => [newOrder, ...prev]);
                setProducts(updatedProducts);
                onDataChanged();
              }}
              onNotify={notify}
            />
          ) : tab === 'resumo' ? (
            <div className="space-y-8">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-[#EAE0E3] rounded-xl p-5">
                  <p className="text-xs text-[#6E5F64]">Vendas PDV hoje</p>
                  <p className="text-2xl lg:text-3xl font-semibold text-[#B83B66] tabular-nums mt-1">
                    {formatBRL(pdvTodayTotal)}
                  </p>
                  <p className="text-xs text-[#6E5F64] mt-1 tabular-nums">
                    {pdvTodayCount} {pdvTodayCount === 1 ? 'venda' : 'vendas'} no caixa
                  </p>
                </div>
                <div className="bg-white border border-[#EAE0E3] rounded-xl p-5">
                  <p className="text-xs text-[#6E5F64]">Faturamento total</p>
                  <p className="text-2xl lg:text-3xl font-semibold text-[#241B1E] tabular-nums mt-1">
                    {formatBRL(totalRevenue)}
                  </p>
                  <p className="text-xs text-[#6E5F64] mt-1 tabular-nums">
                    {orders.length} registros ({pendingOrdersCount} pendentes)
                  </p>
                </div>
                <div className="bg-white border border-[#EAE0E3] rounded-xl p-5">
                  <p className="text-xs text-[#6E5F64]">Produtos ativos</p>
                  <p className="text-3xl font-semibold text-[#241B1E] tabular-nums mt-1">
                    {activeCount}
                  </p>
                  <p className="text-xs text-[#6E5F64] mt-1 tabular-nums">
                    de {products.length} cadastrados
                  </p>
                </div>
                <div className="bg-white border border-[#EAE0E3] rounded-xl p-5">
                  <p className="text-xs text-[#6E5F64]">Com vídeo na vitrine</p>
                  <p className="text-3xl font-semibold text-[#241B1E] tabular-nums mt-1">
                    {videosCount}
                  </p>
                  <p className="text-xs text-[#6E5F64] mt-1">peças com vídeo ativo</p>
                </div>
              </div>

              {/* Quick shortcut to PDV */}
              <div className="bg-[#1E1518] text-white rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="font-display text-2xl font-semibold">Abrir Frente de Caixa (PDV)</p>
                  <p className="text-sm text-[#D7C9CE] mt-1">
                    Registre vendas presenciais com desconto, cálculo de troco, baixa automática de estoque e comprovante.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('pdv')}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-[#1E1518] bg-[#F3DCE4] rounded-xl hover:bg-white transition-colors shrink-0 cursor-pointer"
                >
                  <Calculator className="w-4 h-4" />
                  <span>Abrir PDV</span>
                </button>
              </div>

              <div className="bg-white border border-[#EAE0E3] rounded-xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display text-xl font-semibold text-[#241B1E]">
                    Últimos pedidos e vendas
                  </h2>
                  <button
                    type="button"
                    onClick={() => setTab('pedidos')}
                    className="text-xs font-medium text-[#B83B66] hover:underline cursor-pointer"
                  >
                    Ver todos
                  </button>
                </div>
                {orders.length === 0 ? (
                  <p className="text-sm text-[#6E5F64] py-6">
                    Nenhum pedido registrado ainda. Quando clientes finalizarem pela sacola ou pelo PDV, eles aparecerão aqui.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-xs text-[#6E5F64] border-b border-[#EAE0E3]">
                          <th className="py-2.5 pr-4 font-medium">Pedido</th>
                          <th className="py-2.5 pr-4 font-medium">Canal</th>
                          <th className="py-2.5 pr-4 font-medium">Cliente</th>
                          <th className="py-2.5 pr-4 font-medium">Peças</th>
                          <th className="py-2.5 pr-4 font-medium">Total</th>
                          <th className="py-2.5 font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EAE0E3]">
                        {orders.slice(0, 6).map((o) => (
                          <tr key={o.id}>
                            <td className="py-3 pr-4 font-medium text-[#241B1E] tabular-nums">
                              {o.orderNumber}
                            </td>
                            <td className="py-3 pr-4 text-xs text-[#6E5F64]">
                              {o.origin === 'pdv' ? 'PDV Caixa' : 'Loja Online'}
                            </td>
                            <td className="py-3 pr-4 text-[#241B1E]">{o.customerName}</td>
                            <td className="py-3 pr-4 text-[#6E5F64] tabular-nums">
                              {o.itemsCount}
                            </td>
                            <td className="py-3 pr-4 font-medium text-[#241B1E] tabular-nums">
                              {formatBRL(o.total)}
                            </td>
                            <td className="py-3 text-[#6E5F64]">{STATUS_LABELS[o.status]}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : tab === 'produtos' ? (
            editingProduct ? (
              <form
                onSubmit={handleSaveProduct}
                className="bg-white border border-[#EAE0E3] rounded-xl p-6 md:p-8 space-y-6"
              >
                <div className="flex items-center justify-between pb-4 border-b border-[#EAE0E3]">
                  <h2 className="font-display text-2xl font-semibold text-[#241B1E]">
                    {form.id ? 'Editar produto' : 'Novo produto'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setEditingProduct(false)}
                    className="text-sm text-[#6E5F64] hover:text-[#241B1E] cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-xs font-medium text-[#241B1E] mb-1">
                      Nome do produto *
                    </label>
                    <input
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg focus:outline-none focus:border-[#B83B66]"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-medium text-[#241B1E]">Categoria</label>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingProduct(false);
                          setTab('categorias');
                        }}
                        className="text-[11px] font-medium text-[#B83B66] hover:underline cursor-pointer"
                      >
                        + Gerenciar categorias
                      </button>
                    </div>
                    <select
                      value={form.category}
                      onChange={(e) =>
                        setForm({ ...form, category: e.target.value as ProductCategory })
                      }
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg focus:outline-none focus:border-[#B83B66]"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#241B1E] mb-1">
                    Descrição
                  </label>
                  <textarea
                    rows={3}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg focus:outline-none focus:border-[#B83B66]"
                  />
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#241B1E] mb-1">
                      Preço Varejo (R$)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={form.priceRetail}
                      onChange={(e) => setForm({ ...form, priceRetail: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg tabular-nums focus:outline-none focus:border-[#B83B66]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#241B1E] mb-1">
                      Preço Atacado (R$)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={form.priceWholesale}
                      onChange={(e) => setForm({ ...form, priceWholesale: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg tabular-nums focus:outline-none focus:border-[#B83B66]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#241B1E] mb-1">
                      Mínimo Atacado
                    </label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={form.minWholesaleQty}
                      onChange={(e) => setForm({ ...form, minWholesaleQty: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg tabular-nums focus:outline-none focus:border-[#B83B66]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#241B1E] mb-1">Estoque</label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={form.stock}
                      onChange={(e) => setForm({ ...form, stock: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg tabular-nums focus:outline-none focus:border-[#B83B66]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#241B1E] mb-1">
                      Tamanhos (separados por vírgula)
                    </label>
                    <input
                      value={form.sizes}
                      onChange={(e) => setForm({ ...form, sizes: e.target.value })}
                      placeholder="RN, P, M, G, GG"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg focus:outline-none focus:border-[#B83B66]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#241B1E] mb-1">
                      Etiqueta opcional (ex.: Mais vendido, Sob encomenda)
                    </label>
                    <input
                      value={form.badge}
                      onChange={(e) => setForm({ ...form, badge: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg focus:outline-none focus:border-[#B83B66]"
                    />
                  </div>
                </div>

                {/* Image selector / upload */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="text-xs font-medium text-[#241B1E]">Foto do produto</label>
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#B83B66] bg-[#F6EFF1] rounded-lg hover:bg-[#EFE2E6] cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingImage ? 'Enviando...' : 'Enviar nova foto'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={handleUploadFile}
                        disabled={uploadingImage}
                      />
                    </label>
                  </div>
                  <div className="flex items-center gap-3">
                    <img
                      src={form.imageUrl}
                      alt="Pré-visualização"
                      className="w-16 h-16 rounded-lg object-cover border border-[#EAE0E3] bg-[#F6EFF1] shrink-0"
                    />
                    <input
                      value={form.imageUrl}
                      onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                      placeholder="URL da imagem ou escolha abaixo"
                      className="flex-1 px-3.5 py-2.5 text-sm bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg focus:outline-none focus:border-[#B83B66]"
                    />
                  </div>
                  <div className="grid grid-cols-6 sm:grid-cols-8 md:grid-cols-12 gap-2 pt-1">
                    {GALLERY_PRESETS.map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => setForm({ ...form, imageUrl: preset.url })}
                        title={preset.label}
                        className={`relative aspect-square rounded-md overflow-hidden border-2 transition-all cursor-pointer ${
                          form.imageUrl === preset.url
                            ? 'border-[#B83B66]'
                            : 'border-transparent hover:border-[#C8B8BE]'
                        }`}
                      >
                        <img
                          src={preset.url}
                          alt={preset.label}
                          className="w-full h-full object-cover"
                        />
                        {form.imageUrl === preset.url && (
                          <span className="absolute inset-0 bg-[#B83B66]/25 flex items-center justify-center">
                            <Check className="w-4 h-4 text-white" />
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Product video upload / URL section */}
                <div className="p-4 md:p-5 bg-[#FCFAFB] border border-[#EAE0E3] rounded-xl space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Video className="w-4 h-4 text-[#B83B66]" />
                      <label className="text-xs font-semibold text-[#241B1E]">
                        Vídeo do produto para a vitrine (opcional)
                      </label>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#241B1E] rounded-lg hover:bg-[#B83B66] transition-colors cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{uploadingVideo ? 'Enviando vídeo...' : 'Enviar MP4 / WebM / MOV'}</span>
                        <input
                          type="file"
                          accept="video/mp4,video/webm,video/quicktime,video/*"
                          className="hidden"
                          onChange={handleUploadVideo}
                          disabled={uploadingVideo}
                        />
                      </label>
                      {form.videoUrl && (
                        <button
                          type="button"
                          onClick={() => setForm({ ...form, videoUrl: '' })}
                          className="px-2.5 py-1.5 text-xs text-[#9C2F55] hover:bg-[#FDF0F3] rounded-lg cursor-pointer"
                        >
                          Remover
                        </button>
                      )}
                    </div>
                  </div>

                  <input
                    value={form.videoUrl}
                    onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
                    placeholder="Envie um vídeo acima (até 25 MB) ou cole um link MP4 / YouTube"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#EAE0E3] rounded-lg focus:outline-none focus:border-[#B83B66]"
                  />

                  {previewVideoInfo.kind === 'direct' && (
                    <div className="max-w-xs rounded-lg overflow-hidden border border-[#EAE0E3] bg-[#1E1518]">
                      <video
                        src={previewVideoInfo.src}
                        controls
                        playsInline
                        className="w-full max-h-56 object-contain"
                      />
                    </div>
                  )}
                  {previewVideoInfo.kind === 'youtube' && (
                    <div className="max-w-xs aspect-video rounded-lg overflow-hidden border border-[#EAE0E3]">
                      <iframe
                        src={previewVideoInfo.src}
                        title="Pré-visualização do vídeo"
                        allowFullScreen
                        className="w-full h-full border-0"
                      />
                    </div>
                  )}
                  <p className="text-[11px] text-[#6E5F64]">
                    Na vitrine, o vídeo aparece com selo “Vídeo”, prévia automática ao passar o mouse (para MP4/WebM) e player completo dentro dos detalhes do produto.
                  </p>
                </div>

                <div className="flex flex-wrap gap-6 pt-2">
                  <label className="inline-flex items-center gap-2 text-sm text-[#241B1E] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.active}
                      onChange={(e) => setForm({ ...form, active: e.target.checked })}
                      className="accent-[#B83B66] w-4 h-4"
                    />
                    Visível na loja
                  </label>
                  <label className="inline-flex items-center gap-2 text-sm text-[#241B1E] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.featured}
                      onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                      className="accent-[#B83B66] w-4 h-4"
                    />
                    Produto em destaque
                  </label>
                  <label className="inline-flex items-center gap-2 text-sm text-[#241B1E] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.allowPersonalization}
                      onChange={(e) =>
                        setForm({ ...form, allowPersonalization: e.target.checked })
                      }
                      className="accent-[#B83B66] w-4 h-4"
                    />
                    Aceita personalização de nome
                  </label>
                </div>

                <div className="flex items-center gap-3 pt-4 border-t border-[#EAE0E3]">
                  <button
                    type="submit"
                    disabled={savingProduct || uploadingVideo}
                    className="px-6 py-2.5 text-sm font-medium text-white bg-[#B83B66] rounded-lg hover:bg-[#9C2F55] disabled:opacity-60 cursor-pointer"
                  >
                    {savingProduct ? 'Salvando...' : 'Salvar produto'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingProduct(false)}
                    className="px-5 py-2.5 text-sm font-medium text-[#6E5F64] hover:text-[#241B1E] cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="w-4 h-4 text-[#6E5F64] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={searchProduct}
                      onChange={(e) => setSearchProduct(e.target.value)}
                      placeholder="Buscar produto..."
                      className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-[#EAE0E3] rounded-lg focus:outline-none focus:border-[#B83B66]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={openNewProduct}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#B83B66] rounded-lg hover:bg-[#9C2F55] cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Novo produto</span>
                  </button>
                </div>

                <div className="bg-white border border-[#EAE0E3] rounded-xl overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs text-[#6E5F64] border-b border-[#EAE0E3]">
                        <th className="py-3 pl-5 pr-3 font-medium">Produto</th>
                        <th className="py-3 px-3 font-medium">Varejo</th>
                        <th className="py-3 px-3 font-medium">Atacado</th>
                        <th className="py-3 px-3 font-medium">Estoque</th>
                        <th className="py-3 px-3 font-medium">Status</th>
                        <th className="py-3 pl-3 pr-5 text-right font-medium">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAE0E3]">
                      {filteredProducts.map((p) => (
                        <tr key={p.id}>
                          <td className="py-3 pl-5 pr-3">
                            <div className="flex items-center gap-3">
                              <div className="relative w-11 h-11 rounded-lg overflow-hidden bg-[#F6EFF1] shrink-0">
                                <img
                                  src={p.imageUrl}
                                  alt={p.name}
                                  className="w-full h-full object-cover"
                                />
                                {p.videoUrl && (
                                  <span
                                    title="Produto com vídeo"
                                    className="absolute bottom-0.5 right-0.5 w-4 h-4 rounded-full bg-[#1E1518]/85 text-white flex items-center justify-center"
                                  >
                                    <Play className="w-2.5 h-2.5 fill-current" />
                                  </span>
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="font-medium text-[#241B1E] truncate max-w-[260px]">
                                  {p.name}
                                </p>
                                <p className="text-xs text-[#6E5F64]">
                                  {categories.find((c) => c.id === p.category)?.label || p.category}
                                  {p.videoUrl ? ' · Com vídeo' : ''}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3 tabular-nums text-[#241B1E]">
                            {formatBRL(p.priceRetail)}
                          </td>
                          <td className="py-3 px-3 tabular-nums text-[#6E5F64]">
                            {formatBRL(p.priceWholesale)}
                          </td>
                          <td className="py-3 px-3 tabular-nums text-[#6E5F64]">{p.stock}</td>
                          <td className="py-3 px-3">
                            <button
                              type="button"
                              onClick={() => handleToggleActive(p)}
                              className={`text-xs font-medium cursor-pointer underline-offset-2 hover:underline ${
                                p.active ? 'text-[#216146]' : 'text-[#6E5F64]'
                              }`}
                            >
                              {p.active ? 'Ativo' : 'Pausado'}
                            </button>
                          </td>
                          <td className="py-3 pl-3 pr-5 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditProduct(p)}
                                aria-label={`Editar ${p.name}`}
                                className="p-2 text-[#6E5F64] hover:text-[#241B1E] hover:bg-[#F6EFF1] rounded-lg cursor-pointer"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteProduct(p)}
                                aria-label={`Excluir ${p.name}`}
                                className="p-2 text-[#6E5F64] hover:text-[#9C2F55] hover:bg-[#FDF0F3] rounded-lg cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )
          ) : tab === 'categorias' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Create / Edit Category Form */}
              <form
                onSubmit={handleSaveCategory}
                className="lg:col-span-5 bg-white border border-[#EAE0E3] rounded-2xl p-6 space-y-5"
              >
                <div className="flex items-center justify-between pb-3 border-b border-[#EAE0E3]">
                  <h2 className="font-display text-2xl font-semibold text-[#241B1E]">
                    {editingCategoryId ? 'Editar categoria' : 'Nova categoria'}
                  </h2>
                  {editingCategoryId && (
                    <button
                      type="button"
                      onClick={openNewCategoryForm}
                      className="text-xs font-medium text-[#6E5F64] hover:text-[#241B1E] cursor-pointer"
                    >
                      Cancelar edição
                    </button>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#241B1E] mb-1">
                    Nome da categoria *
                  </label>
                  <input
                    required
                    minLength={2}
                    maxLength={60}
                    value={catForm.label}
                    onChange={(e) => setCatForm((prev) => ({ ...prev, label: e.target.value }))}
                    placeholder="Ex.: Vestidos, Saída Maternidade, Kits..."
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg focus:outline-none focus:border-[#B83B66]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#241B1E] mb-1">
                    Subtítulo curto (aparece nos cards da vitrine)
                  </label>
                  <input
                    maxLength={140}
                    value={catForm.subtitle}
                    onChange={(e) => setCatForm((prev) => ({ ...prev, subtitle: e.target.value }))}
                    placeholder="Ex.: Modelos delicados para recém-nascidas"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg focus:outline-none focus:border-[#B83B66]"
                  />
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-medium text-[#241B1E]">
                      Imagem de capa (opcional)
                    </label>
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#B83B66] bg-[#F6EFF1] rounded-lg hover:bg-[#EFE2E6] cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingCatImage ? 'Enviando...' : 'Enviar foto'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={handleUploadCategoryImage}
                        disabled={uploadingCatImage}
                      />
                    </label>
                  </div>

                  <div className="flex items-center gap-3">
                    {catForm.imageUrl ? (
                      <img
                        src={catForm.imageUrl}
                        alt="Capa"
                        className="w-12 h-12 rounded-lg object-cover border border-[#EAE0E3] bg-[#F6EFF1] shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-lg border border-dashed border-[#D8C7CE] bg-[#FCFAFB] flex items-center justify-center text-[#9A8990] shrink-0">
                        <Tag className="w-4 h-4" />
                      </div>
                    )}
                    <input
                      value={catForm.imageUrl}
                      onChange={(e) => setCatForm((prev) => ({ ...prev, imageUrl: e.target.value }))}
                      placeholder="URL da foto ou selecione abaixo"
                      className="flex-1 px-3.5 py-2 text-sm bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg focus:outline-none focus:border-[#B83B66]"
                    />
                  </div>

                  <div className="grid grid-cols-6 gap-1.5 pt-1">
                    {GALLERY_PRESETS.slice(0, 12).map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => setCatForm((prev) => ({ ...prev, imageUrl: preset.url }))}
                        title={preset.label}
                        className={`relative aspect-square rounded-md overflow-hidden border-2 cursor-pointer ${
                          catForm.imageUrl === preset.url
                            ? 'border-[#B83B66]'
                            : 'border-transparent hover:border-[#C8B8BE]'
                        }`}
                      >
                        <img
                          src={preset.url}
                          alt={preset.label}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={savingCategory || uploadingCatImage}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#B83B66] rounded-lg hover:bg-[#9C2F55] disabled:opacity-60 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>
                      {savingCategory
                        ? 'Salvando...'
                        : editingCategoryId
                        ? 'Salvar alterações'
                        : 'Adicionar categoria'}
                    </span>
                  </button>
                  {editingCategoryId && (
                    <button
                      type="button"
                      onClick={openNewCategoryForm}
                      className="px-4 py-2.5 text-sm font-medium text-[#6E5F64] hover:text-[#241B1E] cursor-pointer"
                    >
                      Limpar
                    </button>
                  )}
                </div>
              </form>

              {/* Existing Categories List */}
              <div className="lg:col-span-7 space-y-4">
                {deletingCategory && (
                  <div className="bg-[#FDF0F3] border border-[#EBC7D2] rounded-xl p-5 space-y-3">
                    <p className="text-sm font-semibold text-[#9C2F55]">
                      Remover categoria “{deletingCategory.label}”?
                    </p>
                    {(() => {
                      const linkedCount = products.filter(
                        (p) => p.category === deletingCategory.id
                      ).length;
                      if (linkedCount === 0) {
                        return (
                          <p className="text-xs text-[#6E5F64]">
                            Nenhum produto está vinculado a esta categoria.
                          </p>
                        );
                      }
                      return (
                        <div className="space-y-2">
                          <p className="text-xs text-[#6E5F64]">
                            Há <strong>{linkedCount}</strong>{' '}
                            {linkedCount === 1 ? 'produto vinculado' : 'produtos vinculados'}. Escolha para qual categoria eles serão movidos automaticamente:
                          </p>
                          <select
                            value={reassignTargetId}
                            onChange={(e) => setReassignTargetId(e.target.value)}
                            className="w-full sm:w-auto px-3 py-2 text-xs font-medium bg-white border border-[#EBC7D2] rounded-lg focus:outline-none focus:border-[#B83B66]"
                          >
                            {categories
                              .filter((c) => c.id !== deletingCategory.id)
                              .map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.label}
                                </option>
                              ))}
                          </select>
                        </div>
                      );
                    })()}
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={confirmDeleteCategory}
                        className="px-4 py-2 text-xs font-medium text-white bg-[#B83B66] rounded-lg hover:bg-[#9C2F55] cursor-pointer"
                      >
                        Confirmar remoção
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingCategory(null)}
                        className="px-4 py-2 text-xs font-medium text-[#6E5F64] hover:text-[#241B1E] cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                )}

                <div className="bg-white border border-[#EAE0E3] rounded-2xl overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-[#EAE0E3] flex items-center justify-between">
                    <p className="text-xs font-semibold text-[#241B1E]">
                      Categorias cadastradas ({categories.length})
                    </p>
                    <p className="text-[11px] text-[#6E5F64]">
                      Atualiza a vitrine, o PDV e o rodapé na hora
                    </p>
                  </div>
                  <div className="divide-y divide-[#EAE0E3]">
                    {categories.map((cat) => {
                      const count = products.filter((p) => p.category === cat.id).length;
                      const isEditing = editingCategoryId === cat.id;
                      return (
                        <div
                          key={cat.id}
                          className={`flex items-center justify-between gap-4 px-5 py-4 transition-colors ${
                            isEditing ? 'bg-[#FDF6F8]' : 'hover:bg-[#FCFAFB]'
                          }`}
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            {cat.imageUrl ? (
                              <img
                                src={cat.imageUrl}
                                alt={cat.label}
                                className="w-12 h-12 rounded-lg object-cover border border-[#EAE0E3] bg-[#F6EFF1] shrink-0"
                              />
                            ) : (
                              <div className="w-12 h-12 rounded-lg bg-[#F6EFF1] border border-[#EAE0E3] flex items-center justify-center text-[#B83B66] shrink-0">
                                <Tag className="w-5 h-5" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="font-medium text-sm text-[#241B1E] truncate">
                                {cat.label}
                              </p>
                              <p className="text-xs text-[#6E5F64] truncate">
                                {cat.subtitle || 'Sem subtítulo'}
                              </p>
                              <p className="text-[11px] text-[#8B787F] mt-0.5 tabular-nums">
                                {count} {count === 1 ? 'produto' : 'produtos'} · #{cat.id}
                              </p>
                            </div>
                          </div>

                          <div className="inline-flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditCategoryForm(cat)}
                              aria-label={`Editar ${cat.label}`}
                              className="p-2 text-[#6E5F64] hover:text-[#241B1E] hover:bg-[#F6EFF1] rounded-lg cursor-pointer"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => requestDeleteCategory(cat)}
                              aria-label={`Remover ${cat.label}`}
                              disabled={categories.length <= 1}
                              className="p-2 text-[#6E5F64] hover:text-[#9C2F55] hover:bg-[#FDF0F3] rounded-lg disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          ) : tab === 'pedidos' ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-1.5 bg-white p-1.5 rounded-xl border border-[#EAE0E3] w-fit">
                {(['todos', 'pendente', 'producao', 'enviado', 'concluido', 'cancelado'] as const).map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setOrderFilter(st)}
                      className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                        orderFilter === st
                          ? 'bg-[#241B1E] text-white'
                          : 'text-[#6E5F64] hover:text-[#241B1E]'
                      }`}
                    >
                      {st === 'todos' ? 'Todos' : STATUS_LABELS[st]}
                    </button>
                  )
                )}
              </div>

              {filteredOrders.length === 0 ? (
                <div className="bg-white border border-[#EAE0E3] rounded-xl p-10 text-center text-sm text-[#6E5F64]">
                  Nenhum pedido nesta categoria.
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredOrders.map((o) => (
                    <div
                      key={o.id}
                      className="bg-white border border-[#EAE0E3] rounded-xl p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4 pb-3 border-b border-[#EAE0E3]">
                        <div>
                          <p className="text-base font-semibold text-[#241B1E] tabular-nums">
                            {o.origin === 'pdv' ? 'Venda PDV' : 'Pedido'} {o.orderNumber} ·{' '}
                            {o.customerName}
                          </p>
                          <p className="text-xs text-[#6E5F64] mt-0.5">
                            {o.customerPhone ? `${o.customerPhone} · ` : ''}
                            {o.customerCity ? `${o.customerCity} · ` : ''}
                            {o.customerCep ? `CEP ${o.customerCep} · ` : ''}
                            {new Date(o.createdAt).toLocaleString('pt-BR')}
                          </p>
                          {o.customerAddress && (
                            <p className="text-xs text-[#6E5F64] mt-0.5">{o.customerAddress}</p>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <select
                            value={o.status}
                            onChange={(e) =>
                              handleUpdateOrderStatus(o.id, e.target.value as OrderStatus)
                            }
                            className="px-3 py-1.5 text-xs font-medium bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg focus:outline-none focus:border-[#B83B66]"
                          >
                            {(Object.keys(STATUS_LABELS) as OrderStatus[]).map((st) => (
                              <option key={st} value={st}>
                                {STATUS_LABELS[st]}
                              </option>
                            ))}
                          </select>
                          {o.customerPhone && (
                            <a
                              href={buildWhatsAppDirectUrl(
                                o.customerPhone.startsWith('55')
                                  ? o.customerPhone
                                  : `55${o.customerPhone.replace(/\D/g, '')}`,
                                `Olá ${o.customerName}! Aqui é da Maira Zonta Semijoias sobre ${
                                  o.origin === 'pdv' ? 'sua compra' : 'seu pedido'
                                } ${o.orderNumber}.`
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#241B1E] rounded-lg hover:bg-[#3A2D31]"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>WhatsApp</span>
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteOrder(o.id)}
                            aria-label="Excluir pedido"
                            className="p-1.5 text-[#6E5F64] hover:text-[#9C2F55] rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1.5 text-sm">
                        {o.items.map((item, idx) => (
                          <div key={idx} className="flex items-center justify-between gap-2">
                            <span className="text-[#241B1E]">
                              {item.quantity}x {item.productName} ({item.size} ·{' '}
                              {item.mode === 'atacado' ? 'Atacado' : 'Varejo'}
                              {item.personalization ? ` · ${item.personalization}` : ''})
                            </span>
                            <span className="tabular-nums text-[#6E5F64]">
                              {formatBRL(item.unitPrice * item.quantity)}
                            </span>
                          </div>
                        ))}
                        {o.discount && o.discount > 0 && (
                          <div className="flex items-center justify-between text-xs text-[#216146] pt-1">
                            <span>Desconto aplicado</span>
                            <span className="tabular-nums">-{formatBRL(o.discount)}</span>
                          </div>
                        )}
                        {o.notes && (
                          <p className="text-xs text-[#6E5F64] pt-2">Observação: {o.notes}</p>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-[#EAE0E3] text-sm font-semibold text-[#241B1E]">
                        <span>
                          Pagamento: {getPaymentLabel(o.paymentMethod)}
                          {o.paymentMethod === 'dinheiro' && o.change !== undefined && o.change > 0
                            ? ` (Troco ${formatBRL(o.change)})`
                            : ''}
                        </span>
                        <span className="tabular-nums">{formatBRL(o.total)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : tab === 'config' && settings ? (
            <form
              onSubmit={handleSaveSettings}
              className="bg-white border border-[#EAE0E3] rounded-xl p-6 md:p-8 space-y-5 max-w-3xl"
            >
              <h2 className="font-display text-2xl font-semibold text-[#241B1E] pb-3 border-b border-[#EAE0E3]">
                Configurações da loja
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#241B1E] mb-1">
                    Nome da loja
                  </label>
                  <input
                    value={settings.storeName}
                    onChange={(e) => setSettings({ ...settings, storeName: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg focus:outline-none focus:border-[#B83B66]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#241B1E] mb-1">
                    Instagram (@)
                  </label>
                  <input
                    value={settings.instagramHandle}
                    onChange={(e) => setSettings({ ...settings, instagramHandle: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg focus:outline-none focus:border-[#B83B66]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#241B1E] mb-1">
                    WhatsApp (apenas números com 55)
                  </label>
                  <input
                    value={settings.whatsappNumber}
                    onChange={(e) => setSettings({ ...settings, whatsappNumber: e.target.value })}
                    placeholder="Ex.: 5511999999999 (DDI + DDD + número)"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg tabular-nums focus:outline-none focus:border-[#B83B66]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#241B1E] mb-1">
                    WhatsApp exibição
                  </label>
                  <input
                    value={settings.whatsappDisplay}
                    onChange={(e) => setSettings({ ...settings, whatsappDisplay: e.target.value })}
                    placeholder="Ex.: (11) 99999-9999"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg focus:outline-none focus:border-[#B83B66]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#241B1E] mb-1">
                  Título principal (Hero)
                </label>
                <input
                  value={settings.heroTitle}
                  onChange={(e) => setSettings({ ...settings, heroTitle: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg focus:outline-none focus:border-[#B83B66]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#241B1E] mb-1">
                  Subtítulo principal
                </label>
                <textarea
                  rows={2}
                  value={settings.heroSubtitle}
                  onChange={(e) => setSettings({ ...settings, heroSubtitle: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg focus:outline-none focus:border-[#B83B66]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#241B1E] mb-1">
                  Faixa superior de aviso
                </label>
                <input
                  value={settings.announcement}
                  onChange={(e) => setSettings({ ...settings, announcement: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg focus:outline-none focus:border-[#B83B66]"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#241B1E] mb-1">
                    Pedido mínimo atacado
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={settings.wholesaleMinQty}
                    onChange={(e) =>
                      setSettings({ ...settings, wholesaleMinQty: Number(e.target.value) || 6 })
                    }
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg tabular-nums focus:outline-none focus:border-[#B83B66]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#241B1E] mb-1">
                    Link Instagram
                  </label>
                  <input
                    value={settings.instagramUrl}
                    onChange={(e) => setSettings({ ...settings, instagramUrl: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg focus:outline-none focus:border-[#B83B66]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#241B1E] mb-1">
                    Link Shopee
                  </label>
                  <input
                    value={settings.shopeeUrl}
                    onChange={(e) => setSettings({ ...settings, shopeeUrl: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg focus:outline-none focus:border-[#B83B66]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#241B1E] mb-1">
                  Texto do rodapé
                </label>
                <input
                  value={settings.footerNote}
                  onChange={(e) => setSettings({ ...settings, footerNote: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FCFAFB] border border-[#EAE0E3] rounded-lg focus:outline-none focus:border-[#B83B66]"
                />
              </div>

              <button
                type="submit"
                className="px-6 py-2.5 text-sm font-medium text-white bg-[#B83B66] rounded-lg hover:bg-[#9C2F55] cursor-pointer"
              >
                Salvar alterações
              </button>
            </form>
          ) : (
            <div className="bg-white border border-[#EAE0E3] rounded-xl p-6 md:p-8 space-y-6 max-w-2xl">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#241B1E]">
                  Projeto Firebase configurado
                </h2>
                <p className="text-sm text-[#6E5F64] mt-1">
                  Seu projeto Firebase Firestore e as regras de segurança já foram provisionados
                  automaticamente para a loja Maira Zonta Semijoias.
                </p>
              </div>

              <div className="bg-[#FCFAFB] border border-[#EAE0E3] rounded-xl p-4 space-y-2 text-sm">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-[#6E5F64]">Projeto ID</span>
                  <span className="font-mono text-xs text-[#241B1E]">{FIREBASE_PROJECT_ID}</span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-[#6E5F64]">Banco Firestore</span>
                  <span className="font-mono text-xs text-[#241B1E]">{FIREBASE_DATABASE_ID}</span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-[#6E5F64]">Conta Google conectada</span>
                  <span className="text-xs text-[#241B1E]">
                    {fbUserEmail || 'Não conectada (opcional)'}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                {!fbUserEmail ? (
                  <button
                    type="button"
                    onClick={handleGoogleConnect}
                    className="px-5 py-2.5 text-sm font-medium text-white bg-[#241B1E] rounded-lg hover:bg-[#3A2D31] cursor-pointer"
                  >
                    Conectar conta Google
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={syncingFb}
                      onClick={handleSyncFirestore}
                      className="px-5 py-2.5 text-sm font-medium text-white bg-[#B83B66] rounded-lg hover:bg-[#9C2F55] disabled:opacity-60 cursor-pointer"
                    >
                      {syncingFb ? 'Sincronizando...' : 'Sincronizar catálogo no Firestore'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await signOutFirebase();
                        setFbUserEmail(null);
                      }}
                      className="px-4 py-2.5 text-sm font-medium text-[#6E5F64] hover:text-[#241B1E] cursor-pointer"
                    >
                      Desconectar Google
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
