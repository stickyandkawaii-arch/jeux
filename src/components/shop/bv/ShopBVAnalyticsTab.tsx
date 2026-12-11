import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Download,
  ExternalLink,
  HelpCircle,
  LineChart,
  Package,
  RefreshCw,
  Save,
  ShoppingCart,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  ShopAnalyticsDailyDoc,
  ShopCartRecord,
  ShopCustomerProfile,
  ShopFlashSale,
  ShopNewsletterSubscriber,
  ShopOrder,
  ShopProduct,
  ShopReminderLog,
  ShopStoreSettings,
} from '../../../types';
import { SHOP_CATEGORY_LABELS, formatPriceCents } from '../../../data/defaultShopSettings';
import { getParisDateKey } from '../../../utils/shopAnalytics';
import { getEffectiveProductStock } from '../../../data/defaultShopSettings';
import { isValidGaMeasurementId, normalizeGaMeasurementId } from '../../../utils/googleAnalyticsTag';
import {
  Ga4TodayVisitorsResult,
  connectGoogleAnalyticsOAuthPopup,
  fetchGa4TodayVisitors,
  isValidGaPropertyId,
  normalizeGaPropertyId,
  notifyGa4MetricsUpdated,
} from '../../../utils/googleAnalyticsDataApi';

export type StatsPeriodPreset =
  | 'today'
  | 'yesterday'
  | 'last7'
  | 'last30'
  | 'this_week'
  | 'this_month'
  | 'prev_month'
  | 'this_year'
  | 'custom';

interface ShopBVAnalyticsTabProps {
  products: ShopProduct[];
  orders: ShopOrder[];
  carts: ShopCartRecord[];
  customers: ShopCustomerProfile[];
  newsletterSubs: ShopNewsletterSubscriber[];
  reminderLogs: ShopReminderLog[];
  analyticsDaily: ShopAnalyticsDailyDoc[];
  flashSales: ShopFlashSale[];
  currency?: string;
  settings?: ShopStoreSettings;
  onSaveSettings?: (next: ShopStoreSettings) => Promise<void> | void;
  showToast?: (msg: string) => void;
}

function resolvePeriodRange(
  preset: StatsPeriodPreset,
  customStart: string,
  customEnd: string
): { startMs: number; endMs: number; prevStartMs: number; prevEndMs: number; label: string } {
  const now = new Date();
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0).getTime();
  const endOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999).getTime();

  let s = startOfDay(now);
  let e = endOfDay(now);
  let label = 'Aujourd’hui';

  if (preset === 'yesterday') {
    const y = new Date(now);
    y.setDate(y.getDate() - 1);
    s = startOfDay(y);
    e = endOfDay(y);
    label = 'Hier';
  } else if (preset === 'last7') {
    const d = new Date(now);
    d.setDate(d.getDate() - 6);
    s = startOfDay(d);
    label = '7 derniers jours';
  } else if (preset === 'last30') {
    const d = new Date(now);
    d.setDate(d.getDate() - 29);
    s = startOfDay(d);
    label = '30 derniers jours';
  } else if (preset === 'this_week') {
    const d = new Date(now);
    const day = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - day);
    s = startOfDay(d);
    label = 'Cette semaine';
  } else if (preset === 'this_month') {
    s = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0).getTime();
    label = 'Ce mois';
  } else if (preset === 'prev_month') {
    s = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0).getTime();
    e = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999).getTime();
    label = 'Mois précédent';
  } else if (preset === 'this_year') {
    s = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0).getTime();
    label = 'Cette année';
  } else if (preset === 'custom' && customStart && customEnd) {
    s = new Date(`${customStart}T00:00:00`).getTime();
    e = new Date(`${customEnd}T23:59:59`).getTime();
    if (!Number.isFinite(s) || !Number.isFinite(e) || e < s) {
      s = startOfDay(now);
      e = endOfDay(now);
    }
    label = `${customStart} → ${customEnd}`;
  }

  const span = Math.max(86400000, e - s + 1);
  return {
    startMs: s,
    endMs: e,
    prevStartMs: s - span,
    prevEndMs: s - 1,
    label,
  };
}

function sumMaps(docs: ShopAnalyticsDailyDoc[], field: keyof ShopAnalyticsDailyDoc): Record<string, number> {
  const out: Record<string, number> = {};
  docs.forEach((doc) => {
    const map = doc[field] as Record<string, number> | undefined;
    if (!map || typeof map !== 'object') return;
    Object.entries(map).forEach(([k, v]) => {
      out[k] = (out[k] || 0) + Number(v || 0);
    });
  });
  return out;
}

export const ShopBVAnalyticsTab: React.FC<ShopBVAnalyticsTabProps> = ({
  products,
  orders,
  carts,
  customers,
  newsletterSubs,
  reminderLogs,
  analyticsDaily,
  currency = 'EUR',
  settings,
  onSaveSettings,
  showToast,
}) => {
  const [subView, setSubView] = useState<'overview' | 'traffic' | 'sales' | 'funnel' | 'customers'>('overview');
  const [preset, setPreset] = useState<StatsPeriodPreset>('last30');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [comparePrev, setComparePrev] = useState(true);

  const savedGa = settings?.googleAnalytics;
  const [gaIdDraft, setGaIdDraft] = useState(savedGa?.measurementId || '');
  const [gaPropertyIdDraft, setGaPropertyIdDraft] = useState(savedGa?.propertyId || '');
  const [gaLabelDraft, setGaLabelDraft] = useState(savedGa?.propertyLabel || '');
  const [disableLocalDraft, setDisableLocalDraft] = useState<boolean>(
    savedGa?.disableLocalTracking ?? true
  );
  const [savingGa, setSavingGa] = useState(false);
  const [ga4Report, setGa4Report] = useState<Ga4TodayVisitorsResult | null>(null);
  const [ga4Busy, setGa4Busy] = useState(false);

  const normalizedSavedGaId = normalizeGaMeasurementId(savedGa?.measurementId);
  const normalizedSavedPropId = normalizeGaPropertyId(savedGa?.propertyId);
  const hasActiveGa = isValidGaMeasurementId(normalizedSavedGaId);
  const hasValidPropId = isValidGaPropertyId(normalizedSavedPropId);
  const gaHandlesVisitors = hasActiveGa && (savedGa?.disableLocalTracking ?? true);

  useEffect(() => {
    setGaIdDraft(savedGa?.measurementId || '');
    setGaPropertyIdDraft(savedGa?.propertyId || '');
    setGaLabelDraft(savedGa?.propertyLabel || '');
    setDisableLocalDraft(savedGa?.disableLocalTracking ?? true);
  }, [savedGa?.measurementId, savedGa?.propertyId, savedGa?.propertyLabel, savedGa?.disableLocalTracking]);

  useEffect(() => {
    if (!hasValidPropId) {
      setGa4Report(null);
      return;
    }
    let cancelled = false;
    fetchGa4TodayVisitors(normalizedSavedPropId)
      .then((res) => {
        if (!cancelled) setGa4Report(res);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [hasValidPropId, normalizedSavedPropId]);

  const handleSaveGoogleAnalytics = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings || !onSaveSettings) return;
    const cleaned = normalizeGaMeasurementId(gaIdDraft);
    const cleanedProp = normalizeGaPropertyId(gaPropertyIdDraft);
    if (cleaned && !isValidGaMeasurementId(cleaned)) {
      showToast?.('Format attendu : G-XXXXXXXXXX (ID de mesure Google Analytics 4).');
      return;
    }
    if (gaPropertyIdDraft.trim() && !isValidGaPropertyId(cleanedProp)) {
      showToast?.('L’ID de propriété GA4 doit contenir uniquement les chiffres (ex : 412345678).');
      return;
    }
    setSavingGa(true);
    try {
      await onSaveSettings({
        ...settings,
        googleAnalytics: {
          measurementId: cleaned,
          propertyId: cleanedProp || undefined,
          propertyLabel: gaLabelDraft.trim().slice(0, 80),
          disableLocalTracking: cleaned ? disableLocalDraft : false,
          updatedAt: Date.now(),
        },
        updatedAt: Date.now(),
      });
      if (cleanedProp && isValidGaPropertyId(cleanedProp)) {
        const rep = await fetchGa4TodayVisitors(cleanedProp, true);
        setGa4Report(rep);
        notifyGa4MetricsUpdated();
      }
      showToast?.(
        cleaned || cleanedProp
          ? `Google Analytics 4 enregistré${cleanedProp ? ' (propriété ' + cleanedProp + ')' : ''} !`
          : 'Paramètres Google Analytics retirés.'
      );
    } finally {
      setSavingGa(false);
    }
  };

  const handleConnectGoogleAnalytics = async () => {
    const targetPropId = normalizeGaPropertyId(gaPropertyIdDraft || normalizedSavedPropId);
    if (!isValidGaPropertyId(targetPropId)) {
      showToast?.('Renseigne d’abord ton ID de propriété GA4 (chiffres, ex : 412345678 dans GA4 > Admin > Paramètres de la propriété).');
      return;
    }
    setGa4Busy(true);
    try {
      const authRes = await connectGoogleAnalyticsOAuthPopup();
      if (!authRes.ok) {
        if (authRes.error) showToast?.(authRes.error);
        return;
      }
      if (settings && onSaveSettings && targetPropId !== normalizedSavedPropId) {
        await onSaveSettings({
          ...settings,
          googleAnalytics: {
            ...settings.googleAnalytics,
            measurementId: normalizeGaMeasurementId(gaIdDraft) || settings.googleAnalytics?.measurementId,
            propertyId: targetPropId,
            propertyLabel: gaLabelDraft.trim().slice(0, 80) || settings.googleAnalytics?.propertyLabel,
            updatedAt: Date.now(),
          },
          updatedAt: Date.now(),
        });
      }
      const rep = await fetchGa4TodayVisitors(targetPropId, true);
      setGa4Report(rep);
      notifyGa4MetricsUpdated();
      if (rep.ok) {
        showToast?.(`Google Analytics connecté : ${rep.totalUsers} visiteur(s) unique(s) aujourd’hui !`);
      } else {
        showToast?.(rep.error || 'Impossible de lire cette propriété GA4 avec ce compte Google.');
      }
    } finally {
      setGa4Busy(false);
    }
  };

  const handleRefreshGa4Now = async () => {
    const targetPropId = normalizeGaPropertyId(gaPropertyIdDraft || normalizedSavedPropId);
    if (!isValidGaPropertyId(targetPropId)) return;
    setGa4Busy(true);
    try {
      const rep = await fetchGa4TodayVisitors(targetPropId, true);
      setGa4Report(rep);
      notifyGa4MetricsUpdated();
      if (rep.ok) {
        showToast?.(`GA4 actualisé : ${rep.totalUsers} visiteur(s) unique(s) aujourd’hui.`);
      } else if (rep.error) {
        showToast?.(rep.error);
      }
    } finally {
      setGa4Busy(false);
    }
  };

  const range = useMemo(
    () => resolvePeriodRange(preset, customStart, customEnd),
    [preset, customStart, customEnd]
  );

  const inRange = (ts: number, start: number, end: number) => ts >= start && ts <= end;

  const filterDocs = (start: number, end: number) => {
    const startKey = getParisDateKey(start);
    const endKey = getParisDateKey(end);
    return analyticsDaily.filter((d) => d.date >= startKey && d.date <= endKey);
  };

  const currentMetrics = useMemo(() => {
    const docs = filterDocs(range.startMs, range.endMs);
    const prevDocs = filterDocs(range.prevStartMs, range.prevEndMs);

    const realPaid = orders.filter(
      (o) => !o.isTestOrder && o.paymentStatus === 'PAID' && inRange(o.createdAt, range.startMs, range.endMs)
    );
    const prevRealPaid = orders.filter(
      (o) => !o.isTestOrder && o.paymentStatus === 'PAID' && inRange(o.createdAt, range.prevStartMs, range.prevEndMs)
    );
    const refunded = orders.filter(
      (o) => !o.isTestOrder && o.fulfillmentStatus === 'refunded' && inRange(o.createdAt, range.startMs, range.endMs)
    );

    const revenueCents = realPaid.reduce((s, o) => s + (o.totalCents || 0), 0);
    const prevRevenueCents = prevRealPaid.reduce((s, o) => s + (o.totalCents || 0), 0);
    const discountCents = realPaid.reduce((s, o) => s + (o.discountCents || 0), 0);
    const shippingCents = realPaid.reduce((s, o) => s + (o.shippingCents || 0), 0);
    const netProductSalesCents = realPaid.reduce(
      (s, o) => s + Math.max(0, (o.subtotalCents || 0) - (o.discountCents || 0)),
      0
    );
    const avgCartCents = realPaid.length > 0 ? Math.round(revenueCents / realPaid.length) : 0;
    const prevAvgCartCents =
      prevRealPaid.length > 0 ? Math.round(prevRevenueCents / prevRealPaid.length) : 0;

    const visitors = docs.reduce((s, d) => s + (d.uniqueVisitors || 0), 0);
    const prevVisitors = prevDocs.reduce((s, d) => s + (d.uniqueVisitors || 0), 0);
    const sessions = docs.reduce((s, d) => s + (d.sessions || 0), 0);
    const pageViews = docs.reduce((s, d) => s + (d.pageViews || 0), 0);
    const bounces = docs.reduce((s, d) => s + (d.bounces || 0), 0);
    const engaged = docs.reduce((s, d) => s + (d.engagedSessions || 0), 0);
    const totalSec = docs.reduce((s, d) => s + (d.totalDurationSeconds || 0), 0);

    const conversionRate = sessions > 0 ? (realPaid.length / sessions) * 100 : 0;
    const bounceRate = sessions > 0 ? (bounces / sessions) * 100 : 0;
    const engagedRate = sessions > 0 ? (engaged / sessions) * 100 : 0;
    const avgDurationSec = sessions > 0 ? Math.round(totalSec / sessions) : 0;

    // Daily trend sorted by date
    const byDate = [...docs].sort((a, b) => a.date.localeCompare(b.date));

    // Traffic maps
    const sources = sumMaps(docs, 'sourceCounts');
    const devices = sumMaps(docs, 'deviceCounts');
    const osMap = sumMaps(docs, 'osCounts');
    const browserMap = sumMaps(docs, 'browserCounts');
    const entryPages = sumMaps(docs, 'entryPages');
    const exitPages = sumMaps(docs, 'exitPages');
    const pageCounts = sumMaps(docs, 'pageCounts');
    const productViews = sumMaps(docs, 'productViews');
    const productAddToCarts = sumMaps(docs, 'productAddToCarts');
    const searchTerms = sumMaps(docs, 'searchTerms');
    const zeroSearchTerms = sumMaps(docs, 'zeroResultSearchTerms');
    const funnel = sumMaps(docs, 'funnel');

    // Product performance
    const productSalesQty = new Map<string, number>();
    const productSalesRev = new Map<string, number>();
    realPaid.forEach((o) => {
      (o.items || []).forEach((it) => {
        productSalesQty.set(it.productId, (productSalesQty.get(it.productId) || 0) + (it.quantity || 1));
        productSalesRev.set(
          it.productId,
          (productSalesRev.get(it.productId) || 0) + (it.lineTotalCents || 0)
        );
      });
    });

    // Carts & Recovery
    const periodCarts = carts.filter((c) => inRange(c.createdAt, range.startMs, range.endMs));
    const abandonedCarts = periodCarts.filter((c) => c.status === 'abandoned');
    const recoveredOrders = realPaid.filter((o) => Boolean(o.recoveredFromReminderId));
    const recoveredRevenueCents = recoveredOrders.reduce((s, o) => s + (o.totalCents || 0), 0);

    return {
      revenueCents,
      prevRevenueCents,
      netProductSalesCents,
      discountCents,
      shippingCents,
      refundedCount: refunded.length,
      ordersCount: realPaid.length,
      prevOrdersCount: prevRealPaid.length,
      avgCartCents,
      prevAvgCartCents,
      visitors,
      prevVisitors,
      sessions,
      pageViews,
      bounceRate,
      engagedRate,
      avgDurationSec,
      conversionRate,
      byDate,
      sources,
      devices,
      osMap,
      browserMap,
      entryPages,
      exitPages,
      pageCounts,
      productViews,
      productAddToCarts,
      searchTerms,
      zeroSearchTerms,
      funnel,
      productSalesQty,
      productSalesRev,
      abandonedCarts,
      recoveredOrders,
      recoveredRevenueCents,
    };
  }, [analyticsDaily, orders, carts, range]);

  const deltaBadge = (cur: number, prev: number) => {
    if (!comparePrev || prev <= 0) return null;
    const pct = Math.round(((cur - prev) / prev) * 100);
    return (
      <span
        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md tabular-nums ${
          pct >= 0 ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'
        }`}
      >
        {pct >= 0 ? `+${pct}%` : `${pct}%`}
      </span>
    );
  };

  const handleExportStatsCsv = () => {
    const header = 'DATE;VISITEURS;SESSIONS;PAGES_VUES;COMMANDES_REELLES;CA_EUR';
    const dayRev = new Map<string, { count: number; cents: number }>();
    orders
      .filter((o) => !o.isTestOrder && o.paymentStatus === 'PAID')
      .forEach((o) => {
        const k = getParisDateKey(o.createdAt);
        const cur = dayRev.get(k) || { count: 0, cents: 0 };
        cur.count += 1;
        cur.cents += o.totalCents || 0;
        dayRev.set(k, cur);
      });
    const rows = currentMetrics.byDate.map((d) => {
      const dr = dayRev.get(d.date) || { count: 0, cents: 0 };
      return [
        d.date,
        d.uniqueVisitors || 0,
        d.sessions || 0,
        d.pageViews || 0,
        dr.count,
        (dr.cents / 100).toFixed(2).replace('.', ','),
      ].join(';');
    });
    const blob = new Blob(['\uFEFF' + [header, ...rows].join('\r\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stats-boutique-${preset}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderTopEntries = (map: Record<string, number>, resolveLabel?: (k: string) => string) => {
    const sorted = Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 8);
    if (sorted.length === 0) return <p className="text-xs text-[#8E8478]">Aucune donnée mesurée sur cette période.</p>;
    const maxVal = sorted[0][1] || 1;
    return (
      <div className="space-y-2 text-xs">
        {sorted.map(([k, val]) => (
          <div key={k} className="space-y-1">
            <div className="flex justify-between gap-2">
              <span className="font-semibold text-[#1E1B18] truncate">
                {resolveLabel ? resolveLabel(k) : k}
              </span>
              <span className="font-bold tabular-nums shrink-0">{val}</span>
            </div>
            <div className="h-1.5 bg-[#FAF7F2] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#C83E4D]"
                style={{ width: `${Math.round((val / maxVal) * 100)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    );
  };

  const maxDailyVisitors = Math.max(1, ...currentMetrics.byDate.map((d) => d.uniqueVisitors || 0));

  return (
    <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 space-y-5 shadow-2xs">
      {/* Period Selector & Actions */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-editorial text-xl font-bold text-[#1E1B18] inline-flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[#532989]" />
              <span>Pilotage &amp; Statistiques réelles ({range.label})</span>
            </h2>
            <p className="text-xs text-[#5C534A] inline-flex items-center gap-1 mt-0.5">
              <HelpCircle className="w-3.5 h-3.5 text-[#532989]" />
              <span>
                Données réelles uniquement : les visites sans consentement RGPD, les admins et les commandes test sont automatiquement exclus.
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={comparePrev}
                onChange={(e) => setComparePrev(e.target.checked)}
              />
              <span>Comparer période précédente</span>
            </label>
            <button
              type="button"
              onClick={handleExportStatsCsv}
              className="px-3.5 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* 9 Period Presets */}
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'today', label: 'Aujourd’hui' },
              { id: 'yesterday', label: 'Hier' },
              { id: 'last7', label: '7j' },
              { id: 'last30', label: '30j' },
              { id: 'this_week', label: 'Cette semaine' },
              { id: 'this_month', label: 'Ce mois' },
              { id: 'prev_month', label: 'Mois dernier' },
              { id: 'this_year', label: 'Cette année' },
              { id: 'custom', label: 'Personnalisée' },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPreset(p.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                preset === p.id
                  ? 'bg-[#1E1B18] text-white border-[#1E1B18]'
                  : 'bg-[#FAF7F2] text-[#5C534A] border-[#E5DDD0]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {preset === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl"
            />
            <span>→</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl"
            />
          </div>
        )}

        {/* Sub-view Nav */}
        <div className="flex flex-wrap gap-2 pt-3 border-t border-[#E5DDD0]">
          {(
            [
              { id: 'overview', label: 'Vue d’ensemble', icon: TrendingUp },
              { id: 'traffic', label: 'Fréquentation & Sources', icon: Users },
              { id: 'sales', label: 'Ventes & Produits', icon: Package },
              { id: 'funnel', label: 'Tunnel & Paniers', icon: ShoppingCart },
              { id: 'customers', label: 'Clients & Fidélisation', icon: Users },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubView(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer inline-flex items-center gap-1.5 ${
                  subView === tab.id
                    ? 'bg-[#C83E4D] text-white border-[#C83E4D]'
                    : 'bg-[#FAF7F2] text-[#5C534A] border-[#E5DDD0] hover:bg-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Google Analytics 4 Section (inside same single block) */}
      {settings && onSaveSettings && (
        <form
          onSubmit={(e) => void handleSaveGoogleAnalytics(e)}
          className="pt-5 border-t border-[#E5DDD0] space-y-3"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <LineChart className="w-4 h-4 text-[#21463A]" />
                <h3 className="font-editorial text-base font-bold text-[#1E1B18]">
                  Google Analytics 4 · Visiteurs du jour &amp; Stats externalisées
                </h3>
                {hasActiveGa ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#21463A]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Tag actif ({normalizedSavedGaId})</span>
                  </span>
                ) : (
                  <span className="text-xs font-medium text-[#7D746A]">
                    Non configuré
                  </span>
                )}
                {ga4Report?.ok && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-[#EEF6F3] border border-[#C5DDD4] text-xs font-bold text-[#21463A] tabular-nums">
                    <span>Aujourd’hui : {ga4Report.totalUsers} visiteur(s) unique(s)</span>
                    <span className="text-[#5C534A] font-normal">
                      ({ga4Report.screenPageViews} vues)
                    </span>
                  </span>
                )}
              </div>
              <p className="text-xs text-[#5C534A] leading-relaxed max-w-4xl">
                Colle ton <strong>ID de mesure (G-…)</strong> pour le suivi visiteur et ton <strong>ID de propriété numérique</strong> (GA4 → Administration → Paramètres de la propriété) pour afficher le nombre exact de visiteurs uniques aujourd’hui dans l’en-tête du BV.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {ga4Report?.ok && (
                <button
                  type="button"
                  disabled={ga4Busy}
                  onClick={() => void handleRefreshGa4Now()}
                  className="px-3 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] hover:bg-white text-xs font-semibold text-[#21463A] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${ga4Busy ? 'animate-spin' : ''}`} />
                  <span>Actualiser GA4</span>
                </button>
              )}
              <button
                type="button"
                disabled={ga4Busy}
                onClick={() => void handleConnectGoogleAnalytics()}
                className="px-3.5 py-2 rounded-xl border border-[#21463A] bg-[#EEF6F3] hover:bg-[#DFECE7] text-xs font-bold text-[#21463A] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Users className="w-3.5 h-3.5" />
                <span>
                  {ga4Report?.ok ? 'Reconnecter Google GA4' : 'Connecter Google GA4 (visiteurs/jour)'}
                </span>
              </button>
              <a
                href="https://analytics.google.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] hover:bg-white text-xs font-semibold text-[#21463A] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <span>Ouvrir Google Analytics</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <label className="md:col-span-3 block space-y-1">
              <span className="text-xs font-semibold text-[#37322D]">
                ID de mesure GA4 (G-…)
              </span>
              <input
                type="text"
                value={gaIdDraft}
                onChange={(e) => setGaIdDraft(e.target.value)}
                placeholder="Ex : G-XXXXXXXXXX"
                className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] focus:bg-white focus:border-[#21463A] focus:outline-none text-xs font-semibold text-[#1E1B18] uppercase"
              />
            </label>

            <label className="md:col-span-3 block space-y-1">
              <span className="text-xs font-semibold text-[#37322D]">
                ID de propriété GA4 (chiffres)
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={gaPropertyIdDraft}
                onChange={(e) => setGaPropertyIdDraft(e.target.value)}
                placeholder="Ex : 412345678"
                className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] focus:bg-white focus:border-[#21463A] focus:outline-none text-xs font-semibold text-[#1E1B18]"
              />
            </label>

            <label className="md:col-span-3 block space-y-1">
              <span className="text-xs font-semibold text-[#37322D]">
                Libellé / Compte (facultatif)
              </span>
              <input
                type="text"
                value={gaLabelDraft}
                onChange={(e) => setGaLabelDraft(e.target.value)}
                placeholder="Ex : Compte GA4 Sticky"
                maxLength={80}
                className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] focus:bg-white focus:border-[#21463A] focus:outline-none text-xs text-[#1E1B18]"
              />
            </label>

            <div className="md:col-span-3 flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs text-[#37322D] cursor-pointer">
                <input
                  type="checkbox"
                  checked={disableLocalDraft}
                  onChange={(e) => setDisableLocalDraft(e.target.checked)}
                  className="rounded accent-[#21463A] w-4 h-4 cursor-pointer shrink-0"
                />
                <span>0 surcharge locale</span>
              </label>

              <button
                type="submit"
                disabled={savingGa}
                className="px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#17352B] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingGa ? 'Enregistrement…' : 'Enregistrer'}</span>
              </button>
            </div>
          </div>

          {hasValidPropId && ga4Report && !ga4Report.ok && ga4Report.error && (
            <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
              {ga4Report.error}
            </p>
          )}
        </form>
      )}

      {/* SUBVIEW: OVERVIEW */}
      {subView === 'overview' && (
        <div className="pt-5 border-t border-[#E5DDD0] space-y-4">
          {gaHandlesVisitors ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl p-4">
              <div className="space-y-1">
                <h3 className="font-editorial text-base font-bold text-[#1E1B18]">
                  Fréquentation gérée par Google Analytics 4 ({normalizedSavedGaId})
                </h3>
                <p className="text-xs text-[#5C534A] leading-relaxed">
                  {savedGa?.propertyLabel ? `Compte repère : ${savedGa.propertyLabel} · ` : ''}
                  {ga4Report?.ok
                    ? `${ga4Report.totalUsers} visiteur(s) unique(s) relevé(s) aujourd’hui (${ga4Report.activeUsers} actif(s), ${ga4Report.screenPageViews} pages vues).`
                    : 'Les visites, sources et pages vues sont envoyées directement à Google Analytics pour garder ton site rapide et léger.'}
                </p>
              </div>
              <a
                href="https://analytics.google.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#17352B] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
              >
                <span>Consulter mes rapports GA4</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          ) : (
            <div className="space-y-3">
              <h3 className="font-editorial text-base font-bold text-[#1E1B18]">
                Évolution quotidienne (Visiteurs &amp; Sessions)
              </h3>
              {currentMetrics.byDate.length === 0 ? (
                <p className="text-xs text-[#5C534A] py-4 text-center bg-[#FAF7F2] rounded-2xl border border-[#E5DDD0]">
                  Aucune visite consentante enregistrée sur cette période.
                </p>
              ) : (
                <div className="flex items-end gap-1.5 h-44 pt-4 overflow-x-auto">
                  {currentMetrics.byDate.map((d) => {
                    const hPct = Math.max(4, Math.round(((d.uniqueVisitors || 0) / maxDailyVisitors) * 100));
                    return (
                      <div
                        key={d.date}
                        title={`${d.date} : ${d.uniqueVisitors || 0} visiteur(s), ${d.pageViews || 0} pages vues`}
                        className="flex-1 min-w-[18px] flex flex-col items-center gap-1 h-full justify-end"
                      >
                        <span className="text-[10px] font-bold text-[#1E1B18] tabular-nums">
                          {d.uniqueVisitors || 0}
                        </span>
                        <div
                          className="w-full max-w-[28px] bg-[#C83E4D] rounded-t-md transition-all"
                          style={{ height: `${hPct}%` }}
                        />
                        <span className="text-[9px] text-[#8E8478] font-postal-mono">{d.date.slice(5)}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* SUBVIEW: TRAFFIC */}
      {subView === 'traffic' && (
        <div className="pt-5 border-t border-[#E5DDD0] space-y-5">
          {gaHandlesVisitors && (
            <div className="bg-[#EEF6F3] border border-[#C5DDD4] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-[#21463A] leading-relaxed">
                Les statistiques visiteurs sont collectées directement sur <strong>Google Analytics ({normalizedSavedGaId})</strong> afin d’éviter toute écriture locale sur la boutique.
              </p>
              <a
                href="https://analytics.google.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-xl bg-[#21463A] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
              >
                <span>Ouvrir Google Analytics</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4">
              <span className="text-[#5C534A] block">Sessions totales</span>
              <strong className="text-xl font-bold tabular-nums">{currentMetrics.sessions}</strong>
            </div>
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4">
              <span className="text-[#5C534A] block">Pages vues</span>
              <strong className="text-xl font-bold tabular-nums">{currentMetrics.pageViews}</strong>
            </div>
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4">
              <span className="text-[#5C534A] block">Temps moyen session</span>
              <strong className="text-xl font-bold tabular-nums">{currentMetrics.avgDurationSec}s</strong>
            </div>
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4">
              <span className="text-[#5C534A] block">Taux de rebond</span>
              <strong className="text-xl font-bold tabular-nums">{currentMetrics.bounceRate.toFixed(1)}%</strong>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-5 space-y-3">
              <h3 className="font-editorial text-base font-bold">Sources de trafic</h3>
              {renderTopEntries(currentMetrics.sources)}
            </div>
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-5 space-y-3">
              <h3 className="font-editorial text-base font-bold">Appareils &amp; Navigateurs</h3>
              {renderTopEntries(currentMetrics.devices)}
              <div className="pt-2 border-t border-[#E5DDD0]">
                {renderTopEntries(currentMetrics.browserMap)}
              </div>
            </div>
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-5 space-y-3">
              <h3 className="font-editorial text-base font-bold">Pages les plus consultées</h3>
              {renderTopEntries(currentMetrics.pageCounts)}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-5 space-y-3">
              <h3 className="font-editorial text-base font-bold">Recherches boutique</h3>
              {renderTopEntries(currentMetrics.searchTerms)}
            </div>
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-5 space-y-3">
              <h3 className="font-editorial text-base font-bold">Recherches sans résultat</h3>
              {renderTopEntries(currentMetrics.zeroSearchTerms)}
            </div>
          </div>
        </div>
      )}

      {/* SUBVIEW: SALES & PRODUCTS */}
      {subView === 'sales' && (
        <div className="pt-5 border-t border-[#E5DDD0] space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4">
              <span className="text-[#5C534A] block">Ventes nettes produits</span>
              <strong className="text-xl font-bold tabular-nums">
                {formatPriceCents(currentMetrics.netProductSalesCents, currency)}
              </strong>
            </div>
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4">
              <span className="text-[#5C534A] block">Remises accordées</span>
              <strong className="text-xl font-bold tabular-nums text-[#C83E4D]">
                −{formatPriceCents(currentMetrics.discountCents, currency)}
              </strong>
            </div>
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4">
              <span className="text-[#5C534A] block">Frais de port facturés</span>
              <strong className="text-xl font-bold tabular-nums">
                {formatPriceCents(currentMetrics.shippingCents, currency)}
              </strong>
            </div>
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4">
              <span className="text-[#5C534A] block">Commandes remboursées</span>
              <strong className="text-xl font-bold tabular-nums">{currentMetrics.refundedCount}</strong>
            </div>
          </div>

          <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 overflow-x-auto">
            <h3 className="font-editorial text-lg font-bold text-[#1E1B18] mb-3">
              Performance par produit (Vues, Ajouts panier, Ventes réelles &amp; Stock)
            </h3>
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF7F2] border-b border-[#E5DDD0]">
                <tr>
                  <th className="py-2.5 px-3">Produit</th>
                  <th className="py-2.5 px-3">Vues</th>
                  <th className="py-2.5 px-3">Ajouts panier</th>
                  <th className="py-2.5 px-3">Qté vendue</th>
                  <th className="py-2.5 px-3">CA produit</th>
                  <th className="py-2.5 px-3">Stock actuel</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5DDD0]">
                {products.map((p) => {
                  const key = p.id.toLowerCase().replace(/[^a-z0-9_-]/g, '_');
                  const views = currentMetrics.productViews[key] || 0;
                  const adds = currentMetrics.productAddToCarts[key] || 0;
                  const sold = currentMetrics.productSalesQty.get(p.id) || 0;
                  const rev = currentMetrics.productSalesRev.get(p.id) || 0;
                  return (
                    <tr key={p.id}>
                      <td className="py-2.5 px-3 font-semibold">
                        {p.name}
                        <span className="block text-[10px] text-[#8E8478]">
                          {SHOP_CATEGORY_LABELS[p.category]?.shortLabel}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 tabular-nums">{views}</td>
                      <td className="py-2.5 px-3 tabular-nums">{adds}</td>
                      <td className="py-2.5 px-3 font-bold tabular-nums">{sold}</td>
                      <td className="py-2.5 px-3 font-bold tabular-nums text-[#C83E4D]">
                        {formatPriceCents(rev, currency)}
                      </td>
                      <td className="py-2.5 px-3 tabular-nums">{getEffectiveProductStock(p)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUBVIEW: FUNNEL & RECOVERY */}
      {subView === 'funnel' && (
        <div className="pt-5 border-t border-[#E5DDD0] grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 space-y-3">
            <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">Tunnel de conversion réel</h3>
            {(
              [
                ['cart_added', '1. Ajouts au panier'],
                ['cart_viewed', '2. Vues du panier'],
                ['checkout_started', '3. Début commande'],
                ['shipping_entered', '4. Adresse & Livraison validées'],
                ['payment_opened', '5. Module SumUp ouvert'],
                ['payment_completed', '6. Paiements confirmés'],
                ['payment_failed', 'Échecs paiement'],
                ['payment_cancelled', 'Annulations paiement'],
              ] as const
            ).map(([k, lbl]) => (
              <div key={k} className="flex justify-between items-center py-2 border-b border-[#E5DDD0]/60 text-xs">
                <span className="font-semibold">{lbl}</span>
                <span className="font-bold tabular-nums">{currentMetrics.funnel[k] || 0}</span>
              </div>
            ))}
          </div>

          <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 space-y-4 text-xs">
            <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">Paniers abandonnés &amp; Relances</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-[#FAF7F2] rounded-xl border border-[#E5DDD0]">
                <span className="text-[#5C534A] block">Paniers abandonnés</span>
                <strong className="text-xl font-bold tabular-nums">{currentMetrics.abandonedCarts.length}</strong>
              </div>
              <div className="p-3 bg-[#FAF7F2] rounded-xl border border-[#E5DDD0]">
                <span className="text-[#5C534A] block">CA récupéré via relance</span>
                <strong className="text-xl font-bold text-[#21463A] tabular-nums">
                  {formatPriceCents(currentMetrics.recoveredRevenueCents, currency)}
                </strong>
              </div>
              <div className="p-3 bg-[#FAF7F2] rounded-xl border border-[#E5DDD0]">
                <span className="text-[#5C534A] block">E-mails relance envoyés</span>
                <strong className="text-xl font-bold tabular-nums">
                  {reminderLogs.filter((l) => l.status === 'sent').length}
                </strong>
              </div>
              <div className="p-3 bg-[#FAF7F2] rounded-xl border border-[#E5DDD0]">
                <span className="text-[#5C534A] block">Taux conversion global</span>
                <strong className="text-xl font-bold tabular-nums">
                  {currentMetrics.conversionRate.toFixed(2)}%
                </strong>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBVIEW: CUSTOMERS */}
      {subView === 'customers' && (
        <div className="pt-5 border-t border-[#E5DDD0] grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
          <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4">
            <span className="text-[#5C534A] block">Comptes clients inscrits</span>
            <strong className="text-2xl font-bold tabular-nums">{customers.length}</strong>
          </div>
          <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4">
            <span className="text-[#5C534A] block">Abonnés newsletter actifs</span>
            <strong className="text-2xl font-bold text-[#21463A] tabular-nums">
              {newsletterSubs.filter((s) => s.subscribed).length}
            </strong>
          </div>
          <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4">
            <span className="text-[#5C534A] block">Commandes réelles totales</span>
            <strong className="text-2xl font-bold tabular-nums">
              {orders.filter((o) => !o.isTestOrder && o.paymentStatus === 'PAID').length}
            </strong>
          </div>
          <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4">
            <span className="text-[#5C534A] block">Commandes de test isolées</span>
            <strong className="text-2xl font-bold text-amber-700 tabular-nums">
              {orders.filter((o) => Boolean(o.isTestOrder)).length}
            </strong>
          </div>
        </div>
      )}
    </div>
  );
};
