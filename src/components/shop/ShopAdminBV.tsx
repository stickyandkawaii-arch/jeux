import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Download,
  Edit3,
  FileText,
  Flame,
  Globe,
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
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  Truck,
  Undo2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  ShopCollectionCategory,
  ShopCustomerProfile,
  ShopNewsletterSubscriber,
  ShopOrder,
  ShopOrderRefundRecord,
  ShopOrderStatus,
  ShopProduct,
  ShopPromoCode,
  ShopReturnCase,
  ShopShippingRule,
  ShopShippingZone,
  ShopStoreSettings,
  ShopSupportTicket,
} from '../../types';
import {
  ORDER_STATUS_META,
  SHOP_CATEGORY_LABELS,
  formatPriceCents,
  getEffectiveProductStock,
} from '../../data/defaultShopSettings';
import { getMissingLegalFields } from '../../data/defaultLegalContent';
import {
  ImportedProductDraft,
  buildShopProductFromDraft,
  exportOrdersToCsv,
  parseSumupProductsCsv,
} from '../../utils/shopImportExport';
import {
  buildOrderEmailVariables,
  getEffectiveCompanySettings,
  sendShopTemplateEmail,
} from '../../utils/shopDataService';
import { ShopProductEditorPage } from './ShopProductEditorPage';
import {
  BVCustomersTab,
  BVFlashSalesTab,
  BVLegalAndEmailsTab,
  BVNewsletterTab,
  BVReturnsTab,
  BVSupportTicketsTab,
} from './ShopAdminOperationsTabs';

export type ShopBVTab =
  | 'orders'
  | 'products'
  | 'flash_sales'
  | 'stock'
  | 'shipping'
  | 'promos'
  | 'customers'
  | 'support'
  | 'returns'
  | 'newsletter'
  | 'legal_emails'
  | 'import';

interface ShopAdminBVProps {
  products: ShopProduct[];
  orders: ShopOrder[];
  customers?: ShopCustomerProfile[];
  newsletterSubscribers?: ShopNewsletterSubscriber[];
  supportTickets?: ShopSupportTicket[];
  returnCases?: ShopReturnCase[];
  settings: ShopStoreSettings;
  isFirebaseAuthed: boolean;
  initialTab?: ShopBVTab;
  onSaveProduct: (product: ShopProduct) => Promise<void> | void;
  onBulkImportProducts: (items: ShopProduct[]) => Promise<void> | void;
  onDeleteProduct: (productId: string) => Promise<void> | void;
  onSaveSettings: (next: ShopStoreSettings) => Promise<void> | void;
  onUpdateOrder: (orderId: string, updates: Partial<ShopOrder>) => Promise<void> | void;
  onDeleteOrder?: (orderId: string) => Promise<void> | void;
  onSaveCustomer?: (customer: ShopCustomerProfile) => Promise<void> | void;
  onSaveNewsletterSubscriber?: (sub: ShopNewsletterSubscriber) => Promise<void> | void;
  onSaveSupportTicket?: (ticket: ShopSupportTicket) => Promise<void> | void;
  onDeleteSupportTicket?: (ticketId: string) => Promise<void> | void;
  onSaveReturnCase?: (rc: ShopReturnCase) => Promise<void> | void;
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
  customers = [],
  newsletterSubscribers = [],
  supportTickets = [],
  returnCases = [],
  settings,
  isFirebaseAuthed,
  initialTab = 'orders',
  onSaveProduct,
  onBulkImportProducts,
  onDeleteProduct,
  onSaveSettings,
  onUpdateOrder,
  onDeleteOrder,
  onSaveCustomer,
  onSaveNewsletterSubscriber,
  onSaveSupportTicket,
  onDeleteSupportTicket,
  onSaveReturnCase,
  onBackToShop,
}) => {
  const currency = settings.currency || 'EUR';
  const [activeTab, setActiveTab] = useState<ShopBVTab>(initialTab);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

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
  }>({ checked: false, configured: false, currency: 'EUR', testMode: false });

  useEffect(() => {
    fetch('/api/sumup/status')
      .then((r) => r.json())
      .then((data) =>
        setSumupStatus({
          checked: true,
          configured: Boolean(data?.configured),
          currency: data?.currency || 'EUR',
          testMode: Boolean(data?.testMode),
        })
      )
      .catch(() => setSumupStatus({ checked: true, configured: false, currency: 'EUR', testMode: false }));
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
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | ShopOrderStatus>('all');
  const [orderTypeFilter, setOrderTypeFilter] = useState<'all' | 'real_only' | 'test_only'>('all');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [orderFulfillmentDraft, setOrderFulfillmentDraft] = useState<ShopOrderStatus>('paid_to_prepare');
  const [orderCarrierDraft, setOrderCarrierDraft] = useState('');
  const [orderTrackingNumDraft, setOrderTrackingNumDraft] = useState('');
  const [orderTrackingUrlDraft, setOrderTrackingUrlDraft] = useState('');
  const [orderAdminNotesDraft, setOrderAdminNotesDraft] = useState('');
  const [savingOrder, setSavingOrder] = useState(false);
  const [shippingNotifyBusy, setShippingNotifyBusy] = useState(false);
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<string | null>(null);
  const [confirmPurgeTests, setConfirmPurgeTests] = useState(false);

  // SumUp refund modal state
  const [refundModalOrder, setRefundModalOrder] = useState<ShopOrder | null>(null);
  const [refundAmountStr, setRefundAmountStr] = useState('');
  const [refundReason, setRefundReason] = useState('Rétractation / annulation client');
  const [refundBusy, setRefundBusy] = useState(false);
  const [refundError, setRefundError] = useState<string | null>(null);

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

  useEffect(() => {
    if (selectedOrder) {
      setOrderFulfillmentDraft(selectedOrder.fulfillmentStatus);
      setOrderCarrierDraft(selectedOrder.shippingCarrier || 'La Poste · Lettre suivie');
      setOrderTrackingNumDraft(selectedOrder.trackingNumber || '');
      setOrderTrackingUrlDraft(selectedOrder.trackingUrl || '');
      setOrderAdminNotesDraft(selectedOrder.adminNotes || '');
      setConfirmDeleteOrderId(null);
    }
  }, [selectedOrder?.id]);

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

  const openRefundModalForOrder = (ord: ShopOrder) => {
    const remaining = Math.max(0, (ord.totalCents || 0) - (ord.refundedCents || 0));
    setRefundModalOrder(ord);
    setRefundAmountStr(centsToEurInput(remaining));
    setRefundReason('Rétractation / annulation client');
    setRefundError(null);
  };

  const handleExecuteSumupRefund = async (e: React.FormEvent) => {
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

    setRefundBusy(true);
    setRefundError(null);
    try {
      const res = await fetch('/api/sumup/refund', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transactionId: refundModalOrder.sumupTransactionId || refundModalOrder.sumupCheckoutId,
          amountCents: reqCents,
          reason: refundReason.trim(),
          isTestOrder: Boolean(refundModalOrder.isTestOrder),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data?.error) {
        setRefundError(data?.error || 'Échec du remboursement SumUp.');
        return;
      }

      const nextRefundedCents = (refundModalOrder.refundedCents || 0) + reqCents;
      const isFull = nextRefundedCents >= (refundModalOrder.totalCents || 0);
      const record: ShopOrderRefundRecord = {
        id: `ref_${Date.now()}`,
        amountCents: reqCents,
        sumupRefundId: data?.refundId || undefined,
        status: data?.simulated ? 'simulated' : 'succeeded',
        reason: refundReason.trim() || 'Remboursement',
        isTest: Boolean(refundModalOrder.isTestOrder || data?.simulated),
        createdAt: Date.now(),
      };

      await onUpdateOrder(refundModalOrder.id, {
        refundedCents: nextRefundedCents,
        refundStatus: isFull ? 'full' : 'partial',
        fulfillmentStatus: isFull ? 'refunded' : refundModalOrder.fulfillmentStatus,
        refunds: [...(refundModalOrder.refunds || []), record],
      });

      await sendShopTemplateEmail({
        settings,
        templateKey: 'refund_confirmed',
        to: refundModalOrder.customer.email,
        variables: buildOrderEmailVariables(refundModalOrder, {
          montant_rembourse: formatPriceCents(reqCents, refundModalOrder.currency),
        }),
        isTest: Boolean(refundModalOrder.isTestOrder),
      });

      showToast(
        `Remboursement de ${formatPriceCents(reqCents, refundModalOrder.currency)} enregistré${
          data?.simulated ? ' (simulation sandbox)' : ' via SumUp'
        }.`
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
  // TAB 2: PRODUCTS FULL-WIDTH SUB-PAGE EDITOR STATE
  // =========================================================================
  const [prodSearch, setProdSearch] = useState('');
  const [prodCatFilter, setProdCatFilter] = useState<'all' | ShopCollectionCategory>('all');
  const [productEditorMode, setProductEditorMode] = useState<'list' | 'create' | 'edit'>('list');
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [confirmDeleteProdId, setConfirmDeleteProdId] = useState<string | null>(null);

  const editingProduct = useMemo(
    () => (editingProductId ? products.find((p) => p.id === editingProductId) || null : null),
    [products, editingProductId]
  );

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

  const navTabs: { id: ShopBVTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    {
      id: 'orders',
      label: 'Commandes',
      icon: <ClipboardList className="w-4 h-4" />,
      badge: ordersToPrepareCount > 0 ? ordersToPrepareCount : undefined,
    },
    {
      id: 'products',
      label: 'Produits',
      icon: <Package className="w-4 h-4" />,
      badge: products.length > 0 ? products.length : undefined,
    },
    {
      id: 'flash_sales',
      label: 'Ventes Flash',
      icon: <Flame className="w-4 h-4" />,
    },
    {
      id: 'stock',
      label: 'Stocks',
      icon: <Layers className="w-4 h-4" />,
      badge: lowStockCount > 0 ? lowStockCount : undefined,
    },
    {
      id: 'shipping',
      label: 'Frais de port',
      icon: <Truck className="w-4 h-4" />,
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
      id: 'support',
      label: 'SAV / Messages',
      icon: <MessageSquare className="w-4 h-4" />,
      badge: openTicketsCount > 0 ? openTicketsCount : undefined,
    },
    {
      id: 'returns',
      label: 'Retours & Rétract.',
      icon: <Undo2 className="w-4 h-4" />,
      badge: openReturnsCount > 0 ? openReturnsCount : undefined,
    },
    {
      id: 'newsletter',
      label: 'Newsletter',
      icon: <Mail className="w-4 h-4" />,
    },
    {
      id: 'legal_emails',
      label: 'E-mails & Légal',
      icon: <FileText className="w-4 h-4" />,
      badge: missingLegalCount > 0 ? missingLegalCount : undefined,
    },
    {
      id: 'import',
      label: 'Import & SumUp',
      icon: <Sparkles className="w-4 h-4" />,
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
      <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 shadow-2xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <button
              type="button"
              onClick={onBackToShop}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C83E4D] hover:underline cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Voir la boutique publique</span>
            </button>
            <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#21463A]">
              Bureau d’Administration (BV) · Boutique
            </h1>
            <p className="text-xs sm:text-sm text-[#5C534A]">
              Gérez vos véritables produits SumUp, vos stocks en direct, vos commandes, vos frais de port et vos codes promotionnels.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
            <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl px-4 py-3">
              <span className="block text-[11px] font-semibold text-[#5C534A]">CA encaissé</span>
              <span className="font-editorial text-lg font-bold text-[#1E1B18] tabular-nums">
                {formatPriceCents(totalRevenueCents, currency)}
              </span>
            </div>
            <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl px-4 py-3">
              <span className="block text-[11px] font-semibold text-[#5C534A]">À préparer</span>
              <span className="font-editorial text-lg font-bold text-[#C83E4D] tabular-nums">
                {ordersToPrepareCount}
              </span>
            </div>
            <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl px-4 py-3">
              <span className="block text-[11px] font-semibold text-[#5C534A]">Alertes stock</span>
              <span className="font-editorial text-lg font-bold text-amber-800 tabular-nums">
                {lowStockCount}
              </span>
            </div>
            <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl px-4 py-3">
              <span className="block text-[11px] font-semibold text-[#5C534A]">Paiement SumUp</span>
              <span
                className={`text-xs font-bold inline-flex items-center gap-1 mt-1 ${
                  sumupStatus.testMode
                    ? 'text-amber-800'
                    : sumupStatus.configured
                    ? 'text-[#21463A]'
                    : 'text-amber-800'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>
                  {sumupStatus.testMode
                    ? 'Mode Test (Sandbox)'
                    : sumupStatus.configured
                    ? 'Production active'
                    : 'À configurer'}
                </span>
              </span>
            </div>
          </div>
        </div>

        {/* BV TABS */}
        <div className="flex flex-wrap gap-2 pt-3 border-t border-[#E5DDD0]">
          {navTabs.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer inline-flex items-center gap-2 ${
                  active
                    ? 'bg-[#1E1B18] text-white border-[#1E1B18]'
                    : 'bg-[#FAF7F2] text-[#5C534A] border-[#E5DDD0] hover:text-[#1E1B18]'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
                {t.badge !== undefined && (
                  <span
                    className={`text-[11px] font-bold px-1.5 py-0.5 rounded-md tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-white text-[#1E1B18] border border-[#E5DDD0]'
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

      {/* ACTIONABLE ALERTS STRIP */}
      {(openTicketsCount > 0 || openReturnsCount > 0 || missingLegalCount > 0 || lowStockCount > 0) && (
        <div className="flex flex-wrap items-center gap-2 bg-[#F3F8F6] border border-[#D4E0DC] rounded-2xl px-4 py-3 text-xs">
          <span className="font-bold text-[#21463A] mr-1">Actions à suivre :</span>
          {openTicketsCount > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('support')}
              className="px-2.5 py-1 rounded-lg bg-white border border-[#D4E0DC] hover:border-[#B82E3D] font-semibold text-[#1E1B18] cursor-pointer"
            >
              {openTicketsCount} message(s) SAV en attente
            </button>
          )}
          {openReturnsCount > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('returns')}
              className="px-2.5 py-1 rounded-lg bg-white border border-[#D4E0DC] hover:border-[#B82E3D] font-semibold text-[#1E1B18] cursor-pointer"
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
              className="px-2.5 py-1 rounded-lg bg-white border border-[#D4E0DC] hover:border-[#B82E3D] font-semibold text-[#1E1B18] cursor-pointer"
            >
              {lowStockCount} alerte(s) de stock bas
            </button>
          )}
        </div>
      )}

      {/* SUMUP REFUND MODAL */}
      {refundModalOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleExecuteSumupRefund}
            className="w-full max-w-md bg-white border border-[#D4E0DC] rounded-[24px] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-[#B82E3D]">Remboursement SumUp</p>
                <h3 className="font-editorial text-xl font-bold text-[#21463A]">
                  Commande {refundModalOrder.orderNumber}
                </h3>
                <p className="text-xs text-[#5C534A]">
                  Client : {refundModalOrder.customer.fullName} ({refundModalOrder.customer.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRefundModalOrder(null)}
                className="p-1.5 rounded-lg hover:bg-stone-100 text-[#5C534A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {refundModalOrder.isTestOrder && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
                Commande de test Sandbox : le remboursement sera simulé sans mouvement bancaire réel.
              </div>
            )}

            <div className="p-3 rounded-xl bg-[#F3F8F6] border border-[#D4E0DC] text-xs space-y-1">
              <p>
                Total encaissé :{' '}
                <strong>{formatPriceCents(refundModalOrder.totalCents, refundModalOrder.currency)}</strong>
              </p>
              <p>
                Déjà remboursé :{' '}
                <strong>
                  {formatPriceCents(refundModalOrder.refundedCents || 0, refundModalOrder.currency)}
                </strong>
              </p>
              <p>
                Reste remboursable :{' '}
                <strong className="text-[#21463A]">
                  {formatPriceCents(
                    Math.max(0, refundModalOrder.totalCents - (refundModalOrder.refundedCents || 0)),
                    refundModalOrder.currency
                  )}
                </strong>
              </p>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-bold text-[#1E1B18]">Montant à rembourser (€) *</span>
              <input
                type="text"
                required
                value={refundAmountStr}
                onChange={(e) => setRefundAmountStr(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-[#D4E0DC] bg-[#F3F8F6] text-sm font-bold tabular-nums select-text"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-bold text-[#1E1B18]">Motif du remboursement</span>
              <input
                type="text"
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-[#D4E0DC] bg-[#F3F8F6] text-xs select-text"
              />
            </label>

            {refundError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-[#B82E3D]">
                {refundError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRefundModalOrder(null)}
                className="px-4 py-2 rounded-xl border border-[#D4E0DC] text-xs font-bold text-[#5C534A] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={refundBusy}
                className="px-5 py-2 rounded-xl bg-[#B82E3D] hover:bg-[#992230] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{refundBusy ? 'Traitement…' : 'Confirmer le remboursement'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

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
                Aucune commande enregistrée pour l’instant
              </p>
              <p className="text-xs text-[#5C534A]">
                Dès qu’un client valide son règlement via SumUp, sa commande apparaît ici et une notification e-mail vous est envoyée.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Order List — ONLY clicking the orderNumber opens the details */}
              <div className="lg:col-span-5 bg-white border border-[#E5DDD0] rounded-[24px] divide-y divide-[#E5DDD0] overflow-hidden shadow-2xs">
                <div className="px-4 py-2.5 bg-[#F3F8F6] text-[11px] font-semibold text-[#21463A]">
                  Cliquez sur le <strong>numéro de commande</strong> pour ouvrir la fiche détaillée.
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
                        <div className="flex items-center gap-1.5">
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
                        SumUp : {selectedOrder.sumupTransactionCode || selectedOrder.sumupCheckoutId || '—'}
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
                    {(selectedOrder.totalCents || 0) > (selectedOrder.refundedCents || 0) ? (
                      <button
                        type="button"
                        onClick={() => openRefundModalForOrder(selectedOrder)}
                        className="px-4 py-2 bg-white hover:bg-rose-50 border border-rose-300 text-[#B82E3D] text-xs font-bold rounded-full cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Rembourser via SumUp</span>
                      </button>
                    ) : (
                      <span className="text-xs font-bold text-[#21463A]">
                        Commande intégralement remboursée
                      </span>
                    )}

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
        productEditorMode === 'create' || (productEditorMode === 'edit' && editingProduct) ? (
          <ShopProductEditorPage
            initialProduct={productEditorMode === 'edit' ? editingProduct : null}
            allProducts={products}
            currency={currency}
            onSave={async (saved) => {
              await onSaveProduct(saved);
              setEditingProductId(saved.id);
              setProductEditorMode('edit');
            }}
            onBack={() => {
              setProductEditorMode('list');
              setEditingProductId(null);
            }}
          />
        ) : (
          <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 space-y-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-editorial text-xl font-bold text-[#21463A]">
                  Catalogue produits ({products.length})
                </h2>
                <p className="text-xs text-[#5C534A]">
                  Cliquez sur « Modifier » pour ouvrir la fiche produit complète sur toute la largeur (photos, promos programmées, SEO, stock et déclinaisons).
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingProductId(null);
                  setProductEditorMode('create');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="px-4 py-2.5 bg-[#21463A] hover:bg-[#B82E3D] text-white text-xs sm:text-sm font-bold rounded-full cursor-pointer inline-flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Créer un nouveau produit</span>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#8E8478] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={prodSearch}
                  onChange={(e) => setProdSearch(e.target.value)}
                  placeholder="Rechercher par nom, SKU ou résumé..."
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
              <div className="py-12 text-center space-y-2 border border-dashed border-[#D6CEC2] rounded-2xl">
                <Package className="w-8 h-8 text-[#8E8478] mx-auto" />
                <p className="text-xs font-semibold text-[#5C534A]">
                  Aucun produit trouvé. Créez un produit ou importez votre catalogue depuis SumUp.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#E5DDD0] border border-[#E5DDD0] rounded-2xl overflow-hidden">
                {filteredProducts.map((prod) => {
                  const stock = getEffectiveProductStock(prod);
                  return (
                    <div
                      key={prod.id}
                      className="p-3.5 flex flex-wrap sm:flex-nowrap items-center gap-3.5 hover:bg-[#F3F8F6]/60 transition-colors"
                    >
                      <div className="w-14 h-14 rounded-xl overflow-hidden bg-[#F4EBE4] border border-[#EAE0D5] shrink-0">
                        {prod.imageUrl ? (
                          <img
                            src={prod.imageUrl}
                            alt={prod.imageAlt || prod.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#8E8478]">
                            <Package className="w-5 h-5" />
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-sm text-[#1E1B18] truncate">
                            {prod.name}
                          </p>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                              prod.status === 'active'
                                ? 'bg-emerald-50 text-[#21463A] border border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}
                          >
                            {prod.status === 'active' ? 'Publié' : prod.status === 'draft' ? 'Brouillon' : 'Archivé'}
                          </span>
                          {prod.promotion?.active && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-50 text-[#B82E3D] border border-rose-200">
                              Promo
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#5C534A] tabular-nums">
                          {SHOP_CATEGORY_LABELS[prod.category]}
                          {prod.collectionName ? ` · ${prod.collectionName}` : ''} ·{' '}
                          <strong>{formatPriceCents(prod.priceCents, currency)}</strong> · Stock :{' '}
                          <strong>{stock}</strong>
                          {prod.sku ? ` · Réf. ${prod.sku}` : ''}
                        </p>
                        {prod.shortDescription && (
                          <p className="text-[11px] text-[#7D746A] truncate">{prod.shortDescription}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProductId(prod.id);
                            setProductEditorMode('edit');
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className="px-3.5 py-2 bg-[#21463A] hover:bg-[#B82E3D] text-white text-xs font-bold rounded-xl cursor-pointer inline-flex items-center gap-1.5 transition-colors"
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
                              className="px-2.5 py-1.5 bg-[#B82E3D] text-white text-xs font-bold rounded-lg cursor-pointer"
                            >
                              Confirmer
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteProdId(null)}
                              className="px-2.5 py-1.5 bg-stone-100 text-[#1E1B18] text-xs font-semibold rounded-lg cursor-pointer"
                            >
                              Non
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteProdId(prod.id)}
                            className="p-2 text-[#8E8478] hover:text-[#B82E3D] hover:bg-rose-50 rounded-xl cursor-pointer"
                            title="Supprimer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )
      )}

      {/* =================================================================== */}
      {/* TAB 3: FAST STOCK MATRIX                                            */}
      {/* =================================================================== */}
      {activeTab === 'stock' && (
        <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-editorial text-xl font-bold text-[#6E3B63]">
                Ajustement rapide des stocks
              </h2>
              <p className="text-xs text-[#5C534A]">
                Modifiez vos quantités en un clic. Les paiements SumUp décrémentent automatiquement ces stocks.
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
                                  onChange={(e) => handleQuickStockAdjust(prod, Number(e.target.value || 0), v.id)}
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
                            <span className="block text-[11px] font-postal-mono text-[#5C534A]">{prod.sku}</span>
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
                              onChange={(e) => handleQuickStockAdjust(prod, Number(e.target.value || 0))}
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
      {/* TAB 4: SHIPPING RULES & GENERAL STORE SETTINGS (FDP)                */}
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
                {(settingsDraft.promoCodes || []).map((promo) => (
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
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 6: SUMUP IMPORTER (REAL URL + CSV) & API CHECKLIST              */}
      {/* =================================================================== */}
      {activeTab === 'import' && (
        <div className="space-y-6">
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
          settings={settings}
          onSaveCustomer={onSaveCustomer}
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
          settings={settings}
          onSaveSubscriber={onSaveNewsletterSubscriber}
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
          showToast={showToast}
        />
      )}
    </div>
  );
};
