import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ClipboardList,
  Download,
  Edit3,
  Globe,
  Layers,
  Package,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  Truck,
  Upload,
} from 'lucide-react';
import {
  HomeTagColor,
  ShopCollectionCategory,
  ShopOrder,
  ShopOrderStatus,
  ShopProduct,
  ShopProductVariant,
  ShopPromoCode,
  ShopShippingRule,
  ShopShippingZone,
  ShopStoreSettings,
} from '../../types';
import {
  ORDER_STATUS_META,
  SHOP_CATEGORY_LABELS,
  formatPriceCents,
  getEffectiveProductStock,
  slugifyProductName,
} from '../../data/defaultShopSettings';
import {
  ImportedProductDraft,
  buildShopProductFromDraft,
  exportOrdersToCsv,
  parseSumupProductsCsv,
} from '../../utils/shopImportExport';
import { compressImageFileToDataUrl } from '../../utils/imageUpload';

export type ShopBVTab = 'orders' | 'products' | 'stock' | 'shipping' | 'promos' | 'import';

interface ShopAdminBVProps {
  products: ShopProduct[];
  orders: ShopOrder[];
  settings: ShopStoreSettings;
  isFirebaseAuthed: boolean;
  initialTab?: ShopBVTab;
  onSaveProduct: (product: ShopProduct) => Promise<void> | void;
  onBulkImportProducts: (items: ShopProduct[]) => Promise<void> | void;
  onDeleteProduct: (productId: string) => Promise<void> | void;
  onSaveSettings: (next: ShopStoreSettings) => Promise<void> | void;
  onUpdateOrder: (orderId: string, updates: Partial<ShopOrder>) => Promise<void> | void;
  onDeleteOrder?: (orderId: string) => Promise<void> | void;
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
  isFirebaseAuthed,
  initialTab = 'orders',
  onSaveProduct,
  onBulkImportProducts,
  onDeleteProduct,
  onSaveSettings,
  onUpdateOrder,
  onDeleteOrder,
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

  // =========================================================================
  // TAB 1: ORDERS STATE
  // =========================================================================
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | ShopOrderStatus>('all');
  const [orderTypeFilter, setOrderTypeFilter] = useState<'all' | 'real_only' | 'test_only'>('all');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [orderFulfillmentDraft, setOrderFulfillmentDraft] = useState<ShopOrderStatus>('paid_to_prepare');
  const [orderTrackingNumDraft, setOrderTrackingNumDraft] = useState('');
  const [orderTrackingUrlDraft, setOrderTrackingUrlDraft] = useState('');
  const [orderAdminNotesDraft, setOrderAdminNotesDraft] = useState('');
  const [savingOrder, setSavingOrder] = useState(false);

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

  // =========================================================================
  // TAB 2: PRODUCTS CRUD STATE
  // =========================================================================
  const [prodSearch, setProdSearch] = useState('');
  const [prodCatFilter, setProdCatFilter] = useState<'all' | ShopCollectionCategory>('all');
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [confirmDeleteProdId, setConfirmDeleteProdId] = useState<string | null>(null);
  const [savingProduct, setSavingProduct] = useState(false);

  const [pName, setPName] = useState('');
  const [pSlug, setPSlug] = useState('');
  const [pSku, setPSku] = useState('');
  const [pCategory, setPCategory] = useState<ShopCollectionCategory>('collections_actuelles');
  const [pStatus, setPStatus] = useState<'active' | 'draft' | 'archived'>('active');
  const [pPriceStr, setPPriceStr] = useState('');
  const [pComparePriceStr, setPComparePriceStr] = useState('');
  const [pTagColor, setPTagColor] = useState<HomeTagColor>('rose');
  const [pBadge, setPBadge] = useState('');
  const [pIsNew, setPIsNew] = useState(false);
  const [pFeatured, setPFeatured] = useState(false);
  const [pShortDesc, setPShortDesc] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pImageUrl, setPImageUrl] = useState('');
  const [pGalleryText, setPGalleryText] = useState('');
  const [pWeight, setPWeight] = useState('40');
  const [pStock, setPStock] = useState('10');
  const [pLowThreshold, setPLowThreshold] = useState(String(settings.lowStockDefaultThreshold || 3));
  const [pVariants, setPVariants] = useState<ShopProductVariant[]>([]);
  const productImgInputRef = useRef<HTMLInputElement | null>(null);

  const resetProductForm = () => {
    setEditingProductId(null);
    setPName('');
    setPSlug('');
    setPSku('');
    setPCategory('collections_actuelles');
    setPStatus('active');
    setPPriceStr('');
    setPComparePriceStr('');
    setPTagColor('rose');
    setPBadge('');
    setPIsNew(false);
    setPFeatured(false);
    setPShortDesc('');
    setPDesc('');
    setPImageUrl('');
    setPGalleryText('');
    setPWeight('40');
    setPStock('10');
    setPLowThreshold(String(settings.lowStockDefaultThreshold || 3));
    setPVariants([]);
  };

  const loadProductIntoForm = (prod: ShopProduct) => {
    setEditingProductId(prod.id);
    setPName(prod.name);
    setPSlug(prod.slug);
    setPSku(prod.sku || '');
    setPCategory(prod.category);
    setPStatus(prod.status);
    setPPriceStr(centsToEurInput(prod.priceCents));
    setPComparePriceStr(centsToEurInput(prod.compareAtPriceCents));
    setPTagColor(prod.tagColor || 'rose');
    setPBadge(prod.badgeLabel || '');
    setPIsNew(Boolean(prod.isNew));
    setPFeatured(Boolean(prod.featured));
    setPShortDesc(prod.shortDescription || '');
    setPDesc(prod.description || '');
    setPImageUrl(prod.imageUrl || '');
    setPGalleryText((prod.galleryUrls || []).join('\n'));
    setPWeight(String(prod.weightGrams ?? 40));
    setPStock(String(prod.stock ?? 0));
    setPLowThreshold(String(prod.lowStockThreshold ?? settings.lowStockDefaultThreshold ?? 3));
    setPVariants(Array.isArray(prod.variants) ? prod.variants.map((v) => ({ ...v })) : []);
  };

  const handleUploadProductImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 1000, 0.84);
      setPImageUrl(dataUrl);
      showToast('Image optimisée prête à être enregistrée.');
    } catch (err: any) {
      showToast(err?.message || 'Erreur lors du chargement de l’image.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveProductForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim()) {
      showToast('Le nom du produit est obligatoire.');
      return;
    }
    setSavingProduct(true);
    try {
      const now = Date.now();
      const existing = editingProductId ? products.find((p) => p.id === editingProductId) : null;
      const id = existing?.id || `prod_${now}_${Math.random().toString(36).slice(2, 6)}`;
      const cleanSlug = (pSlug.trim() || slugifyProductName(pName)) + (existing ? '' : `-${id.slice(-4)}`);
      const cleanVariants = pVariants
        .filter((v) => v.label.trim().length > 0)
        .map((v) => ({
          ...v,
          label: v.label.trim(),
          stock: Math.max(0, Math.round(Number(v.stock || 0))),
        }));
      const totalStock =
        cleanVariants.length > 0
          ? cleanVariants.reduce((sum, v) => sum + v.stock, 0)
          : Math.max(0, Math.round(Number(pStock || 0)));
      const compareCents = eurInputToCents(pComparePriceStr);
      const galleryUrls = pGalleryText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      const nextProduct: ShopProduct = {
        id,
        slug: cleanSlug,
        ...(pSku.trim() ? { sku: pSku.trim() } : {}),
        name: pName.trim(),
        ...(pShortDesc.trim() ? { shortDescription: pShortDesc.trim() } : {}),
        description: pDesc.trim() || pName.trim(),
        category: pCategory,
        isNew: pIsNew,
        featured: pFeatured,
        status: pStatus,
        priceCents: eurInputToCents(pPriceStr),
        ...(compareCents > 0 ? { compareAtPriceCents: compareCents } : {}),
        tagColor: pTagColor,
        ...(pBadge.trim() ? { badgeLabel: pBadge.trim() } : {}),
        imageUrl: pImageUrl.trim(),
        ...(galleryUrls.length > 0 ? { galleryUrls } : {}),
        weightGrams: Math.max(0, Math.round(Number(pWeight || 40))),
        stock: totalStock,
        lowStockThreshold: Math.max(0, Math.round(Number(pLowThreshold || 3))),
        variants: cleanVariants,
        ...(existing?.sumupSourceUrl ? { sumupSourceUrl: existing.sumupSourceUrl } : {}),
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };

      await onSaveProduct(nextProduct);
      showToast(existing ? 'Produit mis à jour.' : 'Nouveau produit enregistré.');
      if (!existing) resetProductForm();
    } finally {
      setSavingProduct(false);
    }
  };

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

    const promo: ShopPromoCode = {
      id: `promo_${Date.now()}`,
      code: cleanCode,
      ...(newPromoDesc.trim() ? { description: newPromoDesc.trim() } : {}),
      discountType: newPromoType,
      value: val,
      ...(eurInputToCents(newPromoMinEur) > 0
        ? { minSubtotalCents: eurInputToCents(newPromoMinEur) }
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
      label: 'Produits & Collections',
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
      id: 'shipping',
      label: 'Frais de port (FDP)',
      icon: <Truck className="w-4 h-4" />,
    },
    {
      id: 'promos',
      label: 'Codes Promo',
      icon: <Tag className="w-4 h-4" />,
    },
    {
      id: 'import',
      label: 'Import SumUp & API',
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
            <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#6E3B63]">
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

      {/* =================================================================== */}
      {/* TAB 1: ORDERS MANAGEMENT                                            */}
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
                    🧪 Sandbox ({testOrdersCount})
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {testOrdersCount > 0 && onDeleteOrder && (
                <button
                  type="button"
                  onClick={async () => {
                    const toDelete = orders.filter((o) => o.isTestOrder);
                    for (const o of toDelete) {
                      await onDeleteOrder(o.id);
                    }
                    showToast(`${toDelete.length} commande(s) de test supprimée(s).`);
                  }}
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
                Dès qu’un client valide son règlement via le Payment Widget SumUp, sa commande et ses informations d’expédition apparaissent ici.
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
                          <span className={`text-[11px] font-bold px-2 py-0.5 rounded-lg border ${meta.colorClass}`}>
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
                            Cette commande a été passée en mode test. <strong>Aucun paiement bancaire réel n’a été perçu</strong> et aucun colis ne doit être préparé ni expédié.
                          </p>
                        </div>
                      </div>
                      {onDeleteOrder && (
                        <button
                          type="button"
                          onClick={async () => {
                            await onDeleteOrder(selectedOrder.id);
                            showToast(`Commande test ${selectedOrder.orderNumber} supprimée.`);
                          }}
                          className="px-2.5 py-1 text-[11px] font-bold bg-white hover:bg-rose-50 text-[#C83E4D] border border-rose-300 rounded-lg cursor-pointer shrink-0 inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Supprimer</span>
                        </button>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5DDD0] pb-4">
                    <div>
                      <p className="text-xs font-semibold text-[#C83E4D]">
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
                      Livraison · {selectedOrder.shippingLabel} ({formatPriceCents(selectedOrder.shippingCents, selectedOrder.currency)})
                    </p>
                    <p>{selectedOrder.customer.addressLine1}</p>
                    {selectedOrder.customer.addressLine2 && <p>{selectedOrder.customer.addressLine2}</p>}
                    <p>
                      {selectedOrder.customer.postalCode} {selectedOrder.customer.city} ({selectedOrder.customer.countryCode})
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
      {/* TAB 2: PRODUCTS & COLLECTIONS CRUD                                  */}
      {/* =================================================================== */}
      {activeTab === 'products' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left: Product List */}
          <div className="xl:col-span-5 bg-white border border-[#E5DDD0] rounded-[24px] p-5 space-y-4 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-editorial text-lg font-bold text-[#1E1B18]">
                Catalogue ({products.length})
              </h2>
              <button
                type="button"
                onClick={resetProductForm}
                className="px-3.5 py-1.5 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-bold rounded-full cursor-pointer inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nouveau produit</span>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-[#8E8478] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={prodSearch}
                  onChange={(e) => setProdSearch(e.target.value)}
                  placeholder="Rechercher un article..."
                  className="w-full pl-8 pr-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
                />
              </div>
              <select
                value={prodCatFilter}
                onChange={(e) => setProdCatFilter(e.target.value as any)}
                className="px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold"
              >
                <option value="all">Toutes catégories</option>
                <option value="collections_actuelles">Collections actuelles</option>
                <option value="anciennes_collections">Anciennes collections</option>
                <option value="hors_collections">Hors collections</option>
              </select>
            </div>

            {filteredProducts.length === 0 ? (
              <div className="py-10 text-center space-y-2 border border-dashed border-[#D6CEC2] rounded-2xl">
                <Package className="w-7 h-7 text-[#8E8478] mx-auto" />
                <p className="text-xs font-semibold text-[#5C534A]">
                  Aucun produit enregistré. Créez-en un à droite ou importez depuis SumUp.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#E5DDD0] max-h-[680px] overflow-y-auto">
                {filteredProducts.map((prod) => {
                  const stock = getEffectiveProductStock(prod);
                  const isEditing = editingProductId === prod.id;
                  return (
                    <div
                      key={prod.id}
                      className={`py-3 px-2 flex items-center gap-3 rounded-xl transition-colors ${
                        isEditing ? 'bg-[#FFF7F5]' : 'hover:bg-[#FAF7F2]'
                      }`}
                    >
                      <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#F4EBE4] border border-[#EAE0D5] shrink-0">
                        {prod.imageUrl ? (
                          <img
                            src={prod.imageUrl}
                            alt={prod.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#8E8478]">
                            <Package className="w-5 h-5" />
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-xs sm:text-sm text-[#1E1B18] truncate">
                          {prod.name}
                        </p>
                        <p className="text-[11px] text-[#5C534A] tabular-nums">
                          {formatPriceCents(prod.priceCents, currency)} · Stock : {stock} ·{' '}
                          <span className={prod.status === 'active' ? 'text-[#21463A] font-semibold' : 'text-amber-800'}>
                            {prod.status === 'active' ? 'En ligne' : prod.status === 'draft' ? 'Brouillon' : 'Archivé'}
                          </span>
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => loadProductIntoForm(prod)}
                          className="p-2 text-[#5C534A] hover:text-[#1E1B18] hover:bg-white rounded-lg cursor-pointer"
                          title="Modifier"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        {confirmDeleteProdId === prod.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={async () => {
                                await onDeleteProduct(prod.id);
                                if (editingProductId === prod.id) resetProductForm();
                                setConfirmDeleteProdId(null);
                                showToast('Produit supprimé.');
                              }}
                              className="px-2 py-1 bg-[#C83E4D] text-white text-[11px] font-bold rounded-lg cursor-pointer"
                            >
                              Confirmer
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteProdId(null)}
                              className="px-2 py-1 bg-stone-100 text-[#1E1B18] text-[11px] font-semibold rounded-lg cursor-pointer"
                            >
                              Non
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteProdId(prod.id)}
                            className="p-2 text-[#8E8478] hover:text-[#C83E4D] hover:bg-rose-50 rounded-lg cursor-pointer"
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

          {/* Right: Create / Edit Product Form */}
          <form
            onSubmit={handleSaveProductForm}
            className="xl:col-span-7 bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-7 space-y-5 shadow-2xs"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#E5DDD0] pb-3">
              <h2 className="font-editorial text-xl font-bold text-[#6E3B63]">
                {editingProductId ? 'Modifier la fiche produit' : 'Créer un produit'}
              </h2>
              {editingProductId && (
                <button
                  type="button"
                  onClick={resetProductForm}
                  className="text-xs font-semibold text-[#5C534A] hover:text-[#1E1B18] underline cursor-pointer"
                >
                  Créer plutôt un nouveau produit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">Nom du produit *</span>
                <input
                  type="text"
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder="Ex : Planche de stickers Jardin d’Hiver"
                  className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm select-text"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">Collection / Catégorie *</span>
                <select
                  value={pCategory}
                  onChange={(e) => setPCategory(e.target.value as ShopCollectionCategory)}
                  className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm font-semibold"
                >
                  <option value="collections_actuelles">Collections actuelles</option>
                  <option value="anciennes_collections">Anciennes collections</option>
                  <option value="hors_collections">Hors collections</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">Prix (€) *</span>
                <input
                  type="text"
                  required
                  value={pPriceStr}
                  onChange={(e) => setPPriceStr(e.target.value)}
                  placeholder="4,50"
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm tabular-nums select-text"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">Ancien prix promo (€)</span>
                <input
                  type="text"
                  value={pComparePriceStr}
                  onChange={(e) => setPComparePriceStr(e.target.value)}
                  placeholder="6,00"
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm tabular-nums select-text"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">Stock initial</span>
                <input
                  type="number"
                  min={0}
                  disabled={pVariants.length > 0}
                  value={pVariants.length > 0 ? pVariants.reduce((s, v) => s + Math.max(0, v.stock), 0) : pStock}
                  onChange={(e) => setPStock(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm tabular-nums disabled:opacity-60"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">Poids (g)</span>
                <input
                  type="number"
                  min={0}
                  value={pWeight}
                  onChange={(e) => setPWeight(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm tabular-nums"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">Statut de publication</span>
                <select
                  value={pStatus}
                  onChange={(e) => setPStatus(e.target.value as any)}
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold"
                >
                  <option value="active">En ligne (visible clients)</option>
                  <option value="draft">Brouillon (masqué)</option>
                  <option value="archived">Archivé</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">Couleur d’étiquette prix</span>
                <select
                  value={pTagColor}
                  onChange={(e) => setPTagColor(e.target.value as HomeTagColor)}
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold"
                >
                  <option value="rose">Rose framboise</option>
                  <option value="emerald">Vert sauge</option>
                  <option value="teal">Vert sapin</option>
                  <option value="amber">Doré miel</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">Référence SKU</span>
                <input
                  type="text"
                  value={pSku}
                  onChange={(e) => setPSku(e.target.value)}
                  placeholder="STK-001"
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-postal-mono select-text"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-6 text-xs font-semibold text-[#1E1B18]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pIsNew}
                  onChange={(e) => setPIsNew(e.target.checked)}
                  className="rounded border-[#D6CEC2] text-[#C83E4D]"
                />
                <span>Afficher comme Nouveauté</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pFeatured}
                  onChange={(e) => setPFeatured(e.target.checked)}
                  className="rounded border-[#D6CEC2] text-[#C83E4D]"
                />
                <span>Mettre en avant en haut de la boutique</span>
              </label>
              <label className="inline-flex items-center gap-2">
                <span>Seuil alerte stock :</span>
                <input
                  type="number"
                  min={0}
                  value={pLowThreshold}
                  onChange={(e) => setPLowThreshold(e.target.value)}
                  className="w-16 px-2 py-1 bg-[#FAF7F2] border border-[#D6CEC2] rounded-lg text-xs tabular-nums"
                />
              </label>
            </div>

            {/* Image & Gallery */}
            <div className="space-y-3 p-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#1E1B18]">Photo principale du produit</span>
                <input
                  ref={productImgInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadProductImage}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => productImgInputRef.current?.click()}
                  className="px-3 py-1.5 bg-white hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5 text-[#C83E4D]" />
                  <span>Téléverser une photo</span>
                </button>
              </div>
              <div className="flex items-center gap-3">
                {pImageUrl && (
                  <img
                    src={pImageUrl}
                    alt="Aperçu"
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-xl object-cover border border-[#EAE0D5] bg-white shrink-0"
                  />
                )}
                <input
                  type="text"
                  value={pImageUrl}
                  onChange={(e) => setPImageUrl(e.target.value)}
                  placeholder="https://... ou téléversez une photo depuis votre appareil"
                  className="flex-1 px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs select-text"
                />
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-[#5C534A]">
                  Photos supplémentaires (une URL par ligne, optionnel)
                </span>
                <textarea
                  rows={2}
                  value={pGalleryText}
                  onChange={(e) => setPGalleryText(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs select-text"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">Accroche courte (carte boutique)</span>
              <input
                type="text"
                value={pShortDesc}
                onChange={(e) => setPShortDesc(e.target.value)}
                placeholder="Ex : Papier mat velouté · Découpe précise à l’atelier"
                className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">Description complète (fiche produit)</span>
              <textarea
                rows={4}
                value={pDesc}
                onChange={(e) => setPDesc(e.target.value)}
                placeholder="Dimensions, matériaux, conseils d’utilisation..."
                className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm select-text"
              />
            </label>

            {/* Variants Builder */}
            <div className="space-y-3 p-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#1E1B18]">
                  Déclinaisons / Options (optionnel)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setPVariants((prev) => [
                      ...prev,
                      { id: `var_${Date.now()}`, label: '', stock: 5 },
                    ])
                  }
                  className="px-3 py-1 bg-white border border-[#D6CEC2] rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Ajouter une option</span>
                </button>
              </div>
              {pVariants.length > 0 && (
                <div className="space-y-2">
                  {pVariants.map((v, idx) => (
                    <div key={v.id} className="grid grid-cols-12 gap-2 items-center">
                      <input
                        type="text"
                        value={v.label}
                        onChange={(e) =>
                          setPVariants((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item))
                          )
                        }
                        placeholder="Option (ex : Finition holographique)"
                        className="col-span-6 px-2.5 py-1.5 bg-white border border-[#D6CEC2] rounded-lg text-xs"
                      />
                      <input
                        type="text"
                        value={centsToEurInput(v.priceCents)}
                        onChange={(e) =>
                          setPVariants((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, priceCents: eurInputToCents(e.target.value) || undefined }
                                : item
                            )
                          )
                        }
                        placeholder="Prix €"
                        className="col-span-3 px-2.5 py-1.5 bg-white border border-[#D6CEC2] rounded-lg text-xs tabular-nums"
                      />
                      <input
                        type="number"
                        min={0}
                        value={v.stock}
                        onChange={(e) =>
                          setPVariants((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, stock: Math.max(0, Number(e.target.value || 0)) } : item
                            )
                          )
                        }
                        placeholder="Stock"
                        className="col-span-2 px-2 py-1.5 bg-white border border-[#D6CEC2] rounded-lg text-xs tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => setPVariants((prev) => prev.filter((_, i) => i !== idx))}
                        className="col-span-1 p-1.5 text-[#8E8478] hover:text-[#C83E4D] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">Slug URL</span>
                <input
                  type="text"
                  value={pSlug}
                  onChange={(e) => setPSlug(e.target.value)}
                  placeholder={pName ? slugifyProductName(pName) : 'nom-du-produit'}
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-postal-mono select-text"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">Mention spéciale (optionnel)</span>
                <input
                  type="text"
                  value={pBadge}
                  onChange={(e) => setPBadge(e.target.value)}
                  placeholder="Ex : Édition limitée"
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
                />
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="submit"
                disabled={savingProduct}
                className="px-6 py-3 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-sm font-bold rounded-full cursor-pointer inline-flex items-center gap-2 shadow-[0_3px_0_#8B2235]"
              >
                <Save className="w-4 h-4" />
                <span>{savingProduct ? 'Enregistrement…' : editingProductId ? 'Enregistrer les modifications' : 'Publier le produit'}</span>
              </button>
            </div>
          </form>
        </div>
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

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">Panier minimum (€, optionnel)</span>
              <input
                type="text"
                value={newPromoMinEur}
                onChange={(e) => setNewPromoMinEur(e.target.value)}
                placeholder="Ex : 20,00"
                className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm tabular-nums select-text"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">Libellé mémo (optionnel)</span>
              <input
                type="text"
                value={newPromoDesc}
                onChange={(e) => setNewPromoDesc(e.target.value)}
                placeholder="Ex : Offre newsletter d’automne"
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
                        {promo.description || 'Remise boutique'} · Utilisé {promo.usedCount || 0} fois
                        {promo.minSubtotalCents
                          ? ` · Min. ${formatPriceCents(promo.minSubtotalCents, currency)}`
                          : ''}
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
    </div>
  );
};
