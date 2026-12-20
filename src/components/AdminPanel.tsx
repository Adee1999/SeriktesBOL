import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CloudUpload,
  FolderPlus,
  ImagePlus,
  KeyRound,
  LogOut,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Settings,
  ShieldAlert,
  Tag,
  TicketPercent,
  Trash2,
  X,
} from 'lucide-react';
import { signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  AppSettings,
  Category,
  MaterialPrice,
  PricingType,
  TemplateItem,
} from '../types';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_MATERIALS,
  DEFAULT_SETTINGS,
  DEFAULT_TEMPLATES,
} from '../data/demoData';
import {
  ADMIN_EMAILS,
  auth,
  db,
  googleProvider,
  isBootstrappedAdminEmail,
  OperationType,
} from '../firebase';
import {
  MAX_IMAGE_URL_LEN,
  readAndOptimizeImage,
} from '../utils/imageOptimize';
import {
  getPricingType,
  getPricingTypeLabel,
  getPricingUnitSuffix,
} from '../utils/pricing';
import {
  DEFAULT_CASHBACK_PERCENT,
  DEFAULT_PROMO_CODE,
} from '../utils/promo';
import { AdminPromoTab } from './AdminPromoTab';

interface AdminPanelProps {
  currentUser: User | null;
  isCloudInitialized: boolean;
  templates: TemplateItem[];
  categories: Category[];
  materials: MaterialPrice[];
  settings: AppSettings;
  onFirestoreError: (
    error: unknown,
    operationType: OperationType,
    path: string | null
  ) => void;
  onResetFilters: () => void;
  onExit: () => void;
}

type AdminTab = 'templates' | 'prices' | 'categories' | 'promos';

// Validation constants synchronized verbatim with firebase-blueprint.json & firestore.rules
const MAX_CODE_LEN = 40;
const MAX_TITLE_LEN = 200;
const MAX_CATEGORY_NAME_LEN = 100;
const MAX_COMPANY_NAME_LEN = 120;
const MAX_PHONE_DISPLAY_LEN = 40;
const MAX_WHATSAPP_LEN = 30;
const MAX_MATERIAL_NAME_LEN = 100;
const MAX_MATERIAL_DESC_LEN = 250;
const MAX_PRICE_PER_SQM = 10_000_000;



export const AdminPanel: React.FC<AdminPanelProps> = ({
  currentUser,
  isCloudInitialized,
  templates,
  categories,
  materials,
  settings,
  onFirestoreError,
  onResetFilters,
  onExit,
}) => {
  const [isAdmin, setIsAdmin] = useState(false);
  const [checkingAdmin, setCheckingAdmin] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  const [activeTab, setActiveTab] = useState<AdminTab>('templates');
  const [pendingPromoCount, setPendingPromoCount] = useState(0);
  const [notice, setNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Template form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tplCode, setTplCode] = useState('');
  const [tplTitle, setTplTitle] = useState('');
  const [tplCategoryId, setTplCategoryId] = useState(
    categories[0]?.id ?? 'other'
  );
  const [tplImageUrl, setTplImageUrl] = useState('');
  const [tplError, setTplError] = useState('');
  const [confirmDeleteTplId, setConfirmDeleteTplId] = useState<string | null>(
    null
  );

  // Prices & contacts state
  const [draftMaterials, setDraftMaterials] =
    useState<MaterialPrice[]>(materials);
  const [draftSettings, setDraftSettings] = useState<AppSettings>(settings);
  const [newMatName, setNewMatName] = useState('');
  const [newMatDesc, setNewMatDesc] = useState('');
  const [newMatPrice, setNewMatPrice] = useState('2000');
  const [newMatPricingType, setNewMatPricingType] =
    useState<PricingType>('sqm');
  const [confirmDeleteMatId, setConfirmDeleteMatId] = useState<string | null>(
    null
  );

  // Categories state
  const [newCategoryName, setNewCategoryName] = useState('');
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<string | null>(
    null
  );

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

  useEffect(() => {
    let active = true;
    const verifyAdmin = async () => {
      if (!currentUser || !currentUser.emailVerified) {
        if (active) {
          setIsAdmin(false);
          setCheckingAdmin(false);
        }
        return;
      }
      if (isBootstrappedAdminEmail(currentUser.email)) {
        if (active) {
          setIsAdmin(true);
          setCheckingAdmin(false);
        }
        return;
      }
      setCheckingAdmin(true);
      try {
        const snap = await getDoc(doc(db, 'admins', currentUser.uid));
        if (active) {
          setIsAdmin(snap.exists());
          setCheckingAdmin(false);
        }
      } catch {
        if (active) {
          setIsAdmin(false);
          setCheckingAdmin(false);
        }
      }
    };
    void verifyAdmin();
    return () => {
      active = false;
    };
  }, [currentUser]);

  const showNotice = (
    text: string,
    type: 'success' | 'error' = 'success'
  ) => {
    setNotice({ text, type });
    window.setTimeout(() => setNotice(null), 4500);
  };

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('Кіру терезесі жабылды. Қайталап көріңіз.');
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError(
          'Бұл домен Firebase Authentication баптауларында (Authorized domains) рұқсат етілмеген.'
        );
      } else {
        setAuthError('Google арқылы кіру мүмкін болмады. Қайталап көріңіз.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setAuthError('');
  };

  /**
   * Ensures baseline categories, materials, settings, and templates exist in Firestore
   * before applying a partial edit on a fresh database.
   */
  const addBaseSeedToBatch = (
    batch: ReturnType<typeof writeBatch>,
    options?: {
      skipTemplateId?: string;
      overrideSettings?: AppSettings;
      overrideMaterials?: MaterialPrice[];
    }
  ) => {
    const catsToSeed = categories.length > 0 ? categories : DEFAULT_CATEGORIES;
    catsToSeed.forEach((cat, idx) => {
      batch.set(doc(db, 'categories', cat.id), {
        id: cat.id,
        name: cat.name.slice(0, MAX_CATEGORY_NAME_LEN),
        isPublic: true,
        sortOrder: typeof cat.sortOrder === 'number' ? cat.sortOrder : idx,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    const matsToSeed = options?.overrideMaterials ?? materials;
    matsToSeed.forEach((mat, idx) => {
      batch.set(doc(db, 'materials', mat.id), {
        id: mat.id,
        name: mat.name.slice(0, MAX_MATERIAL_NAME_LEN),
        description: mat.description.slice(0, MAX_MATERIAL_DESC_LEN),
        pricePerSqm: Math.max(0, Math.min(MAX_PRICE_PER_SQM, mat.pricePerSqm)),
        pricingType: getPricingType(mat),
        isPublic: true,
        sortOrder: typeof mat.sortOrder === 'number' ? mat.sortOrder : idx,
        updatedAt: serverTimestamp(),
      });
    });

    const s = options?.overrideSettings ?? settings;
    batch.set(doc(db, 'settings', 'public'), {
      companyName: s.companyName.trim().slice(0, MAX_COMPANY_NAME_LEN) || 'SeriktesBol',
      phoneDisplay: s.phoneDisplay.trim().slice(0, MAX_PHONE_DISPLAY_LEN) || '+7 (705) 982-92-73',
      whatsappNumber: s.whatsappNumber.trim().slice(0, MAX_WHATSAPP_LEN) || '77059829273',
      isPublic: true,
      updatedAt: serverTimestamp(),
    });

    const tplsToSeed = templates.length > 0 ? templates : DEFAULT_TEMPLATES;
    const baseTime = Date.now();
    tplsToSeed.forEach((tpl, idx) => {
      if (tpl.id === options?.skipTemplateId) return;
      batch.set(doc(db, 'templates', tpl.id), {
        id: tpl.id,
        code: tpl.code.slice(0, MAX_CODE_LEN),
        title: tpl.title.slice(0, MAX_TITLE_LEN),
        categoryId: catsToSeed.some((c) => c.id === tpl.categoryId)
          ? tpl.categoryId
          : catsToSeed[0].id,
        imageUrl: tpl.imageUrl.slice(0, MAX_IMAGE_URL_LEN),
        isPublic: true,
        sortOrder:
          typeof tpl.sortOrder === 'number' ? tpl.sortOrder : baseTime - idx,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
  };

  const handleInitializeCloud = async () => {
    setIsSaving(true);
    try {
      const batch = writeBatch(db);
      addBaseSeedToBatch(batch);
      batch.set(doc(db, 'promoCodes', DEFAULT_PROMO_CODE), {
        code: DEFAULT_PROMO_CODE,
        cashbackPercent: DEFAULT_CASHBACK_PERCENT,
        totalCashback: 0,
        confirmedOrdersCount: 0,
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'activePromoCodes', DEFAULT_PROMO_CODE), {
        code: DEFAULT_PROMO_CODE,
        isActive: true,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      showNotice('Бастапқы каталог бұлтқа сәтті жүктелді');
    } catch (err) {
      onFirestoreError(err, OperationType.WRITE, 'templates');
    } finally {
      setIsSaving(false);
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
    } catch (err) {
      setTplError(
        err instanceof Error ? err.message : 'Суретті жүктеу мүмкін болмады'
      );
    }
  };

  const handleSaveTemplateForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = tplCode.trim().replace(/^#/, '').slice(0, MAX_CODE_LEN);
    const cleanTitle = tplTitle.trim().slice(0, MAX_TITLE_LEN);
    const validCategoryId = categories.some((c) => c.id === tplCategoryId)
      ? tplCategoryId
      : categories[0]?.id ?? 'other';

    if (!cleanCode || !cleanTitle || !tplImageUrl) {
      setTplError('Барлық өрістерді толтырып, сурет жүктеңіз');
      return;
    }

    if (tplImageUrl.length > MAX_IMAGE_URL_LEN) {
      setTplError('Сурет өлшемі тым үлкен, кішірек файл таңдаңыз');
      return;
    }

    setIsSaving(true);
    try {
      if (!isCloudInitialized) {
        const batch = writeBatch(db);
        const targetId = editingId ?? `tpl-${Date.now()}`;
        addBaseSeedToBatch(batch, { skipTemplateId: targetId });
        const existingSort = editingId
          ? templates.find((t) => t.id === editingId)?.sortOrder
          : undefined;
        batch.set(doc(db, 'templates', targetId), {
          id: targetId,
          code: cleanCode,
          title: cleanTitle,
          categoryId: validCategoryId,
          imageUrl: tplImageUrl,
          isPublic: true,
          sortOrder:
            typeof existingSort === 'number' ? existingSort : Date.now(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        showNotice(editingId ? 'Үлгі жаңартылды' : 'Жаңа үлгі қосылды');
      } else if (editingId) {
        const existingItem = templates.find((t) => t.id === editingId);
        await updateDoc(doc(db, 'templates', editingId), {
          code: cleanCode,
          title: cleanTitle,
          categoryId: validCategoryId,
          imageUrl: tplImageUrl,
          isPublic: true,
          sortOrder:
            typeof existingItem?.sortOrder === 'number'
              ? existingItem.sortOrder
              : Date.now(),
          updatedAt: serverTimestamp(),
        });
        showNotice('Үлгі жаңартылды');
      } else {
        const newId = `tpl-${Date.now()}`;
        await setDoc(doc(db, 'templates', newId), {
          id: newId,
          code: cleanCode,
          title: cleanTitle,
          categoryId: validCategoryId,
          imageUrl: tplImageUrl,
          isPublic: true,
          sortOrder: Date.now(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showNotice('Жаңа үлгі қосылды');
      }

      resetTemplateForm();
    } catch (err) {
      onFirestoreError(
        err,
        editingId ? OperationType.UPDATE : OperationType.CREATE,
        editingId ? `templates/${editingId}` : 'templates'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleEditTemplate = (item: TemplateItem) => {
    setEditingId(item.id);
    setTplCode(item.code);
    setTplTitle(item.title);
    setTplCategoryId(
      categories.some((c) => c.id === item.categoryId)
        ? item.categoryId
        : categories[0]?.id ?? 'other'
    );
    setTplImageUrl(item.imageUrl);
    setTplError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteTemplate = async (id: string) => {
    setIsSaving(true);
    try {
      if (!isCloudInitialized) {
        const batch = writeBatch(db);
        addBaseSeedToBatch(batch, { skipTemplateId: id });
        await batch.commit();
      } else {
        await deleteDoc(doc(db, 'templates', id));
      }
      if (editingId === id) resetTemplateForm();
      setConfirmDeleteTplId(null);
      showNotice('Үлгі өшірілді');
    } catch (err) {
      onFirestoreError(err, OperationType.DELETE, `templates/${id}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleMaterialFieldChange = (
    id: string,
    patch: Partial<MaterialPrice>
  ) => {
    setDraftMaterials((prev) =>
      prev.map((m) => (m.id === id ? { ...m, ...patch } : m))
    );
  };

  const handleAddMaterial = async () => {
    const cleanName = newMatName.trim().slice(0, MAX_MATERIAL_NAME_LEN);
    const cleanDesc = newMatDesc.trim().slice(0, MAX_MATERIAL_DESC_LEN);
    const parsedPrice = parseInt(newMatPrice, 10);
    const safePrice = Number.isNaN(parsedPrice)
      ? 0
      : Math.max(0, Math.min(MAX_PRICE_PER_SQM, parsedPrice));

    if (!cleanName) {
      showNotice('Материал атауын енгізіңіз', 'error');
      return;
    }

    const newId = `mat-${Date.now()}`;
    const maxSort = materials.reduce(
      (max, m, idx) => Math.max(max, m.sortOrder ?? idx),
      materials.length - 1
    );
    const newMat: MaterialPrice = {
      id: newId,
      name: cleanName,
      description: cleanDesc,
      pricePerSqm: safePrice,
      pricingType: newMatPricingType,
      sortOrder: maxSort + 1,
    };

    setIsSaving(true);
    try {
      if (!isCloudInitialized) {
        const batch = writeBatch(db);
        addBaseSeedToBatch(batch, {
          overrideMaterials: [...draftMaterials, newMat],
        });
        await batch.commit();
      } else {
        await setDoc(doc(db, 'materials', newId), {
          id: newMat.id,
          name: newMat.name,
          description: newMat.description,
          pricePerSqm: newMat.pricePerSqm,
          pricingType: newMatPricingType,
          isPublic: true,
          sortOrder: newMat.sortOrder,
          updatedAt: serverTimestamp(),
        });
      }
      setNewMatName('');
      setNewMatDesc('');
      setNewMatPrice('2000');
      setNewMatPricingType('sqm');
      showNotice('Жаңа материал қосылды');
    } catch (err) {
      onFirestoreError(err, OperationType.CREATE, `materials/${newId}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteMaterial = async (matId: string) => {
    if (draftMaterials.length <= 1) {
      showNotice('Кемінде бір материал қалуы тиіс', 'error');
      setConfirmDeleteMatId(null);
      return;
    }
    setIsSaving(true);
    try {
      if (!isCloudInitialized) {
        const batch = writeBatch(db);
        addBaseSeedToBatch(batch, {
          overrideMaterials: draftMaterials.filter((m) => m.id !== matId),
        });
        await batch.commit();
      } else {
        await deleteDoc(doc(db, 'materials', matId));
      }
      setConfirmDeleteMatId(null);
      showNotice('Материал өшірілді');
    } catch (err) {
      onFirestoreError(err, OperationType.DELETE, `materials/${matId}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSavePricesAndContacts = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCompany = draftSettings.companyName
      .trim()
      .slice(0, MAX_COMPANY_NAME_LEN);
    const cleanPhone = draftSettings.phoneDisplay
      .trim()
      .slice(0, MAX_PHONE_DISPLAY_LEN);
    const cleanWhatsapp = draftSettings.whatsappNumber
      .trim()
      .slice(0, MAX_WHATSAPP_LEN);

    if (!cleanCompany || !cleanPhone || !cleanWhatsapp) {
      showNotice('Барлық байланыс өрістерін толтырыңыз', 'error');
      return;
    }

    if (draftMaterials.some((m) => !m.name.trim())) {
      showNotice('Барлық материалдардың атауы болуы тиіс', 'error');
      return;
    }

    const sanitizedMaterials = draftMaterials.map((mat, idx) => ({
      ...mat,
      name: mat.name.trim().slice(0, MAX_MATERIAL_NAME_LEN),
      description: mat.description.trim().slice(0, MAX_MATERIAL_DESC_LEN),
      pricePerSqm: Math.max(0, Math.min(MAX_PRICE_PER_SQM, mat.pricePerSqm)),
      pricingType: getPricingType(mat),
      sortOrder: typeof mat.sortOrder === 'number' ? mat.sortOrder : idx,
    }));

    const sanitizedSettings: AppSettings = {
      companyName: cleanCompany,
      phoneDisplay: cleanPhone,
      whatsappNumber: cleanWhatsapp,
    };

    setIsSaving(true);
    try {
      const batch = writeBatch(db);
      if (!isCloudInitialized) {
        addBaseSeedToBatch(batch, {
          overrideMaterials: sanitizedMaterials,
          overrideSettings: sanitizedSettings,
        });
      } else {
        sanitizedMaterials.forEach((mat, idx) => {
          batch.set(doc(db, 'materials', mat.id), {
            id: mat.id,
            name: mat.name,
            description: mat.description,
            pricePerSqm: mat.pricePerSqm,
            pricingType: getPricingType(mat),
            isPublic: true,
            sortOrder: typeof mat.sortOrder === 'number' ? mat.sortOrder : idx,
            updatedAt: serverTimestamp(),
          });
        });
        batch.set(doc(db, 'settings', 'public'), {
          companyName: cleanCompany,
          phoneDisplay: cleanPhone,
          whatsappNumber: cleanWhatsapp,
          isPublic: true,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      showNotice('Бағалар мен байланыс деректері сақталды');
    } catch (err) {
      onFirestoreError(err, OperationType.WRITE, 'settings/public');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCategoryName.trim().slice(0, MAX_CATEGORY_NAME_LEN);
    if (!clean) return;
    const newCatId = `cat-${Date.now()}`;
    setIsSaving(true);
    try {
      if (!isCloudInitialized) {
        const batch = writeBatch(db);
        addBaseSeedToBatch(batch);
        batch.set(doc(db, 'categories', newCatId), {
          id: newCatId,
          name: clean,
          isPublic: true,
          sortOrder: categories.length,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      } else {
        await setDoc(doc(db, 'categories', newCatId), {
          id: newCatId,
          name: clean,
          isPublic: true,
          sortOrder: categories.length,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setNewCategoryName('');
      showNotice('Тақырып қосылды');
    } catch (err) {
      onFirestoreError(err, OperationType.CREATE, `categories/${newCatId}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteCategory = async (catId: string) => {
    if (categories.length <= 1) {
      showNotice('Кемінде бір тақырып қалуы тиіс', 'error');
      setConfirmDeleteCatId(null);
      return;
    }
    setIsSaving(true);
    try {
      if (!isCloudInitialized) {
        const batch = writeBatch(db);
        addBaseSeedToBatch(batch);
        batch.delete(doc(db, 'categories', catId));
        await batch.commit();
      } else {
        await deleteDoc(doc(db, 'categories', catId));
      }
      setConfirmDeleteCatId(null);
      showNotice('Тақырып өшірілді');
    } catch (err) {
      onFirestoreError(err, OperationType.DELETE, `categories/${catId}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmReset = async () => {
    setIsSaving(true);
    try {
      const [tplSnap, catSnap, matSnap] = await Promise.all([
        getDocs(query(collection(db, 'templates'), limit(200))),
        getDocs(query(collection(db, 'categories'), limit(100))),
        getDocs(query(collection(db, 'materials'), limit(50))),
      ]);

      const batch = writeBatch(db);
      const defaultTplIds = new Set(DEFAULT_TEMPLATES.map((t) => t.id));
      const defaultCatIds = new Set(DEFAULT_CATEGORIES.map((c) => c.id));
      const defaultMatIds = new Set(DEFAULT_MATERIALS.map((m) => m.id));

      tplSnap.docs.forEach((d) => {
        if (!defaultTplIds.has(d.id)) {
          batch.delete(d.ref);
        }
      });
      catSnap.docs.forEach((d) => {
        if (!defaultCatIds.has(d.id)) {
          batch.delete(d.ref);
        }
      });
      matSnap.docs.forEach((d) => {
        if (!defaultMatIds.has(d.id)) {
          batch.delete(d.ref);
        }
      });

      DEFAULT_CATEGORIES.forEach((cat, idx) => {
        batch.set(doc(db, 'categories', cat.id), {
          id: cat.id,
          name: cat.name,
          isPublic: true,
          sortOrder: idx,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      DEFAULT_MATERIALS.forEach((mat, idx) => {
        batch.set(doc(db, 'materials', mat.id), {
          id: mat.id,
          name: mat.name,
          description: mat.description,
          pricePerSqm: mat.pricePerSqm,
          pricingType: getPricingType(mat),
          isPublic: true,
          sortOrder: idx,
          updatedAt: serverTimestamp(),
        });
      });

      batch.set(doc(db, 'settings', 'public'), {
        companyName: DEFAULT_SETTINGS.companyName,
        phoneDisplay: DEFAULT_SETTINGS.phoneDisplay,
        whatsappNumber: DEFAULT_SETTINGS.whatsappNumber,
        isPublic: true,
        updatedAt: serverTimestamp(),
      });

      const baseTime = Date.now();
      DEFAULT_TEMPLATES.forEach((tpl, idx) => {
        batch.set(doc(db, 'templates', tpl.id), {
          id: tpl.id,
          code: tpl.code,
          title: tpl.title,
          categoryId: tpl.categoryId,
          imageUrl: tpl.imageUrl,
          isPublic: true,
          sortOrder: baseTime - idx,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      await batch.commit();
      onResetFilters();
      resetTemplateForm();
      setConfirmReset(false);
      showNotice('Бастапқы деректер қалпына келтірілді');
    } catch (err) {
      onFirestoreError(err, OperationType.WRITE, 'templates');
    } finally {
      setIsSaving(false);
    }
  };

  // Sign-In or Non-Admin Gate
  if (!currentUser || checkingAdmin || !isAdmin) {
    return (
      <div className="min-h-screen bg-[#f4f5f7] py-8 px-4 flex flex-col items-center justify-center">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-300 shadow-lg p-6 sm:p-8 space-y-5">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-2 text-blue-800 hover:text-blue-950 font-bold cursor-pointer min-h-[44px]"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>Каталогқа оралу</span>
          </button>

          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-800 flex items-center justify-center shrink-0">
              <KeyRound className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900">
                Әкімші панелі
              </h1>
              <p className="text-base text-slate-600">
                Барлық құрылғыларға ортақ басқару
              </p>
            </div>
          </div>

          {checkingAdmin ? (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-300 text-slate-700 font-semibold">
              Рұқсат тексерілуде...
            </div>
          ) : !currentUser ? (
            <div className="space-y-4">
              <p className="text-slate-700">
                Өзгерістер барлық телефондар мен компьютерлерде көрінуі үшін
                әкімші Google аккаунтымен кіріңіз.
              </p>

              {authError && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-300 text-red-900 font-semibold text-base">
                  {authError}
                </div>
              )}

              <button
                type="button"
                disabled={authBusy}
                onClick={handleGoogleSignIn}
                className="w-full min-h-[50px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 text-white font-bold text-base cursor-pointer transition-colors"
              >
                <KeyRound className="w-5 h-5" />
                <span>
                  {authBusy ? 'Кіру орындалуда...' : 'Google арқылы кіру'}
                </span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 space-y-2">
                <div className="flex items-center gap-2 font-extrabold">
                  <ShieldAlert className="w-5 h-5 shrink-0 text-amber-700" />
                  <span>Әкімші құқығы жоқ</span>
                </div>
                <p className="text-sm font-medium">
                  Сіз <span className="font-bold">{currentUser.email}</span>{' '}
                  арқылы кірдіңіз. Басқару үшін әкімші аккаунтымен (
                  <span className="font-bold">{ADMIN_EMAILS.join(', ')}</span>)
                  кіріңіз.
                </p>
              </div>

              <button
                type="button"
                onClick={handleSignOut}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-900 font-bold cursor-pointer transition-colors"
              >
                <LogOut className="w-5 h-5" />
                <span>Басқа аккаунтпен кіру</span>
              </button>
            </div>
          )}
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
              <span>Каталогқа оралу</span>
            </button>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              Әкімші панелі
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {confirmReset ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-amber-950">
                  Барлығын бастапқы күйге қайтару керек пе?
                </span>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleConfirmReset}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:bg-red-400 text-white font-bold cursor-pointer whitespace-nowrap"
                >
                  <Check className="w-4 h-4" />
                  <span>Иә, қалпына келтіру</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-900 font-bold cursor-pointer whitespace-nowrap"
                >
                  <span>Болдырмау</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 font-bold cursor-pointer transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-5 h-5" />
                <span>Бастапқы деректерге қайтару</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 font-bold cursor-pointer transition-colors whitespace-nowrap"
              title={currentUser.email ?? ''}
            >
              <LogOut className="w-4 h-4" />
              <span>Шығу</span>
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 pt-6 space-y-6">
        {!isCloudInitialized && (
          <div className="bg-blue-50 border-2 border-blue-300 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-lg font-extrabold text-blue-950">
                Каталог әлі бұлтқа сақталмаған
              </h2>
              <p className="text-sm font-medium text-blue-900">
                Өзгерістер барлық құрылғыларда бірден көрінуі үшін бастапқы
                деректерді бұлтқа жүктеңіз немесе кез келген өзгерісті сақтаңыз.
              </p>
            </div>
            <button
              type="button"
              disabled={isSaving}
              onClick={handleInitializeCloud}
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 text-white font-bold cursor-pointer shrink-0 whitespace-nowrap"
            >
              <CloudUpload className="w-5 h-5" />
              <span>Бұлтқа жүктеу</span>
            </button>
          </div>
        )}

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
            <span>Үлгілер ({templates.length})</span>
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
            <span>Бағалар және байланыс</span>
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
            <span>Тақырыптар ({categories.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('promos')}
            className={`inline-flex items-center gap-2 min-h-[48px] px-5 py-3 rounded-xl font-bold border-2 cursor-pointer transition-colors whitespace-nowrap ${
              activeTab === 'promos'
                ? 'bg-blue-700 text-white border-blue-700'
                : 'bg-white text-slate-900 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <TicketPercent className="w-5 h-5" />
            <span>
              Промокодтар{pendingPromoCount > 0 ? ` (${pendingPromoCount})` : ''}
            </span>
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
                  {editingId ? 'Үлгіні өңдеу' : 'Жаңа үлгі қосу'}
                </h2>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetTemplateForm}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-900 font-bold cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                    <span>Болдырмау</span>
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
                      Үлгі коды (мысалы: 109):
                    </label>
                    <input
                      id="tpl-code"
                      type="text"
                      maxLength={MAX_CODE_LEN}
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
                      Үлгі атауы:
                    </label>
                    <input
                      id="tpl-title"
                      type="text"
                      maxLength={MAX_TITLE_LEN}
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
                      Тақырыбы:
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
                    Компьютерден сурет жүктеу:
                  </span>
                  <label className="flex flex-col items-center justify-center w-full p-5 rounded-xl border-2 border-dashed border-blue-600 bg-blue-50 hover:bg-blue-100 cursor-pointer transition-colors text-center">
                    <ImagePlus className="w-8 h-8 text-blue-700 mb-1.5" />
                    <span className="font-bold text-blue-950">Файл таңдау</span>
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
                    <div className="bg-white rounded-xl border border-slate-300 p-3 flex flex-col items-center">
                      <span className="text-sm font-semibold text-slate-700 mb-1.5">
                        Алдын ала қарау:
                      </span>
                      <img
                        src={tplImageUrl}
                        alt="Үлгіні алдын ала қарау"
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
                disabled={isSaving}
                className="inline-flex items-center gap-2 min-h-[52px] px-6 py-3.5 rounded-xl bg-green-700 hover:bg-green-800 disabled:bg-green-400 text-white font-extrabold cursor-pointer transition-colors"
              >
                <Save className="w-5 h-5" />
                <span>
                  {isSaving
                    ? 'Сақталуда...'
                    : editingId
                      ? 'Өзгерістерді сақтау'
                      : 'Каталогқа қосу'}
                </span>
              </button>
            </form>

            {/* Existing Templates List */}
            <div className="space-y-4">
              <h3 className="text-xl font-extrabold text-slate-900">
                Барлық үлгілер ({templates.length})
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
                        <div className="bg-white p-2.5 border-b border-slate-200 h-44 flex items-center justify-center">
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
                              disabled={isSaving}
                              onClick={() => handleDeleteTemplate(item.id)}
                              className="flex-1 min-h-[44px] py-2 px-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold cursor-pointer"
                            >
                              Растау
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteTplId(null)}
                              className="min-h-[44px] py-2 px-3.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-900 font-bold cursor-pointer"
                            >
                              Болдырмау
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
                              <span>Өңдеу</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteTplId(item.id)}
                              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] py-2 px-3.5 rounded-xl bg-red-100 hover:bg-red-200 text-red-900 font-bold cursor-pointer transition-colors"
                              title="Үлгіні өшіру"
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
          <div className="space-y-6">
            {/* Add New Material Form */}
            <div className="bg-white rounded-2xl border border-slate-300 p-5 sm:p-6 space-y-4 shadow-sm">
              <h2 className="text-xl font-extrabold text-slate-900">
                Жаңа материал қосу
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="new-mat-name"
                    className="block font-bold text-slate-900 mb-1.5"
                  >
                    Материал атауы:
                  </label>
                  <input
                    id="new-mat-name"
                    type="text"
                    maxLength={MAX_MATERIAL_NAME_LEN}
                    value={newMatName}
                    onChange={(e) => setNewMatName(e.target.value)}
                    placeholder="Мысалы: ПВХ 5 мм немесе Жапсырма"
                    className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border-2 border-slate-400 bg-white text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                </div>

                <div>
                  <label
                    htmlFor="new-mat-desc"
                    className="block font-bold text-slate-900 mb-1.5"
                  >
                    Қысқаша сипаттамасы (қалауыңыз бойынша):
                  </label>
                  <input
                    id="new-mat-desc"
                    type="text"
                    maxLength={MAX_MATERIAL_DESC_LEN}
                    value={newMatDesc}
                    onChange={(e) => setNewMatDesc(e.target.value)}
                    placeholder="Мысалы: Қатты пластик негіз"
                    className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border-2 border-slate-400 bg-white text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
                <div>
                  <span className="block font-bold text-slate-900 mb-1.5">
                    Баға есептеу түрі:
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(['sqm', 'piece', 'fixed'] as PricingType[]).map((mode) => {
                      const active = newMatPricingType === mode;
                      return (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setNewMatPricingType(mode)}
                          className={`min-h-[48px] px-3 py-2 rounded-xl font-bold border-2 text-sm sm:text-base cursor-pointer transition-colors ${
                            active
                              ? 'bg-blue-700 text-white border-blue-700'
                              : 'bg-slate-50 text-slate-900 border-slate-300 hover:bg-slate-200'
                          }`}
                        >
                          {getPricingTypeLabel(mode)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="new-mat-price"
                    className="block font-bold text-slate-900 mb-1.5"
                  >
                    Бағасы ({getPricingUnitSuffix(newMatPricingType)}):
                  </label>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="flex items-center gap-2 flex-1">
                      <input
                        id="new-mat-price"
                        type="number"
                        min={0}
                        max={MAX_PRICE_PER_SQM}
                        step={100}
                        value={newMatPrice}
                        onChange={(e) => setNewMatPrice(e.target.value)}
                        className="w-full min-h-[48px] px-4 py-2 rounded-xl border-2 border-slate-400 bg-white text-slate-900 font-extrabold tabular-nums focus:outline-none focus:border-blue-700"
                      />
                      <span className="font-bold text-slate-800 shrink-0">
                        {getPricingUnitSuffix(newMatPricingType)}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={handleAddMaterial}
                      className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 text-white font-bold cursor-pointer transition-colors shrink-0 whitespace-nowrap"
                    >
                      <Plus className="w-5 h-5" />
                      <span>Материал қосу</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Existing Materials + Contacts Form */}
            <form
              onSubmit={handleSavePricesAndContacts}
              className="bg-white rounded-2xl border border-slate-300 p-5 sm:p-6 space-y-6 shadow-sm"
            >
              <div>
                <h2 className="text-xl font-extrabold text-slate-900 mb-4">
                  Материалдар және бағалар ({draftMaterials.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {draftMaterials.map((mat) => {
                    const matType = getPricingType(mat);
                    const isConfirmingDel = confirmDeleteMatId === mat.id;
                    return (
                      <div
                        key={mat.id}
                        className="p-4 rounded-xl border border-slate-300 bg-[#f4f5f7] space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 space-y-2">
                            <input
                              type="text"
                              maxLength={MAX_MATERIAL_NAME_LEN}
                              value={mat.name}
                              onChange={(e) =>
                                handleMaterialFieldChange(mat.id, {
                                  name: e.target.value,
                                })
                              }
                              aria-label="Материал атауы"
                              className="w-full min-h-[44px] px-3 py-1.5 rounded-lg border border-slate-400 bg-white text-slate-900 font-extrabold focus:outline-none focus:border-blue-700"
                            />
                            <input
                              type="text"
                              maxLength={MAX_MATERIAL_DESC_LEN}
                              value={mat.description}
                              onChange={(e) =>
                                handleMaterialFieldChange(mat.id, {
                                  description: e.target.value,
                                })
                              }
                              placeholder="Сипаттамасы..."
                              aria-label="Материал сипаттамасы"
                              className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm focus:outline-none focus:border-blue-700"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-1.5">
                          {(['sqm', 'piece', 'fixed'] as PricingType[]).map(
                            (mode) => {
                              const active = matType === mode;
                              return (
                                <button
                                  key={mode}
                                  type="button"
                                  onClick={() =>
                                    handleMaterialFieldChange(mat.id, {
                                      pricingType: mode,
                                    })
                                  }
                                  className={`min-h-[40px] px-2 py-1.5 rounded-lg font-bold border text-xs sm:text-sm cursor-pointer transition-colors ${
                                    active
                                      ? 'bg-blue-700 text-white border-blue-700'
                                      : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
                                  }`}
                                >
                                  {getPricingTypeLabel(mode)}
                                </button>
                              );
                            }
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <div className="flex items-center gap-2 flex-1 min-w-[180px]">
                            <input
                              id={`price-${mat.id}`}
                              type="number"
                              min={0}
                              max={MAX_PRICE_PER_SQM}
                              step={100}
                              value={mat.pricePerSqm}
                              onChange={(e) => {
                                const val = parseInt(e.target.value, 10);
                                handleMaterialFieldChange(mat.id, {
                                  pricePerSqm: Number.isNaN(val)
                                    ? 0
                                    : Math.max(
                                        0,
                                        Math.min(MAX_PRICE_PER_SQM, val)
                                      ),
                                });
                              }}
                              className="w-full min-h-[44px] px-3 py-2 rounded-xl border-2 border-slate-400 bg-white text-slate-900 font-extrabold tabular-nums focus:outline-none focus:border-blue-700"
                            />
                            <span className="font-bold text-slate-800 text-sm shrink-0">
                              {getPricingUnitSuffix(matType)}
                            </span>
                          </div>

                          {isConfirmingDel ? (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => handleDeleteMaterial(mat.id)}
                                className="min-h-[44px] px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm cursor-pointer"
                              >
                                Растау
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteMatId(null)}
                                className="min-h-[44px] px-3 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-900 font-bold text-sm cursor-pointer"
                              >
                                Болдырмау
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteMatId(mat.id)}
                              className="inline-flex items-center gap-1 min-h-[44px] px-3 py-2 rounded-xl bg-red-100 hover:bg-red-200 text-red-900 font-bold text-sm cursor-pointer transition-colors shrink-0"
                              title="Материалды өшіру"
                            >
                              <Trash2 className="w-4 h-4" />
                              <span>Өшіру</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

            <div className="border-t border-slate-200 pt-6 space-y-4">
              <h2 className="text-xl font-extrabold text-slate-900">
                Типография және WhatsApp нөмірі
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="setting-company"
                    className="block font-bold text-slate-900 mb-1.5"
                  >
                    Типография атауы:
                  </label>
                  <input
                    id="setting-company"
                    type="text"
                    maxLength={MAX_COMPANY_NAME_LEN}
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
                    maxLength={MAX_PHONE_DISPLAY_LEN}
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
                    WhatsApp нөмірі (тек цифрмен, мысалы 77059829273):
                  </label>
                  <input
                    id="setting-whatsapp"
                    type="text"
                    maxLength={MAX_WHATSAPP_LEN}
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
              </div>
            </div>

            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 min-h-[52px] px-7 py-3.5 rounded-xl bg-green-700 hover:bg-green-800 disabled:bg-green-400 text-white font-extrabold text-lg cursor-pointer transition-colors"
            >
              <Save className="w-5 h-5" />
              <span>
                {isSaving ? 'Сақталуда...' : 'Баптаулар мен бағаларды сақтау'}
              </span>
            </button>
          </form>
          </div>
        )}

        {/* TAB 3: CATEGORIES */}
        {activeTab === 'categories' && (
          <div className="bg-white rounded-2xl border border-slate-300 p-5 sm:p-6 space-y-6 shadow-sm">
            <form onSubmit={handleAddCategory} className="space-y-3">
              <h2 className="text-xl font-extrabold text-slate-900">
                Жаңа тақырып қосу
              </h2>
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  maxLength={MAX_CATEGORY_NAME_LEN}
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="Мысалы: Соңғы қоңырау"
                  className="flex-1 min-h-[48px] px-4 py-2.5 rounded-xl border-2 border-slate-400 bg-white text-slate-900 focus:outline-none focus:border-blue-700"
                />
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 text-white font-bold cursor-pointer transition-colors shrink-0 whitespace-nowrap"
                >
                  <FolderPlus className="w-5 h-5" />
                  <span>Қосу</span>
                </button>
              </div>
            </form>

            <div className="border-t border-slate-200 pt-5 space-y-3">
              <h3 className="text-xl font-extrabold text-slate-900">
                Ағымдағы тақырыптар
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
                          Үлгі саны: {count}
                        </div>
                      </div>
                      {isConfirming ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => handleDeleteCategory(cat.id)}
                            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold text-sm cursor-pointer"
                          >
                            Иә
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteCatId(null)}
                            className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-900 font-bold text-sm cursor-pointer"
                          >
                            Жоқ
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCatId(cat.id)}
                          className="inline-flex items-center gap-1 min-h-[40px] px-3 py-2 rounded-xl bg-red-100 hover:bg-red-200 text-red-900 font-bold cursor-pointer transition-colors shrink-0"
                          title="Тақырыпты өшіру"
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
        {/* TAB 4: PROMO CODES & CASHBACK ORDERS */}
        {activeTab === 'promos' && (
          <AdminPromoTab
            onShowNotice={showNotice}
            onFirestoreError={onFirestoreError}
            onPendingCountChange={setPendingPromoCount}
          />
        )}
      </div>
    </div>
  );
};
