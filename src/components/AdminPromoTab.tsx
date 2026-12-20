import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ExternalLink,
  Plus,
  Save,
  Tag,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, OperationType } from '../firebase';
import {
  PricingType,
  PromoCode,
  PromoOrder,
  PromoOrderStatus,
} from '../types';
import {
  calculateCashbackAmount,
  DEFAULT_CASHBACK_PERCENT,
  DEFAULT_PROMO_CODE,
  isValidPromoCodeFormat,
  MAX_PROMO_CASHBACK_BALANCE,
  MAX_PROMO_CODE_LEN,
  MAX_PROMO_PERCENT,
  normalizePromoCodeInput,
} from '../utils/promo';

interface AdminPromoTabProps {
  onShowNotice: (text: string, type?: 'success' | 'error') => void;
  onFirestoreError: (
    error: unknown,
    operationType: OperationType,
    path: string | null
  ) => void;
  onPendingCountChange?: (count: number) => void;
}

type OrderFilter = 'all' | PromoOrderStatus;

function formatMoney(val: number): string {
  return Math.round(val).toLocaleString('ru-RU') + ' ₸';
}

function formatDateTime(ms: number): string {
  if (!ms) return '';
  try {
    return new Date(ms).toLocaleString('kk-KZ', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return new Date(ms).toLocaleString();
  }
}

export const AdminPromoTab: React.FC<AdminPromoTabProps> = ({
  onShowNotice,
  onFirestoreError,
  onPendingCountChange,
}) => {
  const onFirestoreErrorRef = useRef(onFirestoreError);
  useEffect(() => {
    onFirestoreErrorRef.current = onFirestoreError;
  }, [onFirestoreError]);

  const [promoCodes, setPromoCodes] = useState<PromoCode[]>([]);
  const [promoOrders, setPromoOrders] = useState<PromoOrder[]>([]);
  const [loadingCodes, setLoadingCodes] = useState(true);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [busy, setBusy] = useState(false);

  // Add promo code form state
  const [newCode, setNewCode] = useState('');
  const [newPercent, setNewPercent] = useState(
    String(DEFAULT_CASHBACK_PERCENT)
  );
  const [newInitialBalance, setNewInitialBalance] = useState('0');

  // Draft edits per promo code
  const [draftBalances, setDraftBalances] = useState<Record<string, string>>(
    {}
  );
  const [draftPercents, setDraftPercents] = useState<Record<string, string>>(
    {}
  );
  const [confirmDeleteCode, setConfirmDeleteCode] = useState<string | null>(
    null
  );

  // Order filters & confirmations
  const [orderFilter, setOrderFilter] = useState<OrderFilter>('all');
  const [confirmRejectOrderId, setConfirmRejectOrderId] = useState<
    string | null
  >(null);
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<
    string | null
  >(null);

  useEffect(() => {
    const qCodes = query(collection(db, 'promoCodes'), limit(100));
    const unsubCodes = onSnapshot(
      qCodes,
      (snap) => {
        const items: PromoCode[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            code: String(data.code ?? d.id),
            cashbackPercent: Number(data.cashbackPercent ?? DEFAULT_CASHBACK_PERCENT),
            totalCashback: Number(data.totalCashback ?? 0),
            confirmedOrdersCount: Number(data.confirmedOrdersCount ?? 0),
            isActive: data.isActive === true,
            createdAt: data.createdAt?.toMillis?.() ?? 0,
            updatedAt: data.updatedAt?.toMillis?.() ?? 0,
          };
        });
        items.sort((a, b) => a.code.localeCompare(b.code));
        setPromoCodes(items);
        setDraftBalances((prev) => {
          const next: Record<string, string> = { ...prev };
          items.forEach((it) => {
            next[it.code] = String(it.totalCashback);
          });
          return next;
        });
        setDraftPercents((prev) => {
          const next: Record<string, string> = { ...prev };
          items.forEach((it) => {
            next[it.code] = String(it.cashbackPercent);
          });
          return next;
        });
        setLoadingCodes(false);
      },
      (err) => {
        setLoadingCodes(false);
        onFirestoreErrorRef.current(err, OperationType.LIST, 'promoCodes');
      }
    );

    const qOrders = query(
      collection(db, 'promoOrders'),
      orderBy('createdAt', 'desc'),
      limit(150)
    );
    const unsubOrders = onSnapshot(
      qOrders,
      (snap) => {
        const items: PromoOrder[] = snap.docs.map((d) => {
          const data = d.data();
          const pType: PricingType =
            data.pricingType === 'piece' || data.pricingType === 'fixed'
              ? data.pricingType
              : 'sqm';
          const status: PromoOrderStatus =
            data.status === 'confirmed' || data.status === 'rejected'
              ? data.status
              : 'pending';
          return {
            id: String(data.id ?? d.id),
            promoCode: String(data.promoCode ?? ''),
            orderType: data.orderType === 'custom' ? 'custom' : 'template',
            itemCode: String(data.itemCode ?? ''),
            itemTitle: String(data.itemTitle ?? ''),
            materialName: String(data.materialName ?? ''),
            pricingType: pType,
            widthCm: Number(data.widthCm ?? 0),
            heightCm: Number(data.heightCm ?? 0),
            quantity: Number(data.quantity ?? 1),
            totalPrice: Number(data.totalPrice ?? 0),
            cashbackPercent: Number(data.cashbackPercent ?? 0),
            cashbackAmount: Number(data.cashbackAmount ?? 0),
            status,
            customerContact: String(data.customerContact ?? ''),
            fileLink: String(data.fileLink ?? ''),
            designUploadId: String(data.designUploadId ?? ''),
            createdAtMs: data.createdAt?.toMillis?.() ?? 0,
            confirmedAtMs: data.confirmedAt?.toMillis?.() ?? undefined,
          };
        });
        setPromoOrders(items);
        setLoadingOrders(false);
      },
      (err) => {
        setLoadingOrders(false);
        onFirestoreErrorRef.current(err, OperationType.LIST, 'promoOrders');
      }
    );

    return () => {
      unsubCodes();
      unsubOrders();
    };
  }, []);

  const pendingCount = useMemo(
    () => promoOrders.filter((o) => o.status === 'pending').length,
    [promoOrders]
  );

  useEffect(() => {
    onPendingCountChange?.(pendingCount);
  }, [pendingCount, onPendingCountChange]);

  const totalBalanceAll = useMemo(
    () => promoCodes.reduce((sum, c) => sum + c.totalCashback, 0),
    [promoCodes]
  );

  const hasDefaultAsanov = promoCodes.some(
    (c) => c.code === DEFAULT_PROMO_CODE
  );

  const promoMap = useMemo(() => {
    const map = new Map<string, PromoCode>();
    promoCodes.forEach((c) => map.set(c.code, c));
    return map;
  }, [promoCodes]);

  const filteredOrders = useMemo(() => {
    if (orderFilter === 'all') return promoOrders;
    return promoOrders.filter((o) => o.status === orderFilter);
  }, [orderFilter, promoOrders]);

  const createPromoCodeInCloud = async (
    code: string,
    cashbackPercent: number,
    initialBalance: number
  ) => {
    const safeCode = normalizePromoCodeInput(code);
    if (!isValidPromoCodeFormat(safeCode)) {
      onShowNotice(
        'Промокод 2–32 таңбадан тұруы тиіс (тек үлкен латын әріптері мен цифрлар)',
        'error'
      );
      return false;
    }
    if (promoCodes.some((c) => c.code === safeCode)) {
      onShowNotice(`${safeCode} промокоды бұрыннан бар`, 'error');
      return false;
    }

    const safePercent = Math.max(
      0,
      Math.min(
        MAX_PROMO_PERCENT,
        Number.isFinite(cashbackPercent)
          ? cashbackPercent
          : DEFAULT_CASHBACK_PERCENT
      )
    );
    const safeBalance = Math.max(
      0,
      Math.min(
        MAX_PROMO_CASHBACK_BALANCE,
        Number.isFinite(initialBalance) ? Math.round(initialBalance) : 0
      )
    );

    setBusy(true);
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'promoCodes', safeCode), {
        code: safeCode,
        cashbackPercent: safePercent,
        totalCashback: safeBalance,
        confirmedOrdersCount: 0,
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'activePromoCodes', safeCode), {
        code: safeCode,
        isActive: true,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      onShowNotice(`${safeCode} промокоды қосылды`);
      return true;
    } catch (err) {
      onFirestoreError(err, OperationType.CREATE, `promoCodes/${safeCode}`);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleAddPromoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await createPromoCodeInCloud(
      newCode,
      Number(newPercent),
      Number(newInitialBalance)
    );
    if (ok) {
      setNewCode('');
      setNewPercent(String(DEFAULT_CASHBACK_PERCENT));
      setNewInitialBalance('0');
    }
  };

  const handleSavePromoChanges = async (item: PromoCode) => {
    const rawBal = parseInt(draftBalances[item.code] ?? '0', 10);
    const rawPct = parseFloat(draftPercents[item.code] ?? '3');
    const safeBal = Number.isNaN(rawBal)
      ? 0
      : Math.max(0, Math.min(MAX_PROMO_CASHBACK_BALANCE, rawBal));
    const safePct = Number.isNaN(rawPct)
      ? DEFAULT_CASHBACK_PERCENT
      : Math.max(0, Math.min(MAX_PROMO_PERCENT, rawPct));

    setBusy(true);
    try {
      await updateDoc(doc(db, 'promoCodes', item.code), {
        totalCashback: safeBal,
        cashbackPercent: safePct,
        updatedAt: serverTimestamp(),
      });
      onShowNotice(`${item.code} кэшбэк деректері сақталды`);
    } catch (err) {
      onFirestoreError(err, OperationType.UPDATE, `promoCodes/${item.code}`);
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePromoActive = async (item: PromoCode) => {
    const nextActive = !item.isActive;
    setBusy(true);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'promoCodes', item.code), {
        isActive: nextActive,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'activePromoCodes', item.code), {
        code: item.code,
        isActive: nextActive,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      onShowNotice(
        nextActive
          ? `${item.code} промокоды белсенді етілді`
          : `${item.code} промокоды уақытша өшірілді`
      );
    } catch (err) {
      onFirestoreError(err, OperationType.UPDATE, `promoCodes/${item.code}`);
    } finally {
      setBusy(false);
    }
  };

  const handleDeletePromoCode = async (code: string) => {
    setBusy(true);
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'promoCodes', code));
      batch.delete(doc(db, 'activePromoCodes', code));
      await batch.commit();
      setConfirmDeleteCode(null);
      onShowNotice(`${code} промокоды өшірілді`);
    } catch (err) {
      onFirestoreError(err, OperationType.DELETE, `promoCodes/${code}`);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmOrder = async (order: PromoOrder) => {
    if (order.status !== 'pending') return;
    setBusy(true);
    try {
      let earned = 0;
      let appliedPercent = DEFAULT_CASHBACK_PERCENT;

      await runTransaction(db, async (tx) => {
        const orderRef = doc(db, 'promoOrders', order.id);
        const promoRef = doc(db, 'promoCodes', order.promoCode);
        const [orderSnap, promoSnap] = await Promise.all([
          tx.get(orderRef),
          tx.get(promoRef),
        ]);

        if (!orderSnap.exists()) {
          throw new Error('ORDER_NOT_FOUND');
        }
        if (orderSnap.data().status !== 'pending') {
          throw new Error('ORDER_ALREADY_PROCESSED');
        }
        if (!promoSnap.exists()) {
          throw new Error('PROMO_NOT_FOUND');
        }

        const promoData = promoSnap.data();
        const percent = Number(
          promoData.cashbackPercent ?? DEFAULT_CASHBACK_PERCENT
        );
        const currentBalance = Number(promoData.totalCashback ?? 0);
        const currentCount = Number(promoData.confirmedOrdersCount ?? 0);

        appliedPercent = Math.max(0, Math.min(MAX_PROMO_PERCENT, percent));
        earned = calculateCashbackAmount(order.totalPrice, appliedPercent);

        const nextBalance = Math.min(
          MAX_PROMO_CASHBACK_BALANCE,
          Math.max(0, currentBalance + earned)
        );

        tx.update(orderRef, {
          status: 'confirmed',
          cashbackPercent: appliedPercent,
          cashbackAmount: earned,
          confirmedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        tx.update(promoRef, {
          totalCashback: nextBalance,
          confirmedOrdersCount: currentCount + 1,
          updatedAt: serverTimestamp(),
        });
      });

      onShowNotice(
        `Тапсырыс расталды! ${order.promoCode} балансына +${formatMoney(earned)} (${appliedPercent}%) кэшбэк қосылды`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'PROMO_NOT_FOUND') {
        onShowNotice(
          `${order.promoCode} промокоды базада табылмады. Алдымен қайта қосыңыз.`,
          'error'
        );
      } else if (msg === 'ORDER_ALREADY_PROCESSED') {
        onShowNotice('Бұл тапсырыс бұрын өңделген', 'error');
      } else if (msg === 'ORDER_NOT_FOUND') {
        onShowNotice('Тапсырыс табылмады', 'error');
      } else {
        onFirestoreError(err, OperationType.UPDATE, `promoOrders/${order.id}`);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRejectOrder = async (orderId: string) => {
    setBusy(true);
    try {
      await updateDoc(doc(db, 'promoOrders', orderId), {
        status: 'rejected',
        updatedAt: serverTimestamp(),
      });
      setConfirmRejectOrderId(null);
      onShowNotice('Тапсырыс қабылданбады (кэшбэк есептелмеді)');
    } catch (err) {
      onFirestoreError(err, OperationType.UPDATE, `promoOrders/${orderId}`);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    setBusy(true);
    try {
      await deleteDoc(doc(db, 'promoOrders', orderId));
      setConfirmDeleteOrderId(null);
      onShowNotice('Тапсырыс тізімнен өшірілді');
    } catch (err) {
      onFirestoreError(err, OperationType.DELETE, `promoOrders/${orderId}`);
    } finally {
      setBusy(false);
    }
  };

  const buildCustomDesignLink = (order: PromoOrder) => {
    if (!order.designUploadId || typeof window === 'undefined') return '';
    const params = new URLSearchParams();
    params.set('design', order.designUploadId);
    params.set('mat', order.materialName);
    params.set('w', String(order.widthCm));
    params.set('h', String(order.heightCm));
    params.set('price', String(order.totalPrice));
    if (order.fileLink) {
      params.set('link', order.fileLink);
    }
    return `${window.location.origin}${window.location.pathname}?${params.toString()}`;
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-300 p-5 shadow-sm">
          <div className="text-sm font-bold text-slate-600">
            Барлық промокод саны
          </div>
          <div className="text-3xl font-extrabold text-slate-900 mt-1 tabular-nums">
            {promoCodes.length}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-300 p-5 shadow-sm">
          <div className="text-sm font-bold text-slate-600">
            Растауды күтіп тұрған тапсырыстар
          </div>
          <div className="text-3xl font-extrabold text-amber-700 mt-1 tabular-nums">
            {pendingCount}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-300 p-5 shadow-sm">
          <div className="text-sm font-bold text-slate-600">
            Жалпы жинақталған кэшбэк
          </div>
          <div className="text-3xl font-extrabold text-emerald-800 mt-1 tabular-nums">
            {formatMoney(totalBalanceAll)}
          </div>
        </div>
      </div>

      {/* Quick setup banner for default ASANOV code */}
      {!loadingCodes && !hasDefaultAsanov && (
        <div className="bg-blue-50 border-2 border-blue-300 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-extrabold text-blue-950">
              Бастапқы <span className="font-mono">{DEFAULT_PROMO_CODE}</span>{' '}
              промокоды әлі қосылмаған
            </h2>
            <p className="text-sm font-medium text-blue-900">
              Тұтынушылар тапсырыс кезінде{' '}
              <span className="font-mono font-bold">{DEFAULT_PROMO_CODE}</span>{' '}
              промокодын қолдануы үшін оны базаға қосыңыз (әдепкі кэшбэк —{' '}
              {DEFAULT_CASHBACK_PERCENT}%).
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void createPromoCodeInCloud(
                DEFAULT_PROMO_CODE,
                DEFAULT_CASHBACK_PERCENT,
                0
              )
            }
            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 text-white font-bold cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Plus className="w-5 h-5" />
            <span>
              {DEFAULT_PROMO_CODE} қосу ({DEFAULT_CASHBACK_PERCENT}%)
            </span>
          </button>
        </div>
      )}

      {/* Add New Promo Code */}
      <form
        onSubmit={(e) => void handleAddPromoSubmit(e)}
        className="bg-white rounded-2xl border border-slate-300 p-5 sm:p-6 space-y-4 shadow-sm"
      >
        <h2 className="text-xl font-extrabold text-slate-900">
          Жаңа промокод қосу
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div>
            <label
              htmlFor="new-promo-code"
              className="block font-bold text-slate-900 mb-1.5"
            >
              Промокод (тек үлкен әріп):
            </label>
            <input
              id="new-promo-code"
              type="text"
              autoCapitalize="characters"
              maxLength={MAX_PROMO_CODE_LEN}
              value={newCode}
              onChange={(e) => setNewCode(normalizePromoCodeInput(e.target.value))}
              placeholder={DEFAULT_PROMO_CODE}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border-2 border-slate-400 bg-white text-slate-900 font-mono font-extrabold uppercase tracking-wider focus:outline-none focus:border-blue-700"
            />
          </div>

          <div>
            <label
              htmlFor="new-promo-percent"
              className="block font-bold text-slate-900 mb-1.5"
            >
              Кэшбэк мөлшерлемесі (%):
            </label>
            <input
              id="new-promo-percent"
              type="number"
              min={0}
              max={MAX_PROMO_PERCENT}
              step={0.5}
              value={newPercent}
              onChange={(e) => setNewPercent(e.target.value)}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border-2 border-slate-400 bg-white text-slate-900 font-extrabold tabular-nums focus:outline-none focus:border-blue-700"
            />
          </div>

          <div>
            <label
              htmlFor="new-promo-balance"
              className="block font-bold text-slate-900 mb-1.5"
            >
              Бастапқы кэшбэк (₸):
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                id="new-promo-balance"
                type="number"
                min={0}
                max={MAX_PROMO_CASHBACK_BALANCE}
                step={100}
                value={newInitialBalance}
                onChange={(e) => setNewInitialBalance(e.target.value)}
                className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border-2 border-slate-400 bg-white text-slate-900 font-extrabold tabular-nums focus:outline-none focus:border-blue-700"
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 text-white font-bold cursor-pointer transition-colors shrink-0 whitespace-nowrap"
              >
                <Plus className="w-5 h-5" />
                <span>Қосу</span>
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Promo Codes List */}
      <section className="bg-white rounded-2xl border border-slate-300 p-5 sm:p-6 space-y-4 shadow-sm">
        <h2 className="text-xl font-extrabold text-slate-900">
          Промокодтар базасы ({promoCodes.length})
        </h2>

        {loadingCodes ? (
          <p className="text-slate-600 font-semibold">Жүктелуде...</p>
        ) : promoCodes.length === 0 ? (
          <p className="text-slate-600 font-semibold">
            Әзірге промокодтар жоқ. Жоғарыдағы форма арқылы қосыңыз.
          </p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {promoCodes.map((item) => {
              const isConfirmingDel = confirmDeleteCode === item.code;
              return (
                <div
                  key={item.code}
                  className="p-4 sm:p-5 rounded-xl border border-slate-300 bg-[#f4f5f7] space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <Tag className="w-5 h-5 text-blue-700 shrink-0" />
                      <span className="font-mono text-xl font-extrabold text-slate-900 tracking-wide">
                        {item.code}
                      </span>
                      <span
                        className={`text-xs font-extrabold px-2.5 py-1 rounded-lg ${
                          item.isActive
                            ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                            : 'bg-slate-200 text-slate-700 border border-slate-300'
                        }`}
                      >
                        {item.isActive ? 'Белсенді' : 'Өшірілген'}
                      </span>
                    </div>
                    <span className="text-sm font-bold text-slate-600 tabular-nums">
                      Расталған тапсырыстар: {item.confirmedOrdersCount}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor={`promo-bal-${item.code}`}
                        className="block text-sm font-bold text-slate-800 mb-1"
                      >
                        Жинақталған кэшбэк (₸):
                      </label>
                      <input
                        id={`promo-bal-${item.code}`}
                        type="number"
                        min={0}
                        max={MAX_PROMO_CASHBACK_BALANCE}
                        step={10}
                        value={draftBalances[item.code] ?? String(item.totalCashback)}
                        onChange={(e) =>
                          setDraftBalances((prev) => ({
                            ...prev,
                            [item.code]: e.target.value,
                          }))
                        }
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl border-2 border-slate-400 bg-white text-slate-900 font-extrabold text-lg tabular-nums focus:outline-none focus:border-blue-700"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`promo-pct-${item.code}`}
                        className="block text-sm font-bold text-slate-800 mb-1"
                      >
                        Кэшбэк мөлшері (%):
                      </label>
                      <input
                        id={`promo-pct-${item.code}`}
                        type="number"
                        min={0}
                        max={MAX_PROMO_PERCENT}
                        step={0.5}
                        value={
                          draftPercents[item.code] ?? String(item.cashbackPercent)
                        }
                        onChange={(e) =>
                          setDraftPercents((prev) => ({
                            ...prev,
                            [item.code]: e.target.value,
                          }))
                        }
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl border-2 border-slate-400 bg-white text-slate-900 font-extrabold text-lg tabular-nums focus:outline-none focus:border-blue-700"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSavePromoChanges(item)}
                      className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl bg-green-700 hover:bg-green-800 disabled:bg-green-400 text-white font-bold text-sm cursor-pointer transition-colors"
                    >
                      <Save className="w-4 h-4" />
                      <span>Сақтау</span>
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleTogglePromoActive(item)}
                      className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl bg-white hover:bg-slate-200 text-slate-900 border border-slate-300 font-bold text-sm cursor-pointer transition-colors"
                    >
                      <span>{item.isActive ? 'Өшіру' : 'Іске қосу'}</span>
                    </button>

                    {isConfirmingDel ? (
                      <div className="flex items-center gap-1.5 ml-auto">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleDeletePromoCode(item.code)}
                          className="min-h-[42px] px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm cursor-pointer"
                        >
                          Растау
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCode(null)}
                          className="min-h-[42px] px-3 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-900 font-bold text-sm cursor-pointer"
                        >
                          Болдырмау
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteCode(item.code)}
                        className="inline-flex items-center gap-1 min-h-[42px] px-3 py-2 rounded-xl bg-red-100 hover:bg-red-200 text-red-900 font-bold text-sm cursor-pointer ml-auto transition-colors"
                        title="Промокодты өшіру"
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
        )}
      </section>

      {/* Promo Orders List */}
      <section className="bg-white rounded-2xl border border-slate-300 p-5 sm:p-6 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-extrabold text-slate-900">
            Промокодпен түскен тапсырыстар ({promoOrders.length})
          </h2>

          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'all', label: 'Барлығы' },
                { id: 'pending', label: `Күтуде (${pendingCount})` },
                { id: 'confirmed', label: 'Расталған' },
                { id: 'rejected', label: 'Қабылданбады' },
              ] as Array<{ id: OrderFilter; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setOrderFilter(tab.id)}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-xl font-bold text-sm border cursor-pointer transition-colors ${
                  orderFilter === tab.id
                    ? 'bg-blue-700 text-white border-blue-700'
                    : 'bg-slate-50 text-slate-800 border-slate-300 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loadingOrders ? (
          <p className="text-slate-600 font-semibold">Жүктелуде...</p>
        ) : filteredOrders.length === 0 ? (
          <p className="text-slate-600 font-semibold">
            Бұл тізімде промокодпен түскен тапсырыстар жоқ.
          </p>
        ) : (
          <div className="space-y-3">
            {filteredOrders.map((order) => {
              const promoInfo = promoMap.get(order.promoCode);
              const previewPercent =
                promoInfo?.cashbackPercent ?? DEFAULT_CASHBACK_PERCENT;
              const previewCashback = calculateCashbackAmount(
                order.totalPrice,
                previewPercent
              );
              const customDesignUrl = buildCustomDesignLink(order);
              const isRejectConfirm = confirmRejectOrderId === order.id;
              const isDeleteConfirm = confirmDeleteOrderId === order.id;

              return (
                <div
                  key={order.id}
                  className={`p-4 sm:p-5 rounded-xl border space-y-3 ${
                    order.status === 'confirmed'
                      ? 'bg-emerald-50/60 border-emerald-300'
                      : order.status === 'rejected'
                        ? 'bg-slate-100 border-slate-300 opacity-85'
                        : 'bg-white border-slate-300 shadow-sm'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-extrabold text-base px-2.5 py-1 rounded-lg bg-blue-100 text-blue-900 border border-blue-300">
                        {order.promoCode}
                      </span>
                      <span
                        className={`text-xs font-extrabold px-2.5 py-1 rounded-lg ${
                          order.status === 'confirmed'
                            ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                            : order.status === 'rejected'
                              ? 'bg-red-100 text-red-900 border border-red-300'
                              : 'bg-amber-100 text-amber-950 border border-amber-300'
                        }`}
                      >
                        {order.status === 'confirmed'
                          ? 'Расталды'
                          : order.status === 'rejected'
                            ? 'Қабылданбады'
                            : 'Күтуде'}
                      </span>
                      <span className="text-sm font-semibold text-slate-600">
                        {formatDateTime(order.createdAtMs)}
                      </span>
                    </div>

                    <div className="text-right tabular-nums">
                      <div className="text-xl font-extrabold text-slate-900">
                        {formatMoney(order.totalPrice)}
                      </div>
                      {order.status === 'confirmed' ? (
                        <div className="text-sm font-bold text-emerald-800">
                          Кэшбэк: +{formatMoney(order.cashbackAmount)} (
                          {order.cashbackPercent}%)
                        </div>
                      ) : order.status === 'pending' ? (
                        <div className="text-sm font-bold text-blue-800">
                          Растау сомасы: +{formatMoney(previewCashback)} (
                          {previewPercent}%)
                        </div>
                      ) : (
                        <div className="text-sm font-semibold text-slate-600">
                          Кэшбэк есептелмеді
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-sm text-slate-800">
                    <div>
                      <span className="font-bold text-slate-600">Үлгі: </span>
                      <span className="font-bold">
                        {order.orderType === 'custom'
                          ? 'Өз үлгісі'
                          : `#${order.itemCode} · ${order.itemTitle}`}
                      </span>
                    </div>
                    <div>
                      <span className="font-bold text-slate-600">
                        Материал:{' '}
                      </span>
                      <span className="font-bold">{order.materialName}</span>
                    </div>
                    <div className="tabular-nums">
                      <span className="font-bold text-slate-600">Өлшемі: </span>
                      <span className="font-bold">
                        {order.widthCm} × {order.heightCm} см
                        {order.pricingType === 'piece'
                          ? ` (${order.quantity} дана)`
                          : ''}
                      </span>
                    </div>
                    {order.customerContact && (
                      <div>
                        <span className="font-bold text-slate-600">
                          Байланыс:{' '}
                        </span>
                        <span className="font-bold">
                          {order.customerContact}
                        </span>
                      </div>
                    )}
                  </div>

                  {(customDesignUrl || order.fileLink) && (
                    <div className="flex flex-wrap gap-3 text-sm font-bold">
                      {customDesignUrl && (
                        <a
                          href={customDesignUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-blue-700 hover:text-blue-900 underline"
                        >
                          <ExternalLink className="w-4 h-4" />
                          <span>Жүктелген макетті көру</span>
                        </a>
                      )}
                      {order.fileLink && (
                        <a
                          href={order.fileLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-blue-700 hover:text-blue-900 underline"
                        >
                          <ExternalLink className="w-4 h-4" />
                          <span>Файл сілтемесі</span>
                        </a>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {order.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleConfirmOrder(order)}
                          className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-green-700 hover:bg-green-800 disabled:bg-green-400 text-white font-bold cursor-pointer transition-colors"
                        >
                          <CheckCircle2 className="w-5 h-5" />
                          <span>
                            Орындалды деп растау (+{formatMoney(previewCashback)})
                          </span>
                        </button>

                        {isRejectConfirm ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleRejectOrder(order.id)}
                              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm cursor-pointer"
                            >
                              Қабылдамау
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmRejectOrderId(null)}
                              className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-900 font-bold text-sm cursor-pointer"
                            >
                              Болдырмау
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmRejectOrderId(order.id)}
                            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold text-sm cursor-pointer transition-colors"
                          >
                            <XCircle className="w-4 h-4" />
                            <span>Қабылдамау</span>
                          </button>
                        )}
                      </>
                    )}

                    {order.status === 'confirmed' && (
                      <div className="inline-flex items-center gap-1.5 text-emerald-800 font-bold text-sm">
                        <Check className="w-4 h-4" />
                        <span>
                          Расталды{' '}
                          {order.confirmedAtMs
                            ? `(${formatDateTime(order.confirmedAtMs)})`
                            : ''}
                        </span>
                      </div>
                    )}

                    {isDeleteConfirm ? (
                      <div className="flex items-center gap-1.5 ml-auto">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleDeleteOrder(order.id)}
                          className="min-h-[40px] px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm cursor-pointer"
                        >
                          Растау
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteOrderId(null)}
                          className="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-900 font-bold text-sm cursor-pointer"
                        >
                          Болдырмау
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteOrderId(order.id)}
                        className="inline-flex items-center gap-1 min-h-[40px] px-3 py-1.5 rounded-xl bg-red-100 hover:bg-red-200 text-red-900 font-bold text-sm cursor-pointer ml-auto transition-colors"
                        title="Тапсырысты өшіру"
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
        )}
      </section>
    </div>
  );
};
