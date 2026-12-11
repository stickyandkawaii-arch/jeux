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
  Ga4PeriodStatsResult,
  Ga4TodayVisitorsResult,
  connectGoogleAnalyticsOAuthPopup,
  fetchGa4PeriodStats,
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
  const [ga4PeriodStats, setGa4PeriodStats] = useState<Ga4PeriodStatsResult | null>(null);
  const [ga4Busy, setGa4Busy] = useState(false);

  const normalizedSavedGaId = normalizeGaMeasurementId(savedGa?.measurementId);
  const normalizedSavedPropId = normalizeGaPropertyId(savedGa?.propertyId);
  const hasActiveGa = isValidGaMeasurementId(normalizedSavedGaId);
  const hasValidPropId = isValidGaPropertyId(normalizedSavedPropId);

  const range = useMemo(
    () => resolvePeriodRange(preset, customStart, customEnd),
    [preset, customStart, customEnd]
  );
  const startDateKey = useMemo(() => getParisDateKey(range.startMs), [range.startMs]);
  const endDateKey = useMemo(() => getParisDateKey(range.endMs), [range.endMs]);

  useEffect(() => {
    setGaIdDraft(savedGa?.measurementId || '');
    setGaPropertyIdDraft(savedGa?.propertyId || '');
    setGaLabelDraft(savedGa?.propertyLabel || '');
    setDisableLocalDraft(savedGa?.disableLocalTracking ?? true);
  }, [savedGa?.measurementId, savedGa?.propertyId, savedGa?.propertyLabel, savedGa?.disableLocalTracking]);

  useEffect(() => {
    if (!hasValidPropId) {
      setGa4Report(null);
      setGa4PeriodStats(null);
      return;
    }
    let cancelled = false;
    fetchGa4TodayVisitors(normalizedSavedPropId, false, normalizedSavedGaId)
      .then((res) => {
        if (!cancelled) setGa4Report(res);
      })
      .catch(() => {});
    fetchGa4PeriodStats(normalizedSavedPropId, startDateKey, endDateKey, false, normalizedSavedGaId)
      .then((res) => {
        if (!cancelled) setGa4PeriodStats(res);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [hasValidPropId, normalizedSavedPropId, normalizedSavedGaId, startDateKey, endDateKey]);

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
        const [rep, periodRep] = await Promise.all([
          fetchGa4TodayVisitors(cleanedProp, true, cleaned),
          fetchGa4PeriodStats(cleanedProp, startDateKey, endDateKey, true, cleaned),
        ]);
        setGa4Report(rep);
        setGa4PeriodStats(periodRep);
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
    const targetMeasId = normalizeGaMeasurementId(gaIdDraft || normalizedSavedGaId);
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
      const [rep, periodRep] = await Promise.all([
        fetchGa4TodayVisitors(targetPropId, true, targetMeasId),
        fetchGa4PeriodStats(targetPropId, startDateKey, endDateKey, true, targetMeasId),
      ]);
      const effectivePropId =
        periodRep.discoveredPropertyId || rep.discoveredPropertyId || targetPropId;

      if (settings && onSaveSettings && effectivePropId !== normalizedSavedPropId) {
        setGaPropertyIdDraft(effectivePropId);
        await onSaveSettings({
          ...settings,
          googleAnalytics: {
            ...settings.googleAnalytics,
            measurementId: targetMeasId || settings.googleAnalytics?.measurementId,
            propertyId: effectivePropId,
            propertyLabel:
              gaLabelDraft.trim().slice(0, 80) ||
              periodRep.discoveredPropertyName ||
              rep.discoveredPropertyName ||
              settings.googleAnalytics?.propertyLabel,
            updatedAt: Date.now(),
          },
          updatedAt: Date.now(),
        });
      }
      setGa4Report(rep);
      setGa4PeriodStats(periodRep);
      notifyGa4MetricsUpdated();
      if (periodRep.ok || rep.ok) {
        const discoveredId = periodRep.discoveredPropertyId || rep.discoveredPropertyId;
        showToast?.(
          discoveredId
            ? `Propriété GA4 n°${discoveredId} détectée : statistiques chargées en direct !`
            : `Google Analytics connecté : ${periodRep.ok ? periodRep.visitors : rep.totalUsers} visiteur(s) sur la période !`
        );
      } else {
        showToast?.(
          periodRep.error || rep.error || 'Impossible de lire cette propriété GA4 avec ce compte Google.'
        );
      }
    } finally {
      setGa4Busy(false);
    }
  };

  const handleRefreshGa4Now = async () => {
    const targetPropId = normalizeGaPropertyId(gaPropertyIdDraft || normalizedSavedPropId);
    const targetMeasId = normalizeGaMeasurementId(gaIdDraft || normalizedSavedGaId);
    if (!isValidGaPropertyId(targetPropId)) return;
    setGa4Busy(true);
    try {
      const [rep, periodRep] = await Promise.all([
        fetchGa4TodayVisitors(targetPropId, true, targetMeasId),
        fetchGa4PeriodStats(targetPropId, startDateKey, endDateKey, true, targetMeasId),
      ]);
      setGa4Report(rep);
      setGa4PeriodStats(periodRep);
      notifyGa4MetricsUpdated();
      if (periodRep.ok || rep.ok) {
        showToast?.(`Statistiques GA4 actualisées (${range.label}).`);
      } else if (periodRep.error || rep.error) {
        showToast?.(periodRep.error || rep.error || 'Erreur GA4');
      }
    } finally {
      setGa4Busy(false);
    }
  };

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

  const ga4Live = Boolean(ga4PeriodStats?.ok);
  const displayMetrics = useMemo(() => {
    if (!ga4PeriodStats?.ok) return currentMetrics;
    const visitors = ga4PeriodStats.visitors;
    const conversionRate = visitors > 0 ? (currentMetrics.ordersCount / visitors) * 100 : 0;
    return {
      ...currentMetrics,
      visitors,
      sessions: ga4PeriodStats.sessions,
      pageViews: ga4PeriodStats.pageViews,
      avgDurationSec: ga4PeriodStats.avgDurationSec,
      bounceRate: ga4PeriodStats.bounceRate,
      engagedRate: ga4PeriodStats.engagedRate,
      conversionRate,
      byDate: ga4PeriodStats.byDate,
      sources: ga4PeriodStats.sources,
      devices: ga4PeriodStats.devices,
      browserMap: ga4PeriodStats.browserMap,
      pageCounts: ga4PeriodStats.pageCounts,
    };
  }, [currentMetrics, ga4PeriodStats]);

  const activeGa4Error = ga4PeriodStats && !ga4PeriodStats.ok ? ga4PeriodStats : ga4Report && !ga4Report.ok ? ga4Report : null;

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
    const rows = displayMetrics.byDate.map((d) => {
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

  const maxDailyVisitors = Math.max(1, ...displayMetrics.byDate.map((d) => d.uniqueVisitors || 0));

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

          {hasValidPropId && activeGa4Error && activeGa4Error.error && (
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs border space-y-2 ${
                activeGa4Error.errorCode === 'NOT_CONFIGURED'
                  ? 'bg-[#FAF7F2] border-[#E5DDD0] text-[#37322D]'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="leading-relaxed flex-1 min-w-[220px]">{activeGa4Error.error}</p>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {activeGa4Error.activationUrl && (
                    <a
                      href={activeGa4Error.activationUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-[#21463A] hover:bg-[#17352B] text-white text-[11px] font-semibold inline-flex items-center gap-1"
                    >
                      <span>Activer Google Analytics Data API</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={ga4Busy}
                    onClick={() => void handleConnectGoogleAnalytics()}
                    className="px-3 py-1.5 rounded-lg border border-[#21463A] bg-white hover:bg-[#EEF6F3] text-[#21463A] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Users className="w-3 h-3" />
                    <span>{ga4Busy ? 'Connexion…' : 'Connecter Google GA4'}</span>
                  </button>
                </div>
              </div>

              <details className="text-[11px] text-[#5C534A] pt-1 border-t border-[#E5DDD0]/80">
                <summary className="cursor-pointer font-semibold text-[#37322D] hover:text-[#21463A]">
                  Mode automatique permanent (optionnel · sans cliquer sur « Connecter »)
                </summary>
                <p className="mt-1.5 leading-relaxed">
                  La connexion 1 clic ci-dessus affiche toutes tes stats Google Analytics ici pour ta session. Pour un chargement 100 % automatique à chaque ouverture (y compris sur stickyandkawaii.eu), ajoute un compte de service Google Cloud en lecteur sur ta propriété GA4 n°{normalizedSavedPropId} puis renseigne les secrets{' '}
                  <code className="px-1 py-0.5 rounded bg-white border border-[#E5DDD0] text-[#1E1B18]">GA4_PROPERTY_ID</code>,{' '}
                  <code className="px-1 py-0.5 rounded bg-white border border-[#E5DDD0] text-[#1E1B18]">GA4_CLIENT_EMAIL</code> et{' '}
                  <code className="px-1 py-0.5 rounded bg-white border border-[#E5DDD0] text-[#1E1B18]">GA4_PRIVATE_KEY</code> dans Cloudflare Workers / <code className="px-1 py-0.5 rounded bg-white border border-[#E5DDD0] text-[#1E1B18]">.env</code>.
                </p>
              </details>
            </div>
          )}
        </form>
      )}

      {/* SUBVIEW: OVERVIEW */}
      {subView === 'overview' && (
        <div className="pt-5 border-t border-[#E5DDD0] space-y-5">
          {/* Primary KPI Row (GA4 Traffic + Real Store Sales) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl p-3.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[#5C534A]">Visiteurs uniques</span>
                {ga4Live ? (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#EEF6F3] text-[#21463A]">
                    GA4
                  </span>
                ) : (
                  deltaBadge(displayMetrics.visitors, displayMetrics.prevVisitors)
                )}
              </div>
              <strong className="text-xl font-bold text-[#1E1B18] tabular-nums mt-1 block">
                {displayMetrics.visitors}
              </strong>
            </div>

            <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl p-3.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[#5C534A]">Sessions</span>
                {ga4Live && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#EEF6F3] text-[#21463A]">
                    GA4
                  </span>
                )}
              </div>
              <strong className="text-xl font-bold text-[#1E1B18] tabular-nums mt-1 block">
                {displayMetrics.sessions}
              </strong>
            </div>

            <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl p-3.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[#5C534A]">Pages vues</span>
                {ga4Live && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#EEF6F3] text-[#21463A]">
                    GA4
                  </span>
                )}
              </div>
              <strong className="text-xl font-bold text-[#1E1B18] tabular-nums mt-1 block">
                {displayMetrics.pageViews}
              </strong>
            </div>

            <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl p-3.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[#5C534A]">Commandes</span>
                {deltaBadge(displayMetrics.ordersCount, displayMetrics.prevOrdersCount)}
              </div>
              <strong className="text-xl font-bold text-[#1E1B18] tabular-nums mt-1 block">
                {displayMetrics.ordersCount}
              </strong>
            </div>

            <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl p-3.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[#5C534A]">CA réel</span>
                {deltaBadge(displayMetrics.revenueCents, displayMetrics.prevRevenueCents)}
              </div>
              <strong className="text-xl font-bold text-[#C83E4D] tabular-nums mt-1 block">
                {formatPriceCents(displayMetrics.revenueCents, currency)}
              </strong>
            </div>

            <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl p-3.5">
              <span className="text-[#5C534A] block">Conversion</span>
              <strong className="text-xl font-bold text-[#21463A] tabular-nums mt-1 block">
                {displayMetrics.conversionRate.toFixed(1)}%
              </strong>
            </div>
          </div>

          {/* Daily Evolution Chart (powered live by Google Analytics 4 when connected) */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-editorial text-base font-bold text-[#1E1B18]">
                Évolution quotidienne (Visiteurs &amp; Pages vues)
              </h3>
              {ga4Live ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EEF6F3] border border-[#C5DDD4] text-[11px] font-semibold text-[#21463A]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Données Google Analytics 4 en direct ({range.label})</span>
                </span>
              ) : hasValidPropId ? (
                <button
                  type="button"
                  disabled={ga4Busy}
                  onClick={() => void handleConnectGoogleAnalytics()}
                  className="px-3 py-1.5 rounded-lg bg-[#21463A] hover:bg-[#17352B] text-white text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>{ga4Busy ? 'Connexion…' : 'Charger mes courbes Google Analytics ici'}</span>
                </button>
              ) : null}
            </div>

            {displayMetrics.byDate.length === 0 ? (
              <div className="text-xs text-[#5C534A] py-6 px-4 text-center bg-[#FAF7F2] rounded-2xl border border-[#E5DDD0] space-y-2">
                <p>
                  {ga4Live
                    ? 'Aucune visite relevée par Google Analytics sur cette période.'
                    : hasValidPropId
                    ? 'Connecte ton compte Google GA4 pour afficher ici la courbe quotidienne de tes visiteurs.'
                    : 'Aucune visite consentante enregistrée sur cette période.'}
                </p>
              </div>
            ) : (
              <div className="flex items-end gap-1.5 h-48 pt-4 px-2 pb-1 bg-[#FAF7F2]/60 rounded-2xl border border-[#E5DDD0] overflow-x-auto">
                {displayMetrics.byDate.map((d) => {
                  const hPct = Math.max(5, Math.round(((d.uniqueVisitors || 0) / maxDailyVisitors) * 100));
                  return (
                    <div
                      key={d.date}
                      title={`${d.date} : ${d.uniqueVisitors || 0} visiteur(s), ${d.sessions || 0} session(s), ${d.pageViews || 0} page(s) vue(s)`}
                      className="flex-1 min-w-[22px] flex flex-col items-center gap-1 h-full justify-end"
                    >
                      <span className="text-[10px] font-bold text-[#1E1B18] tabular-nums">
                        {d.uniqueVisitors || 0}
                      </span>
                      <div
                        className="w-full max-w-[30px] bg-[#C83E4D] rounded-t-md transition-all"
                        style={{ height: `${hPct}%` }}
                      />
                      <span className="text-[9px] text-[#8E8478] font-postal-mono">{d.date.slice(5)}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBVIEW: TRAFFIC */}
      {subView === 'traffic' && (
        <div className="pt-5 border-t border-[#E5DDD0] space-y-5">
          {ga4Live ? (
            <div className="bg-[#EEF6F3] border border-[#C5DDD4] rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#21463A]">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  Données Google Analytics 4 en direct ({normalizedSavedGaId}) · {displayMetrics.visitors} visiteur(s) unique(s) sur la période ({range.label})
                </span>
              </span>
              <button
                type="button"
                disabled={ga4Busy}
                onClick={() => void handleRefreshGa4Now()}
                className="px-2.5 py-1 rounded-lg bg-white border border-[#C5DDD4] text-[#21463A] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-[#FAF7F2]"
              >
                <RefreshCw className={`w-3 h-3 ${ga4Busy ? 'animate-spin' : ''}`} />
                <span>Actualiser</span>
              </button>
            </div>
          ) : hasValidPropId ? (
            <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-[#37322D] leading-relaxed">
                Connecte Google Analytics pour afficher directement ici tes <strong>sources de trafic, appareils, navigateurs et pages les plus vues</strong> ({range.label}).
              </p>
              <button
                type="button"
                disabled={ga4Busy}
                onClick={() => void handleConnectGoogleAnalytics()}
                className="px-3.5 py-2 rounded-xl bg-[#21463A] hover:bg-[#17352B] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" />
                <span>{ga4Busy ? 'Connexion…' : 'Connecter Google GA4'}</span>
              </button>
            </div>
          ) : null}

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4">
              <span className="text-[#5C534A] block">Sessions totales</span>
              <strong className="text-xl font-bold tabular-nums">{displayMetrics.sessions}</strong>
            </div>
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4">
              <span className="text-[#5C534A] block">Pages vues</span>
              <strong className="text-xl font-bold tabular-nums">{displayMetrics.pageViews}</strong>
            </div>
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4">
              <span className="text-[#5C534A] block">Temps moyen session</span>
              <strong className="text-xl font-bold tabular-nums">{displayMetrics.avgDurationSec}s</strong>
            </div>
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4">
              <span className="text-[#5C534A] block">Taux de rebond</span>
              <strong className="text-xl font-bold tabular-nums">{displayMetrics.bounceRate.toFixed(1)}%</strong>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-5 space-y-3">
              <h3 className="font-editorial text-base font-bold">Sources de trafic</h3>
              {renderTopEntries(displayMetrics.sources)}
            </div>
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-5 space-y-3">
              <h3 className="font-editorial text-base font-bold">Appareils &amp; Navigateurs</h3>
              {renderTopEntries(displayMetrics.devices)}
              <div className="pt-2 border-t border-[#E5DDD0]">
                {renderTopEntries(displayMetrics.browserMap)}
              </div>
            </div>
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-5 space-y-3">
              <h3 className="font-editorial text-base font-bold">Pages les plus consultées</h3>
              {renderTopEntries(displayMetrics.pageCounts)}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-5 space-y-3">
              <h3 className="font-editorial text-base font-bold">Recherches boutique</h3>
              {renderTopEntries(displayMetrics.searchTerms)}
            </div>
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-5 space-y-3">
              <h3 className="font-editorial text-base font-bold">Recherches sans résultat</h3>
              {renderTopEntries(displayMetrics.zeroSearchTerms)}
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
