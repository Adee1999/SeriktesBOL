import React, { useEffect, useMemo, useState } from 'react';
import {
  Lock,
  MessageCircle,
  Phone,
  Search,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_MATERIALS,
  DEFAULT_SETTINGS,
  DEFAULT_TEMPLATES,
} from './data/demoData';
import {
  AppSettings,
  Category,
  MaterialId,
  MaterialPrice,
  PricingType,
  TemplateItem,
} from './types';
import { TemplateModal } from './components/TemplateModal';
import { AdminPanel } from './components/AdminPanel';
import { CustomTemplateModal } from './components/CustomTemplateModal';
import { CustomOrderViewer } from './components/CustomOrderViewer';
import { auth, db, handleFirestoreError, OperationType } from './firebase';

interface DesignQueryParams {
  design: string;
  mat: string | null;
  w: string | null;
  h: string | null;
  price: string | null;
  link: string | null;
}

function readDesignQueryParams(): DesignQueryParams | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const design = params.get('design');
  if (!design) return null;
  return {
    design,
    mat: params.get('mat'),
    w: params.get('w'),
    h: params.get('h'),
    price: params.get('price'),
    link: params.get('link'),
  };
}

export const App: React.FC = () => {
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [firestoreError, setFirestoreError] = useState<Error | null>(null);

  const [cloudSettings, setCloudSettings] = useState<AppSettings | null>(null);
  const [cloudCategories, setCloudCategories] = useState<Category[]>([]);
  const [cloudMaterials, setCloudMaterials] = useState<MaterialPrice[]>([]);
  const [cloudTemplates, setCloudTemplates] = useState<TemplateItem[]>([]);

  const [hasCloudSettings, setHasCloudSettings] = useState(false);
  const [hasCloudCategories, setHasCloudCategories] = useState(false);
  const [hasCloudMaterials, setHasCloudMaterials] = useState(false);
  const [hasCloudTemplates, setHasCloudTemplates] = useState(false);

  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [categoriesLoaded, setCategoriesLoaded] = useState(false);
  const [materialsLoaded, setMaterialsLoaded] = useState(false);
  const [templatesLoaded, setTemplatesLoaded] = useState(false);

  const [isAdminView, setIsAdminView] = useState(false);
  const [isCustomModalOpen, setIsCustomModalOpen] = useState(false);
  const [designParams, setDesignParams] = useState<DesignQueryParams | null>(
    () => readDesignQueryParams()
  );
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeTemplate, setActiveTemplate] = useState<TemplateItem | null>(
    null
  );

  if (firestoreError) {
    throw firestoreError;
  }

  const reportFirestoreError = (
    error: unknown,
    operationType: OperationType,
    path: string | null
  ) => {
    try {
      handleFirestoreError(error, operationType, path);
    } catch (wrapped) {
      setFirestoreError(
        wrapped instanceof Error ? wrapped : new Error(String(wrapped))
      );
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const settingsRef = doc(db, 'settings', 'public');
    const unsubSettings = onSnapshot(
      settingsRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setCloudSettings({
            companyName: String(
              data.companyName ?? DEFAULT_SETTINGS.companyName
            ),
            phoneDisplay: String(
              data.phoneDisplay ?? DEFAULT_SETTINGS.phoneDisplay
            ),
            whatsappNumber: String(
              data.whatsappNumber ?? DEFAULT_SETTINGS.whatsappNumber
            ),
          });
          setHasCloudSettings(true);
        } else {
          setCloudSettings(null);
          setHasCloudSettings(false);
        }
        setSettingsLoaded(true);
      },
      (error) =>
        reportFirestoreError(error, OperationType.GET, 'settings/public')
    );

    const categoriesQuery = query(
      collection(db, 'categories'),
      where('isPublic', '==', true),
      limit(100)
    );
    const unsubCategories = onSnapshot(
      categoriesQuery,
      (snap) => {
        const list: Category[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              name: String(data.name ?? ''),
              sortOrder:
                typeof data.sortOrder === 'number' ? data.sortOrder : 0,
            };
          })
          .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
        setCloudCategories(list);
        setHasCloudCategories(!snap.empty);
        setCategoriesLoaded(true);
      },
      (error) => reportFirestoreError(error, OperationType.LIST, 'categories')
    );

    const materialsQuery = query(
      collection(db, 'materials'),
      where('isPublic', '==', true),
      limit(50)
    );
    const unsubMaterials = onSnapshot(
      materialsQuery,
      (snap) => {
        const list: MaterialPrice[] = snap.docs
          .map((d) => {
            const data = d.data();
            const rawType = data.pricingType;
            const pricingType: PricingType =
              rawType === 'piece' || rawType === 'fixed' || rawType === 'sqm'
                ? rawType
                : 'sqm';
            return {
              id: d.id as MaterialId,
              name: String(data.name ?? ''),
              description: String(data.description ?? ''),
              pricePerSqm:
                typeof data.pricePerSqm === 'number' ? data.pricePerSqm : 0,
              pricingType,
              sortOrder:
                typeof data.sortOrder === 'number' ? data.sortOrder : 0,
            };
          })
          .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
        setCloudMaterials(list);
        setHasCloudMaterials(!snap.empty);
        setMaterialsLoaded(true);
      },
      (error) => reportFirestoreError(error, OperationType.LIST, 'materials')
    );

    const templatesQuery = query(
      collection(db, 'templates'),
      where('isPublic', '==', true),
      limit(200)
    );
    const unsubTemplates = onSnapshot(
      templatesQuery,
      (snap) => {
        const list: TemplateItem[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              code: String(data.code ?? ''),
              title: String(data.title ?? ''),
              categoryId: String(data.categoryId ?? 'other'),
              imageUrl: String(data.imageUrl ?? ''),
              sortOrder:
                typeof data.sortOrder === 'number' ? data.sortOrder : 0,
            };
          })
          .sort((a, b) => (b.sortOrder ?? 0) - (a.sortOrder ?? 0));
        setCloudTemplates(list);
        setHasCloudTemplates(!snap.empty);
        setTemplatesLoaded(true);
      },
      (error) => reportFirestoreError(error, OperationType.LIST, 'templates')
    );

    return () => {
      unsubSettings();
      unsubCategories();
      unsubMaterials();
      unsubTemplates();
    };
  }, []);

  const isCatalogLoading =
    !settingsLoaded ||
    !categoriesLoaded ||
    !materialsLoaded ||
    !templatesLoaded;

  const settings =
    hasCloudSettings && cloudSettings ? cloudSettings : DEFAULT_SETTINGS;
  const categories =
    hasCloudSettings || hasCloudCategories
      ? cloudCategories.length > 0
        ? cloudCategories
        : DEFAULT_CATEGORIES
      : settingsLoaded && categoriesLoaded
        ? DEFAULT_CATEGORIES
        : [];
  const materials =
    hasCloudMaterials && cloudMaterials.length > 0
      ? cloudMaterials
      : DEFAULT_MATERIALS;
  const templates =
    hasCloudSettings || hasCloudTemplates
      ? cloudTemplates
      : settingsLoaded && templatesLoaded
        ? DEFAULT_TEMPLATES
        : [];

  const isCloudInitialized =
    hasCloudSettings &&
    hasCloudCategories &&
    hasCloudMaterials;

  const getCategoryName = (categoryId: string): string => {
    return categories.find((c) => c.id === categoryId)?.name ?? 'Басқа';
  };

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase().replace(/^#/, '');
    return templates.filter((item) => {
      const matchesCategory =
        selectedCategoryId === 'all' || item.categoryId === selectedCategoryId;
      if (!matchesCategory) return false;

      if (!q) return true;
      const inCode = item.code.toLowerCase().includes(q);
      const inTitle = item.title.toLowerCase().includes(q);
      return inCode || inTitle;
    });
  }, [templates, selectedCategoryId, searchQuery]);

  const cleanWhatsappPhone = useMemo(() => {
    const digits = settings.whatsappNumber.replace(/\D/g, '');
    if (digits.length === 11 && digits.startsWith('8')) {
      return '7' + digits.slice(1);
    }
    return digits;
  }, [settings.whatsappNumber]);

  const telHref = `tel:+${cleanWhatsappPhone}`;
  const waHref = `https://wa.me/${cleanWhatsappPhone}`;

  if (designParams && !isAdminView) {
    return (
      <CustomOrderViewer
        uploadId={designParams.design}
        materialName={designParams.mat}
        widthCm={designParams.w}
        heightCm={designParams.h}
        totalPrice={designParams.price}
        externalLink={designParams.link}
        companyName={settings.companyName}
        onBackToCatalog={() => {
          setDesignParams(null);
          if (typeof window !== 'undefined') {
            window.history.replaceState({}, '', window.location.pathname);
          }
        }}
      />
    );
  }

  if (isAdminView) {
    return (
      <AdminPanel
        currentUser={currentUser}
        isCloudInitialized={isCloudInitialized}
        templates={templates}
        categories={categories}
        materials={materials}
        settings={settings}
        onFirestoreError={reportFirestoreError}
        onResetFilters={() => {
          setSelectedCategoryId('all');
          setSearchQuery('');
        }}
        onExit={() => setIsAdminView(false)}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f5f7] text-slate-900">
      {/* Header: static on mobile so it scrolls away cleanly; sticky only on md+ */}
      <header className="static md:sticky md:top-0 z-30 bg-white border-b border-slate-300 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5">
          {/* Print Shop Logo & Title */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl overflow-hidden shrink-0">
              <img
                src="/assets/aistudio/Gemini_Generated_Image_f06a4ebe9b36094b_d282b4d5.png"
                alt={settings.companyName}
                className="w-full h-full object-cover scale-[1.28]"
              />
            </div>
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 leading-tight truncate">
              {settings.companyName}
            </h1>
          </div>

          {/* Clickable Phones, WhatsApp, and Admin Button */}
          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={telHref}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-900 font-bold text-sm sm:text-base transition-colors whitespace-nowrap tabular-nums"
            >
              <Phone className="w-5 h-5 text-blue-700 shrink-0" />
              <span>
                {settings.phoneDisplay}
                {settings.phoneDisplay.includes('Ердаулет')
                  ? ''
                  : ' Ердаулет'}
              </span>
            </a>

            <a
              href="tel:+77784635223"
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-900 font-bold text-sm sm:text-base transition-colors whitespace-nowrap tabular-nums"
            >
              <Phone className="w-5 h-5 text-blue-700 shrink-0" />
              <span>+7 778 463 5223 Серікболсын</span>
            </a>

            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-green-700 hover:bg-green-800 text-white font-bold transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-5 h-5 shrink-0" />
              <span>WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={() => setIsAdminView(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span>Әкімші панелі</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Catalog */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 sm:py-8 space-y-6">
        {/* Custom Template Upload CTA (right after header, above Ready Templates) */}
        <section className="bg-white rounded-2xl border-2 border-blue-300 p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
              Өз үлгіңіз бар ма?
            </h2>
            <p className="text-slate-700 text-base">
              Дайын суретті немесе файл сілтемесін жүктеп, материалы мен
              өлшеміне қарай бағасын есептеп тапсырыс беріңіз.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsCustomModalOpen(true)}
            className="inline-flex items-center justify-center gap-2.5 min-h-[52px] px-6 py-3 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-extrabold text-lg shadow-sm cursor-pointer transition-colors shrink-0 whitespace-nowrap"
          >
            <Upload className="w-5 h-5 shrink-0" />
            <span>Өз үлгімді жүктеу</span>
          </button>
        </section>

        {/* Intro Banner */}
        <section className="bg-white rounded-2xl border border-slate-300 p-5 sm:p-6 shadow-sm">
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 mb-1.5">
            Дайын үлгілер каталогы
          </h2>
          <p className="text-slate-700 max-w-4xl">
            Тақырыпты таңдап, ұнаған суретті басыңыз — ішінде өлшемін, материалын
            таңдап, бағасын бірден есептеуге болады.
          </p>
        </section>

        {/* Filter & Search Section */}
        <section className="bg-white rounded-2xl border border-slate-300 p-4 sm:p-5 space-y-4 shadow-sm">
          <div className="relative">
            <Search className="w-6 h-6 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Атауы немесе коды бойынша іздеу (мысалы: 101, Наурыз)..."
              className="w-full min-h-[52px] pl-12 pr-12 py-3 rounded-xl border-2 border-slate-400 bg-white text-slate-900 placeholder:text-slate-500 font-medium focus:outline-none focus:border-blue-700"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 cursor-pointer"
                aria-label="Іздеуді тазалау"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Category Filter Tabs */}
          <div
            className="flex flex-wrap gap-2.5"
            role="tablist"
            aria-label="Үлгілер тақырыптары"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategoryId === 'all'}
              onClick={() => setSelectedCategoryId('all')}
              className={`min-h-[48px] px-5 py-2.5 rounded-xl font-bold border-2 transition-colors cursor-pointer whitespace-nowrap ${
                selectedCategoryId === 'all'
                  ? 'bg-blue-700 text-white border-blue-700 shadow-sm'
                  : 'bg-slate-50 text-slate-900 border-slate-300 hover:bg-slate-200'
              }`}
            >
              Барлығы
            </button>

            {categories.map((cat) => {
              const active = selectedCategoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategoryId(cat.id)}
                  className={`min-h-[48px] px-5 py-2.5 rounded-xl font-bold border-2 transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-blue-700 text-white border-blue-700 shadow-sm'
                      : 'bg-slate-50 text-slate-900 border-slate-300 hover:bg-slate-200'
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>
        </section>

        {/* Template Grid (No prices or sizes displayed on cards) */}
        {isCatalogLoading ? (
          <section
            aria-busy="true"
            aria-label="Каталог жүктелуде"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {[1, 2, 3, 4, 5, 6].map((idx) => (
              <div
                key={idx}
                className="bg-white rounded-2xl border border-slate-300 overflow-hidden flex flex-col justify-between shadow-sm animate-pulse"
              >
                <div>
                  <div className="bg-slate-200 border-b border-slate-200 h-60" />
                  <div className="p-5 space-y-3">
                    <div className="h-4 w-32 bg-slate-200 rounded" />
                    <div className="h-6 w-3/4 bg-slate-200 rounded" />
                  </div>
                </div>
                <div className="px-5 pb-5 pt-1">
                  <div className="h-[52px] w-full bg-slate-200 rounded-xl" />
                </div>
              </div>
            ))}
          </section>
        ) : filteredTemplates.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-300 p-10 text-center space-y-4">
            <p className="text-xl font-bold text-slate-800">
              Сұраныс бойынша үлгілер табылмады
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategoryId('all');
                setSearchQuery('');
              }}
              className="min-h-[48px] px-6 py-3 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold cursor-pointer"
            >
              Барлық үлгілерді көрсету
            </button>
          </div>
        ) : (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredTemplates.map((item) => {
              const catName = getCategoryName(item.categoryId);
              return (
                <article
                  key={item.id}
                  onClick={() => setActiveTemplate(item)}
                  className="bg-white rounded-2xl border border-slate-300 hover:border-blue-600 shadow-sm hover:shadow-md transition-all overflow-hidden flex flex-col justify-between cursor-pointer group"
                >
                  <div>
                    <div className="bg-white border-b border-slate-200 p-3 h-60 flex items-center justify-center overflow-hidden">
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="max-h-full max-w-full object-contain rounded-lg group-hover:scale-[1.02] transition-transform"
                      />
                    </div>

                    <div className="p-5 space-y-2">
                      <div className="flex flex-wrap items-center gap-2 text-base font-bold text-slate-600">
                        <span className="font-mono text-blue-800">
                          #{item.code}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{catName}</span>
                      </div>

                      <h3 className="text-xl font-extrabold text-slate-900 leading-snug">
                        {item.title}
                      </h3>
                    </div>
                  </div>

                  <div className="px-5 pb-5 pt-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveTemplate(item);
                      }}
                      className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-extrabold text-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <SlidersHorizontal className="w-5 h-5 shrink-0" />
                      <span>Өлшемі мен бағасын таңдау</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-300 mt-10">
        <div className="max-w-7xl mx-auto px-4 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-slate-700 font-semibold">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg overflow-hidden shrink-0">
              <img
                src="/assets/aistudio/Gemini_Generated_Image_f06a4ebe9b36094b_d282b4d5.png"
                alt={settings.companyName}
                className="w-full h-full object-cover scale-[1.28]"
              />
            </div>
            <span>
              {settings.companyName} — Баннерлер, винил, стендтер, макеттер
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            <span>Телефон / WhatsApp:</span>
            <a
              href={telHref}
              className="font-bold text-blue-800 hover:underline tabular-nums whitespace-nowrap"
            >
              {settings.phoneDisplay}
              {settings.phoneDisplay.includes('Ердаулет') ? '' : ' Ердаулет'}
            </a>
            <a
              href="tel:+77784635223"
              className="font-bold text-blue-800 hover:underline tabular-nums whitespace-nowrap"
            >
              +7 778 463 5223 Серікболсын
            </a>
          </div>
        </div>
      </footer>

      {/* Order Parameter Selection Modal */}
      {activeTemplate && (
        <TemplateModal
          template={activeTemplate}
          categoryName={getCategoryName(activeTemplate.categoryId)}
          materials={materials}
          settings={settings}
          onClose={() => setActiveTemplate(null)}
        />
      )}

      {/* Custom Template Upload & Order Modal */}
      {isCustomModalOpen && (
        <CustomTemplateModal
          materials={materials}
          settings={settings}
          onClose={() => setIsCustomModalOpen(false)}
        />
      )}
    </div>
  );
};

export default App;
