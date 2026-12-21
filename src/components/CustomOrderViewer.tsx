import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Download,
  ExternalLink,
  ImageOff,
  Loader2,
} from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

interface CustomOrderViewerProps {
  uploadId: string;
  materialName: string | null;
  widthCm: string | null;
  heightCm: string | null;
  totalPrice: string | null;
  externalLink: string | null;
  companyName: string;
  onBackToCatalog: () => void;
}

export const CustomOrderViewer: React.FC<CustomOrderViewerProps> = ({
  uploadId,
  materialName,
  widthCm,
  heightCm,
  totalPrice,
  externalLink,
  companyName,
  onBackToCatalog,
}) => {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;
    const loadUpload = async () => {
      setLoading(true);
      setNotFound(false);
      try {
        const snap = await getDoc(doc(db, 'customUploads', uploadId));
        if (!active) return;
        if (snap.exists()) {
          const data = snap.data();
          setImageUrl(String(data.imageUrl ?? ''));
        } else {
          setNotFound(true);
        }
      } catch (err) {
        if (!active) return;
        handleFirestoreError(
          err,
          OperationType.GET,
          `customUploads/${uploadId}`
        );
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadUpload();
    return () => {
      active = false;
    };
  }, [uploadId]);

  const numericPrice = totalPrice ? parseInt(totalPrice, 10) : NaN;
  const formattedPrice = !Number.isNaN(numericPrice)
    ? numericPrice.toLocaleString('ru-RU') + ' ₸'
    : null;

  return (
    <div className="min-h-screen bg-[#f4f5f7] text-slate-900 flex flex-col">
      <header className="bg-white border-b border-slate-300 shadow-sm">
        <div className="max-w-5xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0">
              <img
                src="/assets/aistudio/Gemini_Generated_Image_f06a4ebe9b36094b_d282b4d5.png"
                alt={companyName}
                className="w-full h-full object-cover scale-[1.28]"
              />
            </div>
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900">
              {companyName} — Тапсырыс макеті
            </h1>
          </div>

          <button
            type="button"
            onClick={onBackToCatalog}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-900 font-bold cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>Каталогқа өту</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6 sm:py-8 space-y-6">
        {(materialName || (widthCm && heightCm) || formattedPrice || externalLink) && (
          <section className="bg-white rounded-2xl border border-slate-300 p-5 sm:p-6 shadow-sm space-y-3">
            <h2 className="text-xl font-extrabold text-slate-900">
              Тапсырыс мәліметтері
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {materialName && (
                <div className="p-3.5 rounded-xl bg-[#f4f5f7] border border-slate-200">
                  <div className="text-sm text-slate-600 font-semibold">
                    Материал
                  </div>
                  <div className="font-extrabold text-slate-900">
                    {materialName}
                  </div>
                </div>
              )}
              {widthCm && heightCm && (
                <div className="p-3.5 rounded-xl bg-[#f4f5f7] border border-slate-200">
                  <div className="text-sm text-slate-600 font-semibold">
                    Өлшемі
                  </div>
                  <div className="font-extrabold text-slate-900 tabular-nums">
                    {widthCm} × {heightCm} см
                  </div>
                </div>
              )}
              {formattedPrice && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div className="text-sm text-emerald-800 font-semibold">
                    Жалпы бағасы
                  </div>
                  <div className="font-extrabold text-emerald-950 tabular-nums">
                    {formattedPrice}
                  </div>
                </div>
              )}
            </div>

            {externalLink && (
              <div className="pt-2">
                <a
                  href={externalLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-blue-100 hover:bg-blue-200 text-blue-950 font-bold transition-colors"
                >
                  <ExternalLink className="w-5 h-5" />
                  <span>Тіркелген файл сілтемесін ашу</span>
                </a>
              </div>
            )}
          </section>
        )}

        <section className="bg-white rounded-2xl border border-slate-300 p-5 sm:p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-extrabold text-slate-900">
              Жүктелген үлгі суреті
            </h2>
            {imageUrl && (
              <a
                href={imageUrl}
                download={`maket-${uploadId.slice(0, 10)}.jpg`}
                className="inline-flex items-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold transition-colors"
              >
                <Download className="w-5 h-5" />
                <span>Суретті жүктеп алу</span>
              </a>
            )}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 min-h-[320px] flex items-center justify-center">
            {loading ? (
              <div className="flex flex-col items-center gap-2 text-slate-700 font-bold">
                <Loader2 className="w-9 h-9 text-blue-700 animate-spin" />
                <span>Макет жүктелуде...</span>
              </div>
            ) : notFound || !imageUrl ? (
              <div className="flex flex-col items-center gap-2 text-slate-600 font-bold text-center">
                <ImageOff className="w-10 h-10 text-slate-400" />
                <span>Макет табылмады немесе өшірілген</span>
              </div>
            ) : (
              <img
                src={imageUrl}
                alt="Тапсырыс макеті"
                className="max-h-[70vh] w-auto object-contain rounded-lg"
              />
            )}
          </div>
        </section>
      </main>
    </div>
  );
};
