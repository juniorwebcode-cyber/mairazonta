export type ProductCategory = string;

export interface StoreCategory {
  id: string;
  label: string;
  subtitle?: string;
  imageUrl?: string;
}

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  description: string;
  priceRetail: number;
  priceWholesale: number;
  minWholesaleQty: number;
  imageUrl: string;
  videoUrl?: string;
  sizes: string[];
  badge?: string;
  stock: number;
  allowPersonalization: boolean;
  featured: boolean;
  active: boolean;
  updatedAt: string;
}

export interface StoreSettings {
  storeName: string;
  instagramHandle: string;
  instagramUrl: string;
  whatsappNumber: string;
  whatsappDisplay: string;
  shopeeUrl: string;
  bio: string;
  heroTitle: string;
  heroSubtitle: string;
  announcement: string;
  cityState: string;
  wholesaleMinQty: number;
  postsCount: string;
  followersCount: string;
  footerNote: string;
  updatedAt: string;
}

export type OrderStatus = 'pendente' | 'producao' | 'enviado' | 'concluido' | 'cancelado';

export type PaymentMethod = 'pix' | 'cartao' | 'dinheiro' | 'debito' | 'credito' | 'whatsapp';

export interface OrderItem {
  productId: string;
  productName: string;
  imageUrl: string;
  size: string;
  quantity: number;
  mode: 'varejo' | 'atacado';
  unitPrice: number;
  personalization?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  origin?: 'site' | 'pdv';
  customerName: string;
  customerPhone: string;
  customerCity: string;
  customerAddress: string;
  customerCep: string;
  paymentMethod: PaymentMethod;
  notes: string;
  items: OrderItem[];
  itemsCount: number;
  subtotal?: number;
  discount?: number;
  amountPaid?: number;
  change?: number;
  total: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface CartItem {
  key: string;
  productId: string;
  productName: string;
  imageUrl: string;
  size: string;
  quantity: number;
  mode: 'varejo' | 'atacado';
  priceRetail: number;
  priceWholesale: number;
  minWholesaleQty: number;
  unitPrice: number;
  personalization?: string;
}

export interface CategoryInfo {
  id: ProductCategory | 'todos';
  label: string;
}

export const DEFAULT_CATEGORIES: StoreCategory[] = [
  {
    id: 'colecao-be-life',
    label: 'Coleção Be Life',
    subtitle: 'Escapulários, riviera baguete e zircônias',
    imageUrl: '/src/assets/images/mz_editorial_feature_1798653582769.jpg',
  },
  {
    id: 'brincos',
    label: 'Brincos',
    subtitle: 'Orgânicos dourados, gota dupla e cristal',
    imageUrl: '/src/assets/images/mz_brinco_organico_1798653583227.jpg',
  },
  {
    id: 'pulseiras-braceletes',
    label: 'Pulseiras & Braceletes',
    subtitle: 'Braceletes inspiração e riviera cristal',
    imageUrl: '/src/assets/images/mz_bracelete_inspiracao_1798653596283.jpg',
  },
  {
    id: 'colares',
    label: 'Colares & Escapulários',
    subtitle: 'Gota fio de nylon, correntes e ponto de luz',
    imageUrl: '/src/assets/images/mz_colar_gota_nylon_1798653583044.jpg',
  },
  {
    id: 'lencos-acessorios',
    label: 'Lenços de Cetim',
    subtitle: 'Estampas atemporais que elevam o look',
    imageUrl: '/src/assets/images/mz_lenco_cetim_1798653595668.jpg',
  },
];

export const CATEGORIES: CategoryInfo[] = [
  { id: 'todos', label: 'Todos' },
  ...DEFAULT_CATEGORIES.map(({ id, label }) => ({ id, label })),
];

export const GALLERY_PRESETS: { url: string; label: string }[] = [
  {
    url: '/src/assets/images/mz_campaign_hero_1798653582512.jpg',
    label: 'Campanha Maira Zonta',
  },
  {
    url: '/src/assets/images/mz_editorial_feature_1798653582769.jpg',
    label: 'Editorial Coleção Be Life',
  },
  {
    url: '/src/assets/images/mz_colar_gota_nylon_1798653583044.jpg',
    label: 'Colar Gota Fio de Nylon',
  },
  {
    url: '/src/assets/images/mz_brinco_organico_1798653583227.jpg',
    label: 'Brincos Orgânicos Dourados',
  },
  {
    url: '/src/assets/images/mz_pulseira_riviera_1798653594083.jpg',
    label: 'Pulseira Riviera Baguete',
  },
  {
    url: '/src/assets/images/mz_bracelete_inspiracao_1798653596283.jpg',
    label: 'Bracelete Inspiração',
  },
  {
    url: '/src/assets/images/mz_brinco_dupla_gota_1798653596690.jpg',
    label: 'Brinco Dupla Gota Cristal',
  },
  {
    url: '/src/assets/images/mz_lenco_cetim_1798653595668.jpg',
    label: 'Lenço Cetim Noir & Ouro',
  },
  {
    url: '/src/assets/images/mz_lenco_monograma_1798653608572.jpg',
    label: 'Lenço Cetim Off-White',
  },
  {
    url: '/assets/products/logo-maira-zonta.png',
    label: 'Logotipo Oficial Maira Zonta',
  },
];
