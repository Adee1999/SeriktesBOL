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
