import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ImagePlus,
  Link2,
  Loader2,
  MessageCircle,
  Minus,
  Package,
  Plus,
  Ruler,
  Trash2,
  X,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { AppSettings, MaterialId, MaterialPrice } from '../types';
import { db } from '../firebase';
import { readAndOptimizeImage } from '../utils/imageOptimize';
import {
  calculateMaterialTotal,
  getPricingType,
  getPricingUnitSuffix,
} from '../utils/pricing';
import { submitPromoOrder } from '../utils/promo';
import { PromoCheckState, PromoCodeField } from './PromoCodeField';

interface CustomTemplateModalProps {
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

function generateUploadId(): string {
  const alphabet =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = new Uint8Array(24);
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
  return `upl-${suffix}`;
}

export const CustomTemplateModal: React.FC<CustomTemplateModalProps> = ({
  materials,
  settings,
  onClose,
}) => {
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [uploadId, setUploadId] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadCloudWarning, setUploadCloudWarning] = useState('');
  const [fileLink, setFileLink] = useState('');

  const [selectedMaterialId, setSelectedMaterialId] = useState<MaterialId>(
    materials[0]?.id ?? 'banner'
  );
  const [widthCm, setWidthCm] = useState<number>(200);
  const [heightCm, setHeightCm] = useState<number>(100);
  const [quantity, setQuantity] = useState<number>(1);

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
  }, [
    selectedMaterialId,
    widthCm,
    heightCm,
    quantity,
    promoCode,
    customerContact,
    fileLink,
    uploadId,
  ]);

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

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError('');
    setUploadCloudWarning('');
    setUploadId(null);
    setIsUploadingImage(true);

    try {
      const compressed = await readAndOptimizeImage(file);
      setPreviewUrl(compressed);

      const newId = generateUploadId();
      try {
        await setDoc(doc(db, 'customUploads', newId), {
          id: newId,
          imageUrl: compressed,
          createdAt: serverTimestamp(),
        });
        setUploadId(newId);
      } catch {
        setUploadId(null);
        setUploadCloudWarning(
          'Сурет сілтемесін жасау мүмкін болмады. Тапсырысты WhatsApp-қа жіберіп, суретті чатқа тікелей жолдай аласыз.'
        );
      }
    } catch (err) {
      setPreviewUrl('');
      setUploadError(
        err instanceof Error ? err.message : 'Суретті жүктеу мүмкін болмады'
      );
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleClearImage = () => {
    setPreviewUrl('');
    setUploadId(null);
    setUploadError('');
    setUploadCloudWarning('');
  };

  const cleanFileLink = fileLink.trim();
  const hasValidDimensions = safeWidth >= 10 && safeHeight >= 10;
  const hasValidQuantity = pricingType !== 'piece' || safeQuantity >= 1;
  const hasPromoEntered = promoCode.trim().length > 0;
  const promoBlocksOrder = hasPromoEntered && promoCheckState !== 'valid';
  const canOrder =
    hasValidDimensions &&
    hasValidQuantity &&
    Boolean(selectedMaterial) &&
    !isUploadingImage &&
    !promoBlocksOrder;

  const orderPreviewUrl = useMemo(() => {
    if (!uploadId || typeof window === 'undefined') return '';
    const params = new URLSearchParams();
    params.set('design', uploadId);
    if (selectedMaterial) {
      params.set('mat', selectedMaterial.name);
    }
    params.set('w', String(safeWidth));
    params.set('h', String(safeHeight));
    params.set('price', String(totalPrice));
    if (cleanFileLink) {
      params.set('link', cleanFileLink);
    }
    return `${window.location.origin}${window.location.pathname}?${params.toString()}`;
  }, [
    cleanFileLink,
    safeHeight,
    safeWidth,
    selectedMaterial,
    totalPrice,
    uploadId,
  ]);

  const whatsappUrl = useMemo(() => {
    if (!selectedMaterial || !canOrder) return '#';
    const phone = cleanWhatsappPhone(settings.whatsappNumber);
    const unitSuffix = getPricingUnitSuffix(pricingType);
    const lines = [
      'Сәлеметсіз бе! Өз үлгім бойынша тапсырыс бергім келеді:',
      '',
      '• Тапсырыс түрі: Өз үлгісі (жеке дизайн)',
      `• Материал: ${selectedMaterial.name} (${selectedMaterial.pricePerSqm.toLocaleString('ru-RU')} ${unitSuffix})`,
      `• Өлшемі: ${safeWidth} × ${safeHeight} см`,
    ];

    if (pricingType === 'piece') {
      lines.push(`• Саны: ${safeQuantity} дана`);
    } else if (pricingType === 'sqm') {
      lines.push(`• Ауданы: ${areaSqm.toFixed(2)} м²`);
    }

    lines.push(`• Жалпы бағасы: ${formatMoney(totalPrice)}`);

    if (orderPreviewUrl) {
      lines.push(`• Жүктелген макет (қарау және жүктеу): ${orderPreviewUrl}`);
    }
    if (cleanFileLink) {
      lines.push(`• Файл сілтемесі: ${cleanFileLink}`);
    }
    if (!orderPreviewUrl && !cleanFileLink) {
      lines.push('• Макет: WhatsApp чатқа бөлек жіберіледі');
    }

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
    cleanFileLink,
    customerContact,
    hasPromoEntered,
    orderPreviewUrl,
    pricingType,
    promoCheckState,
    promoCode,
    safeHeight,
    safeQuantity,
    safeWidth,
    savedPromoOrderId,
    selectedMaterial,
    settings.whatsappNumber,
    totalPrice,
  ]);

  const handleRegisterPromoOrder = async () => {
    if (!selectedMaterial || !canOrder || !hasPromoEntered) return;
    setPromoSaveError('');
    setIsSavingPromoOrder(true);
    try {
      const orderId = await submitPromoOrder({
        promoCode,
        orderType: 'custom',
        itemCode: 'CUSTOM',
        itemTitle: 'Өз үлгісі (жеке дизайн)',
        materialName: selectedMaterial.name,
        pricingType,
        widthCm: safeWidth,
        heightCm: safeHeight,
        quantity: pricingType === 'piece' ? Math.max(1, safeQuantity) : 1,
        totalPrice,
        customerContact,
        fileLink: cleanFileLink,
        designUploadId: uploadId ?? '',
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
      aria-labelledby="custom-modal-title"
    >
      <div
        className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-300 overflow-hidden my-auto max-h-[95vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 px-5 py-4 bg-slate-50 border-b border-slate-200">
          <div className="min-w-0">
            <h2
              id="custom-modal-title"
              className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-snug"
            >
              Өз үлгіңіз бойынша тапсырыс беру
            </h2>
            <p className="text-base text-slate-600 mt-0.5">
              Фото немесе файл сілтемесін жүктеп, материалы мен өлшемін таңдаңыз
            </p>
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
          {/* Step 1: Upload photo or file link (optional) */}
          <section className="space-y-4">
            <h3 className="text-lg sm:text-xl font-extrabold text-slate-900">
              1. Өз үлгіңізді жүктеңіз (қалауыңыз бойынша):
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Photo Upload */}
              <div className="space-y-3">
                <label className="flex flex-col items-center justify-center w-full p-5 rounded-xl border-2 border-dashed border-blue-600 bg-blue-50 hover:bg-blue-100 cursor-pointer transition-colors text-center min-h-[140px]">
                  {isUploadingImage ? (
                    <>
                      <Loader2 className="w-8 h-8 text-blue-700 animate-spin mb-1.5" />
                      <span className="font-bold text-blue-950">
                        Сурет дайындалуда...
                      </span>
                    </>
                  ) : (
                    <>
                      <ImagePlus className="w-8 h-8 text-blue-700 mb-1.5" />
                      <span className="font-bold text-blue-950">
                        Фото немесе макет таңдау
                      </span>
                      <span className="text-sm text-slate-700 mt-0.5">
                        JPG, PNG, WEBP, SVG
                      </span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>

                {uploadError && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-300 text-red-900 font-semibold text-sm">
                    {uploadError}
                  </div>
                )}

                {uploadCloudWarning && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 font-semibold text-sm">
                    {uploadCloudWarning}
                  </div>
                )}
              </div>

              {/* Preview or Link Input */}
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="custom-file-link"
                    className="block font-bold text-slate-900 mb-1.5"
                  >
                    Немесе файл сілтемесін қойыңыз:
                  </label>
                  <div className="relative">
                    <Link2 className="w-5 h-5 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="custom-file-link"
                      type="url"
                      value={fileLink}
                      onChange={(e) => setFileLink(e.target.value)}
                      placeholder="https://drive.google.com/..."
                      className="w-full min-h-[48px] pl-11 pr-10 py-2.5 rounded-xl border-2 border-slate-400 bg-white text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-blue-700"
                    />
                    {fileLink && (
                      <button
                        type="button"
                        onClick={() => setFileLink('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 cursor-pointer"
                        aria-label="Сілтемені өшіру"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {previewUrl && (
                  <div className="bg-[#f4f5f7] rounded-xl border border-slate-300 p-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={previewUrl}
                        alt="Жүктелген үлгі"
                        className="h-20 w-24 object-contain rounded-lg bg-white border border-slate-200 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 text-sm">
                          Сурет жүктелді
                        </div>
                        <div className="text-xs font-semibold text-emerald-800">
                          {uploadId
                            ? 'Қарау сілтемесі WhatsApp-қа қосылады'
                            : isUploadingImage
                              ? 'Сілтеме жасалуда...'
                              : 'Алдын ала қарау дайын'}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleClearImage}
                      className="inline-flex items-center gap-1 min-h-[40px] px-3 py-1.5 rounded-xl bg-red-100 hover:bg-red-200 text-red-900 font-bold text-sm cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Өшіру</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Step 2: Material */}
          <section>
            <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 mb-3">
              2. Материалды таңдаңыз:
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
                  id="custom-quantity"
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

          {/* Step 3: Dimensions */}
          <section>
            <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 mb-3 flex items-center gap-2">
              <Ruler className="w-6 h-6 text-blue-700 shrink-0" />
              <span>3. Өлшемді таңдаңыз (см):</span>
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
                  htmlFor="custom-width-cm"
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
                    id="custom-width-cm"
                    type="number"
                    min={10}
                    max={2000}
                    value={widthCm === 0 ? '' : widthCm}
                    onChange={(e) =>
                      handleNumberInput(e.target.value, setWidthCm)
                    }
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
                  htmlFor="custom-height-cm"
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
                    id="custom-height-cm"
                    type="number"
                    min={10}
                    max={2000}
                    value={heightCm === 0 ? '' : heightCm}
                    onChange={(e) =>
                      handleNumberInput(e.target.value, setHeightCm)
                    }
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
            idPrefix="custom"
            promoCode={promoCode}
            onPromoCodeChange={setPromoCode}
            customerContact={customerContact}
            onCustomerContactChange={setCustomerContact}
            checkState={promoCheckState}
            onCheckStateChange={setPromoCheckState}
          />

          {/* Step 4: Total Price & WhatsApp CTA */}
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
                  Жалпы бағасы: {formatMoney(totalPrice)}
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
                {isUploadingImage && (
                  <p className="text-blue-800 font-bold text-base">
                    Сурет жүктелуде, сәл күтіңіз...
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
