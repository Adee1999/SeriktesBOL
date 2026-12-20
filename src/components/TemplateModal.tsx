import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Loader2,
  MessageCircle,
  Minus,
  Package,
  Plus,
  Printer,
  Ruler,
  X,
} from 'lucide-react';
import { AppSettings, MaterialId, MaterialPrice, TemplateItem } from '../types';
import {
  calculateMaterialTotal,
  getPricingType,
  getPricingUnitSuffix,
} from '../utils/pricing';
import { submitPromoOrder } from '../utils/promo';
import { PromoCheckState, PromoCodeField } from './PromoCodeField';

interface TemplateModalProps {
  template: TemplateItem;
  categoryName: string;
  materials: MaterialPrice[];
  settings: AppSettings;
  onClose: () => void;
}

const PRESET_SIZES = [
  { label: '100 × 100 см', width: 100, height: 100 },
  { label: '150 × 100 см', width: 150, height: 100 },
  { label: '200 × 100 см', width: 200, height: 100 },
  { label: '300 × 150 см', width: 300, height: 150 },
];

const PRESET_QUANTITIES = [1, 5, 10, 20, 50];

function cleanWhatsappPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('8')) {
    return '7' + digits.slice(1);
  }
  return digits;
}

export const TemplateModal: React.FC<TemplateModalProps> = ({
  template,
  categoryName,
  materials,
  settings,
  onClose,
}) => {
  const [selectedMaterialId, setSelectedMaterialId] = useState<MaterialId>(
    materials[0]?.id ?? 'banner'
  );
  const [widthCm, setWidthCm] = useState<number>(200);
  const [heightCm, setHeightCm] = useState<number>(100);
  const [quantity, setQuantity] = useState<number>(1);
  const [imgError, setImgError] = useState(false);

  const [promoCode, setPromoCode] = useState('');
  const [customerContact, setCustomerContact] = useState('');
  const [promoCheckState, setPromoCheckState] =
    useState<PromoCheckState>('idle');
  const [isSavingPromoOrder, setIsSavingPromoOrder] = useState(false);
  const [promoSaveError, setPromoSaveError] = useState('');
  const [savedPromoOrderId, setSavedPromoOrderId] = useState<string | null>(
    null
  );

  useEffect(() => {
    setSavedPromoOrderId(null);
    setPromoSaveError('');
  }, [selectedMaterialId, widthCm, heightCm, quantity, promoCode, customerContact]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const selectedMaterial =
    materials.find((m) => m.id === selectedMaterialId) ?? materials[0];
  const pricingType = getPricingType(selectedMaterial);

  const safeWidth = Number.isFinite(widthCm) && widthCm > 0 ? widthCm : 0;
  const safeHeight = Number.isFinite(heightCm) && heightCm > 0 ? heightCm : 0;
  const safeQuantity =
    Number.isFinite(quantity) && quantity > 0 ? Math.floor(quantity) : 0;
  const areaSqm = (safeWidth / 100) * (safeHeight / 100);
  const totalPrice = calculateMaterialTotal({
    material: selectedMaterial,
    widthCm: safeWidth,
    heightCm: safeHeight,
    quantity: Math.max(1, safeQuantity),
  });

  const formatMoney = (val: number) =>
    val.toLocaleString('ru-RU') + ' ₸';

  const adjustSize = (
    setter: React.Dispatch<React.SetStateAction<number>>,
    delta: number
  ) => {
    setter((prev) => {
      const next = (Number.isFinite(prev) ? prev : 0) + delta;
      return Math.max(10, Math.min(2000, next));
    });
  };

  const handleNumberInput = (
    rawValue: string,
    setter: React.Dispatch<React.SetStateAction<number>>
  ) => {
    if (rawValue === '') {
      setter(0);
      return;
    }
    const parsed = parseInt(rawValue, 10);
    if (!Number.isNaN(parsed)) {
      setter(Math.max(0, Math.min(2000, parsed)));
    }
  };

  const adjustQuantity = (delta: number) => {
    setQuantity((prev) => {
      const next = (Number.isFinite(prev) ? prev : 1) + delta;
      return Math.max(1, Math.min(10000, next));
    });
  };

  const handleQuantityInput = (rawValue: string) => {
    if (rawValue === '') {
      setQuantity(0);
      return;
    }
    const parsed = parseInt(rawValue, 10);
    if (!Number.isNaN(parsed)) {
      setQuantity(Math.max(0, Math.min(10000, parsed)));
    }
  };

  const hasValidDimensions = safeWidth >= 10 && safeHeight >= 10;
  const hasValidQuantity = pricingType !== 'piece' || safeQuantity >= 1;
  const hasPromoEntered = promoCode.trim().length > 0;
  const promoBlocksOrder = hasPromoEntered && promoCheckState !== 'valid';
  const canOrder =
    Boolean(selectedMaterial) &&
    hasValidDimensions &&
    hasValidQuantity &&
    !promoBlocksOrder;

  const whatsappUrl = useMemo(() => {
    if (!selectedMaterial || !canOrder) return '#';
    const phone = cleanWhatsappPhone(settings.whatsappNumber);
    const unitSuffix = getPricingUnitSuffix(pricingType);
    const lines = [
      'Сәлеметсіз бе! Тапсырыс бергім келеді:',
      '',
      `• Үлгі коды: #${template.code}`,
      `• Атауы: ${template.title}`,
      `• Тақырыбы: ${categoryName}`,
      `• Материал: ${selectedMaterial.name} (${selectedMaterial.pricePerSqm.toLocaleString('ru-RU')} ${unitSuffix})`,
      `• Өлшемі: ${safeWidth} × ${safeHeight} см`,
    ];

    if (pricingType === 'piece') {
      lines.push(`• Саны: ${safeQuantity} дана`);
    } else if (pricingType === 'sqm') {
      lines.push(`• Ауданы: ${areaSqm.toFixed(2)} м²`);
    }

    lines.push(`• Жалпы бағасы: ${formatMoney(totalPrice)}`);

    if (hasPromoEntered && promoCheckState === 'valid') {
      lines.push(`• Промокод: ${promoCode}`);
      if (customerContact.trim()) {
        lines.push(`• Байланыс: ${customerContact.trim()}`);
      }
      if (savedPromoOrderId) {
        lines.push(`• Тапсырыс ID: ${savedPromoOrderId}`);
      }
    }

    return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join('\n'))}`;
  }, [
    areaSqm,
    canOrder,
    categoryName,
    customerContact,
    hasPromoEntered,
    pricingType,
    promoCheckState,
    promoCode,
    safeHeight,
    safeQuantity,
    safeWidth,
    savedPromoOrderId,
    selectedMaterial,
    settings.whatsappNumber,
    template.code,
    template.title,
    totalPrice,
  ]);

  const handleRegisterPromoOrder = async () => {
    if (!selectedMaterial || !canOrder || !hasPromoEntered) return;
    setPromoSaveError('');
    setIsSavingPromoOrder(true);
    try {
      const orderId = await submitPromoOrder({
        promoCode,
        orderType: 'template',
        itemCode: template.code,
        itemTitle: template.title,
        materialName: selectedMaterial.name,
        pricingType,
        widthCm: safeWidth,
        heightCm: safeHeight,
        quantity: pricingType === 'piece' ? Math.max(1, safeQuantity) : 1,
        totalPrice,
        customerContact,
        fileLink: '',
        designUploadId: '',
      });
      setSavedPromoOrderId(orderId);
    } catch {
      setPromoSaveError(
        'Тапсырысты промокодпен тіркеу мүмкін болмады. Қайталап көріңіз.'
      );
    } finally {
      setIsSavingPromoOrder(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-template-title"
    >
      <div
        className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-300 overflow-hidden my-auto max-h-[95vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 px-5 py-4 bg-slate-50 border-b border-slate-200">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-base font-bold text-slate-600 mb-1">
              <span className="font-mono text-blue-800">#{template.code}</span>
              <span aria-hidden="true">·</span>
              <span>{categoryName}</span>
            </div>
            <h2
              id="modal-template-title"
              className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-snug"
            >
              {template.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="shrink-0 inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-900 font-bold cursor-pointer transition-colors whitespace-nowrap"
            aria-label="Терезені жабу"
          >
            <X className="w-6 h-6" />
            <span className="hidden sm:inline">Жабу</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="overflow-y-auto p-5 sm:p-6 space-y-7">
          {/* Preview Image */}
          <div className="bg-white rounded-xl border border-slate-200 p-3 flex justify-center">
            {imgError ? (
              <div className="h-52 w-full flex flex-col items-center justify-center gap-2 text-slate-600">
                <Printer className="w-10 h-10 text-slate-400" />
                <span className="font-bold text-slate-800">{template.title}</span>
              </div>
            ) : (
              <img
                src={template.imageUrl}
                alt={template.title}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="max-h-60 w-auto object-contain rounded-lg"
              />
            )}
          </div>

          {/* Step 1: Material */}
          <section>
            <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 mb-3">
              1. Материалды таңдаңыз:
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {materials.map((mat) => {
                const isSelected = mat.id === selectedMaterial?.id;
                const matType = getPricingType(mat);
                return (
                  <button
                    key={mat.id}
                    type="button"
                    onClick={() => setSelectedMaterialId(mat.id)}
                    className={`text-left p-4 rounded-xl border-2 transition-colors cursor-pointer flex flex-col justify-between gap-2 min-h-[116px] ${
                      isSelected
                        ? 'border-blue-700 bg-blue-50/80'
                        : 'border-slate-300 bg-white hover:border-slate-400 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-extrabold text-slate-900 text-lg leading-tight">
                        {mat.name}
                      </span>
                      {isSelected && (
                        <span className="shrink-0 w-7 h-7 rounded-full bg-blue-700 text-white flex items-center justify-center">
                          <Check className="w-5 h-5" />
                        </span>
                      )}
                    </div>
                    {mat.description && (
                      <p className="text-sm text-slate-700 leading-snug">
                        {mat.description}
                      </p>
                    )}
                    <div className="pt-1 text-lg font-extrabold text-blue-800 tabular-nums">
                      {mat.pricePerSqm.toLocaleString('ru-RU')}{' '}
                      {getPricingUnitSuffix(matType)}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Quantity selector (shown when pricingType is 'piece') */}
          {pricingType === 'piece' && (
            <section className="space-y-3">
              <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 flex items-center gap-2">
                <Package className="w-6 h-6 text-blue-700 shrink-0" />
                <span>Санын таңдаңыз (дана):</span>
              </h3>

              <div className="flex flex-wrap gap-2">
                {PRESET_QUANTITIES.map((qty) => (
                  <button
                    key={qty}
                    type="button"
                    onClick={() => setQuantity(qty)}
                    className={`min-h-[44px] px-4 py-2 rounded-xl font-bold border-2 transition-colors cursor-pointer tabular-nums ${
                      safeQuantity === qty
                        ? 'bg-blue-700 text-white border-blue-700'
                        : 'bg-slate-50 text-slate-900 border-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    {qty} дана
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 max-w-xs bg-[#f4f5f7] p-3 rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => adjustQuantity(-1)}
                  className="inline-flex items-center justify-center min-h-[48px] px-4 rounded-xl bg-white border-2 border-slate-300 hover:bg-slate-200 font-bold text-slate-900 cursor-pointer"
                  title="Санын азайту"
                >
                  <Minus className="w-5 h-5" />
                </button>
                <input
                  id="input-quantity"
                  type="number"
                  min={1}
                  max={10000}
                  value={quantity === 0 ? '' : quantity}
                  onChange={(e) => handleQuantityInput(e.target.value)}
                  className="w-full min-h-[48px] text-center font-extrabold text-xl py-2 px-3 rounded-xl border-2 border-slate-400 bg-white text-slate-900 tabular-nums focus:outline-none focus:border-blue-700"
                />
                <button
                  type="button"
                  onClick={() => adjustQuantity(1)}
                  className="inline-flex items-center justify-center min-h-[48px] px-4 rounded-xl bg-white border-2 border-slate-300 hover:bg-slate-200 font-bold text-slate-900 cursor-pointer"
                  title="Санын көбейту"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>
            </section>
          )}

          {/* Step 2: Dimensions */}
          <section>
            <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 mb-3 flex items-center gap-2">
              <Ruler className="w-6 h-6 text-blue-700 shrink-0" />
              <span>2. Өлшемді таңдаңыз (см):</span>
            </h3>

            {/* Preset Sizes */}
            <div className="mb-4">
              <p className="text-base font-semibold text-slate-700 mb-2">
                Дайын өлшемдер:
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {PRESET_SIZES.map((preset) => {
                  const isActive =
                    safeWidth === preset.width && safeHeight === preset.height;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setWidthCm(preset.width);
                        setHeightCm(preset.height);
                      }}
                      className={`min-h-[48px] py-2.5 px-3 rounded-xl font-bold border-2 transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                        isActive
                          ? 'bg-blue-700 text-white border-blue-700'
                          : 'bg-slate-50 text-slate-900 border-slate-300 hover:bg-slate-200'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Manual Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#f4f5f7] p-4 rounded-xl border border-slate-200">
              <div>
                <label
                  htmlFor="input-width-cm"
                  className="block font-bold text-slate-900 mb-2"
                >
                  Ені (см):
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => adjustSize(setWidthCm, -10)}
                    className="inline-flex items-center justify-center gap-1 min-h-[48px] px-3.5 py-2.5 rounded-xl bg-white border-2 border-slate-300 hover:bg-slate-200 font-bold text-slate-900 cursor-pointer shrink-0 whitespace-nowrap"
                    title="Енін 10 см-ге азайту"
                  >
                    <Minus className="w-5 h-5" />
                    <span>10</span>
                  </button>
                  <input
                    id="input-width-cm"
                    type="number"
                    min={10}
                    max={2000}
                    value={widthCm === 0 ? '' : widthCm}
                    onChange={(e) => handleNumberInput(e.target.value, setWidthCm)}
                    className="w-full min-h-[48px] text-center font-extrabold text-xl py-2 px-3 rounded-xl border-2 border-slate-400 bg-white text-slate-900 tabular-nums focus:outline-none focus:border-blue-700"
                  />
                  <button
                    type="button"
                    onClick={() => adjustSize(setWidthCm, 10)}
                    className="inline-flex items-center justify-center gap-1 min-h-[48px] px-3.5 py-2.5 rounded-xl bg-white border-2 border-slate-300 hover:bg-slate-200 font-bold text-slate-900 cursor-pointer shrink-0 whitespace-nowrap"
                    title="Енін 10 см-ге үлкейту"
                  >
                    <Plus className="w-5 h-5" />
                    <span>10</span>
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="input-height-cm"
                  className="block font-bold text-slate-900 mb-2"
                >
                  Биіктігі (см):
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => adjustSize(setHeightCm, -10)}
                    className="inline-flex items-center justify-center gap-1 min-h-[48px] px-3.5 py-2.5 rounded-xl bg-white border-2 border-slate-300 hover:bg-slate-200 font-bold text-slate-900 cursor-pointer shrink-0 whitespace-nowrap"
                    title="Биіктігін 10 см-ге азайту"
                  >
                    <Minus className="w-5 h-5" />
                    <span>10</span>
                  </button>
                  <input
                    id="input-height-cm"
                    type="number"
                    min={10}
                    max={2000}
                    value={heightCm === 0 ? '' : heightCm}
                    onChange={(e) => handleNumberInput(e.target.value, setHeightCm)}
                    className="w-full min-h-[48px] text-center font-extrabold text-xl py-2 px-3 rounded-xl border-2 border-slate-400 bg-white text-slate-900 tabular-nums focus:outline-none focus:border-blue-700"
                  />
                  <button
                    type="button"
                    onClick={() => adjustSize(setHeightCm, 10)}
                    className="inline-flex items-center justify-center gap-1 min-h-[48px] px-3.5 py-2.5 rounded-xl bg-white border-2 border-slate-300 hover:bg-slate-200 font-bold text-slate-900 cursor-pointer shrink-0 whitespace-nowrap"
                    title="Биіктігін 10 см-ге үлкейту"
                  >
                    <Plus className="w-5 h-5" />
                    <span>10</span>
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Promo Code */}
          <PromoCodeField
            idPrefix="tpl"
            promoCode={promoCode}
            onPromoCodeChange={setPromoCode}
            customerContact={customerContact}
            onCustomerContactChange={setCustomerContact}
            checkState={promoCheckState}
            onCheckStateChange={setPromoCheckState}
          />

          {/* Step 3: Total Price & WhatsApp CTA */}
          <section className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-5 flex flex-col gap-4">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
              <div className="space-y-1.5">
                {pricingType === 'sqm' && (
                  <div className="text-slate-800 font-semibold tabular-nums">
                    Ауданы:{' '}
                    <span className="font-extrabold text-slate-900">
                      {areaSqm.toFixed(2)} м²
                    </span>{' '}
                    <span className="text-slate-600 text-base">
                      ({safeWidth} × {safeHeight} см)
                    </span>
                  </div>
                )}
                {pricingType === 'piece' && (
                  <div className="text-slate-800 font-semibold tabular-nums">
                    Саны:{' '}
                    <span className="font-extrabold text-slate-900">
                      {safeQuantity} дана
                    </span>{' '}
                    <span className="text-slate-600 text-base">
                      ({safeWidth} × {safeHeight} см)
                    </span>
                  </div>
                )}
                {pricingType === 'fixed' && (
                  <div className="text-slate-800 font-semibold tabular-nums">
                    Өлшемі:{' '}
                    <span className="font-extrabold text-slate-900">
                      {safeWidth} × {safeHeight} см
                    </span>{' '}
                    <span className="text-slate-600 text-base">
                      (тұрақты баға)
                    </span>
                  </div>
                )}

                <div className="text-slate-800 font-semibold">
                  Материал:{' '}
                  <span className="font-bold text-slate-900">
                    {selectedMaterial?.name}
                  </span>
                </div>
                {hasPromoEntered && promoCheckState === 'valid' && (
                  <div className="text-emerald-900 font-bold text-base">
                    Промокод: <span className="font-mono">{promoCode}</span>
                  </div>
                )}
                <div className="text-2xl sm:text-3xl font-extrabold text-emerald-950 pt-1 tabular-nums">
                  Бағасы: {formatMoney(totalPrice)}
                </div>
                {!hasValidDimensions && (
                  <p className="text-red-700 font-bold text-base">
                    Ең аз өлшем: 10 см
                  </p>
                )}
                {!hasValidQuantity && (
                  <p className="text-red-700 font-bold text-base">
                    Ең аз саны: 1 дана
                  </p>
                )}
                {promoBlocksOrder && (
                  <p className="text-amber-900 font-bold text-base">
                    Промокодты тексеріңіз немесе өрісті тазалаңыз
                  </p>
                )}
                {promoSaveError && (
                  <p className="text-red-700 font-bold text-base">
                    {promoSaveError}
                  </p>
                )}
              </div>

              {!canOrder ? (
                <button
                  type="button"
                  disabled
                  className="inline-flex items-center justify-center gap-3 min-h-[56px] px-7 py-4 rounded-xl bg-slate-400 text-white font-extrabold text-xl cursor-not-allowed shrink-0 whitespace-nowrap"
                >
                  <MessageCircle className="w-7 h-7 shrink-0" />
                  <span>WhatsApp арқылы тапсырыс беру</span>
                </button>
              ) : hasPromoEntered && !savedPromoOrderId ? (
                <button
                  type="button"
                  disabled={isSavingPromoOrder}
                  onClick={() => void handleRegisterPromoOrder()}
                  className="inline-flex items-center justify-center gap-3 min-h-[56px] px-7 py-4 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 text-white font-extrabold text-lg sm:text-xl shadow-md transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {isSavingPromoOrder ? (
                    <>
                      <Loader2 className="w-6 h-6 animate-spin shrink-0" />
                      <span>Тіркелуде...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-6 h-6 shrink-0" />
                      <span>Промокодпен тіркеу</span>
                    </>
                  )}
                </button>
              ) : (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-3 min-h-[56px] px-7 py-4 rounded-xl bg-green-700 hover:bg-green-800 text-white font-extrabold text-xl shadow-md transition-colors shrink-0 whitespace-nowrap"
                >
                  <MessageCircle className="w-7 h-7 shrink-0" />
                  <span>
                    {savedPromoOrderId
                      ? 'WhatsApp арқылы жіберу'
                      : 'WhatsApp арқылы тапсырыс беру'}
                  </span>
                </a>
              )}
            </div>

            {savedPromoOrderId && (
              <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-white border border-emerald-400 text-emerald-950 font-bold text-sm sm:text-base">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <span>
                  Тапсырыс <span className="font-mono">{promoCode}</span>{' '}
                  промокодымен тіркелді! Енді жасыл батырманы басып, WhatsApp
                  арқылы жіберіңіз. Кэшбэк тапсырыс орындалған соң әкімші
                  растаған кезде есептеледі.
                </span>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
