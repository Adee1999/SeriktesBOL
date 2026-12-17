import { MaterialPrice, PricingType } from '../types';

export function getPricingType(material?: MaterialPrice): PricingType {
  const t = material?.pricingType;
  if (t === 'piece' || t === 'fixed' || t === 'sqm') {
    return t;
  }
  return 'sqm';
}

export function getPricingUnitSuffix(pricingType: PricingType): string {
  switch (pricingType) {
    case 'piece':
      return '₸ / дана';
    case 'fixed':
      return '₸ (тұрақты)';
    case 'sqm':
    default:
      return '₸ / м²';
  }
}

export function getPricingTypeLabel(pricingType: PricingType): string {
  switch (pricingType) {
    case 'piece':
      return 'Дана';
    case 'fixed':
      return 'Тұрақты баға';
    case 'sqm':
    default:
      return 'Шаршы метр (м²)';
  }
}

export function calculateMaterialTotal(params: {
  material?: MaterialPrice;
  widthCm: number;
  heightCm: number;
  quantity: number;
}): number {
  const { material, widthCm, heightCm, quantity } = params;
  if (!material) return 0;
  const pricingType = getPricingType(material);
  if (pricingType === 'fixed') {
    return Math.round(material.pricePerSqm);
  }
  if (pricingType === 'piece') {
    return Math.round(Math.max(1, quantity) * material.pricePerSqm);
  }
  const areaSqm = (widthCm / 100) * (heightCm / 100);
  return Math.round(areaSqm * material.pricePerSqm);
}
