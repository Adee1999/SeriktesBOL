export interface Category {
  id: string;
  name: string;
}

export interface TemplateItem {
  id: string;
  code: string;
  title: string;
  categoryId: string;
  imageUrl: string;
}

export type MaterialId = 'banner' | 'vinyl' | 'stand' | 'maket' | 'maket3d';

export interface MaterialPrice {
  id: MaterialId;
  name: string;
  description: string;
  pricePerSqm: number;
}

export interface AppSettings {
  companyName: string;
  phoneDisplay: string;
  whatsappNumber: string;
  adminPassword: string;
}
