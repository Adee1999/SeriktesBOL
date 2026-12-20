export interface Category {
  id: string;
  name: string;
  sortOrder?: number;
}

export interface TemplateItem {
  id: string;
  code: string;
  title: string;
  categoryId: string;
  imageUrl: string;
  sortOrder?: number;
}

export type MaterialId = string;

export type PricingType = 'sqm' | 'piece' | 'fixed';

export interface MaterialPrice {
  id: MaterialId;
  name: string;
  description: string;
  pricePerSqm: number;
  pricingType?: PricingType;
  sortOrder?: number;
}

export interface AppSettings {
  companyName: string;
  phoneDisplay: string;
  whatsappNumber: string;
}

export interface PromoCode {
  code: string;
  cashbackPercent: number;
  totalCashback: number;
  confirmedOrdersCount: number;
  isActive: boolean;
  createdAt?: number;
  updatedAt?: number;
}

export type PromoOrderStatus = 'pending' | 'confirmed' | 'rejected';

export interface PromoOrder {
  id: string;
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
  cashbackPercent: number;
  cashbackAmount: number;
  status: PromoOrderStatus;
  customerContact: string;
  fileLink: string;
  designUploadId: string;
  createdAtMs: number;
  confirmedAtMs?: number;
}
