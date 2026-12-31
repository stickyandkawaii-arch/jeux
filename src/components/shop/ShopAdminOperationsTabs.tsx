import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  Eye,
  FileText,
  Flame,
  Gift,
  History,
  Mail,
  MessageSquare,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  Undo2,
  User,
  Users,
  Truck,
  Sparkles,
  Edit,
  X,
} from 'lucide-react';
import { BrevoStatusSnapshot, NewsletterStudioPanel } from './bv/NewsletterStudioPanel';
import { NewsletterStatsPanel } from './bv/NewsletterStatsPanel';
import { ShopBVInactiveRemindersPanel } from './bv/ShopBVInactiveRemindersPanel';
import { ShopBVBirthdayEmailsPanel } from './bv/ShopBVBirthdayEmailsPanel';
import { addLoyaltyPoints, getOrCreateLoyaltyAccount } from '../../utils/loyaltyService';
import {
  ReturnCaseStatus,
  ShopCollectionCategory,
  ShopCompanySettings,
  ShopCustomerProfile,
  ShopEmailTemplateKey,
  ShopFlashSale,
  ShopFlashSaleAlert,
  ShopLegalPageDoc,
  ShopLegalPageSlug,
  ShopNewsletterSubscriber,
  ShopOrder,
  ShopProduct,
  ShopReminderLog,
  ShopReturnCase,
  ShopStoreSettings,
  ShopSupportTicket,
  SupportTicketStatus,
} from '../../types';
import {
  DEFAULT_EMAIL_TEMPLATES,
  DEFAULT_LEGAL_PAGES,
  RETURN_STATUS_META,
  SUPPORT_TICKET_REASONS,
  TICKET_STATUS_META,
  getMissingLegalFields,
  renderEmailTemplate,
  renderLegalPlaceholders,
} from '../../data/defaultLegalContent';
import { SHOP_CATEGORY_LABELS, formatPriceCents } from '../../data/defaultShopSettings';
import {
  DEFAULT_NEWSLETTER_BLOCK_COPY,
  resolveNewsletterBlockCopy,
} from './ShopNewsletterBlock';
import {
  doesVariantMatchKeywords,
  formatParisDateTime,
  getFlashSaleStatus,
  isProductNewActive,
  isProductOutOfStock,
  isVariantOutOfStock,
} from '../../utils/shopPricingEngine';
import {
  dispatchDueFlashSaleAlerts,
  getEffectiveCompanySettings,
  loadFlashSaleAlerts,
  sendShopTemplateEmail,
} from '../../utils/shopDataService';
import { sanitizeRichHtml } from '../../utils/htmlSanitizer';
import { RichTextEditor } from '../RichTextEditor';
import {
  buildCatalogProductMap,
  getEffectiveVariantMode,
  resolveVariantDisplayLabel,
} from '../../utils/illustrationVariants';

function toDatetimeLocalValue(ms?: number): string {
  if (!ms) return '';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromDatetimeLocalValue(val: string): number {
  const parsed = new Date(val).getTime();
  return Number.isFinite(parsed) ? parsed : Date.now();
}

function downloadCsvFile(filename: string, content: string) {
  const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const TEMPLATE_VARIABLES_HINT: Record<ShopEmailTemplateKey, string[]> = {
  order_confirmation_customer: ['{prenom}', '{numero_commande}', '{total}', '{articles}', '{mode_livraison}', '{adresse}', '{proposition_creation_compte}'],
  new_order_admin: ['{numero_commande}', '{prenom}', '{email_client}', '{total}', '{mode_livraison}', '{adresse}', '{articles}'],
  order_shipped_customer: ['{prenom}', '{numero_commande}', '{transporteur}', '{numero_suivi}', '{lien_suivi}', '{articles}'],
  contact_confirmation: ['{prenom}', '{reference}', '{motif}'],
  cancellation_request: ['{prenom}', '{numero_commande}', '{reference}'],
  retraction_acknowledgment: ['{prenom}', '{reference}', '{numero_commande}', '{date_heure}', '{adresse_retour}'],
  return_instructions: ['{prenom}', '{reference}', '{numero_commande}', '{adresse_retour}'],
  return_received: ['{prenom}', '{reference}', '{numero_commande}'],
  cancellation_confirmed: ['{prenom}', '{numero_commande}'],
  refund_confirmed: ['{prenom}', '{numero_commande}', '{montant_rembourse}'],
  support_reply: ['{prenom}', '{reference}', '{message_reponse}'],
  subscription_confirmed: ['{prenom}', '{numero_abonnement}', '{formule}', '{montant_mensuel}', '{prochain_prelevement}', '{adresse}'],
  subscription_renewed: ['{prenom}', '{numero_abonnement}', '{formule}', '{montant_mensuel}', '{prochain_prelevement}', '{adresse}'],
  subscription_payment_failed: ['{prenom}', '{numero_abonnement}', '{formule}', '{montant_mensuel}', '{motif_echec}'],
  payment_failed_admin: ['{moyen_paiement}', '{contexte}', '{reference}', '{montant}', '{nom_client}', '{email_client}', '{motif_echec}', '{date_heure}'],
  subscription_cancelled: ['{prenom}', '{numero_abonnement}', '{formule}'],
  subscription_continue_adventure: ['{prenom}', '{numero_abonnement}', '{formule}', '{date_fin}', '{lien_prolongation}'],
  subscription_gifted: ['{prenom}', '{numero_abonnement}', '{formule}', '{duree_offerte}', '{periode_couverte}', '{motif_cadeau}', '{message_perso}', '{adresse}'],
  review_request_7d: ['{prenom}', '{numero_commande}', '{liste_articles}', '{lien_avis}'],
  wishlist_santa_other: ['{prenom}', '{boutique}', '{total}', '{nb_articles}', '{message_perso}', '{liste_articles}', '{lien_boutique}'],
  wishlist_santa_self: ['{prenom}', '{boutique}', '{total}', '{nb_articles}', '{message_perso}', '{liste_articles}', '{lien_boutique}'],
  account_deletion_request_admin: ['{nom}', '{email}', '{date_demande}', '{motif}'],
  account_deleted_customer: ['{nom}', '{email}', '{date_suppression}', '{boutique}'],
  gift_card_recipient: ['{prenom_destinataire}', '{email_destinataire}', '{nom_offrant}', '{montant}', '{code_cadeau}', '{date_expiration}', '{message_perso}', '{boutique}', '{lien_boutique}'],
  mail_club_exclusive_notice: ['{prenom}', '{mois}', '{aperçu_nouveautés}', '{date_fin_visibilite}', '{date_disparition}', '{lien_espace_prive}'],
  flash_sale_alert_confirmation: ['{nom_vente}', '{remise}', '{produit}', '{date_debut}', '{lien_vente}', '{boutique}'],
  flash_sale_started: ['{nom_vente}', '{remise}', '{produit}', '{date_fin}', '{lien_vente}', '{boutique}'],
  inactive_customer_reminder: ['{prenom}', '{jours_inactivite}', '{derniere_commande}', '{bloc_code_promo}', '{code_promo}', '{avantage_promo}', '{lien_boutique}', '{boutique}'],
  birthday_gift: ['{prenom}', '{bloc_code_promo}', '{code_promo}', '{avantage_promo}', '{lien_boutique}', '{boutique}'],
};

// ============================================================================
// 1. FLASH SALES TAB
// ============================================================================
export const BVFlashSalesTab: React.FC<{
  products: ShopProduct[];
  settings: ShopStoreSettings;
  onSaveSettings: (next: ShopStoreSettings) => Promise<void> | void;
  onOpenEmailTemplates?: (key?: ShopEmailTemplateKey) => void;
  showToast: (msg: string) => void;
}> = ({ products, settings, onSaveSettings, onOpenEmailTemplates, showToast }) => {
  const flashSales = settings.flashSales || [];
  const [name, setName] = useState('');
  const [targetType, setTargetType] = useState<'categories' | 'products' | 'variant_match'>('categories');
  const [selectedCategories, setSelectedCategories] = useState<ShopCollectionCategory[]>([
    'collections_actuelles',
  ]);
  const [selectedCustomCategories, setSelectedCustomCategories] = useState<string[]>([]);
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  // Optional per-product selected variant IDs. Absent or empty = all in-stock variants of that product.
  const [productVariantSelections, setProductVariantSelections] = useState<Record<string, string[]>>({});
  const [selectedVariantKeywords, setSelectedVariantKeywords] = useState<string[]>([]);
  const [customVariantKeyword, setCustomVariantKeyword] = useState('');
  const [discountType, setDiscountType] = useState<'percent' | 'fixed_cents'>('percent');
  const [discountVal, setDiscountVal] = useState('15');
  const [startStr, setStartStr] = useState(() => toDatetimeLocalValue(Date.now()));
  const [endStr, setEndStr] = useState(() => toDatetimeLocalValue(Date.now() + 48 * 3600 * 1000));
  const [saving, setSaving] = useState(false);
  const [alerts, setAlerts] = useState<ShopFlashSaleAlert[]>([]);
  const [expandedAlertSaleId, setExpandedAlertSaleId] = useState<string | null>(null);
  const [dispatchingAlerts, setDispatchingAlerts] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const [flashSaleSearch, setFlashSaleSearch] = useState('');

  const normalizeSearch = (val: string) =>
    val
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();

  const startAtMs = useMemo(() => fromDatetimeLocalValue(startStr), [startStr]);

  const isNoveltyForFlashSale = (p: ShopProduct) =>
    isProductNewActive(p, Date.now()) || isProductNewActive(p, startAtMs);

  const productsById = useMemo(() => buildCatalogProductMap(products), [products]);

  const filteredProducts = useMemo(() => {
    const q = normalizeSearch(productSearch);
    if (!q) return products;
    return products.filter((p) => {
      const catLabel = SHOP_CATEGORY_LABELS[p.category]?.label || '';
      const variantLabels = (p.variants || [])
        .map((v) => resolveVariantDisplayLabel(v, p, productsById))
        .join(' ');
      const haystack = normalizeSearch(
        [p.name, p.sku || '', p.collectionName || '', p.subCategory || '', catLabel, variantLabels, (p.tags || []).join(' ')].join(' ')
      );
      return haystack.includes(q);
    });
  }, [products, productSearch, productsById]);

  // Discover all existing format-variant labels across catalog for 1-click variant_match targeting (e.g. "Porte-clé")
  const catalogVariantSuggestions = useMemo(() => {
    const counts = new Map<string, { label: string; count: number; inStockCount: number }>();
    for (const p of products) {
      if (!Array.isArray(p.variants)) continue;
      if (getEffectiveVariantMode(p) === 'illustration') {
        const fmtLabel = (p.formatSingular || p.name || '').trim();
        if (fmtLabel && p.variants.length > 0) {
          const key = normalizeSearch(fmtLabel);
          const inStockCount = !isNoveltyForFlashSale(p)
            ? p.variants.filter((v) => !isVariantOutOfStock(v)).length
            : 0;
          const existing = counts.get(key);
          if (existing) {
            existing.count += p.variants.length;
            existing.inStockCount += inStockCount;
          } else {
            counts.set(key, { label: fmtLabel, count: p.variants.length, inStockCount });
          }
        }
        continue;
      }
      for (const v of p.variants) {
        const clean = (v.label || '').trim();
        if (!clean) continue;
        const key = normalizeSearch(clean);
        const existing = counts.get(key);
        const inStock = !isVariantOutOfStock(v) && !isNoveltyForFlashSale(p);
        if (existing) {
          existing.count += 1;
          if (inStock) existing.inStockCount += 1;
        } else {
          counts.set(key, { label: clean, count: 1, inStockCount: inStock ? 1 : 0 });
        }
      }
    }
    return Array.from(counts.values()).sort(
      (a, b) => b.count - a.count || a.label.localeCompare(b.label, 'fr')
    );
  }, [products, startAtMs]);

  const selectedProducts = useMemo(
    () =>
      selectedProductIds
        .map((id) => productsById.get(id))
        .filter((p): p is ShopProduct => Boolean(p)),
    [selectedProductIds, productsById]
  );

  const selectedNoveltyProducts = useMemo(
    () => selectedProducts.filter((p) => isNoveltyForFlashSale(p)),
    [selectedProducts, startAtMs]
  );

  const selectedOutOfStockProducts = useMemo(
    () => selectedProducts.filter((p) => isProductOutOfStock(p)),
    [selectedProducts]
  );

  const selectedOutOfStockVariants = useMemo(() => {
    const out: Array<{ productId: string; productName: string; variantId: string; variantLabel: string }> = [];
    for (const p of selectedProducts) {
      const chosenIds = productVariantSelections[p.id];
      if (!chosenIds || chosenIds.length === 0 || !Array.isArray(p.variants)) continue;
      for (const vid of chosenIds) {
        const v = p.variants.find((x) => x.id === vid);
        if (v && isVariantOutOfStock(v)) {
          out.push({
            productId: p.id,
            productName: p.name,
            variantId: v.id,
            variantLabel: resolveVariantDisplayLabel(v, p, productsById),
          });
        }
      }
    }
    return out;
  }, [selectedProducts, productVariantSelections, productsById]);

  const categoryTargetStats = useMemo(() => {
    if (targetType !== 'categories') {
      return { total: 0, novelties: 0, outOfStock: 0, eligible: 0 };
    }
    const hasCat = selectedCategories.length > 0;
    const hasCustom = selectedCustomCategories.length > 0;
    if (!hasCat && !hasCustom) {
      return { total: 0, novelties: 0, outOfStock: 0, eligible: 0 };
    }
    const matched = products.filter((p) => {
      const catMatch = hasCat && selectedCategories.includes(p.category);
      const effectiveCol = (p.collectionName || p.subCategory || '').trim().toLowerCase();
      const customMatch =
        hasCustom &&
        Boolean(effectiveCol) &&
        selectedCustomCategories.some((c) => c.trim().toLowerCase() === effectiveCol);
      return catMatch || customMatch;
    });
    let novelties = 0;
    let outOfStock = 0;
    let eligible = 0;
    for (const p of matched) {
      const isNov = isNoveltyForFlashSale(p);
      const isOut = isProductOutOfStock(p);
      if (isNov) novelties += 1;
      if (isOut) outOfStock += 1;
      if (!isNov && !isOut) eligible += 1;
    }
    return { total: matched.length, novelties, outOfStock, eligible };
  }, [targetType, selectedCategories, selectedCustomCategories, products, startAtMs]);

  const variantMatchStats = useMemo(() => {
    if (targetType !== 'variant_match' || selectedVariantKeywords.length === 0) {
      return {
        matchedProductsCount: 0,
        eligibleVariantsCount: 0,
        excludedNovelties: 0,
        excludedOutOfStock: 0,
        previewItems: [] as Array<{ productName: string; variantLabels: string[] }>,
      };
    }
    let matchedProductsCount = 0;
    let eligibleVariantsCount = 0;
    let excludedNovelties = 0;
    let excludedOutOfStock = 0;
    const previewItems: Array<{ productName: string; variantLabels: string[] }> = [];

    for (const p of products) {
      if (!Array.isArray(p.variants) || p.variants.length === 0) continue;
      const matchingVars = p.variants.filter((v) =>
        doesVariantMatchKeywords(v, selectedVariantKeywords)
      );
      if (matchingVars.length === 0) continue;

      if (isNoveltyForFlashSale(p)) {
        excludedNovelties += matchingVars.length;
        continue;
      }
      const inStockVars = matchingVars.filter((v) => !isVariantOutOfStock(v));
      excludedOutOfStock += matchingVars.length - inStockVars.length;
      if (inStockVars.length > 0) {
        matchedProductsCount += 1;
        eligibleVariantsCount += inStockVars.length;
        previewItems.push({
          productName: p.name,
          variantLabels: inStockVars.map((v) => resolveVariantDisplayLabel(v, p, productsById)),
        });
      }
    }

    return {
      matchedProductsCount,
      eligibleVariantsCount,
      excludedNovelties,
      excludedOutOfStock,
      previewItems,
    };
  }, [targetType, selectedVariantKeywords, products, startAtMs]);

  const hasIneligibleProductSelections =
    selectedNoveltyProducts.length > 0 ||
    selectedOutOfStockProducts.length > 0 ||
    selectedOutOfStockVariants.length > 0;

  const validationBlocker = useMemo(() => {
    if (targetType === 'products') {
      if (selectedNoveltyProducts.length > 0) {
        const names = selectedNoveltyProducts.map((p) => `« ${p.name} »`).join(', ');
        return `Validation impossible : une nouveauté ne peut pas être mise en promotion (${names}).`;
      }
      if (selectedOutOfStockProducts.length > 0) {
        const names = selectedOutOfStockProducts.map((p) => `« ${p.name} »`).join(', ');
        return `Validation impossible : un produit épuisé ne peut pas être mis en promotion (${names}).`;
      }
      if (selectedOutOfStockVariants.length > 0) {
        const names = selectedOutOfStockVariants
          .map((x) => `« ${x.productName} · ${x.variantLabel} »`)
          .join(', ');
        return `Validation impossible : une déclinaison épuisée ne peut pas être mise en promotion (${names}).`;
      }
      if (selectedProductIds.length === 0) {
        return null;
      }
    } else if (targetType === 'variant_match') {
      if (selectedVariantKeywords.length === 0) {
        return 'Choisis ou saisis au moins un type de déclinaison (ex : Porte-clé) pour programmer cette vente flash.';
      }
      if (variantMatchStats.eligibleVariantsCount === 0) {
        return 'Validation impossible : aucune déclinaison en stock (hors nouveautés) ne correspond à cette sélection.';
      }
    } else {
      if (
        selectedCategories.length === 0 &&
        selectedCustomCategories.length === 0
      ) {
        return 'Sélectionne au moins une catégorie ou une collection pour programmer la vente flash.';
      }
      if (categoryTargetStats.total > 0 && categoryTargetStats.eligible === 0) {
        return 'Validation impossible : aucun produit éligible dans cette sélection (tous sont des nouveautés ou épuisés).';
      }
    }
    return null;
  }, [
    targetType,
    selectedNoveltyProducts,
    selectedOutOfStockProducts,
    selectedOutOfStockVariants,
    selectedProductIds.length,
    selectedVariantKeywords.length,
    variantMatchStats.eligibleVariantsCount,
    selectedCategories.length,
    selectedCustomCategories.length,
    categoryTargetStats,
  ]);

  const filteredFlashSales = useMemo(() => {
    const q = normalizeSearch(flashSaleSearch);
    if (!q) return flashSales;
    return flashSales.filter((fs) => {
      const productNames = (fs.productIds || [])
        .map((id) => productsById.get(id)?.name || '')
        .join(' ');
      const catNames = [
        ...(fs.categories || []).map((c) => SHOP_CATEGORY_LABELS[c]?.label || c),
        ...(fs.customCategories || []),
        ...(fs.subCategories || []),
        ...(fs.variantKeywords || []),
      ].join(' ');
      return normalizeSearch(`${fs.name} ${productNames} ${catNames}`).includes(q);
    });
  }, [flashSales, flashSaleSearch, productsById]);

  const availableCustomCategories = useMemo(() => {
    const set = new Set<string>();
    (settings.customCategories || []).forEach((c) => {
      if (c && c.trim()) set.add(c.trim());
    });
    (settings.customSubCategories || []).forEach((s) => {
      if (s && s.trim()) set.add(s.trim());
    });
    products.forEach((p) => {
      if (p.collectionName && p.collectionName.trim()) set.add(p.collectionName.trim());
      if (p.subCategory && p.subCategory.trim()) set.add(p.subCategory.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [settings.customCategories, settings.customSubCategories, products]);

  useEffect(() => {
    loadFlashSaleAlerts()
      .then((list) => {
        if (Array.isArray(list)) setAlerts(list);
      })
      .catch(() => {});
  }, []);

  const toggleCategory = (cat: ShopCollectionCategory) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const toggleCustomCategory = (catName: string) => {
    setSelectedCustomCategories((prev) =>
      prev.includes(catName) ? prev.filter((c) => c !== catName) : [...prev, catName]
    );
  };

  const toggleProduct = (id: string) => {
    setSelectedProductIds((prev) => {
      const exists = prev.includes(id);
      if (exists) {
        setProductVariantSelections((map) => {
          if (!(id in map)) return map;
          const copy = { ...map };
          delete copy[id];
          return copy;
        });
        return prev.filter((x) => x !== id);
      }
      return [...prev, id];
    });
  };

  const toggleProductVariant = (productId: string, variantId: string) => {
    setProductVariantSelections((prev) => {
      const current = prev[productId] || [];
      const next = current.includes(variantId)
        ? current.filter((x) => x !== variantId)
        : [...current, variantId];
      if (next.length === 0) {
        const copy = { ...prev };
        delete copy[productId];
        return copy;
      }
      return { ...prev, [productId]: next };
    });
  };

  const clearProductVariantSelection = (productId: string) => {
    setProductVariantSelections((prev) => {
      if (!(productId in prev)) return prev;
      const copy = { ...prev };
      delete copy[productId];
      return copy;
    });
  };

  const toggleVariantKeyword = (kw: string) => {
    const clean = kw.trim();
    if (!clean) return;
    const norm = normalizeSearch(clean);
    setSelectedVariantKeywords((prev) => {
      const exists = prev.some((x) => normalizeSearch(x) === norm);
      return exists ? prev.filter((x) => normalizeSearch(x) !== norm) : [...prev, clean];
    });
  };

  const handleAddCustomVariantKeyword = () => {
    const clean = customVariantKeyword.trim();
    if (!clean) return;
    const norm = normalizeSearch(clean);
    setSelectedVariantKeywords((prev) =>
      prev.some((x) => normalizeSearch(x) === norm) ? prev : [...prev, clean]
    );
    setCustomVariantKeyword('');
  };

  const handleRemoveIneligibleSelections = () => {
    const badProductIds = new Set([
      ...selectedNoveltyProducts.map((p) => p.id),
      ...selectedOutOfStockProducts.map((p) => p.id),
    ]);
    setSelectedProductIds((prev) => prev.filter((id) => !badProductIds.has(id)));
    setProductVariantSelections((prev) => {
      const next: Record<string, string[]> = {};
      for (const [pid, vids] of Object.entries(prev) as Array<[string, string[]]>) {
        if (badProductIds.has(pid)) continue;
        const prod = productsById.get(pid);
        if (!prod || !Array.isArray(prod.variants)) continue;
        const cleanVids = (vids || []).filter((vid) => {
          const v = prod.variants?.find((x) => x.id === vid);
          return v && !isVariantOutOfStock(v);
        });
        if (cleanVids.length > 0) next[pid] = cleanVids;
      }
      return next;
    });
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('Indique un nom pour la vente flash.');
      return;
    }
    const startAt = fromDatetimeLocalValue(startStr);
    const endAt = fromDatetimeLocalValue(endStr);
    if (endAt <= startAt) {
      showToast('La date de fin doit être postérieure à la date de début.');
      return;
    }
    if (targetType === 'products') {
      if (selectedProductIds.length === 0) {
        showToast('Sélectionne au moins un produit pour la vente flash.');
        return;
      }
      if (selectedNoveltyProducts.length > 0) {
        showToast(
          'Impossible de valider : une nouveauté ne peut pas être mise en vente flash.'
        );
        return;
      }
      if (selectedOutOfStockProducts.length > 0 || selectedOutOfStockVariants.length > 0) {
        showToast(
          'Impossible de valider : un produit ou une déclinaison épuisé(e) ne peut pas être en promo.'
        );
        return;
      }
    } else if (targetType === 'variant_match') {
      if (selectedVariantKeywords.length === 0 || variantMatchStats.eligibleVariantsCount === 0) {
        showToast('Choisis un type de déclinaison avec au moins un article en stock.');
        return;
      }
    } else {
      if (
        selectedCategories.length === 0 &&
        selectedCustomCategories.length === 0
      ) {
        showToast('Sélectionne au moins une catégorie ou une collection.');
        return;
      }
      if (categoryTargetStats.total > 0 && categoryTargetStats.eligible === 0) {
        showToast(
          'Impossible de valider : aucun produit éligible (nouveautés et produits épuisés exclus).'
        );
        return;
      }
    }
    const numericVal =
      discountType === 'percent'
        ? Math.min(90, Math.max(1, Math.round(Number(discountVal || 10))))
        : Math.max(10, Math.round(parseFloat(discountVal.replace(',', '.') || '1') * 100));

    // Only persist non-empty per-product variant selections for selected products
    const cleanedVariantSelections: Record<string, string[]> = {};
    if (targetType === 'products') {
      for (const pid of selectedProductIds) {
        const vids = productVariantSelections[pid];
        if (vids && vids.length > 0) {
          cleanedVariantSelections[pid] = vids;
        }
      }
    }

    const newSale: ShopFlashSale = {
      id: `flash_${Date.now()}`,
      name: name.trim(),
      targetType,
      categories: targetType === 'categories' ? selectedCategories : undefined,
      customCategories:
        targetType === 'categories' && selectedCustomCategories.length > 0
          ? selectedCustomCategories
          : undefined,
      productIds: targetType === 'products' ? selectedProductIds : undefined,
      productVariantSelections:
        targetType === 'products' && Object.keys(cleanedVariantSelections).length > 0
          ? cleanedVariantSelections
          : undefined,
      variantKeywords:
        targetType === 'variant_match' && selectedVariantKeywords.length > 0
          ? selectedVariantKeywords
          : undefined,
      discountType,
      discountValue: numericVal,
      startAt,
      endAt,
      active: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    setSaving(true);
    try {
      await onSaveSettings({
        ...settings,
        flashSales: [newSale, ...flashSales],
        updatedAt: Date.now(),
      });
      setName('');
      setSelectedCustomCategories([]);
      setSelectedProductIds([]);
      setProductVariantSelections({});
      setSelectedVariantKeywords([]);
      setCustomVariantKeyword('');
      setProductSearch('');
      showToast(`Vente flash « ${newSale.name} » programmée.`);
    } finally {
      setSaving(false);
    }
  };

  const updateFlashSales = async (next: ShopFlashSale[], msg: string) => {
    await onSaveSettings({ ...settings, flashSales: next, updatedAt: Date.now() });
    showToast(msg);
  };

  const handleDispatchNow = async () => {
    setDispatchingAlerts(true);
    try {
      const res = await dispatchDueFlashSaleAlerts();
      const refreshed = await loadFlashSaleAlerts();
      setAlerts(refreshed);
      showToast(
        res.checked > 0
          ? `${res.checked} alerte(s) traitée(s) (${res.sent} e-mail(s) envoyé(s)).`
          : 'Aucune alerte en attente pour une vente flash en cours.'
      );
    } finally {
      setDispatchingAlerts(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* FULL-WIDTH ROW 1: PROGRAMMER UNE VENTE FLASH */}
      <form
        onSubmit={handleCreate}
        className="w-full bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 space-y-5 shadow-2xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Flame className="w-5 h-5 text-[#C83E4D]" />
            <h2 className="font-editorial text-xl font-bold text-[#6E3B63]">
              Programmer une vente flash
            </h2>
          </div>
          {onOpenEmailTemplates && (
            <button
              type="button"
              onClick={() => onOpenEmailTemplates('flash_sale_alert_confirmation')}
              className="px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#21463A] text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 transition-colors"
            >
              <Mail className="w-3.5 h-3.5 text-[#C83E4D]" />
              <span>Modifier les e-mails de vente flash</span>
            </button>
          )}
        </div>

        <div className="p-3 bg-purple-50 border border-purple-200 rounded-xl text-[11px] text-[#532989] leading-relaxed">
          <strong>Règles automatiques :</strong> les produits portant le statut <strong>NOUVEAUTÉ</strong> actif ainsi que les produits ou déclinaisons <strong>ÉPUISÉS</strong> ne peuvent pas être mis en promotion. Le prix barré affiché respecte le prix le plus bas des 30 derniers jours.
        </div>

        {/* Core operation parameters in a wide responsive row */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3.5">
          <label className="block space-y-1 lg:col-span-4">
            <span className="text-xs font-semibold text-[#1E1B18]">Nom de l’opération *</span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex : Vente Flash Porte-clés & Papeterie"
              className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm select-text"
            />
          </label>

          <label className="block space-y-1 lg:col-span-2">
            <span className="text-xs font-semibold text-[#1E1B18]">Type de remise</span>
            <select
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value as 'percent' | 'fixed_cents')}
              className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold h-[38px]"
            >
              <option value="percent">Pourcentage (%)</option>
              <option value="fixed_cents">Montant déduit (€)</option>
            </select>
          </label>

          <label className="block space-y-1 lg:col-span-2">
            <span className="text-xs font-semibold text-[#1E1B18]">
              Valeur ({discountType === 'percent' ? '%' : '€'}) *
            </span>
            <input
              type="text"
              required
              value={discountVal}
              onChange={(e) => setDiscountVal(e.target.value)}
              className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm tabular-nums select-text"
            />
          </label>

          <label className="block space-y-1 lg:col-span-2">
            <span className="text-xs font-semibold text-[#1E1B18]">Début (Europe/Paris)</span>
            <input
              type="datetime-local"
              value={startStr}
              onChange={(e) => setStartStr(e.target.value)}
              className="w-full px-2.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs h-[38px]"
            />
          </label>

          <label className="block space-y-1 lg:col-span-2">
            <span className="text-xs font-semibold text-[#1E1B18]">Fin (Europe/Paris)</span>
            <input
              type="datetime-local"
              value={endStr}
              onChange={(e) => setEndStr(e.target.value)}
              className="w-full px-2.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs h-[38px]"
            />
          </label>
        </div>

        {/* Scope selector: 3 modes */}
        <div className="space-y-3">
          <span className="text-xs font-semibold text-[#1E1B18] block">
            Périmètre de la vente flash
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setTargetType('categories')}
              className={`py-2.5 px-3 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                targetType === 'categories'
                  ? 'bg-[#1E1B18] text-white border-[#1E1B18]'
                  : 'bg-[#FAF7F2] text-[#5C534A] border-[#D6CEC2] hover:bg-white'
              }`}
            >
              Par catégories ou collections
            </button>
            <button
              type="button"
              onClick={() => setTargetType('products')}
              className={`py-2.5 px-3 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                targetType === 'products'
                  ? 'bg-[#1E1B18] text-white border-[#1E1B18]'
                  : 'bg-[#FAF7F2] text-[#5C534A] border-[#D6CEC2] hover:bg-white'
              }`}
            >
              Produits &amp; déclinaisons précises
            </button>
            <button
              type="button"
              onClick={() => setTargetType('variant_match')}
              className={`py-2.5 px-3 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                targetType === 'variant_match'
                  ? 'bg-[#1E1B18] text-white border-[#1E1B18]'
                  : 'bg-[#FAF7F2] text-[#5C534A] border-[#D6CEC2] hover:bg-white'
              }`}
            >
              Par type de déclinaison (ex : Porte-clés)
            </button>
          </div>

          {targetType === 'categories' ? (
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(['collections_actuelles', 'anciennes_collections', 'hors_collections'] as ShopCollectionCategory[]).map(
                  (cat) => (
                    <label
                      key={cat}
                      className="flex items-center gap-2 p-2.5 bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl text-xs font-semibold cursor-pointer hover:bg-white"
                    >
                      <input
                        type="checkbox"
                        checked={selectedCategories.includes(cat)}
                        onChange={() => toggleCategory(cat)}
                        className="rounded text-[#C83E4D]"
                      />
                      <span>{SHOP_CATEGORY_LABELS[cat].label}</span>
                    </label>
                  )
                )}
              </div>
              {availableCustomCategories.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold text-[#992230] uppercase tracking-wider">
                    Collections (boutique, fil d’Ariane &amp; SEO)
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 max-h-40 overflow-y-auto p-1">
                    {availableCustomCategories.map((catName) => (
                      <label
                        key={catName}
                        className="flex items-center gap-2 p-2 bg-[#FFFDF9] border border-[#E6C5C8] rounded-xl text-xs font-semibold cursor-pointer hover:bg-rose-50/40"
                      >
                        <input
                          type="checkbox"
                          checked={selectedCustomCategories.includes(catName)}
                          onChange={() => toggleCustomCategory(catName)}
                          className="rounded text-[#C83E4D]"
                        />
                        <span className="truncate">{catName}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
              {(categoryTargetStats.novelties > 0 || categoryTargetStats.outOfStock > 0) &&
                categoryTargetStats.eligible > 0 && (
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-start gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      Exclusion automatique :{' '}
                      {categoryTargetStats.novelties > 0 &&
                        `${categoryTargetStats.novelties} nouveauté${categoryTargetStats.novelties > 1 ? 's' : ''}`}
                      {categoryTargetStats.novelties > 0 && categoryTargetStats.outOfStock > 0 && ' et '}
                      {categoryTargetStats.outOfStock > 0 &&
                        `${categoryTargetStats.outOfStock} produit${categoryTargetStats.outOfStock > 1 ? 's' : ''} épuisé${categoryTargetStats.outOfStock > 1 ? 's' : ''}`}
                      . <strong>{categoryTargetStats.eligible} produit(s) éligible(s)</strong>.
                    </span>
                  </div>
                )}
            </div>
          ) : targetType === 'variant_match' ? (
            <div className="space-y-3 pt-1">
              <p className="text-xs text-[#5C534A]">
                Applique la vente flash à <strong>toutes les déclinaisons correspondantes</strong> dans le catalogue (par exemple tous les <em>Porte-clés</em> ou tous les <em>Badges</em>). Les nouveautés et déclinaisons épuisées sont automatiquement exclues.
              </p>

              {/* Custom keyword input */}
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={customVariantKeyword}
                  onChange={(e) => setCustomVariantKeyword(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomVariantKeyword();
                    }
                  }}
                  placeholder="Saisir un nom de déclinaison (ex : Porte-clé, Badge, Magnet…)"
                  className="flex-1 px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#21463A] rounded-xl text-xs text-[#1E1B18] select-text outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddCustomVariantKeyword}
                  disabled={!customVariantKeyword.trim()}
                  className="px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#1A382E] disabled:opacity-45 text-white text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-1.5 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Ajouter</span>
                </button>
              </div>

              {/* Selected keywords */}
              {selectedVariantKeywords.length > 0 && (
                <div className="flex flex-wrap gap-1.5 p-2.5 rounded-xl bg-[#FFFDF9] border border-[#E5DDD0]">
                  {selectedVariantKeywords.map((kw) => (
                    <span
                      key={kw}
                      className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-lg text-xs font-bold bg-[#EEF6F3] text-[#21463A] border border-[#CBE0D8]"
                    >
                      <span>{kw}</span>
                      <button
                        type="button"
                        onClick={() => toggleVariantKeyword(kw)}
                        aria-label={`Retirer ${kw}`}
                        className="p-0.5 rounded hover:bg-black/10 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {/* Auto-detected variant labels from catalog */}
              {catalogVariantSuggestions.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold text-[#6E655B] uppercase tracking-wider">
                    Déclinaisons détectées dans ta boutique (clique pour sélectionner)
                  </p>
                  <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto p-2 bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl">
                    {catalogVariantSuggestions.map((sug) => {
                      const active = selectedVariantKeywords.some(
                        (k) => normalizeSearch(k) === normalizeSearch(sug.label)
                      );
                      return (
                        <button
                          key={sug.label}
                          type="button"
                          onClick={() => toggleVariantKeyword(sug.label)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#C83E4D] text-white border-[#C83E4D]'
                              : 'bg-white text-[#1E1B18] border-[#D6CEC2] hover:border-[#21463A]'
                          }`}
                        >
                          {sug.label}{' '}
                          <span className={active ? 'opacity-90' : 'text-[#7D746A]'}>
                            ({sug.inStockCount}/{sug.count})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Live match preview */}
              {selectedVariantKeywords.length > 0 && (
                <div className="p-3 rounded-xl bg-[#EEF6F3] border border-[#CBE0D8] text-xs text-[#21463A] space-y-1.5">
                  <p className="font-bold">
                    {variantMatchStats.eligibleVariantsCount} déclinaison
                    {variantMatchStats.eligibleVariantsCount > 1 ? 's' : ''} éligible
                    {variantMatchStats.eligibleVariantsCount > 1 ? 's' : ''} sur{' '}
                    {variantMatchStats.matchedProductsCount} produit
                    {variantMatchStats.matchedProductsCount > 1 ? 's' : ''}
                    {(variantMatchStats.excludedNovelties > 0 ||
                      variantMatchStats.excludedOutOfStock > 0) && (
                      <span className="font-normal text-[#5C534A]">
                        {' '}
                        (exclu : {variantMatchStats.excludedNovelties} nouveauté(s),{' '}
                        {variantMatchStats.excludedOutOfStock} épuisé(s))
                      </span>
                    )}
                  </p>
                  {variantMatchStats.previewItems.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5 max-h-24 overflow-y-auto">
                      {variantMatchStats.previewItems.slice(0, 18).map((item) => (
                        <span
                          key={item.productName}
                          className="px-2 py-0.5 rounded-md bg-white border border-[#CBE0D8] text-[11px] text-[#1E1B18]"
                        >
                          <strong>{item.productName}</strong> ({item.variantLabels.join(', ')})
                        </span>
                      ))}
                      {variantMatchStats.previewItems.length > 18 && (
                        <span className="text-[11px] font-semibold text-[#5C534A] self-center">
                          + {variantMatchStats.previewItems.length - 18} autre(s)…
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2.5 pt-1">
              {/* Product Search Engine */}
              <div className="relative">
                <Search className="w-4 h-4 text-[#8E8478] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Rechercher un produit ou une déclinaison (nom, collection, SKU, porte-clé…)"
                  className="w-full pl-9 pr-8 py-2 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#21463A] rounded-xl text-xs text-[#1E1B18] select-text outline-none"
                />
                {productSearch && (
                  <button
                    type="button"
                    onClick={() => setProductSearch('')}
                    aria-label="Effacer la recherche"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8E8478] hover:text-[#1E1B18] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#6E655B] px-0.5">
                <span>
                  {filteredProducts.length} / {products.length} produit
                  {products.length > 1 ? 's' : ''}
                </span>
                <span className="font-semibold text-[#1E1B18]">
                  {selectedProductIds.length} sélectionné{selectedProductIds.length > 1 ? 's' : ''}
                </span>
              </div>

              {/* Selected Products + Per-Product Variant Targeting Panel */}
              {selectedProducts.length > 0 && (
                <div className="p-3 rounded-xl bg-[#FFFDF9] border border-[#E5DDD0] space-y-2.5">
                  <p className="text-[11px] font-bold text-[#6E655B] uppercase tracking-wider">
                    Produits sélectionnés · Choisis les déclinaisons à mettre en promo (optionnel)
                  </p>
                  <div className="space-y-2">
                    {selectedProducts.map((p) => {
                      const isNov = isNoveltyForFlashSale(p);
                      const isOut = isProductOutOfStock(p);
                      const isBlocked = isNov || isOut;
                      const chosenVids = productVariantSelections[p.id] || [];
                      const hasVariants = Array.isArray(p.variants) && p.variants.length > 0;
                      return (
                        <div
                          key={p.id}
                          className={`p-2.5 rounded-xl border space-y-2 ${
                            isBlocked
                              ? 'bg-rose-50 border-rose-300'
                              : 'bg-white border-[#E5DDD0]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              {isBlocked && (
                                <AlertTriangle className="w-3.5 h-3.5 text-[#B82E3D] shrink-0" />
                              )}
                              <span className="text-xs font-bold text-[#1E1B18] truncate">
                                {p.name}
                              </span>
                              {isNov && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold shrink-0">
                                  Nouveauté · Promo interdite
                                </span>
                              )}
                              {isOut && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-900 border border-rose-300 text-[10px] font-bold shrink-0">
                                  Épuisé · Promo interdite
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => toggleProduct(p.id)}
                              aria-label={`Retirer ${p.name}`}
                              className="p-1 rounded-lg hover:bg-black/10 text-[#6E655B] cursor-pointer shrink-0"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {hasVariants && !isBlocked && (
                            <div className="flex flex-wrap items-center gap-1.5 pl-1">
                              <button
                                type="button"
                                onClick={() => clearProductVariantSelection(p.id)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                                  chosenVids.length === 0
                                    ? 'bg-[#21463A] text-white border-[#21463A]'
                                    : 'bg-[#FAF7F2] text-[#5C534A] border-[#D6CEC2] hover:bg-white'
                                }`}
                              >
                                Toutes les déclinaisons en stock
                              </button>
                              {p.variants!.map((v) => {
                                const vOut = isVariantOutOfStock(v);
                                const vChecked = chosenVids.includes(v.id);
                                const vLabel = resolveVariantDisplayLabel(v, p, productsById);
                                return (
                                  <button
                                    key={v.id}
                                    type="button"
                                    onClick={() => toggleProductVariant(p.id, v.id)}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                                      vChecked && vOut
                                        ? 'bg-rose-100 text-rose-900 border-rose-400'
                                        : vChecked
                                        ? 'bg-[#C83E4D] text-white border-[#C83E4D]'
                                        : vOut
                                        ? 'bg-stone-100 text-stone-400 border-stone-200 line-through'
                                        : 'bg-white text-[#1E1B18] border-[#D6CEC2] hover:border-[#C83E4D]'
                                    }`}
                                    title={vOut ? 'Déclinaison épuisée : promo interdite' : `${vLabel} (stock : ${v.stock})`}
                                  >
                                    {vLabel} ({formatPriceCents(v.priceCents)})
                                    {vOut ? ' · Épuisé' : ''}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Scrollable 2-column Product Picker */}
              <div className="max-h-64 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-1.5 p-2 bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl">
                {filteredProducts.length === 0 ? (
                  <p className="text-xs text-[#6E655B] text-center py-6 md:col-span-2">
                    Aucun produit ne correspond à « {productSearch} ».
                  </p>
                ) : (
                  filteredProducts.map((p) => {
                    const isSelected = selectedProductIds.includes(p.id);
                    const isNov = isNoveltyForFlashSale(p);
                    const isOut = isProductOutOfStock(p);
                    const isIneligible = isNov || isOut;
                    const thumb = p.images?.[0] || p.imageUrl;
                    return (
                      <label
                        key={p.id}
                        className={`flex items-center justify-between gap-2 p-2 rounded-lg text-xs cursor-pointer transition-colors ${
                          isSelected && isIneligible
                            ? 'bg-rose-50 border border-rose-300'
                            : isOut
                            ? 'bg-stone-100/80 hover:bg-stone-100 border border-stone-200/80 opacity-80'
                            : isNov
                            ? 'bg-amber-50/60 hover:bg-amber-50 border border-amber-200/70'
                            : isSelected
                            ? 'bg-white border border-[#21463A]/40 shadow-2xs'
                            : 'hover:bg-white border border-transparent'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleProduct(p.id)}
                            className="rounded text-[#C83E4D] shrink-0"
                          />
                          {thumb && (
                            <img
                              src={thumb}
                              alt=""
                              className={`w-7 h-7 rounded-md object-cover border border-[#E5DDD0] shrink-0 bg-white ${
                                isOut ? 'grayscale opacity-70' : ''
                              }`}
                            />
                          )}
                          <span className="min-w-0">
                            <span className="block truncate font-semibold text-[#1E1B18]">
                              {p.name}
                            </span>
                            <span className="flex items-center gap-1.5 flex-wrap">
                              {(p.collectionName || p.subCategory) && (
                                <span className="text-[10px] text-[#6E655B] truncate">
                                  {p.collectionName || p.subCategory}
                                </span>
                              )}
                              {Array.isArray(p.variants) && p.variants.length > 0 && (
                                <span className="text-[10px] text-[#21463A] font-semibold">
                                  {p.variants.length} déclinaison{p.variants.length > 1 ? 's' : ''}
                                </span>
                              )}
                              {isNov && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold">
                                  <Sparkles className="w-2.5 h-2.5" />
                                  Nouveauté · Promo interdite
                                </span>
                              )}
                              {isOut && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-rose-100 text-rose-900 border border-rose-300 text-[10px] font-bold">
                                  Épuisé · Promo interdite
                                </span>
                              )}
                            </span>
                          </span>
                        </span>
                        <span className="text-[11px] font-semibold text-[#5C534A] shrink-0 tabular-nums">
                          {formatPriceCents(p.priceCents)}
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {validationBlocker && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-xs text-[#9E2433] space-y-2">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#C83E4D]" />
              <p className="font-semibold leading-snug">{validationBlocker}</p>
            </div>
            {targetType === 'products' && hasIneligibleProductSelections && (
              <button
                type="button"
                onClick={handleRemoveIneligibleSelections}
                className="px-2.5 py-1 rounded-lg bg-white hover:bg-rose-100 border border-rose-300 text-[#9E2433] text-[11px] font-bold cursor-pointer"
              >
                Retirer les éléments non éligibles
              </button>
            )}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={
              saving ||
              Boolean(validationBlocker) ||
              (targetType === 'products' && selectedProductIds.length === 0)
            }
            className={`px-8 py-3 text-white text-sm font-bold rounded-full transition-colors ${
              saving ||
              Boolean(validationBlocker) ||
              (targetType === 'products' && selectedProductIds.length === 0)
                ? 'bg-[#C83E4D]/45 cursor-not-allowed shadow-none'
                : 'bg-[#C83E4D] hover:bg-[#A9313F] cursor-pointer shadow-[0_3px_0_#8B2235]'
            }`}
          >
            {saving ? 'Enregistrement…' : 'Activer la vente flash'}
          </button>
        </div>
      </form>

      {/* FULL-WIDTH ROW 2: VENTES FLASH CONFIGURÉES (UNDERNEATH) */}
      <div className="w-full bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-editorial text-xl font-bold text-[#1E1B18]">
            Ventes flash configurées ({flashSales.length})
          </h2>
          {alerts.some((a) => !a.notifiedAt) && (
            <button
              type="button"
              disabled={dispatchingAlerts}
              onClick={handleDispatchNow}
              className="px-3 py-1.5 rounded-xl bg-[#EEF6F3] hover:bg-[#DCECE5] border border-[#21463A]/30 text-[#21463A] text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{dispatchingAlerts ? 'Envoi…' : 'Vérifier / envoyer les alertes dues'}</span>
            </button>
          )}
        </div>

        {flashSales.length > 0 && (
          <div className="relative">
            <Search className="w-4 h-4 text-[#8E8478] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={flashSaleSearch}
              onChange={(e) => setFlashSaleSearch(e.target.value)}
              placeholder="Rechercher une vente flash par nom, produit, déclinaison ou collection…"
              className="w-full pl-9 pr-8 py-2 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#21463A] rounded-xl text-xs text-[#1E1B18] select-text outline-none"
            />
            {flashSaleSearch && (
              <button
                type="button"
                onClick={() => setFlashSaleSearch('')}
                aria-label="Effacer la recherche"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8E8478] hover:text-[#1E1B18] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {flashSales.length === 0 ? (
          <p className="text-xs text-[#5C534A] py-8 text-center">
            Aucune vente flash programmée pour le moment.
          </p>
        ) : filteredFlashSales.length === 0 ? (
          <p className="text-xs text-[#5C534A] py-8 text-center">
            Aucune vente flash ne correspond à « {flashSaleSearch} ».
          </p>
        ) : (
          <div className="divide-y divide-[#E5DDD0]">
            {filteredFlashSales.map((fs) => {
              const st = getFlashSaleStatus(fs);
              const saleAlerts = alerts.filter((a) => a.flashSaleId === fs.id);
              const isExpanded = expandedAlertSaleId === fs.id;
              const badge =
                st === 'active'
                  ? { label: 'En cours', cls: 'bg-rose-50 text-[#C83E4D] border-rose-200' }
                  : st === 'upcoming'
                  ? { label: 'À venir', cls: 'bg-sky-50 text-sky-800 border-sky-200' }
                  : st === 'cancelled'
                  ? { label: 'Annulée', cls: 'bg-stone-100 text-stone-600 border-stone-200' }
                  : { label: 'Terminée', cls: 'bg-stone-100 text-stone-700 border-stone-200' };

              let targetSummary = '';
              if (fs.targetType === 'categories') {
                targetSummary =
                  Array.from(
                    new Set([
                      ...(fs.categories || []).map((c) => SHOP_CATEGORY_LABELS[c]?.shortLabel || c),
                      ...(fs.customCategories || []),
                      ...(fs.subCategories || []),
                    ])
                  ).join(', ') || 'Toutes les catégories';
              } else if (fs.targetType === 'variant_match') {
                targetSummary = `Toutes les déclinaisons : ${(fs.variantKeywords || []).join(', ')}`;
              } else {
                const count = fs.productIds?.length || 0;
                const detailedNames = (fs.productIds || [])
                  .slice(0, 4)
                  .map((pid) => {
                    const prod = productsById.get(pid);
                    if (!prod) return pid;
                    const vids = fs.productVariantSelections?.[pid];
                    if (vids && vids.length > 0 && Array.isArray(prod.variants)) {
                      const vLabels = vids
                        .map((vid) => prod.variants?.find((x) => x.id === vid)?.label)
                        .filter(Boolean);
                      return `${prod.name} (${vLabels.join(', ')})`;
                    }
                    return prod.name;
                  });
                targetSummary = `${count} produit(s) : ${detailedNames.join(', ')}${
                  count > 4 ? ` +${count - 4}` : ''
                }`;
              }

              return (
                <div key={fs.id} className="py-4 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-editorial font-bold text-base text-[#1E1B18]">
                          {fs.name}
                        </span>
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-lg border ${badge.cls}`}>
                          {badge.label}
                        </span>
                        <span className="text-xs font-bold text-[#C83E4D]">
                          {fs.discountType === 'percent'
                            ? `−${fs.discountValue}%`
                            : `−${formatPriceCents(fs.discountValue)}`}
                        </span>
                      </div>
                      <p className="text-xs text-[#5C534A]">
                        Du {formatParisDateTime(fs.startAt)} au {formatParisDateTime(fs.endAt)}
                      </p>
                      <p className="text-[11px] text-[#5C534A]">
                        Cible : {targetSummary}
                      </p>
                      {saleAlerts.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setExpandedAlertSaleId(isExpanded ? null : fs.id)}
                          className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#21463A] hover:text-[#B82E3D] cursor-pointer pt-0.5"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>
                            {saleAlerts.length} inscrit{saleAlerts.length > 1 ? 's' : ''} à l’alerte e-mail
                          </span>
                          {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {st !== 'cancelled' && st !== 'ended' && (
                        <button
                          type="button"
                          onClick={() =>
                            updateFlashSales(
                              flashSales.map((x) =>
                                x.id === fs.id
                                  ? { ...x, active: false, cancelledAt: Date.now(), updatedAt: Date.now() }
                                  : x
                              ),
                              `Vente flash « ${fs.name} » annulée.`
                            )
                          }
                          className="px-3 py-1.5 text-xs font-bold bg-amber-50 text-amber-900 border border-amber-200 rounded-lg cursor-pointer"
                        >
                          Annuler
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          updateFlashSales(
                            flashSales.filter((x) => x.id !== fs.id),
                            `Vente flash « ${fs.name} » supprimée.`
                          )
                        }
                        className="p-2 text-[#8E8478] hover:text-[#C83E4D] cursor-pointer"
                        aria-label="Supprimer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  {isExpanded && saleAlerts.length > 0 && (
                    <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-1.5">
                      {saleAlerts.map((a) => (
                        <div
                          key={a.id}
                          className="flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <span className="font-semibold text-[#1E1B18]">
                            {a.email}
                            {a.productName ? ` · ${a.productName}` : ''}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                              a.notifiedAt
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}
                          >
                            {a.notifiedAt ? 'Alerte envoyée' : 'En attente du lancement'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 2. CUSTOMERS CRM TAB
// ============================================================================
export const BVCustomersTab: React.FC<{
  customers: ShopCustomerProfile[];
  orders: ShopOrder[];
  newsletterSubscribers: ShopNewsletterSubscriber[];
  reminderLogs?: ShopReminderLog[];
  settings: ShopStoreSettings;
  adminEmail?: string;
  onSaveSettings?: (next: ShopStoreSettings) => Promise<void> | void;
  onSaveReminderLog?: (log: ShopReminderLog) => Promise<void> | void;
  onOpenEmailTemplates?: (key?: ShopEmailTemplateKey) => void;
  onSaveCustomer?: (c: ShopCustomerProfile) => Promise<void> | void;
  onDeleteCustomerData?: (
    email: string,
    profile?: ShopCustomerProfile
  ) => Promise<{ emailSent: boolean; error?: string }>;
  onOpenOrder: (orderId: string) => void;
  onGiftMailClub?: (customer: ShopCustomerProfile) => void;
  showToast: (msg: string) => void;
}> = ({
  customers,
  orders,
  newsletterSubscribers,
  reminderLogs = [],
  settings,
  adminEmail,
  onSaveSettings,
  onSaveReminderLog,
  onOpenEmailTemplates,
  onSaveCustomer,
  onDeleteCustomerData,
  onOpenOrder,
  onGiftMailClub,
  showToast,
}) => {
  const [customersSubTab, setCustomersSubTab] = useState<'directory' | 'inactive_reminders' | 'birthday_emails'>('directory');
  const [search, setSearch] = useState('');
  const [selectedEmail, setSelectedEmail] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState('');

  // Customer edit modal state
  const [editingCustomer, setEditingCustomer] = useState<ShopCustomerProfile | null>(null);
  const [editFirstName, setEditFirstName] = useState('');
  const [editLastName, setEditLastName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editBirthDate, setEditBirthDate] = useState('');
  const [editAddress1, setEditAddress1] = useState('');
  const [editAddress2, setEditAddress2] = useState('');
  const [editPostalCode, setEditPostalCode] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editCountryCode, setEditCountryCode] = useState('FR');
  const [editNewsletter, setEditNewsletter] = useState(false);
  const [editSaving, setEditSaving] = useState(false);

  // Manual loyalty points modal state
  const [pointsModalData, setPointsModalData] = useState<{ email: string; name: string } | null>(null);
  const [pointsToAddStr, setPointsToAddStr] = useState('50');
  const [pointsReason, setPointsReason] = useState('Geste commercial atelier');

  // RGPD customer deletion confirmation modal state
  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState<{
    email: string;
    name: string;
    profile?: ShopCustomerProfile;
  } | null>(null);
  const [deletingCustomerBusy, setDeletingCustomerBusy] = useState(false);

  // Merge explicit customer accounts with guest emails from orders and newsletter
  const directory = useMemo(() => {
    const map = new Map<
      string,
      {
        email: string;
        profile?: ShopCustomerProfile;
        fullName: string;
        phone?: string;
        orders: ShopOrder[];
        realPaidOrders: ShopOrder[];
        realSpentCents: number;
        newsletterSub?: ShopNewsletterSubscriber;
      }
    >();

    for (const c of customers) {
      const em = (c.email || '').trim().toLowerCase();
      if (!em) continue;
      const derivedFullName = (
        c.fullName ||
        `${c.firstName || ''} ${c.lastName || ''}`.trim() ||
        c.shippingAddress?.fullName ||
        ''
      ).trim();
      map.set(em, {
        email: em,
        profile: c,
        fullName: derivedFullName || em,
        phone: c.phone || c.shippingAddress?.phone,
        orders: [],
        realPaidOrders: [],
        realSpentCents: 0,
      });
    }

    for (const o of orders) {
      const em = (o.customer?.email || '').trim().toLowerCase();
      if (!em) continue;
      const entry = map.get(em) || {
        email: em,
        fullName: o.customer?.fullName || em,
        phone: o.customer?.phone,
        orders: [],
        realPaidOrders: [],
        realSpentCents: 0,
      };
      if ((!entry.fullName || entry.fullName === em) && o.customer?.fullName) {
        entry.fullName = o.customer.fullName;
      }
      entry.orders.push(o);
      if (o.paymentStatus === 'PAID' && !o.isTestOrder) {
        entry.realPaidOrders.push(o);
        entry.realSpentCents += o.totalCents || 0;
      }
      if (!entry.phone && o.customer?.phone) entry.phone = o.customer.phone;
      map.set(em, entry);
    }

    for (const sub of newsletterSubscribers) {
      const em = (sub.email || '').trim().toLowerCase();
      if (!em) continue;
      const entry = map.get(em);
      if (entry) {
        entry.newsletterSub = sub;
        if ((!entry.fullName || entry.fullName === em) && sub.firstName) {
          entry.fullName = sub.firstName;
        }
      } else {
        map.set(em, {
          email: em,
          fullName: sub.firstName || em,
          orders: [],
          realPaidOrders: [],
          realSpentCents: 0,
          newsletterSub: sub,
        });
      }
    }

    const q = search.trim().toLowerCase();
    return Array.from(map.values())
      .filter((e) => {
        if (!q) return true;
        return `${e.fullName} ${e.email} ${e.phone || ''}`.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        const aDel = a.profile?.deletionRequested ? 1 : 0;
        const bDel = b.profile?.deletionRequested ? 1 : 0;
        if (bDel !== aDel) return bDel - aDel;
        return b.realSpentCents - a.realSpentCents || b.orders.length - a.orders.length;
      });
  }, [customers, orders, newsletterSubscribers, search]);

  const pendingDeletionEntries = useMemo(
    () => directory.filter((d) => Boolean(d.profile?.deletionRequested)),
    [directory]
  );

  const activeEntry = useMemo(
    () => directory.find((d) => d.email === selectedEmail) || null,
    [directory, selectedEmail]
  );

  const handleSelect = (email: string) => {
    setSelectedEmail(email);
    const found = directory.find((d) => d.email === email);
    setNotesDraft(found?.profile?.adminNotes || '');
  };

  const handleSaveNotes = async () => {
    if (!activeEntry || !onSaveCustomer) return;
    const now = Date.now();
    const parts = activeEntry.fullName.split(' ');
    const base: ShopCustomerProfile = activeEntry.profile || {
      id: `cust_${activeEntry.email.replace(/[^a-z0-9]/gi, '_')}`,
      firstName: parts[0] || activeEntry.fullName,
      lastName: parts.slice(1).join(' '),
      email: activeEntry.email,
      phone: activeEntry.phone,
      newsletterSubscribed: activeEntry.newsletterSub?.status === 'subscribed',
      createdAt: now,
      updatedAt: now,
    };
    await onSaveCustomer({ ...base, adminNotes: notesDraft.trim(), updatedAt: now });
    showToast('Notes client enregistrées.');
  };

  const handleOpenEditCustomer = () => {
    if (!activeEntry) return;
    const p = activeEntry.profile;
    const rawParts = activeEntry.fullName !== activeEntry.email ? activeEntry.fullName.split(' ') : [];
    const addr = p?.shippingAddress || p?.savedAddresses?.[0] || activeEntry.orders.find((o) => o.shippingAddress?.addressLine1)?.shippingAddress;

    setEditFirstName(p?.firstName || rawParts[0] || '');
    setEditLastName(p?.lastName || rawParts.slice(1).join(' ') || '');
    setEditPhone(p?.phone || addr?.phone || activeEntry.phone || '');
    setEditBirthDate(p?.birthDate || '');
    setEditAddress1(addr?.addressLine1 || '');
    setEditAddress2(addr?.addressLine2 || '');
    setEditPostalCode(addr?.postalCode || '');
    setEditCity(addr?.city || '');
    setEditCountryCode(addr?.countryCode || 'FR');
    setEditNewsletter(Boolean(p?.newsletterSubscribed || p?.newsletterOptIn || activeEntry.newsletterSub?.status === 'subscribed'));
    setEditingCustomer(
      p || {
        id: `cust_${activeEntry.email.replace(/[^a-z0-9]/gi, '_')}`,
        email: activeEntry.email,
        firstName: '',
        lastName: '',
        newsletterSubscribed: false,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }
    );
  };

  const handleSaveEditCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCustomer || !onSaveCustomer) return;
    setEditSaving(true);
    const now = Date.now();
    const cleanFull = `${editFirstName.trim()} ${editLastName.trim()}`.trim() || editingCustomer.email;
    const updatedAddr = {
      fullName: cleanFull,
      phone: editPhone.trim(),
      addressLine1: editAddress1.trim(),
      addressLine2: editAddress2.trim() || undefined,
      postalCode: editPostalCode.trim(),
      city: editCity.trim(),
      countryCode: editCountryCode as any,
    };

    const updatedProfile: ShopCustomerProfile = {
      ...editingCustomer,
      firstName: editFirstName.trim(),
      lastName: editLastName.trim(),
      fullName: cleanFull,
      phone: editPhone.trim(),
      birthDate: editBirthDate.trim(),
      shippingAddress: updatedAddr.addressLine1 ? updatedAddr : undefined,
      savedAddresses: updatedAddr.addressLine1
        ? [
            {
              id: editingCustomer.savedAddresses?.[0]?.id || `addr_${now}`,
              label: 'Adresse principale',
              ...updatedAddr,
              isDefault: true,
            },
          ]
        : editingCustomer.savedAddresses || [],
      newsletterSubscribed: editNewsletter,
      newsletterOptIn: editNewsletter,
      ...(editNewsletter
        ? { newsletterConsentAt: editingCustomer.newsletterConsentAt || now, newsletterSource: 'admin_edit' }
        : {}),
      updatedAt: now,
    };

    await onSaveCustomer(updatedProfile);
    setEditSaving(false);
    setEditingCustomer(null);
    showToast('Fiche client et adresse enregistrées avec succès.');
  };

  const handleToggleNewsletter = async () => {
    if (!activeEntry || !onSaveCustomer) return;
    const currentSub = Boolean(
      activeEntry.newsletterSub?.status === 'subscribed' ||
        activeEntry.profile?.newsletterSubscribed ||
        activeEntry.profile?.newsletterOptIn
    );
    const nextSub = !currentSub;
    const now = Date.now();
    const p = activeEntry.profile || {
      id: `cust_${activeEntry.email.replace(/[^a-z0-9]/gi, '_')}`,
      email: activeEntry.email,
      firstName: activeEntry.fullName.split(' ')[0] || '',
      lastName: activeEntry.fullName.split(' ').slice(1).join(' ') || '',
      fullName: activeEntry.fullName,
      phone: activeEntry.phone,
      newsletterSubscribed: nextSub,
      createdAt: now,
      updatedAt: now,
    };

    await onSaveCustomer({
      ...p,
      newsletterSubscribed: nextSub,
      newsletterOptIn: nextSub,
      newsletterConsentAt: nextSub ? now : p.newsletterConsentAt,
      newsletterSource: nextSub ? 'admin_consent' : p.newsletterSource,
      updatedAt: now,
    });
    showToast(nextSub ? 'Client inscrit à la newsletter.' : 'Client désinscrit de la newsletter.');
  };

  const handleAddPointsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pointsModalData) return;
    const val = parseInt(pointsToAddStr, 10);
    if (isNaN(val) || val === 0) return;
    addLoyaltyPoints(
      pointsModalData.email,
      val,
      'manual_adjustment',
      pointsReason.trim() || 'Geste commercial atelier',
      pointsModalData.name
    );
    setPointsModalData(null);
    showToast(`${val > 0 ? `+${val}` : val} points crédités à ${pointsModalData.name || pointsModalData.email}.`);
  };

  const handleExportCustomers = () => {
    const header = 'EMAIL;NOM;TELEPHONE;COMMANDES_REELLES;TOTAL_REEL_EUR;NEWSLETTER;ADRESSE_LIVRAISON';
    const rows = directory.map((d) => {
      const addr = d.profile?.shippingAddress || d.profile?.savedAddresses?.[0];
      const addrStr = addr
        ? `"${addr.addressLine1} ${addr.postalCode} ${addr.city} (${addr.countryCode})"`
        : '""';
      return [
        d.email,
        `"${d.fullName.replace(/"/g, '""')}"`,
        d.phone || '',
        d.realPaidOrders.length,
        (d.realSpentCents / 100).toFixed(2).replace('.', ','),
        d.newsletterSub?.status === 'subscribed' || d.profile?.newsletterSubscribed ? 'OUI' : 'NON',
        addrStr,
      ].join(';');
    });
    downloadCsvFile(`clients-sticky-kawaii-${new Date().toISOString().slice(0, 10)}.csv`, [header, ...rows].join('\n'));
  };

  const handleConfirmDeleteCustomer = async () => {
    if (!confirmDeleteTarget || !onDeleteCustomerData) return;
    setDeletingCustomerBusy(true);
    try {
      const res = await onDeleteCustomerData(
        confirmDeleteTarget.email,
        confirmDeleteTarget.profile
      );
      if (res.error) {
        showToast(`Erreur : ${res.error}`);
      } else {
        showToast(
          res.emailSent
            ? `Compte & données de ${confirmDeleteTarget.email} supprimés — e-mail de confirmation envoyé.`
            : `Compte & données de ${confirmDeleteTarget.email} supprimés.`
        );
        if (selectedEmail === confirmDeleteTarget.email) {
          setSelectedEmail(null);
        }
        setConfirmDeleteTarget(null);
      }
    } finally {
      setDeletingCustomerBusy(false);
    }
  };

  const inactiveSteps = (settings.inactiveCustomerReminderSettings?.steps || []).filter(
    (s) => s && s.enabled !== false
  );
  const inactiveAutoEnabled = Boolean(settings.inactiveCustomerReminderSettings?.enabled);
  const inactiveDaysLabel =
    inactiveSteps.length > 0
      ? Math.min(...inactiveSteps.map((s) => Math.max(7, Number(s.inactivityDays) || 60)))
      : settings.inactiveCustomerReminderSettings?.inactivityDays || 60;
  const inactiveStepsCount =
    inactiveSteps.length || (settings.inactiveCustomerReminderSettings?.steps?.length ? 0 : 1);
  const birthdayAutoEnabled = Boolean(settings.birthdayEmailSettings?.enabled);

  return (
    <div className="space-y-4">
      {/* Sub-navigation: Directory vs Inactive Reminders vs Birthday Emails */}
      <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-3.5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1.5 bg-[#FAF7F2] p-1 rounded-2xl border border-[#E5DDD0]">
          <button
            type="button"
            onClick={() => setCustomersSubTab('directory')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-2 ${
              customersSubTab === 'directory'
                ? 'bg-[#1E1B18] text-white shadow-xs'
                : 'text-[#5C534A] hover:text-[#1E1B18]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Annuaire clients</span>
            <span className="tabular-nums opacity-80">({directory.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setCustomersSubTab('inactive_reminders')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-2 ${
              customersSubTab === 'inactive_reminders'
                ? 'bg-[#C83E4D] text-white shadow-xs'
                : 'text-[#5C534A] hover:text-[#1E1B18]'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Relances sans commande</span>
          </button>
          <button
            type="button"
            onClick={() => setCustomersSubTab('birthday_emails')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-2 ${
              customersSubTab === 'birthday_emails'
                ? 'bg-[#21463A] text-white shadow-xs'
                : 'text-[#5C534A] hover:text-[#1E1B18]'
            }`}
          >
            <Gift className="w-3.5 h-3.5" />
            <span>Mails d’anniversaire</span>
          </button>
        </div>

        <p className="text-[11px] text-[#6B5F52] tabular-nums pr-1">
          {customersSubTab === 'birthday_emails'
            ? birthdayAutoEnabled
              ? `Mail anniversaire auto actif${settings.birthdayEmailSettings?.promoCode ? ` · Code ${settings.birthdayEmailSettings.promoCode}` : ''}`
              : 'Mail anniversaire auto en pause'
            : inactiveAutoEnabled
            ? `${inactiveStepsCount} relance${inactiveStepsCount > 1 ? 's' : ''} auto active${inactiveStepsCount > 1 ? 's' : ''} (dès ${inactiveDaysLabel} j)`
            : `Relances auto en pause (${inactiveStepsCount || 1} configurée${(inactiveStepsCount || 1) > 1 ? 's' : ''})`}
        </p>
      </div>

      {customersSubTab === 'inactive_reminders' && onSaveSettings ? (
        <ShopBVInactiveRemindersPanel
          customers={customers}
          orders={orders}
          newsletterSubscribers={newsletterSubscribers}
          reminderLogs={reminderLogs}
          settings={settings}
          adminEmail={adminEmail}
          onSaveSettings={onSaveSettings}
          onSaveReminderLog={onSaveReminderLog}
          onOpenEmailTemplates={onOpenEmailTemplates}
          showToast={showToast}
        />
      ) : customersSubTab === 'birthday_emails' && onSaveSettings ? (
        <ShopBVBirthdayEmailsPanel
          customers={customers}
          newsletterSubscribers={newsletterSubscribers}
          reminderLogs={reminderLogs}
          settings={settings}
          adminEmail={adminEmail}
          onSaveSettings={onSaveSettings}
          onSaveReminderLog={onSaveReminderLog}
          onOpenEmailTemplates={onOpenEmailTemplates}
          showToast={showToast}
        />
      ) : (
        <>
      {/* Pending RGPD Deletion Alert Banner */}
      {pendingDeletionEntries.length > 0 && (
        <div className="bg-rose-50 border-2 border-rose-300 rounded-[22px] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
            <div className="text-xs text-rose-950 space-y-0.5">
              <p className="font-bold">
                {pendingDeletionEntries.length} demande
                {pendingDeletionEntries.length > 1 ? 's' : ''} de suppression de compte RGPD en attente
              </p>
              <p className="text-rose-900">
                Clique sur un dossier épinglé en haut de la liste pour supprimer les données et déclencher automatiquement l’e-mail de confirmation client.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleSelect(pendingDeletionEntries[0].email)}
            className="px-4 py-2 rounded-full bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold cursor-pointer shrink-0"
          >
            Ouvrir la 1re demande
          </button>
        </div>
      )}

      {/* Search and export bar */}
      <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="w-4 h-4 text-[#8E8478] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par prénom, nom, e-mail, téléphone..."
            className="w-full pl-9 pr-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
          />
        </div>
        <button
          type="button"
          onClick={handleExportCustomers}
          disabled={directory.length === 0}
          className="px-4 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Exporter CSV ({directory.length})</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Directory left list */}
        <div className="lg:col-span-5 bg-white border border-[#E5DDD0] rounded-[24px] divide-y divide-[#E5DDD0] overflow-hidden shadow-2xs">
          {directory.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#5C534A]">
              <Users className="w-7 h-7 text-[#8E8478] mx-auto mb-2" />
              Aucun client enregistré pour l’instant.
            </div>
          ) : (
            directory.map((d) => {
              const isSub = Boolean(
                d.newsletterSub?.status === 'subscribed' ||
                  d.profile?.newsletterSubscribed ||
                  d.profile?.newsletterOptIn
              );
              return (
                <button
                  key={d.email}
                  type="button"
                  onClick={() => handleSelect(d.email)}
                  className={`w-full p-4 text-left transition-colors cursor-pointer space-y-1 ${
                    selectedEmail === d.email ? 'bg-[#FFF7F5] border-l-4 border-l-[#C83E4D]' : 'hover:bg-[#FAF7F2]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-[#1E1B18] truncate">
                      {d.fullName !== d.email ? d.fullName : d.email.split('@')[0]}
                    </span>
                    <span className="font-editorial font-bold text-sm text-[#C83E4D] tabular-nums">
                      {formatPriceCents(d.realSpentCents)}
                    </span>
                  </div>
                  <p className="text-xs text-[#5C534A] truncate">{d.email}</p>
                  <div className="flex items-center gap-2 text-[11px] text-[#8E8478] flex-wrap">
                    <span>{d.realPaidOrders.length} commande(s) réglée(s)</span>
                    {d.profile?.deletionRequested && (
                      <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300 font-bold text-[10px]">
                        ⚠️ Suppression demandée
                      </span>
                    )}
                    {isSub && (
                      <span className="text-emerald-700 font-semibold inline-flex items-center gap-0.5">
                        · 🟢 Newsletter
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Customer detail card on right */}
        <div className="lg:col-span-7 bg-white border border-[#E5DDD0] rounded-[24px] p-6 shadow-2xs">
          {!activeEntry ? (
            <div className="py-12 text-center text-xs text-[#5C534A] space-y-2">
              <User className="w-8 h-8 text-[#8E8478] mx-auto" />
              <p>Sélectionne un client dans la liste pour consulter sa fiche complète.</p>
            </div>
          ) : (() => {
            const profile = activeEntry.profile;
            const derivedName = (
              profile?.fullName ||
              `${profile?.firstName || ''} ${profile?.lastName || ''}`.trim() ||
              (activeEntry.fullName !== activeEntry.email ? activeEntry.fullName : '')
            ).trim();
            const displayName = derivedName || activeEntry.email;
            const isNewsletterSubscribed = Boolean(
              activeEntry.newsletterSub?.status === 'subscribed' ||
                profile?.newsletterSubscribed ||
                profile?.newsletterOptIn
            );
            const consentDate = activeEntry.newsletterSub?.consentedAt || profile?.newsletterConsentAt;
            const consentSource = activeEntry.newsletterSub?.source || profile?.newsletterSource || 'compte client';
            const resolvedShipping =
              profile?.shippingAddress ||
              profile?.savedAddresses?.[0] ||
              activeEntry.orders.find((o) => o.shippingAddress?.addressLine1)?.shippingAddress ||
              activeEntry.orders.find((o) => o.customer?.addressLine1)?.customer;
            const resolvedPhone = activeEntry.phone || resolvedShipping?.phone || profile?.phone;
            const loyaltyAcc = getOrCreateLoyaltyAccount(activeEntry.email, displayName);

            return (
              <div className="space-y-5">
                {/* 1. Header with large First & Last Name */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5DDD0] pb-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-editorial text-2xl sm:text-3xl font-bold text-[#1E1B18]">
                        {displayName !== activeEntry.email ? (
                          displayName
                        ) : (
                          <span className="text-[#8E8478] italic">Nom non renseigné ({activeEntry.email})</span>
                        )}
                      </h3>
                      {isNewsletterSubscribed ? (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Inscrit(e) Newsletter</span>
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-stone-100 text-stone-600 border border-stone-200">
                          Non inscrit newsletter
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#5C534A] select-text">
                      <span className="font-semibold text-[#1E1B18]">{activeEntry.email}</span>
                      {resolvedPhone ? ` · ${resolvedPhone}` : ''}
                      {profile?.birthDate && /^\d{4}-\d{2}-\d{2}$/.test(profile.birthDate.trim())
                        ? (() => {
                            const d = new Date(`${profile.birthDate.trim()}T12:00:00Z`);
                            if (Number.isNaN(d.getTime())) return '';
                            return ` · Anniversaire : ${new Intl.DateTimeFormat('fr-FR', {
                              day: 'numeric',
                              month: 'long',
                              year: 'numeric',
                            }).format(d)}`;
                          })()
                        : ''}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={handleOpenEditCustomer}
                        className="text-xs font-bold text-[#C83E4D] hover:underline cursor-pointer inline-flex items-center gap-1"
                      >
                        <Edit className="w-3.5 h-3.5" />
                        <span>Modifier les coordonnées client</span>
                      </button>
                      {onGiftMailClub && (
                        <button
                          type="button"
                          onClick={() => {
                            const nameParts = (displayName !== activeEntry.email ? displayName : '').split(/\s+/).filter(Boolean);
                            const synthCustomer: ShopCustomerProfile = profile || {
                              id: `cust_${activeEntry.email.replace(/[^a-z0-9]/g, '_')}`,
                              email: activeEntry.email,
                              firstName: nameParts[0] || activeEntry.email.split('@')[0],
                              lastName: nameParts.slice(1).join(' '),
                              fullName: displayName !== activeEntry.email ? displayName : activeEntry.email.split('@')[0],
                              phone: resolvedPhone || undefined,
                              shippingAddress: resolvedShipping
                                ? {
                                    fullName: resolvedShipping.fullName || displayName,
                                    phone: resolvedShipping.phone || resolvedPhone || undefined,
                                    addressLine1: resolvedShipping.addressLine1 || '',
                                    addressLine2: resolvedShipping.addressLine2 || undefined,
                                    postalCode: resolvedShipping.postalCode || '',
                                    city: resolvedShipping.city || '',
                                    countryCode: resolvedShipping.countryCode || 'FR',
                                  }
                                : undefined,
                              newsletterSubscribed: isNewsletterSubscribed,
                              createdAt: Date.now(),
                              updatedAt: Date.now(),
                            };
                            onGiftMailClub(synthCustomer);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#EEF6F3] hover:bg-[#DFECE8] border border-[#C6DAD2] text-xs font-bold text-[#21463A] cursor-pointer inline-flex items-center gap-1"
                        >
                          <Gift className="w-3.5 h-3.5 text-[#B82E3D]" />
                          <span>Offrir le Mail Club</span>
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] font-semibold text-[#5C534A]">Total réel encaissé</p>
                    <p className="font-editorial text-2xl font-bold text-[#C83E4D] tabular-nums">
                      {formatPriceCents(activeEntry.realSpentCents)}
                    </p>
                    <p className="text-[10px] text-[#8E8478]">{activeEntry.realPaidOrders.length} commande(s) réglée(s)</p>
                  </div>
                </div>

                {/* RGPD DELETION REQUEST BANNER IF REQUESTED */}
                {profile?.deletionRequested && onDeleteCustomerData && (
                  <div className="p-4 rounded-2xl bg-rose-50 border-2 border-rose-300 space-y-3">
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
                      <div className="space-y-1 text-xs text-rose-950">
                        <p className="font-bold text-sm">
                          Demande RGPD de suppression de compte reçue
                          {profile.deletionRequestedAt
                            ? ` le ${formatParisDateTime(profile.deletionRequestedAt)}`
                            : ''}
                        </p>
                        {profile.deletionReason && (
                          <p className="text-rose-900 italic">
                            Motif indiqué par le client : « {profile.deletionReason} »
                          </p>
                        )}
                        <p className="text-[11px] text-rose-800 leading-relaxed">
                          Cliquer ci-dessous supprimera la fiche client, les adresses enregistrées, l’inscription newsletter, le compte fidélité et les paniers abandonnés associés à <strong>{activeEntry.email}</strong>, puis enverra automatiquement l’e-mail paramétrable « RGPD · Confirmation de suppression de compte » au client. Les factures comptables restent légalement archivées.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDeleteTarget({
                          email: activeEntry.email,
                          name: displayName,
                          profile,
                        })
                      }
                      className="px-4 py-2.5 rounded-full bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-2 shadow-sm"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Supprimer le compte &amp; envoyer l’e-mail de confirmation</span>
                    </button>
                  </div>
                )}

                {/* 2. Delivery Address Box */}
                <div className="p-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Truck className="w-4 h-4 text-[#C83E4D]" />
                      <h4 className="text-xs font-bold text-[#1E1B18] uppercase tracking-wider">
                        Adresse de livraison enregistrée
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={handleOpenEditCustomer}
                      className="text-xs font-bold text-[#C83E4D] hover:underline cursor-pointer"
                    >
                      {resolvedShipping ? 'Modifier l’adresse' : '+ Renseigner une adresse'}
                    </button>
                  </div>
                  {resolvedShipping ? (
                    <div className="p-3 bg-white border border-[#E5DDD0] rounded-xl text-xs space-y-1 select-text">
                      <p className="font-bold text-[#1E1B18]">{resolvedShipping.fullName || displayName}</p>
                      <p className="text-[#5C534A]">{resolvedShipping.addressLine1}</p>
                      {resolvedShipping.addressLine2 && <p className="text-[#5C534A]">{resolvedShipping.addressLine2}</p>}
                      <p className="font-semibold text-[#1E1B18]">
                        {resolvedShipping.postalCode} {resolvedShipping.city} ({resolvedShipping.countryCode || 'FR'})
                      </p>
                      {(resolvedShipping.phone || resolvedPhone) && (
                        <p className="text-[#8E8478] pt-0.5">
                          Téléphone transporteur :{' '}
                          <strong className="text-[#1E1B18]">{resolvedShipping.phone || resolvedPhone}</strong>
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="p-3 bg-white/70 border border-dashed border-[#D6CEC2] rounded-xl text-xs text-[#8E8478] text-center">
                      Aucune adresse de livraison renseignée pour ce client.
                    </div>
                  )}
                </div>

                {/* 3. Newsletter Status Box */}
                <div className="p-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isNewsletterSubscribed ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-600'
                      }`}
                    >
                      <Mail className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-[#1E1B18]">
                        Statut Newsletter :{' '}
                        <span className={isNewsletterSubscribed ? 'text-emerald-700 font-extrabold' : 'text-stone-600'}>
                          {isNewsletterSubscribed ? 'Inscrit(e) actif' : 'Non inscrit(e)'}
                        </span>
                      </p>
                      <p className="text-[11px] text-[#5C534A]">
                        {isNewsletterSubscribed
                          ? `Consentement RGPD validé${
                              consentDate ? ` le ${new Date(consentDate).toLocaleDateString('fr-FR')}` : ''
                            } (Source : ${consentSource})`
                          : 'Ce client ne reçoit pas les courriers promotionnels de la boutique.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleNewsletter}
                    className="px-3.5 py-1.5 rounded-xl border border-[#D6CEC2] bg-white hover:bg-[#FAF7F2] text-xs font-semibold text-[#1E1B18] cursor-pointer"
                  >
                    {isNewsletterSubscribed ? 'Désinscrire' : 'Inscrire (accord client)'}
                  </button>
                </div>

                {/* 4. Programme de fidélité Clients Box */}
                <div className="p-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-600" />
                      <h4 className="text-xs font-bold text-[#1E1B18] uppercase tracking-wider">
                        Programme de Fidélité
                      </h4>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300">
                        Palier {loyaltyAcc.tier || 'Curieux'}
                      </span>
                      <span className="font-editorial text-base font-bold text-[#C83E4D]">
                        {loyaltyAcc.points || 0} pts disponibles
                      </span>
                    </div>
                  </div>
                  <div className="p-3 bg-white border border-[#E5DDD0] rounded-xl flex items-center justify-between text-xs">
                    <span className="text-[#5C534A]">
                      Total points gagnés à vie : <strong className="text-[#1E1B18]">{loyaltyAcc.totalPointsEarned || 0} pts</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setPointsModalData({ email: activeEntry.email, name: displayName })}
                      className="text-xs font-bold text-[#C83E4D] hover:underline cursor-pointer"
                    >
                      + Créditer des points manuels
                    </button>
                  </div>
                </div>

                {/* 5. Personalized promo codes */}
                {(() => {
                  const assigned = (settings.promoCodes || []).filter(
                    (p) => p.assignedCustomerEmail?.trim().toLowerCase() === activeEntry.email
                  );
                  if (assigned.length === 0) return null;
                  return (
                    <div className="p-3.5 bg-purple-50 border border-purple-200 rounded-2xl text-xs space-y-1">
                      <p className="font-bold text-[#532989]">Codes promo personnels attribués</p>
                      <div className="flex flex-wrap gap-2">
                        {assigned.map((p) => (
                          <span
                            key={p.id}
                            className="font-postal-mono font-bold bg-white px-2.5 py-1 rounded-lg border border-purple-200 text-[#1E1B18]"
                          >
                            {p.code} ({p.discountType === 'percent' ? `-${p.value}%` : `-${formatPriceCents(p.value)}`})
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* 6. Orders list */}
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-[#1E1B18]">
                    Historique des commandes ({activeEntry.orders.length}) — clique sur le numéro pour ouvrir
                  </h4>
                  {activeEntry.orders.length === 0 ? (
                    <p className="text-xs text-[#5C534A]">Aucune commande associée.</p>
                  ) : (
                    <div className="divide-y divide-[#E5DDD0] border border-[#E5DDD0] rounded-2xl overflow-hidden">
                      {activeEntry.orders.map((ord) => (
                        <div key={ord.id} className="p-3 bg-[#FAF7F2] flex items-center justify-between gap-3 text-xs">
                          <div className="flex items-center gap-2 flex-wrap">
                            <button
                              type="button"
                              onClick={() => onOpenOrder(ord.id)}
                              className="font-postal-mono font-bold text-[#C83E4D] hover:underline cursor-pointer"
                            >
                              {ord.orderNumber}
                            </button>
                            {ord.isTestOrder && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900">
                                TEST
                              </span>
                            )}
                            <span className="text-[#5C534A]">
                              {new Date(ord.createdAt).toLocaleDateString('fr-FR')}
                            </span>
                          </div>
                          <span className="font-bold text-[#1E1B18] tabular-nums">
                            {formatPriceCents(ord.totalCents, ord.currency)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 7. Admin Notes */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-[#1E1B18]">
                    Notes privées atelier (jamais visibles par le client)
                  </label>
                  <textarea
                    rows={3}
                    value={notesDraft}
                    onChange={(e) => setNotesDraft(e.target.value)}
                    placeholder="Préférences, geste commercial, historique SAV..."
                    className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
                  />
                  <button
                    type="button"
                    onClick={handleSaveNotes}
                    className="px-4 py-2 bg-[#1E1B18] hover:bg-[#3A342E] text-white text-xs font-bold rounded-full cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Enregistrer la note client</span>
                  </button>
                </div>

                {/* 8. RGPD Manual Erasure Zone (when not already showing top alert banner) */}
                {!profile?.deletionRequested && onDeleteCustomerData && (
                  <div className="pt-4 border-t border-[#E5DDD0] flex flex-wrap items-center justify-between gap-3">
                    <div className="text-[11px] text-[#5C534A]">
                      <p className="font-bold text-[#1E1B18]">Droit à l’effacement (RGPD)</p>
                      <p>Supprimer définitivement ce compte &amp; prévenir le client par e-mail.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDeleteTarget({
                          email: activeEntry.email,
                          name: displayName,
                          profile,
                        })
                      }
                      className="px-3.5 py-2 rounded-full border border-rose-300 bg-white hover:bg-rose-50 text-rose-700 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Supprimer le compte (RGPD)</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      </div>

      {/* MODAL: CONFIRM RGPD CUSTOMER DELETION */}
      {confirmDeleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white border-2 border-rose-200 rounded-[28px] p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="font-editorial text-xl font-bold text-[#1E1B18]">
                  Confirmer la suppression RGPD ?
                </h3>
                <p className="text-xs text-[#5C534A] leading-relaxed">
                  Tu es sur le point de supprimer définitivement les données personnelles de{' '}
                  <strong className="text-[#1E1B18]">{confirmDeleteTarget.name}</strong> (
                  <span className="font-mono">{confirmDeleteTarget.email}</span>).
                </p>
              </div>
            </div>
            <ul className="text-xs text-[#5C534A] bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl p-3.5 space-y-1 list-disc pl-6">
              <li>Suppression de la fiche client, des adresses et des préférences</li>
              <li>Désinscription &amp; effacement de la liste newsletter</li>
              <li>Effacement du compte fidélité et des paniers abandonnés</li>
              <li>Envoi automatique de l’e-mail de confirmation au client (modifiable dans BV → E-mails)</li>
            </ul>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingCustomerBusy}
                onClick={() => setConfirmDeleteTarget(null)}
                className="px-4 py-2 rounded-full border border-[#D6CEC2] bg-white text-xs font-bold text-[#5C534A] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={deletingCustomerBusy}
                onClick={handleConfirmDeleteCustomer}
                className="px-5 py-2 rounded-full bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>
                  {deletingCustomerBusy
                    ? 'Suppression & envoi…'
                    : 'Oui, supprimer & envoyer l’e-mail'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: EDIT CUSTOMER COORDONNÉES & ADRESSE */}
      {editingCustomer && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEditCustomer}
            className="w-full max-w-lg bg-white border border-[#E5DDD0] rounded-[28px] p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-[#E5DDD0] pb-3">
              <h3 className="font-editorial text-xl font-bold text-[#1E1B18]">
                Modifier la fiche client
              </h3>
              <button
                type="button"
                onClick={() => setEditingCustomer(null)}
                className="p-1 rounded-lg hover:bg-stone-100 text-[#5C534A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <p className="text-[#5C534A] font-semibold">Identifiant e-mail : <strong className="text-[#1E1B18]">{editingCustomer.email}</strong></p>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-semibold text-[#1E1B18]">Prénom</span>
                  <input
                    type="text"
                    value={editFirstName}
                    onChange={(e) => setEditFirstName(e.target.value)}
                    placeholder="Karine"
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-[#1E1B18]">Nom</span>
                  <input
                    type="text"
                    value={editLastName}
                    onChange={(e) => setEditLastName(e.target.value)}
                    placeholder="Merlier"
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-semibold text-[#1E1B18]">Téléphone portable</span>
                  <input
                    type="tel"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    placeholder="06 01 97 46 88"
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-[#1E1B18]">Date d’anniversaire</span>
                  <input
                    type="date"
                    value={editBirthDate}
                    max={new Date().toISOString().slice(0, 10)}
                    onChange={(e) => setEditBirthDate(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl tabular-nums"
                  />
                </label>
              </div>

              <div className="pt-2 border-t border-[#E5DDD0] space-y-2">
                <p className="font-bold text-[#6E3B63] uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-[#C83E4D]" />
                  <span>Adresse de livraison</span>
                </p>
                <label className="block space-y-1">
                  <span className="font-semibold text-[#1E1B18]">Numéro et voie</span>
                  <input
                    type="text"
                    value={editAddress1}
                    onChange={(e) => setEditAddress1(e.target.value)}
                    placeholder="91 boulevard de l'égalité"
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-[#1E1B18]">Complément d'adresse</span>
                  <input
                    type="text"
                    value={editAddress2}
                    onChange={(e) => setEditAddress2(e.target.value)}
                    placeholder="Bâtiment, étage, etc."
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl"
                  />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="font-semibold text-[#1E1B18]">Code postal</span>
                    <input
                      type="text"
                      value={editPostalCode}
                      onChange={(e) => setEditPostalCode(e.target.value)}
                      placeholder="62100"
                      className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-semibold text-[#1E1B18]">Ville</span>
                    <input
                      type="text"
                      value={editCity}
                      onChange={(e) => setEditCity(e.target.value)}
                      placeholder="CALAIS"
                      className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl"
                    />
                  </label>
                </div>
                <label className="block space-y-1">
                  <span className="font-semibold text-[#1E1B18]">Pays</span>
                  <select
                    value={editCountryCode}
                    onChange={(e) => setEditCountryCode(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl"
                  >
                    <option value="FR">France métropolitaine</option>
                    <option value="BE">Belgique</option>
                    <option value="CH">Suisse</option>
                    <option value="LU">Luxembourg</option>
                    <option value="EU">Autre Union Européenne</option>
                    <option value="WORLD">International</option>
                  </select>
                </label>
              </div>

              <label className="flex items-start gap-2 pt-2 border-t border-[#E5DDD0] cursor-pointer">
                <input
                  type="checkbox"
                  checked={editNewsletter}
                  onChange={(e) => setEditNewsletter(e.target.checked)}
                  className="mt-0.5 rounded border-[#D6CEC2] text-[#C83E4D]"
                />
                <span className="text-[#5C534A]">Abonner ce client à la newsletter (accord exprès du client requis)</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E5DDD0]">
              <button
                type="button"
                onClick={() => setEditingCustomer(null)}
                className="px-4 py-2 border border-[#D6CEC2] rounded-xl text-xs font-semibold cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={editSaving}
                className="px-5 py-2 bg-[#C83E4D] hover:bg-[#A9313F] text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                {editSaving ? 'Enregistrement...' : 'Enregistrer la fiche'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: ADD MANUAL LOYALTY POINTS */}
      {pointsModalData && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleAddPointsSubmit}
            className="w-full max-w-sm bg-white border border-[#E5DDD0] rounded-[28px] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#E5DDD0] pb-3">
              <h3 className="font-editorial text-lg font-bold text-[#1E1B18] flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-600" />
                <span>Créditer des points</span>
              </h3>
              <button
                type="button"
                onClick={() => setPointsModalData(null)}
                className="p-1 rounded-lg hover:bg-stone-100 text-[#5C534A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#5C534A]">
              Bénéficiaire : <strong className="text-[#1E1B18]">{pointsModalData.name}</strong> ({pointsModalData.email})
            </p>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">Nombre de points à ajouter</span>
              <input
                type="number"
                required
                value={pointsToAddStr}
                onChange={(e) => setPointsToAddStr(e.target.value)}
                placeholder="50"
                className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm font-bold tabular-nums"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">Motif / Explication</span>
              <input
                type="text"
                required
                value={pointsReason}
                onChange={(e) => setPointsReason(e.target.value)}
                placeholder="Geste commercial, anniversaire, SAV..."
                className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs"
              />
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPointsModalData(null)}
                className="px-4 py-2 border border-[#D6CEC2] rounded-xl text-xs font-semibold cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-[#C83E4D] hover:bg-[#A9313F] text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                Valider les points
              </button>
            </div>
          </form>
        </div>
      )}
        </>
      )}
    </div>
  );
};

// ============================================================================
// 3. SUPPORT TICKETS (SAV) TAB
// ============================================================================
export const BVSupportTicketsTab: React.FC<{
  tickets: ShopSupportTicket[];
  settings: ShopStoreSettings;
  onSaveTicket?: (t: ShopSupportTicket) => Promise<void> | void;
  onDeleteTicket?: (id: string) => Promise<void> | void;
  showToast: (msg: string) => void;
}> = ({ tickets, settings, onSaveTicket, onDeleteTicket, showToast }) => {
  const [statusFilter, setStatusFilter] = useState<'all' | SupportTicketStatus>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(
    () =>
      [...tickets]
        .sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt))
        .filter((t) => statusFilter === 'all' || t.status === statusFilter),
    [tickets, statusFilter]
  );

  const activeTicket = useMemo(
    () => tickets.find((t) => t.id === selectedId) || null,
    [tickets, selectedId]
  );

  const handleSelectTicket = (t: ShopSupportTicket) => {
    setSelectedId(t.id);
    setNotesDraft(t.internalNotes || '');
    setReplyText('');
    setConfirmDeleteId(null);
  };

  const handleStatusChange = async (nextStatus: SupportTicketStatus) => {
    if (!activeTicket || !onSaveTicket) return;
    await onSaveTicket({ ...activeTicket, status: nextStatus, updatedAt: Date.now() });
    showToast(`Statut mis à jour : ${TICKET_STATUS_META[nextStatus]?.label || nextStatus}`);
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || !onSaveTicket || !replyText.trim()) return;
    setSendingReply(true);
    try {
      const emailRes = await sendShopTemplateEmail({
        settings,
        templateKey: 'support_reply',
        to: activeTicket.customerEmail,
        variables: {
          prenom: activeTicket.customerName.split(' ')[0] || activeTicket.customerName,
          reference: activeTicket.reference,
          message_reponse: replyText.trim(),
        },
      });
      const newReply = {
        id: `rep_${Date.now()}`,
        author: 'Sticky & Kawaii',
        isAdmin: true,
        body: replyText.trim(),
        createdAt: Date.now(),
        emailSent: emailRes.sent,
      };
      await onSaveTicket({
        ...activeTicket,
        status: 'en_attente_client',
        replies: [...(activeTicket.replies || []), newReply],
        internalNotes: notesDraft.trim() || undefined,
        updatedAt: Date.now(),
      });
      setReplyText('');
      showToast(
        emailRes.sent
          ? 'Réponse enregistrée et envoyée par e-mail au client.'
          : 'Réponse enregistrée dans le ticket (configure Brevo/SMTP pour l’envoi e-mail automatique).'
      );
    } finally {
      setSendingReply(false);
    }
  };

  const getReasonLabel = (reasonId: string) =>
    SUPPORT_TICKET_REASONS.find((r) => r.id === reasonId)?.label || reasonId;

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-4 shadow-2xs flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
            statusFilter === 'all' ? 'bg-[#1E1B18] text-white' : 'bg-[#FAF7F2] text-[#5C534A]'
          }`}
        >
          Toutes ({tickets.length})
        </button>
        {(Object.keys(TICKET_STATUS_META) as SupportTicketStatus[]).map((st) => {
          const count = tickets.filter((t) => t.status === st).length;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                statusFilter === st ? 'bg-[#1E1B18] text-white' : 'bg-[#FAF7F2] text-[#5C534A]'
              }`}
            >
              {TICKET_STATUS_META[st].label} ({count})
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white border border-[#E5DDD0] rounded-[24px] divide-y divide-[#E5DDD0] overflow-hidden shadow-2xs">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#5C534A]">
              <MessageSquare className="w-7 h-7 text-[#8E8478] mx-auto mb-2" />
              Aucune demande client dans ce filtre.
            </div>
          ) : (
            filtered.map((t) => {
              const meta = TICKET_STATUS_META[t.status] || TICKET_STATUS_META.nouvelle_demande;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleSelectTicket(t)}
                  className={`w-full p-4 text-left transition-colors cursor-pointer space-y-1.5 ${
                    selectedId === t.id ? 'bg-[#FFF7F5]' : 'hover:bg-[#FAF7F2]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-postal-mono text-xs font-bold text-[#1E1B18]">
                      {t.reference}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border ${meta.colorClass}`}>
                      {meta.label}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-[#1E1B18] truncate">{getReasonLabel(t.reason)}</p>
                  <p className="text-[11px] text-[#5C534A] truncate">
                    {t.customerName} ({t.customerEmail})
                    {t.orderNumber ? ` · Cmd ${t.orderNumber}` : ''}
                  </p>
                </button>
              );
            })
          )}
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E5DDD0] rounded-[24px] p-6 shadow-2xs">
          {!activeTicket ? (
            <div className="py-12 text-center text-xs text-[#5C534A]">
              Sélectionne une demande client pour lire le message et y répondre.
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5DDD0] pb-4">
                <div>
                  <p className="font-postal-mono text-xs font-bold text-[#C83E4D]">
                    {activeTicket.reference} · {getReasonLabel(activeTicket.reason)}
                  </p>
                  <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">
                    {activeTicket.subject}
                  </h3>
                  <p className="text-xs text-[#5C534A] select-text">
                    {activeTicket.customerName} — {activeTicket.customerEmail}
                    {activeTicket.orderNumber ? ` · Commande ${activeTicket.orderNumber}` : ''}
                  </p>
                </div>
                <select
                  value={activeTicket.status}
                  onChange={(e) => handleStatusChange(e.target.value as SupportTicketStatus)}
                  className="px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-bold"
                >
                  {(Object.keys(TICKET_STATUS_META) as SupportTicketStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {TICKET_STATUS_META[st].label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl text-xs text-[#1E1B18] whitespace-pre-wrap leading-relaxed select-text">
                {activeTicket.message}
              </div>

              {activeTicket.attachments && activeTicket.attachments.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#1E1B18]">Pièces jointes ({activeTicket.attachments.length})</p>
                  <div className="flex flex-wrap gap-2">
                    {activeTicket.attachments.map((att, idx) => (
                      <a
                        key={idx}
                        href={att.dataUrl}
                        download={att.name}
                        className="px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#532989] hover:underline inline-flex items-center gap-1.5"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>{att.name}</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {activeTicket.replies && activeTicket.replies.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#1E1B18]">Historique des réponses</p>
                  {activeTicket.replies.map((r) => (
                    <div key={r.id} className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-2xl text-xs space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-[#21463A] font-semibold">
                        <span>{r.author}</span>
                        <span>{new Date(r.createdAt).toLocaleString('fr-FR')}</span>
                      </div>
                      <p className="text-[#1E1B18] whitespace-pre-wrap">{r.body}</p>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleSendReply} className="space-y-3 pt-2 border-t border-[#E5DDD0]">
                <label className="block space-y-1">
                  <span className="text-xs font-bold text-[#1E1B18]">Répondre au client (envoi e-mail automatique)</span>
                  <textarea
                    rows={4}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Écris ta réponse ici..."
                    className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#5C534A]">Notes internes atelier</span>
                  <input
                    type="text"
                    value={notesDraft}
                    onChange={(e) => setNotesDraft(e.target.value)}
                    className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
                  />
                </label>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  {onDeleteTicket && (
                    confirmDeleteId === activeTicket.id ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await onDeleteTicket(activeTicket.id);
                            setSelectedId(null);
                            showToast('Ticket supprimé.');
                          }}
                          className="px-3 py-1.5 bg-[#C83E4D] text-white text-xs font-bold rounded-lg cursor-pointer"
                        >
                          Confirmer la suppression
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-3 py-1.5 text-xs font-semibold text-[#5C534A] cursor-pointer"
                        >
                          Annuler
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(activeTicket.id)}
                        className="text-xs font-semibold text-[#8E8478] hover:text-[#C83E4D] cursor-pointer inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Supprimer ce ticket</span>
                      </button>
                    )
                  )}

                  <button
                    type="submit"
                    disabled={sendingReply || !replyText.trim()}
                    className="px-5 py-2.5 bg-[#C83E4D] hover:bg-[#A9313F] disabled:opacity-50 text-white text-xs font-bold rounded-full cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{sendingReply ? 'Envoi…' : 'Envoyer la réponse'}</span>
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 4. RETURNS, RETRACTIONS & CANCELLATIONS TAB
// ============================================================================
export const BVReturnsTab: React.FC<{
  returnCases: ShopReturnCase[];
  orders: ShopOrder[];
  settings: ShopStoreSettings;
  onSaveReturnCase?: (rc: ShopReturnCase) => Promise<void> | void;
  onOpenOrderRefund: (orderId: string) => void;
  showToast: (msg: string) => void;
}> = ({ returnCases, orders, settings, onSaveReturnCase, onOpenOrderRefund, showToast }) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const company = getEffectiveCompanySettings(settings);

  const sorted = useMemo(
    () => [...returnCases].sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt)),
    [returnCases]
  );

  const activeCase = useMemo(
    () => returnCases.find((r) => r.id === selectedId) || null,
    [returnCases, selectedId]
  );

  const linkedOrder = useMemo(() => {
    if (!activeCase) return null;
    return (
      orders.find(
        (o) =>
          (activeCase.orderId && o.id === activeCase.orderId) ||
          o.orderNumber.toUpperCase() === activeCase.orderNumber.toUpperCase()
      ) || null
    );
  }, [activeCase, orders]);

  const updateCaseStatus = async (rc: ShopReturnCase, nextStatus: ReturnCaseStatus, note: string) => {
    if (!onSaveReturnCase) return;
    await onSaveReturnCase({
      ...rc,
      status: nextStatus,
      history: [...(rc.history || []), { status: nextStatus, note, at: Date.now(), by: 'Admin BV' }],
      updatedAt: Date.now(),
    });
    showToast(`Dossier ${rc.reference} : ${RETURN_STATUS_META[nextStatus]?.label || nextStatus}`);
  };

  const triggerReturnEmail = async (
    rc: ShopReturnCase,
    templateKey: 'return_instructions' | 'return_received' | 'cancellation_confirmed',
    nextStatus: ReturnCaseStatus
  ) => {
    const res = await sendShopTemplateEmail({
      settings,
      templateKey,
      to: rc.customerEmail,
      variables: {
        prenom: rc.customerName.split(' ')[0] || rc.customerName,
        reference: rc.reference,
        numero_commande: rc.orderNumber,
        adresse_retour: company.returnAddress || '[Adresse de retour à compléter dans le BV]',
      },
      isTest: Boolean(linkedOrder?.isTestOrder),
    });
    await updateCaseStatus(
      rc,
      nextStatus,
      `E-mail (${templateKey}) ${res.sent ? 'envoyé' : 'préparé'}`
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-5 bg-white border border-[#E5DDD0] rounded-[24px] divide-y divide-[#E5DDD0] overflow-hidden shadow-2xs">
        {sorted.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#5C534A]">
            <Undo2 className="w-7 h-7 text-[#8E8478] mx-auto mb-2" />
            Aucun dossier d’annulation, de rétractation ou de retour.
          </div>
        ) : (
          sorted.map((rc) => {
            const meta = RETURN_STATUS_META[rc.status] || RETURN_STATUS_META.nouvelle_demande;
            const daysLeft = rc.legalRefundDeadlineAt
              ? Math.ceil((rc.legalRefundDeadlineAt - Date.now()) / (24 * 3600 * 1000))
              : null;
            return (
              <button
                key={rc.id}
                type="button"
                onClick={() => setSelectedId(rc.id)}
                className={`w-full p-4 text-left transition-colors cursor-pointer space-y-1.5 ${
                  selectedId === rc.id ? 'bg-[#FFF7F5]' : 'hover:bg-[#FAF7F2]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-postal-mono text-xs font-bold text-[#1E1B18]">
                    {rc.reference} · {rc.orderNumber}
                  </span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border ${meta.colorClass}`}>
                    {meta.label}
                  </span>
                </div>
                <p className="text-xs font-semibold text-[#1E1B18]">{rc.customerName}</p>
                <p className="text-[11px] text-[#5C534A] flex items-center justify-between">
                  <span>
                    {rc.caseType === 'retraction'
                      ? 'Rétractation 14j'
                      : rc.caseType === 'cancellation'
                      ? 'Annulation avant envoi'
                      : 'Retour / SAV'}
                  </span>
                  {daysLeft !== null && rc.status !== 'remboursement_effectue' && rc.status !== 'dossier_cloture' && (
                    <span className={`font-bold ${daysLeft <= 3 ? 'text-[#C83E4D]' : 'text-amber-800'}`}>
                      Échéance légale : {daysLeft > 0 ? `${daysLeft}j` : 'dépassée'}
                    </span>
                  )}
                </p>
              </button>
            );
          })
        )}
      </div>

      <div className="lg:col-span-7 bg-white border border-[#E5DDD0] rounded-[24px] p-6 shadow-2xs">
        {!activeCase ? (
          <div className="py-12 text-center text-xs text-[#5C534A]">
            Sélectionne un dossier à gauche pour le traiter et déclencher les e-mails ou le remboursement SumUp.
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5DDD0] pb-4">
              <div>
                <p className="font-postal-mono text-xs font-bold text-[#C83E4D]">
                  {activeCase.reference} · Commande {activeCase.orderNumber}
                </p>
                <h3 className="font-editorial text-xl font-bold text-[#1E1B18]">
                  {activeCase.customerName}
                </h3>
                <p className="text-xs text-[#5C534A] select-text">{activeCase.customerEmail}</p>
              </div>
              <select
                value={activeCase.status}
                onChange={(e) =>
                  updateCaseStatus(activeCase, e.target.value as ReturnCaseStatus, 'Changement de statut manuel')
                }
                className="px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-bold"
              >
                {(Object.keys(RETURN_STATUS_META) as ReturnCaseStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {RETURN_STATUS_META[st].label}
                  </option>
                ))}
              </select>
            </div>

            {activeCase.comment && (
              <div className="p-3.5 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl text-xs text-[#1E1B18]">
                <span className="font-bold block mb-1">Commentaire du client :</span>
                {activeCase.comment}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  triggerReturnEmail(activeCase, 'return_instructions', 'instructions_retour_envoyees')
                }
                className="px-3.5 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Mail className="w-3.5 h-3.5 text-[#532989]" />
                <span>Envoyer instructions retour</span>
              </button>
              <button
                type="button"
                onClick={() => triggerReturnEmail(activeCase, 'return_received', 'retour_recu')}
                className="px-3.5 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-[#21463A]" />
                <span>Marquer retour reçu + e-mail</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  triggerReturnEmail(activeCase, 'cancellation_confirmed', 'commande_annulee')
                }
                className="px-3.5 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Mail className="w-3.5 h-3.5 text-[#C83E4D]" />
                <span>Confirmer annulation + e-mail</span>
              </button>
              {linkedOrder && (
                <button
                  type="button"
                  onClick={() => onOpenOrderRefund(linkedOrder.id)}
                  className="px-4 py-2 bg-[#C83E4D] hover:bg-[#A9313F] text-white rounded-xl text-xs font-bold cursor-pointer"
                >
                  Rembourser via SumUp ({linkedOrder.orderNumber})
                </button>
              )}
            </div>

            {activeCase.history && activeCase.history.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-[#E5DDD0]">
                <p className="text-xs font-bold text-[#1E1B18]">Journal horodaté du dossier</p>
                {activeCase.history.map((h, i) => (
                  <p key={i} className="text-[11px] text-[#5C534A]">
                    <span className="font-semibold text-[#1E1B18]">
                      {new Date(h.at).toLocaleString('fr-FR')}
                    </span>{' '}
                    — {h.note} ({RETURN_STATUS_META[h.status]?.label || h.status})
                  </p>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 5. NEWSLETTER & BREVO EXPORT TAB
// ============================================================================
export const BVNewsletterTab: React.FC<{
  subscribers: ShopNewsletterSubscriber[];
  products?: ShopProduct[];
  settings?: ShopStoreSettings;
  adminEmail?: string;
  onSaveSubscriber?: (sub: ShopNewsletterSubscriber) => Promise<void> | void;
  onSaveSettings?: (next: ShopStoreSettings) => Promise<void> | void;
  showToast: (msg: string) => void;
}> = ({
  subscribers,
  products = [],
  settings,
  adminEmail = 'stickyandkawaii@gmail.com',
  onSaveSubscriber,
  onSaveSettings,
  showToast,
}) => {
  const [subTab, setSubTab] = useState<'studio' | 'stats' | 'subscribers'>('studio');
  const [isBlockCopyOpen, setIsBlockCopyOpen] = useState(false);
  const [filter, setFilter] = useState<'all' | 'subscribed' | 'unsubscribed'>('all');
  const [search, setSearch] = useState('');
  const [copyDraft, setCopyDraft] = useState(() => resolveNewsletterBlockCopy(settings));
  const [savingCopy, setSavingCopy] = useState(false);

  const [brevoStatus, setBrevoStatus] = useState<BrevoStatusSnapshot>({
    loading: true,
    configured: false,
    connected: false,
  });
  const [syncingAllBrevo, setSyncingAllBrevo] = useState(false);

  const fetchBrevoStatus = async () => {
    setBrevoStatus((prev) => ({ ...prev, loading: true }));
    try {
      const res = await fetch('/api/shop/brevo-status');
      const data = await res.json().catch(() => ({}));
      const missingWorkerEndpoint = res.status === 404 || data?.staticHost === true;
      setBrevoStatus({
        loading: false,
        configured: missingWorkerEndpoint ? false : Boolean(data?.configured),
        connected: missingWorkerEndpoint ? false : Boolean(data?.connected),
        accountEmail: data?.accountEmail,
        companyName: data?.companyName,
        activeListId: data?.activeListId,
        lists: Array.isArray(data?.lists) ? data.lists : [],
        senders: Array.isArray(data?.senders) ? data.senders : [],
        defaultSenderEmail: data?.defaultSenderEmail,
        defaultSenderName: data?.defaultSenderName,
        message: missingWorkerEndpoint
          ? 'Route Brevo absente du Worker Cloudflare en ligne (redéploie le Worker).'
          : data?.message,
      });
    } catch (err: any) {
      setBrevoStatus({
        loading: false,
        configured: false,
        connected: false,
        message: err?.message || 'Impossible de vérifier le statut Brevo.',
      });
    }
  };

  useEffect(() => {
    void fetchBrevoStatus();
  }, []);

  useEffect(() => {
    setCopyDraft(resolveNewsletterBlockCopy(settings));
  }, [settings]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...subscribers]
      .sort((a, b) => (b.consentedAt || 0) - (a.consentedAt || 0))
      .filter((s) => {
        if (filter !== 'all' && s.status !== filter) return false;
        if (q && !`${s.email} ${s.firstName || ''}`.toLowerCase().includes(q)) return false;
        return true;
      });
  }, [subscribers, filter, search]);

  const handleSaveNewsletterCopy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings || !onSaveSettings) return;
    setSavingCopy(true);
    try {
      const nextBlock = {
        eyebrow: copyDraft.eyebrow.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.eyebrow,
        title: copyDraft.title.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.title,
        description: copyDraft.description.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.description,
        buttonLabel: copyDraft.buttonLabel.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.buttonLabel,
        consentLabel: copyDraft.consentLabel.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.consentLabel,
      };
      try {
        localStorage.setItem('sk_newsletter_block_copy_v1', JSON.stringify(nextBlock));
        window.dispatchEvent(new CustomEvent('sk-newsletter-copy-updated', { detail: nextBlock }));
      } catch {
        // ignore
      }
      await onSaveSettings({
        ...settings,
        newsletterBlock: nextBlock,
        companySettings: {
          ...(settings.companySettings || ({} as any)),
          newsletterBlock: nextBlock,
        } as any,
        updatedAt: Date.now(),
      });
      showToast('Texte du bloc newsletter enregistré sur tout le site.');
    } finally {
      setSavingCopy(false);
    }
  };

  const handleSyncAllToBrevo = async () => {
    const activeSubs = subscribers.filter((s) => s.status === 'subscribed');
    if (activeSubs.length === 0) {
      showToast('Aucun abonné actif à synchroniser vers Brevo.');
      return;
    }
    setSyncingAllBrevo(true);
    let syncedCount = 0;
    let failedCount = 0;
    let lastWarn = '';
    try {
      for (const s of activeSubs) {
        const res = await fetch('/api/shop/newsletter-sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: s.email,
            firstName: s.firstName || '',
            unsubscribed: false,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (data?.synced) {
          syncedCount++;
          if (onSaveSubscriber) {
            await onSaveSubscriber({
              ...s,
              brevoSyncedAt: Date.now(),
              updatedAt: Date.now(),
            });
          }
        } else {
          failedCount++;
          lastWarn = data?.warning || 'Clé BREVO_API_KEY absente ou invalide';
        }
      }
      await fetchBrevoStatus();
      if (syncedCount > 0) {
        showToast(
          `${syncedCount} contact(s) transmis directement à Brevo${
            failedCount > 0 ? ` (${failedCount} échec : ${lastWarn})` : ' avec succès !'
          }`
        );
      } else {
        showToast(`Synchronisation Brevo non effectuée : ${lastWarn}`);
      }
    } finally {
      setSyncingAllBrevo(false);
    }
  };

  const handleExportBrevoCsv = () => {
    const header = 'EMAIL;PRENOM;STATUT;SOURCE;DATE_CONSENTEMENT;PREUVE_CONSENTEMENT';
    const rows = filtered.map((s) =>
      [
        s.email,
        `"${(s.firstName || '').replace(/"/g, '""')}"`,
        s.status,
        s.source,
        new Date(s.consentedAt || Date.now()).toISOString(),
        `"${(s.consentText || '').replace(/"/g, '""')}"`,
      ].join(';')
    );
    downloadCsvFile(
      `newsletter-brevo-sticky-kawaii-${new Date().toISOString().slice(0, 10)}.csv`,
      [header, ...rows].join('\n')
    );
    showToast('Export CSV Brevo téléchargé.');
  };

  const activeSubCount = useMemo(
    () => subscribers.filter((s) => s.status === 'subscribed').length,
    [subscribers]
  );

  return (
    <div className="space-y-6">
      {/* SUB-TABS NAVIGATION BAR */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#E5DDD0] rounded-2xl p-2 shadow-2xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSubTab('studio')}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'studio'
                ? 'bg-[#21463A] text-white shadow-xs'
                : 'text-[#5C534A] hover:bg-[#FAF7F2] hover:text-[#1E1B18]'
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Préparer &amp; Envoyer (Studio Brevo)</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('stats')}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'stats'
                ? 'bg-[#21463A] text-white shadow-xs'
                : 'text-[#5C534A] hover:bg-[#FAF7F2] hover:text-[#1E1B18]'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Statistiques campagnes</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('subscribers')}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'subscribers'
                ? 'bg-[#21463A] text-white shadow-xs'
                : 'text-[#5C534A] hover:bg-[#FAF7F2] hover:text-[#1E1B18]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span className="tabular-nums">Abonnés &amp; Synchro Brevo ({activeSubCount})</span>
          </button>
        </div>

        <span className="text-xs px-2.5 text-[#5C534A] font-medium">
          {brevoStatus.loading
            ? 'Vérification Brevo…'
            : brevoStatus.connected
            ? `Brevo connecté · ${brevoStatus.accountEmail || 'Compte actif'}`
            : brevoStatus.configured
            ? `Brevo refusé (${brevoStatus.message || 'clé invalide ou révoquée'})`
            : brevoStatus.message || 'Brevo : clé BREVO_API_KEY requise côté serveur'}
        </span>
      </div>

      {subTab === 'studio' && (
        <NewsletterStudioPanel
          products={products}
          subscribers={subscribers}
          settings={settings}
          adminEmail={adminEmail}
          brevoStatus={brevoStatus}
          onRefreshBrevoStatus={fetchBrevoStatus}
          showToast={showToast}
        />
      )}

      {subTab === 'stats' && (
        <NewsletterStatsPanel onOpenStudioTab={() => setSubTab('studio')} />
      )}

      {subTab === 'subscribers' && (
        <>
          {/* BREVO DIRECT CONNECTION DIAGNOSTIC & SYNC PANEL */}
          <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-[#5C534A] flex flex-wrap items-center gap-2">
                  <span className={brevoStatus.connected ? 'text-[#21463A] font-bold' : 'text-amber-800 font-bold'}>
                    {brevoStatus.loading
                      ? 'Vérification Brevo…'
                      : brevoStatus.connected
                      ? 'Compte Brevo connecté en direct'
                      : brevoStatus.configured
                      ? 'Clé Brevo détectée mais refusée par Brevo'
                      : 'Brevo en attente de configuration'}
                  </span>
                  {brevoStatus.connected && brevoStatus.accountEmail && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#1E1B18]">{brevoStatus.accountEmail}</span>
                    </>
                  )}
                </div>
                <h2 className="font-editorial text-xl font-bold text-[#21463A]">
                  Transmission automatique des inscrits vers Brevo
                </h2>
                <p className="text-xs text-[#5C534A]">
                  Chaque inscription sur la boutique, le blog ou la page newsletter est transmise automatiquement à l’API Brevo (`/v3/contacts`).
                  {brevoStatus.activeListId
                    ? ` Liste Brevo cible active : #${brevoStatus.activeListId}.`
                    : ''}
                  {!brevoStatus.connected && brevoStatus.message ? ` (${brevoStatus.message})` : ''}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={syncingAllBrevo}
                  onClick={handleSyncAllToBrevo}
                  className="px-4 py-2 bg-[#21463A] hover:bg-[#18352C] disabled:opacity-60 text-white rounded-full text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncingAllBrevo ? 'animate-spin' : ''}`} />
                  <span className="tabular-nums">
                    {syncingAllBrevo
                      ? 'Synchronisation Brevo…'
                      : `Synchroniser tous les inscrits vers Brevo (${activeSubCount})`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={fetchBrevoStatus}
                  className="px-3 py-2 rounded-full border border-[#D6CEC2] bg-[#FAF7F2] hover:bg-white text-xs font-semibold text-[#5C534A] cursor-pointer"
                >
                  Actualiser statut Brevo
                </button>
              </div>
            </div>

            {brevoStatus.connected && brevoStatus.lists && brevoStatus.lists.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E5DDD0] text-xs">
                <span className="font-bold text-[#5C534A]">Listes Brevo détectées :</span>
                {brevoStatus.lists.slice(0, 6).map((lst) => (
                  <span
                    key={lst.id}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold tabular-nums ${
                      brevoStatus.activeListId === lst.id
                        ? 'bg-[#EEF6F3] text-[#21463A] border-[#21463A]/40 font-bold'
                        : 'bg-[#FAF7F2] text-[#5C534A] border-[#E5DDD0]'
                    }`}
                  >
                    #{lst.id} · {lst.name} ({lst.totalSubscribers} contacts)
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* 1 (FIRST): ABONNÉS NEWSLETTER & EXPORT BREVO */}
          <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 shadow-2xs space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-editorial text-xl font-bold text-[#21463A]">
                  Abonnés Newsletter &amp; Export Brevo
                </h2>
                <p className="text-xs text-[#5C534A] tabular-nums">
                  {activeSubCount} inscrit(s) actif(s) ·{' '}
                  {subscribers.filter((s) => s.status === 'unsubscribed').length} désinscrit(s). Les désinscriptions ne sont jamais réinscrites automatiquement.
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportBrevoCsv}
                disabled={filtered.length === 0}
                className="px-4 py-2 bg-[#1E1B18] hover:bg-[#3A342E] disabled:opacity-50 text-white rounded-full text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exporter CSV Brevo ({filtered.length})</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrer par e-mail ou prénom..."
                className="flex-1 min-w-[200px] max-w-xs px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
              />
              {(['all', 'subscribed', 'unsubscribed'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilter(st)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    filter === st ? 'bg-[#1E1B18] text-white' : 'bg-[#FAF7F2] text-[#5C534A]'
                  }`}
                >
                  {st === 'all' ? 'Tous' : st === 'subscribed' ? 'Inscrits' : 'Désinscrits'}
                </button>
              ))}
            </div>

            {filtered.length === 0 ? (
              <p className="text-xs text-[#5C534A] py-8 text-center">Aucun contact newsletter.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E5DDD0] text-[#5C534A]">
                      <th className="py-2 pr-3 font-semibold">E-mail</th>
                      <th className="py-2 px-3 font-semibold">Prénom</th>
                      <th className="py-2 px-3 font-semibold">Statut</th>
                      <th className="py-2 px-3 font-semibold">Synchro Brevo</th>
                      <th className="py-2 px-3 font-semibold">Source &amp; Consentement</th>
                      <th className="py-2 pl-3 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5DDD0]">
                    {filtered.map((s) => (
                      <tr key={s.id}>
                        <td className="py-3 pr-3 font-semibold text-[#1E1B18] select-text">{s.email}</td>
                        <td className="py-3 px-3 text-[#5C534A]">{s.firstName || '—'}</td>
                        <td className="py-3 px-3">
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-lg border ${
                              s.status === 'subscribed'
                                ? 'bg-emerald-50 text-[#21463A] border-emerald-200'
                                : 'bg-stone-100 text-stone-600 border-stone-200'
                            }`}
                          >
                            {s.status === 'subscribed' ? 'Inscrit' : 'Désinscrit'}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          {s.brevoSyncedAt ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#21463A] bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-lg">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Transmis à Brevo</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={async () => {
                                if (onSaveSubscriber) {
                                  await onSaveSubscriber(s);
                                  showToast(`Synchronisation Brevo lancée pour ${s.email}.`);
                                }
                              }}
                              className="text-[11px] font-bold text-[#B82E3D] hover:underline cursor-pointer"
                            >
                              Envoyer vers Brevo →
                            </button>
                          )}
                        </td>
                        <td className="py-3 px-3 text-[11px] text-[#5C534A]">
                          {s.source} · {new Date(s.consentedAt || Date.now()).toLocaleString('fr-FR')}
                        </td>
                        <td className="py-3 pl-3 text-right">
                          {s.status === 'subscribed' && onSaveSubscriber && (
                            <button
                              type="button"
                              onClick={async () => {
                                await onSaveSubscriber({
                                  ...s,
                                  status: 'unsubscribed',
                                  unsubscribedAt: Date.now(),
                                  updatedAt: Date.now(),
                                });
                                showToast(`${s.email} désinscrit de la newsletter.`);
                              }}
                              className="text-xs font-semibold text-[#C83E4D] hover:underline cursor-pointer"
                            >
                              Désinscrire
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* 2 (SECOND & COLLAPSED BY DEFAULT): TEXTE DU BLOC NEWSLETTER */}
          {settings && onSaveSettings && (
            <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 shadow-2xs space-y-4">
              <button
                type="button"
                onClick={() => setIsBlockCopyOpen((v) => !v)}
                aria-expanded={isBlockCopyOpen}
                className="w-full flex flex-wrap items-center justify-between gap-3 text-left cursor-pointer"
              >
                <div>
                  <h2 className="font-editorial text-xl font-bold text-[#21463A]">
                    Texte du bloc Newsletter (boutique, fiches produits &amp; blog)
                  </h2>
                  <p className="text-xs text-[#5C534A]">
                    Modifie librement le texte affiché dans l’encart d’inscription à la newsletter sur tout le site.
                  </p>
                </div>
                <span className="px-3 py-1.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] hover:bg-white text-xs font-semibold text-[#1E1B18] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                  <span>{isBlockCopyOpen ? 'Replier' : 'Modifier les textes'}</span>
                  {isBlockCopyOpen ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </span>
              </button>

              {isBlockCopyOpen && (
                <form onSubmit={handleSaveNewsletterCopy} className="space-y-4 pt-3 border-t border-[#E5DDD0]">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setCopyDraft({ ...DEFAULT_NEWSLETTER_BLOCK_COPY })}
                      className="px-3 py-1.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] hover:bg-white text-xs font-semibold text-[#5C534A] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Réinitialiser</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-[#1E1B18]">Sur-titre</span>
                      <input
                        type="text"
                        value={copyDraft.eyebrow}
                        onChange={(e) => setCopyDraft((p) => ({ ...p, eyebrow: e.target.value }))}
                        className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs sm:text-sm select-text"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-[#1E1B18]">Texte du bouton</span>
                      <input
                        type="text"
                        value={copyDraft.buttonLabel}
                        onChange={(e) => setCopyDraft((p) => ({ ...p, buttonLabel: e.target.value }))}
                        className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs sm:text-sm select-text"
                      />
                    </label>
                    <label className="block space-y-1 md:col-span-2">
                      <span className="text-xs font-bold text-[#1E1B18]">Titre principal</span>
                      <input
                        type="text"
                        value={copyDraft.title}
                        onChange={(e) => setCopyDraft((p) => ({ ...p, title: e.target.value }))}
                        className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm font-semibold select-text"
                      />
                    </label>
                    <label className="block space-y-1 md:col-span-2">
                      <span className="text-xs font-bold text-[#1E1B18]">Description</span>
                      <textarea
                        rows={2}
                        value={copyDraft.description}
                        onChange={(e) => setCopyDraft((p) => ({ ...p, description: e.target.value }))}
                        className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs sm:text-sm select-text"
                      />
                    </label>
                    <label className="block space-y-1 md:col-span-2">
                      <span className="text-xs font-bold text-[#1E1B18]">Texte de la case de consentement RGPD</span>
                      <input
                        type="text"
                        value={copyDraft.consentLabel}
                        onChange={(e) => setCopyDraft((p) => ({ ...p, consentLabel: e.target.value }))}
                        className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
                      />
                    </label>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingCopy}
                      className="px-5 py-2.5 bg-[#21463A] hover:bg-[#18352C] disabled:opacity-60 text-white rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{savingCopy ? 'Enregistrement…' : 'Enregistrer le texte du bloc'}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};

// ============================================================================
// 6. LEGAL PAGES, COMPANY SETTINGS & AUTOMATIC EMAILS EDITOR TAB
// ============================================================================
export const BVLegalAndEmailsTab: React.FC<{
  settings: ShopStoreSettings;
  onSaveSettings: (next: ShopStoreSettings) => Promise<void> | void;
  initialEmailKey?: ShopEmailTemplateKey;
  initialSubTab?: 'emails' | 'company' | 'legal_pages';
  showToast: (msg: string) => void;
}> = ({ settings, onSaveSettings, initialEmailKey, initialSubTab, showToast }) => {
  const [subTab, setSubTab] = useState<'emails' | 'company' | 'legal_pages'>(initialSubTab || 'emails');

  const [companyDraft, setCompanyDraft] = useState<ShopCompanySettings>(() =>
    getEffectiveCompanySettings(settings)
  );
  const [legalPagesDraft, setLegalPagesDraft] = useState<Record<ShopLegalPageSlug, ShopLegalPageDoc>>(
    () => ({
      ...DEFAULT_LEGAL_PAGES,
      ...(settings.legalPages || {}),
    })
  );
  const [selectedSlug, setSelectedSlug] = useState<ShopLegalPageSlug>('mentions-legales');
  const [previewLegal, setPreviewLegal] = useState(false);

  const [selectedEmailKey, setSelectedEmailKey] = useState<ShopEmailTemplateKey>(
    initialEmailKey || 'order_shipped_customer'
  );
  useEffect(() => {
    if (initialEmailKey) {
      setSelectedEmailKey(initialEmailKey);
      setSubTab('emails');
    }
  }, [initialEmailKey]);
  useEffect(() => {
    if (initialSubTab) {
      setSubTab(initialSubTab);
    }
  }, [initialSubTab]);
  const [testEmailTo, setTestEmailTo] = useState(
    () => getEffectiveCompanySettings(settings).adminNotificationEmail || 'stickyandkawaii@gmail.com'
  );
  const [sendingTest, setSendingTest] = useState(false);
  const [saving, setSaving] = useState(false);

  const missingLegalFields = useMemo(() => getMissingLegalFields(companyDraft), [companyDraft]);

  const currentTemplate =
    companyDraft.emailTemplates[selectedEmailKey] || DEFAULT_EMAIL_TEMPLATES[selectedEmailKey];
  const currentLegalDoc = legalPagesDraft[selectedSlug] || DEFAULT_LEGAL_PAGES[selectedSlug];

  const handleSaveCompanyAndEmails = async () => {
    setSaving(true);
    try {
      await onSaveSettings({
        ...settings,
        companySettings: { ...companyDraft, updatedAt: Date.now() },
        legalPages: legalPagesDraft,
        updatedAt: Date.now(),
      });
      showToast('Paramètres entreprise, e-mails automatiques et pages légales enregistrés.');
    } finally {
      setSaving(false);
    }
  };

  const handlePublishLegalPage = async () => {
    const now = Date.now();
    const doc = currentLegalDoc;
    const nextVersions = doc.publishedHtml
      ? [
          {
            version: doc.version,
            html: doc.publishedHtml,
            savedAt: doc.publishedAt || doc.updatedAt || now,
            note: `Version ${doc.version}`,
          },
          ...(doc.versions || []),
        ].slice(0, 15)
      : doc.versions || [];

    const updatedDoc: ShopLegalPageDoc = {
      ...doc,
      status: 'published',
      publishedHtml: doc.draftHtml,
      version: (doc.version || 1) + (doc.status === 'published' ? 1 : 0),
      publishedAt: now,
      updatedAt: now,
      versions: nextVersions,
    };
    const nextLegalPages = { ...legalPagesDraft, [selectedSlug]: updatedDoc };
    setLegalPagesDraft(nextLegalPages);
    setSaving(true);
    try {
      await onSaveSettings({
        ...settings,
        companySettings: { ...companyDraft, updatedAt: now },
        legalPages: nextLegalPages,
        updatedAt: now,
      });
      showToast(`Page « ${doc.title} » publiée (v${updatedDoc.version}).`);
    } finally {
      setSaving(false);
    }
  };

  const handleSendTestEmail = async () => {
    if (!testEmailTo.trim()) {
      showToast('Indique une adresse e-mail de test.');
      return;
    }
    setSendingTest(true);
    try {
      const res = await sendShopTemplateEmail({
        settings: { ...settings, companySettings: companyDraft },
        templateKey: selectedEmailKey,
        to: testEmailTo.trim(),
        variables: {
          prenom: 'Camille',
          nom_client: 'Camille Exemple',
          email_client: testEmailTo.trim(),
          numero_commande: 'SK-TEST-2026-001',
          total: '18,90 €',
          montant_total: '18,90 €',
          articles: '- Planche de stickers Jardin d’Hiver × 2 — 15,00 €',
          liste_articles: '- Planche de stickers Jardin d’Hiver × 2 — 15,00 €',
          mode_livraison: 'Lettre suivie France',
          adresse: '12 rue des Créations, 62000 Arras (FR)',
          adresse_livraison: '12 rue des Créations, 62000 Arras (FR)',
          transporteur: 'La Poste · Lettre suivie',
          numero_suivi: '1L00493829103',
          lien_suivi: 'https://www.laposte.fr/outils/suivre-vos-envois?code=1L00493829103',
          reference: 'SAV-2026-001',
          motif: 'Question concernant un produit',
          date_heure: formatParisDateTime(Date.now()),
          adresse_retour: companyDraft.returnAddress || '[Adresse de retour à compléter]',
          montant_rembourse: '18,90 €',
          message_reponse: 'Coucou ! Ton colis est bien pris en charge et arrive très vite.',
          boutique: settings.storeName || 'Sticky & Kawaii',
          nb_articles: '2 articles',
          message_perso: '« Coucou ! Voici les petites créations qui me feraient trop plaisir sous le sapin… »',
          lien_boutique: 'https://stickyandkawaii.eu/boutique',
          nom: 'Camille Exemple',
          email: testEmailTo.trim() || 'client@exemple.fr',
          date_demande: formatParisDateTime(Date.now()),
          date_suppression: formatParisDateTime(Date.now()),
          prenom_destinataire: 'Léa',
          email_destinataire: testEmailTo.trim() || 'lea@exemple.fr',
          nom_offrant: 'Camille',
          montant: '30,00 €',
          code_cadeau: 'KDO-NOEL-2026',
          date_expiration: new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' }).format(
            new Date(Date.now() + 365 * 24 * 3600 * 1000)
          ),
          mois: 'Janvier 2027',
          aperçu_nouveautés: '• Coulisses de la papeterie (Info & coulisses)\n• Aperçu illustration secrète (Visuel exclusif)',
          date_fin_visibilite: '31 décembre 2026',
          date_disparition: '1er janvier 2027',
          lien_espace_prive: 'https://stickyandkawaii.eu/mon-compte',
          nom_vente: 'Vente Flash Porte-clés',
          remise: '−20%',
          produit: 'Porte-clé Lylia la vampire',
          date_debut: formatParisDateTime(Date.now() + 24 * 3600 * 1000),
          date_fin: formatParisDateTime(Date.now() + 72 * 3600 * 1000),
          lien_vente: 'https://stickyandkawaii.eu/boutique',
          jours_inactivite: '60',
          derniere_commande: 'SK-2026-042 du 12 octobre 2026',
          code_promo: 'ANNIV15',
          avantage_promo: '−15% sur ta commande',
          bloc_code_promo:
            'Pour fêter ce moment avec l’atelier, profite du code privilège ANNIV15 (−15% sur ta commande) sur la boutique !\n\n',
        },
        isTest: true,
      });
      showToast(
        res.sent
          ? `E-mail test envoyé à ${testEmailTo.trim()} (${res.provider || 'serveur'}).`
          : `Test préparé (envoi réel non configuré sur le serveur : ${res.error || 'ajoute BREVO_API_KEY dans Cloudflare'}).`
      );
    } finally {
      setSendingTest(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation */}
      <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSubTab('emails')}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 ${
              subTab === 'emails' ? 'bg-[#1E1B18] text-white' : 'bg-[#FAF7F2] text-[#5C534A]'
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            <span>E-mails automatiques ({Object.keys(DEFAULT_EMAIL_TEMPLATES).length} modèles)</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('company')}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 ${
              subTab === 'company' ? 'bg-[#1E1B18] text-white' : 'bg-[#FAF7F2] text-[#5C534A]'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Informations légales &amp; Entreprise</span>
            {missingLegalFields.length > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-[#C83E4D] text-white text-[10px]">
                {missingLegalFields.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('legal_pages')}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 ${
              subTab === 'legal_pages' ? 'bg-[#1E1B18] text-white' : 'bg-[#FAF7F2] text-[#5C534A]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Pages légales (5 pages)</span>
          </button>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={handleSaveCompanyAndEmails}
          className="px-5 py-2 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-bold rounded-full cursor-pointer inline-flex items-center gap-1.5"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{saving ? 'Enregistrement…' : 'Tout enregistrer'}</span>
        </button>
      </div>

      {/* SUB-TAB A: AUTOMATIC EMAIL TEMPLATES */}
      {subTab === 'emails' && (
        <div className="space-y-5">
          {/* Sender & Admin notification email */}
          <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 shadow-2xs space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className="block space-y-1">
                <span className="text-xs font-bold text-[#1E1B18]">
                  Nom d’expéditeur visible par les clients
                </span>
                <input
                  type="text"
                  value={companyDraft.senderName || ''}
                  onChange={(e) =>
                    setCompanyDraft((p) => ({ ...p, senderName: e.target.value }))
                  }
                  placeholder="Sticky & Kawaii"
                  className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm select-text"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-bold text-[#1E1B18]">
                  E-mail d’expéditeur officiel (clients)
                </span>
                <input
                  type="email"
                  value={companyDraft.senderEmail || ''}
                  onChange={(e) =>
                    setCompanyDraft((p) => ({ ...p, senderEmail: e.target.value }))
                  }
                  placeholder="contact@stickyandkawaii.eu"
                  className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm select-text"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-bold text-[#1E1B18]">
                  E-mail admin (alertes commandes) *
                </span>
                <input
                  type="email"
                  value={companyDraft.adminNotificationEmail || ''}
                  onChange={(e) =>
                    setCompanyDraft((p) => ({ ...p, adminNotificationEmail: e.target.value }))
                  }
                  placeholder="stickyandkawaii@gmail.com"
                  className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm select-text"
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-[11px] text-[#5C534A]">
                Tous les e-mails automatiques (commandes, suivi, ventes flash…) utilisent ton thème boutique actif et cet expéditeur propre — jamais l’identifiant technique du serveur SMTP.
              </p>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveCompanyAndEmails}
                className="px-5 py-2 bg-[#1E1B18] hover:bg-[#3A342E] text-white text-xs font-bold rounded-full cursor-pointer shrink-0"
              >
                Enregistrer les paramètres d’envoi
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Template selector */}
            <div className="lg:col-span-4 bg-white border border-[#E5DDD0] rounded-[24px] divide-y divide-[#E5DDD0] overflow-hidden shadow-2xs">
              {(Object.keys(DEFAULT_EMAIL_TEMPLATES) as ShopEmailTemplateKey[]).map((key) => {
                const tpl = companyDraft.emailTemplates[key] || DEFAULT_EMAIL_TEMPLATES[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedEmailKey(key)}
                    className={`w-full p-3.5 text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                      selectedEmailKey === key ? 'bg-[#FFF7F5]' : 'hover:bg-[#FAF7F2]'
                    }`}
                  >
                    <span className="text-xs font-bold text-[#1E1B18] leading-snug">{tpl.label}</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0 ${
                        tpl.enabled !== false
                          ? 'bg-emerald-50 text-[#21463A]'
                          : 'bg-stone-100 text-stone-500'
                      }`}
                    >
                      {tpl.enabled !== false ? 'Actif' : 'Pause'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Template editor */}
            <div className="lg:col-span-8 bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 space-y-4 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DDD0] pb-3">
                <div>
                  <h3 className="font-editorial text-lg font-bold text-[#6E3B63]">
                    {currentTemplate.label}
                  </h3>
                  <p className="text-[11px] text-[#5C534A]">
                    Personnalise l’objet et le texte envoyés automatiquement. Clique sur une variable pour l’insérer.
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-bold text-[#1E1B18] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={currentTemplate.enabled !== false}
                    onChange={(e) =>
                      setCompanyDraft((p) => ({
                        ...p,
                        emailTemplates: {
                          ...p.emailTemplates,
                          [selectedEmailKey]: { ...currentTemplate, enabled: e.target.checked },
                        },
                      }))
                    }
                    className="rounded text-[#C83E4D]"
                  />
                  <span>Envoi automatique actif</span>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-bold text-[#1E1B18]">Objet de l’e-mail</span>
                <input
                  type="text"
                  value={currentTemplate.subject}
                  onChange={(e) =>
                    setCompanyDraft((p) => ({
                      ...p,
                      emailTemplates: {
                        ...p.emailTemplates,
                        [selectedEmailKey]: { ...currentTemplate, subject: e.target.value },
                      },
                    }))
                  }
                  className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm select-text"
                />
              </label>

              <div className="space-y-1.5">
                <span className="text-[11px] font-bold text-[#5C534A]">
                  Variables disponibles (clique pour insérer dans le corps) :
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(TEMPLATE_VARIABLES_HINT[selectedEmailKey] || []).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() =>
                        setCompanyDraft((p) => ({
                          ...p,
                          emailTemplates: {
                            ...p.emailTemplates,
                            [selectedEmailKey]: {
                              ...currentTemplate,
                              body: `${currentTemplate.body}${currentTemplate.body.endsWith(' ') ? '' : ' '}${v}`,
                            },
                          },
                        }))
                      }
                      className="px-2 py-1 bg-purple-50 hover:bg-purple-100 border border-purple-200 text-[#532989] rounded-lg text-[11px] font-postal-mono font-bold cursor-pointer"
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-bold text-[#1E1B18]">Contenu du message</span>
                <textarea
                  rows={12}
                  value={currentTemplate.body}
                  onChange={(e) =>
                    setCompanyDraft((p) => ({
                      ...p,
                      emailTemplates: {
                        ...p.emailTemplates,
                        [selectedEmailKey]: { ...currentTemplate, body: e.target.value },
                      },
                    }))
                  }
                  className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-mono leading-relaxed select-text"
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E5DDD0]">
                <button
                  type="button"
                  onClick={() => {
                    setCompanyDraft((p) => ({
                      ...p,
                      emailTemplates: {
                        ...p.emailTemplates,
                        [selectedEmailKey]: { ...DEFAULT_EMAIL_TEMPLATES[selectedEmailKey] },
                      },
                    }));
                    showToast('Modèle remis à sa version par défaut (pense à enregistrer).');
                  }}
                  className="text-xs font-semibold text-[#5C534A] hover:text-[#1E1B18] inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Réinitialiser ce modèle</span>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="email"
                    value={testEmailTo}
                    onChange={(e) => setTestEmailTo(e.target.value)}
                    placeholder="Destinataire test"
                    className="px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
                  />
                  <button
                    type="button"
                    disabled={sendingTest}
                    onClick={handleSendTestEmail}
                    className="px-3.5 py-1.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5 text-[#532989]" />
                    <span>{sendingTest ? 'Envoi…' : 'Envoyer un test'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSaveCompanyAndEmails}
                    className="px-5 py-2 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-bold rounded-full cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Enregistrer</span>
                  </button>
                </div>
              </div>

              {/* Live Branded HTML Email Preview */}
              <div className="pt-4 border-t border-[#E5DDD0] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#1D3B31] inline-flex items-center gap-1.5">
                    <Eye className="w-4 h-4 text-[#B82E3D]" />
                    <span>Aperçu visuel de l’e-mail envoyé (avec ton logo &amp; le thème Sticky &amp; Kawaii)</span>
                  </span>
                  <span className="text-[11px] font-semibold text-[#5C534A]">
                    Objet :{' '}
                    <strong className="text-[#1E1B18]">
                      {
                        renderEmailTemplate(
                          currentTemplate,
                          {
                            prenom: 'Camille',
                            nom_client: 'Camille Exemple',
                            email_client: testEmailTo.trim() || 'client@exemple.fr',
                            numero_commande: 'SK-2026-042',
                            total: '18,90 €',
                            montant_total: '18,90 €',
                            articles: '- Planche de stickers Jardin d’Hiver × 2 — 15,00 €\n- Porte-clé Lylia la vampire × 1 — 3,90 €',
                            liste_articles: '- Planche de stickers Jardin d’Hiver × 2 — 15,00 €\n- Porte-clé Lylia la vampire × 1 — 3,90 €',
                            mode_livraison: 'Lettre suivie France',
                            adresse: '12 rue des Créations, 62000 Arras (FR)',
                            adresse_livraison: '12 rue des Créations, 62000 Arras (FR)',
                            transporteur: 'La Poste · Lettre suivie',
                            numero_suivi: '1L00493829103',
                            lien_suivi: 'https://www.laposte.fr/outils/suivre-vos-envois?code=1L00493829103',
                            reference: 'SAV-2026-001',
                            motif: 'Question concernant un produit',
                            date_heure: formatParisDateTime(Date.now()),
                            adresse_retour: companyDraft.returnAddress || 'Atelier Sticky & Kawaii, 62000 Arras',
                            montant_rembourse: '18,90 €',
                            message_reponse: 'Coucou ! Ton colis est bien pris en charge et arrive très vite.',
                            numero_abonnement: 'ABO-2026-001',
                            formule: 'Enveloppe Standard (9 € / mois)',
                            montant_mensuel: '9,00 €',
                            prochain_prelevement: '10 janvier 2027',
                            motif_echec: 'Plafond bancaire atteint ou carte expirée',
                            boutique: settings.storeName || 'Sticky & Kawaii',
                            nb_articles: '2 articles',
                            message_perso: '« Coucou ! Voici un petit cadeau rien que pour toi ✨ »',
                            lien_boutique: 'https://stickyandkawaii.eu/boutique',
                            nom: 'Camille Exemple',
                            email: testEmailTo.trim() || 'client@exemple.fr',
                            date_demande: formatParisDateTime(Date.now()),
                            date_suppression: formatParisDateTime(Date.now()),
                            prenom_destinataire: 'Léa',
                            email_destinataire: testEmailTo.trim() || 'lea@exemple.fr',
                            nom_offrant: 'Camille',
                            montant: '30,00 €',
                            code_cadeau: 'KDO-NOEL-2026',
                            date_expiration: new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' }).format(
                              new Date(Date.now() + 365 * 24 * 3600 * 1000)
                            ),
                            nom_vente: 'Vente Flash Porte-clés',
                            remise: '−20%',
                            produit: 'Porte-clé Lylia la vampire',
                            date_debut: formatParisDateTime(Date.now() + 24 * 3600 * 1000),
                            date_fin: formatParisDateTime(Date.now() + 72 * 3600 * 1000),
                            lien_vente: 'https://stickyandkawaii.eu/boutique',
                            jours_inactivite: '60',
                            derniere_commande: 'SK-2026-042 du 12 octobre 2026',
                            code_promo: 'ANNIV15',
                            avantage_promo: '−15% sur ta commande',
                            bloc_code_promo:
                              'Pour fêter ce moment avec l’atelier, profite du code privilège ANNIV15 (−15% sur ta commande) sur la boutique !\n\n',
                          },
                          false
                        ).subject
                      }
                    </strong>
                  </span>
                </div>
                <div
                  className="rounded-2xl border border-[#D6CEC2] overflow-hidden shadow-inner bg-[#FAF4EC]"
                  dangerouslySetInnerHTML={{
                    __html: renderEmailTemplate(
                      currentTemplate,
                      {
                        prenom: 'Camille',
                        nom_client: 'Camille Exemple',
                        email_client: testEmailTo.trim() || 'client@exemple.fr',
                        numero_commande: 'SK-2026-042',
                        total: '18,90 €',
                        montant_total: '18,90 €',
                        articles: '- Planche de stickers Jardin d’Hiver × 2 — 15,00 €\n- Porte-clé Lylia la vampire × 1 — 3,90 €',
                        liste_articles: '- Planche de stickers Jardin d’Hiver × 2 — 15,00 €\n- Porte-clé Lylia la vampire × 1 — 3,90 €',
                        mode_livraison: 'Lettre suivie France',
                        adresse: '12 rue des Créations, 62000 Arras (FR)',
                        adresse_livraison: '12 rue des Créations, 62000 Arras (FR)',
                        transporteur: 'La Poste · Lettre suivie',
                        numero_suivi: '1L00493829103',
                        lien_suivi: 'https://www.laposte.fr/outils/suivre-vos-envois?code=1L00493829103',
                        reference: 'SAV-2026-001',
                        motif: 'Question concernant un produit',
                        date_heure: formatParisDateTime(Date.now()),
                        adresse_retour: companyDraft.returnAddress || 'Atelier Sticky & Kawaii, 62000 Arras',
                        montant_rembourse: '18,90 €',
                        message_reponse: 'Coucou ! Ton colis est bien pris en charge et arrive très vite.',
                        numero_abonnement: 'ABO-2026-001',
                        formule: 'Enveloppe Standard (9 € / mois)',
                        montant_mensuel: '9,00 €',
                        prochain_prelevement: '10 janvier 2027',
                        motif_echec: 'Plafond bancaire atteint ou carte expirée',
                        boutique: settings.storeName || 'Sticky & Kawaii',
                        nb_articles: '2 articles',
                        message_perso: '« Coucou ! Voici un petit cadeau rien que pour toi ✨ »',
                        lien_boutique: 'https://stickyandkawaii.eu/boutique',
                        nom: 'Camille Exemple',
                        email: testEmailTo.trim() || 'client@exemple.fr',
                        date_demande: formatParisDateTime(Date.now()),
                        date_suppression: formatParisDateTime(Date.now()),
                        prenom_destinataire: 'Léa',
                        email_destinataire: testEmailTo.trim() || 'lea@exemple.fr',
                        nom_offrant: 'Camille',
                        montant: '30,00 €',
                        code_cadeau: 'KDO-NOEL-2026',
                        date_expiration: new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' }).format(
                          new Date(Date.now() + 365 * 24 * 3600 * 1000)
                        ),
                        nom_vente: 'Vente Flash Porte-clés',
                        remise: '−20%',
                        produit: 'Porte-clé Lylia la vampire',
                        date_debut: formatParisDateTime(Date.now() + 24 * 3600 * 1000),
                        date_fin: formatParisDateTime(Date.now() + 72 * 3600 * 1000),
                        lien_vente: 'https://stickyandkawaii.eu/boutique',
                        jours_inactivite: '60',
                        derniere_commande: 'SK-2026-042 du 12 octobre 2026',
                        code_promo: 'ANNIV15',
                        avantage_promo: '−15% sur ta commande',
                        bloc_code_promo:
                          'Pour fêter ce moment avec l’atelier, profite du code privilège ANNIV15 (−15% sur ta commande) sur la boutique !\n\n',
                      },
                      false
                    ).html,
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB B: COMPANY INFO */}
      {subTab === 'company' && (
        <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-7 space-y-5 shadow-2xs">
          {missingLegalFields.length > 0 && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-950 space-y-1.5">
              <p className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-700" />
                <span>Mentions obligatoires à compléter avant mise en production ({missingLegalFields.length}) :</span>
              </p>
              <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
                {missingLegalFields.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {(
              [
                ['brandName', 'Nom commercial'],
                ['legalName', 'Nom légal / titulaire *'],
                ['legalForm', 'Forme juridique * (ex: Entrepreneur individuel)'],
                ['siret', 'SIRET'],
                ['siren', 'SIREN'],
                ['registrationInfo', 'Immatriculation (RNE / RM / RCS)'],
                ['vatRegime', 'Régime TVA * (ex: TVA non applicable, art. 293 B du CGI)'],
                ['vatNumber', 'N° TVA intracommunautaire (si assujetti)'],
                ['publicationDirector', 'Directeur / Directrice de publication *'],
                ['contactEmail', 'E-mail de contact officiel *'],
                ['adminNotificationEmail', 'E-mail alertes nouvelles commandes *'],
                ['phone', 'Téléphone (optionnel)'],
                ['hostName', 'Nom de l’hébergeur * (ex: Cloudflare, Inc.)'],
                ['hostAddress', 'Adresse de l’hébergeur *'],
                ['hostContact', 'Contact hébergeur'],
                ['mediatorName', 'Médiateur de la consommation (nom) *'],
                ['mediatorAddress', 'Adresse du médiateur'],
                ['mediatorWebsite', 'Site web du médiateur'],
              ] as Array<[keyof ShopCompanySettings, string]>
            ).map(([field, label]) => (
              <label key={field} className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">{label}</span>
                <input
                  type="text"
                  value={String(companyDraft[field] || '')}
                  onChange={(e) =>
                    setCompanyDraft((p) => ({ ...p, [field]: e.target.value }))
                  }
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
                />
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">Adresse professionnelle complète *</span>
              <textarea
                rows={2}
                value={companyDraft.businessAddress}
                onChange={(e) => setCompanyDraft((p) => ({ ...p, businessAddress: e.target.value }))}
                className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">Adresse de retour des colis *</span>
              <textarea
                rows={2}
                value={companyDraft.returnAddress}
                onChange={(e) => setCompanyDraft((p) => ({ ...p, returnAddress: e.target.value }))}
                className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
              />
            </label>
          </div>
        </div>
      )}

      {/* SUB-TAB C: LEGAL PAGES EDITOR */}
      {subTab === 'legal_pages' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-3 bg-white border border-[#E5DDD0] rounded-[24px] divide-y divide-[#E5DDD0] overflow-hidden shadow-2xs">
            {(Object.keys(DEFAULT_LEGAL_PAGES) as ShopLegalPageSlug[]).map((slug) => {
              const doc = legalPagesDraft[slug] || DEFAULT_LEGAL_PAGES[slug];
              return (
                <button
                  key={slug}
                  type="button"
                  onClick={() => setSelectedSlug(slug)}
                  className={`w-full p-3.5 text-left transition-colors cursor-pointer space-y-1 ${
                    selectedSlug === slug ? 'bg-[#FFF7F5]' : 'hover:bg-[#FAF7F2]'
                  }`}
                >
                  <p className="text-xs font-bold text-[#1E1B18]">{doc.title}</p>
                  <span
                    className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-md ${
                      doc.status === 'published'
                        ? 'bg-emerald-50 text-[#21463A]'
                        : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    {doc.status === 'published' ? `Publiée · v${doc.version}` : 'Brouillon à valider'}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-9 bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 space-y-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DDD0] pb-3">
              <div>
                <h3 className="font-editorial text-xl font-bold text-[#6E3B63]">
                  {currentLegalDoc.title}
                </h3>
                <p className="text-xs text-[#5C534A]">
                  Les balises {'{{legalName}}'}, {'{{businessAddress}}'}, {'{{shippingRulesTable}}'}, etc. sont remplacées automatiquement par tes informations entreprise.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewLegal((v) => !v)}
                  className="px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{previewLegal ? 'Retour éditeur' : 'Aperçu client'}</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handlePublishLegalPage}
                  className="px-4 py-2 bg-[#21463A] hover:bg-[#19352C] text-white rounded-full text-xs font-bold cursor-pointer"
                >
                  Publier cette page
                </button>
              </div>
            </div>

            {previewLegal ? (
              <div
                className="prose prose-sm max-w-none p-5 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl text-[#1E1B18]"
                dangerouslySetInnerHTML={{
                  __html: sanitizeRichHtml(
                    renderLegalPlaceholders(
                      currentLegalDoc.draftHtml,
                      companyDraft,
                      settings.shippingRules,
                      settings.freeShippingGlobalThresholdCents
                    )
                  ),
                }}
              />
            ) : (
              <RichTextEditor
                value={currentLegalDoc.draftHtml}
                onChange={(html) =>
                  setLegalPagesDraft((p) => ({
                    ...p,
                    [selectedSlug]: { ...currentLegalDoc, draftHtml: html, updatedAt: Date.now() },
                  }))
                }
                minHeightClass="min-h-[340px]"
              />
            )}

            {currentLegalDoc.versions && currentLegalDoc.versions.length > 0 && (
              <div className="pt-3 border-t border-[#E5DDD0] space-y-2">
                <p className="text-xs font-bold text-[#1E1B18] inline-flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5" />
                  <span>Historique des versions publiées ({currentLegalDoc.versions.length})</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {currentLegalDoc.versions.map((v) => (
                    <button
                      key={`${v.version}-${v.savedAt}`}
                      type="button"
                      onClick={() => {
                        setLegalPagesDraft((p) => ({
                          ...p,
                          [selectedSlug]: { ...currentLegalDoc, draftHtml: v.html, updatedAt: Date.now() },
                        }));
                        showToast(`Version v${v.version} restaurée dans le brouillon.`);
                      }}
                      className="px-3 py-1.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                    >
                      <Clock className="w-3 h-3" />
                      <span>
                        Restaurer v{v.version} ({new Date(v.savedAt).toLocaleDateString('fr-FR')})
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
