import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { PricingType } from '../types';

export const DEFAULT_PROMO_CODE = 'ASANOV';
export const DEFAULT_CASHBACK_PERCENT = 3;

export const MAX_PROMO_CODE_LEN = 32;
export const MIN_PROMO_CODE_LEN = 2;
export const MAX_CUSTOMER_CONTACT_LEN = 120;
export const MAX_FILE_LINK_LEN = 500;
export const MAX_PROMO_CASHBACK_BALANCE = 100_000_000;
export const MAX_PROMO_PERCENT = 100;

export function normalizePromoCodeInput(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, MAX_PROMO_CODE_LEN);
}

export function isValidPromoCodeFormat(code: string): boolean {
  return /^[A-Z0-9_-]{2,32}$/.test(code);
}

export function calculateCashbackAmount(
  totalPrice: number,
  percent: number
): number {
  const safePrice = Number.isFinite(totalPrice) ? Math.max(0, totalPrice) : 0;
  const safePercent = Number.isFinite(percent)
    ? Math.max(0, Math.min(MAX_PROMO_PERCENT, percent))
    : 0;
  return Math.round((safePrice * safePercent) / 100);
}

export function generatePromoOrderId(): string {
  const alphabet =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let suffix = '';
  for (let i = 0; i < bytes.length; i++) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `ord-${Date.now()}-${suffix}`;
}

export async function checkPromoCodeActive(
  rawCode: string
): Promise<'valid' | 'invalid' | 'error'> {
  const code = normalizePromoCodeInput(rawCode);
  if (!isValidPromoCodeFormat(code)) {
    return 'invalid';
  }
  try {
    const snap = await getDoc(doc(db, 'activePromoCodes', code));
    if (snap.exists() && snap.data().isActive === true) {
      return 'valid';
    }
    return 'invalid';
  } catch {
    return 'error';
  }
}

export interface CreatePromoOrderInput {
  promoCode: string;
  orderType: 'template' | 'custom';
  itemCode: string;
  itemTitle: string;
  materialName: string;
  pricingType: PricingType;
  widthCm: number;
  heightCm: number;
  quantity: number;
  totalPrice: number;
  customerContact: string;
  fileLink: string;
  designUploadId: string;
}

export async function submitPromoOrder(
  input: CreatePromoOrderInput
): Promise<string> {
  const orderId = generatePromoOrderId();
  const safeCode = normalizePromoCodeInput(input.promoCode);
  const safeWidth = Math.max(10, Math.min(2000, Math.round(input.widthCm)));
  const safeHeight = Math.max(10, Math.min(2000, Math.round(input.heightCm)));
  const safeQuantity = Math.max(1, Math.min(10000, Math.floor(input.quantity)));
  const safeTotalPrice = Math.max(
    0,
    Math.min(MAX_PROMO_CASHBACK_BALANCE, Math.round(input.totalPrice))
  );

  await setDoc(doc(db, 'promoOrders', orderId), {
    id: orderId,
    promoCode: safeCode,
    orderType: input.orderType,
    itemCode: input.itemCode.trim().slice(0, 40),
    itemTitle: (input.itemTitle.trim() || 'Тапсырыс').slice(0, 200),
    materialName: (input.materialName.trim() || 'Материал').slice(0, 100),
    pricingType: input.pricingType,
    widthCm: safeWidth,
    heightCm: safeHeight,
    quantity: safeQuantity,
    totalPrice: safeTotalPrice,
    cashbackPercent: 0,
    cashbackAmount: 0,
    status: 'pending',
    customerContact: input.customerContact
      .trim()
      .slice(0, MAX_CUSTOMER_CONTACT_LEN),
    fileLink: input.fileLink.trim().slice(0, MAX_FILE_LINK_LEN),
    designUploadId: input.designUploadId.trim().slice(0, 128),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return orderId;
}
