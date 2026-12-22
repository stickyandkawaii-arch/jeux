import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  BarChart2,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  CheckSquare,
  ClipboardList,
  Cloud,
  Code2,
  CreditCard,
  Download,
  Edit3,
  Eye,
  FileText,
  Flame,
  FolderOpen,
  FolderPlus,
  Gift,
  Globe,
  GripVertical,
  HelpCircle,
  Layers,
  Mail,
  MessageSquare,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Square,
  Star,
  Tag,
  Trash2,
  Truck,
  Undo2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  ContactPageSettings,
  CustomSiteAmbiance,
  HomePageSettings,
  MailClubPageSettings,
  ShopAnalyticsDailyDoc,
  ShopCartRecord,
  ShopCollectionCategory,
  ShopCustomerProfile,
  ShopEmailTemplateKey,
  ShopNewsletterSubscriber,
  ShopOrder,
  ShopOrderRefundRecord,
  ShopOrderStatus,
  ShopProduct,
  ShopPromoCode,
  ShopReminderLog,
  ShopReturnCase,
  ShopShippingRule,
  ShopShippingZone,
  ShopStoreSettings,
  ShopSubscription,
  ShopSupportTicket,
  SiteThemeMode,
} from '../../types';
import {
  CALAIS_PICKUP_SHIPPING_RULE,
  ORDER_STATUS_META,
  SHOP_CATEGORY_LABELS,
  formatPriceCents,
  getEffectiveProductStock,
  isPickupShippingRule,
  isShopProductVisible,
  markCalaisPickupDismissed,
  mergeWithLaPosteProShippingRules,
} from '../../data/defaultShopSettings';
import { buildThemedShopEmailHtml, getMissingLegalFields } from '../../data/defaultLegalContent';
import {
  ImportedProductDraft,
  buildShopProductFromDraft,
  exportOrdersToCsv,
  exportProductsToJson,
  parseAndMergeProductsJson,
  parseSumupProductsCsv,
  resolveSumupCategory,
} from '../../utils/shopImportExport';
import {
  buildOrderEmailVariables,
  getEffectiveCompanySettings,
  loadShopAnalyticsDaily,
  loadShopCarts,
  loadShopReminderLogs,
  saveShopCart,
  saveShopReminderLog,
  sendShopTemplateEmail,
} from '../../utils/shopDataService';
import {
  SITE_THEMES_META,
  applySiteAmbianceToDom,
  getActiveCustomAmbianceFromSettings,
  getCustomAmbiancesFromSettings,
  normalizeSiteThemeMode,
} from '../../utils/siteTheme';
import { AmbianceCreatorModal } from '../common/AmbianceCreatorModal';
import {
  ShopInvoiceData,
  buildOrderInvoiceData,
} from '../../utils/shopInvoiceGenerator';
import { getThumbnailCropStyle } from '../../utils/thumbnailCrop';
import firestoreRulesRaw from '../../../firestore.rules?raw';
import { ShopProductEditorPage } from './ShopProductEditorPage';
import {
  buildCentralizedFormatCatalog,
  getEffectiveVariantMode,
  getIllustrationProductFormatMeta,
} from '../../utils/illustrationVariants';
import {
  loadAdminOrderSecretsMap,
  restockOrderViaServer,
} from '../../utils/adminBoxService';
import { ShopAdminSubscriptionsTab } from './ShopAdminSubscriptionsTab';
import { ShopInvoiceModal } from './ShopInvoiceModal';
import { ShopBVAnalyticsTab } from './bv/ShopBVAnalyticsTab';
import { ShopBVAbandonedCartsTab } from './bv/ShopBVAbandonedCartsTab';
import { ShopBVLoyaltyTab } from './bv/ShopBVLoyaltyTab';
import { ShopBVReviewsTab } from './bv/ShopBVReviewsTab';
import { BulkDeleteVariantTarget, ShopBVStocksTab } from './bv/ShopBVStocksTab';
import { loadAndPurgeMailClubExclusivesAdmin } from '../../utils/mailClubExclusivesService';
import {
  Ga4TodayVisitorsResult,
  fetchGa4TodayVisitors,
  isValidGaPropertyId,
  normalizeGaPropertyId,
} from '../../utils/googleAnalyticsDataApi';
import { getParisDateKey } from '../../utils/shopAnalytics';
import {
  BVCustomersTab,
  BVFlashSalesTab,
  BVLegalAndEmailsTab,
  BVNewsletterTab,
  BVReturnsTab,
  BVSupportTicketsTab,
} from './ShopAdminOperationsTabs';
import { BVFaqTab } from './BVFaqTab';
import { ShopBulkDatesModal } from './ShopBulkDatesModal';
import { ShopCategoryOrganizerModal } from './ShopCategoryOrganizerModal';
import { ShopBVCloudBackupTab } from './bv/ShopBVCloudBackupTab';
import { ShopBVPaymentTestsPanel } from './bv/ShopBVPaymentTestsPanel';
import { BVCloudBackupSnapshotData } from '../../utils/bvCloudBackupService';
import { DEFAULT_HOME_SETTINGS } from '../../data/defaultHomeSettings';
import { DEFAULT_MAIL_CLUB_SETTINGS } from '../../data/defaultMailClubSettings';
import { DEFAULT_CONTACT_SETTINGS } from '../../data/defaultContactSettings';

export type ShopBVTab =
  | 'orders'
  | 'subscriptions'
  | 'mailclub_exclusives'
  | 'products'
  | 'flash_sales'
  | 'stock'
  | 'shipping'
  | 'promos'
  | 'customers'
  | 'support'
  | 'returns'
  | 'reviews'
  | 'newsletter'
  | 'analytics'
  | 'abandoned_carts'
  | 'loyalty'
  | 'legal_emails'
  | 'import'
  | 'faq'
  | 'cloud_backup';

interface ShopAdminBVProps {
  products: ShopProduct[];
  orders: ShopOrder[];
  subscriptions?: ShopSubscription[];
  customers?: ShopCustomerProfile[];
  newsletterSubscribers?: ShopNewsletterSubscriber[];
  supportTickets?: ShopSupportTicket[];
  returnCases?: ShopReturnCase[];
  settings: ShopStoreSettings;
  homeSettings?: HomePageSettings;
  contactSettings?: ContactPageSettings;
  mailClubSettings?: MailClubPageSettings;
  isFirebaseAuthed: boolean;
  initialTab?: ShopBVTab;
  initialProductId?: string | null;
  initialNavigationKey?: number;
  currentUserEmail?: string;
  carts?: ShopCartRecord[];
  reminderLogs?: ShopReminderLog[];
  analyticsDaily?: ShopAnalyticsDailyDoc[];
  onSaveProduct: (product: ShopProduct) => Promise<void> | void;
  onBulkImportProducts: (items: ShopProduct[]) => Promise<void> | void;
  onDeleteProduct: (productId: string) => Promise<void> | void;
  onSaveSettings: (next: ShopStoreSettings) => Promise<void> | void;
  onUpdateOrder: (orderId: string, updates: Partial<ShopOrder>) => Promise<void> | void;
  onDeleteOrder?: (orderId: string) => Promise<void> | void;
  onSaveSubscription?: (sub: ShopSubscription) => Promise<void> | void;
  onDeleteSubscription?: (subId: string) => Promise<void> | void;
  onReloadSubscriptions?: () => Promise<void> | void;
  onSaveCustomer?: (customer: ShopCustomerProfile) => Promise<void> | void;
  onDeleteCustomerData?: (
    email: string,
    profile?: ShopCustomerProfile
  ) => Promise<{ emailSent: boolean; error?: string }>;
  onSaveNewsletterSubscriber?: (sub: ShopNewsletterSubscriber) => Promise<void> | void;
  onSaveSupportTicket?: (ticket: ShopSupportTicket) => Promise<void> | void;
  onDeleteSupportTicket?: (ticketId: string) => Promise<void> | void;
  onSaveReturnCase?: (rc: ShopReturnCase) => Promise<void> | void;
  onSaveCart?: (cart: ShopCartRecord) => Promise<void> | void;
  onSaveReminderLog?: (log: ShopReminderLog) => Promise<void> | void;
  onRestoreFromCloudBackup?: (
    snapshot: BVCloudBackupSnapshotData,
    onProgress?: (percent: number, label: string) => void
  ) => Promise<void>;
  lastSyncTime?: number | null;
  isSyncingCloud?: boolean;
  isRestoringCloud?: boolean;
  onManualCloudSync?: () => Promise<void>;
  onManualCloudRestore?: () => Promise<void>;
  onExportGamesJson?: () => void;
  onImportGamesJson?: (file: File) => Promise<void>;
  onSyncServerProducts?: (nextProducts: ShopProduct[]) => Promise<void> | void;
  onPreviewProduct?: (product: ShopProduct) => void;
  onBackToShop: () => void;
}

function centsToEurInput(cents?: number): string {
  if (typeof cents !== 'number' || !Number.isFinite(cents) || cents === 0) return '';
  return (cents / 100).toFixed(2).replace('.', ',');
}

function eurInputToCents(raw: string): number {
  const clean = String(raw || '').replace(/[^\d.,]/g, '').replace(',', '.');
  const val = parseFloat(clean);
  return Number.isFinite(val) && val >= 0 ? Math.round(val * 100) : 0;
}

export const ShopAdminBV: React.FC<ShopAdminBVProps> = ({
  products,
  orders,
  subscriptions = [],
  customers = [],
  newsletterSubscribers = [],
  supportTickets = [],
  returnCases = [],
  settings,
  homeSettings,
  contactSettings,
  mailClubSettings,
  isFirebaseAuthed,
  initialTab = 'orders',
  initialProductId = null,
  initialNavigationKey = 0,
  currentUserEmail,
  carts: initialCarts = [],
  reminderLogs: initialReminderLogs = [],
  analyticsDaily: initialAnalyticsDaily = [],
  onSaveProduct,
  onBulkImportProducts,
  onDeleteProduct,
  onSaveSettings,
  onUpdateOrder,
  onDeleteOrder,
  onSaveSubscription,
  onDeleteSubscription,
  onReloadSubscriptions,
  onSaveCustomer,
  onDeleteCustomerData,
  onSaveNewsletterSubscriber,
  onSaveSupportTicket,
  onDeleteSupportTicket,
  onSaveReturnCase,
  onSaveCart,
  onSaveReminderLog,
  onRestoreFromCloudBackup,
  lastSyncTime = null,
  isSyncingCloud = false,
  isRestoringCloud = false,
  onManualCloudSync,
  onManualCloudRestore,
  onExportGamesJson,
  onImportGamesJson,
  onSyncServerProducts,
  onPreviewProduct,
  onBackToShop,
}) => {
  const currency = settings.currency || 'EUR';
  const [activeTab, setActiveTab] = useState<ShopBVTab>(
    initialProductId
      ? 'products'
      : initialTab === 'mailclub_exclusives'
      ? 'subscriptions'
      : initialTab
  );
  const [mailClubInitialSubView, setMailClubInitialSubView] = useState<'subscribers' | 'exclusives'>(
    initialTab === 'mailclub_exclusives' ? 'exclusives' : 'subscribers'
  );
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [cartsList, setCartsList] = useState<ShopCartRecord[]>(initialCarts || []);
  const [reminderLogsList, setReminderLogsList] = useState<ShopReminderLog[]>(initialReminderLogs || []);
  const [analyticsDailyList, setAnalyticsDailyList] = useState<ShopAnalyticsDailyDoc[]>(initialAnalyticsDaily || []);
  const [ga4TodayReport, setGa4TodayReport] = useState<Ga4TodayVisitorsResult | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 2800);
  };

  useEffect(() => {
    if (initialProductId) {
      setActiveTab('products');
      setEditingProductId(initialProductId);
      setProductEditorMode('edit');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (initialTab === 'mailclub_exclusives') {
      setActiveTab('subscriptions');
      setMailClubInitialSubView('exclusives');
      setEditingProductId(null);
      setProductEditorMode('list');
    } else {
      setActiveTab(initialTab);
      if (initialTab === 'subscriptions') {
        setMailClubInitialSubView('subscribers');
      }
      setEditingProductId(null);
      setProductEditorMode('list');
    }
  }, [initialTab, initialProductId, initialNavigationKey]);

  useEffect(() => {
    loadShopCarts()
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) setCartsList(data);
      })
      .catch(() => {});
    loadShopReminderLogs()
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) setReminderLogsList(data);
      })
      .catch(() => {});
    loadShopAnalyticsDaily()
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) setAnalyticsDailyList(data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const propId = normalizeGaPropertyId(settings.googleAnalytics?.propertyId);
    const measId = settings.googleAnalytics?.measurementId;
    const refreshGa4 = () => {
      if (!isValidGaPropertyId(propId)) {
        setGa4TodayReport(null);
        return;
      }
      fetchGa4TodayVisitors(propId, false, measId)
        .then((res) => setGa4TodayReport(res))
        .catch(() => {});
    };
    refreshGa4();
    window.addEventListener('sk-ga4-refreshed', refreshGa4);
    return () => window.removeEventListener('sk-ga4-refreshed', refreshGa4);
  }, [settings.googleAnalytics?.propertyId, settings.googleAnalytics?.measurementId, settings.googleAnalytics?.updatedAt]);

  const handleSaveReminderLog = async (log: ShopReminderLog) => {
    try {
      await saveShopReminderLog(log);
      onSaveReminderLog?.(log);
    } catch {}
    setReminderLogsList((prev) => [log, ...prev]);
  };

  // SumUp & PayPal API Status check
  const [sumupStatus, setSumupStatus] = useState<{
    checked: boolean;
    configured: boolean;
    mode?: string;
    currency: string;
    testMode?: boolean;
    blocked?: boolean;
    isOfficialApi?: boolean;
    hasRealCredentials?: boolean;
    hasSandboxCredentials?: boolean;
    apiKeyFormat?: string;
    merchantCodeSet?: boolean;
  }>({ checked: false, configured: false, currency: 'EUR', testMode: false });

  const [paypalStatus, setPaypalStatus] = useState<{
    checked: boolean;
    configured: boolean;
    mode: string;
    currency: string;
    testMode?: boolean;
    clientId?: string;
    isOfficialApi?: boolean;
    hasRealCredentials?: boolean;
    hasSandboxCredentials?: boolean;
  }>({ checked: false, configured: false, mode: 'sandbox_simulator', currency: 'EUR', testMode: true });

  const [activeInvoice, setActiveInvoice] = useState<ShopInvoiceData | null>(null);
  const [copiedRules, setCopiedRules] = useState(false);
  const [showRulesPreview, setShowRulesPreview] = useState(false);

  const activeThemeMode: SiteThemeMode = normalizeSiteThemeMode(settings.siteTheme);
  const customAmbiances = useMemo(() => getCustomAmbiancesFromSettings(settings), [settings]);
  const activeCustomAmbiance = useMemo(
    () => getActiveCustomAmbianceFromSettings(settings),
    [settings]
  );
  const [ambianceModalOpen, setAmbianceModalOpen] = useState(false);
  const [editingAmbiance, setEditingAmbiance] = useState<CustomSiteAmbiance | null>(null);

  const handleSelectSiteTheme = async (mode: SiteThemeMode) => {
    const baseCompany = getEffectiveCompanySettings(settings);
    applySiteAmbianceToDom(mode, null);
    await onSaveSettings({
      ...settings,
      siteTheme: mode,
      companySettings: {
        ...baseCompany,
        customAmbiances,
        activeCustomAmbianceId: '',
      },
      updatedAt: Date.now(),
    });
    showToast(`Ambiance « ${SITE_THEMES_META[mode].label} » activée sur tout le site et les e-mails !`);
  };

  const handleSelectCustomAmbiance = async (ambiance: CustomSiteAmbiance) => {
    const baseCompany = getEffectiveCompanySettings(settings);
    applySiteAmbianceToDom(ambiance.baseTheme, ambiance);
    await onSaveSettings({
      ...settings,
      siteTheme: ambiance.baseTheme,
      companySettings: {
        ...baseCompany,
        customAmbiances,
        activeCustomAmbianceId: ambiance.id,
      },
      updatedAt: Date.now(),
    });
    showToast(`Ambiance « ${ambiance.name} » activée sur tout le site et les e-mails !`);
  };

  const handleSaveCustomAmbianceInBV = async (saved: CustomSiteAmbiance) => {
    const baseCompany = getEffectiveCompanySettings(settings);
    const exists = customAmbiances.some((a) => a.id === saved.id);
    const nextList = exists
      ? customAmbiances.map((a) => (a.id === saved.id ? saved : a))
      : [...customAmbiances, saved];
    applySiteAmbianceToDom(saved.baseTheme, saved);
    await onSaveSettings({
      ...settings,
      siteTheme: saved.baseTheme,
      companySettings: {
        ...baseCompany,
        customAmbiances: nextList,
        activeCustomAmbianceId: saved.id,
      },
      updatedAt: Date.now(),
    });
    showToast(
      exists
        ? `Ambiance « ${saved.name} » mise à jour dans le BV et l’accueil !`
        : `Nouvelle ambiance « ${saved.name} » créée et disponible dans le BV et le nouvel accueil !`
    );
  };

  const handleDeleteCustomAmbianceInBV = async (ambianceId: string) => {
    const baseCompany = getEffectiveCompanySettings(settings);
    const target = customAmbiances.find((a) => a.id === ambianceId);
    const nextList = customAmbiances.filter((a) => a.id !== ambianceId);
    const wasActive = activeCustomAmbiance?.id === ambianceId;
    const nextBaseTheme = wasActive ? target?.baseTheme || activeThemeMode : activeThemeMode;
    if (wasActive) {
      applySiteAmbianceToDom(nextBaseTheme, null);
    }
    await onSaveSettings({
      ...settings,
      siteTheme: nextBaseTheme,
      companySettings: {
        ...baseCompany,
        customAmbiances: nextList,
        activeCustomAmbianceId: wasActive ? '' : activeCustomAmbiance?.id || '',
      },
      updatedAt: Date.now(),
    });
    showToast(`Ambiance « ${target?.name || 'personnalisée'} » supprimée.`);
  };

  const handleCopyFirestoreRules = async () => {
    try {
      await navigator.clipboard.writeText(firestoreRulesRaw);
      setCopiedRules(true);
      showToast('Règles Firestore (firestore.rules) copiées dans le presse-papiers !');
      setTimeout(() => setCopiedRules(false), 3000);
    } catch {
      setShowRulesPreview(true);
      showToast('Copie automatique bloquée — sélectionne le texte affiché ci-dessous.');
    }
  };

  useEffect(() => {
    fetch('/api/sumup/status')
      .then((r) => r.json())
      .then((data) =>
        setSumupStatus({
          checked: true,
          configured: Boolean(data?.configured),
          mode: data?.mode,
          currency: data?.currency || 'EUR',
          testMode: Boolean(data?.testMode),
          blocked: Boolean(data?.blocked),
          isOfficialApi: data?.isOfficialApi,
          hasRealCredentials: Boolean(data?.hasRealCredentials),
          hasSandboxCredentials: Boolean(data?.hasSandboxCredentials),
          apiKeyFormat: data?.apiKeyFormat,
          merchantCodeSet: Boolean(data?.merchantCodeSet),
        })
      )
      .catch(() => setSumupStatus({ checked: true, configured: false, currency: 'EUR', testMode: false }));

    fetch('/api/paypal/status')
      .then((r) => r.json())
      .then((data) =>
        setPaypalStatus({
          checked: true,
          configured: Boolean(data?.configured),
          mode: data?.mode || 'sandbox_simulator',
          currency: data?.currency || 'EUR',
          testMode: Boolean(data?.testMode),
          clientId: data?.clientId || '',
          isOfficialApi: Boolean(data?.isOfficialApi),
          hasRealCredentials: Boolean(data?.hasRealCredentials),
          hasSandboxCredentials: Boolean(data?.hasSandboxCredentials),
        })
      )
      .catch(() =>
        setPaypalStatus({
          checked: true,
          configured: false,
          mode: 'sandbox_simulator',
          currency: 'EUR',
          testMode: true,
        })
      );
  }, []);

  // =========================================================================
  // KPI METRICS (Excluded test orders from real sales and preparation queues)
  // =========================================================================
  const paidOrders = useMemo(
    () => orders.filter((o) => o.paymentStatus === 'PAID' && !o.isTestOrder),
    [orders]
  );
  const totalRevenueCents = useMemo(
    () => paidOrders.reduce((sum, o) => sum + (o.totalCents || 0), 0),
    [paidOrders]
  );
  const isMailClubShopOrder = (o: ShopOrder): boolean => {
    const items = o.items || [];
    if (items.length === 0) return false;
    return items.every((it) => {
      const hay = `${it.productId || ''} ${it.name || ''} ${it.sku || ''}`.toLowerCase();
      return hay.includes('mail club') || hay.includes('mail_club') || hay.includes('mailclub');
    });
  };

  const ordersToPrepareCount = useMemo(
    () =>
      orders.filter(
        (o) =>
          !o.isTestOrder &&
          !isMailClubShopOrder(o) &&
          (o.fulfillmentStatus === 'paid_to_prepare' || o.fulfillmentStatus === 'preparing')
      ).length,
    [orders]
  );

  const todayParisKey = getParisDateKey();
  const todayAnalyticsDoc = useMemo(
    () => analyticsDailyList.find((d) => d.date === todayParisKey),
    [analyticsDailyList, todayParisKey]
  );

  const todayUniqueVisitorsKpi = useMemo(() => {
    if (ga4TodayReport?.ok) {
      return {
        value: String(ga4TodayReport.totalUsers),
        sub: 'GA4 auj.',
        hasValue: true,
        tooltip: `Google Analytics 4 aujourd’hui : ${ga4TodayReport.totalUsers} visiteur(s) unique(s) · Cliquer pour Statistiques`,
      };
    }
    if (typeof todayAnalyticsDoc?.uniqueVisitors === 'number') {
      return {
        value: String(todayAnalyticsDoc.uniqueVisitors),
        sub: 'Ce jour',
        hasValue: true,
        tooltip: 'Visiteurs uniques consentants aujourd’hui · Cliquer pour Statistiques',
      };
    }
    if (settings.googleAnalytics?.measurementId || settings.googleAnalytics?.propertyId) {
      return {
        value: '—',
        sub: 'Config. GA4',
        hasValue: false,
        tooltip: 'Connecte Google Analytics dans Statistiques pour lire les visiteurs uniques du jour',
      };
    }
    return {
      value: '0',
      sub: 'Ce jour',
      hasValue: false,
      tooltip: 'Statistiques & Google Analytics · Cliquer pour ouvrir',
    };
  }, [ga4TodayReport, todayAnalyticsDoc, settings.googleAnalytics?.measurementId, settings.googleAnalytics?.propertyId]);
  const lowStockCount = useMemo(() => {
    let count = 0;
    const nowMs = Date.now();
    for (const p of products) {
      if (!isShopProductVisible(p, nowMs)) continue;
      const th = p.lowStockThreshold ?? settings.lowStockDefaultThreshold ?? 3;
      if (Array.isArray(p.variants) && p.variants.length > 0) {
        for (const v of p.variants) {
          if (Math.max(0, Math.round(v.stock || 0)) <= th) {
            count += 1;
          }
        }
      } else if (Math.max(0, Math.round(p.stock || 0)) <= th) {
        count += 1;
      }
    }
    return count;
  }, [products, settings.lowStockDefaultThreshold]);

  const waitingPhotoProductsCount = useMemo(
    () => products.filter((p) => Boolean(p.seo?.needsNewPhoto)).length,
    [products]
  );

  const openTicketsCount = useMemo(
    () => supportTickets.filter((t) => t.status !== 'resolue' && t.status !== 'cloturee').length,
    [supportTickets]
  );
  const openReturnsCount = useMemo(
    () =>
      returnCases.filter(
        (r) => r.status !== 'remboursement_effectue' && r.status !== 'dossier_cloture'
      ).length,
    [returnCases]
  );
  const missingLegalCount = useMemo(
    () => getMissingLegalFields(getEffectiveCompanySettings(settings)).length,
    [settings]
  );

  // =========================================================================
  // TAB 1: ORDERS STATE (Details open ONLY when clicking the orderNumber)
  // =========================================================================
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'pending_only' | 'all' | 'anomaly_only' | ShopOrderStatus>('pending_only');
  const [orderTypeFilter, setOrderTypeFilter] = useState<'all' | 'real_only' | 'test_only'>('all');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [orderFulfillmentDraft, setOrderFulfillmentDraft] = useState<ShopOrderStatus>('paid_to_prepare');
  const [orderCarrierDraft, setOrderCarrierDraft] = useState('');
  const [orderTrackingNumDraft, setOrderTrackingNumDraft] = useState('');
  const [orderTrackingUrlDraft, setOrderTrackingUrlDraft] = useState('');
  const [orderAdminNotesDraft, setOrderAdminNotesDraft] = useState('');
  const [savingOrder, setSavingOrder] = useState(false);
  const [shippingNotifyBusy, setShippingNotifyBusy] = useState(false);
  const [trackingCheckBusy, setTrackingCheckBusy] = useState(false);
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<string | null>(null);
  const [confirmPurgeTests, setConfirmPurgeTests] = useState(false);

  // SumUp / PayPal order cancellation & refund state
  const [refundModalOrder, setRefundModalOrder] = useState<ShopOrder | null>(null);
  const [cancellationType, setCancellationType] = useState<'full' | 'partial' | 'custom'>('full');
  const [selectedCancelItems, setSelectedCancelItems] = useState<Record<number, number>>({});
  const [cancelRefundShipping, setCancelRefundShipping] = useState(false);
  const [cancelRestock, setCancelRestock] = useState(true);
  const [cancelReasonPreset, setCancelReasonPreset] = useState('Rupture de stock imprévue à l’atelier');
  const [cancelReasonCustom, setCancelReasonCustom] = useState('');
  const [cancelApologyMessage, setCancelApologyMessage] = useState('');
  const [cancelSendEmail, setCancelSendEmail] = useState(true);
  const [refundAmountStr, setRefundAmountStr] = useState('');
  const [refundBusy, setRefundBusy] = useState(false);
  const [refundError, setRefundError] = useState<string | null>(null);

  const testOrdersCount = useMemo(() => orders.filter((o) => o.isTestOrder).length, [orders]);

  const pendingOrdersCount = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.fulfillmentStatus !== 'delivered' &&
          o.fulfillmentStatus !== 'cancelled' &&
          o.fulfillmentStatus !== 'refunded'
      ).length,
    [orders]
  );

  const anomalyOrders = useMemo(
    () => orders.filter((o) => Boolean(o.trackingAnomaly) && o.fulfillmentStatus !== 'delivered'),
    [orders]
  );

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return [...orders]
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      .filter((o) => {
        if (orderTypeFilter === 'real_only' && o.isTestOrder) return false;
        if (orderTypeFilter === 'test_only' && !o.isTestOrder) return false;
        if (orderStatusFilter === 'pending_only') {
          if (
            o.fulfillmentStatus === 'delivered' ||
            o.fulfillmentStatus === 'cancelled' ||
            o.fulfillmentStatus === 'refunded'
          ) {
            return false;
          }
        } else if (orderStatusFilter === 'anomaly_only') {
          if (!o.trackingAnomaly) return false;
        } else if (orderStatusFilter !== 'all' && o.fulfillmentStatus !== orderStatusFilter) {
          return false;
        }
        if (q) {
          const hay = `${o.orderNumber} ${o.customer.fullName} ${o.customer.email} ${o.sumupTransactionCode || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [orders, orderSearch, orderStatusFilter, orderTypeFilter]);

  // NEVER auto-select an order; only open when admin clicks explicitly on the orderNumber
  const selectedOrder = useMemo(
    () => (selectedOrderId ? orders.find((o) => o.id === selectedOrderId) || null : null),
    [orders, selectedOrderId]
  );

  const [adminOrderSecretsMap, setAdminOrderSecretsMap] = useState<Record<string, any>>({});

  useEffect(() => {
    if (selectedOrder) {
      setOrderFulfillmentDraft(selectedOrder.fulfillmentStatus);
      setOrderCarrierDraft(selectedOrder.shippingCarrier || 'La Poste · Lettre suivie');
      setOrderTrackingNumDraft(selectedOrder.trackingNumber || '');
      setOrderTrackingUrlDraft(selectedOrder.trackingUrl || '');
      setOrderAdminNotesDraft(selectedOrder.adminNotes || '');
      setConfirmDeleteOrderId(null);

      const hasBox = (selectedOrder.items || []).some(
        (it) => it.boxMode === 'surprise' || it.boxMode === 'custom'
      );
      if (hasBox) {
        loadAdminOrderSecretsMap([selectedOrder.id])
          .then((map) => {
            if (map && Object.keys(map).length > 0) {
              setAdminOrderSecretsMap((prev) => ({ ...prev, ...map }));
            }
          })
          .catch(() => {});
      }
    }
  }, [selectedOrder?.id]);

  // Silently purge expired past-month Mail Club exclusives from Firestore when admin opens BV
  const exclusivePurgedRef = useRef(false);
  useEffect(() => {
    if (!isFirebaseAuthed || exclusivePurgedRef.current) return;
    exclusivePurgedRef.current = true;
    void loadAndPurgeMailClubExclusivesAdmin().catch(() => {});
  }, [isFirebaseAuthed]);

  const handleSaveOrderDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setSavingOrder(true);
    try {
      await onUpdateOrder(selectedOrder.id, {
        fulfillmentStatus: orderFulfillmentDraft,
        shippingCarrier: orderCarrierDraft.trim() || undefined,
        trackingNumber: orderTrackingNumDraft.trim() || undefined,
        trackingUrl: orderTrackingUrlDraft.trim() || undefined,
        adminNotes: orderAdminNotesDraft.trim() || undefined,
      });
      showToast(`Commande ${selectedOrder.orderNumber} mise à jour.`);
    } finally {
      setSavingOrder(false);
    }
  };

  const handleShipAndNotifyCustomer = async () => {
    if (!selectedOrder) return;
    if (!orderCarrierDraft.trim() || !orderTrackingNumDraft.trim()) {
      showToast('Indique le transporteur et le numéro de suivi avant de notifier le client.');
      return;
    }
    setShippingNotifyBusy(true);
    try {
      const now = Date.now();
      const updates: Partial<ShopOrder> = {
        fulfillmentStatus: 'shipped',
        shippingCarrier: orderCarrierDraft.trim(),
        trackingNumber: orderTrackingNumDraft.trim(),
        trackingUrl: orderTrackingUrlDraft.trim() || undefined,
        shippedAt: selectedOrder.shippedAt || now,
        shippingEmailSentAt: now,
        adminNotes: orderAdminNotesDraft.trim() || undefined,
      };
      await onUpdateOrder(selectedOrder.id, updates);
      setOrderFulfillmentDraft('shipped');

      const mergedOrder: ShopOrder = { ...selectedOrder, ...updates };
      const emailRes = await sendShopTemplateEmail({
        settings,
        templateKey: 'order_shipped_customer',
        to: selectedOrder.customer.email,
        variables: buildOrderEmailVariables(mergedOrder),
        isTest: Boolean(selectedOrder.isTestOrder),
      });

      showToast(
        emailRes.sent
          ? `Commande ${selectedOrder.orderNumber} marquée expédiée et e-mail de suivi envoyé à ${selectedOrder.customer.email} !`
          : `Expédition enregistrée (configure BREVO_API_KEY / SMTP pour l’envoi réel : ${emailRes.error || 'mode aperçu'}).`
      );
    } finally {
      setShippingNotifyBusy(false);
    }
  };

  const handleCheckParcelTrackings = async (silent = false) => {
    const shippedWithTrack = orders.filter(
      (o) => o.fulfillmentStatus === 'shipped' && String(o.trackingNumber || '').trim().length > 0
    );
    if (shippedWithTrack.length === 0) {
      if (!silent) {
        showToast('Aucune commande au statut « Expédiée » avec numéro de suivi à vérifier.');
      }
      return;
    }
    setTrackingCheckBusy(true);
    try {
      const res = await fetch('/api/shop/track-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orders }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        if (!silent) showToast(data?.error || 'Impossible de vérifier les suivis colis.');
        return;
      }
      const updatesList = Array.isArray(data.updates) ? data.updates : [];
      for (const u of updatesList) {
        await onUpdateOrder(u.orderId, {
          fulfillmentStatus: (u.fulfillmentStatus as ShopOrderStatus) || 'shipped',
          deliveredAt: u.deliveredAt,
          trackingAnomaly: Boolean(u.trackingAnomaly),
          trackingAnomalyNote: u.trackingAnomalyNote,
          trackingLastStatusText: u.trackingLastStatusText,
          trackingLastCheckedAt: u.trackingLastCheckedAt,
        });
      }
      if (!silent) {
        showToast(
          `Suivi vérifié sur ${data.checkedCount || 0} colis : ${data.deliveredCount || 0} passée(s) en « Terminée », ${data.anomalyCount || 0} anomalie(s) détectée(s).`
        );
      }
    } catch (err: any) {
      if (!silent) showToast(err?.message || 'Erreur lors de la vérification des suivis.');
    } finally {
      setTrackingCheckBusy(false);
    }
  };

  const openRefundModalForOrder = (ord: ShopOrder) => {
    const remaining = Math.max(0, (ord.totalCents || 0) - (ord.refundedCents || 0));
    setRefundModalOrder(ord);
    setCancellationType('full');
    setRefundAmountStr(centsToEurInput(remaining));
    setCancelRefundShipping(false);
    setCancelRestock(true);
    setCancelReasonPreset('Rupture de stock imprévue à l’atelier');
    setCancelReasonCustom('');
    setCancelSendEmail(true);
    setRefundError(null);

    const initialItemMap: Record<number, number> = {};
    (ord.items || []).forEach((it, idx) => {
      initialItemMap[idx] = it.quantity;
    });
    setSelectedCancelItems(initialItemMap);

    const firstName = ord.customer.fullName?.split(' ')[0] || 'Client(e)';
    const paymentName = ord.paymentProvider === 'paypal' ? 'PayPal' : 'SumUp';
    const defaultMsg = `Bonjour ${firstName},

Nous vous prions de bien vouloir accepter nos plus sincères excuses pour ce désagrément indépendant de notre volonté.

En raison d'une rupture de stock imprévue à l'atelier, nous sommes contraints d'annuler votre commande n° ${ord.orderNumber}.

Le montant total de ${formatPriceCents(remaining, ord.currency)} vous a été immédiatement recrédité sur votre moyen de paiement initial (${paymentName}). Selon les délais interbancaires, ce remboursement apparaîtra sur votre compte sous 2 à 5 jours ouvrés.

Nous restons à votre entière écoute pour toute question et vous remercions chaleureusement pour votre compréhension et votre confiance.

Bien cordialement,
L'Atelier Sticky & Kawaii`;
    setCancelApologyMessage(defaultMsg);
  };

  const updateApologyMessageTemplate = (
    type: 'full' | 'partial' | 'custom',
    reasonText: string,
    itemsMap: Record<number, number>,
    amountCents: number,
    ord: ShopOrder
  ) => {
    const firstName = ord.customer.fullName?.split(' ')[0] || 'Client(e)';
    const paymentName = ord.paymentProvider === 'paypal' ? 'PayPal' : 'SumUp';
    const formattedAmount = formatPriceCents(amountCents, ord.currency);

    if (type === 'full') {
      return `Bonjour ${firstName},

Nous vous prions de bien vouloir accepter nos plus sincères excuses pour ce désagrément indépendant de notre volonté.

En raison de : ${reasonText}, nous sommes contraints d'annuler votre commande n° ${ord.orderNumber}.

Le montant total de ${formattedAmount} vous a été immédiatement recrédité sur votre moyen de paiement initial (${paymentName}). Selon les délais interbancaires, ce remboursement apparaîtra sur votre compte sous 2 à 5 jours ouvrés.

Nous restons à votre entière écoute pour toute question et vous remercions chaleureusement pour votre compréhension et votre confiance.

Bien cordialement,
L'Atelier Sticky & Kawaii`;
    }

    const cancelledItemsLines = (ord.items || [])
      .map((it, idx) => {
        const q = itemsMap[idx] || 0;
        if (q <= 0) return null;
        return `• ${it.name}${it.variantLabel ? ` (${it.variantLabel})` : ''} × ${q}`;
      })
      .filter(Boolean)
      .join('\n');

    return `Bonjour ${firstName},

Nous vous prions de bien vouloir accepter nos sincères excuses pour ce désagrément.

En raison de : ${reasonText}, nous ne pouvons malheureusement pas vous expédier les articles suivants de votre commande n° ${ord.orderNumber} :
${cancelledItemsLines || '• Article sélectionné'}

Le montant correspondant de ${formattedAmount} vous a été immédiatement recrédité sur votre moyen de paiement initial (${paymentName}). Selon les délais bancaires, ce crédit apparaîtra sous 2 à 5 jours ouvrés.

Le reste de votre commande continue d'être préparé avec le plus grand soin à l'atelier.

Nous vous remercions très sincèrement pour votre bienveillance et restons à votre disposition.

Bien cordialement,
L'Atelier Sticky & Kawaii`;
  };

  const handleExecuteOrderRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundModalOrder) return;
    const remaining = Math.max(
      0,
      (refundModalOrder.totalCents || 0) - (refundModalOrder.refundedCents || 0)
    );
    const reqCents = eurInputToCents(refundAmountStr);
    if (reqCents <= 0 || reqCents > remaining) {
      setRefundError(
        `Montant invalide. Reste remboursable : ${formatPriceCents(remaining, refundModalOrder.currency)}.`
      );
      return;
    }

    const effectiveReason =
      cancelReasonPreset === 'Autre motif' && cancelReasonCustom.trim()
        ? cancelReasonCustom.trim()
        : cancelReasonPreset;

    const isPayPal = refundModalOrder.paymentProvider === 'paypal';
    setRefundBusy(true);
    setRefundError(null);
    try {
      // 1. Call Payment Gateway Refund
      const res = await fetch(isPayPal ? '/api/paypal/refund' : '/api/sumup/refund', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          isPayPal
            ? {
                captureId: refundModalOrder.paypalCaptureId || refundModalOrder.paypalOrderId,
                amountCents: reqCents,
                currency: refundModalOrder.currency || 'EUR',
                reason: effectiveReason,
                isTestOrder: Boolean(refundModalOrder.isTestOrder),
              }
            : {
                transactionId:
                  refundModalOrder.sumupTransactionId || refundModalOrder.sumupCheckoutId,
                amountCents: reqCents,
                reason: effectiveReason,
                isTestOrder: Boolean(refundModalOrder.isTestOrder),
              }
        ),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data?.error) {
        setRefundError(data?.error || `Échec du remboursement ${isPayPal ? 'PayPal' : 'SumUp'}.`);
        return;
      }

      // 2. Identify cancelled items
      const cancelledItemsList: Array<{ name: string; quantity: number; amountCents: number }> = [];
      const updatedOrderItems = (refundModalOrder.items || []).map((it, idx) => {
        const cancelledQty =
          cancellationType === 'full'
            ? it.quantity
            : cancellationType === 'partial'
            ? selectedCancelItems[idx] || 0
            : 0;
        if (cancelledQty > 0) {
          cancelledItemsList.push({
            name: `${it.name}${it.variantLabel ? ` (${it.variantLabel})` : ''}`,
            quantity: cancelledQty,
            amountCents: it.unitPriceCents * cancelledQty,
          });
        }
        return {
          ...it,
          cancelledQuantity: (it.cancelledQuantity || 0) + cancelledQty,
          cancelledReason: cancelledQty > 0 ? effectiveReason : it.cancelledReason,
        };
      });

      // 3. Restock inventory if requested
      if (cancelRestock && cancelledItemsList.length > 0) {
        const hasBoxInOrder = (refundModalOrder.items || []).some(
          (it) => it.boxMode === 'surprise' || it.boxMode === 'custom'
        );
        if (cancellationType === 'full' && (hasBoxInOrder || refundModalOrder.boxStockDeducted)) {
          try {
            const restockRes = await restockOrderViaServer(refundModalOrder.id);
            if (Array.isArray(restockRes.products) && onSyncServerProducts) {
              await onSyncServerProducts(restockRes.products);
            }
          } catch (restockErr) {
            console.warn('Server box restock fallback:', restockErr);
          }
        } else {
          for (let idx = 0; idx < (refundModalOrder.items || []).length; idx++) {
            const it = refundModalOrder.items[idx];
            const qtyToRestock =
              cancellationType === 'full'
                ? it.quantity
                : cancellationType === 'partial'
                ? selectedCancelItems[idx] || 0
                : 0;
            if (qtyToRestock > 0) {
              if (it.boxMode === 'surprise' || it.boxMode === 'custom') {
                const secretBoxes = adminOrderSecretsMap[refundModalOrder.id]?.secretBoxes || [];
                const secretForIdx = secretBoxes.find((b: any) => b.boxIndex === idx);
                const compItems = secretForIdx?.items || it.boxItems || [];
                const curMap = new Map<string, ShopProduct>(
                  products.map((p) => [p.id, { ...p }] as [string, ShopProduct])
                );
                for (const comp of compItems) {
                  if (!comp?.productId) continue;
                  const targetProd = curMap.get(comp.productId);
                  if (!targetProd) continue;
                  if (comp.variantId && Array.isArray(targetProd.variants)) {
                    targetProd.variants = targetProd.variants.map((v) =>
                      v.id === comp.variantId
                        ? { ...v, stock: (v.stock || 0) + qtyToRestock }
                        : v
                    );
                    targetProd.stock = targetProd.variants.reduce(
                      (s, v) => s + Math.max(0, v.stock),
                      0
                    );
                  } else {
                    targetProd.stock = (targetProd.stock || 0) + qtyToRestock;
                  }
                  targetProd.updatedAt = Date.now();
                  curMap.set(targetProd.id, targetProd);
                }
                for (const compProd of curMap.values()) {
                  if (compProd.updatedAt && compProd.updatedAt >= Date.now() - 5000) {
                    await onSaveProduct(compProd);
                  }
                }
                const boxProd = products.find((p) => p.id === it.productId);
                if (
                  boxProd?.isCustomizableBox &&
                  boxProd.boxConfig &&
                  typeof boxProd.boxConfig.maxBoxStock === 'number'
                ) {
                  await onSaveProduct({
                    ...boxProd,
                    boxConfig: {
                      ...boxProd.boxConfig,
                      maxBoxStock: boxProd.boxConfig.maxBoxStock + qtyToRestock,
                    },
                    updatedAt: Date.now(),
                  });
                }
              } else {
                const product = products.find((p) => p.id === it.productId);
                if (product) {
                  if (it.variantId && Array.isArray(product.variants)) {
                    const nextVariants = product.variants.map((v) =>
                      v.id === it.variantId ? { ...v, stock: (v.stock || 0) + qtyToRestock } : v
                    );
                    const sumStock = nextVariants.reduce((sum, v) => sum + Math.max(0, v.stock), 0);
                    await onSaveProduct({
                      ...product,
                      variants: nextVariants,
                      stock: sumStock,
                      updatedAt: Date.now(),
                    });
                  } else {
                    await onSaveProduct({
                      ...product,
                      stock: (product.stock || 0) + qtyToRestock,
                      updatedAt: Date.now(),
                    });
                  }
                }
              }
            }
          }
        }
      }

      // 4. Update order record
      const nextRefundedCents = (refundModalOrder.refundedCents || 0) + reqCents;
      const isFull =
        cancellationType === 'full' || nextRefundedCents >= (refundModalOrder.totalCents || 0);

      const refundRecord: ShopOrderRefundRecord = {
        id: `ref_${Date.now()}`,
        amountCents: reqCents,
        paymentProvider: isPayPal ? 'paypal' : 'sumup',
        sumupRefundId: !isPayPal ? data?.refundId || undefined : undefined,
        paypalRefundId: isPayPal ? data?.refundId || undefined : undefined,
        status: data?.simulated ? 'simulated' : 'succeeded',
        reason: effectiveReason,
        message: cancelApologyMessage.trim(),
        cancelledItems: cancelledItemsList,
        restocked: cancelRestock,
        isTest: Boolean(refundModalOrder.isTestOrder || data?.simulated),
        createdAt: Date.now(),
      };

      await onUpdateOrder(refundModalOrder.id, {
        refundedCents: nextRefundedCents,
        refundStatus: isFull ? 'full' : 'partial',
        fulfillmentStatus: isFull ? 'cancelled' : 'partially_refunded',
        cancellationReason: effectiveReason,
        cancellationMessage: cancelApologyMessage.trim(),
        cancelledAt: Date.now(),
        items: updatedOrderItems,
        refunds: [...(refundModalOrder.refunds || []), refundRecord],
      });

      // 5. Send apology & refund notification email
      if (cancelSendEmail && refundModalOrder.customer.email) {
        const subject = isFull
          ? `Annulation et remboursement de votre commande ${refundModalOrder.orderNumber} · Sticky & Kawaii`
          : `Remboursement partiel pour votre commande ${refundModalOrder.orderNumber} · Sticky & Kawaii`;

        const emailText = cancelApologyMessage.trim();
        const html = buildThemedShopEmailHtml({
          subject,
          bodyText: emailText,
          customBadge: isFull ? '⚠️ Commande Annulée & Remboursée' : '💸 Remboursement Partiel',
          customTitle: isFull ? 'Confirmation d’annulation et remboursement' : 'Remboursement partiel validé',
          vars: buildOrderEmailVariables(refundModalOrder, {
            montant_rembourse: formatPriceCents(reqCents, refundModalOrder.currency),
            motif_annulation: effectiveReason,
          }),
          isTestOrder: Boolean(refundModalOrder.isTestOrder),
          siteTheme: normalizeSiteThemeMode(settings.siteTheme),
        });

        await fetch('/api/shop/send-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: refundModalOrder.customer.email,
            subject,
            text: emailText,
            html,
            siteTheme: normalizeSiteThemeMode(settings.siteTheme),
            isTest: Boolean(refundModalOrder.isTestOrder),
          }),
        }).catch((err) => console.warn('Email send error:', err));
      }

      showToast(
        `Remboursement de ${formatPriceCents(reqCents, refundModalOrder.currency)} validé${
          data?.simulated ? ' (simulé sandbox)' : ''
        } et e-mail d'excuses envoyé à ${refundModalOrder.customer.email} !`
      );
      setRefundModalOrder(null);
    } catch (err: any) {
      setRefundError(err?.message || 'Erreur réseau lors du remboursement.');
    } finally {
      setRefundBusy(false);
    }
  };

  const handleExportOrdersCsv = () => {
    const csv = exportOrdersToCsv(filteredOrders);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `commandes-sticky-kawaii-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // =========================================================================
  // TAB 2: PRODUCTS FULL-WIDTH SUB-PAGE EDITOR & BULK JSON EDITOR STATE
  // =========================================================================
  const [prodSearch, setProdSearch] = useState('');
  const [prodCatFilter, setProdCatFilter] = useState<'all' | ShopCollectionCategory | string>('all');
  const [prodCollectionFilter, setProdCollectionFilter] = useState<'all' | '__none__' | string>('all');
  const [prodSortBy, setProdSortBy] = useState<
    | 'newest'
    | 'oldest'
    | 'name_asc'
    | 'collection_asc'
    | 'cat_asc'
    | 'price_asc'
    | 'price_desc'
    | 'stock_asc'
    | 'stock_desc'
  >('newest');
  const [prodPhotoFilter, setProdPhotoFilter] = useState<'all' | 'needs_photo'>('all');
  const [productEditorMode, setProductEditorMode] = useState<'list' | 'create' | 'edit'>(
    initialProductId ? 'edit' : 'list'
  );
  const [editingProductId, setEditingProductId] = useState<string | null>(initialProductId || null);
  const [confirmDeleteProdId, setConfirmDeleteProdId] = useState<string | null>(null);
  const [bulkJsonOpen, setBulkJsonOpen] = useState(false);
  const [bulkJsonText, setBulkJsonText] = useState('');
  const [bulkJsonError, setBulkJsonError] = useState<string | null>(null);
  const [savingBulkJson, setSavingBulkJson] = useState(false);
  const [bulkDatesOpen, setBulkDatesOpen] = useState(false);
  const [inlineDates, setInlineDates] = useState<Record<string, string>>({});
  const [categoryOrganizerOpen, setCategoryOrganizerOpen] = useState(false);
  const [initialEmailTemplateKey, setInitialEmailTemplateKey] = useState<ShopEmailTemplateKey | undefined>(
    undefined
  );
  const [initialLegalSubTab, setInitialLegalSubTab] = useState<'emails' | 'company' | 'legal_pages' | undefined>(
    undefined
  );
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [draggingProductId, setDraggingProductId] = useState<string | null>(null);
  const [dragOverCategoryKey, setDragOverCategoryKey] = useState<string | null>(null);
  const bulkJsonFileInputRef = useRef<HTMLInputElement | null>(null);
  const catalogListScrollYRef = useRef<number>(0);

  const customCategoryNames = useMemo(() => {
    const set = new Set<string>();
    (settings.customCategories || []).forEach((c) => {
      if (c && c.trim()) set.add(c.trim());
    });
    (settings.customSubCategories || []).forEach((c) => {
      if (c && c.trim()) set.add(c.trim());
    });
    products.forEach((p) => {
      if (p.collectionName && p.collectionName.trim()) {
        set.add(p.collectionName.trim());
      }
      if (p.subCategory && p.subCategory.trim()) {
        set.add(p.subCategory.trim());
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [products, settings.customCategories, settings.customSubCategories]);

  const handleCreateCustomCategory = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const clean = newCategoryInput.trim();
    if (!clean) return;
    const existing = customCategoryNames.find((c) => c.toLowerCase() === clean.toLowerCase());
    if (existing) {
      setNewCategoryInput('');
      setProdCollectionFilter(existing);
      showToast(`La collection « ${existing} » existe déjà.`);
      return;
    }
    const nextCats = Array.from(new Set([...customCategoryNames, clean])).sort((a, b) =>
      a.localeCompare(b, 'fr')
    );
    await onSaveSettings({
      ...settings,
      customCategories: nextCats,
      customSubCategories: [],
      updatedAt: Date.now(),
    });
    setNewCategoryInput('');
    showToast(`Collection « ${clean} » créée (boutique, promos, fil d’Ariane & SEO) !`);
  };

  const handleDeleteCustomCategory = async (catName: string) => {
    const nextCats = (settings.customCategories || []).filter(
      (c) => c.trim().toLowerCase() !== catName.trim().toLowerCase()
    );
    const nextSubs = (settings.customSubCategories || []).filter(
      (c) => c.trim().toLowerCase() !== catName.trim().toLowerCase()
    );
    await onSaveSettings({
      ...settings,
      customCategories: nextCats,
      customSubCategories: nextSubs,
      updatedAt: Date.now(),
    });
    const impacted = products.filter(
      (p) =>
        (p.collectionName || '').trim().toLowerCase() === catName.trim().toLowerCase() ||
        (p.subCategory || '').trim().toLowerCase() === catName.trim().toLowerCase()
    );
    for (const p of impacted) {
      const nextCol =
        (p.collectionName || '').trim().toLowerCase() === catName.trim().toLowerCase()
          ? undefined
          : p.collectionName;
      await onSaveProduct({
        ...p,
        collectionName: nextCol,
        subCategory: undefined,
        updatedAt: Date.now(),
      });
    }
    if (prodCatFilter.toLowerCase() === catName.toLowerCase()) {
      setProdCatFilter('all');
    }
    if (prodCollectionFilter.toLowerCase() === catName.toLowerCase()) {
      setProdCollectionFilter('all');
    }
    showToast(`Collection « ${catName} » supprimée.`);
  };

  const handleAssignProductToDropCategory = async (
    productId: string,
    targetType: 'base' | 'custom' | 'clear_custom',
    targetValue: string
  ) => {
    const prod = products.find((p) => p.id === productId);
    if (!prod) return;
    if (targetType === 'base') {
      const nextCat = targetValue as ShopCollectionCategory;
      if (prod.category === nextCat) return;
      await onSaveProduct({
        ...prod,
        category: nextCat,
        updatedAt: Date.now(),
      });
      showToast(
        `« ${prod.name} » déplacé dans « ${SHOP_CATEGORY_LABELS[nextCat]?.shortLabel || nextCat} ».`
      );
    } else if (targetType === 'clear_custom') {
      if (!prod.collectionName && !prod.subCategory) return;
      await onSaveProduct({
        ...prod,
        collectionName: undefined,
        subCategory: undefined,
        updatedAt: Date.now(),
      });
      showToast(`Collection retirée de « ${prod.name} ».`);
    } else {
      if ((prod.collectionName || '').trim() === targetValue && !prod.subCategory) return;
      await onSaveProduct({
        ...prod,
        collectionName: targetValue,
        subCategory: undefined,
        updatedAt: Date.now(),
      });
      showToast(`« ${prod.name} » classé dans la collection « ${targetValue} » !`);
    }
  };

  const handleCreateCustomCategoryByName = async (rawName: string) => {
    const clean = rawName.trim();
    if (!clean) return;
    const exists = customCategoryNames.some((c) => c.toLowerCase() === clean.toLowerCase());
    if (exists) {
      showToast(`La collection « ${clean} » existe déjà.`);
      return;
    }
    const nextCats = Array.from(new Set([...customCategoryNames, clean])).sort((a, b) =>
      a.localeCompare(b, 'fr')
    );
    await onSaveSettings({
      ...settings,
      customCategories: nextCats,
      customSubCategories: [],
      updatedAt: Date.now(),
    });
    showToast(`Collection « ${clean} » créée !`);
  };

  const handleAssignMultipleProductsToCategory = async (
    productIds: string[],
    targetType: 'base' | 'custom' | 'clear_custom',
    targetValue: string
  ) => {
    if (productIds.length === 0) return;
    let movedCount = 0;
    const now = Date.now();
    for (const pid of productIds) {
      const prod = products.find((p) => p.id === pid);
      if (!prod) continue;
      if (targetType === 'base') {
        const nextCat = targetValue as ShopCollectionCategory;
        if (prod.category === nextCat) continue;
        await onSaveProduct({ ...prod, category: nextCat, updatedAt: now });
        movedCount += 1;
      } else if (targetType === 'clear_custom') {
        if (!prod.collectionName && !prod.subCategory) continue;
        await onSaveProduct({
          ...prod,
          collectionName: undefined,
          subCategory: undefined,
          updatedAt: now,
        });
        movedCount += 1;
      } else {
        if ((prod.collectionName || '').trim() === targetValue && !prod.subCategory) continue;
        await onSaveProduct({
          ...prod,
          collectionName: targetValue,
          subCategory: undefined,
          updatedAt: now,
        });
        movedCount += 1;
      }
    }
    if (movedCount === 0) return;
    if (targetType === 'base') {
      const label = SHOP_CATEGORY_LABELS[targetValue as ShopCollectionCategory]?.shortLabel || targetValue;
      showToast(`${movedCount} produit${movedCount > 1 ? 's' : ''} déplacé${movedCount > 1 ? 's' : ''} dans « ${label} ».`);
    } else if (targetType === 'clear_custom') {
      showToast(`Collection retirée de ${movedCount} produit${movedCount > 1 ? 's' : ''}.`);
    } else {
      showToast(`${movedCount} produit${movedCount > 1 ? 's' : ''} classé${movedCount > 1 ? 's' : ''} dans la collection « ${targetValue} ».`);
    }
  };

  const handleSaveBulkProductDates = async (updatedProducts: ShopProduct[]) => {
    for (const prod of updatedProducts) {
      await onSaveProduct(prod);
    }
    showToast(
      `Dates chronologiques mises à jour pour ${updatedProducts.length} produit${
        updatedProducts.length > 1 ? 's' : ''
      } !`
    );
  };

  const editingProduct = useMemo(
    () => (editingProductId ? products.find((p) => p.id === editingProductId) || null : null),
    [products, editingProductId]
  );

  const filteredProducts = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    return [...products]
      .filter((p) => {
        if (prodPhotoFilter === 'needs_photo' && !p.seo?.needsNewPhoto) {
          return false;
        }
        const effectiveCol = (p.collectionName || p.subCategory || '').trim();
        if (
          prodCatFilter !== 'all' &&
          p.category !== prodCatFilter &&
          effectiveCol.toLowerCase() !== prodCatFilter.trim().toLowerCase()
        ) {
          return false;
        }
        if (prodCollectionFilter === '__none__') {
          if (effectiveCol) return false;
        } else if (
          prodCollectionFilter !== 'all' &&
          effectiveCol.toLowerCase() !== prodCollectionFilter.trim().toLowerCase()
        ) {
          return false;
        }
        if (q) {
          const hay = `${p.name} ${p.sku || ''} ${p.shortDescription || ''} ${effectiveCol}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (prodSortBy === 'oldest') {
          return (a.createdAt || a.updatedAt || 0) - (b.createdAt || b.updatedAt || 0);
        }
        if (prodSortBy === 'name_asc') {
          return a.name.localeCompare(b.name, 'fr');
        }
        if (prodSortBy === 'collection_asc') {
          const ca = (a.collectionName || a.subCategory || '').trim();
          const cb = (b.collectionName || b.subCategory || '').trim();
          if (!ca && cb) return 1;
          if (ca && !cb) return -1;
          const cmp = ca.localeCompare(cb, 'fr');
          return cmp !== 0 ? cmp : a.name.localeCompare(b.name, 'fr');
        }
        if (prodSortBy === 'cat_asc') {
          const ca = SHOP_CATEGORY_LABELS[a.category]?.shortLabel || a.category;
          const cb = SHOP_CATEGORY_LABELS[b.category]?.shortLabel || b.category;
          const cmp = ca.localeCompare(cb, 'fr');
          return (
            cmp !== 0
              ? cmp
              : (a.collectionName || a.subCategory || '').localeCompare(
                  b.collectionName || b.subCategory || '',
                  'fr'
                ) || a.name.localeCompare(b.name, 'fr')
          );
        }
        if (prodSortBy === 'price_asc') return (a.priceCents || 0) - (b.priceCents || 0);
        if (prodSortBy === 'price_desc') return (b.priceCents || 0) - (a.priceCents || 0);
        if (prodSortBy === 'stock_asc') {
          return getEffectiveProductStock(a) - getEffectiveProductStock(b);
        }
        if (prodSortBy === 'stock_desc') {
          return getEffectiveProductStock(b) - getEffectiveProductStock(a);
        }
        return (b.createdAt || b.updatedAt || 0) - (a.createdAt || a.updatedAt || 0);
      });
  }, [products, prodSearch, prodCatFilter, prodCollectionFilter, prodPhotoFilter, prodSortBy]);

  const BV_PRODUCTS_PER_PAGE = 30;
  const [prodPage, setProdPage] = useState<number>(1);

  useEffect(() => {
    setProdPage(1);
  }, [prodSearch, prodCatFilter, prodCollectionFilter, prodPhotoFilter, prodSortBy]);

  const bvTotalProdPages = Math.max(1, Math.ceil(filteredProducts.length / BV_PRODUCTS_PER_PAGE));
  const safeProdPage = Math.min(Math.max(1, prodPage), bvTotalProdPages);
  const paginatedBvProducts = useMemo(() => {
    const start = (safeProdPage - 1) * BV_PRODUCTS_PER_PAGE;
    return filteredProducts.slice(start, start + BV_PRODUCTS_PER_PAGE);
  }, [filteredProducts, safeProdPage]);

  const handleOpenBulkJsonEditor = () => {
    setBulkJsonError(null);
    const listToExport = filteredProducts.length > 0 ? filteredProducts : products;
    setBulkJsonText(exportProductsToJson(listToExport));
    setBulkJsonOpen(true);
  };

  const handleDownloadProductsJson = () => {
    const json = bulkJsonOpen && bulkJsonText.trim() ? bulkJsonText : exportProductsToJson(products);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `produits-sticky-kawaii-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUploadProductsJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const txt = await file.text();
      setBulkJsonText(txt);
      setBulkJsonError(null);
      setBulkJsonOpen(true);
    } catch (err: any) {
      setBulkJsonError(err?.message || 'Impossible de lire ce fichier JSON.');
    } finally {
      e.target.value = '';
    }
  };

  const handleApplyAndSaveBulkJson = async () => {
    setBulkJsonError(null);
    setSavingBulkJson(true);
    try {
      const mergedProducts = parseAndMergeProductsJson(bulkJsonText, products);
      for (const prod of mergedProducts) {
        await onSaveProduct(prod);
      }
      setBulkJsonOpen(false);
      showToast(`${mergedProducts.length} produit(s) mis à jour via JSON (tous les champs hors images enregistrés) !`);
    } catch (err: any) {
      setBulkJsonError(err?.message || 'Erreur de syntaxe JSON : vérifiez les virgules et guillemets.');
    } finally {
      setSavingBulkJson(false);
    }
  };

  // =========================================================================
  // TAB 3: QUICK STOCK STEPPER
  // =========================================================================
  const handleQuickStockAdjust = async (product: ShopProduct, nextStock: number, variantId?: string) => {
    const clamped = Math.max(0, Math.round(nextStock));
    if (variantId && Array.isArray(product.variants)) {
      const nextVariants = product.variants.map((v) =>
        v.id === variantId ? { ...v, stock: clamped } : v
      );
      const sumStock = nextVariants.reduce((sum, v) => sum + Math.max(0, v.stock), 0);
      await onSaveProduct({
        ...product,
        variants: nextVariants,
        stock: sumStock,
        updatedAt: Date.now(),
      });
    } else {
      await onSaveProduct({
        ...product,
        stock: clamped,
        updatedAt: Date.now(),
      });
    }
    showToast(`Stock mis à jour pour "${product.name}".`);
  };

  const handleDeleteProductVariant = async (product: ShopProduct, variantId: string) => {
    if (!Array.isArray(product.variants)) return;
    const removed = product.variants.find((v) => v.id === variantId);
    const nextVariants = product.variants.filter((v) => v.id !== variantId);
    const sumStock = nextVariants.reduce((sum, v) => sum + Math.max(0, Math.round(v.stock || 0)), 0);
    await onSaveProduct({
      ...product,
      variants: nextVariants,
      stock: sumStock,
      updatedAt: Date.now(),
    });
    showToast(
      `Format « ${removed?.label || 'option'} » supprimé pour "${product.name}".`
    );
  };

  const handleBulkDeleteProductVariants = async (targets: BulkDeleteVariantTarget[]) => {
    if (targets.length === 0) return;
    const byProduct = new Map<string, { product: ShopProduct; variantIds: Set<string> }>();
    for (const t of targets) {
      const latestProduct = products.find((p) => p.id === t.product.id) || t.product;
      const existing = byProduct.get(latestProduct.id);
      if (existing) {
        existing.variantIds.add(t.variantId);
      } else {
        byProduct.set(latestProduct.id, {
          product: latestProduct,
          variantIds: new Set([t.variantId]),
        });
      }
    }

    let deletedVariantsCount = 0;
    let updatedProductsCount = 0;
    const now = Date.now();

    for (const { product, variantIds } of byProduct.values()) {
      if (!Array.isArray(product.variants)) continue;
      const nextVariants = product.variants.filter((v) => !variantIds.has(v.id));
      const removedHere = product.variants.length - nextVariants.length;
      if (removedHere <= 0) continue;
      const sumStock = nextVariants.reduce(
        (sum, v) => sum + Math.max(0, Math.round(v.stock || 0)),
        0
      );
      await onSaveProduct({
        ...product,
        variants: nextVariants,
        stock: sumStock,
        updatedAt: now,
      });
      deletedVariantsCount += removedHere;
      updatedProductsCount += 1;
    }

    if (deletedVariantsCount > 0) {
      showToast(
        `${deletedVariantsCount} format${deletedVariantsCount > 1 ? 's' : ''} supprimé${deletedVariantsCount > 1 ? 's' : ''} sur ${updatedProductsCount} produit${updatedProductsCount > 1 ? 's' : ''}.`
      );
    }
  };

  // =========================================================================
  // TAB 4 & 5: STORE SETTINGS, SHIPPING RULES & PROMOS STATE
  // =========================================================================
  const [settingsDraft, setSettingsDraft] = useState<ShopStoreSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setSettingsDraft(settings);
  }, [settings]);

  const [newPromoCode, setNewPromoCode] = useState('');
  const [newPromoType, setNewPromoType] = useState<'percent' | 'fixed'>('percent');
  const [newPromoValue, setNewPromoValue] = useState('10');
  const [newPromoMinEur, setNewPromoMinEur] = useState('');
  const [newPromoDesc, setNewPromoDesc] = useState('');
  const [newPromoCustomerEmail, setNewPromoCustomerEmail] = useState('');
  const [newPromoMaxUses, setNewPromoMaxUses] = useState('');
  const [newPromoStartsStr, setNewPromoStartsStr] = useState('');
  const [newPromoExpiresStr, setNewPromoExpiresStr] = useState('');
  const [newPromoTargetCategories, setNewPromoTargetCategories] = useState<ShopCollectionCategory[]>([]);
  const [newPromoTargetCustomCategories, setNewPromoTargetCustomCategories] = useState<string[]>([]);

  const togglePromoTargetCategory = (cat: ShopCollectionCategory) => {
    setNewPromoTargetCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };
  const togglePromoTargetCustomCategory = (catName: string) => {
    setNewPromoTargetCustomCategories((prev) =>
      prev.includes(catName) ? prev.filter((c) => c !== catName) : [...prev, catName]
    );
  };

  const handleSaveStoreSettings = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setSavingSettings(true);
    try {
      await onSaveSettings({ ...settingsDraft, updatedAt: Date.now() });
      showToast('Paramètres boutique, frais de port & codes promo enregistrés.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAddShippingRule = () => {
    const rule: ShopShippingRule = {
      id: `ship_${Date.now()}`,
      name: 'Nouveau tarif de livraison',
      description: '',
      zone: 'FR',
      carrier: 'La Poste',
      priceCents: 390,
      estimatedDays: '2 à 4 jours ouvrés',
      active: true,
    };
    setSettingsDraft((prev) => ({
      ...prev,
      shippingRules: [...(prev.shippingRules || []), rule],
    }));
  };

  const handleApplyLaPosteProShipping = () => {
    setSettingsDraft((prev) => ({
      ...prev,
      shippingRules: mergeWithLaPosteProShippingRules(prev.shippingRules),
      packagingWeightGrams:
        typeof prev.packagingWeightGrams === 'number' && prev.packagingWeightGrams >= 0
          ? prev.packagingWeightGrams
          : 11,
      mailClubFormula1WeightGrams: 35,
      mailClubFormula2WeightGrams: 45,
    }));
    showToast(
      'Tarifs Pro La Poste (Lettre Verte Suivie 20g → 2000g), enveloppe (11g) & poids Mail Club (< 50g) appliqués. Cliquez sur Enregistrer !'
    );
  };

  const handleAddPromoCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = newPromoCode.trim().toUpperCase().replace(/\s+/g, '');
    if (!cleanCode) return;
    if ((settingsDraft.promoCodes || []).some((p) => p.code.toUpperCase() === cleanCode)) {
      showToast('Ce code promo existe déjà.');
      return;
    }
    const val =
      newPromoType === 'percent'
        ? Math.min(100, Math.max(1, Math.round(Number(newPromoValue || 10))))
        : eurInputToCents(newPromoValue);

    const startsAt = newPromoStartsStr ? new Date(newPromoStartsStr).getTime() : undefined;
    const expiresAt = newPromoExpiresStr ? new Date(newPromoExpiresStr).getTime() : undefined;
    const maxUsesNum = Number(newPromoMaxUses);

    const promo: ShopPromoCode = {
      id: `promo_${Date.now()}`,
      code: cleanCode,
      ...(newPromoDesc.trim() ? { description: newPromoDesc.trim() } : {}),
      discountType: newPromoType,
      value: val,
      ...(eurInputToCents(newPromoMinEur) > 0
        ? { minSubtotalCents: eurInputToCents(newPromoMinEur) }
        : {}),
      ...(newPromoCustomerEmail.trim()
        ? { assignedCustomerEmail: newPromoCustomerEmail.trim().toLowerCase() }
        : {}),
      ...(Number.isFinite(startsAt) && (startsAt as number) > 0 ? { startsAt } : {}),
      ...(Number.isFinite(expiresAt) && (expiresAt as number) > 0 ? { expiresAt } : {}),
      ...(Number.isFinite(maxUsesNum) && maxUsesNum > 0 ? { maxUses: Math.round(maxUsesNum) } : {}),
      ...(newPromoTargetCategories.length > 0 ? { targetCategories: newPromoTargetCategories } : {}),
      ...(newPromoTargetCustomCategories.length > 0
        ? { targetCustomCategories: newPromoTargetCustomCategories }
        : {}),
      usedCount: 0,
      active: true,
      createdAt: Date.now(),
    };
    const nextSettings: ShopStoreSettings = {
      ...settingsDraft,
      promoCodes: [promo, ...(settingsDraft.promoCodes || [])],
      updatedAt: Date.now(),
    };
    setSettingsDraft(nextSettings);
    await onSaveSettings(nextSettings);
    setNewPromoCode('');
    setNewPromoDesc('');
    setNewPromoMinEur('');
    setNewPromoCustomerEmail('');
    setNewPromoMaxUses('');
    setNewPromoStartsStr('');
    setNewPromoExpiresStr('');
    setNewPromoTargetCategories([]);
    setNewPromoTargetCustomCategories([]);
    showToast(`Code promo "${cleanCode}" créé et activé.`);
  };

  // =========================================================================
  // TAB 6: SUMUP URL SCRAPER + CSV IMPORTER
  // =========================================================================
  const [importUrl, setImportUrl] = useState('https://stickyandkawaii.eu/produits');
  const [importingUrl, setImportingUrl] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importedDrafts, setImportedDrafts] = useState<
    Array<ImportedProductDraft & { selected: boolean }>
  >([]);
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  const handleAnalyzeSumupUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setImportError(null);
    setImportingUrl(true);
    try {
      const res = await fetch('/api/shop/import-sumup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: importUrl.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setImportError(data?.error || 'Impossible de récupérer les fiches depuis cette page.');
        setImportingUrl(false);
        return;
      }
      const items: any[] = Array.isArray(data?.items) ? data.items : [];
      if (items.length === 0) {
        setImportError(
          'Aucun produit détecté automatiquement sur cette URL. Essayez l’URL exacte d’une fiche produit SumUp ou importez votre fichier CSV ci-dessous.'
        );
      } else {
        setImportedDrafts(
          items.map((it) => {
            const resolvedCat = resolveSumupCategory(it.categoryName || it.category || '');
            return {
              name: it.name || '',
              description: it.description || '',
              priceCents: Number(it.priceCents || 0),
              imageUrl: it.imageUrl || '',
              category: resolvedCat,
              stock: 10,
              sumupSourceUrl: it.sumupSourceUrl || importUrl.trim(),
              selected: true,
            };
          })
        );
      }
    } catch (err: any) {
      setImportError(err?.message || 'Erreur réseau lors de l’analyse.');
    } finally {
      setImportingUrl(false);
    }
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    try {
      const text = await file.text();
      const parsed = parseSumupProductsCsv(text);
      if (parsed.length === 0) {
        setImportError(
          'Aucune colonne produit valide détectée dans ce CSV (attendu : Nom/Title, Prix/Price, Description, Stock, Catégorie, Image).'
        );
      } else {
        setImportedDrafts(parsed.map((item) => ({ ...item, selected: true })));
      }
    } catch (err: any) {
      setImportError(err?.message || 'Erreur lors de la lecture du fichier CSV.');
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmBulkImport = async () => {
    const chosen = importedDrafts.filter((d) => d.selected && d.name.trim());
    if (chosen.length === 0) return;
    const usedIds = new Set<string>();
    const built = chosen.map((d) => buildShopProductFromDraft(d, usedIds));
    await onBulkImportProducts(built);
    setImportedDrafts([]);
    setActiveTab('products');
    showToast(`${built.length} produit(s) importé(s) (base de données mise à jour sans doublons) !`);
  };

  const activeSubscribersCount = useMemo(
    () => subscriptions.filter((s) => s.status === 'active' && !s.isTest).length,
    [subscriptions]
  );

  const navCategories: {
    id: string;
    title: string;
    items: {
      id: ShopBVTab;
      label: string;
      shortDesc: string;
      icon: React.ReactNode;
      badge?: number;
      alert?: boolean;
    }[];
  }[] = [
    {
      id: 'sales_club',
      title: 'Ventes & Mail Club',
      items: [
        {
          id: 'orders',
          label: 'Commandes',
          shortDesc: 'Suivi & expéditions',
          icon: <ClipboardList className="w-4 h-4" />,
          badge: ordersToPrepareCount > 0 ? ordersToPrepareCount : orders.length,
          alert: ordersToPrepareCount > 0,
        },
        {
          id: 'subscriptions',
          label: 'Mail Club',
          shortDesc: 'Inscrits, envois postaux & exclusifs',
          icon: <Sparkles className="w-4 h-4" />,
          badge: activeSubscribersCount > 0 ? activeSubscribersCount : subscriptions.length,
        },
        {
          id: 'customers',
          label: 'Clients',
          shortDesc: 'Fiches, historique & relances',
          icon: <Users className="w-4 h-4" />,
          badge:
            customers.filter((c) => c.deletionRequested).length > 0
              ? customers.filter((c) => c.deletionRequested).length
              : customers.length > 0
              ? customers.length
              : undefined,
          alert: customers.some((c) => c.deletionRequested),
        },
      ],
    },
    {
      id: 'catalog_offers',
      title: 'Catalogue & Offres',
      items: [
        {
          id: 'products',
          label: 'Produits',
          shortDesc: 'Fiches, formats & JSON',
          icon: <Package className="w-4 h-4" />,
          badge: products.length > 0 ? products.length : undefined,
        },
        {
          id: 'stock',
          label: 'Stocks',
          shortDesc: 'Inventaire en direct',
          icon: <Layers className="w-4 h-4" />,
          badge: lowStockCount > 0 ? lowStockCount : undefined,
          alert: lowStockCount > 0,
        },
        {
          id: 'flash_sales',
          label: 'Ventes Flash',
          shortDesc: 'Promos programmées',
          icon: <Flame className="w-4 h-4" />,
        },
        {
          id: 'promos',
          label: 'Codes Promo',
          shortDesc: 'Réductions & suivi',
          icon: <Tag className="w-4 h-4" />,
          badge: settings.promoCodes?.length ? settings.promoCodes.length : undefined,
        },
      ],
    },
    {
      id: 'logistics_crm',
      title: 'Logistique & Relation',
      items: [
        {
          id: 'shipping',
          label: 'Frais de port',
          shortDesc: 'Tarifs & poids Mail Club',
          icon: <Truck className="w-4 h-4" />,
        },
        {
          id: 'support',
          label: 'SAV',
          shortDesc: 'Tickets clients',
          icon: <MessageSquare className="w-4 h-4" />,
          badge: openTicketsCount > 0 ? openTicketsCount : undefined,
          alert: openTicketsCount > 0,
        },
        {
          id: 'returns',
          label: 'Retours',
          shortDesc: 'Dossiers & remboursements',
          icon: <Undo2 className="w-4 h-4" />,
          badge: openReturnsCount > 0 ? openReturnsCount : undefined,
          alert: openReturnsCount > 0,
        },
        {
          id: 'reviews',
          label: 'Avis',
          shortDesc: 'Modération & relance J+7',
          icon: <Star className="w-4 h-4" />,
        },
        {
          id: 'loyalty',
          label: 'Fidélité',
          shortDesc: 'Points clients & récompenses',
          icon: <Award className="w-4 h-4" />,
        },
      ],
    },
    {
      id: 'config_legal',
      title: 'Configuration & Synchro',
      items: [
        {
          id: 'analytics',
          label: 'Statistiques',
          shortDesc: 'Visites & provenance',
          icon: <BarChart2 className="w-4 h-4" />,
        },
        {
          id: 'abandoned_carts',
          label: 'Abandonnés',
          shortDesc: 'Suivi & relances',
          icon: <ShoppingCart className="w-4 h-4" />,
          badge: cartsList.filter((c) => !c.recovered).length || undefined,
        },
        {
          id: 'newsletter',
          label: 'Newsletter',
          shortDesc: 'Inscrits & synchro Brevo',
          icon: <Mail className="w-4 h-4" />,
          badge:
            newsletterSubscribers.filter((s) => s.status === 'subscribed').length || undefined,
        },
        {
          id: 'legal_emails',
          label: 'Configuration',
          shortDesc: 'E-mails & Légal, SumUp · PayPal · JSON, FAQ',
          icon: <Settings className="w-4 h-4" />,
          badge: missingLegalCount > 0 ? missingLegalCount : undefined,
          alert: missingLegalCount > 0,
        },
        {
          id: 'cloud_backup',
          label: 'Sauvegarde Cloud',
          shortDesc: 'Sauvegarde manuelle, synchro Cloud & vitesse images',
          icon: <Cloud className="w-4 h-4" />,
        },
      ],
    },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-10 py-8 space-y-6">
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#1E1B18] text-white px-4 py-3 rounded-xl text-xs font-semibold shadow-lg flex items-center gap-2 animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* BV HEADER */}
      <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-4 sm:p-5 shadow-2xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-0.5 shrink-0">
            <button
              type="button"
              onClick={onBackToShop}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C83E4D] hover:underline cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Voir la boutique publique</span>
            </button>
            <h1 className="font-editorial text-xl sm:text-2xl xl:text-[26px] font-bold text-[#21463A] lg:whitespace-nowrap">
              Bureau d’administration
            </h1>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5 min-w-0 lg:shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('analytics')}
              title="Voir les statistiques de ventes et fréquentation"
              className="text-left bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#E5DDD0] hover:border-[#21463A]/40 rounded-xl px-2.5 py-2 min-w-0 cursor-pointer transition-colors"
            >
              <span className="block text-[10px] font-semibold text-[#5C534A] whitespace-nowrap">
                CA encaissé
              </span>
              <span className="font-editorial text-sm sm:text-[15px] font-bold text-[#1E1B18] tabular-nums whitespace-nowrap">
                {formatPriceCents(totalRevenueCents, currency)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('orders');
                setOrderStatusFilter('pending_only');
              }}
              title="Voir les commandes boutique à préparer et expédier"
              className="text-left bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#E5DDD0] hover:border-[#C83E4D]/40 rounded-xl px-2.5 py-2 min-w-0 cursor-pointer transition-colors"
            >
              <span className="block text-[10px] font-semibold text-[#5C534A] whitespace-nowrap">
                À préparer
              </span>
              <span className="font-editorial text-sm sm:text-[15px] font-bold text-[#C83E4D] tabular-nums whitespace-nowrap">
                {ordersToPrepareCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('analytics')}
              title={todayUniqueVisitorsKpi.tooltip}
              className="text-left bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#E5DDD0] hover:border-[#532989]/40 rounded-xl px-2.5 py-2 min-w-0 cursor-pointer transition-colors"
            >
              <span className="block text-[10px] font-semibold text-[#5C534A] whitespace-nowrap">
                Visiteurs uniques
              </span>
              <span className="font-editorial text-sm sm:text-[15px] font-bold text-[#532989] tabular-nums whitespace-nowrap">
                {todayUniqueVisitorsKpi.value}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('stock')}
              title="Voir les alertes de stock bas"
              className="text-left bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#E5DDD0] hover:border-amber-600/40 rounded-xl px-2.5 py-2 min-w-0 cursor-pointer transition-colors"
            >
              <span className="block text-[10px] font-semibold text-[#5C534A] whitespace-nowrap">
                Alertes stock
              </span>
              <span className="font-editorial text-sm sm:text-[15px] font-bold text-amber-800 tabular-nums whitespace-nowrap">
                {lowStockCount}
              </span>
            </button>

            <div className="col-span-2 sm:col-span-1 bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl px-2.5 py-2 min-w-0">
              <div className="flex items-center justify-between gap-1.5">
                <span className="block text-[10px] font-semibold text-[#5C534A] whitespace-nowrap">
                  Paiements
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    title="Ouvrir le centre de tests des 4 modes de paiement"
                    onClick={() => setActiveTab('import')}
                    className="text-[10px] text-[#B82E3D] hover:underline font-bold cursor-pointer whitespace-nowrap"
                  >
                    Tester
                  </button>
                  <span className="text-[#D6CEC2] text-[10px]">·</span>
                  <button
                    type="button"
                    title="Basculer entre production réelle et sandbox test"
                    onClick={async () => {
                      const nextMode = !sumupStatus.testMode;
                      await onSaveSettings({ ...settings, sumupTestMode: nextMode });
                      setSumupStatus((prev) => ({ ...prev, testMode: nextMode }));
                      showToast(
                        nextMode
                          ? '🧪 Mode Test (Sandbox) activé !'
                          : '🟢 Mode Production réel (CB en direct) activé !'
                      );
                    }}
                    className="text-[10px] text-[#21463A] hover:text-[#B82E3D] hover:underline font-bold cursor-pointer whitespace-nowrap"
                  >
                    {sumupStatus.testMode ? 'Prod' : 'Test'}
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('import')}
                className={`text-[11px] font-bold inline-flex items-center gap-1 mt-0.5 whitespace-nowrap cursor-pointer hover:underline ${
                  sumupStatus.testMode
                    ? 'text-amber-800'
                    : sumupStatus.configured
                    ? 'text-emerald-700'
                    : 'text-amber-800'
                }`}
              >
                {sumupStatus.testMode ? (
                  <>
                    <ShieldCheck className="w-3 h-3 text-amber-600 shrink-0" />
                    <span>Mode Test</span>
                  </>
                ) : sumupStatus.configured ? (
                  <>
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                    <span>Production Actif</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-3 h-3 text-amber-600 shrink-0" />
                    <span>À configurer</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* GLOBAL THEME SWITCHER BAR IN BV */}
        <div className="pt-3 border-t border-[#E5DDD0] flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="space-y-0.5">
            <p className="text-xs font-extrabold text-[#21463A] uppercase tracking-wider flex items-center gap-1.5 flex-wrap">
              <span>🎨 Ambiance globale du site &amp; des e-mails :</span>
              <span className="text-[#B82E3D]">
                {activeCustomAmbiance
                  ? `${activeCustomAmbiance.iconEmoji} ${activeCustomAmbiance.name}`
                  : SITE_THEMES_META[activeThemeMode].label}
              </span>
            </p>
            <p className="text-[11px] text-[#5C534A]">
              Bascule instantanément toute la boutique, l’accueil et les e-mails, ou crée une nouvelle ambiance partagée avec le nouvel accueil.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(['noel', 'hiver', 'classique'] as SiteThemeMode[]).map((mode) => {
              const meta = SITE_THEMES_META[mode];
              const isSelected = !activeCustomAmbiance && activeThemeMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => handleSelectSiteTheme(mode)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-[#21463A] text-white border-[#21463A] shadow-xs'
                      : 'bg-[#FAF7F2] text-[#1E1B18] border-[#D6CEC2] hover:bg-white'
                  }`}
                >
                  <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                    {meta.previewSwatches.slice(0, 2).map((hex) => (
                      <span
                        key={hex}
                        className="w-2.5 h-2.5 rounded-full border border-white/60"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </span>
                  <span>{meta.iconEmoji}</span>
                  <span>{meta.shortLabel}</span>
                </button>
              );
            })}

            {customAmbiances.map((amb) => {
              const isSelected = activeCustomAmbiance?.id === amb.id;
              return (
                <div
                  key={amb.id}
                  className={`inline-flex items-center rounded-xl border transition-all ${
                    isSelected
                      ? 'bg-[#21463A] text-white border-[#21463A] shadow-xs'
                      : 'bg-[#FAF7F2] text-[#1E1B18] border-[#D6CEC2] hover:bg-white'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectCustomAmbiance(amb)}
                    className="pl-2.5 pr-1.5 py-1.5 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-white/60"
                        style={{ backgroundColor: amb.primaryColor }}
                      />
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-white/60"
                        style={{ backgroundColor: amb.accentColor }}
                      />
                    </span>
                    <span>{amb.iconEmoji}</span>
                    <span>{amb.shortLabel || amb.name}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAmbiance(amb);
                      setAmbianceModalOpen(true);
                    }}
                    className={`pr-2 pl-1 py-1.5 cursor-pointer transition-opacity ${
                      isSelected ? 'text-white/80 hover:text-white' : 'text-[#6E655B] hover:text-[#1E1B18]'
                    }`}
                    title={`Modifier l’ambiance « ${amb.name} »`}
                    aria-label={`Modifier l’ambiance ${amb.name}`}
                  >
                    <Edit3 className="w-3 h-3" />
                  </button>
                </div>
              );
            })}

            <button
              type="button"
              onClick={() => {
                setEditingAmbiance(null);
                setAmbianceModalOpen(true);
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-bold border border-dashed border-[#8A5EB0] bg-[#FAF6FE] hover:bg-[#F1E7FB] text-[#5D3B82] transition-colors cursor-pointer inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Créer une ambiance</span>
            </button>
          </div>
        </div>

        {/* IMPROVED 2x2 CATEGORIZED BV NAVIGATION + UNIFIED ACTIONS À SUIVRE */}
        <nav
          aria-label="Menu principal du Bureau d'Administration"
          className="pt-3 border-t border-[#E5DDD0] grid grid-cols-1 lg:grid-cols-2 gap-2.5"
        >
          {navCategories.map((category) => {
            const isConfigActive =
              activeTab === 'legal_emails' || activeTab === 'import' || activeTab === 'faq';
            const isItemActive = (itemId: ShopBVTab) =>
              itemId === 'legal_emails' ? isConfigActive : activeTab === itemId;
            const catActive = category.items.some((i) => isItemActive(i.id));
            return (
              <div
                key={category.id}
                className={`rounded-2xl p-2.5 border transition-colors ${
                  catActive
                    ? 'bg-[#F3F8F6] border-[#21463A]/35'
                    : 'bg-[#FAF7F2]/75 border-[#E5DDD0]'
                }`}
              >
                <div className="flex items-center justify-between px-1 pb-1.5 mb-1.5 border-b border-[#E5DDD0]/80">
                  <span className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#5C534A]">
                    {category.title}
                  </span>
                  {catActive && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#21463A]" aria-hidden="true" />
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {category.items.map((item) => {
                    const active = isItemActive(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          if (item.id === 'legal_emails') {
                            if (!isConfigActive) setActiveTab('legal_emails');
                          } else {
                            setActiveTab(item.id);
                          }
                        }}
                        aria-current={active ? 'page' : undefined}
                        title={item.shortDesc}
                        className={`px-2.5 py-1.5 rounded-xl transition-all cursor-pointer inline-flex items-center gap-1.5 border text-xs font-semibold whitespace-nowrap ${
                          active
                            ? 'bg-[#21463A] text-white border-[#21463A] shadow-2xs'
                            : 'bg-white hover:bg-[#EFEAE1] text-[#1E1B18] border-[#E5DDD0] hover:border-[#C99A3B]/60'
                        }`}
                      >
                        <span
                          className={`shrink-0 ${
                            active
                              ? 'text-[#FBE192]'
                              : item.alert
                              ? 'text-[#C83E4D]'
                              : 'text-[#21463A]'
                          }`}
                        >
                          {item.icon}
                        </span>
                        <span>{item.label}</span>
                        {item.badge !== undefined && (
                          <span
                            className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold leading-none tabular-nums shrink-0 ${
                              active
                                ? 'bg-[#FBE192] text-[#1D3B31]'
                                : item.alert
                                ? 'bg-[#C83E4D] text-white'
                                : 'bg-[#FAF7F2] text-[#5C534A] border border-[#E5DDD0]'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* ACTIONABLE ALERTS STRIP (INSIDE SAME UNIFIED HEADER BLOCK) */}
        <div className="pt-3 border-t border-[#E5DDD0] flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-[#21463A] mr-1">Actions à suivre :</span>
          <button
            type="button"
            onClick={() => {
              setActiveTab('orders');
              setOrderStatusFilter('pending_only');
            }}
            title="Commandes boutique payées à préparer / expédier (hors abonnements Mail Club)"
            className={`px-2.5 py-1 rounded-lg border font-bold cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
              ordersToPrepareCount > 0
                ? 'bg-emerald-100 border-emerald-300 hover:border-emerald-500 text-emerald-950'
                : 'bg-[#FAF7F2] border-[#E5DDD0] hover:border-[#21463A] text-[#5C534A]'
            }`}
          >
            <span>📦 Commandes à expédier : {ordersToPrepareCount}</span>
          </button>
          {openTicketsCount > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('support')}
              className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] border border-[#E5DDD0] hover:border-[#B82E3D] font-semibold text-[#1E1B18] cursor-pointer"
            >
              {openTicketsCount} message(s) SAV en attente
            </button>
          )}
          {openReturnsCount > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('returns')}
              className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] border border-[#E5DDD0] hover:border-[#B82E3D] font-semibold text-[#1E1B18] cursor-pointer"
            >
              {openReturnsCount} retour(s) / rétractation(s)
            </button>
          )}
          {missingLegalCount > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('legal_emails')}
              className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 hover:border-amber-400 font-semibold text-amber-950 cursor-pointer"
            >
              {missingLegalCount} champ(s) légal(aux) à compléter
            </button>
          )}
          {lowStockCount > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('stock')}
              className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] border border-[#E5DDD0] hover:border-[#B82E3D] font-semibold text-[#1E1B18] cursor-pointer"
            >
              {lowStockCount} alerte(s) de stock bas
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setActiveTab('products');
              setProductEditorMode('list');
              setEditingProductId(null);
              setProdSearch('');
              setProdCatFilter('all');
              setProdPhotoFilter('needs_photo');
            }}
            className={`px-2.5 py-1 rounded-lg border font-bold cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
              waitingPhotoProductsCount > 0
                ? 'bg-amber-50 border-amber-300 hover:border-amber-500 text-amber-950'
                : 'bg-[#FAF7F2] border-[#E5DDD0] hover:border-[#21463A] text-[#5C534A]'
            }`}
            title="Afficher tous les produits en attente d'une nouvelle photographie"
          >
            <Camera
              className={`w-3.5 h-3.5 shrink-0 ${
                waitingPhotoProductsCount > 0 ? 'text-amber-700' : 'text-[#8E8478]'
              }`}
            />
            <span>Photos en attente ({waitingPhotoProductsCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('cloud_backup')}
            className={`px-2.5 py-1 rounded-lg border font-bold cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
              activeTab === 'cloud_backup'
                ? 'bg-[#21463A] border-[#21463A] text-white'
                : 'bg-[#F3F8F6] border-[#21463A]/35 hover:border-[#21463A] text-[#21463A]'
            }`}
            title="Créer une sauvegarde Cloud manuelle, synchroniser ou optimiser les images"
          >
            <Cloud className="w-3.5 h-3.5 shrink-0" />
            <span>Sauvegarde & synchro Cloud</span>
          </button>
        </div>
      </div>

      {/* SUMUP / PAYPAL CANCELLATION & REFUND MODAL */}
      {refundModalOrder && (() => {
        const remaining = Math.max(
          0,
          (refundModalOrder.totalCents || 0) - (refundModalOrder.refundedCents || 0)
        );
        const effectiveReason =
          cancelReasonPreset === 'Autre motif' && cancelReasonCustom.trim()
            ? cancelReasonCustom.trim()
            : cancelReasonPreset;

        const handleTypeChange = (nextType: 'full' | 'partial' | 'custom') => {
          setCancellationType(nextType);
          if (nextType === 'full') {
            const fullMap: Record<number, number> = {};
            (refundModalOrder.items || []).forEach((it, i) => {
              fullMap[i] = it.quantity;
            });
            setSelectedCancelItems(fullMap);
            setRefundAmountStr(centsToEurInput(remaining));
            setCancelApologyMessage(
              updateApologyMessageTemplate('full', effectiveReason, fullMap, remaining, refundModalOrder)
            );
          } else if (nextType === 'partial') {
            // Default select first item or keep current map
            const currentTotalItemsSum = (refundModalOrder.items || []).reduce((acc, it, i) => {
              const q = selectedCancelItems[i] || 0;
              return acc + it.unitPriceCents * q;
            }, 0);
            const initialMap = { ...selectedCancelItems };
            let finalSum = currentTotalItemsSum;
            if (currentTotalItemsSum === 0 && (refundModalOrder.items || []).length > 0) {
              initialMap[0] = 1;
              finalSum = refundModalOrder.items[0].unitPriceCents;
              setSelectedCancelItems(initialMap);
            }
            const withShip = cancelRefundShipping ? finalSum + refundModalOrder.shippingCents : finalSum;
            const clamped = Math.min(remaining, withShip);
            setRefundAmountStr(centsToEurInput(clamped));
            setCancelApologyMessage(
              updateApologyMessageTemplate('partial', effectiveReason, initialMap, clamped, refundModalOrder)
            );
          } else {
            setCancelApologyMessage(
              updateApologyMessageTemplate('custom', effectiveReason, selectedCancelItems, eurInputToCents(refundAmountStr), refundModalOrder)
            );
          }
        };

        const handleItemQtyChange = (itemIdx: number, newQty: number) => {
          const maxQ = refundModalOrder.items[itemIdx]?.quantity || 1;
          const clamped = Math.max(0, Math.min(maxQ, newQty));
          const nextMap = { ...selectedCancelItems, [itemIdx]: clamped };
          setSelectedCancelItems(nextMap);

          const itemsSum = (refundModalOrder.items || []).reduce((acc, it, i) => {
            const q = nextMap[i] || 0;
            return acc + it.unitPriceCents * q;
          }, 0);
          const totalWithShip = cancelRefundShipping ? itemsSum + refundModalOrder.shippingCents : itemsSum;
          const clampedSum = Math.min(remaining, totalWithShip);
          setRefundAmountStr(centsToEurInput(clampedSum));
          setCancelApologyMessage(
            updateApologyMessageTemplate(cancellationType, effectiveReason, nextMap, clampedSum, refundModalOrder)
          );
        };

        const handleReasonChange = (preset: string) => {
          setCancelReasonPreset(preset);
          const nextReason = preset === 'Autre motif' && cancelReasonCustom.trim() ? cancelReasonCustom.trim() : preset;
          const currentCents = eurInputToCents(refundAmountStr) || remaining;
          setCancelApologyMessage(
            updateApologyMessageTemplate(cancellationType, nextReason, selectedCancelItems, currentCents, refundModalOrder)
          );
        };

        return (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
            <form
              onSubmit={handleExecuteOrderRefund}
              className="w-full max-w-2xl bg-white border border-[#D4E0DC] rounded-[28px] p-5 sm:p-7 shadow-2xl space-y-5 my-auto max-h-[92vh] overflow-y-auto"
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-3 border-b border-[#E5DDD0] pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-rose-50 text-[#B82E3D] border border-rose-200">
                      Annulation & Remboursement
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FAF7F2] text-[#21463A] border border-[#E5DDD0]">
                      {refundModalOrder.paymentProvider === 'paypal' ? 'PayPal' : 'SumUp'}
                    </span>
                  </div>
                  <h3 className="font-editorial text-xl font-bold text-[#21463A] mt-1.5">
                    Commande n° {refundModalOrder.orderNumber}
                  </h3>
                  <p className="text-xs text-[#5C534A] mt-0.5">
                    Client : <strong>{refundModalOrder.customer.fullName}</strong> ({refundModalOrder.customer.email})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRefundModalOrder(null)}
                  className="p-2 rounded-xl hover:bg-stone-100 text-[#5C534A] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {refundModalOrder.isTestOrder && (
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-xs text-amber-950 flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <strong>Commande de test Sandbox :</strong> Le remboursement sera simulé instantanément dans le suivi et le journal, sans débit bancaire réel.
                  </div>
                </div>
              )}

              {/* Mode Selection */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#1E1B18] block">
                  Type d’opération :
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => handleTypeChange('full')}
                    className={`px-3 py-2.5 rounded-xl border text-xs font-bold text-left transition-all cursor-pointer flex flex-col gap-0.5 ${
                      cancellationType === 'full'
                        ? 'bg-[#21463A] text-white border-[#21463A] shadow-xs'
                        : 'bg-[#FAF7F2] hover:bg-stone-100 text-[#1E1B18] border-[#E5DDD0]'
                    }`}
                  >
                    <span>🛑 Annulation totale</span>
                    <span className={`text-[10px] font-normal ${cancellationType === 'full' ? 'text-white/80' : 'text-[#7D746A]'}`}>
                      Toute la commande ({formatPriceCents(remaining, refundModalOrder.currency)})
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTypeChange('partial')}
                    className={`px-3 py-2.5 rounded-xl border text-xs font-bold text-left transition-all cursor-pointer flex flex-col gap-0.5 ${
                      cancellationType === 'partial'
                        ? 'bg-[#21463A] text-white border-[#21463A] shadow-xs'
                        : 'bg-[#FAF7F2] hover:bg-stone-100 text-[#1E1B18] border-[#E5DDD0]'
                    }`}
                  >
                    <span>✂️ Annulation partielle</span>
                    <span className={`text-[10px] font-normal ${cancellationType === 'partial' ? 'text-white/80' : 'text-[#7D746A]'}`}>
                      Articles ou quantités ciblés
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTypeChange('custom')}
                    className={`px-3 py-2.5 rounded-xl border text-xs font-bold text-left transition-all cursor-pointer flex flex-col gap-0.5 ${
                      cancellationType === 'custom'
                        ? 'bg-[#21463A] text-white border-[#21463A] shadow-xs'
                        : 'bg-[#FAF7F2] hover:bg-stone-100 text-[#1E1B18] border-[#E5DDD0]'
                    }`}
                  >
                    <span>💸 Geste / Montant libre</span>
                    <span className={`text-[10px] font-normal ${cancellationType === 'custom' ? 'text-white/80' : 'text-[#7D746A]'}`}>
                      Saisie libre du montant
                    </span>
                  </button>
                </div>
              </div>

              {/* Partial Items Selector */}
              {cancellationType === 'partial' && (
                <div className="p-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#21463A] uppercase tracking-wider">
                      Sélection des articles à annuler :
                    </span>
                    <span className="text-[11px] text-[#7D746A]">
                      Indique les quantités à annuler & rembourser
                    </span>
                  </div>

                  <div className="divide-y divide-[#E5DDD0] border border-[#E5DDD0] rounded-xl overflow-hidden bg-white">
                    {(refundModalOrder.items || []).map((it, idx) => {
                      const curQty = selectedCancelItems[idx] || 0;
                      const isSelected = curQty > 0;
                      return (
                        <div
                          key={idx}
                          className={`p-3 flex flex-wrap items-center justify-between gap-3 text-xs transition-colors ${
                            isSelected ? 'bg-amber-50/60' : 'hover:bg-stone-50'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-[200px]">
                            <button
                              type="button"
                              onClick={() => handleItemQtyChange(idx, isSelected ? 0 : it.quantity)}
                              className="text-[#21463A] cursor-pointer"
                            >
                              {isSelected ? (
                                <CheckSquare className="w-4 h-4 text-[#B82E3D]" />
                              ) : (
                                <Square className="w-4 h-4 text-[#8E8478]" />
                              )}
                            </button>
                            <div>
                              <p className="font-semibold text-[#1E1B18]">
                                {it.name} {it.variantLabel ? `(${it.variantLabel})` : ''}
                              </p>
                              <p className="text-[11px] text-[#7D746A]">
                                Commandé : × {it.quantity} · Prix unitaire : {formatPriceCents(it.unitPriceCents, refundModalOrder.currency)}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] text-[#5C534A]">À annuler :</span>
                              <input
                                type="number"
                                min={0}
                                max={it.quantity}
                                value={curQty}
                                onChange={(e) => handleItemQtyChange(idx, parseInt(e.target.value, 10) || 0)}
                                className="w-14 px-2 py-1 rounded-lg border border-[#D4E0DC] bg-white text-center font-bold text-xs"
                              />
                              <span className="text-[11px] text-[#7D746A]">/ {it.quantity}</span>
                            </div>

                            <span className="font-bold text-[#B82E3D] tabular-nums min-w-[65px] text-right">
                              {formatPriceCents(it.unitPriceCents * curQty, refundModalOrder.currency)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Shipping refund toggle in partial */}
                  {refundModalOrder.shippingCents > 0 && (
                    <label className="flex items-center gap-2 text-xs font-semibold text-[#1E1B18] cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={cancelRefundShipping}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setCancelRefundShipping(checked);
                          const itemsSum = (refundModalOrder.items || []).reduce((acc, it, i) => {
                            const q = selectedCancelItems[i] || 0;
                            return acc + it.unitPriceCents * q;
                          }, 0);
                          const nextTotal = checked ? itemsSum + refundModalOrder.shippingCents : itemsSum;
                          const clamped = Math.min(remaining, nextTotal);
                          setRefundAmountStr(centsToEurInput(clamped));
                          setCancelApologyMessage(
                            updateApologyMessageTemplate(
                              cancellationType,
                              effectiveReason,
                              selectedCancelItems,
                              clamped,
                              refundModalOrder
                            )
                          );
                        }}
                        className="rounded border-[#D4E0DC] text-[#21463A] focus:ring-[#21463A]"
                      />
                      <span>
                        Rembourser également les frais de port ({formatPriceCents(refundModalOrder.shippingCents, refundModalOrder.currency)})
                      </span>
                    </label>
                  )}
                </div>
              )}

              {/* Restock option */}
              <div className="p-3.5 bg-[#F3F8F6] border border-[#D4E0DC] rounded-2xl flex items-center justify-between gap-3">
                <label className="flex items-center gap-2.5 text-xs font-bold text-[#21463A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cancelRestock}
                    onChange={(e) => setCancelRestock(e.target.checked)}
                    className="rounded border-[#D4E0DC] text-[#21463A] focus:ring-[#21463A]"
                  />
                  <span>🔄 Remettre automatiquement en stock les quantités annulées dans le catalogue</span>
                </label>
              </div>

              {/* Cancellation Reason */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-[#1E1B18] block">
                  Motif de l’annulation / explication : *
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    'Rupture de stock imprévue à l’atelier',
                    'Défaut constaté lors de la préparation',
                    'Demande expresse d’annulation par le client',
                    'Délai de fabrication dépassé',
                    'Erreur de référence ou d’adresse',
                    'Autre motif',
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => handleReasonChange(preset)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                        cancelReasonPreset === preset
                          ? 'bg-[#21463A] text-white border-[#21463A]'
                          : 'bg-[#FAF7F2] hover:bg-stone-100 text-[#5C534A] border-[#E5DDD0]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>

                {cancelReasonPreset === 'Autre motif' && (
                  <input
                    type="text"
                    required
                    placeholder="Préciser le motif personnalisé..."
                    value={cancelReasonCustom}
                    onChange={(e) => {
                      setCancelReasonCustom(e.target.value);
                      const currentCents = eurInputToCents(refundAmountStr) || remaining;
                      setCancelApologyMessage(
                        updateApologyMessageTemplate(
                          cancellationType,
                          e.target.value || 'Autre motif',
                          selectedCancelItems,
                          currentCents,
                          refundModalOrder
                        )
                      );
                    }}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#D4E0DC] bg-[#F3F8F6] text-xs font-semibold select-text"
                  />
                )}
              </div>

              {/* Personalized Apology & Explanation Email Message */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#1E1B18] flex items-center gap-1.5">
                    <Mail className="w-4 h-4 text-[#21463A]" />
                    <span>Message d’explications et d’excuses envoyé au client :</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const currentCents = eurInputToCents(refundAmountStr) || remaining;
                      setCancelApologyMessage(
                        updateApologyMessageTemplate(
                          cancellationType,
                          effectiveReason,
                          selectedCancelItems,
                          currentCents,
                          refundModalOrder
                        )
                      );
                    }}
                    className="text-[11px] text-[#21463A] hover:underline font-bold cursor-pointer"
                  >
                    Réinitialiser le modèle
                  </button>
                </div>
                <textarea
                  rows={6}
                  required
                  value={cancelApologyMessage}
                  onChange={(e) => setCancelApologyMessage(e.target.value)}
                  className="w-full p-3.5 rounded-2xl border border-[#D4E0DC] bg-[#FAF7F2] text-xs leading-relaxed font-sans select-text"
                />
                <label className="flex items-center gap-2 text-xs font-semibold text-[#1E1B18] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cancelSendEmail}
                    onChange={(e) => setCancelSendEmail(e.target.checked)}
                    className="rounded border-[#D4E0DC] text-[#21463A] focus:ring-[#21463A]"
                  />
                  <span>
                    Envoyer cet e-mail avec excuses officielles et confirmation de remboursement à{' '}
                    <strong>{refundModalOrder.customer.email}</strong>
                  </span>
                </label>
              </div>

              {/* Financial Recap & Amount to Refund */}
              <div className="p-4 rounded-2xl bg-[#F3F8F6] border border-[#D4E0DC] grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="block text-[11px] text-[#7D746A]">Total initial commande</span>
                  <strong className="text-sm font-bold text-[#1E1B18]">
                    {formatPriceCents(refundModalOrder.totalCents, refundModalOrder.currency)}
                  </strong>
                </div>
                <div>
                  <span className="block text-[11px] text-[#7D746A]">Déjà remboursé</span>
                  <strong className="text-sm font-bold text-[#5C534A]">
                    {formatPriceCents(refundModalOrder.refundedCents || 0, refundModalOrder.currency)}
                  </strong>
                </div>
                <div>
                  <span className="block text-[11px] text-[#7D746A]">Montant à recréditer</span>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <input
                      type="text"
                      required
                      value={refundAmountStr}
                      onChange={(e) => setRefundAmountStr(e.target.value)}
                      className="w-28 px-2.5 py-1 rounded-lg border border-[#D4E0DC] bg-white text-sm font-extrabold text-[#B82E3D] tabular-nums"
                    />
                    <span className="text-xs font-bold text-[#21463A]">
                      ({refundModalOrder.paymentProvider === 'paypal' ? 'PayPal' : 'SumUp'})
                    </span>
                  </div>
                </div>
              </div>

              {refundError && (
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-300 text-xs font-bold text-[#B82E3D]">
                  {refundError}
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#E5DDD0]">
                <button
                  type="button"
                  onClick={() => setRefundModalOrder(null)}
                  className="px-5 py-2.5 rounded-full border border-[#D4E0DC] text-xs font-bold text-[#5C534A] hover:bg-stone-100 cursor-pointer"
                >
                  Fermer sans annuler
                </button>

                <button
                  type="submit"
                  disabled={refundBusy}
                  className="px-6 py-2.5 rounded-full bg-[#B82E3D] hover:bg-[#992230] text-white text-xs sm:text-sm font-bold cursor-pointer inline-flex items-center gap-2 shadow-sm transition-colors"
                >
                  <RotateCcw className={`w-4 h-4 ${refundBusy ? 'animate-spin' : ''}`} />
                  <span>
                    {refundBusy
                      ? 'Remboursement en cours…'
                      : `Confirmer le remboursement (${refundAmountStr} €)`}
                  </span>
                </button>
              </div>
            </form>
          </div>
        );
      })()}

      {/* =================================================================== */}
      {/* TAB 1: ORDERS MANAGEMENT (Detail opens ONLY on clicking orderNumber) */}
      {/* =================================================================== */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          {!isFirebaseAuthed && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-950 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                Connectez-vous via Google Administrateur pour synchroniser en temps réel les commandes clients protégées dans Firestore.
              </span>
            </div>
          )}

          {anomalyOrders.length > 0 && (
            <div className="p-4 bg-rose-50 border-2 border-[#B82E3D] rounded-2xl text-xs text-rose-950 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-[#B82E3D] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-[#B82E3D]">
                    ⚠️ Alerte suivi transporteur : {anomalyOrders.length} colis en anomalie
                  </p>
                  <p className="text-[11px] text-rose-900 mt-0.5">
                    {anomalyOrders
                      .map(
                        (a) =>
                          `${a.orderNumber} (${a.customer.fullName} · ${a.trackingNumber || 'sans suivi'}) : ${
                            a.trackingAnomalyNote || 'Anomalie signalée'
                          }`
                      )
                      .join(' — ')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOrderStatusFilter('anomaly_only')}
                className="px-3 py-1.5 rounded-xl bg-[#B82E3D] text-white font-bold text-xs cursor-pointer shrink-0"
              >
                Isoler les anomalies ({anomalyOrders.length})
              </button>
            </div>
          )}

          <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative flex-1 min-w-[200px] sm:max-w-xs">
                <Search className="w-4 h-4 text-[#8E8478] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="N° commande, nom ou email..."
                  className="w-full pl-9 pr-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs focus:outline-none select-text"
                />
              </div>

              <select
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value as any)}
                className="px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18] cursor-pointer"
              >
                <option value="pending_only">
                  En attente de traitement ({pendingOrdersCount})
                </option>
                <option value="all">Toutes (incl. Terminées) ({orders.length})</option>
                {anomalyOrders.length > 0 && (
                  <option value="anomaly_only">
                    ⚠️ Colis en anomalie ({anomalyOrders.length})
                  </option>
                )}
                <option value="paid_to_prepare">{ORDER_STATUS_META.paid_to_prepare.label}</option>
                <option value="preparing">{ORDER_STATUS_META.preparing.label}</option>
                <option value="shipped">{ORDER_STATUS_META.shipped.label}</option>
                <option value="delivered">{ORDER_STATUS_META.delivered.label}</option>
                {(Object.keys(ORDER_STATUS_META) as ShopOrderStatus[])
                  .filter(
                    (st) =>
                      st !== 'paid_to_prepare' &&
                      st !== 'preparing' &&
                      st !== 'shipped' &&
                      st !== 'delivered'
                  )
                  .map((st) => (
                    <option key={st} value={st}>
                      {ORDER_STATUS_META[st].label}
                    </option>
                  ))}
              </select>

              <div className="flex flex-wrap items-center gap-1 bg-[#FAF7F2] p-1 rounded-xl border border-[#D6CEC2] text-xs">
                <button
                  type="button"
                  onClick={() => setOrderTypeFilter('all')}
                  className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                    orderTypeFilter === 'all'
                      ? 'bg-[#21463A] text-white'
                      : 'text-[#5C534A] hover:text-[#1E1B18]'
                  }`}
                >
                  Toutes ({orders.length})
                </button>
                <button
                  type="button"
                  onClick={() => setOrderTypeFilter('real_only')}
                  className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                    orderTypeFilter === 'real_only'
                      ? 'bg-[#21463A] text-white'
                      : 'text-[#5C534A] hover:text-[#1E1B18]'
                  }`}
                >
                  Réelles ({orders.filter((o) => !o.isTestOrder).length})
                </button>
                {testOrdersCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setOrderTypeFilter('test_only')}
                    className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                      orderTypeFilter === 'test_only'
                        ? 'bg-amber-600 text-white'
                        : 'text-amber-800 hover:text-amber-950'
                    }`}
                  >
                    Sandbox ({testOrdersCount})
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={trackingCheckBusy}
                onClick={() => handleCheckParcelTrackings(false)}
                className="px-3.5 py-2 bg-[#EEF6F3] hover:bg-[#DFECE8] border border-[#C6DAD2] text-[#21463A] rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                title="Vérifie le suivi des commandes expédiées : passe automatiquement en « Terminée » si livré ou alerte en cas d'anomalie"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${trackingCheckBusy ? 'animate-spin' : ''}`} />
                <span>{trackingCheckBusy ? 'Vérification suivis…' : 'Vérifier suivis colis'}</span>
              </button>

              {testOrdersCount > 0 && onDeleteOrder && (
                confirmPurgeTests ? (
                  <div className="flex items-center gap-1.5 bg-amber-50 border border-amber-300 rounded-xl px-2.5 py-1.5 text-xs">
                    <span className="font-bold text-amber-950">Purger {testOrdersCount} tests ?</span>
                    <button
                      type="button"
                      onClick={async () => {
                        const toDelete = orders.filter((o) => o.isTestOrder);
                        for (const o of toDelete) {
                          await onDeleteOrder(o.id);
                        }
                        setConfirmPurgeTests(false);
                        setSelectedOrderId(null);
                        showToast(`${toDelete.length} commande(s) de test supprimée(s).`);
                      }}
                      className="px-2 py-1 bg-[#B82E3D] text-white font-bold rounded-lg cursor-pointer"
                    >
                      Oui
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmPurgeTests(false)}
                      className="px-2 py-1 bg-white border border-amber-300 text-amber-950 font-semibold rounded-lg cursor-pointer"
                    >
                      Non
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmPurgeTests(true)}
                    className="px-3 py-2 bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 rounded-xl text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-amber-700" />
                    <span>Purger les {testOrdersCount} tests</span>
                  </button>
                )
              )}

              <button
                type="button"
                disabled={filteredOrders.length === 0}
                onClick={handleExportOrdersCsv}
                className="px-4 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] disabled:opacity-50 border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18] cursor-pointer inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exporter CSV ({filteredOrders.length})</span>
              </button>
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-10 text-center space-y-2">
              <ClipboardList className="w-8 h-8 text-[#8E8478] mx-auto" />
              <p className="font-editorial text-lg font-bold text-[#1E1B18]">
                {orderStatusFilter === 'pending_only'
                  ? 'Aucune commande en attente de traitement'
                  : 'Aucune commande enregistrée pour ce filtre'}
              </p>
              <p className="text-xs text-[#5C534A]">
                {orderStatusFilter === 'pending_only'
                  ? 'Toutes vos commandes sont terminées ! Vous pouvez afficher l’historique des commandes « Terminées » via le menu déroulant des statuts ci-dessus.'
                  : 'Dès qu’un client valide son règlement via SumUp ou PayPal, sa commande apparaît ici.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Order List — ONLY clicking the orderNumber opens the details */}
              <div className="lg:col-span-5 bg-white border border-[#E5DDD0] rounded-[24px] divide-y divide-[#E5DDD0] overflow-hidden shadow-2xs">
                <div className="px-4 py-2.5 bg-[#F3F8F6] text-[11px] font-semibold text-[#21463A] flex items-center justify-between gap-2">
                  <span>
                    Cliquez sur le <strong>numéro de commande</strong> pour ouvrir la fiche.
                  </span>
                  {orderStatusFilter === 'pending_only' && (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#21463A] bg-white px-2 py-0.5 rounded-full border border-[#C6DAD2]">
                      En attente ({filteredOrders.length})
                    </span>
                  )}
                </div>
                {filteredOrders.map((ord) => {
                  const meta = ORDER_STATUS_META[ord.fulfillmentStatus] || ORDER_STATUS_META.paid_to_prepare;
                  const isSel = selectedOrder?.id === ord.id;
                  return (
                    <div
                      key={ord.id}
                      className={`w-full p-4 text-left transition-colors space-y-1.5 ${
                        isSel ? 'bg-[#F3F8F6]' : 'hover:bg-[#FAF7F2]/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedOrderId(isSel ? null : ord.id)}
                          className="font-postal-mono text-xs sm:text-sm font-black text-[#B82E3D] hover:underline cursor-pointer tabular-nums"
                          title="Cliquer sur le numéro de commande pour ouvrir le détail"
                        >
                          {ord.orderNumber}
                        </button>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {ord.trackingAnomaly && ord.fulfillmentStatus !== 'delivered' && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-[#B82E3D] border border-rose-300">
                              ⚠️ ANOMALIE COLIS
                            </span>
                          )}
                          {ord.isTestOrder && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300">
                              TEST
                            </span>
                          )}
                          <span className={`text-[11px] font-bold px-2 py-0.5 rounded-lg border ${meta.colorClass}`}>
                            {meta.label}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#1E1B18] truncate">
                          {ord.customer.fullName}
                        </span>
                        <span className="font-editorial font-bold text-[#21463A] tabular-nums shrink-0">
                          {formatPriceCents(ord.totalCents, ord.currency)}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#5C534A] tabular-nums">
                        {new Date(ord.createdAt).toLocaleString('fr-FR')} · {(ord.items || []).length} article(s)
                        {ord.trackingNumber ? ` · Suivi : ${ord.trackingNumber}` : ''}
                      </p>
                      {ord.trackingAnomaly && ord.trackingAnomalyNote && ord.fulfillmentStatus !== 'delivered' && (
                        <p className="text-[11px] font-semibold text-[#B82E3D] bg-rose-50 border border-rose-200 rounded-lg px-2 py-1">
                          ⚠️ {ord.trackingAnomalyNote}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Order Detail */}
              {!selectedOrder ? (
                <div className="lg:col-span-7 bg-white border border-dashed border-[#D4E0DC] rounded-[24px] p-10 text-center space-y-2">
                  <ClipboardList className="w-8 h-8 text-[#21463A]/60 mx-auto" />
                  <p className="font-editorial text-lg font-bold text-[#21463A]">
                    Sélectionnez un numéro de commande
                  </p>
                  <p className="text-xs text-[#5C534A] max-w-md mx-auto leading-relaxed">
                    Pour accéder aux articles, à l’adresse de livraison, au numéro de suivi transporteur ou au remboursement, cliquez directement sur le numéro de commande dans la colonne de gauche.
                  </p>
                </div>
              ) : (
                <form
                  onSubmit={handleSaveOrderDetails}
                  className="lg:col-span-7 bg-white border border-[#E5DDD0] rounded-[24px] p-6 space-y-5 shadow-2xs"
                >
                  {selectedOrder.isTestOrder && (
                    <div className="p-3.5 bg-amber-50 border-2 border-dashed border-amber-300 rounded-2xl text-xs text-amber-950 flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-bold">Commande de simulation (Test / Sandbox SumUp)</p>
                          <p className="text-[11px] text-amber-900 leading-relaxed">
                            Aucun paiement bancaire réel n’a été perçu et aucun colis ne doit être préparé ni expédié.
                          </p>
                        </div>
                      </div>
                      {onDeleteOrder && (
                        confirmDeleteOrderId === selectedOrder.id ? (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={async () => {
                                await onDeleteOrder(selectedOrder.id);
                                setSelectedOrderId(null);
                                setConfirmDeleteOrderId(null);
                                showToast(`Commande test ${selectedOrder.orderNumber} supprimée.`);
                              }}
                              className="px-2.5 py-1 text-[11px] font-bold bg-[#B82E3D] text-white rounded-lg cursor-pointer"
                            >
                              Confirmer
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteOrderId(null)}
                              className="px-2 py-1 text-[11px] font-semibold bg-white border border-amber-300 rounded-lg cursor-pointer"
                            >
                              Non
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteOrderId(selectedOrder.id)}
                            className="px-2.5 py-1 text-[11px] font-bold bg-white hover:bg-rose-50 text-[#B82E3D] border border-rose-300 rounded-lg cursor-pointer shrink-0 inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Supprimer</span>
                          </button>
                        )
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5DDD0] pb-4">
                    <div>
                      <p className="text-xs font-semibold text-[#B82E3D]">
                        Commande {selectedOrder.orderNumber}
                      </p>
                      <h2 className="font-editorial text-xl font-bold text-[#1E1B18]">
                        {selectedOrder.customer.fullName}
                      </h2>
                      <p className="text-xs text-[#5C534A] select-text">
                        {selectedOrder.customer.email}
                        {selectedOrder.customer.phone ? ` · ${selectedOrder.customer.phone}` : ''}
                      </p>
                    </div>
                    <div className="text-right space-y-1">
                      <p className="font-editorial text-2xl font-bold text-[#21463A] tabular-nums">
                        {formatPriceCents(selectedOrder.totalCents, selectedOrder.currency)}
                      </p>
                      <p className="text-[11px] font-postal-mono text-[#5C534A]">
                        {selectedOrder.paymentProvider === 'paypal'
                          ? `PayPal : ${selectedOrder.paypalCaptureId || selectedOrder.paypalOrderId || '—'}${
                              selectedOrder.paypalPayerEmail ? ` (${selectedOrder.paypalPayerEmail})` : ''
                            }`
                          : `SumUp : ${selectedOrder.sumupTransactionCode || selectedOrder.sumupCheckoutId || '—'}`}
                      </p>
                      {(selectedOrder.refundedCents || 0) > 0 && (
                        <p className="text-[11px] font-bold text-[#B82E3D]">
                          Remboursé : {formatPriceCents(selectedOrder.refundedCents || 0, selectedOrder.currency)}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Shipping address */}
                  <div className="p-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl text-xs space-y-1 select-text">
                    <p className="font-bold text-[#1E1B18]">
                      Livraison · {selectedOrder.shippingLabel} ({formatPriceCents(selectedOrder.shippingCents, selectedOrder.currency)})
                    </p>
                    <p>{selectedOrder.customer.addressLine1}</p>
                    {selectedOrder.customer.addressLine2 && <p>{selectedOrder.customer.addressLine2}</p>}
                    <p>
                      {selectedOrder.customer.postalCode} {selectedOrder.customer.city} ({selectedOrder.customer.countryCode})
                    </p>
                    {selectedOrder.customer.customerNote && (
                      <p className="pt-1 text-[#B82E3D] font-semibold">
                        Message client : « {selectedOrder.customer.customerNote} »
                      </p>
                    )}
                  </div>

                  {/* Items & Admin Box Picking Details */}
                  <div className="divide-y divide-[#E5DDD0] border border-[#E5DDD0] rounded-2xl overflow-hidden">
                    {(selectedOrder.items || []).map((it, i) => {
                      const isBox = it.boxMode === 'surprise' || it.boxMode === 'custom';
                      const secretBoxRec = adminOrderSecretsMap[selectedOrder.id]?.secretBoxes?.find(
                        (b: any) => b.boxIndex === i
                      );
                      const boxPickingItems =
                        it.boxMode === 'surprise'
                          ? secretBoxRec?.items || []
                          : (Array.isArray(it.boxItems) && it.boxItems.length > 0
                              ? it.boxItems
                              : secretBoxRec?.items) || [];
                      const boxInternalValueCents =
                        typeof secretBoxRec?.internalValueCents === 'number'
                          ? secretBoxRec.internalValueCents
                          : boxPickingItems.reduce(
                              (sum: number, c: any) => sum + Math.max(0, Number(c?.unitPriceCents || 0)),
                              0
                            );

                      return (
                        <div key={i} className="p-3.5 bg-white space-y-2.5 text-xs">
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-semibold text-[#1E1B18]">
                                  {it.name} {it.variantLabel ? `— ${it.variantLabel}` : ''}
                                </span>
                                {it.sku && (
                                  <span className="text-[10.5px] font-postal-mono text-[#5C534A] bg-[#FAF7F2] px-1.5 py-0.5 rounded">
                                    Réf. {it.sku}
                                  </span>
                                )}
                                {it.boxMode === 'surprise' && (
                                  <span className="px-2 py-0.5 rounded-md bg-[#F4ECF6] text-[#6E3B63] text-[10px] font-bold">
                                    🎲 Coffret Surprends-moi ! (secret client)
                                  </span>
                                )}
                                {it.boxMode === 'custom' && (
                                  <span className="px-2 py-0.5 rounded-md bg-[#EEF6F3] text-[#21463A] text-[10px] font-bold">
                                    💙 Coffret composé par le client
                                  </span>
                                )}
                              </div>
                              <span className="text-[#5C534A] tabular-nums">
                                Quantité : × {it.quantity}
                              </span>
                              {it.cancelledQuantity && it.cancelledQuantity > 0 ? (
                                <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-[#B82E3D] border border-rose-200">
                                  ⚠️ {it.cancelledQuantity} unité(s) annulée(s) & remboursée(s)
                                </span>
                              ) : null}
                            </div>
                            <span className="font-bold text-[#1E1B18] tabular-nums shrink-0">
                              {formatPriceCents(it.lineTotalCents, selectedOrder.currency)}
                            </span>
                          </div>

                          {isBox && (
                            <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                <span className="font-bold text-[#6E3B63]">
                                  Contenu réel à préparer ({boxPickingItems.length} créations)
                                </span>
                                {boxPickingItems.length > 0 && (
                                  <span className="font-bold text-[#21463A] tabular-nums">
                                    Valeur totale interne :{' '}
                                    {formatPriceCents(boxInternalValueCents, selectedOrder.currency)}
                                  </span>
                                )}
                              </div>
                              {boxPickingItems.length === 0 ? (
                                <p className="text-[11px] text-[#7D746A]">
                                  Détail secret en cours de chargement…
                                </p>
                              ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                  {boxPickingItems.map((comp: any, cIdx: number) => (
                                    <div
                                      key={`${comp.productId}_${comp.variantId || cIdx}_${cIdx}`}
                                      className="p-2 rounded-lg bg-white border border-[#E5DDD0] flex items-center gap-2 min-w-0"
                                    >
                                      {comp.imageUrl ? (
                                        <img
                                          src={comp.imageUrl}
                                          alt={comp.illustrationName || comp.variantLabel}
                                          className="w-8 h-8 rounded object-cover border border-[#E5DDD0] shrink-0"
                                        />
                                      ) : (
                                        <div className="w-8 h-8 rounded bg-[#FAF7F2] border border-[#E5DDD0] shrink-0" />
                                      )}
                                      <div className="min-w-0 flex-1">
                                        <p className="text-[11px] font-bold text-[#1E1B18] truncate">
                                          {comp.illustrationName || comp.variantLabel}
                                        </p>
                                        <p className="text-[10px] text-[#5C534A] truncate">
                                          {comp.formatLabel}
                                          {comp.sku ? ` · Réf. ${comp.sku}` : ''}
                                          {typeof comp.unitPriceCents === 'number'
                                            ? ` · ${formatPriceCents(
                                                comp.unitPriceCents,
                                                selectedOrder.currency
                                              )}`
                                            : ''}
                                        </p>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Fulfillment & Carrier Tracking + Customer Notification */}
                  <div className="p-4 bg-[#F3F8F6] border border-[#D4E0DC] rounded-2xl space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-bold text-[#21463A] uppercase tracking-wider flex items-center gap-1.5">
                        <Truck className="w-4 h-4" />
                        <span>Expédition & suivi client</span>
                      </h3>
                      {selectedOrder.shippingEmailSentAt && (
                        <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                          E-mail de suivi envoyé le{' '}
                          {new Date(selectedOrder.shippingEmailSentAt).toLocaleString('fr-FR')}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-[#1E1B18]">Statut de préparation</span>
                        <select
                          value={orderFulfillmentDraft}
                          onChange={(e) => setOrderFulfillmentDraft(e.target.value as ShopOrderStatus)}
                          className="w-full px-3.5 py-2 bg-white border border-[#D4E0DC] rounded-xl text-xs font-semibold"
                        >
                          {(Object.keys(ORDER_STATUS_META) as ShopOrderStatus[]).map((st) => (
                            <option key={st} value={st}>
                              {ORDER_STATUS_META[st].label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-[#1E1B18]">Transporteur *</span>
                        <input
                          type="text"
                          value={orderCarrierDraft}
                          onChange={(e) => setOrderCarrierDraft(e.target.value)}
                          placeholder="Ex : La Poste · Lettre suivie, Colissimo, Mondial Relay…"
                          className="w-full px-3.5 py-2 bg-white border border-[#D4E0DC] rounded-xl text-xs select-text"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-[#1E1B18]">Numéro de suivi *</span>
                        <input
                          type="text"
                          value={orderTrackingNumDraft}
                          onChange={(e) => setOrderTrackingNumDraft(e.target.value)}
                          placeholder="Ex : 1L00493829103"
                          className="w-full px-3.5 py-2 bg-white border border-[#D4E0DC] rounded-xl text-xs font-postal-mono select-text"
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-[#1E1B18]">Lien de suivi (optionnel)</span>
                        <input
                          type="url"
                          value={orderTrackingUrlDraft}
                          onChange={(e) => setOrderTrackingUrlDraft(e.target.value)}
                          placeholder="https://www.laposte.fr/outils/suivre-vos-envois?code=..."
                          className="w-full px-3.5 py-2 bg-white border border-[#D4E0DC] rounded-xl text-xs select-text"
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        disabled={shippingNotifyBusy}
                        onClick={handleShipAndNotifyCustomer}
                        className="px-4 py-2.5 bg-[#21463A] hover:bg-[#B82E3D] text-white text-xs font-bold rounded-full cursor-pointer inline-flex items-center gap-2 transition-colors"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>
                          {shippingNotifyBusy
                            ? 'Envoi de la notification…'
                            : 'Expédier & notifier le client par e-mail'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveTab('legal_emails')}
                        className="text-[11px] font-semibold text-[#21463A] hover:text-[#B82E3D] underline cursor-pointer"
                      >
                        Personnaliser le modèle d’e-mail d’expédition →
                      </button>
                    </div>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#1E1B18]">Notes internes atelier</span>
                    <textarea
                      rows={2}
                      value={orderAdminNotesDraft}
                      onChange={(e) => setOrderAdminNotesDraft(e.target.value)}
                      placeholder="Notes de préparation ou SAV..."
                      className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
                    />
                  </label>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E5DDD0]">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveInvoice(buildOrderInvoiceData(selectedOrder, settings))}
                        className="px-4 py-2 bg-[#EEF6F3] hover:bg-[#DFECE8] border border-[#C6DAD2] text-[#21463A] text-xs font-bold rounded-full cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Voir / Imprimer la facture</span>
                      </button>

                      {(selectedOrder.totalCents || 0) > (selectedOrder.refundedCents || 0) ? (
                        <button
                          type="button"
                          onClick={() => openRefundModalForOrder(selectedOrder)}
                          className="px-4 py-2 bg-white hover:bg-rose-50 border border-rose-300 text-[#B82E3D] text-xs font-bold rounded-full cursor-pointer inline-flex items-center gap-1.5 shadow-2xs"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>
                            Annuler / Rembourser ({selectedOrder.paymentProvider === 'paypal' ? 'PayPal' : 'SumUp'})
                          </span>
                        </button>
                      ) : (
                        <span className="text-xs font-bold text-[#21463A] bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Commande intégralement remboursée</span>
                        </span>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={savingOrder}
                      className="px-5 py-2.5 bg-[#B82E3D] hover:bg-[#992230] text-white text-xs sm:text-sm font-bold rounded-full cursor-pointer inline-flex items-center gap-2"
                    >
                      <Save className="w-4 h-4" />
                      <span>{savingOrder ? 'Enregistrement…' : 'Enregistrer la commande'}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: PRODUCTS CATALOG & FULL-WIDTH DEDICATED EDITOR SUB-PAGE      */}
      {/* =================================================================== */}
      {activeTab === 'products' && (
        <div>
          {(productEditorMode === 'create' || (productEditorMode === 'edit' && editingProduct)) && (
            <ShopProductEditorPage
              key={productEditorMode === 'edit' ? editingProduct?.id || 'edit' : 'create'}
              initialProduct={productEditorMode === 'edit' ? editingProduct : null}
              allProducts={products}
              customCategoryNames={customCategoryNames}
              settings={settings}
              currency={currency}
              onSave={async (saved) => {
                await onSaveProduct(saved);
                setEditingProductId(saved.id);
                setProductEditorMode('edit');
              }}
              onOpenLinkedProduct={(pid) => {
                setEditingProductId(pid);
                setProductEditorMode('edit');
              }}
              onPreview={onPreviewProduct}
              onBack={() => {
                const targetScrollY = catalogListScrollYRef.current;
                setProductEditorMode('list');
                setEditingProductId(null);
                requestAnimationFrame(() => {
                  window.scrollTo({ top: targetScrollY, behavior: 'instant' as ScrollBehavior });
                });
              }}
            />
          )}

          <div
            className={
              productEditorMode === 'create' || (productEditorMode === 'edit' && editingProduct)
                ? 'hidden'
                : 'bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 space-y-5 shadow-2xs'
            }
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-editorial text-xl font-bold text-[#21463A]">
                  Catalogue produits ({products.length})
                </h2>
                <p className="text-xs text-[#5C534A]">
                  Cliquez sur « Modifier » pour ouvrir la fiche produit complète, ou utilisez l’éditeur JSON pour modifier en lot tous les champs des produits (hors images).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCategoryOrganizerOpen(true)}
                  className="px-4 py-2.5 bg-[#FFF4F2] hover:bg-[#FCE6E3] border border-[#C83E4D]/40 text-[#B82E3D] text-xs sm:text-sm font-bold rounded-full cursor-pointer inline-flex items-center gap-1.5 transition-colors shadow-2xs"
                  title="Ouvrir le module 2 colonnes : produits à gauche, catégories à droite"
                >
                  <FolderOpen className="w-4 h-4 text-[#B82E3D]" />
                  <span>Classer par catégories</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBulkDatesOpen(true)}
                  className="px-4 py-2.5 bg-[#EEF6F3] hover:bg-[#DCECE5] border border-[#21463A]/35 text-[#21463A] text-xs sm:text-sm font-bold rounded-full cursor-pointer inline-flex items-center gap-1.5 transition-colors shadow-2xs"
                  title="Modifier facilement la date et l’ordre chronologique de tous les produits"
                >
                  <Calendar className="w-4 h-4 text-[#B82E3D]" />
                  <span>Modifier tous</span>
                </button>
                <button
                  type="button"
                  onClick={() => (bulkJsonOpen ? setBulkJsonOpen(false) : handleOpenBulkJsonEditor())}
                  className="px-4 py-2.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] text-xs sm:text-sm font-bold rounded-full cursor-pointer inline-flex items-center gap-1.5 transition-colors"
                >
                  <Code2 className="w-4 h-4 text-[#C83E4D]" />
                  <span>{bulkJsonOpen ? 'Fermer l’éditeur JSON' : 'Modifier via JSON (tout hors images)'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    catalogListScrollYRef.current = window.scrollY;
                    setEditingProductId(null);
                    setProductEditorMode('create');
                  }}
                  className="px-4 py-2.5 bg-[#21463A] hover:bg-[#B82E3D] text-white text-xs sm:text-sm font-bold rounded-full cursor-pointer inline-flex items-center gap-1.5 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Créer un nouveau produit</span>
                </button>
              </div>
            </div>

            {/* Categories & Collections Side-by-Side Drag-and-Drop Panels */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
              {/* Left Panel: Base Categories Quick Sorting */}
              <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl p-4 space-y-3 flex flex-col">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5 min-w-0">
                    <h3 className="text-xs sm:text-sm font-bold text-[#21463A] flex items-center gap-1.5">
                      <FolderOpen className="w-4 h-4 text-[#B82E3D] shrink-0" />
                      <span>Catégories · Classement rapide</span>
                    </h3>
                    <p className="text-[11px] text-[#5C534A]">
                      Cliquez pour filtrer ou glissez-déposez un produit sur une catégorie.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCategoryOrganizerOpen(true)}
                    className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-[#FFF4F2] border border-[#C83E4D]/45 text-[#B82E3D] text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 shrink-0 transition-colors"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>Module 2 colonnes</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setProdCatFilter('all')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      prodCatFilter === 'all'
                        ? 'bg-[#21463A] text-white border-[#21463A]'
                        : 'bg-white text-[#1E1B18] border-[#D6CEC2] hover:border-[#21463A]'
                    }`}
                  >
                    Tout ({products.length})
                  </button>

                  {(['collections_actuelles', 'anciennes_collections', 'hors_collections'] as ShopCollectionCategory[]).map(
                    (baseCat) => {
                      const dropKey = `base:${baseCat}`;
                      const count = products.filter((p) => p.category === baseCat).length;
                      const isOver = dragOverCategoryKey === dropKey;
                      const isActive = prodCatFilter === baseCat;
                      return (
                        <div
                          key={dropKey}
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.dataTransfer.dropEffect = 'move';
                            if (dragOverCategoryKey !== dropKey) setDragOverCategoryKey(dropKey);
                          }}
                          onDragLeave={() => {
                            if (dragOverCategoryKey === dropKey) setDragOverCategoryKey(null);
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            const pid = e.dataTransfer.getData('text/plain') || draggingProductId;
                            setDragOverCategoryKey(null);
                            setDraggingProductId(null);
                            if (pid) {
                              handleAssignProductToDropCategory(pid, 'base', baseCat);
                            }
                          }}
                          onClick={() => setProdCatFilter(isActive ? 'all' : baseCat)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border-2 transition-all cursor-pointer inline-flex items-center gap-1.5 select-none ${
                            isOver
                              ? 'bg-[#EEF6F3] border-[#21463A] text-[#21463A] scale-[1.04] shadow-md'
                              : isActive
                              ? 'bg-[#21463A] text-white border-[#21463A]'
                              : draggingProductId
                              ? 'bg-white border-dashed border-[#21463A]/60 text-[#21463A]'
                              : 'bg-white border-[#D6CEC2] text-[#1E1B18] hover:border-[#21463A]'
                          }`}
                        >
                          <span>{SHOP_CATEGORY_LABELS[baseCat].shortLabel}</span>
                          <span
                            className={`px-1.5 py-0.2 rounded-md text-[10px] tabular-nums ${
                              isActive ? 'bg-white/20 text-white' : 'bg-[#FAF7F2] text-[#5C534A]'
                            }`}
                          >
                            {count}
                          </span>
                        </div>
                      );
                    }
                  )}
                </div>
              </div>

              {/* Right Panel: Collections (Storefront, Promos, Breadcrumb & SEO) */}
              <div className="bg-[#FFF9F8] border border-[#E6C5C8] rounded-2xl p-4 space-y-3 flex flex-col justify-between">
                <div className="space-y-0.5 min-w-0">
                  <h3 className="text-xs sm:text-sm font-bold text-[#992230] flex items-center gap-1.5">
                    <Tag className="w-4 h-4 text-[#B82E3D] shrink-0" />
                    <span>
                      Collections ({customCategoryNames.length}) · boutique, promos, fil d’Ariane &amp; SEO
                    </span>
                  </h3>
                  <p className="text-[11px] text-[#5C534A]">
                    Sélectionnez une collection dans la liste pour filtrer ou en créer une nouvelle.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <form
                    onSubmit={handleCreateCustomCategory}
                    className="flex items-center gap-1.5 w-full"
                  >
                    <input
                      type="text"
                      value={newCategoryInput}
                      onChange={(e) => setNewCategoryInput(e.target.value)}
                      placeholder="Nouvelle collection (ex : Chats, Noël cosys, Holos…)"
                      className="flex-1 min-w-0 px-3 py-1.5 bg-white border border-[#E6C5C8] focus:border-[#B82E3D] rounded-xl text-xs text-[#1E1B18] focus:outline-none select-text"
                    />
                    <button
                      type="submit"
                      disabled={!newCategoryInput.trim()}
                      className="px-3 py-1.5 rounded-xl bg-[#B82E3D] hover:bg-[#992230] disabled:opacity-45 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1 shrink-0 transition-colors"
                    >
                      <FolderPlus className="w-3.5 h-3.5" />
                      <span>Créer</span>
                    </button>
                  </form>

                  {(() => {
                    const selectedCustomCollection = customCategoryNames.find(
                      (c) => c.toLowerCase() === prodCollectionFilter.toLowerCase()
                    );
                    const selectValue =
                      selectedCustomCollection ||
                      (prodCollectionFilter === '__none__' ? '__none__' : 'all');
                    const noCollectionCount = products.filter(
                      (p) => !(p.collectionName || p.subCategory || '').trim()
                    ).length;

                    return (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 w-full">
                          <select
                            value={selectValue}
                            onChange={(e) => setProdCollectionFilter(e.target.value)}
                            aria-label="Filtrer par collection"
                            className="flex-1 min-w-0 px-3 py-2 bg-white border-2 border-[#E6C5C8] focus:border-[#B82E3D] rounded-xl text-xs font-bold text-[#6B3A4B] focus:outline-none cursor-pointer"
                          >
                            <option value="all">
                              Toutes les collections ({products.length})
                            </option>
                            <option value="__none__">
                              Sans collection ({noCollectionCount})
                            </option>
                            {customCategoryNames.map((catName) => {
                              const count = products.filter(
                                (p) =>
                                  (p.collectionName || p.subCategory || '').trim().toLowerCase() ===
                                  catName.toLowerCase()
                              ).length;
                              return (
                                <option key={catName} value={catName}>
                                  {catName} ({count})
                                </option>
                              );
                            })}
                          </select>

                          {selectedCustomCollection && (
                            <button
                              type="button"
                              onClick={() => handleDeleteCustomCategory(selectedCustomCollection)}
                              className="px-2.5 py-2 rounded-xl bg-white hover:bg-rose-50 border border-[#E6C5C8] hover:border-[#B82E3D] text-[#B82E3D] text-xs font-bold cursor-pointer inline-flex items-center gap-1 shrink-0 transition-colors"
                              title={`Supprimer la collection « ${selectedCustomCollection} »`}
                              aria-label={`Supprimer la collection ${selectedCustomCollection}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Supprimer</span>
                            </button>
                          )}
                        </div>

                        {draggingProductId && (
                          <div className="flex flex-wrap gap-2">
                            {selectedCustomCollection && (
                              <div
                                onDragOver={(e) => {
                                  e.preventDefault();
                                  e.dataTransfer.dropEffect = 'move';
                                  const dropKey = `custom:${selectedCustomCollection}`;
                                  if (dragOverCategoryKey !== dropKey) {
                                    setDragOverCategoryKey(dropKey);
                                  }
                                }}
                                onDragLeave={() => {
                                  const dropKey = `custom:${selectedCustomCollection}`;
                                  if (dragOverCategoryKey === dropKey) {
                                    setDragOverCategoryKey(null);
                                  }
                                }}
                                onDrop={(e) => {
                                  e.preventDefault();
                                  const pid = e.dataTransfer.getData('text/plain') || draggingProductId;
                                  setDragOverCategoryKey(null);
                                  setDraggingProductId(null);
                                  if (pid) {
                                    handleAssignProductToDropCategory(
                                      pid,
                                      'custom',
                                      selectedCustomCollection
                                    );
                                  }
                                }}
                                className={`flex-1 min-w-[180px] px-3 py-1.5 rounded-xl text-xs font-bold border-2 border-dashed transition-all inline-flex items-center gap-1.5 select-none ${
                                  dragOverCategoryKey === `custom:${selectedCustomCollection}`
                                    ? 'bg-[#FFF0F2] border-[#B82E3D] text-[#B82E3D] scale-[1.02] shadow-md'
                                    : 'bg-white border-[#B82E3D]/60 text-[#B82E3D]'
                                }`}
                              >
                                <Tag className="w-3.5 h-3.5 shrink-0" />
                                <span>Déposer dans « {selectedCustomCollection} »</span>
                              </div>
                            )}

                            {customCategoryNames.length > 0 && (
                              <div
                                onDragOver={(e) => {
                                  e.preventDefault();
                                  e.dataTransfer.dropEffect = 'move';
                                  if (dragOverCategoryKey !== 'clear_custom') {
                                    setDragOverCategoryKey('clear_custom');
                                  }
                                }}
                                onDragLeave={() => {
                                  if (dragOverCategoryKey === 'clear_custom') {
                                    setDragOverCategoryKey(null);
                                  }
                                }}
                                onDrop={(e) => {
                                  e.preventDefault();
                                  const pid = e.dataTransfer.getData('text/plain') || draggingProductId;
                                  setDragOverCategoryKey(null);
                                  setDraggingProductId(null);
                                  if (pid) {
                                    handleAssignProductToDropCategory(pid, 'clear_custom', '');
                                  }
                                }}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold border-2 border-dashed transition-all inline-flex items-center gap-1 select-none ${
                                  dragOverCategoryKey === 'clear_custom'
                                    ? 'bg-stone-200 border-stone-600 text-stone-900 scale-[1.02]'
                                    : 'bg-white border-stone-400 text-stone-600'
                                }`}
                              >
                                <X className="w-3 h-3" />
                                <span>Retirer la collection</span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>

            {bulkJsonOpen && (
              <div className="bg-[#FAF7F2] border-2 border-[#C99A3B]/60 rounded-2xl p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-editorial text-base sm:text-lg font-bold text-[#21463A] flex items-center gap-2">
                      <Code2 className="w-5 h-5 text-[#C83E4D]" />
                      <span>Éditeur JSON complet des produits (tout modifiable hors images)</span>
                    </h3>
                    <p className="text-xs text-[#5C534A]">
                      Modifiez n’importe quel champ produit (nom, slug, SKU, collection, descriptions, catégorie, statut, prix, promos, nouveauté, poids, stocks, variantes, SEO, rétractation…) ou importez un fichier <code>.json</code>. Les images existantes des produits et variantes sont automatiquement préservées et jamais écrasées.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={bulkJsonFileInputRef}
                      type="file"
                      accept=".json,application/json"
                      onChange={handleUploadProductsJsonFile}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => bulkJsonFileInputRef.current?.click()}
                      className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#EFEAE1] border border-[#D6CEC2] text-xs font-bold text-[#1E1B18] cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#C83E4D]" />
                      <span>Importer un fichier .JSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadProductsJson}
                      className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#EFEAE1] border border-[#D6CEC2] text-xs font-bold text-[#1E1B18] cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5 text-[#21463A]" />
                      <span>Télécharger .JSON</span>
                    </button>
                  </div>
                </div>

                <textarea
                  rows={16}
                  value={bulkJsonText}
                  onChange={(e) => setBulkJsonText(e.target.value)}
                  spellCheck={false}
                  className="w-full p-3.5 rounded-xl bg-[#1E1B18] text-[#FAF7F2] font-postal-mono text-xs leading-relaxed border border-[#3B352F] focus:outline-none select-text"
                />

                {bulkJsonError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-[#C83E4D]">
                    {bulkJsonError}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setBulkJsonOpen(false)}
                    className="px-4 py-2 rounded-xl bg-white border border-[#D6CEC2] text-xs font-bold text-[#5C534A] cursor-pointer"
                  >
                    Fermer
                  </button>
                  <button
                    type="button"
                    disabled={savingBulkJson}
                    onClick={handleApplyAndSaveBulkJson}
                    className="px-5 py-2.5 rounded-full bg-[#21463A] hover:bg-[#B82E3D] text-white text-xs sm:text-sm font-bold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Save className="w-4 h-4" />
                    <span>{savingBulkJson ? 'Enregistrement…' : 'Appliquer & Enregistrer les modifications JSON'}</span>
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-col lg:flex-row gap-2.5 flex-wrap">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-[#8E8478] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={prodSearch}
                  onChange={(e) => setProdSearch(e.target.value)}
                  placeholder="Rechercher par nom, SKU, collection, catégorie ou résumé..."
                  className="w-full pl-9 pr-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
                />
              </div>
              <select
                value={prodCatFilter}
                onChange={(e) => setProdCatFilter(e.target.value)}
                className="px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold"
              >
                <option value="all">Toutes catégories</option>
                <option value="collections_actuelles">Collections actuelles</option>
                <option value="anciennes_collections">Anciennes collections</option>
                <option value="hors_collections">Hors collections</option>
              </select>
              <select
                value={prodCollectionFilter}
                onChange={(e) => setProdCollectionFilter(e.target.value)}
                className="px-3.5 py-2 bg-[#FFF9F8] border border-[#E6C5C8] rounded-xl text-xs font-semibold text-[#992230]"
              >
                <option value="all">Toutes collections</option>
                <option value="__none__">Sans collection</option>
                {customCategoryNames.map((catName) => (
                  <option key={catName} value={catName}>
                    Collection : {catName}
                  </option>
                ))}
              </select>
              <select
                value={prodSortBy}
                onChange={(e) => setProdSortBy(e.target.value as any)}
                className="px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18]"
              >
                <option value="newest">Tri : Plus récents d’abord</option>
                <option value="oldest">Tri : Plus anciens d’abord</option>
                <option value="collection_asc">Tri : Par collection (A → Z)</option>
                <option value="cat_asc">Tri : Par catégorie (A → Z)</option>
                <option value="name_asc">Tri : Nom (A → Z)</option>
                <option value="price_asc">Tri : Prix croissant</option>
                <option value="price_desc">Tri : Prix décroissant</option>
                <option value="stock_asc">Tri : Stock croissant</option>
                <option value="stock_desc">Tri : Stock décroissant</option>
              </select>
              <button
                type="button"
                onClick={() =>
                  setProdPhotoFilter((prev) => (prev === 'needs_photo' ? 'all' : 'needs_photo'))
                }
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
                  prodPhotoFilter === 'needs_photo'
                    ? 'bg-amber-600 text-white border-amber-700 shadow-2xs'
                    : waitingPhotoProductsCount > 0
                    ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
                    : 'bg-[#FAF7F2] hover:bg-[#EFEAE1] text-[#5C534A] border-[#D6CEC2]'
                }`}
              >
                <Camera className="w-3.5 h-3.5 shrink-0" />
                <span>Photos en attente ({waitingPhotoProductsCount})</span>
              </button>
            </div>

            {prodPhotoFilter === 'needs_photo' && (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-amber-950">
                  <Camera className="w-4 h-4 text-amber-700 shrink-0" />
                  <p className="text-xs font-bold">
                    Produits en attente d&apos;une nouvelle photographie ({filteredProducts.length})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setProdPhotoFilter('all')}
                  className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#FAF7F2] border border-amber-300 text-xs font-bold text-amber-900 cursor-pointer"
                >
                  Voir tout le catalogue
                </button>
              </div>
            )}

            {filteredProducts.length === 0 ? (
              <div className="py-12 text-center space-y-2.5 border border-dashed border-[#D6CEC2] rounded-2xl">
                {prodPhotoFilter === 'needs_photo' ? (
                  <>
                    <Camera className="w-8 h-8 text-amber-600 mx-auto" />
                    <p className="text-xs font-semibold text-[#5C534A]">
                      Aucun produit en attente d&apos;une nouvelle photographie pour le moment.
                    </p>
                    <button
                      type="button"
                      onClick={() => setProdPhotoFilter('all')}
                      className="px-3.5 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-xs font-bold text-[#1E1B18] cursor-pointer"
                    >
                      Revenir au catalogue complet
                    </button>
                  </>
                ) : (
                  <>
                    <Package className="w-8 h-8 text-[#8E8478] mx-auto" />
                    <p className="text-xs font-semibold text-[#5C534A]">
                      Aucun produit trouvé. Créez un produit ou importez votre catalogue depuis SumUp.
                    </p>
                  </>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {paginatedBvProducts.map((prod) => {
                    const stock = getEffectiveProductStock(prod);
                    const waitingNewPhoto = Boolean(prod.seo?.needsNewPhoto);
                    const isDraggingThis = draggingProductId === prod.id;
                    return (
                      <div
                        key={prod.id}
                        draggable
                        onDragStart={(e) => {
                          setDraggingProductId(prod.id);
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/plain', prod.id);
                        }}
                        onDragEnd={() => {
                          setDraggingProductId(null);
                          setDragOverCategoryKey(null);
                        }}
                        className={`p-3.5 rounded-2xl border border-[#E5DDD0] flex flex-col justify-between gap-2.5 transition-all ${
                          isDraggingThis
                            ? 'bg-[#EEF6F3] border-[#21463A]/50 opacity-60'
                            : 'bg-white hover:border-[#21463A]/40 hover:bg-[#FAF7F2]/60 shadow-2xs'
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div
                            className="text-[#8E8478] hover:text-[#21463A] cursor-grab active:cursor-grabbing shrink-0 p-1 mt-0.5"
                            title="Glissez ce produit vers une catégorie ou une collection ci-dessus"
                          >
                            <GripVertical className="w-4 h-4" />
                          </div>

                          <div className="w-14 h-14 rounded-xl overflow-hidden bg-[#F4EBE4] border border-[#EAE0D5] shrink-0">
                            {prod.imageUrl ? (
                              <img
                                src={prod.imageUrl}
                                alt={prod.imageAlt || prod.name}
                                referrerPolicy="no-referrer"
                                style={getThumbnailCropStyle(prod.seo?.thumbnailCrop)}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[#8E8478]">
                                <Package className="w-5 h-5" />
                              </div>
                            )}
                          </div>

                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="font-semibold text-sm text-[#1E1B18] truncate max-w-full">
                                {prod.name}
                              </p>
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                                  prod.status === 'active'
                                    ? 'bg-emerald-50 text-[#21463A] border border-emerald-200'
                                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                                }`}
                              >
                                {prod.status === 'active' ? 'Publié' : prod.status === 'draft' ? 'Brouillon' : 'Archivé'}
                              </span>
                              {waitingNewPhoto && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300 inline-flex items-center gap-1">
                                  <Camera className="w-3 h-3 shrink-0" />
                                  <span>Photo attendue</span>
                                </span>
                              )}
                              <select
                                value={prod.collectionName || prod.subCategory || ''}
                                onChange={async (e) => {
                                  const val = e.target.value.trim();
                                  await onSaveProduct({
                                    ...prod,
                                    collectionName: val || undefined,
                                    subCategory: undefined,
                                    updatedAt: Date.now(),
                                  });
                                  showToast(`Collection de « ${prod.name} » mise à jour : ${val || 'Aucune'}`);
                                }}
                                className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#FAF7F2] text-[#21463A] border border-[#D6CEC2] cursor-pointer"
                                title="Modifier la collection"
                              >
                                <option value="">(Sans collection)</option>
                                {customCategoryNames.map((c) => (
                                  <option key={c} value={c}>
                                    {c}
                                  </option>
                                ))}
                              </select>
                              {prod.isCustomizableBox && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-[#FFF0F2] text-[#992230] border border-[#F5C2C7]">
                                  🎁 Coffret personnalisable
                                </span>
                              )}
                              {getEffectiveVariantMode(prod) === 'illustration' && !prod.isCustomizableBox && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-[#F4ECF6] text-[#6E3B63] border border-[#E4D8E8]">
                                  Format : {getIllustrationProductFormatMeta(prod, settings?.productFormats).plural}
                                </span>
                              )}
                              {prod.promotion?.active && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-rose-50 text-[#B82E3D] border border-rose-200">
                                  Promo
                                </span>
                              )}
                            </div>

                            <p className="text-[11px] text-[#5C534A] truncate">
                              {SHOP_CATEGORY_LABELS[prod.category]?.shortLabel || prod.category}
                              {prod.sku ? ` · Réf. ${prod.sku}` : ''}
                            </p>

                            {prod.shortDescription && (
                              <p className="text-[11px] text-[#7D746A] truncate">{prod.shortDescription}</p>
                            )}
                          </div>
                        </div>

                        <div className="pt-2 border-t border-[#E5DDD0]/80 flex flex-wrap items-center justify-between gap-2">
                          <div className="text-xs text-[#5C534A] tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <strong className="text-[#1E1B18]">
                              {formatPriceCents(prod.priceCents, currency)}
                            </strong>
                            <span>·</span>
                            <span>
                              Stock : <strong className="text-[#1E1B18]">{stock}</strong>
                              {Array.isArray(prod.variants) && prod.variants.length > 0
                                ? getEffectiveVariantMode(prod) === 'illustration'
                                  ? ` (${prod.variants.length} illustration${prod.variants.length > 1 ? 's' : ''})`
                                  : ` (${prod.variants.length} format${prod.variants.length > 1 ? 's' : ''})`
                                : ''}
                            </span>
                            {prod.createdAt && (
                              <span className="text-[11px] text-[#7D746A] inline-flex items-center gap-1.5">
                                <span>·</span>
                                <input
                                  type="date"
                                  value={
                                    inlineDates[prod.id] !== undefined
                                      ? inlineDates[prod.id]
                                      : new Date(prod.createdAt).toISOString().slice(0, 10)
                                  }
                                  onChange={(e) => {
                                    setInlineDates((prev) => ({ ...prev, [prod.id]: e.target.value }));
                                  }}
                                  className="px-1.5 py-0.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded text-[11px] font-postal-mono text-[#1E1B18] cursor-pointer"
                                  title="Modifier la date de publication"
                                />
                                {inlineDates[prod.id] !== undefined &&
                                  inlineDates[prod.id] !== new Date(prod.createdAt).toISOString().slice(0, 10) && (
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        const dateStr = inlineDates[prod.id];
                                        const nextDate = new Date(dateStr).getTime();
                                        if (Number.isFinite(nextDate)) {
                                          await onSaveProduct({
                                            ...prod,
                                            createdAt: nextDate,
                                            updatedAt: Date.now(),
                                          });
                                          showToast(`Date de publication de « ${prod.name} » validée et mise à jour.`);
                                          setInlineDates((prev) => {
                                            const copy = { ...prev };
                                            delete copy[prod.id];
                                            return copy;
                                          });
                                        }
                                      }}
                                      className="px-2 py-0.5 bg-[#21463A] hover:bg-[#1A382E] text-white text-[10px] font-bold rounded cursor-pointer inline-flex items-center gap-1"
                                      title="Valider le changement de date"
                                    >
                                      <Check className="w-3 h-3" />
                                      <span>Valider</span>
                                    </button>
                                  )}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {waitingNewPhoto && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await onSaveProduct({
                                    ...prod,
                                    seo: {
                                      ...(prod.seo || {}),
                                      needsNewPhoto: undefined,
                                    },
                                    updatedAt: Date.now(),
                                  });
                                  showToast(`« ${prod.name} » retiré des photos en attente.`);
                                }}
                                className="px-2 py-1.5 bg-amber-50 hover:bg-emerald-50 border border-amber-300 hover:border-emerald-300 text-amber-900 hover:text-emerald-900 text-[11px] font-bold rounded-xl cursor-pointer inline-flex items-center gap-1 transition-colors"
                                title="Retirer le statut « en attente d'une nouvelle photographie »"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Photo OK</span>
                              </button>
                            )}
                            {onPreviewProduct && (
                              <button
                                type="button"
                                onClick={() => onPreviewProduct(prod)}
                                className="px-2.5 py-1.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] text-xs font-bold rounded-xl cursor-pointer inline-flex items-center gap-1.5 transition-colors"
                                title={
                                  prod.status === 'active'
                                    ? 'Voir la fiche produit sur la boutique'
                                    : 'Prévisualiser cette fiche (même en brouillon)'
                                }
                              >
                                <Eye className="w-3.5 h-3.5 text-[#21463A]" />
                                <span>Prévisualiser</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                catalogListScrollYRef.current = window.scrollY;
                                setEditingProductId(prod.id);
                                setProductEditorMode('edit');
                              }}
                              className="px-3 py-1.5 bg-[#21463A] hover:bg-[#B82E3D] text-white text-xs font-bold rounded-xl cursor-pointer inline-flex items-center gap-1.5 transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Modifier</span>
                            </button>
                            {confirmDeleteProdId === prod.id ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await onDeleteProduct(prod.id);
                                    setConfirmDeleteProdId(null);
                                    showToast('Produit supprimé.');
                                  }}
                                  className="px-2 py-1.5 bg-[#B82E3D] text-white text-[11px] font-bold rounded-lg cursor-pointer"
                                >
                                  Confirmer
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteProdId(null)}
                                  className="px-2 py-1.5 bg-stone-100 text-[#1E1B18] text-[11px] font-semibold rounded-lg cursor-pointer"
                                >
                                  Non
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteProdId(prod.id)}
                                className="p-1.5 text-[#8E8478] hover:text-[#B82E3D] hover:bg-rose-50 rounded-xl cursor-pointer"
                                title="Supprimer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* PAGINATION BAR FOR CATALOGUE PRODUITS (30 PRODUCTS PER PAGE) */}
                <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3">
                  <p className="text-xs font-semibold text-[#5C534A] tabular-nums">
                    Affichage de{' '}
                    <strong className="text-[#1E1B18]">
                      {(safeProdPage - 1) * BV_PRODUCTS_PER_PAGE + 1}–
                      {Math.min(safeProdPage * BV_PRODUCTS_PER_PAGE, filteredProducts.length)}
                    </strong>{' '}
                    sur <strong className="text-[#1E1B18]">{filteredProducts.length}</strong>{' '}
                    produit{filteredProducts.length > 1 ? 's' : ''} ({BV_PRODUCTS_PER_PAGE} par page)
                  </p>

                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    <button
                      type="button"
                      disabled={safeProdPage <= 1}
                      onClick={() => {
                        setProdPage(Math.max(1, safeProdPage - 1));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="px-3 py-1.5 rounded-xl border border-[#D6CEC2] bg-white hover:bg-[#FAF6EE] disabled:opacity-40 disabled:pointer-events-none text-xs font-bold text-[#1E1B18] transition-colors cursor-pointer"
                    >
                      ← Précédent
                    </button>

                    {Array.from({ length: bvTotalProdPages }, (_, i) => i + 1).map((pageNum) => {
                      const isActive = pageNum === safeProdPage;
                      return (
                        <button
                          key={pageNum}
                          type="button"
                          onClick={() => {
                            setProdPage(pageNum);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className={`min-w-[32px] h-[32px] px-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer tabular-nums border ${
                            isActive
                              ? 'bg-[#21463A] text-white border-[#21463A]'
                              : 'bg-white hover:bg-[#FAF6EE] text-[#1E1B18] border-[#D6CEC2]'
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      disabled={safeProdPage >= bvTotalProdPages}
                      onClick={() => {
                        setProdPage(Math.min(bvTotalProdPages, safeProdPage + 1));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="px-3 py-1.5 rounded-xl border border-[#D6CEC2] bg-white hover:bg-[#FAF6EE] disabled:opacity-40 disabled:pointer-events-none text-xs font-bold text-[#1E1B18] transition-colors cursor-pointer"
                    >
                      Suivant →
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: FAST STOCK MATRIX                                            */}
      {/* =================================================================== */}
      {activeTab === 'stock' && (
        <ShopBVStocksTab
          products={products}
          currency={currency}
          defaultLowStockThreshold={settings.lowStockDefaultThreshold ?? 3}
          onAdjustStock={handleQuickStockAdjust}
          onDeleteVariant={handleDeleteProductVariant}
          onBulkDeleteVariants={handleBulkDeleteProductVariants}
        />
      )}

      {/* =================================================================== */}
      {/* TAB 4: SHIPPING RULES & GENERAL STORE SETTINGS (FDP)                */}
      {/* =================================================================== */}
      {activeTab === 'shipping' && (
        <form onSubmit={handleSaveStoreSettings} className="space-y-6">
          <section className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-7 space-y-4 shadow-2xs">
            <h2 className="font-editorial text-xl font-bold text-[#6E3B63]">
              Paramètres généraux &amp; Franco de port
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">Nom de la boutique</span>
                <input
                  type="text"
                  value={settingsDraft.storeName}
                  onChange={(e) => setSettingsDraft((p) => ({ ...p, storeName: e.target.value }))}
                  className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm select-text"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">
                  Franco France (offert dès €)
                </span>
                <input
                  type="text"
                  value={centsToEurInput(settingsDraft.freeShippingGlobalThresholdCents)}
                  onChange={(e) =>
                    setSettingsDraft((p) => ({
                      ...p,
                      freeShippingGlobalThresholdCents: eurInputToCents(e.target.value) || undefined,
                    }))
                  }
                  placeholder="45,00"
                  className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm tabular-nums select-text"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">
                  Poids enveloppe / emballage (g)
                </span>
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={settingsDraft.packagingWeightGrams ?? 11}
                  onChange={(e) =>
                    setSettingsDraft((p) => ({
                      ...p,
                      packagingWeightGrams: Math.max(0, Math.round(Number(e.target.value || 0))),
                    }))
                  }
                  className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm tabular-nums"
                />
                <span className="block text-[10px] text-[#5C534A]">
                  Ajouté automatiquement aux commandes physiques (11 g par défaut).
                </span>
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">Seuil stock faible par défaut</span>
                <input
                  type="number"
                  min={0}
                  value={settingsDraft.lowStockDefaultThreshold}
                  onChange={(e) =>
                    setSettingsDraft((p) => ({
                      ...p,
                      lowStockDefaultThreshold: Math.max(0, Number(e.target.value || 3)),
                    }))
                  }
                  className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm tabular-nums"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">
                Message affiché après paiement confirmé
              </span>
              <textarea
                rows={2}
                value={settingsDraft.orderConfirmationNote || ''}
                onChange={(e) =>
                  setSettingsDraft((p) => ({ ...p, orderConfirmationNote: e.target.value }))
                }
                className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm select-text"
              />
            </label>
          </section>

          <section className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-7 space-y-4 shadow-2xs">
            <h2 className="font-editorial text-xl font-bold text-[#6E3B63]">
              Poids par format / déclinaison (g)
            </h2>
            <p className="text-xs text-[#5C534A]">
              Définis ici le poids standard appliqué par format (ex : Mug = 350g, Format A5 = 40g, etc.).
            </p>
            <div className="space-y-2.5">
              {Object.entries(settingsDraft.formatWeights || {}).map(([formatName, weightVal], idx) => (
                <div key={idx} className="flex items-center gap-3">
                  <input
                    type="text"
                    value={formatName}
                    onChange={(e) => {
                      const nextKey = e.target.value;
                      const copy = { ...(settingsDraft.formatWeights || {}) };
                      delete copy[formatName];
                      if (nextKey.trim()) copy[nextKey.trim()] = weightVal;
                      setSettingsDraft((p) => ({ ...p, formatWeights: copy }));
                    }}
                    placeholder="Nom du format (ex : Mug)"
                    className="flex-1 px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs"
                  />
                  <input
                    type="number"
                    min={0}
                    value={weightVal}
                    onChange={(e) => {
                      const nextW = Math.max(0, Number(e.target.value || 0));
                      setSettingsDraft((p) => ({
                        ...p,
                        formatWeights: { ...(p.formatWeights || {}), [formatName]: nextW },
                      }));
                    }}
                    placeholder="Poids en grammes"
                    className="w-32 px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const copy = { ...(settingsDraft.formatWeights || {}) };
                      delete copy[formatName];
                      setSettingsDraft((p) => ({ ...p, formatWeights: copy }));
                    }}
                    className="p-2 text-rose-600 hover:bg-rose-50 rounded-xl cursor-pointer"
                    title="Supprimer ce format"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => {
                  const copy = { ...(settingsDraft.formatWeights || {}) };
                  let name = 'Nouveau format';
                  let i = 1;
                  while (copy[name]) {
                    name = `Nouveau format ${i++}`;
                  }
                  copy[name] = 50;
                  setSettingsDraft((p) => ({ ...p, formatWeights: copy }));
                }}
                className="px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-xs font-bold text-[#1E1B18] cursor-pointer inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Ajouter un format de poids</span>
              </button>

              {(() => {
                const knownFormats = buildCentralizedFormatCatalog(products, settingsDraft, {
                  includeEmptyRegistered: true,
                }).filter(
                  (fmt) =>
                    !Object.keys(settingsDraft.formatWeights || {}).some(
                      (k) => k.trim().toLowerCase() === fmt.singular.toLowerCase()
                    )
                );
                if (knownFormats.length === 0) return null;
                return (
                  <div className="pt-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-[#5C534A]">
                      Formats du catalogue non configurés :
                    </span>
                    {knownFormats.map((fmt) => (
                      <button
                        key={fmt.key}
                        type="button"
                        onClick={() =>
                          setSettingsDraft((p) => ({
                            ...p,
                            formatWeights: { ...(p.formatWeights || {}), [fmt.singular]: 35 },
                          }))
                        }
                        className="px-2.5 py-1 rounded-lg bg-[#F4F9F6] hover:bg-[#E1F3EB] border border-[#CFE2D9] text-[11px] font-bold text-[#21463A] cursor-pointer"
                      >
                        + {fmt.singular}
                      </button>
                    ))}
                  </div>
                );
              })()}
            </div>
          </section>

          <section className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-7 space-y-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-editorial text-xl font-bold text-[#6E3B63]">
                Grille des frais de port (FDP)
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleApplyLaPosteProShipping}
                  className="px-3.5 py-2 bg-[#EEF6F3] hover:bg-[#DCECE6] border border-[#BFD8CE] text-[#21463A] rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Truck className="w-3.5 h-3.5" />
                  <span>Appliquer tarifs Pro La Poste (Lettre Verte Suivie)</span>
                </button>
                {!(settingsDraft.shippingRules || []).some((r) => isPickupShippingRule(r)) && (
                  <button
                    type="button"
                    onClick={() => {
                      markCalaisPickupDismissed(false);
                      setSettingsDraft((prev) => ({
                        ...prev,
                        shippingRules: [...(prev.shippingRules || []), CALAIS_PICKUP_SHIPPING_RULE],
                      }));
                      showToast('Remise en main propre sur Calais (62) ajoutée. Cliquez sur Enregistrer !');
                    }}
                    className="px-3.5 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#21463A]" />
                    <span>Ajouter remise Calais (62)</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleAddShippingRule}
                  className="px-4 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Ajouter un tarif</span>
                </button>
              </div>
            </div>

            <div className="space-y-4">
              {(settingsDraft.shippingRules || []).map((rule, idx) => (
                <div
                  key={rule.id}
                  className="p-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-[#1E1B18] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rule.active}
                        onChange={(e) =>
                          setSettingsDraft((p) => ({
                            ...p,
                            shippingRules: p.shippingRules.map((r, i) =>
                              i === idx ? { ...r, active: e.target.checked } : r
                            ),
                          }))
                        }
                        className="rounded border-[#D6CEC2] text-[#C83E4D]"
                      />
                      <span>Tarif actif</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        if (isPickupShippingRule(rule)) {
                          markCalaisPickupDismissed(true);
                        }
                        setSettingsDraft((p) => ({
                          ...p,
                          shippingRules: p.shippingRules.filter((_, i) => i !== idx),
                        }));
                      }}
                      className="text-xs font-semibold text-[#C83E4D] hover:underline cursor-pointer inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Supprimer</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <label className="sm:col-span-2 block space-y-1">
                      <span className="text-[11px] font-semibold text-[#5C534A]">Nom du mode de livraison</span>
                      <input
                        type="text"
                        value={rule.name}
                        onChange={(e) =>
                          setSettingsDraft((p) => ({
                            ...p,
                            shippingRules: p.shippingRules.map((r, i) =>
                              i === idx ? { ...r, name: e.target.value } : r
                            ),
                          }))
                        }
                        className="w-full px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-xl text-xs font-semibold"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-[#5C534A]">Zone</span>
                      <select
                        value={rule.zone}
                        onChange={(e) =>
                          setSettingsDraft((p) => ({
                            ...p,
                            shippingRules: p.shippingRules.map((r, i) =>
                              i === idx ? { ...r, zone: e.target.value as ShopShippingZone } : r
                            ),
                          }))
                        }
                        className="w-full px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-xl text-xs font-semibold"
                      >
                        <option value="FR">France (FR)</option>
                        <option value="EU">Europe &amp; Suisse (EU)</option>
                        <option value="WORLD">International (WORLD)</option>
                      </select>
                    </label>

                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-[#5C534A]">Tarif (€)</span>
                      <input
                        type="text"
                        value={centsToEurInput(rule.priceCents)}
                        onChange={(e) =>
                          setSettingsDraft((p) => ({
                            ...p,
                            shippingRules: p.shippingRules.map((r, i) =>
                              i === idx ? { ...r, priceCents: eurInputToCents(e.target.value) } : r
                            ),
                          }))
                        }
                        className="w-full px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-xl text-xs tabular-nums"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-[#5C534A]">Offert dès (€, optionnel)</span>
                      <input
                        type="text"
                        value={centsToEurInput(rule.freeThresholdCents)}
                        onChange={(e) =>
                          setSettingsDraft((p) => ({
                            ...p,
                            shippingRules: p.shippingRules.map((r, i) =>
                              i === idx
                                ? { ...r, freeThresholdCents: eurInputToCents(e.target.value) || undefined }
                                : r
                            ),
                          }))
                        }
                        placeholder="Ex : 45,00"
                        className="w-full px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-xl text-xs tabular-nums"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-[#5C534A]">Poids max (g, optionnel)</span>
                      <input
                        type="number"
                        min={0}
                        value={rule.maxWeightGrams || ''}
                        onChange={(e) =>
                          setSettingsDraft((p) => ({
                            ...p,
                            shippingRules: p.shippingRules.map((r, i) =>
                              i === idx
                                ? {
                                    ...r,
                                    maxWeightGrams: Number(e.target.value) > 0 ? Number(e.target.value) : undefined,
                                  }
                                : r
                            ),
                          }))
                        }
                        placeholder="Ex : 250"
                        className="w-full px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-xl text-xs tabular-nums"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-[#5C534A]">Délai estimé</span>
                      <input
                        type="text"
                        value={rule.estimatedDays || ''}
                        onChange={(e) =>
                          setSettingsDraft((p) => ({
                            ...p,
                            shippingRules: p.shippingRules.map((r, i) =>
                              i === idx ? { ...r, estimatedDays: e.target.value } : r
                            ),
                          }))
                        }
                        placeholder="2 à 4 jours ouvrés"
                        className="w-full px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-xl text-xs"
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-4 sm:p-5 bg-[#FAF7F2] border border-[#D4E0DC] rounded-2xl space-y-4 mt-4">
              <div className="space-y-1">
                <span className="inline-block text-[11px] font-extrabold uppercase tracking-wider text-[#B82E3D]">
                  Mail Club sans abonnement (1 mois &amp; 3 mois)
                </span>
                <h3 className="font-editorial text-lg font-bold text-[#21463A]">
                  Poids du Mail Club pour le calcul des frais de port (variable selon les mois)
                </h3>
                <p className="text-xs text-[#5C534A] leading-relaxed">
                  En abonnement mensuel, les frais de port sont inclus (0 €). Pour les achats <strong>1 mois</strong> ou <strong>3 mois sans abonnement</strong>, le tarif postal est sélectionné automatiquement dans votre grille ci-dessus en fonction du poids du pli (comparé au <em>Poids max (g)</em> de chaque tarif). Vous pouvez définir un poids par défaut et ajuster le poids mois par mois si un numéro est plus lourd.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block space-y-1 bg-white p-3 rounded-xl border border-[#E5DDD0]">
                  <span className="text-xs font-bold text-[#1E1B18]">
                    Poids par défaut · Formule 1 (Voyageur)
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={10000}
                      value={settingsDraft.mailClubFormula1WeightGrams ?? 35}
                      onChange={(e) =>
                        setSettingsDraft((p) => ({
                          ...p,
                          mailClubFormula1WeightGrams: Math.max(1, Number(e.target.value || 35)),
                        }))
                      }
                      className="w-full px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-bold tabular-nums"
                    />
                    <span className="text-xs font-semibold text-[#5C534A]">g</span>
                  </div>
                </label>

                <label className="block space-y-1 bg-white p-3 rounded-xl border border-[#E5DDD0]">
                  <span className="text-xs font-bold text-[#1E1B18]">
                    Poids par défaut · Formule 2 (Résident)
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={10000}
                      value={settingsDraft.mailClubFormula2WeightGrams ?? 45}
                      onChange={(e) =>
                        setSettingsDraft((p) => ({
                          ...p,
                          mailClubFormula2WeightGrams: Math.max(1, Number(e.target.value || 45)),
                        }))
                      }
                      className="w-full px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-bold tabular-nums"
                    />
                    <span className="text-xs font-semibold text-[#5C534A]">g</span>
                  </div>
                </label>

                <label className="block space-y-1 bg-white p-3 rounded-xl border border-[#E5DDD0]">
                  <span className="text-xs font-bold text-[#1E1B18]">
                    FDP du Pack 3 mois sans abonnement
                  </span>
                  <select
                    value={settingsDraft.mailClubThreeMonthsShippingMultiplier || 1}
                    onChange={(e) =>
                      setSettingsDraft((p) => ({
                        ...p,
                        mailClubThreeMonthsShippingMultiplier: Number(e.target.value) === 3 ? 3 : 1,
                      }))
                    }
                    className="w-full px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold"
                  >
                    <option value={1}>1 × tarif postal (selon le poids)</option>
                    <option value={3}>3 × tarif postal mensuel (3 envois)</option>
                  </select>
                </label>
              </div>

              <div className="bg-white p-4 rounded-xl border border-[#E5DDD0] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[#1E1B18]">
                      Poids spécifique par mois / numéro (optionnel — remplace le poids par défaut pour ce mois)
                    </p>
                    <p className="text-[11px] text-[#5C534A]">
                      Laissez vide pour utiliser le poids par défaut ({settingsDraft.mailClubFormula1WeightGrams ?? 35}g / {settingsDraft.mailClubFormula2WeightGrams ?? 45}g). Renseignez un poids en grammes si le courrier d’un mois donné est plus lourd.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {[
                    { key: '2027-01', label: 'Janvier 2027 · N° 1' },
                    { key: '2027-02', label: 'Février 2027 · N° 2' },
                    { key: '2027-03', label: 'Mars 2027 · N° 3' },
                    { key: '2027-04', label: 'Avril 2027 · N° 4' },
                    { key: '2027-05', label: 'Mai 2027 · N° 5' },
                    { key: '2027-06', label: 'Juin 2027 · N° 6' },
                  ].map((m) => {
                    const entry = settingsDraft.mailClubMonthlyWeights?.[m.key] || {};
                    return (
                      <div
                        key={m.key}
                        className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-2"
                      >
                        <p className="text-xs font-bold text-[#21463A]">{m.label}</p>
                        <div className="grid grid-cols-2 gap-2">
                          <label className="block space-y-0.5">
                            <span className="text-[10px] font-semibold text-[#5C534A]">
                              Formule 1 (g)
                            </span>
                            <input
                              type="number"
                              min={0}
                              placeholder={`${settingsDraft.mailClubFormula1WeightGrams ?? 35}g`}
                              value={entry.formula1Grams || ''}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                setSettingsDraft((p) => {
                                  const prevMap = { ...(p.mailClubMonthlyWeights || {}) };
                                  const cur = { ...(prevMap[m.key] || {}) };
                                  if (val > 0) {
                                    cur.formula1Grams = Math.round(val);
                                  } else {
                                    delete cur.formula1Grams;
                                  }
                                  if (!cur.formula1Grams && !cur.formula2Grams) {
                                    delete prevMap[m.key];
                                  } else {
                                    prevMap[m.key] = cur;
                                  }
                                  return { ...p, mailClubMonthlyWeights: prevMap };
                                });
                              }}
                              className="w-full px-2.5 py-1 bg-white border border-[#D6CEC2] rounded-lg text-xs tabular-nums"
                            />
                          </label>
                          <label className="block space-y-0.5">
                            <span className="text-[10px] font-semibold text-[#5C534A]">
                              Formule 2 (g)
                            </span>
                            <input
                              type="number"
                              min={0}
                              placeholder={`${settingsDraft.mailClubFormula2WeightGrams ?? 45}g`}
                              value={entry.formula2Grams || ''}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                setSettingsDraft((p) => {
                                  const prevMap = { ...(p.mailClubMonthlyWeights || {}) };
                                  const cur = { ...(prevMap[m.key] || {}) };
                                  if (val > 0) {
                                    cur.formula2Grams = Math.round(val);
                                  } else {
                                    delete cur.formula2Grams;
                                  }
                                  if (!cur.formula1Grams && !cur.formula2Grams) {
                                    delete prevMap[m.key];
                                  } else {
                                    prevMap[m.key] = cur;
                                  }
                                  return { ...p, mailClubMonthlyWeights: prevMap };
                                });
                              }}
                              className="w-full px-2.5 py-1 bg-white border border-[#D6CEC2] rounded-lg text-xs tabular-nums"
                            />
                          </label>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={savingSettings}
                className="px-6 py-3 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-sm font-bold rounded-full cursor-pointer inline-flex items-center gap-2 shadow-[0_3px_0_#8B2235]"
              >
                <Save className="w-4 h-4" />
                <span>{savingSettings ? 'Enregistrement…' : 'Enregistrer les frais de port'}</span>
              </button>
            </div>
          </section>
        </form>
      )}

      {/* =================================================================== */}
      {/* TAB 5: PROMO CODES                                                  */}
      {/* =================================================================== */}
      {activeTab === 'promos' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleAddPromoCode}
            className="lg:col-span-5 bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 space-y-4 shadow-2xs"
          >
            <h2 className="font-editorial text-xl font-bold text-[#6E3B63]">
              Créer un code promo
            </h2>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">Code *</span>
              <input
                type="text"
                required
                value={newPromoCode}
                onChange={(e) => setNewPromoCode(e.target.value.toUpperCase())}
                placeholder="EX : BIENVENUE10"
                className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm font-postal-mono uppercase select-text"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">Type de remise</span>
                <select
                  value={newPromoType}
                  onChange={(e) => setNewPromoType(e.target.value as 'percent' | 'fixed')}
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold"
                >
                  <option value="percent">Pourcentage (%)</option>
                  <option value="fixed">Montant fixe (€)</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">
                  Valeur ({newPromoType === 'percent' ? '%' : '€'}) *
                </span>
                <input
                  type="text"
                  required
                  value={newPromoValue}
                  onChange={(e) => setNewPromoValue(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm tabular-nums select-text"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">Panier min. (€)</span>
                <input
                  type="text"
                  value={newPromoMinEur}
                  onChange={(e) => setNewPromoMinEur(e.target.value)}
                  placeholder="Ex : 20,00"
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs tabular-nums select-text"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">Limite d’utilisations</span>
                <input
                  type="number"
                  min={1}
                  value={newPromoMaxUses}
                  onChange={(e) => setNewPromoMaxUses(e.target.value)}
                  placeholder="Illimité"
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs tabular-nums"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">
                Réservé à un client précis (e-mail, optionnel)
              </span>
              <input
                type="email"
                value={newPromoCustomerEmail}
                onChange={(e) => setNewPromoCustomerEmail(e.target.value)}
                placeholder="Ex : cliente@email.fr (code personnel)"
                className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">Début (optionnel)</span>
                <input
                  type="datetime-local"
                  value={newPromoStartsStr}
                  onChange={(e) => setNewPromoStartsStr(e.target.value)}
                  className="w-full px-2.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-[11px]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">Expiration (optionnel)</span>
                <input
                  type="datetime-local"
                  value={newPromoExpiresStr}
                  onChange={(e) => setNewPromoExpiresStr(e.target.value)}
                  className="w-full px-2.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-[11px]"
                />
              </label>
            </div>

            <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#1E1B18]">
                  Ciblage optionnel (laisser vide = tout le panier)
                </span>
                {(newPromoTargetCategories.length > 0 ||
                  newPromoTargetCustomCategories.length > 0) && (
                  <button
                    type="button"
                    onClick={() => {
                      setNewPromoTargetCategories([]);
                      setNewPromoTargetCustomCategories([]);
                    }}
                    className="text-[11px] font-semibold text-[#C83E4D] hover:underline cursor-pointer"
                  >
                    Tout effacer
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#5C534A]">
                  Catégories principales
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      'collections_actuelles',
                      'anciennes_collections',
                      'hors_collections',
                    ] as ShopCollectionCategory[]
                  ).map((cat) => {
                    const active = newPromoTargetCategories.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => togglePromoTargetCategory(cat)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#21463A] text-white border-[#21463A]'
                            : 'bg-white text-[#1E1B18] border-[#D6CEC2] hover:border-[#21463A]'
                        }`}
                      >
                        {SHOP_CATEGORY_LABELS[cat]?.shortLabel || cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              {customCategoryNames.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#992230]">
                    Collections (boutique, fil d’Ariane &amp; SEO)
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {customCategoryNames.map((catName) => {
                      const active = newPromoTargetCustomCategories.includes(catName);
                      return (
                        <button
                          key={catName}
                          type="button"
                          onClick={() => togglePromoTargetCustomCategory(catName)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#C83E4D] text-white border-[#C83E4D]'
                              : 'bg-white text-[#6B3A4B] border-[#E6C5C8] hover:border-[#C83E4D]'
                          }`}
                        >
                          {catName}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">Libellé mémo (optionnel)</span>
              <input
                type="text"
                value={newPromoDesc}
                onChange={(e) => setNewPromoDesc(e.target.value)}
                placeholder="Ex : Geste commercial ou offre d’hiver"
                className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
              />
            </label>

            <button
              type="submit"
              className="w-full py-3 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-sm font-bold rounded-full cursor-pointer"
            >
              Activer le code promo
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 space-y-4 shadow-2xs">
            <h2 className="font-editorial text-xl font-bold text-[#1E1B18]">
              Codes enregistrés ({(settingsDraft.promoCodes || []).length})
            </h2>

            {(settingsDraft.promoCodes || []).length === 0 ? (
              <p className="text-xs text-[#5C534A] py-8 text-center">
                Aucun code promo configuré pour l’instant.
              </p>
            ) : (
              <div className="divide-y divide-[#E5DDD0]">
                {(settingsDraft.promoCodes || []).map((promo) => {
                  const targetLabels = Array.from(
                    new Set([
                      ...(promo.targetCategories || []).map(
                        (c) => SHOP_CATEGORY_LABELS[c]?.shortLabel || c
                      ),
                      ...(promo.targetCustomCategories || []),
                      ...(promo.targetSubCategories || []),
                    ])
                  );
                  return (
                  <div key={promo.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-postal-mono font-bold text-sm text-[#1E1B18] select-all">
                        {promo.code}
                        <span className="ml-2 font-sans text-xs font-bold text-[#C83E4D]">
                          {promo.discountType === 'percent'
                            ? `−${promo.value}%`
                            : `−${formatPriceCents(promo.value, currency)}`}
                        </span>
                      </p>
                      <p className="text-xs text-[#5C534A] tabular-nums">
                        {promo.description || 'Remise boutique'} · Utilisé {promo.usedCount || 0}
                        {promo.maxUses ? `/${promo.maxUses}` : ''} fois
                        {promo.minSubtotalCents
                          ? ` · Min. ${formatPriceCents(promo.minSubtotalCents, currency)}`
                          : ''}
                        {promo.assignedCustomerEmail ? ` · Réservé à ${promo.assignedCustomerEmail}` : ''}
                      </p>
                      {targetLabels.length > 0 && (
                        <p className="text-[11px] font-semibold text-[#532989] mt-0.5">
                          Cible : {targetLabels.join(', ')}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          const nextList = settingsDraft.promoCodes.map((p) =>
                            p.id === promo.id ? { ...p, active: !p.active } : p
                          );
                          const next = { ...settingsDraft, promoCodes: nextList, updatedAt: Date.now() };
                          setSettingsDraft(next);
                          await onSaveSettings(next);
                        }}
                        className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                          promo.active
                            ? 'bg-emerald-50 text-[#21463A] border-emerald-200'
                            : 'bg-stone-100 text-[#5C534A] border-stone-200'
                        }`}
                      >
                        {promo.active ? 'Actif' : 'Désactivé'}
                      </button>

                      <button
                        type="button"
                        onClick={async () => {
                          const nextList = settingsDraft.promoCodes.filter((p) => p.id !== promo.id);
                          const next = { ...settingsDraft, promoCodes: nextList, updatedAt: Date.now() };
                          setSettingsDraft(next);
                          await onSaveSettings(next);
                        }}
                        className="p-2 text-[#8E8478] hover:text-[#C83E4D] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* CONFIGURATION SUB-TABS BAR (E-MAILS & LÉGAL | SUMUP · PAYPAL | FAQ) */}
      {/* =================================================================== */}
      {(activeTab === 'legal_emails' || activeTab === 'import' || activeTab === 'faq') && (
        <div className="bg-white border border-[#E5DDD0] rounded-2xl p-2 shadow-2xs flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('legal_emails')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'legal_emails'
                ? 'bg-[#21463A] text-white shadow-2xs'
                : 'bg-[#FAF7F2] hover:bg-[#EFEAE1] text-[#1E1B18] border border-[#E5DDD0]'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>E-mails &amp; Légal</span>
            {missingLegalCount > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                  activeTab === 'legal_emails'
                    ? 'bg-white/20 text-white'
                    : 'bg-[#B82E3D] text-white'
                }`}
              >
                {missingLegalCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('import')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'import'
                ? 'bg-[#21463A] text-white shadow-2xs'
                : 'bg-[#FAF7F2] hover:bg-[#EFEAE1] text-[#1E1B18] border border-[#E5DDD0]'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Tests Paiements · Config</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('faq')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'faq'
                ? 'bg-[#21463A] text-white shadow-2xs'
                : 'bg-[#FAF7F2] hover:bg-[#EFEAE1] text-[#1E1B18] border border-[#E5DDD0]'
            }`}
          >
            <HelpCircle className="w-4 h-4" />
            <span>FAQ</span>
            {settings.faqSettings?.enabled && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                  activeTab === 'faq'
                    ? 'bg-white/20 text-white'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                Active
              </span>
            )}
          </button>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 6: SUMUP IMPORTER (REAL URL + CSV) & API CHECKLIST              */}
      {/* =================================================================== */}
      {activeTab === 'import' && (
        <div className="space-y-6">
          <ShopBVPaymentTestsPanel
            settings={settings}
            sumupStatus={sumupStatus}
            paypalStatus={paypalStatus}
            onOpenEmailTemplate={(key) => {
              setInitialEmailTemplateKey(key);
              setActiveTab('legal_emails');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            showToast={showToast}
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* URL Importer */}
            <form
              onSubmit={handleAnalyzeSumupUrl}
              className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 space-y-4 shadow-2xs"
            >
              <div className="flex items-center gap-2">
                <Globe className="w-5 h-5 text-[#532989]" />
                <h2 className="font-editorial text-lg font-bold text-[#1E1B18]">
                  Importer depuis votre boutique SumUp en ligne
                </h2>
              </div>
              <p className="text-xs text-[#5C534A] leading-relaxed">
                Indiquez l’adresse d’une page catalogue ou d’une fiche produit de votre boutique SumUp pour récupérer automatiquement le titre, le tarif, la photo et la description réels.
              </p>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  required
                  value={importUrl}
                  onChange={(e) => setImportUrl(e.target.value)}
                  placeholder="https://stickyandkawaii.eu/produits"
                  className="flex-1 px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
                />
                <button
                  type="submit"
                  disabled={importingUrl}
                  className="px-4 py-2.5 bg-[#532989] hover:bg-[#411E6E] text-white text-xs font-bold rounded-xl cursor-pointer inline-flex items-center justify-center gap-1.5 shrink-0"
                >
                  {importingUrl ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Lecture…</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Analyser l’URL</span>
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* CSV Importer */}
            <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 space-y-4 shadow-2xs">
              <div className="flex items-center gap-2">
                <Upload className="w-5 h-5 text-[#C83E4D]" />
                <h2 className="font-editorial text-lg font-bold text-[#1E1B18]">
                  Importer depuis un export CSV (SumUp / tableur)
                </h2>
              </div>
              <p className="text-xs text-[#5C534A] leading-relaxed">
                Importez en masse vos articles depuis un fichier CSV (colonnes acceptées : Nom, Prix, Description, Catégorie, Stock, Image, SKU). Aucun produit factice n’est généré.
              </p>
              <input
                ref={csvInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleCsvUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => csvInputRef.current?.click()}
                className="px-5 py-2.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-xs font-bold text-[#1E1B18] cursor-pointer inline-flex items-center gap-2"
              >
                <Upload className="w-4 h-4 text-[#C83E4D]" />
                <span>Choisir un fichier .CSV</span>
              </button>
            </div>
          </div>

          {importError && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs font-semibold text-[#C83E4D]">
              {importError}
            </div>
          )}

          {/* Imported Drafts Preview */}
          {importedDrafts.length > 0 && (
            <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 space-y-4 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-editorial text-lg font-bold text-[#6E3B63]">
                    Aperçu avant import ({importedDrafts.filter((d) => d.selected).length} produit(s) sélectionné(s))
                  </h3>
                  <p className="text-xs text-[#21463A] font-semibold mt-0.5">
                    ✓ Mode anti-doublon actif : cet import remplacera la base de données actuelle et regroupe toutes les dénominations par produit.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleConfirmBulkImport}
                  className="px-5 py-2.5 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs sm:text-sm font-bold rounded-full cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>Écraser &amp; Importer dans la boutique</span>
                </button>
              </div>

              <div className="divide-y divide-[#E5DDD0] max-h-96 overflow-y-auto">
                {importedDrafts.map((draft, idx) => {
                  const isNewCat =
                    Boolean(draft.collectionName && draft.collectionName.trim()) &&
                    !customCategoryNames.some(
                      (c) => c.toLowerCase() === (draft.collectionName || '').trim().toLowerCase()
                    );
                  return (
                    <div key={idx} className="py-3 flex flex-col sm:flex-row sm:items-center gap-3">
                      <input
                        type="checkbox"
                        checked={draft.selected}
                        onChange={(e) =>
                          setImportedDrafts((prev) =>
                            prev.map((d, i) => (i === idx ? { ...d, selected: e.target.checked } : d))
                          )
                        }
                        className="rounded border-[#D6CEC2] text-[#C83E4D]"
                      />
                      {draft.imageUrl && (
                        <img
                          src={draft.imageUrl}
                          alt={draft.name}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-xl object-cover border border-[#EAE0D5] shrink-0"
                        />
                      )}
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-xs sm:text-sm text-[#1E1B18] truncate">
                            {draft.name}
                          </p>
                          {draft.collectionName && (
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                                isNewCat
                                  ? 'bg-emerald-50 text-[#21463A] border-emerald-200'
                                  : 'bg-[#FAF7F2] text-[#5C534A] border-[#E5DDD0]'
                              }`}
                            >
                              {isNewCat
                                ? `✨ Nouvelle catégorie créée : ${draft.collectionName}`
                                : `Catégorie SumUp : ${draft.collectionName}`}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#5C534A] tabular-nums font-semibold">
                          {Array.isArray(draft.variants) && draft.variants.length > 0
                            ? `À partir de ${formatPriceCents(draft.priceCents, currency)} · ${draft.variants.length} dénomination(s)`
                            : formatPriceCents(draft.priceCents, currency)}
                        </p>
                        {Array.isArray(draft.variants) && draft.variants.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {draft.variants.map((v) => (
                              <span
                                key={v.id}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FAF4EC] border border-[#E5DDD0] text-[11px] font-semibold text-[#1D3B31]"
                              >
                                <span>{v.label}</span>
                                <span className="text-[#B82E3D] font-bold">
                                  ({formatPriceCents(v.priceCents, currency)})
                                </span>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <select
                        value={draft.collectionName || ''}
                        onChange={(e) =>
                          setImportedDrafts((prev) =>
                            prev.map((d, i) =>
                              i === idx ? { ...d, collectionName: e.target.value } : d
                            )
                          )
                        }
                        className="w-44 px-2.5 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold cursor-pointer"
                        aria-label="Collection du produit"
                      >
                        <option value="">(Aucune collection)</option>
                        {customCategoryNames.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <select
                        value={draft.category}
                        onChange={(e) =>
                          setImportedDrafts((prev) =>
                            prev.map((d, i) =>
                              i === idx ? { ...d, category: e.target.value as ShopCollectionCategory } : d
                            )
                          )
                        }
                        className="px-2.5 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold"
                      >
                        <option value="collections_actuelles">Collections actuelles</option>
                        <option value="anciennes_collections">Anciennes collections</option>
                        <option value="hors_collections">Hors collections</option>
                      </select>
                      <input
                        type="number"
                        min={0}
                        value={draft.stock}
                        onChange={(e) =>
                          setImportedDrafts((prev) =>
                            prev.map((d, i) =>
                              i === idx ? { ...d, stock: Math.max(0, Number(e.target.value || 0)) } : d
                            )
                          )
                        }
                        className="w-20 px-2.5 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs tabular-nums"
                        aria-label="Stock"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* SumUp API & Cloudflare Workers Setup Guide */}
          <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-7 space-y-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-editorial text-xl font-bold text-[#1E1B18]">
                  Configuration Cloudflare Workers &amp; Paiement SumUp
                </h2>
                <p className="text-xs text-[#5C534A] mt-0.5">
                  Paiements sécurisés, clé secrète exclusivement côté serveur et environnement de test sans risque.
                </p>
              </div>
              <span
                className={`text-xs font-bold px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 ${
                  sumupStatus.testMode
                    ? 'bg-amber-50 text-amber-900 border border-amber-200'
                    : sumupStatus.configured
                    ? 'bg-emerald-50 text-[#21463A] border border-emerald-200'
                    : 'bg-stone-100 text-[#5C534A] border border-[#E5DDD0]'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {sumupStatus.testMode
                    ? '🧪 Mode Test (Sandbox) Actif'
                    : sumupStatus.configured
                    ? '🟢 Mode Production Réel Actif'
                    : '🟡 Secrets Cloudflare à renseigner'}
                </span>
              </span>
            </div>

            {/* Security & Isolation guarantee */}
            <div className="p-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl text-xs space-y-2">
              <p className="font-bold text-[#1E1B18] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#21463A]" />
                <span>Garanties de sécurité et d'isolation de votre boutique :</span>
              </p>
              <ul className="list-disc list-inside space-y-1 text-[#5C534A] leading-relaxed">
                <li>
                  <strong className="text-[#1E1B18]">Clé secrète 100% côté serveur :</strong> Votre clé secrète <code className="font-postal-mono font-bold text-[#1E1B18]">SUMUP_API_KEY</code> est stockée exclusivement dans les secrets Cloudflare Workers chiffrés. Elle n'apparaît <strong>jamais</strong> dans le navigateur du client, ni dans le code JavaScript public, ni dans le dépôt GitHub.
                </li>
                <li>
                  <strong className="text-[#1E1B18]">Boutique SumUp actuelle préservée :</strong> Votre boutique en ligne SumUp existante (<code className="font-postal-mono text-[#1E1B18]">stickyandkawaii.eu/produits</code>) et votre interface SumUp restent strictement inchangées et opérationnelles.
                </li>
                <li>
                  <strong className="text-[#1E1B18]">Environnement de test complet :</strong> Tant que <code className="font-postal-mono font-bold text-[#1E1B18]">SUMUP_TEST_MODE=true</code> (ou avant de renseigner votre clé), le paiement s'exécute en simulation sandbox (création de commande, calcul des frais de port et génération du reçu de test sans aucun débit carte réel).
                </li>
              </ul>
            </div>

            {/* Cloudflare Secrets Table */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#5C534A]">
                Secrets à ajouter dans Cloudflare Workers
              </h3>
              <div className="overflow-x-auto border border-[#E5DDD0] rounded-xl text-xs">
                <table className="w-full text-left">
                  <thead className="bg-[#FAF7F2] text-[#5C534A] border-b border-[#E5DDD0]">
                    <tr>
                      <th className="p-3 font-semibold">Nom du secret</th>
                      <th className="p-3 font-semibold">Valeur / Description</th>
                      <th className="p-3 font-semibold">Rôle</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5DDD0] text-[#1E1B18]">
                    <tr>
                      <td className="p-3 font-postal-mono font-bold text-[#C83E4D]">SUMUP_TEST_MODE</td>
                      <td className="p-3 font-postal-mono">true <span className="text-[#5C534A] font-sans">(ou false en production)</span></td>
                      <td className="p-3 text-[#5C534A]">Active la simulation de commande sécurisée sans débit bancaire</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-postal-mono font-bold text-[#C83E4D]">SUMUP_API_KEY</td>
                      <td className="p-3 font-postal-mono">sup_sk_... <span className="text-[#5C534A] font-sans">(votre clé secrète SumUp)</span></td>
                      <td className="p-3 text-[#5C534A]">Autorise le serveur Cloudflare à initier les paiements auprès de SumUp</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-postal-mono font-bold text-[#C83E4D]">SUMUP_MERCHANT_CODE</td>
                      <td className="p-3 font-postal-mono">MC... <span className="text-[#5C534A] font-sans">(code marchand à 8 caractères)</span></td>
                      <td className="p-3 text-[#5C534A]">Identifie votre compte professionnel SumUp</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-postal-mono font-bold text-[#C83E4D]">SUMUP_CURRENCY</td>
                      <td className="p-3 font-postal-mono">EUR</td>
                      <td className="p-3 text-[#5C534A]">Devise de facturation par carte</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Quick CLI or Dashboard guide */}
            <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-4 space-y-2 text-xs text-[#5C534A]">
              <p className="font-semibold text-[#1E1B18]">
                Comment les renseigner dans Cloudflare ?
              </p>
              <p>
                <strong>Option 1 (Interface Cloudflare) :</strong> Rendez-vous sur votre tableau de bord Cloudflare → <em>Compute (Workers)</em> → Votre Worker → <em>Settings</em> → <em>Variables and Secrets</em> → <em>Add</em> (chochez <strong>Encrypt</strong> pour les secrets).
              </p>
              <p>
                <strong>Option 2 (Terminal Wrangler) :</strong> Exécutez simplement :
              </p>
              <pre className="bg-[#1E1B18] text-[#FAF7F2] p-3 rounded-lg font-postal-mono text-[11px] overflow-x-auto leading-relaxed">
{`npx wrangler secret put SUMUP_TEST_MODE
npx wrangler secret put SUMUP_API_KEY
npx wrangler secret put SUMUP_MERCHANT_CODE
npx wrangler secret put SUMUP_CURRENCY`}
              </pre>
            </div>
          </div>

          {/* PayPal Configuration Guide */}
          <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-7 space-y-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-editorial text-xl font-bold text-[#1E1B18]">
                  Paiement PayPal (Boutique &amp; Mail Club)
                </h2>
                <p className="text-xs text-[#5C534A] mt-0.5">
                  Règlements en ligne via PayPal pour les commandes boutique, abonnements et formules 1 / 3 mois.
                </p>
              </div>
              <span
                className={`text-xs font-bold px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 ${
                  paypalStatus.configured && !paypalStatus.testMode
                    ? 'bg-emerald-50 text-[#21463A] border border-emerald-200'
                    : 'bg-amber-50 text-amber-900 border border-amber-200'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {paypalStatus.configured && !paypalStatus.testMode
                    ? '🟢 PayPal Production Actif'
                    : paypalStatus.mode === 'paypal_sandbox'
                    ? '🧪 PayPal Sandbox Officiel'
                    : '🧪 Simulateur PayPal Sandbox'}
                </span>
              </span>
            </div>

            <div className="overflow-x-auto border border-[#E5DDD0] rounded-xl text-xs">
              <table className="w-full text-left">
                <thead className="bg-[#FAF7F2] text-[#5C534A] border-b border-[#E5DDD0]">
                  <tr>
                    <th className="p-3 font-semibold">Secret serveur</th>
                    <th className="p-3 font-semibold">Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5DDD0] text-[#1E1B18]">
                  <tr>
                    <td className="p-3 font-postal-mono font-bold text-[#003087]">PAYPAL_TEST_MODE</td>
                    <td className="p-3 text-[#5C534A]"><code className="font-postal-mono">true</code> (simulation / sandbox sans débit réel) ou <code className="font-postal-mono">false</code> en production</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-postal-mono font-bold text-[#003087]">PAYPAL_CLIENT_ID</td>
                    <td className="p-3 text-[#5C534A]">Identifiant d’application REST PayPal (developer.paypal.com)</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-postal-mono font-bold text-[#003087]">PAYPAL_CLIENT_SECRET</td>
                    <td className="p-3 text-[#5C534A]">Clé secrète REST PayPal conservée 100 % côté serveur</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-postal-mono font-bold text-[#003087]">PAYPAL_CURRENCY</td>
                    <td className="p-3 text-[#5C534A]"><code className="font-postal-mono">EUR</code></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Firestore Rules Helper */}
          <div className="bg-white border-2 border-[#C99A3B]/60 rounded-[24px] p-5 sm:p-7 space-y-4 shadow-2xs">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <span className="inline-block text-[11px] font-extrabold uppercase tracking-wider text-[#B82E3D]">
                  Firebase Firestore · Résolution visibilité commandes &amp; abonnements
                </span>
                <h2 className="font-editorial text-xl font-bold text-[#21463A]">
                  Publier les règles Firestore (firestore.rules)
                </h2>
                <p className="text-xs text-[#5C534A] leading-relaxed max-w-2xl">
                  Votre boutique utilise une base nommée spécifique. Pensez bien à sélectionner cette base dans la console Firebase avant d’ouvrir l’onglet <strong>Règles</strong> et de coller le code :
                </p>
              </div>
              <span className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#D6CEC2] font-postal-mono text-[11px] font-bold text-[#1E1B18] select-all">
                ai-studio-jeux-caf087c0-bd21-4faf-8979-962a62722239
              </span>
            </div>

            <ol className="list-decimal list-inside space-y-1.5 text-xs text-[#1E1B18] bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl p-4 leading-relaxed">
              <li>
                Clique sur le bouton <strong>Copier les règles Firestore</strong> ci-dessous.
              </li>
              <li>
                Dans ta fenêtre Firebase ouverte sur la base <code>ai-studio-jeux-caf087c0-bd21-4faf-8979-962a62722239</code>, regarde tout en haut à gauche sous <em>Base de données</em> : l’onglet des règles s’appelle <strong>Sécurité</strong> (juste à droite de <em>Données</em> et à gauche de <em>Index</em>).
              </li>
              <li>
                Clique sur <strong>Sécurité</strong>, sélectionne tout le texte (<kbd>Ctrl+A</kbd>) puis colle (<kbd>Ctrl+V</kbd>).
              </li>
              <li>
                Clique sur <strong>Publier</strong>. Tes commandes et abonnements test apparaîtront immédiatement dans le BV !
              </li>
            </ol>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleCopyFirestoreRules}
                className="px-5 py-2.5 rounded-full bg-[#21463A] hover:bg-[#19352C] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-2 transition-colors"
              >
                <Check className="w-4 h-4" />
                <span>
                  {copiedRules ? 'Copié ✓' : 'Copier les règles Firestore (firestore.rules)'}
                </span>
              </button>

              <a
                href="https://console.firebase.google.com/u/2/project/gen-lang-client-0395852773/firestore/databases/ai-studio-jeux-caf087c0-bd21-4faf-8979-962a62722239/rules"
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-2.5 rounded-full bg-[#B82E3D] hover:bg-[#992230] text-white text-xs font-bold inline-flex items-center gap-2 transition-colors"
              >
                <Globe className="w-4 h-4" />
                <span>Ouvrir l’onglet « Sécurité » (Règles) dans Firebase ↗</span>
              </a>

              <button
                type="button"
                onClick={() => setShowRulesPreview((prev) => !prev)}
                className="px-4 py-2 rounded-full border border-[#D6CEC2] bg-white hover:bg-[#FAF7F2] text-xs font-semibold text-[#5C534A] cursor-pointer"
              >
                {showRulesPreview ? 'Masquer le code' : 'Afficher le contenu de firestore.rules'}
              </button>
            </div>

            {showRulesPreview && (
              <pre className="bg-[#1E1B18] text-[#FAF7F2] p-4 rounded-xl font-postal-mono text-[11px] overflow-x-auto max-h-80 overflow-y-auto leading-relaxed select-all">
                {firestoreRulesRaw}
              </pre>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 7: FLASH SALES                                                  */}
      {/* =================================================================== */}
      {activeTab === 'flash_sales' && (
        <BVFlashSalesTab
          products={products}
          settings={settings}
          onSaveSettings={onSaveSettings}
          onOpenEmailTemplates={(key) => {
            if (key) setInitialEmailTemplateKey(key);
            setActiveTab('legal_emails');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          showToast={showToast}
        />
      )}

      {/* =================================================================== */}
      {/* TAB 8: CUSTOMERS CRM                                                */}
      {/* =================================================================== */}
      {activeTab === 'customers' && (
        <BVCustomersTab
          customers={customers}
          orders={orders}
          newsletterSubscribers={newsletterSubscribers}
          reminderLogs={reminderLogsList}
          settings={settings}
          adminEmail={
            currentUserEmail ||
            settings.companySettings?.adminNotificationEmail ||
            'stickyandkawaii@gmail.com'
          }
          onSaveSettings={onSaveSettings}
          onSaveReminderLog={handleSaveReminderLog}
          onOpenEmailTemplates={(key) => {
            if (key) setInitialEmailTemplateKey(key);
            setActiveTab('legal_emails');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onSaveCustomer={onSaveCustomer}
          onDeleteCustomerData={onDeleteCustomerData}
          onOpenOrder={(orderId) => {
            setActiveTab('orders');
            setSelectedOrderId(orderId);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          showToast={showToast}
        />
      )}

      {/* =================================================================== */}
      {/* TAB 9: SUPPORT TICKETS (SAV / MESSAGES)                             */}
      {/* =================================================================== */}
      {activeTab === 'support' && (
        <BVSupportTicketsTab
          tickets={supportTickets}
          settings={settings}
          onSaveTicket={onSaveSupportTicket}
          onDeleteTicket={onDeleteSupportTicket}
          showToast={showToast}
        />
      )}

      {/* =================================================================== */}
      {/* TAB 10: RETURNS & RETRACTIONS                                       */}
      {/* =================================================================== */}
      {activeTab === 'returns' && (
        <BVReturnsTab
          returnCases={returnCases}
          orders={orders}
          settings={settings}
          onSaveReturnCase={onSaveReturnCase}
          onOpenOrderRefund={(orderId) => {
            const ord = orders.find((o) => o.id === orderId);
            setActiveTab('orders');
            setSelectedOrderId(orderId);
            if (ord) openRefundModalForOrder(ord);
          }}
          showToast={showToast}
        />
      )}

      {/* =================================================================== */}
      {/* TAB 11: NEWSLETTER                                                  */}
      {/* =================================================================== */}
      {activeTab === 'newsletter' && (
        <BVNewsletterTab
          subscribers={newsletterSubscribers}
          products={products}
          settings={settings}
          adminEmail={currentUserEmail || settings.companySettings?.adminNotificationEmail || 'stickyandkawaii@gmail.com'}
          onSaveSubscriber={onSaveNewsletterSubscriber}
          onSaveSettings={onSaveSettings}
          showToast={showToast}
        />
      )}

      {/* =================================================================== */}
      {/* TAB: STATISTIQUES & TRAFIC (VISITES, PROVENANCE, VENTES)            */}
      {/* =================================================================== */}
      {activeTab === 'analytics' && (
        <ShopBVAnalyticsTab
          products={products}
          orders={orders}
          carts={cartsList}
          customers={customers}
          newsletterSubs={newsletterSubscribers}
          reminderLogs={reminderLogsList}
          analyticsDaily={analyticsDailyList}
          flashSales={settings.flashSales || []}
          currency={currency}
          settings={settings}
          onSaveSettings={onSaveSettings}
          showToast={showToast}
        />
      )}

      {/* =================================================================== */}
      {/* TAB: PANIERS ABANDONNÉS (SUIVI & RELANCES CLIENTS)                  */}
      {/* =================================================================== */}
      {activeTab === 'abandoned_carts' && (
        <ShopBVAbandonedCartsTab
          carts={cartsList}
          reminderLogs={reminderLogsList}
          settings={settings}
          adminEmail={currentUserEmail || settings.companySettings?.adminNotificationEmail || 'stickyandkawaii@gmail.com'}
          currency={currency}
          onSaveSettings={onSaveSettings}
          onSendManualReminder={async (params) => {
            try {
              const res = await fetch('/api/shop/send-email', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  to: params.testOnlyToEmail || params.cart.customerEmail,
                  subject: params.subject,
                  html: params.bodyHtml,
                  siteTheme: normalizeSiteThemeMode(settings.siteTheme),
                  isTest: Boolean(params.testOnlyToEmail),
                }),
              });
              const d = await res.json().catch(() => ({}));
              if (d?.sent || d?.success) {
                const newLog: ShopReminderLog = {
                  id: `rem-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
                  cartId: params.cart.id,
                  customerEmail: params.cart.customerEmail || '',
                  templateKey: 'manual_reminder',
                  sentAt: Date.now(),
                };
                await handleSaveReminderLog(newLog);
                showToast(`Relance envoyée avec succès à ${params.testOnlyToEmail || params.cart.customerEmail} !`);
                return { ok: true };
              }
              return { ok: false, error: d?.error || 'Échec envoi e-mail' };
            } catch (e: any) {
              return { ok: false, error: e?.message || 'Erreur réseau' };
            }
          }}
          onRunAutoRemindersNow={async () => {
            return { sent: 0, skipped: 0, failed: 0, note: 'Toutes les relances automatiques sont à jour.' };
          }}
        />
      )}

      {/* =================================================================== */}
      {/* TAB: AVIS CLIENTS & MODÉRATION RELANCES J+7                         */}
      {/* =================================================================== */}
      {activeTab === 'reviews' && (
        <ShopBVReviewsTab
          products={products}
          orders={orders}
          reminderLogs={reminderLogsList}
          settings={settings}
          onSaveSettings={onSaveSettings}
          onSaveReminderLog={handleSaveReminderLog}
          showToast={showToast}
        />
      )}

      {/* =================================================================== */}
      {/* TAB: PROGRAMME DE FIDÉLITÉ CLIENTS                                   */}
      {/* =================================================================== */}
      {activeTab === 'loyalty' && (
        <ShopBVLoyaltyTab
          settings={settings}
          onSaveSettings={onSaveSettings}
          showToast={showToast}
        />
      )}

      {/* =================================================================== */}
      {/* TAB 12: CUSTOMIZABLE EMAILS, COMPANY INFO & LEGAL PAGES             */}
      {/* =================================================================== */}
      {activeTab === 'legal_emails' && (
        <BVLegalAndEmailsTab
          settings={settings}
          onSaveSettings={onSaveSettings}
          initialEmailKey={initialEmailTemplateKey}
          initialSubTab={initialLegalSubTab}
          showToast={showToast}
        />
      )}

      {activeTab === 'faq' && (
        <BVFaqTab
          settings={settings}
          onSaveSettings={onSaveSettings}
          showToast={showToast}
        />
      )}

      {/* =================================================================== */}
      {/* TAB 13: MAIL CLUB SUBSCRIPTIONS, PACKS & MONTHLY EXCLUSIVES         */}
      {/* =================================================================== */}
      {activeTab === 'subscriptions' && (
        <ShopAdminSubscriptionsTab
          subscriptions={subscriptions}
          customers={customers}
          settings={settings}
          mailClubSettings={mailClubSettings}
          isFirebaseAuthed={isFirebaseAuthed}
          initialSubView={mailClubInitialSubView}
          onSaveSubscription={onSaveSubscription}
          onDeleteSubscription={onDeleteSubscription}
          onReloadSubscriptions={onReloadSubscriptions}
          onSaveCustomer={onSaveCustomer}
          onOpenConfigTab={() => setActiveTab('import')}
          showToast={showToast}
        />
      )}

      {activeTab === 'cloud_backup' && (
        <ShopBVCloudBackupTab
          homeSettings={homeSettings || DEFAULT_HOME_SETTINGS}
          shopSettings={settings}
          mailClubSettings={mailClubSettings || DEFAULT_MAIL_CLUB_SETTINGS}
          contactSettings={contactSettings || DEFAULT_CONTACT_SETTINGS}
          products={products}
          orders={orders}
          customers={customers}
          newsletterSubscribers={newsletterSubscribers}
          subscriptions={subscriptions}
          supportTickets={supportTickets}
          returnCases={returnCases}
          isFirebaseAuthed={isFirebaseAuthed}
          currentUserEmail={currentUserEmail}
          onSaveProduct={onSaveProduct}
          onRestoreFromCloudBackup={
            onRestoreFromCloudBackup ||
            (async () => {
              showToast('Fonction de restauration non branchée.');
            })
          }
          onNotify={showToast}
          lastSyncTime={lastSyncTime}
          isSyncingCloud={isSyncingCloud}
          isRestoringCloud={isRestoringCloud}
          onManualCloudSync={onManualCloudSync}
          onManualCloudRestore={onManualCloudRestore}
          onExportGamesJson={onExportGamesJson}
          onImportGamesJson={onImportGamesJson}
          onOpenFooterPagesEditor={() => {
            setInitialLegalSubTab('legal_pages');
            setActiveTab('legal_emails');
          }}
        />
      )}

      <ShopInvoiceModal invoice={activeInvoice} onClose={() => setActiveInvoice(null)} />

      <ShopBulkDatesModal
        isOpen={bulkDatesOpen}
        products={products}
        onClose={() => setBulkDatesOpen(false)}
        onSaveProducts={handleSaveBulkProductDates}
      />

      <ShopCategoryOrganizerModal
        isOpen={categoryOrganizerOpen}
        products={products}
        customCategoryNames={customCategoryNames}
        onClose={() => setCategoryOrganizerOpen(false)}
        onCreateCategory={handleCreateCustomCategoryByName}
        onDeleteCategory={handleDeleteCustomCategory}
        onAssignProducts={handleAssignMultipleProductsToCategory}
      />

      <AmbianceCreatorModal
        isOpen={ambianceModalOpen}
        initialAmbiance={editingAmbiance}
        contextHint="L’ambiance enregistrée sera activée sur le site et proposée dans le BV ainsi que dans le nouvel accueil."
        onClose={() => {
          setAmbianceModalOpen(false);
          setEditingAmbiance(null);
        }}
        onSave={handleSaveCustomAmbianceInBV}
        onDelete={handleDeleteCustomAmbianceInBV}
      />
    </div>
  );
};
