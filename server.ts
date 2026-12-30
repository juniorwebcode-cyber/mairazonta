import { GoogleGenAI } from '@google/genai';
import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import zlib from 'zlib';
import { DEFAULT_PRODUCTS, DEFAULT_SETTINGS } from './src/data/seed.ts';
import {
  DEFAULT_CATEGORIES,
  type Order,
  type OrderItem,
  type OrderStatus,
  type PaymentMethod,
  type Product,
  type StoreCategory,
  type StoreSettings,
} from './src/types.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.resolve(process.cwd(), 'public', 'uploads');
const STORE_FILE = path.join(DATA_DIR, 'store.json');

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'admin@x.com').trim().toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin4321';
const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  crypto.createHash('sha256').update(`mz-semijoias-session:${ADMIN_EMAIL}:${process.env.APP_URL || 'local'}`).digest('hex');

const VALID_STATUSES = new Set<OrderStatus>(['pendente', 'producao', 'enviado', 'concluido', 'cancelado']);
const VALID_PAYMENTS = new Set<PaymentMethod>(['pix', 'cartao', 'dinheiro', 'debito', 'credito', 'whatsapp']);

interface StoreData {
  settings: StoreSettings;
  categories: StoreCategory[];
  products: Product[];
  orders: Order[];
  nextOrderSeq: number;
}

function ensureDirs(): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

let cachedStore: StoreData | null = null;
let cachedStoreMtime = 0;

function readStore(): StoreData {
  ensureDirs();
  if (!fs.existsSync(STORE_FILE)) {
    const initial: StoreData = {
      settings: DEFAULT_SETTINGS,
      categories: DEFAULT_CATEGORIES,
      products: DEFAULT_PRODUCTS,
      orders: [],
      nextOrderSeq: 1001,
    };
    fs.writeFileSync(STORE_FILE, JSON.stringify(initial, null, 2), 'utf8');
    cachedStore = initial;
    cachedStoreMtime = fs.statSync(STORE_FILE).mtimeMs;
    return initial;
  }
  try {
    const stat = fs.statSync(STORE_FILE);
    if (cachedStore && stat.mtimeMs === cachedStoreMtime) {
      return cachedStore;
    }
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    const categories =
      Array.isArray(parsed.categories) && parsed.categories.length > 0
        ? parsed.categories
        : DEFAULT_CATEGORIES;
    const loaded: StoreData = {
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
      categories,
      products: Array.isArray(parsed.products) ? parsed.products : DEFAULT_PRODUCTS,
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      nextOrderSeq: typeof parsed.nextOrderSeq === 'number' ? parsed.nextOrderSeq : 1001,
    };
    cachedStore = loaded;
    cachedStoreMtime = stat.mtimeMs;
    return loaded;
  } catch {
    const fallback: StoreData = {
      settings: DEFAULT_SETTINGS,
      categories: DEFAULT_CATEGORIES,
      products: DEFAULT_PRODUCTS,
      orders: [],
      nextOrderSeq: 1001,
    };
    fs.writeFileSync(STORE_FILE, JSON.stringify(fallback, null, 2), 'utf8');
    cachedStore = fallback;
    cachedStoreMtime = fs.statSync(STORE_FILE).mtimeMs;
    return fallback;
  }
}

function writeStore(data: StoreData): void {
  ensureDirs();
  const tmpFile = `${STORE_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpFile, STORE_FILE);
  cachedStore = data;
  try {
    cachedStoreMtime = fs.statSync(STORE_FILE).mtimeMs;
  } catch {
    cachedStoreMtime = 0;
  }
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function createSessionToken(email: string): string {
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 7; // 7 days
  const payload = Buffer.from(JSON.stringify({ email, exp }), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string | undefined): { email: string } | null {
  if (!token || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  if (!safeEqual(sig, expected)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      email?: string;
      exp?: number;
    };
    if (!decoded.email || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) {
      return null;
    }
    if (decoded.email.toLowerCase() !== ADMIN_EMAIL) return null;
    return { email: decoded.email };
  } catch {
    return null;
  }
}

function extractToken(req: Request): string | undefined {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === 'isa_admin_session') {
      return decodeURIComponent(v.join('='));
    }
  }
  return undefined;
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const session = verifySessionToken(extractToken(req));
  if (!session) {
    res.status(401).json({ error: 'Sessão administrativa expirada ou não autenticada.' });
    return;
  }
  next();
}

function sanitizeSlug(input: string): string {
  const slug = input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return slug || `produto-${Date.now()}`;
}

async function startServer() {
  ensureDirs();
  // Seed file on boot if absent
  readStore();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '8mb' }));

  // Fast caching headers for static images (cuts repeat load times to near 0ms)
  app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d', etag: true }));
  app.use('/src/assets/images', (_req, res, next) => {
    res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
    next();
  });
  app.use('/assets/products', (_req, res, next) => {
    res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
    next();
  });

  // Public storefront data (served from RAM cache + gzip when supported)
  app.get('/api/store', (req, res) => {
    const store = readStore();
    const activeProducts = store.products.filter((p) => p.active);
    const payload = JSON.stringify({
      settings: store.settings,
      categories: store.categories,
      products: activeProducts,
    });
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=60');
    if ((req.headers['accept-encoding'] || '').includes('gzip')) {
      res.setHeader('Content-Encoding', 'gzip');
      res.end(zlib.gzipSync(payload));
      return;
    }
    res.end(payload);
  });

  // Public virtual assistant chat (Bia) powered by server-side Gemini Interactions API
  app.post('/api/assistant', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error:
          'A assistente está momentaneamente indisponível. Você pode falar agora mesmo pelo WhatsApp (18) 98808-9841 ou Instagram @mairazonta_semijoias.',
      });
      return;
    }

    const message = String(req.body?.message || '').trim().slice(0, 600);
    if (!message) {
      res.status(400).json({ error: 'Escreva uma mensagem para a Bia.' });
      return;
    }

    const rawHistory = Array.isArray(req.body?.history) ? req.body.history.slice(-6) : [];
    const store = readStore();
    const categoryLabelMap = new Map(store.categories.map((c) => [c.id, c.label]));
    const catalogLines = store.products
      .filter((p) => p.active)
      .slice(0, 25)
      .map(
        (p) =>
          `- ${p.name} | Categoria: ${categoryLabelMap.get(p.category) || p.category} | Varejo: R$ ${p.priceRetail.toFixed(
            2
          )} | Atacado: R$ ${p.priceWholesale.toFixed(2)} (mín. ${
            p.minWholesaleQty
          } un.) | Tamanhos: ${p.sizes.join(', ')}${
            p.allowPersonalization ? ' | Aceita embalagem presente ou observação' : ''
          }${p.videoUrl ? ' | Tem vídeo na vitrine' : ''}`
      )
      .join('\n');

    const whatsappLine = store.settings.whatsappNumber
      ? `- WhatsApp oficial: ${store.settings.whatsappDisplay || store.settings.whatsappNumber} (link: https://wa.me/${store.settings.whatsappNumber})`
      : '- WhatsApp: disponível diretamente pelo botão oficial de WhatsApp aqui do site';

    const systemInstruction = `Você é a Bia, consultora humanizada e acolhedora da loja ${store.settings.storeName} Semijoias (${store.settings.instagramHandle}), especializada em semijoias banhadas a ouro 18k com garantia, Coleção Be Life, brincos orgânicos, pulseiras riviera, braceletes e lenços de cetim.
Responda sempre em português do Brasil, de forma elegante, simpática, objetiva (máximo 3 a 4 frases curtas por resposta) e prestativa.
Use apenas as informações reais da loja abaixo:
- Bio: ${store.settings.bio}
- Endereço e eventos: ${store.settings.cityState} — Bazar das Amigas (14 de novembro de 2026, das 9h às 13h, Rua Rio Negro, 365 — Jardim Iporã)
- Parceira oficial: Vip Gold @qsbauru
- Formas de pagamento: Pix, cartão de crédito em até 3x (ex: bracelete inspiração 3x R$ 70,00; riviera/escapulário 2x R$ 90,00; brinco orgânico 2x R$ 36,00; lenço cetim 2x R$ 30,00) e débito
- Cuidados essenciais: manter longe da umidade, tirar para dormir/banho/exercícios, esperar perfume e creme secarem e guardar em porta-joias individual
${whatsappLine}
- Instagram oficial: ${store.settings.instagramHandle} (link: ${store.settings.instagramUrl})
- Produtos disponíveis:
${catalogLines}

Sempre que a cliente quiser fechar pedido, reservar peça, entrar no Grupo VIP ou confirmar disponibilidade, encaminhe com carinho para o WhatsApp oficial (${store.settings.whatsappDisplay}) ou Instagram (${store.settings.instagramHandle}).`;

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const transcript = rawHistory
        .map((h: { role?: string; text?: string }) =>
          `${h.role === 'assistant' ? 'Bia' : 'Cliente'}: ${String(h.text || '').slice(0, 300)}`
        )
        .join('\n');

      const prompt = transcript
        ? `Histórico recente:\n${transcript}\n\nNova mensagem da cliente: ${message}`
        : message;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const reply = (interaction.output_text || '').trim();
      if (!reply) {
        res.status(502).json({
          error:
            'Não consegui formular a resposta agora. Que tal chamar nossa equipe no WhatsApp?',
        });
        return;
      }

      res.json({ reply });
    } catch (error) {
      console.error('Assistant Gemini error:', error);
      res.status(502).json({
        error:
          'Desculpe, tive uma instabilidade rápida. Você pode continuar seu atendimento direto pelo nosso WhatsApp ou Instagram!',
      });
    }
  });

  // Public order creation
  app.post('/api/orders', (req, res) => {
    const body = req.body || {};
    const customerName = String(body.customerName || '').trim().slice(0, 120);
    const customerPhone = String(body.customerPhone || '').trim().slice(0, 30);
    const customerCity = String(body.customerCity || '').trim().slice(0, 100);
    const customerAddress = String(body.customerAddress || '').trim().slice(0, 240);
    const customerCep = String(body.customerCep || '').trim().slice(0, 20);
    const notes = String(body.notes || '').trim().slice(0, 500);
    const paymentMethod = VALID_PAYMENTS.has(body.paymentMethod) ? body.paymentMethod : 'whatsapp';
    const rawItems = Array.isArray(body.items) ? body.items : [];

    if (customerName.length < 2) {
      res.status(400).json({ error: 'Informe seu nome completo.' });
      return;
    }
    if (customerPhone.replace(/\D/g, '').length < 8) {
      res.status(400).json({ error: 'Informe um número de WhatsApp válido.' });
      return;
    }
    if (rawItems.length === 0 || rawItems.length > 50) {
      res.status(400).json({ error: 'Sua sacola está vazia.' });
      return;
    }

    const store = readStore();
    const catalogMap = new Map(store.products.map((p) => [p.id, p]));
    const validatedItems: OrderItem[] = [];
    let total = 0;
    let itemsCount = 0;

    for (const raw of rawItems) {
      const productId = String(raw.productId || '');
      const catalogProduct = catalogMap.get(productId);
      if (!catalogProduct) continue;

      const qty = Math.max(1, Math.min(500, Math.floor(Number(raw.quantity) || 1)));
      const requestedMode = raw.mode === 'atacado' ? 'atacado' : 'varejo';
      const effectiveMode =
        requestedMode === 'atacado' && qty >= catalogProduct.minWholesaleQty ? 'atacado' : 'varejo';
      const unitPrice =
        effectiveMode === 'atacado' ? catalogProduct.priceWholesale : catalogProduct.priceRetail;
      const size = String(raw.size || catalogProduct.sizes[0] || 'Único').trim().slice(0, 40);
      const personalization = raw.personalization
        ? String(raw.personalization).trim().slice(0, 120)
        : undefined;

      validatedItems.push({
        productId: catalogProduct.id,
        productName: catalogProduct.name,
        imageUrl: catalogProduct.imageUrl,
        size,
        quantity: qty,
        mode: effectiveMode,
        unitPrice,
        personalization,
      });

      total += unitPrice * qty;
      itemsCount += qty;
    }

    if (validatedItems.length === 0) {
      res.status(400).json({ error: 'Nenhum produto válido encontrado na sacola.' });
      return;
    }

    const orderSeq = store.nextOrderSeq || 1001;
    const now = new Date().toISOString();
    const order: Order = {
      id: `order-${orderSeq}-${crypto.randomBytes(3).toString('hex')}`,
      orderNumber: `#${orderSeq}`,
      customerName,
      customerPhone,
      customerCity,
      customerAddress,
      customerCep,
      paymentMethod,
      notes,
      items: validatedItems,
      itemsCount,
      total: Number(total.toFixed(2)),
      status: 'pendente',
      createdAt: now,
    };

    store.orders.unshift(order);
    store.nextOrderSeq = orderSeq + 1;
    writeStore(store);

    res.status(201).json({ order });
  });

  // Admin auth
  app.post('/api/admin/login', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!safeEqual(email, ADMIN_EMAIL) || !safeEqual(password, ADMIN_PASSWORD)) {
      res.status(401).json({ error: 'Login ou senha incorretos.' });
      return;
    }

    const token = createSessionToken(email);
    res.cookie('isa_admin_session', token, {
      httpOnly: true,
      sameSite: 'none',
      secure: true,
      maxAge: 1000 * 60 * 60 * 24 * 7,
      path: '/',
    });
    res.json({ ok: true, email, token });
  });

  app.post('/api/admin/logout', (_req, res) => {
    res.clearCookie('isa_admin_session', { path: '/', sameSite: 'none', secure: true });
    res.json({ ok: true });
  });

  app.get('/api/admin/session', (req, res) => {
    const session = verifySessionToken(extractToken(req));
    if (!session) {
      res.json({ authenticated: false });
      return;
    }
    res.json({ authenticated: true, email: session.email });
  });

  // Admin dashboard (all products including inactive + categories + orders + settings)
  app.get('/api/admin/dashboard', requireAdmin, (_req, res) => {
    const store = readStore();
    res.json({
      settings: store.settings,
      categories: store.categories,
      products: store.products,
      orders: store.orders,
    });
  });

  // Admin create category
  app.post('/api/admin/categories', requireAdmin, (req, res) => {
    const body = req.body || {};
    const label = String(body.label || '').trim().slice(0, 60);
    if (label.length < 2) {
      res.status(400).json({ error: 'Informe um nome válido para a categoria (mínimo 2 letras).' });
      return;
    }

    const store = readStore();
    let id = sanitizeSlug(body.id || label);
    if (id === 'todos' || id === 'favoritos') {
      id = `cat-${id}`;
    }
    if (store.categories.some((c) => c.id === id)) {
      id = `${id}-${crypto.randomBytes(2).toString('hex')}`;
    }

    const subtitle = String(body.subtitle || '').trim().slice(0, 140) || undefined;
    const imageUrl = String(body.imageUrl || '').trim().slice(0, 500) || undefined;

    const category: StoreCategory = { id, label, subtitle, imageUrl };
    store.categories.push(category);
    writeStore(store);
    res.status(201).json({ category, categories: store.categories });
  });

  // Admin update category
  app.put('/api/admin/categories/:id', requireAdmin, (req, res) => {
    const id = req.params.id;
    const store = readStore();
    const index = store.categories.findIndex((c) => c.id === id);
    if (index === -1) {
      res.status(404).json({ error: 'Categoria não encontrada.' });
      return;
    }

    const existing = store.categories[index];
    const body = req.body || {};
    const label = body.label !== undefined ? String(body.label).trim().slice(0, 60) : existing.label;
    if (label.length < 2) {
      res.status(400).json({ error: 'Nome da categoria inválido.' });
      return;
    }

    const updated: StoreCategory = {
      ...existing,
      label,
      subtitle:
        body.subtitle !== undefined ? String(body.subtitle).trim().slice(0, 140) || undefined : existing.subtitle,
      imageUrl:
        body.imageUrl !== undefined ? String(body.imageUrl).trim().slice(0, 500) || undefined : existing.imageUrl,
    };

    store.categories[index] = updated;
    writeStore(store);
    res.json({ category: updated, categories: store.categories });
  });

  // Admin delete category (migrating any linked products to a remaining category)
  app.delete('/api/admin/categories/:id', requireAdmin, (req, res) => {
    const id = req.params.id;
    const store = readStore();
    const index = store.categories.findIndex((c) => c.id === id);
    if (index === -1) {
      res.status(404).json({ error: 'Categoria não encontrada.' });
      return;
    }
    if (store.categories.length <= 1) {
      res.status(400).json({ error: 'Mantenha pelo menos uma categoria cadastrada na loja.' });
      return;
    }

    const remaining = store.categories.filter((c) => c.id !== id);
    const requestedReassign = String(req.body?.reassignTo || req.query?.reassignTo || '').trim();
    const fallbackCategory = remaining.some((c) => c.id === requestedReassign)
      ? requestedReassign
      : remaining[0].id;

    let movedCount = 0;
    const now = new Date().toISOString();
    store.products = store.products.map((p) => {
      if (p.category === id) {
        movedCount += 1;
        return { ...p, category: fallbackCategory, updatedAt: now };
      }
      return p;
    });

    store.categories = remaining;
    writeStore(store);
    res.json({
      ok: true,
      categories: store.categories,
      products: store.products,
      movedCount,
      reassignedTo: fallbackCategory,
    });
  });

  // Admin image upload (base64 data URI -> public/uploads)
  app.post('/api/admin/upload', requireAdmin, (req, res) => {
    const dataUrl = String(req.body?.dataUrl || '');
    const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/);
    if (!match) {
      res.status(400).json({ error: 'Formato de imagem inválido. Envie PNG, JPG ou WebP.' });
      return;
    }
    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 5 * 1024 * 1024) {
      res.status(400).json({ error: 'Imagem muito grande. Tamanho máximo de 5 MB.' });
      return;
    }
    const filename = `produto-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, filename), buffer);
    res.status(201).json({ url: `/uploads/${filename}` });
  });

  // Admin video upload (raw binary stream up to 25 MB -> public/uploads)
  app.post(
    '/api/admin/upload-video',
    requireAdmin,
    express.raw({ type: ['video/*', 'application/octet-stream'], limit: '25mb' }),
    (req, res) => {
      const buf = req.body as Buffer;
      if (!Buffer.isBuffer(buf) || buf.length === 0) {
        res.status(400).json({ error: 'Arquivo de vídeo vazio ou inválido.' });
        return;
      }
      if (buf.length > 25 * 1024 * 1024) {
        res.status(400).json({ error: 'Vídeo muito grande. Limite máximo de 25 MB.' });
        return;
      }
      const rawExt = String(req.headers['x-file-ext'] || 'mp4')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');
      const allowedExt = new Set(['mp4', 'webm', 'mov', 'm4v', 'ogg']);
      const ext = allowedExt.has(rawExt) ? rawExt : 'mp4';
      const filename = `video-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
      fs.writeFileSync(path.join(UPLOADS_DIR, filename), buf);
      res.status(201).json({ url: `/uploads/${filename}` });
    }
  );

  // Admin PDV sale (creates completed order with discount/change and deducts stock)
  app.post('/api/admin/pos/sale', requireAdmin, (req, res) => {
    const body = req.body || {};
    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length === 0 || rawItems.length > 100) {
      res.status(400).json({ error: 'Adicione ao menos um produto ao caixa.' });
      return;
    }

    const store = readStore();
    const catalogMap = new Map(store.products.map((p) => [p.id, p]));
    const validatedItems: OrderItem[] = [];
    let subtotal = 0;
    let itemsCount = 0;

    for (const raw of rawItems) {
      const productId = String(raw.productId || '');
      const product = catalogMap.get(productId);
      if (!product) continue;

      const qty = Math.max(1, Math.min(1000, Math.floor(Number(raw.quantity) || 1)));
      const mode: 'varejo' | 'atacado' = raw.mode === 'atacado' ? 'atacado' : 'varejo';
      const unitPrice = mode === 'atacado' ? product.priceWholesale : product.priceRetail;
      const size = String(raw.size || product.sizes[0] || 'Único').trim().slice(0, 40);
      const personalization = raw.personalization
        ? String(raw.personalization).trim().slice(0, 120)
        : undefined;

      validatedItems.push({
        productId: product.id,
        productName: product.name,
        imageUrl: product.imageUrl,
        size,
        quantity: qty,
        mode,
        unitPrice,
        personalization,
      });

      subtotal += unitPrice * qty;
      itemsCount += qty;
    }

    if (validatedItems.length === 0) {
      res.status(400).json({ error: 'Nenhum produto válido encontrado na venda.' });
      return;
    }

    // Deduct stock safely
    for (const item of validatedItems) {
      const idx = store.products.findIndex((p) => p.id === item.productId);
      if (idx !== -1) {
        store.products[idx] = {
          ...store.products[idx],
          stock: Math.max(0, store.products[idx].stock - item.quantity),
          updatedAt: new Date().toISOString(),
        };
      }
    }

    const discountType = body.discountType === 'percent' ? 'percent' : 'value';
    const rawDiscount = Math.max(0, Number(body.discountValue) || 0);
    const discountAmount =
      discountType === 'percent'
        ? Math.min(subtotal, (subtotal * Math.min(100, rawDiscount)) / 100)
        : Math.min(subtotal, rawDiscount);

    const total = Math.max(0, Number((subtotal - discountAmount).toFixed(2)));
    const paymentMethod: PaymentMethod = VALID_PAYMENTS.has(body.paymentMethod)
      ? body.paymentMethod
      : 'pix';
    const rawPaid = Number(body.amountPaid);
    const amountPaid =
      paymentMethod === 'dinheiro' && Number.isFinite(rawPaid) && rawPaid > 0
        ? Number(rawPaid.toFixed(2))
        : total;
    const change =
      paymentMethod === 'dinheiro' && amountPaid >= total
        ? Number((amountPaid - total).toFixed(2))
        : 0;

    const orderSeq = store.nextOrderSeq || 1001;
    const now = new Date().toISOString();
    const order: Order = {
      id: `pdv-${orderSeq}-${crypto.randomBytes(3).toString('hex')}`,
      orderNumber: `#${orderSeq}`,
      origin: 'pdv',
      customerName: String(body.customerName || 'Cliente Balcão').trim().slice(0, 120) || 'Cliente Balcão',
      customerPhone: String(body.customerPhone || '').trim().slice(0, 30),
      customerCity: '',
      customerAddress: '',
      customerCep: '',
      paymentMethod,
      notes: String(body.notes || '').trim().slice(0, 500),
      items: validatedItems,
      itemsCount,
      subtotal: Number(subtotal.toFixed(2)),
      discount: Number(discountAmount.toFixed(2)),
      amountPaid,
      change,
      total,
      status: 'concluido',
      createdAt: now,
    };

    store.orders.unshift(order);
    store.nextOrderSeq = orderSeq + 1;
    writeStore(store);

    res.status(201).json({ order, products: store.products });
  });

  // Admin create product
  app.post('/api/admin/products', requireAdmin, (req, res) => {
    const body = req.body || {};
    const name = String(body.name || '').trim().slice(0, 140);
    if (name.length < 2) {
      res.status(400).json({ error: 'Informe o nome do produto.' });
      return;
    }
    const sizes = Array.isArray(body.sizes)
      ? body.sizes.map((s: unknown) => String(s).trim().slice(0, 40)).filter(Boolean).slice(0, 12)
      : ['P', 'M', 'G', 'GG'];

    const store = readStore();
    const validCatIds = new Set(store.categories.map((c) => c.id));
    const category =
      body.category && validCatIds.has(body.category)
        ? String(body.category)
        : store.categories[0]?.id || 'conjuntos';
    let id = sanitizeSlug(body.id || name);
    if (store.products.some((p) => p.id === id)) {
      id = `${id}-${crypto.randomBytes(2).toString('hex')}`;
    }

    const rawVideo = String(body.videoUrl || '').trim().slice(0, 500);

    const product: Product = {
      id,
      name,
      category,
      description: String(body.description || '').trim().slice(0, 1200),
      priceRetail: Math.max(0, Number(body.priceRetail) || 0),
      priceWholesale: Math.max(0, Number(body.priceWholesale) || 0),
      minWholesaleQty: Math.max(1, Math.min(500, Math.floor(Number(body.minWholesaleQty) || 6))),
      imageUrl: String(
        body.imageUrl || '/src/assets/images/mz_bracelete_inspiracao_1798653596283.jpg'
      )
        .trim()
        .slice(0, 500),
      videoUrl: rawVideo || undefined,
      sizes: sizes.length > 0 ? sizes : ['Único'],
      badge: body.badge ? String(body.badge).trim().slice(0, 60) : undefined,
      stock: Math.max(0, Math.floor(Number(body.stock) || 0)),
      allowPersonalization: Boolean(body.allowPersonalization),
      featured: Boolean(body.featured),
      active: body.active !== undefined ? Boolean(body.active) : true,
      updatedAt: new Date().toISOString(),
    };

    store.products.unshift(product);
    writeStore(store);
    res.status(201).json({ product });
  });

  // Admin update product
  app.put('/api/admin/products/:id', requireAdmin, (req, res) => {
    const id = req.params.id;
    const store = readStore();
    const index = store.products.findIndex((p) => p.id === id);
    if (index === -1) {
      res.status(404).json({ error: 'Produto não encontrado.' });
      return;
    }
    const existing = store.products[index];
    const body = req.body || {};
    const name = body.name !== undefined ? String(body.name).trim().slice(0, 140) : existing.name;
    if (name.length < 2) {
      res.status(400).json({ error: 'Nome do produto inválido.' });
      return;
    }
    const sizes = Array.isArray(body.sizes)
      ? body.sizes.map((s: unknown) => String(s).trim().slice(0, 40)).filter(Boolean).slice(0, 12)
      : existing.sizes;

    const validCatIds = new Set(store.categories.map((c) => c.id));
    const updated: Product = {
      ...existing,
      name,
      category: body.category && validCatIds.has(body.category) ? String(body.category) : existing.category,
      description:
        body.description !== undefined ? String(body.description).trim().slice(0, 1200) : existing.description,
      priceRetail:
        body.priceRetail !== undefined ? Math.max(0, Number(body.priceRetail) || 0) : existing.priceRetail,
      priceWholesale:
        body.priceWholesale !== undefined
          ? Math.max(0, Number(body.priceWholesale) || 0)
          : existing.priceWholesale,
      minWholesaleQty:
        body.minWholesaleQty !== undefined
          ? Math.max(1, Math.min(500, Math.floor(Number(body.minWholesaleQty) || 6)))
          : existing.minWholesaleQty,
      imageUrl: body.imageUrl !== undefined ? String(body.imageUrl).trim().slice(0, 500) : existing.imageUrl,
      videoUrl:
        body.videoUrl !== undefined
          ? String(body.videoUrl).trim().slice(0, 500) || undefined
          : existing.videoUrl,
      sizes: sizes.length > 0 ? sizes : ['Único'],
      badge: body.badge !== undefined ? String(body.badge).trim().slice(0, 60) || undefined : existing.badge,
      stock: body.stock !== undefined ? Math.max(0, Math.floor(Number(body.stock) || 0)) : existing.stock,
      allowPersonalization:
        body.allowPersonalization !== undefined
          ? Boolean(body.allowPersonalization)
          : existing.allowPersonalization,
      featured: body.featured !== undefined ? Boolean(body.featured) : existing.featured,
      active: body.active !== undefined ? Boolean(body.active) : existing.active,
      updatedAt: new Date().toISOString(),
    };

    store.products[index] = updated;
    writeStore(store);
    res.json({ product: updated });
  });

  // Admin delete product
  app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
    const id = req.params.id;
    const store = readStore();
    const before = store.products.length;
    store.products = store.products.filter((p) => p.id !== id);
    if (store.products.length === before) {
      res.status(404).json({ error: 'Produto não encontrado.' });
      return;
    }
    writeStore(store);
    res.json({ ok: true });
  });

  // Admin update settings
  app.put('/api/admin/settings', requireAdmin, (req, res) => {
    const body = req.body || {};
    const store = readStore();
    const updated: StoreSettings = {
      ...store.settings,
      storeName: String(body.storeName ?? store.settings.storeName).trim().slice(0, 100) || 'Maira Zonta',
      instagramHandle: String(body.instagramHandle ?? store.settings.instagramHandle).trim().slice(0, 60),
      instagramUrl: String(body.instagramUrl ?? store.settings.instagramUrl).trim().slice(0, 300),
      whatsappNumber: String(body.whatsappNumber ?? store.settings.whatsappNumber)
        .replace(/\D/g, '')
        .slice(0, 20),
      whatsappDisplay: String(body.whatsappDisplay ?? store.settings.whatsappDisplay).trim().slice(0, 30),
      shopeeUrl: String(body.shopeeUrl ?? store.settings.shopeeUrl).trim().slice(0, 300),
      bio: String(body.bio ?? store.settings.bio).trim().slice(0, 400),
      heroTitle: String(body.heroTitle ?? store.settings.heroTitle).trim().slice(0, 160),
      heroSubtitle: String(body.heroSubtitle ?? store.settings.heroSubtitle).trim().slice(0, 320),
      announcement: String(body.announcement ?? store.settings.announcement).trim().slice(0, 180),
      cityState: String(body.cityState ?? store.settings.cityState).trim().slice(0, 100),
      wholesaleMinQty: Math.max(
        1,
        Math.min(500, Math.floor(Number(body.wholesaleMinQty ?? store.settings.wholesaleMinQty) || 6))
      ),
      postsCount: String(body.postsCount ?? store.settings.postsCount).trim().slice(0, 20),
      followersCount: String(body.followersCount ?? store.settings.followersCount).trim().slice(0, 20),
      footerNote: String(body.footerNote ?? store.settings.footerNote).trim().slice(0, 240),
      updatedAt: new Date().toISOString(),
    };
    store.settings = updated;
    writeStore(store);
    res.json({ settings: updated });
  });

  // Admin update order status/notes
  app.put('/api/admin/orders/:id', requireAdmin, (req, res) => {
    const id = req.params.id;
    const store = readStore();
    const index = store.orders.findIndex((o) => o.id === id);
    if (index === -1) {
      res.status(404).json({ error: 'Pedido não encontrado.' });
      return;
    }
    const existing = store.orders[index];
    const body = req.body || {};
    const status = body.status && VALID_STATUSES.has(body.status) ? body.status : existing.status;
    const notes = body.notes !== undefined ? String(body.notes).trim().slice(0, 500) : existing.notes;
    store.orders[index] = {
      ...existing,
      status,
      notes,
      updatedAt: new Date().toISOString(),
    };
    writeStore(store);
    res.json({ order: store.orders[index] });
  });

  // Admin delete order
  app.delete('/api/admin/orders/:id', requireAdmin, (req, res) => {
    const id = req.params.id;
    const store = readStore();
    store.orders = store.orders.filter((o) => o.id !== id);
    writeStore(store);
    res.json({ ok: true });
  });

  // Mount Vite in dev or serve dist in production
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(
      express.static(distDir, {
        maxAge: '7d',
        etag: true,
        setHeaders: (res, filePath) => {
          if (filePath.includes(`${path.sep}assets${path.sep}`) && /-[a-zA-Z0-9_-]{8}\./.test(filePath)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Maira Zonta Semijoias server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
