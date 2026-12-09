import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  Edit3,
  Eye,
  EyeOff,
  Globe,
  Layers,
  Mail,
  Package,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Tag,
  Trash2,
  Truck,
  Upload,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  ShopAnalyticsDailyDoc,
  ShopCartRecord,
  ShopCollectionCategory,
  ShopCustomerProfile,
  ShopFlashSale,
  ShopNewsletterSubscriber,
  ShopOrder,
  ShopOrderStatus,
  ShopProduct,
  ShopPromoCode,
  ShopReminderLog,
  ShopShippingRule,
  ShopShippingZone,
  ShopStoreSettings,
} from '../../types';
import {
  ORDER_STATUS_META,
  SHOP_CATEGORY_LABELS,
  formatPriceCents,
  getEffectiveProductStock,
} from '../../data/defaultShopSettings';
import {
  ImportedProductDraft,
  buildShopProductFromDraft,
  exportOrdersToCsv,
  parseSumupProductsCsv,
} from '../../utils/shopImportExport';
import {
  parisDatetimeLocalToTimestamp,
  resolveEffectiveProductPricing,
  timestampToParisDatetimeLocal,
} from '../../utils/shopPricing';
import { getParisDateKey } from '../../utils/shopAnalytics';
import { ShopBVProductEditor } from './bv/ShopBVProductEditor';
import { ShopBVFlashSalesTab } from './bv/ShopBVFlashSalesTab';
import { ShopBVCustomersTab } from './bv/ShopBVCustomersTab';
import { ShopBVNewsletterTab } from './bv/ShopBVNewsletterTab';
import { ShopBVAbandonedCartsTab } from './bv/ShopBVAbandonedCartsTab';
import { ShopBVAnalyticsTab } from './bv/ShopBVAnalyticsTab';

export type ShopBVTab =
  | 'stats'
  | 'orders'
  | 'products'
  | 'stock'
  | 'flash_sales'
  | 'promos'
  | 'customers'
  | 'newsletter'
  | 'abandoned_carts'
  | 'shipping'
  | 'import';

interface ShopAdminBVProps {
  products: ShopProduct[];
  orders: ShopOrder[];
  settings: ShopStoreSettings;
  flashSales?: ShopFlashSale[];
  customers?: ShopCustomerProfile[];
  carts?: ShopCartRecord[];
  newsletterSubs?: ShopNewsletterSubscriber[];
  reminderLogs?: ShopReminderLog[];
  analyticsDaily?: ShopAnalyticsDailyDoc[];
  adminEmail?: string;
  isFirebaseAuthed: boolean;
  initialTab?: ShopBVTab;
  onSaveProduct: (product: ShopProduct) => Promise<void> | void;
  onBulkImportProducts: (items: ShopProduct[]) => Promise<void> | void;
  onDeleteProduct: (productId: string) => Promise<void> | void;
  onSaveSettings: (next: ShopStoreSettings) => Promise<void> | void;
  onUpdateOrder: (orderId: string, updates: Partial<ShopOrder>) => Promise<void> | void;
  onDeleteOrder?: (orderId: string) => Promise<void> | void;
  onSaveFlashSale?: (sale: ShopFlashSale) => Promise<void> | void;
  onDeleteFlashSale?: (saleId: string) => Promise<void> | void;
  onSaveCustomerNotes?: (email: string, notes: string) => Promise<void> | void;
  onToggleSubscriberStatus?: (
    sub: ShopNewsletterSubscriber,
    subscribed: boolean
  ) => Promise<void> | void;
  onSendManualReminder?: (params: {
    cart: ShopCartRecord;
    subject: string;
    bodyHtml: string;
    attachedPromoCode?: string;
    testOnlyToEmail?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onRunAutoRemindersNow?: () => Promise<{
    sent: number;
    skipped: number;
    failed: number;
    note?: string;
  }>;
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
  settings,
  flashSales = [],
  customers = [],
  carts = [],
  newsletterSubs = [],
  reminderLogs = [],
  analyticsDaily = [],
  adminEmail = '',
  isFirebaseAuthed,
  initialTab = 'stats',
  onSaveProduct,
  onBulkImportProducts,
  onDeleteProduct,
  onSaveSettings,
  onUpdateOrder,
  onDeleteOrder,
  onSaveFlashSale,
  onDeleteFlashSale,
  onSaveCustomerNotes,
  onToggleSubscriberStatus,
  onSendManualReminder,
  onRunAutoRemindersNow,
  onBackToShop,
}) => {
  const currency = settings.currency || 'EUR';
  const [activeTab, setActiveTab] = useState<ShopBVTab>(initialTab);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [focusedCustomerEmail, setFocusedCustomerEmail] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 2800);
  };

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // SumUp API Status check
  const [sumupStatus, setSumupStatus] = useState<{
    checked: boolean;
    configured: boolean;
    currency: string;
    testMode?: boolean;
    paymentMode?: 'simulation' | 'live' | 'blocked';
    blockedReason?: string | null;
  }>({
    checked: false,
    configured: false,
    currency: 'EUR',
    testMode: true,
    paymentMode: 'simulation',
    blockedReason: null,
  });

  useEffect(() => {
    fetch('/api/sumup/status')
      .then((r) => r.json())
      .then((data) =>
        setSumupStatus({
          checked: true,
          configured: Boolean(data?.configured),
          currency: data?.currency || 'EUR',
          testMode: Boolean(data?.testMode),
          paymentMode: data?.paymentMode || (data?.testMode ? 'simulation' : 'blocked'),
          blockedReason: data?.blockedReason || null,
        })
      )
      .catch(() =>
        setSumupStatus({
          checked: true,
          configured: false,
          currency: 'EUR',
          testMode: false,
          paymentMode: 'blocked',
          blockedReason: 'API SumUp indisponible',
        })
      );
  }, []);

  // =========================================================================
  // KPI METRICS (Excluded test orders from real sales and preparation queues)
  // =========================================================================
  const todayKey = useMemo(() => getParisDateKey(Date.now()), []);
  const todayAnalytics = useMemo(
    () => analyticsDaily.find((d) => d.date === todayKey || d.id === todayKey) || null,
    [analyticsDaily, todayKey]
  );

  const paidOrders = useMemo(
    () => orders.filter((o) => o.paymentStatus === 'PAID' && !o.isTestOrder),
    [orders]
  );

  const todayRealPaidOrders = useMemo(
    () => paidOrders.filter((o) => getParisDateKey(o.createdAt) === todayKey),
    [paidOrders, todayKey]
  );

  const todayRevenueCents = useMemo(
    () => todayRealPaidOrders.reduce((sum, o) => sum + (o.totalCents || 0), 0),
    [todayRealPaidOrders]
  );

  const totalRevenueCents = useMemo(
    () => paidOrders.reduce((sum, o) => sum + (o.totalCents || 0), 0),
    [paidOrders]
  );

  const avgOrderCents = useMemo(
    () => (paidOrders.length > 0 ? Math.round(totalRevenueCents / paidOrders.length) : 0),
    [paidOrders.length, totalRevenueCents]
  );

  const ordersToPrepareCount = useMemo(
    () =>
      orders.filter(
        (o) =>
          !o.isTestOrder &&
          (o.fulfillmentStatus === 'paid_to_prepare' || o.fulfillmentStatus === 'preparing')
      ).length,
    [orders]
  );

  const lowStockCount = useMemo(
    () =>
      products.filter((p) => {
        if (p.status !== 'active') return false;
        const st = getEffectiveProductStock(p);
        const th = p.lowStockThreshold ?? settings.lowStockDefaultThreshold ?? 3;
        return st <= th;
      }).length,
    [products, settings.lowStockDefaultThreshold]
  );

  const abandonedCartsCount = useMemo(
    () => carts.filter((c) => c.status === 'abandoned' && (c.items || []).length > 0).length,
    [carts]
  );

  const recoveredRevenueCents = useMemo(
    () =>
      paidOrders
        .filter((o) => Boolean(o.recoveredFromReminderId))
        .reduce((sum, o) => sum + (o.totalCents || 0), 0),
    [paidOrders]
  );

  // =========================================================================
  // TAB: ORDERS STATE + CONFIRMATION MODALS
  // =========================================================================
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | ShopOrderStatus>('all');
  const [orderTypeFilter, setOrderTypeFilter] = useState<'all' | 'real_only' | 'test_only'>('all');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [orderFulfillmentDraft, setOrderFulfillmentDraft] =
    useState<ShopOrderStatus>('paid_to_prepare');
  const [orderTrackingNumDraft, setOrderTrackingNumDraft] = useState('');
  const [orderTrackingUrlDraft, setOrderTrackingUrlDraft] = useState('');
  const [orderAdminNotesDraft, setOrderAdminNotesDraft] = useState('');
  const [savingOrder, setSavingOrder] = useState(false);

  const [confirmPurgeTestsModal, setConfirmPurgeTestsModal] = useState(false);
  const [confirmDeleteSingleOrder, setConfirmDeleteSingleOrder] = useState<ShopOrder | null>(null);
  const [purgingTests, setPurgingTests] = useState(false);

  const testOrdersCount = useMemo(() => orders.filter((o) => o.isTestOrder).length, [orders]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return [...orders]
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      .filter((o) => {
        if (orderTypeFilter === 'real_only' && o.isTestOrder) return false;
        if (orderTypeFilter === 'test_only' && !o.isTestOrder) return false;
        if (orderStatusFilter !== 'all' && o.fulfillmentStatus !== orderStatusFilter) return false;
        if (q) {
          const hay = `${o.orderNumber} ${o.customer.fullName} ${o.customer.email} ${
            o.sumupTransactionCode || ''
          }`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [orders, orderSearch, orderStatusFilter, orderTypeFilter]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) || filteredOrders[0] || null,
    [orders, selectedOrderId, filteredOrders]
  );

  useEffect(() => {
    if (selectedOrder) {
      setOrderFulfillmentDraft(selectedOrder.fulfillmentStatus);
      setOrderTrackingNumDraft(selectedOrder.trackingNumber || '');
      setOrderTrackingUrlDraft(selectedOrder.trackingUrl || '');
      setOrderAdminNotesDraft(selectedOrder.adminNotes || '');
    }
  }, [selectedOrder?.id]);

  const handleSaveOrderDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setSavingOrder(true);
    try {
      await onUpdateOrder(selectedOrder.id, {
        fulfillmentStatus: orderFulfillmentDraft,
        trackingNumber: orderTrackingNumDraft.trim() || undefined,
        trackingUrl: orderTrackingUrlDraft.trim() || undefined,
        adminNotes: orderAdminNotesDraft.trim() || undefined,
      });
      showToast(`Commande ${selectedOrder.orderNumber} mise à jour.`);
    } finally {
      setSavingOrder(false);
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

  const handleConfirmPurgeTestOrders = async () => {
    if (!onDeleteOrder) return;
    setPurgingTests(true);
    try {
      const toDelete = orders.filter((o) => o.isTestOrder);
      for (const o of toDelete) {
        await onDeleteOrder(o.id);
      }
      setConfirmPurgeTestsModal(false);
      showToast(`${toDelete.length} commande(s) de test supprimée(s).`);
    } finally {
      setPurgingTests(false);
    }
  };

  // =========================================================================
  // TAB: PRODUCTS FULL-WIDTH SUB-PAGE STATE
  // =========================================================================
  const [prodSearch, setProdSearch] = useState('');
  const [prodCatFilter, setProdCatFilter] = useState<'all' | ShopCollectionCategory>('all');
  // undefined = catalog list, null = creating new product, ShopProduct = editing product
  const [productEditorTarget, setProductEditorTarget] = useState<ShopProduct | null | undefined>(
    undefined
  );
  const [confirmDeleteProd, setConfirmDeleteProd] = useState<ShopProduct | null>(null);

  const filteredProducts = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (prodCatFilter !== 'all' && p.category !== prodCatFilter) return false;
      if (q) {
        const hay = `${p.name} ${p.sku || ''} ${p.shortDescription || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, prodSearch, prodCatFilter]);

  // =========================================================================
  // TAB: QUICK STOCK STEPPER
  // =========================================================================
  const handleQuickStockAdjust = async (
    product: ShopProduct,
    nextStock: number,
    variantId?: string
  ) => {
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

  // =========================================================================
  // TAB: STORE SETTINGS, SHIPPING RULES & EXTENDED PROMOS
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
  const [newPromoStartsLocal, setNewPromoStartsLocal] = useState('');
  const [newPromoEndsLocal, setNewPromoEndsLocal] = useState('');
  const [newPromoMaxUses, setNewPromoMaxUses] = useState('');
  const [newPromoAssignedEmails, setNewPromoAssignedEmails] = useState('');
  const [promoUsageDetail, setPromoUsageDetail] = useState<ShopPromoCode | null>(null);
  const [confirmDeletePromo, setConfirmDeletePromo] = useState<ShopPromoCode | null>(null);

  const knownCustomerEmails = useMemo(() => {
    const set = new Set<string>();
    customers.forEach((c) => {
      if (c.email) set.add(c.email.trim().toLowerCase());
    });
    orders.forEach((o) => {
      if (o.customer?.email) set.add(o.customer.email.trim().toLowerCase());
    });
    return Array.from(set).sort();
  }, [customers, orders]);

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

    const startsAt = newPromoStartsLocal ? parisDatetimeLocalToTimestamp(newPromoStartsLocal) : undefined;
    const expiresAt = newPromoEndsLocal ? parisDatetimeLocalToTimestamp(newPromoEndsLocal) : undefined;
    if (startsAt && expiresAt && expiresAt <= startsAt) {
      showToast('La date d’expiration doit être postérieure à la date de début.');
      return;
    }

    const parsedMaxUses = newPromoMaxUses.trim()
      ? Math.max(1, Math.round(Number(newPromoMaxUses)))
      : undefined;
    const assignedList = newPromoAssignedEmails
      .split(/[,;\n\r]+/)
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.includes('@'));

    const promo: ShopPromoCode = {
      id: `promo_${Date.now()}`,
      code: cleanCode,
      ...(newPromoDesc.trim() ? { description: newPromoDesc.trim() } : {}),
      discountType: newPromoType,
      value: val,
      ...(eurInputToCents(newPromoMinEur) > 0
        ? { minSubtotalCents: eurInputToCents(newPromoMinEur) }
        : {}),
      ...(startsAt ? { startsAt } : {}),
      ...(expiresAt ? { expiresAt } : {}),
      ...(parsedMaxUses ? { maxUses: parsedMaxUses } : {}),
      ...(assignedList.length > 0 ? { assignedCustomerEmails: assignedList } : {}),
      usedCount: 0,
      usageHistory: [],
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
    setNewPromoStartsLocal('');
    setNewPromoEndsLocal('');
    setNewPromoMaxUses('');
    setNewPromoAssignedEmails('');
    showToast(`Code promo "${cleanCode}" créé et activé.`);
  };

  // =========================================================================
  // TAB: SUMUP URL SCRAPER + CSV IMPORTER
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
          items.map((it) => ({
            name: it.name || '',
            description: it.description || '',
            priceCents: Number(it.priceCents || 0),
            imageUrl: it.imageUrl || '',
            category: 'collections_actuelles' as ShopCollectionCategory,
            stock: 10,
            sumupSourceUrl: it.sumupSourceUrl || importUrl.trim(),
            selected: true,
          }))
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
    const built = chosen.map((d) => buildShopProductFromDraft(d));
    await onBulkImportProducts(built);
    setImportedDrafts([]);
    setActiveTab('products');
    showToast(`${built.length} produit(s) importé(s) dans votre boutique !`);
  };

  const activeFlashSalesCount = useMemo(() => {
    const now = Date.now();
    return flashSales.filter((fs) => fs.active && fs.startsAt <= now && fs.endsAt >= now).length;
  }, [flashSales]);

  const navTabs: { id: ShopBVTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    {
      id: 'stats',
      label: 'Statistiques',
      icon: <BarChart3 className="w-4 h-4" />,
    },
    {
      id: 'orders',
      label: 'Commandes',
      icon: <ClipboardList className="w-4 h-4" />,
      badge: ordersToPrepareCount > 0 ? ordersToPrepareCount : undefined,
    },
    {
      id: 'products',
      label: 'Produits & SEO',
      icon: <Package className="w-4 h-4" />,
      badge: products.length > 0 ? products.length : undefined,
    },
    {
      id: 'stock',
      label: 'Stocks rapides',
      icon: <Layers className="w-4 h-4" />,
      badge: lowStockCount > 0 ? lowStockCount : undefined,
    },
    {
      id: 'flash_sales',
      label: 'Ventes flash',
      icon: <Zap className="w-4 h-4" />,
      badge: activeFlashSalesCount > 0 ? activeFlashSalesCount : undefined,
    },
    {
      id: 'promos',
      label: 'Codes Promo',
      icon: <Tag className="w-4 h-4" />,
    },
    {
      id: 'customers',
      label: 'Clients',
      icon: <Users className="w-4 h-4" />,
    },
    {
      id: 'newsletter',
      label: 'Newsletter',
      icon: <Mail className="w-4 h-4" />,
      badge: newsletterSubs.filter((s) => s.subscribed).length || undefined,
    },
    {
      id: 'abandoned_carts',
      label: 'Paniers abandonnés',
      icon: <ShoppingCart className="w-4 h-4" />,
      badge: abandonedCartsCount > 0 ? abandonedCartsCount : undefined,
    },
    {
      id: 'shipping',
      label: 'Frais de port',
      icon: <Truck className="w-4 h-4" />,
    },
    {
      id: 'import',
      label: 'Import & SumUp',
      icon: <Sparkles className="w-4 h-4" />,
    },
  ];

  // If editing/creating a product in full-width subpage, scroll to top smoothly
  const openProductEditor = (prod: ShopProduct | null) => {
    setProductEditorTarget(prod);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-10 py-8 space-y-6">
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#1E1B18] text-white px-4 py-3 rounded-xl text-xs font-semibold shadow-lg flex items-center gap-2 animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* BV HEADER & EXTENDED KPI STRIP */}
      <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 shadow-2xs space-y-5">
        <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
          <div className="space-y-1">
            <button
              type="button"
              onClick={onBackToShop}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C83E4D] hover:underline cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Voir la boutique publique</span>
            </button>
            <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#6E3B63]">
              Bureau de Vente (BV) · Administration E-Commerce
            </h1>
            <p className="text-xs sm:text-sm text-[#5C534A]">
              Statistiques, commandes SumUp, fiches produits &amp; SEO, ventes flash, CRM clients, newsletter et relances paniers.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`text-xs font-bold px-3.5 py-2 rounded-2xl border inline-flex items-center gap-2 ${
                sumupStatus.paymentMode === 'blocked'
                  ? 'bg-rose-50 text-[#C83E4D] border-rose-200'
                  : sumupStatus.paymentMode === 'live'
                  ? 'bg-emerald-50 text-[#21463A] border-emerald-200'
                  : 'bg-amber-50 text-amber-900 border-amber-300'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>
                {sumupStatus.paymentMode === 'blocked'
                  ? 'SumUp Bloqué (Configuration requise)'
                  : sumupStatus.paymentMode === 'live'
                  ? 'SumUp Production Actif'
                  : 'Mode Test SumUp Actif (Simulation sans débit)'}
              </span>
            </span>
          </div>
        </div>

        {/* 8-CARD KPI STRIP */}
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2.5">
          <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl px-3.5 py-2.5">
            <span className="block text-[10px] font-semibold text-[#5C534A]">Visiteurs jour</span>
            <span className="font-editorial text-base font-bold text-[#1E1B18] tabular-nums">
              {todayAnalytics?.pageViews ?? 0}
            </span>
          </div>
          <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl px-3.5 py-2.5">
            <span className="block text-[10px] font-semibold text-[#5C534A]">Cmdes jour</span>
            <span className="font-editorial text-base font-bold text-[#1E1B18] tabular-nums">
              {todayRealPaidOrders.length}
            </span>
          </div>
          <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl px-3.5 py-2.5">
            <span className="block text-[10px] font-semibold text-[#5C534A]">CA jour</span>
            <span className="font-editorial text-base font-bold text-[#21463A] tabular-nums">
              {formatPriceCents(todayRevenueCents, currency)}
            </span>
          </div>
          <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl px-3.5 py-2.5">
            <span className="block text-[10px] font-semibold text-[#5C534A]">CA total réel</span>
            <span className="font-editorial text-base font-bold text-[#1E1B18] tabular-nums">
              {formatPriceCents(totalRevenueCents, currency)}
            </span>
          </div>
          <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl px-3.5 py-2.5">
            <span className="block text-[10px] font-semibold text-[#5C534A]">Panier moyen</span>
            <span className="font-editorial text-base font-bold text-[#1E1B18] tabular-nums">
              {formatPriceCents(avgOrderCents, currency)}
            </span>
          </div>
          <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl px-3.5 py-2.5">
            <span className="block text-[10px] font-semibold text-[#5C534A]">À préparer</span>
            <span className="font-editorial text-base font-bold text-[#C83E4D] tabular-nums">
              {ordersToPrepareCount}
            </span>
          </div>
          <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl px-3.5 py-2.5">
            <span className="block text-[10px] font-semibold text-[#5C534A]">Alertes stock</span>
            <span className="font-editorial text-base font-bold text-amber-800 tabular-nums">
              {lowStockCount}
            </span>
          </div>
          <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl px-3.5 py-2.5">
            <span className="block text-[10px] font-semibold text-[#5C534A]">CA relances</span>
            <span className="font-editorial text-base font-bold text-[#532989] tabular-nums">
              {formatPriceCents(recoveredRevenueCents, currency)}
            </span>
          </div>
        </div>

        {/* BV TABS */}
        <div className="flex flex-wrap gap-1.5 pt-3 border-t border-[#E5DDD0]">
          {navTabs.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setActiveTab(t.id);
                  if (t.id !== 'products') {
                    setProductEditorTarget(undefined);
                  }
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                  active
                    ? 'bg-[#1E1B18] text-white border-[#1E1B18]'
                    : 'bg-[#FAF7F2] text-[#5C534A] border-[#E5DDD0] hover:text-[#1E1B18]'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
                {t.badge !== undefined && (
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md tabular-nums ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-white text-[#1E1B18] border border-[#E5DDD0]'
                    }`}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* =================================================================== */}
      {/* TAB: ANALYTICS                                                      */}
      {/* =================================================================== */}
      {activeTab === 'stats' && (
        <ShopBVAnalyticsTab
          products={products}
          orders={orders}
          carts={carts}
          customers={customers}
          newsletterSubs={newsletterSubs}
          reminderLogs={reminderLogs}
          analyticsDaily={analyticsDaily}
          flashSales={flashSales}
          currency={currency}
        />
      )}

      {/* =================================================================== */}
      {/* TAB: ORDERS MANAGEMENT                                              */}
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
                <option value="all">Tous les statuts ({orders.length})</option>
                {(Object.keys(ORDER_STATUS_META) as ShopOrderStatus[]).map((st) => (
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
                      ? 'bg-[#1E1B18] text-white'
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
                      ? 'bg-[#1E1B18] text-white'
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
              {testOrdersCount > 0 && onDeleteOrder && (
                <button
                  type="button"
                  onClick={() => setConfirmPurgeTestsModal(true)}
                  className="px-3 py-2 bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 rounded-xl text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5 text-amber-700" />
                  <span>Purger les {testOrdersCount} tests</span>
                </button>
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
                Aucune commande enregistrée pour l’instant
              </p>
              <p className="text-xs text-[#5C534A]">
                Dès qu’un client valide son règlement via le Payment Widget SumUp (ou mode test), sa commande apparaît ici.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* List */}
              <div className="lg:col-span-5 bg-white border border-[#E5DDD0] rounded-[24px] divide-y divide-[#E5DDD0] overflow-hidden shadow-2xs">
                {filteredOrders.map((ord) => {
                  const meta = ORDER_STATUS_META[ord.fulfillmentStatus];
                  const isSel = selectedOrder?.id === ord.id;
                  return (
                    <button
                      key={ord.id}
                      type="button"
                      onClick={() => setSelectedOrderId(ord.id)}
                      className={`w-full p-4 text-left transition-colors cursor-pointer space-y-1.5 ${
                        isSel ? 'bg-[#FFF7F5]' : 'hover:bg-[#FAF7F2]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-postal-mono text-xs font-bold text-[#1E1B18] tabular-nums">
                          {ord.orderNumber}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {ord.isTestOrder && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300">
                              TEST
                            </span>
                          )}
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-lg border ${meta.colorClass}`}
                          >
                            {meta.label}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#1E1B18] truncate">
                          {ord.customer.fullName}
                        </span>
                        <span className="font-editorial font-bold text-[#C83E4D] tabular-nums shrink-0">
                          {formatPriceCents(ord.totalCents, ord.currency)}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#5C534A] tabular-nums">
                        {new Date(ord.createdAt).toLocaleString('fr-FR')} · {(ord.items || []).length} article(s)
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Order Detail */}
              {selectedOrder && (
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
                            Cette commande a été passée en mode test.{' '}
                            <strong>Aucun paiement bancaire réel n’a été perçu</strong>, aucun stock réel décrémenté et aucun colis ne doit être préparé.
                          </p>
                        </div>
                      </div>
                      {onDeleteOrder && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteSingleOrder(selectedOrder)}
                          className="px-2.5 py-1 text-[11px] font-bold bg-white hover:bg-rose-50 text-[#C83E4D] border border-rose-300 rounded-lg cursor-pointer shrink-0 inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Supprimer</span>
                        </button>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5DDD0] pb-4">
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-[#C83E4D]">
                        Commande {selectedOrder.orderNumber}
                      </p>
                      <h2 className="font-editorial text-xl font-bold text-[#1E1B18]">
                        {selectedOrder.customer.fullName}
                      </h2>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C534A] select-text">
                        <span>{selectedOrder.customer.email}</span>
                        {selectedOrder.customer.phone && <span>· {selectedOrder.customer.phone}</span>}
                        <button
                          type="button"
                          onClick={() => {
                            setFocusedCustomerEmail(selectedOrder.customer.email);
                            setActiveTab('customers');
                          }}
                          className="text-[11px] font-bold text-[#532989] hover:underline cursor-pointer"
                        >
                          Voir fiche client →
                        </button>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-editorial text-2xl font-bold text-[#C83E4D] tabular-nums">
                        {formatPriceCents(selectedOrder.totalCents, selectedOrder.currency)}
                      </p>
                      <p className="text-[11px] font-postal-mono text-[#5C534A]">
                        SumUp : {selectedOrder.sumupTransactionCode || selectedOrder.sumupCheckoutId || '—'}
                      </p>
                    </div>
                  </div>

                  {/* Shipping address */}
                  <div className="p-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl text-xs space-y-1 select-text">
                    <p className="font-bold text-[#1E1B18]">
                      Livraison · {selectedOrder.shippingLabel} (
                      {formatPriceCents(selectedOrder.shippingCents, selectedOrder.currency)})
                    </p>
                    <p>{selectedOrder.customer.addressLine1}</p>
                    {selectedOrder.customer.addressLine2 && <p>{selectedOrder.customer.addressLine2}</p>}
                    <p>
                      {selectedOrder.customer.postalCode} {selectedOrder.customer.city} (
                      {selectedOrder.customer.countryCode})
                    </p>
                    {selectedOrder.customer.customerNote && (
                      <p className="pt-1 text-[#C83E4D] font-semibold">
                        Message client : « {selectedOrder.customer.customerNote} »
                      </p>
                    )}
                  </div>

                  {/* Items */}
                  <div className="divide-y divide-[#E5DDD0] border border-[#E5DDD0] rounded-2xl overflow-hidden">
                    {(selectedOrder.items || []).map((it, i) => (
                      <div key={i} className="p-3 bg-white flex items-center justify-between gap-3 text-xs">
                        <div>
                          <span className="font-semibold text-[#1E1B18]">
                            {it.name} {it.variantLabel ? `(${it.variantLabel})` : ''}
                          </span>
                          <span className="text-[#5C534A] ml-2 tabular-nums">× {it.quantity}</span>
                        </div>
                        <span className="font-bold text-[#1E1B18] tabular-nums">
                          {formatPriceCents(it.lineTotalCents, selectedOrder.currency)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Fulfillment controls */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-[#1E1B18]">Statut de préparation</span>
                      <select
                        value={orderFulfillmentDraft}
                        onChange={(e) => setOrderFulfillmentDraft(e.target.value as ShopOrderStatus)}
                        className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold"
                      >
                        {(Object.keys(ORDER_STATUS_META) as ShopOrderStatus[]).map((st) => (
                          <option key={st} value={st}>
                            {ORDER_STATUS_META[st].label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-[#1E1B18]">Numéro de suivi transporteur</span>
                      <input
                        type="text"
                        value={orderTrackingNumDraft}
                        onChange={(e) => setOrderTrackingNumDraft(e.target.value)}
                        placeholder="Ex : 1L00493829103"
                        className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-postal-mono select-text"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#1E1B18]">Lien de suivi transporteur (optionnel)</span>
                    <input
                      type="url"
                      value={orderTrackingUrlDraft}
                      onChange={(e) => setOrderTrackingUrlDraft(e.target.value)}
                      placeholder="https://www.laposte.fr/outils/suivre-vos-envois?code=..."
                      className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
                    />
                  </label>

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

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingOrder}
                      className="px-5 py-2.5 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs sm:text-sm font-bold rounded-full cursor-pointer inline-flex items-center gap-2"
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
      {/* TAB: PRODUCTS CATALOG OR FULL-WIDTH PRODUCT EDITOR SUB-PAGE         */}
      {/* =================================================================== */}
      {activeTab === 'products' &&
        (productEditorTarget !== undefined ? (
          <ShopBVProductEditor
            initialProduct={productEditorTarget}
            currency={currency}
            onSave={async (prod) => {
              await onSaveProduct(prod);
              setProductEditorTarget(undefined);
              showToast(
                productEditorTarget ? 'Fiche produit mise à jour.' : 'Nouveau produit publié.'
              );
            }}
            onCancel={() => setProductEditorTarget(undefined)}
          />
        ) : (
          <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 space-y-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-editorial text-xl font-bold text-[#6E3B63]">
                  Catalogue produits &amp; Optimisation SEO ({products.length})
                </h2>
                <p className="text-xs text-[#5C534A]">
                  Cliquez sur « Créer un produit » ou « Modifier » pour ouvrir l’éditeur pleine page avec descriptif enrichi, galerie alt, promos planifiées et analyse SEO.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openProductEditor(null)}
                className="px-4 py-2.5 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-bold rounded-full cursor-pointer inline-flex items-center gap-1.5 shadow-[0_3px_0_#8B2235]"
              >
                <Plus className="w-4 h-4" />
                <span>Créer un produit</span>
              </button>
            </div>

            {/* Category Storefront Visibility List */}
            <div className="p-3.5 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#1E1B18]">
                  Visibilité des catégories sur la boutique
                </span>
                <span className="text-[11px] text-[#5C534A]">
                  Masquer une catégorie cache aussi tous ses produits en vitrine.
                </span>
              </div>
              <div className="bg-white border border-[#E5DDD0] rounded-xl divide-y divide-[#E5DDD0] overflow-hidden">
                {(
                  [
                    'collections_actuelles',
                    'anciennes_collections',
                    'hors_collections',
                  ] as ShopCollectionCategory[]
                ).map((cat) => {
                  const hiddenList = Array.isArray(settings.hiddenCategories)
                    ? settings.hiddenCategories
                    : [];
                  const isHidden = hiddenList.includes(cat);
                  const catCount = products.filter(
                    (p) => p.status === 'active' && p.category === cat
                  ).length;
                  return (
                    <div
                      key={cat}
                      className="px-3.5 py-2 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`font-semibold ${
                            isHidden ? 'text-[#8E8478] line-through' : 'text-[#1E1B18]'
                          }`}
                        >
                          {SHOP_CATEGORY_LABELS[cat].label}
                        </span>
                        <span className="text-[11px] text-[#5C534A] tabular-nums">
                          ({catCount} actif{catCount > 1 ? 's' : ''})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const nextHidden = isHidden
                            ? hiddenList.filter((c) => c !== cat)
                            : [...hiddenList, cat];
                          onSaveSettings({
                            ...settings,
                            hiddenCategories: nextHidden,
                          });
                          showToast(
                            isHidden
                              ? `Catégorie « ${SHOP_CATEGORY_LABELS[cat].label} » rendue visible.`
                              : `Catégorie « ${SHOP_CATEGORY_LABELS[cat].label} » masquée en boutique.`
                          );
                        }}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors ${
                          isHidden
                            ? 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
                            : 'bg-emerald-50 border-emerald-200 text-[#21463A] hover:bg-emerald-100'
                        }`}
                      >
                        {isHidden ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>Masquée</span>
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            <span>Visible</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#8E8478] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={prodSearch}
                  onChange={(e) => setProdSearch(e.target.value)}
                  placeholder="Rechercher par nom, SKU ou accroche..."
                  className="w-full pl-9 pr-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
                />
              </div>
              <select
                value={prodCatFilter}
                onChange={(e) => setProdCatFilter(e.target.value as any)}
                className="px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold"
              >
                <option value="all">Toutes catégories</option>
                <option value="collections_actuelles">Collections actuelles</option>
                <option value="anciennes_collections">Anciennes collections</option>
                <option value="hors_collections">Hors collections</option>
              </select>
            </div>

            {filteredProducts.length === 0 ? (
              <div className="py-12 text-center space-y-3 border border-dashed border-[#D6CEC2] rounded-2xl">
                <Package className="w-8 h-8 text-[#8E8478] mx-auto" />
                <p className="text-sm font-semibold text-[#5C534A]">
                  Aucun produit ne correspond à votre recherche.
                </p>
                <button
                  type="button"
                  onClick={() => openProductEditor(null)}
                  className="px-4 py-2 bg-[#1E1B18] text-white text-xs font-bold rounded-full cursor-pointer"
                >
                  + Créer votre premier produit
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto border border-[#E5DDD0] rounded-2xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF7F2] text-[#5C534A] border-b border-[#E5DDD0]">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Produit</th>
                      <th className="py-3 px-3 font-semibold">Collection</th>
                      <th className="py-3 px-3 font-semibold">Prix actif</th>
                      <th className="py-3 px-3 font-semibold">Mise en avant</th>
                      <th className="py-3 px-3 font-semibold">Stock</th>
                      <th className="py-3 px-3 font-semibold">Statut</th>
                      <th className="py-3 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5DDD0]">
                    {filteredProducts.map((prod) => {
                      const stock = getEffectiveProductStock(prod);
                      const pricing = resolveEffectiveProductPricing(prod, undefined, flashSales);
                      return (
                        <tr key={prod.id} className="hover:bg-[#FAF7F2]">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-11 h-11 rounded-xl overflow-hidden bg-[#F4EBE4] border border-[#EAE0D5] shrink-0">
                                {prod.imageUrl ? (
                                  <img
                                    src={prod.imageUrl}
                                    alt={prod.mainImageAlt || prod.name}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-[#8E8478]">
                                    <Package className="w-4 h-4" />
                                  </div>
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="font-bold text-[#1E1B18] truncate max-w-[260px]">
                                  {prod.name}
                                </p>
                                <p className="text-[11px] text-[#5C534A] font-postal-mono">
                                  {prod.sku || prod.slug}
                                  {prod.variants && prod.variants.length > 0
                                    ? ` · ${prod.variants.length} variantes`
                                    : ''}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-[#5C534A]">
                            {SHOP_CATEGORY_LABELS[prod.category].shortLabel}
                          </td>
                          <td className="py-3 px-3 tabular-nums">
                            <span className="font-bold text-[#1E1B18]">
                              {formatPriceCents(pricing.effectivePriceCents, currency)}
                            </span>
                            {pricing.hasActiveDiscount && pricing.strikethroughPriceCents && (
                              <span className="block text-[10px] text-[#8E8478] line-through">
                                {formatPriceCents(pricing.strikethroughPriceCents, currency)}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            {pricing.bannerType === 'flash' ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 text-[#C83E4D] border border-rose-200 font-bold text-[10px]">
                                <Zap className="w-3 h-3" />
                                Flash −{pricing.discountPercent}%
                              </span>
                            ) : pricing.bannerType === 'promo' ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 text-[#C83E4D] border border-rose-200 font-bold text-[10px]">
                                Promo −{pricing.discountPercent}%
                              </span>
                            ) : pricing.bannerType === 'new' ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-[#21463A] border border-emerald-200 font-bold text-[10px]">
                                Nouveauté
                              </span>
                            ) : (
                              <span className="text-[#8E8478]">—</span>
                            )}
                          </td>
                          <td className="py-3 px-3 font-bold tabular-nums">
                            <span className={stock <= 0 ? 'text-[#C83E4D]' : 'text-[#1E1B18]'}>
                              {stock}
                            </span>
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                                prod.status === 'active'
                                  ? 'bg-emerald-50 text-[#21463A]'
                                  : prod.status === 'draft'
                                  ? 'bg-amber-50 text-amber-800'
                                  : 'bg-stone-100 text-[#5C534A]'
                              }`}
                            >
                              {prod.status === 'active'
                                ? 'En ligne'
                                : prod.status === 'draft'
                                ? 'Brouillon'
                                : 'Archivé'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openProductEditor(prod)}
                                className="px-2.5 py-1.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-lg text-[11px] font-bold text-[#1E1B18] cursor-pointer inline-flex items-center gap-1"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Modifier</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteProd(prod)}
                                className="p-1.5 text-[#8E8478] hover:text-[#C83E4D] hover:bg-rose-50 rounded-lg cursor-pointer"
                                title="Supprimer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ))}

      {/* =================================================================== */}
      {/* TAB: FAST STOCK MATRIX                                              */}
      {/* =================================================================== */}
      {activeTab === 'stock' && (
        <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-editorial text-xl font-bold text-[#6E3B63]">
                Ajustement rapide des stocks
              </h2>
              <p className="text-xs text-[#5C534A]">
                Modifiez vos quantités en un clic. Les paiements réels SumUp décrémentent automatiquement ces stocks (les commandes test ne les modifient jamais).
              </p>
            </div>
          </div>

          {products.length === 0 ? (
            <p className="text-sm text-[#5C534A] py-8 text-center">
              Aucun produit dans votre catalogue pour le moment.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[#E5DDD0] text-[#5C534A] text-xs">
                    <th className="py-2.5 pr-4 font-semibold">Produit / Variante</th>
                    <th className="py-2.5 px-3 font-semibold">Collection</th>
                    <th className="py-2.5 px-3 font-semibold">Prix</th>
                    <th className="py-2.5 px-3 font-semibold">État</th>
                    <th className="py-2.5 pl-3 font-semibold text-right">Stock disponible</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5DDD0]">
                  {products.map((prod) => {
                    const hasVariants = Array.isArray(prod.variants) && prod.variants.length > 0;
                    if (hasVariants) {
                      return prod.variants!.map((v) => {
                        const isOut = v.stock <= 0;
                        const isLow = !isOut && v.stock <= (prod.lowStockThreshold ?? 3);
                        return (
                          <tr key={`${prod.id}-${v.id}`}>
                            <td className="py-3 pr-4">
                              <span className="font-semibold text-[#1E1B18]">{prod.name}</span>
                              <span className="block text-xs text-[#5C534A]">Option : {v.label}</span>
                            </td>
                            <td className="py-3 px-3 text-xs text-[#5C534A]">
                              {SHOP_CATEGORY_LABELS[prod.category].shortLabel}
                            </td>
                            <td className="py-3 px-3 tabular-nums font-semibold">
                              {formatPriceCents(v.priceCents || prod.priceCents, currency)}
                            </td>
                            <td className="py-3 px-3 text-xs font-bold">
                              {isOut ? (
                                <span className="text-[#C83E4D]">Épuisé</span>
                              ) : isLow ? (
                                <span className="text-amber-800">Stock faible</span>
                              ) : (
                                <span className="text-[#21463A]">Disponible</span>
                              )}
                            </td>
                            <td className="py-3 pl-3">
                              <div className="flex items-center justify-end gap-1.5 tabular-nums">
                                <button
                                  type="button"
                                  onClick={() => handleQuickStockAdjust(prod, v.stock - 1, v.id)}
                                  className="w-7 h-7 rounded-lg border border-[#D6CEC2] bg-[#FAF7F2] hover:bg-white font-bold cursor-pointer"
                                >
                                  −
                                </button>
                                <input
                                  type="number"
                                  min={0}
                                  value={v.stock}
                                  onChange={(e) =>
                                    handleQuickStockAdjust(prod, Number(e.target.value || 0), v.id)
                                  }
                                  className="w-16 px-2 py-1 text-center bg-white border border-[#D6CEC2] rounded-lg font-bold"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleQuickStockAdjust(prod, v.stock + 1, v.id)}
                                  className="w-7 h-7 rounded-lg border border-[#D6CEC2] bg-[#FAF7F2] hover:bg-white font-bold cursor-pointer"
                                >
                                  +
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      });
                    }
                    const isOut = prod.stock <= 0;
                    const isLow = !isOut && prod.stock <= (prod.lowStockThreshold ?? 3);
                    return (
                      <tr key={prod.id}>
                        <td className="py-3 pr-4">
                          <span className="font-semibold text-[#1E1B18]">{prod.name}</span>
                          {prod.sku && (
                            <span className="block text-[11px] font-postal-mono text-[#5C534A]">
                              {prod.sku}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-xs text-[#5C534A]">
                          {SHOP_CATEGORY_LABELS[prod.category].shortLabel}
                        </td>
                        <td className="py-3 px-3 tabular-nums font-semibold">
                          {formatPriceCents(prod.priceCents, currency)}
                        </td>
                        <td className="py-3 px-3 text-xs font-bold">
                          {isOut ? (
                            <span className="text-[#C83E4D]">Épuisé</span>
                          ) : isLow ? (
                            <span className="text-amber-800">Stock faible</span>
                          ) : (
                            <span className="text-[#21463A]">Disponible</span>
                          )}
                        </td>
                        <td className="py-3 pl-3">
                          <div className="flex items-center justify-end gap-1.5 tabular-nums">
                            <button
                              type="button"
                              onClick={() => handleQuickStockAdjust(prod, prod.stock - 1)}
                              className="w-7 h-7 rounded-lg border border-[#D6CEC2] bg-[#FAF7F2] hover:bg-white font-bold cursor-pointer"
                            >
                              −
                            </button>
                            <input
                              type="number"
                              min={0}
                              value={prod.stock}
                              onChange={(e) =>
                                handleQuickStockAdjust(prod, Number(e.target.value || 0))
                              }
                              className="w-16 px-2 py-1 text-center bg-white border border-[#D6CEC2] rounded-lg font-bold"
                            />
                            <button
                              type="button"
                              onClick={() => handleQuickStockAdjust(prod, prod.stock + 1)}
                              className="w-7 h-7 rounded-lg border border-[#D6CEC2] bg-[#FAF7F2] hover:bg-white font-bold cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB: FLASH SALES                                                    */}
      {/* =================================================================== */}
      {activeTab === 'flash_sales' && (
        <ShopBVFlashSalesTab
          products={products}
          flashSales={flashSales}
          currency={currency}
          onSaveFlashSale={onSaveFlashSale || (() => {})}
          onDeleteFlashSale={onDeleteFlashSale || (() => {})}
        />
      )}

      {/* =================================================================== */}
      {/* TAB: EXTENDED PROMO CODES                                           */}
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
                <span className="text-xs font-semibold text-[#1E1B18]">Panier minimum (€)</span>
                <input
                  type="text"
                  value={newPromoMinEur}
                  onChange={(e) => setNewPromoMinEur(e.target.value)}
                  placeholder="Ex : 20,00"
                  className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm tabular-nums select-text"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">Max utilisations</span>
                <input
                  type="number"
                  min={1}
                  value={newPromoMaxUses}
                  onChange={(e) => setNewPromoMaxUses(e.target.value)}
                  placeholder="Illimité"
                  className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm tabular-nums select-text"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">Début validité (Paris)</span>
                <input
                  type="datetime-local"
                  value={newPromoStartsLocal}
                  onChange={(e) => setNewPromoStartsLocal(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">Expiration (Paris)</span>
                <input
                  type="datetime-local"
                  value={newPromoEndsLocal}
                  onChange={(e) => setNewPromoEndsLocal(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs"
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">
                  Code nominatif (emails autorisés séparés par virgule, optionnel)
                </span>
                <input
                  type="text"
                  value={newPromoAssignedEmails}
                  onChange={(e) => setNewPromoAssignedEmails(e.target.value)}
                  placeholder="client1@exemple.fr, client2@exemple.fr"
                  className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
                />
              </label>
              {knownCustomerEmails.length > 0 && (
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const chosen = e.target.value;
                    if (!chosen) return;
                    setNewPromoAssignedEmails((prev) =>
                      prev.trim() ? `${prev.trim()}, ${chosen}` : chosen
                    );
                    e.target.value = '';
                  }}
                  className="w-full px-3 py-1.5 bg-white border border-[#E5DDD0] rounded-lg text-[11px] text-[#5C534A]"
                >
                  <option value="">+ Ajouter rapidement un email client existant…</option>
                  {knownCustomerEmails.map((em) => (
                    <option key={em} value={em}>
                      {em}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">Libellé mémo (optionnel)</span>
              <input
                type="text"
                value={newPromoDesc}
                onChange={(e) => setNewPromoDesc(e.target.value)}
                placeholder="Ex : Offre fidélité ou relance panier"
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
                  const isExpired = promo.expiresAt && Date.now() > promo.expiresAt;
                  const isQuotaReached =
                    typeof promo.maxUses === 'number' && (promo.usedCount || 0) >= promo.maxUses;
                  return (
                    <div
                      key={promo.id}
                      className="py-3.5 flex flex-wrap items-start justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-postal-mono font-bold text-sm text-[#1E1B18] select-all">
                            {promo.code}
                          </span>
                          <span className="font-sans text-xs font-bold text-[#C83E4D]">
                            {promo.discountType === 'percent'
                              ? `−${promo.value}%`
                              : `−${formatPriceCents(promo.value, currency)}`}
                          </span>
                          {promo.assignedCustomerEmails && promo.assignedCustomerEmails.length > 0 && (
                            <span className="px-2 py-0.5 rounded bg-purple-50 text-[#532989] border border-purple-200 text-[10px] font-bold">
                              Nominatif ({promo.assignedCustomerEmails.length})
                            </span>
                          )}
                          {isExpired && (
                            <span className="px-2 py-0.5 rounded bg-rose-50 text-[#C83E4D] border border-rose-200 text-[10px] font-bold">
                              Expiré
                            </span>
                          )}
                          {isQuotaReached && (
                            <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
                              Quota atteint
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#5C534A] tabular-nums">
                          {promo.description || 'Remise boutique'} · Utilisé {promo.usedCount || 0}
                          {promo.maxUses ? ` / ${promo.maxUses}` : ''} fois
                          {promo.minSubtotalCents
                            ? ` · Min. ${formatPriceCents(promo.minSubtotalCents, currency)}`
                            : ''}
                        </p>
                        {(promo.startsAt || promo.expiresAt) && (
                          <p className="text-[11px] text-[#5C534A] inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            <span>
                              {promo.startsAt
                                ? `Du ${timestampToParisDatetimeLocal(promo.startsAt).replace('T', ' ')}`
                                : 'Immédiat'}
                              {promo.expiresAt
                                ? ` au ${timestampToParisDatetimeLocal(promo.expiresAt).replace('T', ' ')}`
                                : ''}
                            </span>
                          </p>
                        )}
                        {promo.assignedCustomerEmails && promo.assignedCustomerEmails.length > 0 && (
                          <p className="text-[11px] text-[#532989]">
                            Clients : {promo.assignedCustomerEmails.join(', ')}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {promo.usageHistory && promo.usageHistory.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setPromoUsageDetail(promo)}
                            className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[11px] font-semibold text-[#1E1B18] cursor-pointer inline-flex items-center gap-1"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Historique ({promo.usageHistory.length})</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={async () => {
                            const nextList = settingsDraft.promoCodes.map((p) =>
                              p.id === promo.id ? { ...p, active: !p.active } : p
                            );
                            const next = {
                              ...settingsDraft,
                              promoCodes: nextList,
                              updatedAt: Date.now(),
                            };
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
                          onClick={() => setConfirmDeletePromo(promo)}
                          className="p-2 text-[#8E8478] hover:text-[#C83E4D] cursor-pointer"
                          title="Supprimer"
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
      {/* TAB: CUSTOMERS CRM                                                  */}
      {/* =================================================================== */}
      {activeTab === 'customers' && (
        <ShopBVCustomersTab
          customers={customers}
          orders={orders}
          carts={carts}
          newsletterSubs={newsletterSubs}
          reminderLogs={reminderLogs}
          promoCodes={settings.promoCodes || []}
          currency={currency}
          focusedEmail={focusedCustomerEmail}
          onSaveCustomerNotes={async (email, notes) => {
            if (onSaveCustomerNotes) {
              await onSaveCustomerNotes(email, notes);
              showToast('Notes internes client enregistrées.');
            }
          }}
          onOpenOrderInBV={(orderNum) => {
            setOrderSearch(orderNum);
            setActiveTab('orders');
          }}
        />
      )}

      {/* =================================================================== */}
      {/* TAB: NEWSLETTER                                                     */}
      {/* =================================================================== */}
      {activeTab === 'newsletter' && (
        <ShopBVNewsletterTab
          subscribers={newsletterSubs}
          settings={settings}
          onSaveSettings={onSaveSettings}
          onToggleSubscriberStatus={
            onToggleSubscriberStatus ||
            (async () => {
              showToast('Action non connectée.');
            })
          }
        />
      )}

      {/* =================================================================== */}
      {/* TAB: ABANDONED CARTS & AUTO REMINDERS                               */}
      {/* =================================================================== */}
      {activeTab === 'abandoned_carts' && (
        <ShopBVAbandonedCartsTab
          carts={carts}
          reminderLogs={reminderLogs}
          settings={settings}
          adminEmail={adminEmail}
          currency={currency}
          onSaveSettings={onSaveSettings}
          onSendManualReminder={
            onSendManualReminder ||
            (async () => ({ ok: false, error: 'Gestionnaire d’envoi non connecté.' }))
          }
          onRunAutoRemindersNow={
            onRunAutoRemindersNow ||
            (async () => ({ sent: 0, skipped: 0, failed: 0, note: 'Non connecté' }))
          }
        />
      )}

      {/* =================================================================== */}
      {/* TAB: SHIPPING RULES & GENERAL STORE SETTINGS (FDP)                  */}
      {/* =================================================================== */}
      {activeTab === 'shipping' && (
        <form onSubmit={handleSaveStoreSettings} className="space-y-6">
          <section className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-7 space-y-4 shadow-2xs">
            <h2 className="font-editorial text-xl font-bold text-[#6E3B63]">
              Paramètres généraux &amp; Franco de port
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
                  Seuil stock faible par défaut
                </span>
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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-editorial text-xl font-bold text-[#6E3B63]">
                Grille des frais de port (FDP)
              </h2>
              <button
                type="button"
                onClick={handleAddShippingRule}
                className="px-4 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Ajouter un tarif</span>
              </button>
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
                      onClick={() =>
                        setSettingsDraft((p) => ({
                          ...p,
                          shippingRules: p.shippingRules.filter((_, i) => i !== idx),
                        }))
                      }
                      className="text-xs font-semibold text-[#C83E4D] hover:underline cursor-pointer inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Supprimer</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <label className="sm:col-span-2 block space-y-1">
                      <span className="text-[11px] font-semibold text-[#5C534A]">
                        Nom du mode de livraison
                      </span>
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
                      <span className="text-[11px] font-semibold text-[#5C534A]">
                        Offert dès (€, optionnel)
                      </span>
                      <input
                        type="text"
                        value={centsToEurInput(rule.freeThresholdCents)}
                        onChange={(e) =>
                          setSettingsDraft((p) => ({
                            ...p,
                            shippingRules: p.shippingRules.map((r, i) =>
                              i === idx
                                ? {
                                    ...r,
                                    freeThresholdCents: eurInputToCents(e.target.value) || undefined,
                                  }
                                : r
                            ),
                          }))
                        }
                        placeholder="Ex : 45,00"
                        className="w-full px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-xl text-xs tabular-nums"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-[#5C534A]">
                        Poids max (g, optionnel)
                      </span>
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
                                    maxWeightGrams:
                                      Number(e.target.value) > 0 ? Number(e.target.value) : undefined,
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
      {/* TAB: SUMUP IMPORTER (REAL URL + CSV) & API CHECKLIST                */}
      {/* =================================================================== */}
      {activeTab === 'import' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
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

          {importedDrafts.length > 0 && (
            <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 space-y-4 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-editorial text-lg font-bold text-[#6E3B63]">
                  Aperçu avant import ({importedDrafts.filter((d) => d.selected).length} sélectionné(s))
                </h3>
                <button
                  type="button"
                  onClick={handleConfirmBulkImport}
                  className="px-5 py-2.5 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs sm:text-sm font-bold rounded-full cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>Importer dans la boutique</span>
                </button>
              </div>

              <div className="divide-y divide-[#E5DDD0] max-h-96 overflow-y-auto">
                {importedDrafts.map((draft, idx) => (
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
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-xs sm:text-sm text-[#1E1B18] truncate">
                        {draft.name}
                      </p>
                      <p className="text-xs text-[#5C534A] tabular-nums">
                        {formatPriceCents(draft.priceCents, currency)}
                      </p>
                    </div>
                    <select
                      value={draft.category}
                      onChange={(e) =>
                        setImportedDrafts((prev) =>
                          prev.map((d, i) =>
                            i === idx
                              ? { ...d, category: e.target.value as ShopCollectionCategory }
                              : d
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
                            i === idx
                              ? { ...d, stock: Math.max(0, Number(e.target.value || 0)) }
                              : d
                          )
                        )
                      }
                      className="w-20 px-2.5 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs tabular-nums"
                      aria-label="Stock"
                    />
                  </div>
                ))}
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
                  Paiements sécurisés sans repli automatique dangereux vers la production.
                </p>
              </div>
              <span
                className={`text-xs font-bold px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 ${
                  sumupStatus.paymentMode === 'blocked'
                    ? 'bg-rose-50 text-[#C83E4D] border border-rose-200'
                    : sumupStatus.paymentMode === 'live'
                    ? 'bg-emerald-50 text-[#21463A] border border-emerald-200'
                    : 'bg-amber-50 text-amber-900 border border-amber-200'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {sumupStatus.paymentMode === 'blocked'
                    ? 'Bloqué (Config manquante)'
                    : sumupStatus.paymentMode === 'live'
                    ? 'Production Réelle Active'
                    : 'Mode Simulation Test Actif'}
                </span>
              </span>
            </div>

            {sumupStatus.paymentMode === 'blocked' && sumupStatus.blockedReason && (
              <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs font-semibold text-[#C83E4D]">
                {sumupStatus.blockedReason}
              </div>
            )}

            <div className="p-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl text-xs space-y-2">
              <p className="font-bold text-[#1E1B18] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#21463A]" />
                <span>Garanties de sécurité et d’isolation :</span>
              </p>
              <ul className="list-disc list-inside space-y-1 text-[#5C534A] leading-relaxed">
                <li>
                  <strong className="text-[#1E1B18]">Priorité absolue à SUMUP_TEST_MODE=true :</strong>{' '}
                  Lorsque <code className="font-postal-mono font-bold">SUMUP_TEST_MODE=true</code>, même si une clé <code className="font-postal-mono">SUMUP_API_KEY</code> existe, aucune carte réelle n’est demandée ni débitée : le simulateur PAID / FAILED / CANCELLED s’exécute.
                </li>
                <li>
                  <strong className="text-[#1E1B18]">Blocage strict sans repli silencieux :</strong>{' '}
                  Si <code className="font-postal-mono">SUMUP_TEST_MODE</code> n’est ni <code className="font-postal-mono">true</code> ni <code className="font-postal-mono">false</code> (ou si la clé live manque en mode live), le paiement renvoie une erreur contrôlée HTTP 503 et n’expose jamais de faux widget carte.
                </li>
                <li>
                  <strong className="text-[#1E1B18]">Boutique SumUp actuelle préservée :</strong>{' '}
                  <code className="font-postal-mono">stickyandkawaii.eu/produits</code> reste intacte.
                </li>
              </ul>
            </div>

            <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-4 space-y-2 text-xs text-[#5C534A]">
              <p className="font-semibold text-[#1E1B18]">Variables / Secrets Cloudflare Workers :</p>
              <pre className="bg-[#1E1B18] text-[#FAF7F2] p-3 rounded-lg font-postal-mono text-[11px] overflow-x-auto leading-relaxed">
{`SUMUP_TEST_MODE=true
SUMUP_API_KEY=sup_sk_...          (uniquement quand SUMUP_TEST_MODE=false)
SUMUP_MERCHANT_CODE=MC...
SUMUP_CURRENCY=EUR
SHOP_SIGNING_SECRET=...           (HMAC quote checkout)
SMTP_HOST / SMTP_PORT / SMTP_USER / SMTP_PASS  (ou BREVO_API_KEY + SHOP_SENDER_EMAIL)
FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY  (Cron relances horaires)`}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* CONFIRMATION MODALS (NO window.confirm)                             */}
      {/* =================================================================== */}
      {confirmPurgeTestsModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5DDD0] rounded-[24px] max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">
              Purger toutes les commandes de test ?
            </h3>
            <p className="text-xs text-[#5C534A] leading-relaxed">
              Vous allez supprimer définitivement {testOrdersCount} commande(s) Sandbox/Test. Les commandes réelles et vos stocks ne seront pas touchés.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmPurgeTestsModal(false)}
                className="px-4 py-2 rounded-xl border border-[#D6CEC2] text-xs font-bold cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={purgingTests}
                onClick={handleConfirmPurgeTestOrders}
                className="px-4 py-2 rounded-xl bg-[#C83E4D] text-white text-xs font-bold cursor-pointer"
              >
                {purgingTests ? 'Suppression…' : 'Confirmer la purge'}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmDeleteSingleOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5DDD0] rounded-[24px] max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">
              Supprimer la commande test {confirmDeleteSingleOrder.orderNumber} ?
            </h3>
            <p className="text-xs text-[#5C534A]">
              Cette action est définitive. Aucun stock ni chiffre d’affaires réel n’est affecté.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteSingleOrder(null)}
                className="px-4 py-2 rounded-xl border border-[#D6CEC2] text-xs font-bold cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (onDeleteOrder) {
                    await onDeleteOrder(confirmDeleteSingleOrder.id);
                    showToast(`Commande test ${confirmDeleteSingleOrder.orderNumber} supprimée.`);
                  }
                  setConfirmDeleteSingleOrder(null);
                }}
                className="px-4 py-2 rounded-xl bg-[#C83E4D] text-white text-xs font-bold cursor-pointer"
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmDeleteProd && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5DDD0] rounded-[24px] max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">
              Supprimer « {confirmDeleteProd.name} » ?
            </h3>
            <p className="text-xs text-[#5C534A]">
              Le produit sera retiré de la boutique et de la base de données.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteProd(null)}
                className="px-4 py-2 rounded-xl border border-[#D6CEC2] text-xs font-bold cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onDeleteProduct(confirmDeleteProd.id);
                  setConfirmDeleteProd(null);
                  showToast('Produit supprimé.');
                }}
                className="px-4 py-2 rounded-xl bg-[#C83E4D] text-white text-xs font-bold cursor-pointer"
              >
                Confirmer la suppression
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmDeletePromo && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5DDD0] rounded-[24px] max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">
              Supprimer le code promo {confirmDeletePromo.code} ?
            </h3>
            <p className="text-xs text-[#5C534A]">
              Les clients ne pourront plus appliquer ce code lors du paiement.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeletePromo(null)}
                className="px-4 py-2 rounded-xl border border-[#D6CEC2] text-xs font-bold cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={async () => {
                  const nextList = settingsDraft.promoCodes.filter(
                    (p) => p.id !== confirmDeletePromo.id
                  );
                  const next = { ...settingsDraft, promoCodes: nextList, updatedAt: Date.now() };
                  setSettingsDraft(next);
                  await onSaveSettings(next);
                  setConfirmDeletePromo(null);
                  showToast(`Code promo ${confirmDeletePromo.code} supprimé.`);
                }}
                className="px-4 py-2 rounded-xl bg-[#C83E4D] text-white text-xs font-bold cursor-pointer"
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}

      {promoUsageDetail && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5DDD0] rounded-[24px] max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E5DDD0] pb-3">
              <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">
                Historique d’utilisation · {promoUsageDetail.code}
              </h3>
              <button
                type="button"
                onClick={() => setPromoUsageDetail(null)}
                className="p-1.5 text-[#5C534A] hover:text-[#1E1B18] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-[#E5DDD0] text-xs">
              {(promoUsageDetail.usageHistory || []).map((u, i) => (
                <div key={i} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-[#1E1B18]">{u.customerEmail}</p>
                    <p className="text-[11px] text-[#5C534A] font-postal-mono">{u.orderNumber}</p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="font-bold text-[#21463A]">
                      −{formatPriceCents(u.discountCents, currency)}
                    </p>
                    <p className="text-[11px] text-[#5C534A]">
                      {new Date(u.usedAt).toLocaleDateString('fr-FR')}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
