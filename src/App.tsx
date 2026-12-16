import React, { useEffect, useMemo, useState } from 'react';
import {
  Lock,
  MessageCircle,
  Phone,
  Printer,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_MATERIALS,
  DEFAULT_SETTINGS,
  DEFAULT_TEMPLATES,
} from './data/demoData';
import {
  AppSettings,
  Category,
  MaterialPrice,
  TemplateItem,
} from './types';
import { TemplateModal } from './components/TemplateModal';
import { AdminPanel } from './components/AdminPanel';

const STORAGE_KEYS = {
  templates: 'print_catalog_templates_v1',
  categories: 'print_catalog_categories_v1',
  materials: 'print_catalog_materials_v1',
  settings: 'print_catalog_settings_v2',
};

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveToStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error('Не удалось сохранить данные в localStorage:', err);
  }
}

export const App: React.FC = () => {
  const [templates, setTemplates] = useState<TemplateItem[]>(() =>
    loadFromStorage(STORAGE_KEYS.templates, DEFAULT_TEMPLATES)
  );
  const [categories, setCategories] = useState<Category[]>(() =>
    loadFromStorage(STORAGE_KEYS.categories, DEFAULT_CATEGORIES)
  );
  const [materials, setMaterials] = useState<MaterialPrice[]>(() =>
    loadFromStorage(STORAGE_KEYS.materials, DEFAULT_MATERIALS)
  );
  const [settings, setSettings] = useState<AppSettings>(() =>
    loadFromStorage(STORAGE_KEYS.settings, DEFAULT_SETTINGS)
  );

  const [isAdminView, setIsAdminView] = useState(false);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeTemplate, setActiveTemplate] = useState<TemplateItem | null>(null);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.templates, templates);
  }, [templates]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.categories, categories);
  }, [categories]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.materials, materials);
  }, [materials]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.settings, settings);
  }, [settings]);

  const handleResetDemo = () => {
    setTemplates(DEFAULT_TEMPLATES);
    setCategories(DEFAULT_CATEGORIES);
    setMaterials(DEFAULT_MATERIALS);
    setSettings(DEFAULT_SETTINGS);
    setSelectedCategoryId('all');
    setSearchQuery('');
  };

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

  if (isAdminView) {
    return (
      <AdminPanel
        templates={templates}
        categories={categories}
        materials={materials}
        settings={settings}
        onSaveTemplates={setTemplates}
        onSaveCategories={setCategories}
        onSaveMaterials={setMaterials}
        onSaveSettings={setSettings}
        onResetDemo={handleResetDemo}
        onExit={() => setIsAdminView(false)}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f5f7] text-slate-900">
      {/* Header: static on mobile so it scrolls away cleanly; sticky only on md+ */}
      <header className="static md:sticky md:top-0 z-30 bg-white border-b border-slate-300 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5">
          {/* Print Shop Title */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-blue-700 text-white flex items-center justify-center shrink-0">
              <Printer className="w-6 h-6" />
            </div>
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 leading-tight truncate">
              {settings.companyName}
            </h1>
          </div>

          {/* Clickable Phone, WhatsApp, and Admin Button */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <a
              href={telHref}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-900 font-bold transition-colors whitespace-nowrap tabular-nums"
            >
              <Phone className="w-5 h-5 text-blue-700 shrink-0" />
              <span>{settings.phoneDisplay}</span>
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
              <span>Админ-панель</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Catalog */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 sm:py-8 space-y-6">
        {/* Intro Banner */}
        <section className="bg-white rounded-2xl border border-slate-300 p-5 sm:p-6 shadow-sm">
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 mb-1.5">
            Дайын үлгілер каталогы / Каталог шаблонов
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
              placeholder="Атауы немесе коды бойынша іздеу (мысалы: 101, Наурыз) / Поиск по названию или коду..."
              className="w-full min-h-[52px] pl-12 pr-12 py-3 rounded-xl border-2 border-slate-400 bg-white text-slate-900 placeholder:text-slate-500 font-medium focus:outline-none focus:border-blue-700"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 cursor-pointer"
                aria-label="Очистить поиск"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Category Filter Tabs */}
          <div className="flex flex-wrap gap-2.5" role="tablist" aria-label="Тематики шаблонов">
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
              Барлығы / Все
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
        {filteredTemplates.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-300 p-10 text-center space-y-4">
            <p className="text-xl font-bold text-slate-800">
              Сұраныс бойынша үлгілер табылмады / По вашему запросу шаблоны не найдены
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategoryId('all');
                setSearchQuery('');
              }}
              className="min-h-[48px] px-6 py-3 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold cursor-pointer"
            >
              Барлық үлгілерді көрсету / Показать все шаблоны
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
                    <div className="bg-[#f4f5f7] border-b border-slate-200 p-3 h-60 flex items-center justify-center overflow-hidden">
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="max-h-full max-w-full object-contain rounded-lg group-hover:scale-[1.02] transition-transform"
                      />
                    </div>

                    <div className="p-5 space-y-2">
                      <div className="flex flex-wrap items-center gap-2 text-base font-bold text-slate-600">
                        <span className="font-mono text-blue-800">#{item.code}</span>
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
                      <span>Таңдау / Выбрать размер и цену</span>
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
          <span>{settings.companyName} — Баннерлер, винил, стендтер, макеттер</span>
          <span>
            Телефон / WhatsApp:{' '}
            <a
              href={telHref}
              className="font-bold text-blue-800 hover:underline tabular-nums"
            >
              {settings.phoneDisplay}
            </a>
          </span>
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
    </div>
  );
};

export default App;
