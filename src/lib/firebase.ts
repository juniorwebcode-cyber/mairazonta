import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { Order, Product, StoreCategory, StoreSettings } from '../types.ts';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_DATABASE_ID = firebaseConfig.firestoreDatabaseId;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

export async function signInAdminWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export async function syncCatalogToFirestore(
  products: Product[],
  settings: StoreSettings,
  categories?: StoreCategory[]
): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('Conecte sua conta Google primeiro para sincronizar com o Firestore.');
  }

  const batch = writeBatch(db);
  if (Array.isArray(categories)) {
    for (const cat of categories.slice(0, 50)) {
      const safeId = cat.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
      if (!safeId) continue;
      const catPayload: Record<string, unknown> = {
        id: safeId,
        label: cat.label.slice(0, 60),
        updatedAt: serverTimestamp(),
      };
      if (cat.subtitle && cat.subtitle.trim()) {
        catPayload.subtitle = cat.subtitle.trim().slice(0, 140);
      }
      if (cat.imageUrl && cat.imageUrl.trim()) {
        catPayload.imageUrl = cat.imageUrl.trim().slice(0, 500);
      }
      batch.set(doc(db, 'categories', safeId), catPayload);
    }
  }
  for (const product of products.slice(0, 50)) {
    const safeId = product.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
    const ref = doc(db, 'products', safeId);
    const payload: Record<string, unknown> = {
      id: safeId,
      name: product.name.slice(0, 140),
      category: product.category,
      description: product.description.slice(0, 1200),
      priceRetail: Number(product.priceRetail) || 0,
      priceWholesale: Number(product.priceWholesale) || 0,
      minWholesaleQty: Math.max(1, Math.min(500, Number(product.minWholesaleQty) || 6)),
      imageUrl: product.imageUrl.slice(0, 500),
      sizes: (product.sizes.length ? product.sizes : ['Único']).slice(0, 12).map((s) => s.slice(0, 40)),
      stock: Math.max(0, Number(product.stock) || 0),
      allowPersonalization: Boolean(product.allowPersonalization),
      featured: Boolean(product.featured),
      active: Boolean(product.active),
      updatedAt: serverTimestamp(),
    };
    if (product.videoUrl && product.videoUrl.trim()) {
      payload.videoUrl = product.videoUrl.trim().slice(0, 500);
    }
    if (product.badge && product.badge.trim()) {
      payload.badge = product.badge.trim().slice(0, 60);
    }
    batch.set(ref, payload);
  }

  const settingsRef = doc(db, 'settings', 'store');
  batch.set(settingsRef, {
    storeName: settings.storeName.slice(0, 100),
    instagramHandle: settings.instagramHandle.slice(0, 60),
    instagramUrl: settings.instagramUrl.slice(0, 300),
    whatsappNumber: settings.whatsappNumber.slice(0, 30),
    whatsappDisplay: settings.whatsappDisplay.slice(0, 30),
    shopeeUrl: settings.shopeeUrl.slice(0, 300),
    bio: settings.bio.slice(0, 400),
    heroTitle: settings.heroTitle.slice(0, 160),
    heroSubtitle: settings.heroSubtitle.slice(0, 320),
    announcement: settings.announcement.slice(0, 180),
    cityState: settings.cityState.slice(0, 100),
    wholesaleMinQty: Math.max(1, Math.min(500, Number(settings.wholesaleMinQty) || 6)),
    postsCount: settings.postsCount.slice(0, 20),
    followersCount: settings.followersCount.slice(0, 20),
    footerNote: settings.footerNote.slice(0, 240),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}

export async function syncOrderToFirestore(order: Order): Promise<void> {
  if (!auth.currentUser) return;
  const safeId = order.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const path = `orders/${safeId}`;
  try {
    const docData: Record<string, unknown> = {
      id: safeId,
      orderNumber: order.orderNumber.slice(0, 32),
      origin: order.origin === 'pdv' ? 'pdv' : 'site',
      customerName: order.customerName.slice(0, 120),
      customerPhone: order.customerPhone.slice(0, 30),
      customerCity: order.customerCity.slice(0, 100),
      customerAddress: order.customerAddress.slice(0, 240),
      customerCep: order.customerCep.slice(0, 20),
      paymentMethod: order.paymentMethod,
      notes: order.notes.slice(0, 500),
      itemsCount: Math.max(1, Number(order.itemsCount) || 1),
      total: Math.max(0, Number(order.total) || 0),
      status: order.status,
      createdAt: serverTimestamp(),
    };
    if (order.subtotal !== undefined) docData.subtotal = Math.max(0, Number(order.subtotal));
    if (order.discount !== undefined) docData.discount = Math.max(0, Number(order.discount));
    if (order.amountPaid !== undefined) docData.amountPaid = Math.max(0, Number(order.amountPaid));
    if (order.change !== undefined) docData.change = Math.max(0, Number(order.change));
    await setDoc(doc(db, 'orders', safeId), docData);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadActiveProductsFromFirestore(): Promise<Product[]> {
  const path = 'products';
  try {
    const q = query(collection(db, path), where('active', '==', true), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        name: String(data.name || ''),
        category: data.category,
        description: String(data.description || ''),
        priceRetail: Number(data.priceRetail || 0),
        priceWholesale: Number(data.priceWholesale || 0),
        minWholesaleQty: Number(data.minWholesaleQty || 6),
        imageUrl: String(data.imageUrl || ''),
        sizes: Array.isArray(data.sizes) ? data.sizes : ['Único'],
        badge: data.badge ? String(data.badge) : undefined,
        stock: Number(data.stock || 0),
        allowPersonalization: Boolean(data.allowPersonalization),
        featured: Boolean(data.featured),
        active: Boolean(data.active),
        updatedAt: new Date().toISOString(),
      } as Product;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
