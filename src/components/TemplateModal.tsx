import React, { useEffect, useMemo, useState } from 'react';
import { Check, MessageCircle, Minus, Plus, Printer, Ruler, X } from 'lucide-react';
import { AppSettings, MaterialId, MaterialPrice, TemplateItem } from '../types';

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
  const [imgError, setImgError] = useState(false);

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

  const safeWidth = Number.isFinite(widthCm) && widthCm > 0 ? widthCm : 0;
  const safeHeight = Number.isFinite(heightCm) && heightCm > 0 ? heightCm : 0;
  const areaSqm = (safeWidth / 100) * (safeHeight / 100);
  const totalPrice = Math.round(areaSqm * (selectedMaterial?.pricePerSqm ?? 0));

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

  const canOrder = safeWidth >= 10 && safeHeight >= 10 && Boolean(selectedMaterial);

  const whatsappUrl = useMemo(() => {
    if (!selectedMaterial || !canOrder) return '#';
    const phone = cleanWhatsappPhone(settings.whatsappNumber);
    const message = [
      'Сәлеметсіз бе! / Здравствуйте! Тапсырыс бергім келеді / Хочу оформить заказ:',
      '',
      `• Үлгі коды / Код шаблона: #${template.code}`,
      `• Атауы / Название: ${template.title}`,
      `• Тақырыбы / Тематика: ${categoryName}`,
      `• Материал: ${selectedMaterial.name} (${formatMoney(selectedMaterial.pricePerSqm)} / м²)`,
      `• Өлшемі / Размер: ${safeWidth} × ${safeHeight} см`,
      `• Ауданы / Площадь: ${areaSqm.toFixed(2)} м²`,
      `• Жалпы бағасы / Итоговая цена: ${formatMoney(totalPrice)}`,
    ].join('\n');

    return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  }, [
    areaSqm,
    canOrder,
    categoryName,
    safeHeight,
    safeWidth,
    selectedMaterial,
    settings.whatsappNumber,
    template.code,
    template.title,
    totalPrice,
  ]);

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
            aria-label="Закрыть окно"
          >
            <X className="w-6 h-6" />
            <span className="hidden sm:inline">Жабу / Закрыть</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="overflow-y-auto p-5 sm:p-6 space-y-7">
          {/* Preview Image */}
          <div className="bg-[#f4f5f7] rounded-xl border border-slate-200 p-3 flex justify-center">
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
              1. Материалды таңдаңыз / Выберите материал:
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {materials.map((mat) => {
                const isSelected = mat.id === selectedMaterial?.id;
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
                    <p className="text-sm text-slate-700 leading-snug">
                      {mat.description}
                    </p>
                    <div className="pt-1 text-lg font-extrabold text-blue-800 tabular-nums">
                      {formatMoney(mat.pricePerSqm)} / м²
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Step 2: Dimensions */}
          <section>
            <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 mb-3 flex items-center gap-2">
              <Ruler className="w-6 h-6 text-blue-700 shrink-0" />
              <span>2. Өлшемді таңдаңыз / Выберите размер (см):</span>
            </h3>

            {/* Preset Sizes */}
            <div className="mb-4">
              <p className="text-base font-semibold text-slate-700 mb-2">
                Дайын өлшемдер / Готовые размеры:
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
                  Ені / Ширина (см):
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => adjustSize(setWidthCm, -10)}
                    className="inline-flex items-center justify-center gap-1 min-h-[48px] px-3.5 py-2.5 rounded-xl bg-white border-2 border-slate-300 hover:bg-slate-200 font-bold text-slate-900 cursor-pointer shrink-0 whitespace-nowrap"
                    title="Уменьшить ширину на 10 см"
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
                    title="Увеличить ширину на 10 см"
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
                  Биіктігі / Высота (см):
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => adjustSize(setHeightCm, -10)}
                    className="inline-flex items-center justify-center gap-1 min-h-[48px] px-3.5 py-2.5 rounded-xl bg-white border-2 border-slate-300 hover:bg-slate-200 font-bold text-slate-900 cursor-pointer shrink-0 whitespace-nowrap"
                    title="Уменьшить высоту на 10 см"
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
                    title="Увеличить высоту на 10 см"
                  >
                    <Plus className="w-5 h-5" />
                    <span>10</span>
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Step 3: Total Price & WhatsApp CTA */}
          <section className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
            <div className="space-y-1.5">
              <div className="text-slate-800 font-semibold tabular-nums">
                Ауданы / Площадь:{' '}
                <span className="font-extrabold text-slate-900">
                  {areaSqm.toFixed(2)} м²
                </span>{' '}
                <span className="text-slate-600 text-base">
                  ({safeWidth} × {safeHeight} см)
                </span>
              </div>
              <div className="text-slate-800 font-semibold">
                Материал:{' '}
                <span className="font-bold text-slate-900">
                  {selectedMaterial?.name}
                </span>
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold text-emerald-950 pt-1 tabular-nums">
                Бағасы / Итого: {formatMoney(totalPrice)}
              </div>
              {!canOrder && (
                <p className="text-red-700 font-bold text-base">
                  Ең аз өлшем: 10 см / Минимальный размер: 10 см
                </p>
              )}
            </div>

            {canOrder ? (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-3 min-h-[56px] px-7 py-4 rounded-xl bg-green-700 hover:bg-green-800 text-white font-extrabold text-xl shadow-md transition-colors shrink-0 whitespace-nowrap"
              >
                <MessageCircle className="w-7 h-7 shrink-0" />
                <span>Заказать в WhatsApp</span>
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="inline-flex items-center justify-center gap-3 min-h-[56px] px-7 py-4 rounded-xl bg-slate-400 text-white font-extrabold text-xl cursor-not-allowed shrink-0 whitespace-nowrap"
              >
                <MessageCircle className="w-7 h-7 shrink-0" />
                <span>Заказать в WhatsApp</span>
              </button>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
