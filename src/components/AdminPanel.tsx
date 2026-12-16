import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  FolderPlus,
  ImagePlus,
  KeyRound,
  Pencil,
  RotateCcw,
  Save,
  Settings,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppSettings,
  Category,
  MaterialPrice,
  TemplateItem,
} from '../types';

interface AdminPanelProps {
  templates: TemplateItem[];
  categories: Category[];
  materials: MaterialPrice[];
  settings: AppSettings;
  onSaveTemplates: (items: TemplateItem[]) => void;
  onSaveCategories: (items: Category[]) => void;
  onSaveMaterials: (items: MaterialPrice[]) => void;
  onSaveSettings: (next: AppSettings) => void;
  onResetDemo: () => void;
  onExit: () => void;
}

type AdminTab = 'templates' | 'prices' | 'categories';

function readAndOptimizeImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Не удалось прочитать файл'));
    reader.onload = () => {
      const dataUrl = String(reader.result ?? '');
      if (file.type === 'image/svg+xml' || dataUrl.length < 350_000) {
        resolve(dataUrl);
        return;
      }

      const img = new Image();
      img.onload = () => {
        const maxSide = 1200;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          const ratio = Math.min(maxSide / width, maxSide / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  templates,
  categories,
  materials,
  settings,
  onSaveTemplates,
  onSaveCategories,
  onSaveMaterials,
  onSaveSettings,
  onResetDemo,
  onExit,
}) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');

  const [activeTab, setActiveTab] = useState<AdminTab>('templates');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  // Template form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tplCode, setTplCode] = useState('');
  const [tplTitle, setTplTitle] = useState('');
  const [tplCategoryId, setTplCategoryId] = useState(categories[0]?.id ?? 'other');
  const [tplImageUrl, setTplImageUrl] = useState('');
  const [tplError, setTplError] = useState('');
  const [confirmDeleteTplId, setConfirmDeleteTplId] = useState<string | null>(null);

  // Prices & contacts state
  const [draftMaterials, setDraftMaterials] = useState<MaterialPrice[]>(materials);
  const [draftSettings, setDraftSettings] = useState<AppSettings>(settings);

  // Categories state
  const [newCategoryName, setNewCategoryName] = useState('');
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<string | null>(null);

  useEffect(() => {
    setDraftMaterials(materials);
  }, [materials]);

  useEffect(() => {
    setDraftSettings(settings);
  }, [settings]);

  useEffect(() => {
    if (!categories.some((c) => c.id === tplCategoryId)) {
      setTplCategoryId(categories[0]?.id ?? 'other');
    }
  }, [categories, tplCategoryId]);

  const showNotice = (text: string, type: 'success' | 'error' = 'success') => {
    setNotice({ text, type });
    window.setTimeout(() => setNotice(null), 4000);
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordInput.trim() === settings.adminPassword) {
      setIsAuthenticated(true);
      setAuthError('');
      setDraftMaterials(materials);
      setDraftSettings(settings);
    } else {
      setAuthError('Құпия сөз қате / Неверный пароль');
    }
  };

  const resetTemplateForm = () => {
    setEditingId(null);
    setTplCode('');
    setTplTitle('');
    setTplCategoryId(categories[0]?.id ?? 'other');
    setTplImageUrl('');
    setTplError('');
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const result = await readAndOptimizeImage(file);
      setTplImageUrl(result);
      setTplError('');
    } catch {
      setTplError('Суретті жүктеу мүмкін болмады / Ошибка загрузки изображения');
    }
  };

  const handleSaveTemplateForm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = tplCode.trim().replace(/^#/, '');
    const cleanTitle = tplTitle.trim();

    if (!cleanCode || !cleanTitle || !tplImageUrl) {
      setTplError(
        'Барлық өрістерді толтырып, сурет жүктеңіз / Заполните код, название и выберите изображение'
      );
      return;
    }

    if (editingId) {
      const updated = templates.map((item) =>
        item.id === editingId
          ? {
              ...item,
              code: cleanCode,
              title: cleanTitle,
              categoryId: tplCategoryId,
              imageUrl: tplImageUrl,
            }
          : item
      );
      onSaveTemplates(updated);
      showNotice('Үлгі жаңартылды / Шаблон обновлён');
    } else {
      const newItem: TemplateItem = {
        id: 'tpl-' + Date.now(),
        code: cleanCode,
        title: cleanTitle,
        categoryId: tplCategoryId,
        imageUrl: tplImageUrl,
      };
      onSaveTemplates([newItem, ...templates]);
      showNotice('Жаңа үлгі қосылды / Новый шаблон добавлен');
    }

    resetTemplateForm();
  };

  const handleEditTemplate = (item: TemplateItem) => {
    setEditingId(item.id);
    setTplCode(item.code);
    setTplTitle(item.title);
    setTplCategoryId(item.categoryId);
    setTplImageUrl(item.imageUrl);
    setTplError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteTemplate = (id: string) => {
    onSaveTemplates(templates.filter((t) => t.id !== id));
    if (editingId === id) resetTemplateForm();
    setConfirmDeleteTplId(null);
    showNotice('Үлгі өшірілді / Шаблон удалён');
  };

  const handleMaterialPriceChange = (id: string, rawVal: string) => {
    const val = parseInt(rawVal, 10);
    setDraftMaterials((prev) =>
      prev.map((m) =>
        m.id === id
          ? { ...m, pricePerSqm: Number.isNaN(val) ? 0 : Math.max(0, val) }
          : m
      )
    );
  };

  const handleSavePricesAndContacts = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveMaterials(draftMaterials);
    onSaveSettings(draftSettings);
    showNotice('Бағалар мен байланыс деректері сақталды / Цены и контакты сохранены');
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCategoryName.trim();
    if (!clean) return;
    const newCat: Category = {
      id: 'cat-' + Date.now(),
      name: clean,
    };
    onSaveCategories([...categories, newCat]);
    setNewCategoryName('');
    showNotice('Тақырып қосылды / Тематика добавлена');
  };

  const handleDeleteCategory = (catId: string) => {
    if (categories.length <= 1) {
      showNotice(
        'Кемінде бір тақырып қалуы тиіс / Должна остаться хотя бы одна тематика',
        'error'
      );
      setConfirmDeleteCatId(null);
      return;
    }
    onSaveCategories(categories.filter((c) => c.id !== catId));
    setConfirmDeleteCatId(null);
    showNotice('Тақырып өшірілді / Тематика удалена');
  };

  const handleConfirmReset = () => {
    onResetDemo();
    resetTemplateForm();
    setConfirmReset(false);
    showNotice('Бастапқы деректер қалпына келтірілді / Демо-данные восстановлены');
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#f4f5f7] py-8 px-4 flex flex-col items-center justify-center">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-300 shadow-lg p-6 sm:p-8">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-2 text-blue-800 hover:text-blue-950 font-bold mb-6 cursor-pointer min-h-[44px]"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>← Вернуться в каталог</span>
          </button>

          <div className="flex items-center gap-3 mb-5">
            <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-800 flex items-center justify-center shrink-0">
              <KeyRound className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900">
                Админ-панель
              </h1>
              <p className="text-base text-slate-600">
                Басқару бөліміне кіру / Вход для сотрудника
              </p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="admin-password"
                className="block font-bold text-slate-900 mb-2"
              >
                Құпия сөз / Пароль:
              </label>
              <input
                id="admin-password"
                type="password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="••••"
                autoFocus
                className="w-full min-h-[48px] px-4 py-3 rounded-xl border-2 border-slate-400 bg-white text-slate-900 font-bold focus:outline-none focus:border-blue-700"
              />
            </div>

            {authError && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-300 text-red-900 font-semibold text-base">
                {authError}
              </div>
            )}

            <button
              type="submit"
              className="inline-flex items-center justify-center px-5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white font-bold text-base cursor-pointer transition-colors"
            >
              Кіру / Войти
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f5f7] pb-12">
      {/* Admin Top Bar */}
      <div className="bg-white border-b border-slate-300">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-900 font-bold cursor-pointer transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-5 h-5" />
              <span>← Вернуться в каталог</span>
            </button>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              Админ-панель
            </h1>
          </div>

          {confirmReset ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-amber-950">
                Сбросить все изменения?
              </span>
              <button
                type="button"
                onClick={handleConfirmReset}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold cursor-pointer whitespace-nowrap"
              >
                <Check className="w-4 h-4" />
                <span>Иә, қалпына келтіру / Да</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-900 font-bold cursor-pointer whitespace-nowrap"
              >
                <span>Отмена</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 font-bold cursor-pointer transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-5 h-5" />
              <span>Сбросить к демо-данным</span>
            </button>
          )}
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 pt-6 space-y-6">
        {/* Status Notification */}
        {notice && (
          <div
            className={`p-4 rounded-xl border-2 font-bold ${
              notice.type === 'error'
                ? 'bg-red-50 border-red-300 text-red-900'
                : 'bg-emerald-50 border-emerald-400 text-emerald-950'
            }`}
          >
            {notice.text}
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setActiveTab('templates')}
            className={`inline-flex items-center gap-2 min-h-[48px] px-5 py-3 rounded-xl font-bold border-2 cursor-pointer transition-colors whitespace-nowrap ${
              activeTab === 'templates'
                ? 'bg-blue-700 text-white border-blue-700'
                : 'bg-white text-slate-900 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <ImagePlus className="w-5 h-5" />
            <span>Шаблоны ({templates.length})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setDraftMaterials(materials);
              setDraftSettings(settings);
              setActiveTab('prices');
            }}
            className={`inline-flex items-center gap-2 min-h-[48px] px-5 py-3 rounded-xl font-bold border-2 cursor-pointer transition-colors whitespace-nowrap ${
              activeTab === 'prices'
                ? 'bg-blue-700 text-white border-blue-700'
                : 'bg-white text-slate-900 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <Settings className="w-5 h-5" />
            <span>Цены и контакты</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('categories')}
            className={`inline-flex items-center gap-2 min-h-[48px] px-5 py-3 rounded-xl font-bold border-2 cursor-pointer transition-colors whitespace-nowrap ${
              activeTab === 'categories'
                ? 'bg-blue-700 text-white border-blue-700'
                : 'bg-white text-slate-900 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <Tag className="w-5 h-5" />
            <span>Тематики ({categories.length})</span>
          </button>
        </div>

        {/* TAB 1: TEMPLATES */}
        {activeTab === 'templates' && (
          <div className="space-y-8">
            <form
              onSubmit={handleSaveTemplateForm}
              className="bg-white rounded-2xl border border-slate-300 p-5 sm:p-6 space-y-5 shadow-sm"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-xl font-extrabold text-slate-900">
                  {editingId
                    ? 'Үлгіні өңдеу / Редактировать шаблон'
                    : 'Жаңа үлгі қосу / Добавить новый шаблон'}
                </h2>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetTemplateForm}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-900 font-bold cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                    <span>Отмена</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="tpl-code"
                      className="block font-bold text-slate-900 mb-1.5"
                    >
                      Код шаблона (мысалы: 109):
                    </label>
                    <input
                      id="tpl-code"
                      type="text"
                      value={tplCode}
                      onChange={(e) => setTplCode(e.target.value)}
                      placeholder="109"
                      className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border-2 border-slate-400 bg-white text-slate-900 font-bold focus:outline-none focus:border-blue-700"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="tpl-title"
                      className="block font-bold text-slate-900 mb-1.5"
                    >
                      Атауы / Название шаблона:
                    </label>
                    <input
                      id="tpl-title"
                      type="text"
                      value={tplTitle}
                      onChange={(e) => setTplTitle(e.target.value)}
                      placeholder="Мысалы: Тәуелсіздік күні баннері"
                      className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border-2 border-slate-400 bg-white text-slate-900 focus:outline-none focus:border-blue-700"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="tpl-category"
                      className="block font-bold text-slate-900 mb-1.5"
                    >
                      Тақырыбы / Тематика:
                    </label>
                    <select
                      id="tpl-category"
                      value={tplCategoryId}
                      onChange={(e) => setTplCategoryId(e.target.value)}
                      className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border-2 border-slate-400 bg-white text-slate-900 font-semibold focus:outline-none focus:border-blue-700"
                    >
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Image Upload & Preview */}
                <div className="space-y-3">
                  <span className="block font-bold text-slate-900">
                    Суретті жүктеу / Изображение с компьютера:
                  </span>
                  <label className="flex flex-col items-center justify-center w-full p-5 rounded-xl border-2 border-dashed border-blue-600 bg-blue-50 hover:bg-blue-100 cursor-pointer transition-colors text-center">
                    <ImagePlus className="w-8 h-8 text-blue-700 mb-1.5" />
                    <span className="font-bold text-blue-950">
                      Файл таңдау / Выбрать картинку
                    </span>
                    <span className="text-sm text-slate-700 mt-0.5">
                      JPG, PNG, WEBP, SVG
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>

                  {tplImageUrl && (
                    <div className="bg-[#f4f5f7] rounded-xl border border-slate-300 p-3 flex flex-col items-center">
                      <span className="text-sm font-semibold text-slate-700 mb-1.5">
                        Алдын ала қарау / Предпросмотр:
                      </span>
                      <img
                        src={tplImageUrl}
                        alt="Предпросмотр шаблона"
                        className="max-h-44 w-auto object-contain rounded-lg"
                      />
                    </div>
                  )}
                </div>
              </div>

              {tplError && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-300 text-red-900 font-bold">
                  {tplError}
                </div>
              )}

              <button
                type="submit"
                className="inline-flex items-center gap-2 min-h-[52px] px-6 py-3.5 rounded-xl bg-green-700 hover:bg-green-800 text-white font-extrabold cursor-pointer transition-colors"
              >
                <Save className="w-5 h-5" />
                <span>
                  {editingId
                    ? 'Өзгерістерді сақтау / Сохранить'
                    : 'Каталогқа қосу / Добавить в каталог'}
                </span>
              </button>
            </form>

            {/* Existing Templates List */}
            <div className="space-y-4">
              <h3 className="text-xl font-extrabold text-slate-900">
                Барлық үлгілер / Существующие шаблоны ({templates.length})
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {templates.map((item) => {
                  const catName =
                    categories.find((c) => c.id === item.categoryId)?.name ??
                    'Басқа';
                  const isConfirming = confirmDeleteTplId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="bg-white rounded-2xl border border-slate-300 overflow-hidden flex flex-col justify-between shadow-sm"
                    >
                      <div>
                        <div className="bg-[#f4f5f7] p-2.5 border-b border-slate-200 h-44 flex items-center justify-center">
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            className="max-h-full max-w-full object-contain rounded-lg"
                          />
                        </div>
                        <div className="p-4 space-y-1.5">
                          <div className="flex items-center gap-2 text-sm font-bold text-slate-600">
                            <span className="font-mono text-blue-800">
                              #{item.code}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{catName}</span>
                          </div>
                          <h4 className="font-bold text-slate-900 leading-snug">
                            {item.title}
                          </h4>
                        </div>
                      </div>

                      <div className="px-4 pb-4 flex items-center gap-2">
                        {isConfirming ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleDeleteTemplate(item.id)}
                              className="flex-1 min-h-[44px] py-2 px-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold cursor-pointer"
                            >
                              Растау / Удалить
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteTplId(null)}
                              className="min-h-[44px] py-2 px-3.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-900 font-bold cursor-pointer"
                            >
                              Отмена
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handleEditTemplate(item)}
                              className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] py-2 px-3 rounded-xl bg-blue-100 hover:bg-blue-200 text-blue-950 font-bold cursor-pointer transition-colors"
                            >
                              <Pencil className="w-4 h-4" />
                              <span>Изменить</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteTplId(item.id)}
                              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] py-2 px-3.5 rounded-xl bg-red-100 hover:bg-red-200 text-red-900 font-bold cursor-pointer transition-colors"
                              title="Удалить шаблон"
                            >
                              <Trash2 className="w-4 h-4" />
                              <span>Өшіру</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: PRICES & CONTACTS */}
        {activeTab === 'prices' && (
          <form
            onSubmit={handleSavePricesAndContacts}
            className="bg-white rounded-2xl border border-slate-300 p-5 sm:p-6 space-y-6 shadow-sm"
          >
            <div>
              <h2 className="text-xl font-extrabold text-slate-900 mb-4">
                Материал бағалары (1 м² үшін теңгемен) / Цены за 1 м²
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {draftMaterials.map((mat) => (
                  <div
                    key={mat.id}
                    className="p-4 rounded-xl border border-slate-300 bg-[#f4f5f7] space-y-2"
                  >
                    <label
                      htmlFor={`price-${mat.id}`}
                      className="block font-extrabold text-slate-900"
                    >
                      {mat.name}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id={`price-${mat.id}`}
                        type="number"
                        min={0}
                        step={100}
                        value={mat.pricePerSqm}
                        onChange={(e) =>
                          handleMaterialPriceChange(mat.id, e.target.value)
                        }
                        className="w-full min-h-[48px] px-3.5 py-2 rounded-xl border-2 border-slate-400 bg-white text-slate-900 font-extrabold tabular-nums focus:outline-none focus:border-blue-700"
                      />
                      <span className="font-bold text-slate-800 shrink-0">
                        ₸ / м²
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-200 pt-6 space-y-4">
              <h2 className="text-xl font-extrabold text-slate-900">
                Типография және WhatsApp нөмірі / Контакты приёма заказов
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="setting-company"
                    className="block font-bold text-slate-900 mb-1.5"
                  >
                    Типография атауы / Название типографии:
                  </label>
                  <input
                    id="setting-company"
                    type="text"
                    value={draftSettings.companyName}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        companyName: e.target.value,
                      })
                    }
                    className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border-2 border-slate-400 bg-white text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                </div>

                <div>
                  <label
                    htmlFor="setting-phone-display"
                    className="block font-bold text-slate-900 mb-1.5"
                  >
                    Сайтта көрсетілетін телефон:
                  </label>
                  <input
                    id="setting-phone-display"
                    type="text"
                    value={draftSettings.phoneDisplay}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        phoneDisplay: e.target.value,
                      })
                    }
                    placeholder="+7 (705) 982-92-73"
                    className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border-2 border-slate-400 bg-white text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                </div>

                <div>
                  <label
                    htmlFor="setting-whatsapp"
                    className="block font-bold text-slate-900 mb-1.5"
                  >
                    WhatsApp нөмірі (цифрмен, мысалы 77059829273):
                  </label>
                  <input
                    id="setting-whatsapp"
                    type="text"
                    value={draftSettings.whatsappNumber}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        whatsappNumber: e.target.value,
                      })
                    }
                    placeholder="77059829273"
                    className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border-2 border-slate-400 bg-white text-slate-900 font-bold tabular-nums focus:outline-none focus:border-blue-700"
                  />
                </div>

                <div>
                  <label
                    htmlFor="setting-password"
                    className="block font-bold text-slate-900 mb-1.5"
                  >
                    Админ-панель құпия сөзі / Пароль админ-панели:
                  </label>
                  <input
                    id="setting-password"
                    type="text"
                    value={draftSettings.adminPassword}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        adminPassword: e.target.value,
                      })
                    }
                    className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border-2 border-slate-400 bg-white text-slate-900 font-bold focus:outline-none focus:border-blue-700"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-2 min-h-[52px] px-7 py-3.5 rounded-xl bg-green-700 hover:bg-green-800 text-white font-extrabold text-lg cursor-pointer transition-colors"
            >
              <Save className="w-5 h-5" />
              <span>Сақтау / Сохранить настройки и цены</span>
            </button>
          </form>
        )}

        {/* TAB 3: CATEGORIES */}
        {activeTab === 'categories' && (
          <div className="bg-white rounded-2xl border border-slate-300 p-5 sm:p-6 space-y-6 shadow-sm">
            <form onSubmit={handleAddCategory} className="space-y-3">
              <h2 className="text-xl font-extrabold text-slate-900">
                Жаңа тақырып қосу / Добавить тематику
              </h2>
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="Мысалы: Соңғы қоңырау / Последний звонок"
                  className="flex-1 min-h-[48px] px-4 py-2.5 rounded-xl border-2 border-slate-400 bg-white text-slate-900 focus:outline-none focus:border-blue-700"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold cursor-pointer transition-colors shrink-0 whitespace-nowrap"
                >
                  <FolderPlus className="w-5 h-5" />
                  <span>Қосу / Добавить</span>
                </button>
              </div>
            </form>

            <div className="border-t border-slate-200 pt-5 space-y-3">
              <h3 className="text-xl font-extrabold text-slate-900">
                Ағымдағы тақырыптар / Список тематик
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {categories.map((cat) => {
                  const count = templates.filter(
                    (t) => t.categoryId === cat.id
                  ).length;
                  const isConfirming = confirmDeleteCatId === cat.id;
                  return (
                    <div
                      key={cat.id}
                      className="flex items-center justify-between gap-3 p-4 rounded-xl border border-slate-300 bg-[#f4f5f7]"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 truncate">
                          {cat.name}
                        </div>
                        <div className="text-sm text-slate-600 tabular-nums">
                          Үлгі саны / Шаблонов: {count}
                        </div>
                      </div>
                      {isConfirming ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleDeleteCategory(cat.id)}
                            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold text-sm cursor-pointer"
                          >
                            Да
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteCatId(null)}
                            className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-900 font-bold text-sm cursor-pointer"
                          >
                            Нет
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCatId(cat.id)}
                          className="inline-flex items-center gap-1 min-h-[40px] px-3 py-2 rounded-xl bg-red-100 hover:bg-red-200 text-red-900 font-bold cursor-pointer transition-colors shrink-0"
                          title="Удалить тематику"
                        >
                          <Trash2 className="w-4 h-4" />
                          <span>Өшіру</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
