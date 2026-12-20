import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Tag, X } from 'lucide-react';
import {
  checkPromoCodeActive,
  DEFAULT_PROMO_CODE,
  isValidPromoCodeFormat,
  MAX_CUSTOMER_CONTACT_LEN,
  MAX_PROMO_CODE_LEN,
  normalizePromoCodeInput,
} from '../utils/promo';

export type PromoCheckState = 'idle' | 'checking' | 'valid' | 'invalid' | 'error';

interface PromoCodeFieldProps {
  idPrefix: string;
  promoCode: string;
  onPromoCodeChange: (code: string) => void;
  customerContact: string;
  onCustomerContactChange: (contact: string) => void;
  checkState: PromoCheckState;
  onCheckStateChange: (state: PromoCheckState) => void;
}

export const PromoCodeField: React.FC<PromoCodeFieldProps> = ({
  idPrefix,
  promoCode,
  onPromoCodeChange,
  customerContact,
  onCustomerContactChange,
  checkState,
  onCheckStateChange,
}) => {
  const [checkedCode, setCheckedCode] = useState<string>('');

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const normalized = normalizePromoCodeInput(e.target.value);
    onPromoCodeChange(normalized);
    if (!normalized) {
      setCheckedCode('');
      onCheckStateChange('idle');
    } else if (normalized !== checkedCode) {
      onCheckStateChange('idle');
    }
  };

  const runCheck = async (raw: string) => {
    const code = normalizePromoCodeInput(raw);
    if (!code) {
      setCheckedCode('');
      onCheckStateChange('idle');
      return;
    }
    if (!isValidPromoCodeFormat(code)) {
      setCheckedCode(code);
      onCheckStateChange('invalid');
      return;
    }
    onCheckStateChange('checking');
    const result = await checkPromoCodeActive(code);
    setCheckedCode(code);
    onCheckStateChange(result);
  };

  useEffect(() => {
    const trimmed = normalizePromoCodeInput(promoCode);
    if (!trimmed || trimmed === checkedCode) return;
    if (trimmed.length < 2) {
      onCheckStateChange('idle');
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      if (cancelled) return;
      onCheckStateChange('checking');
      const result = await checkPromoCodeActive(trimmed);
      if (cancelled) return;
      setCheckedCode(trimmed);
      onCheckStateChange(result);
    }, 550);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [promoCode, checkedCode, onCheckStateChange]);

  const handleClear = () => {
    onPromoCodeChange('');
    onCustomerContactChange('');
    setCheckedCode('');
    onCheckStateChange('idle');
  };

  return (
    <section className="bg-slate-50 border border-slate-300 rounded-2xl p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor={`${idPrefix}-promo-code`}
          className="inline-flex items-center gap-2 text-base sm:text-lg font-extrabold text-slate-900"
        >
          <Tag className="w-5 h-5 text-blue-700 shrink-0" />
          <span>Промокод (қалауыңыз бойынша):</span>
        </label>
        <span className="text-xs sm:text-sm font-semibold text-slate-600">
          Тек үлкен латын әріптері (мысалы: {DEFAULT_PROMO_CODE})
        </span>
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <input
            id={`${idPrefix}-promo-code`}
            type="text"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            maxLength={MAX_PROMO_CODE_LEN}
            value={promoCode}
            onChange={handleInputChange}
            onBlur={() => {
              if (promoCode && promoCode !== checkedCode) {
                void runCheck(promoCode);
              }
            }}
            placeholder={DEFAULT_PROMO_CODE}
            className="w-full min-h-[48px] pl-4 pr-10 py-2.5 rounded-xl border-2 border-slate-400 bg-white text-slate-900 font-mono font-extrabold uppercase tracking-wider text-lg placeholder:text-slate-400 focus:outline-none focus:border-blue-700"
          />
          {promoCode && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Промокодты тазалау"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <button
          type="button"
          disabled={!promoCode || checkState === 'checking'}
          onClick={() => void runCheck(promoCode)}
          className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 disabled:text-slate-600 text-white font-bold cursor-pointer disabled:cursor-not-allowed transition-colors shrink-0 whitespace-nowrap"
        >
          {checkState === 'checking' ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Тексерілуде...</span>
            </>
          ) : (
            <span>Тексеру</span>
          )}
        </button>
      </div>

      {promoCode && checkState === 'valid' && (
        <div className="space-y-3 pt-1">
          <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 font-bold text-sm sm:text-base">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <span>
              <span className="font-mono">{promoCode}</span> промокоды расталды!
              Тапсырыс орындалғаннан кейін кэшбэк есептеледі.
            </span>
          </div>

          <div>
            <label
              htmlFor={`${idPrefix}-promo-contact`}
              className="block text-sm font-bold text-slate-800 mb-1"
            >
              Атыңыз немесе телефоныңыз (қалауыңыз бойынша):
            </label>
            <input
              id={`${idPrefix}-promo-contact`}
              type="text"
              maxLength={MAX_CUSTOMER_CONTACT_LEN}
              value={customerContact}
              onChange={(e) => onCustomerContactChange(e.target.value)}
              placeholder="Мысалы: Асқар, +7 705..."
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-400 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-700"
            />
          </div>
        </div>
      )}

      {promoCode && checkState === 'invalid' && (
        <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-300 text-red-900 font-bold text-sm sm:text-base">
          <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
          <span>
            Мұндай промокод табылмады немесе белсенді емес. Промокодсыз тапсырыс
            беру үшін өрісті тазалаңыз.
          </span>
        </div>
      )}

      {promoCode && checkState === 'error' && (
        <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 font-bold text-sm sm:text-base">
          <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <span>Промокодты тексеру мүмкін болмады. Қайталап көріңіз.</span>
        </div>
      )}
    </section>
  );
};
