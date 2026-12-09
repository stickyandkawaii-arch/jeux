import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Lock,
  Package,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Trash2,
  Truck,
  AlertCircle,
  Sparkles,
  RefreshCw,
  XCircle,
  Ban,
  ShieldAlert,
} from 'lucide-react';
import {
  ShopCartItem,
  ShopCustomerAddress,
  ShopLegalPageSlug,
  ShopOrder,
  ShopOrderItem,
  ShopProduct,
  ShopStoreSettings,
} from '../../types';
import {
  computeRuleShippingCents,
  formatPriceCents,
  getEffectiveProductStock,
  getEligibleShippingRules,
} from '../../data/defaultShopSettings';
import {
  evaluatePromoCodeAdvanced,
  getEffectiveProductWeightGrams,
  resolveProductPricing,
} from '../../utils/shopPricingEngine';
import {
  buildOrderEmailVariables,
  getEffectiveCompanySettings,
  sendShopTemplateEmail,
} from '../../utils/shopDataService';

declare global {
  interface Window {
    SumUpCard?: {
      mount: (config: {
        id: string;
        checkoutId: string;
        locale?: string;
        showFooter?: boolean;
        amount?: string;
        currency?: string;
        onResponse?: (type: string, body?: any) => void;
      }) => { unmount?: () => void };
    };
  }
}

const COUNTRY_OPTIONS: { code: ShopCustomerAddress['countryCode']; label: string }[] = [
  { code: 'FR', label: 'France métropolitaine' },
  { code: 'BE', label: 'Belgique' },
  { code: 'LU', label: 'Luxembourg' },
  { code: 'CH', label: 'Suisse' },
  { code: 'EU', label: 'Autre pays Union Européenne' },
  { code: 'WORLD', label: 'International (hors Europe)' },
];

interface ShopCartAndCheckoutProps {
  mode: 'cart' | 'checkout';
  cart: ShopCartItem[];
  products: ShopProduct[];
  settings: ShopStoreSettings;
  orders?: ShopOrder[];
  prefillEmail?: string;
  isAdmin: boolean;
  onUpdateQty: (productId: string, variantId: string | undefined, quantity: number) => void;
  onRemoveItem: (productId: string, variantId: string | undefined) => void;
  onProceedToCheckout: () => void;
  onBackToCart: () => void;
  onContinueShopping: () => void;
  onOrderConfirmed: (order: ShopOrder) => Promise<void> | void;
  onOpenBV?: (tab?: 'orders' | 'shipping' | 'import') => void;
  onOpenLegalPage?: (slug: ShopLegalPageSlug) => void;
  onOpenTracking?: () => void;
  onOpenRetraction?: () => void;
}

let sumupSdkLoader: Promise<void> | null = null;
function loadSumUpSdk(): Promise<void> {
  if (typeof window !== 'undefined' && window.SumUpCard) {
    return Promise.resolve();
  }
  if (sumupSdkLoader) return sumupSdkLoader;
  sumupSdkLoader = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-sumup-sdk="true"]');
    if (existing) {
      if (window.SumUpCard) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Impossible de charger le SDK SumUp.')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://gateway.sumup.com/gateway/ecom/card/v2/sdk.js';
    script.async = true;
    script.dataset.sumupSdk = 'true';
    script.onload = () => resolve();
    script.onerror = () => {
      sumupSdkLoader = null;
      reject(new Error('Impossible de charger le module de paiement SumUp.'));
    };
    document.head.appendChild(script);
  });
  return sumupSdkLoader;
}

interface ResolvedCartLine {
  cartItem: ShopCartItem;
  product: ShopProduct;
  variantLabel?: string;
  variantSku?: string;
  unitPriceCents: number;
  referencePriceCents?: number;
  availableStock: number;
  lineTotalCents: number;
  weightGrams: number;
}

export const ShopCartAndCheckout: React.FC<ShopCartAndCheckoutProps> = ({
  mode,
  cart,
  products,
  settings,
  prefillEmail,
  isAdmin,
  onUpdateQty,
  onRemoveItem,
  onProceedToCheckout,
  onBackToCart,
  onContinueShopping,
  onOrderConfirmed,
  onOpenBV,
  onOpenLegalPage,
  onOpenTracking,
  onOpenRetraction,
}) => {
  const currency = settings.currency || 'EUR';

  const [promoInput, setPromoInput] = useState('');
  const [appliedPromoCode, setAppliedPromoCode] = useState('');
  const [promoFeedback, setPromoFeedback] = useState<string | null>(null);
  const [cgvAccepted, setCgvAccepted] = useState(false);

  const [customer, setCustomer] = useState<ShopCustomerAddress>({
    fullName: '',
    email: prefillEmail || '',
    phone: '',
    addressLine1: '',
    addressLine2: '',
    postalCode: '',
    city: '',
    countryCode: 'FR',
    customerNote: '',
  });

  useEffect(() => {
    if (prefillEmail && !customer.email) {
      setCustomer((prev) => ({ ...prev, email: prefillEmail }));
    }
  }, [prefillEmail, customer.email]);

  const resolvedLines = useMemo<ResolvedCartLine[]>(() => {
    const out: ResolvedCartLine[] = [];
    const nowMs = Date.now();
    cart.forEach((item) => {
      const prod = products.find((p) => p.id === item.productId && p.status === 'active');
      if (!prod) return;
      const variant =
        item.variantId && Array.isArray(prod.variants)
          ? prod.variants.find((v) => v.id === item.variantId)
          : undefined;
      const pricing = resolveProductPricing(prod, {
        variantId: variant?.id,
        flashSales: settings.flashSales || [],
        nowMs,
      });
      const availableStock = getEffectiveProductStock(prod, variant?.id);
      const unitWeight = getEffectiveProductWeightGrams(prod, variant?.id);
      const safeQty = Math.max(1, item.quantity);
      out.push({
        cartItem: item,
        product: prod,
        variantLabel: variant?.label,
        variantSku: variant?.sku || prod.sku,
        unitPriceCents: pricing.finalPriceCents,
        referencePriceCents: pricing.hasPromo ? pricing.referencePriceCents : undefined,
        availableStock,
        lineTotalCents: pricing.finalPriceCents * safeQty,
        weightGrams: unitWeight * safeQty,
      });
    });
    return out;
  }, [cart, products, settings.flashSales]);

  const hasRetractionExceptionItems = useMemo(
    () => resolvedLines.some((l) => Boolean(l.product.retractionException)),
    [resolvedLines]
  );

  const subtotalCents = useMemo(
    () => resolvedLines.reduce((sum, l) => sum + l.lineTotalCents, 0),
    [resolvedLines]
  );

  const totalWeightGrams = useMemo(
    () => resolvedLines.reduce((sum, l) => sum + l.weightGrams, 0),
    [resolvedLines]
  );

  const promoResult = useMemo(() => {
    if (!appliedPromoCode) return { valid: false, discountCents: 0 };
    return evaluatePromoCodeAdvanced(
      appliedPromoCode,
      settings.promoCodes || [],
      subtotalCents,
      customer.email || prefillEmail || ''
    );
  }, [appliedPromoCode, settings.promoCodes, subtotalCents, customer.email, prefillEmail]);

  const discountCents = promoResult.valid ? promoResult.discountCents : 0;
  const subtotalAfterDiscount = Math.max(0, subtotalCents - discountCents);

  const eligibleShippingRules = useMemo(() => {
    const eligible = getEligibleShippingRules(
      settings.shippingRules || [],
      customer.countryCode,
      subtotalAfterDiscount,
      totalWeightGrams
    );
    if (eligible.length > 0) return eligible;
    return (settings.shippingRules || []).filter(
      (r) =>
        r.active &&
        r.zone ===
          (customer.countryCode === 'FR'
            ? 'FR'
            : ['BE', 'CH', 'LU', 'EU'].includes(customer.countryCode)
            ? 'EU'
            : 'WORLD')
    );
  }, [settings.shippingRules, customer.countryCode, subtotalAfterDiscount, totalWeightGrams]);

  const [selectedShippingId, setSelectedShippingId] = useState<string>('');
  useEffect(() => {
    if (
      eligibleShippingRules.length > 0 &&
      !eligibleShippingRules.some((r) => r.id === selectedShippingId)
    ) {
      setSelectedShippingId(eligibleShippingRules[0].id);
    }
  }, [eligibleShippingRules, selectedShippingId]);

  const selectedShippingRule = useMemo(
    () => eligibleShippingRules.find((r) => r.id === selectedShippingId) || eligibleShippingRules[0],
    [eligibleShippingRules, selectedShippingId]
  );

  const shippingCents = computeRuleShippingCents(
    selectedShippingRule,
    subtotalAfterDiscount,
    settings.freeShippingGlobalThresholdCents
  );
  const totalCents = subtotalAfterDiscount + shippingCents;
  const hasStockIssue = resolvedLines.some((l) => l.availableStock < l.cartItem.quantity);

  // Hardened SumUp status state
  const [sumupStatus, setSumupStatus] = useState<{
    checked: boolean;
    configured: boolean;
    mode: string;
    blocked: boolean;
    safeTestGuaranteed: boolean;
    currency: string;
    testMode: boolean;
  }>({
    checked: false,
    configured: false,
    mode: 'sandbox_simulator',
    blocked: false,
    safeTestGuaranteed: true,
    currency,
    testMode: true,
  });

  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [creatingCheckout, setCreatingCheckout] = useState(false);
  const [verifyingPayment, setVerifyingPayment] = useState(false);
  const [activeCheckoutId, setActiveCheckoutId] = useState<string | null>(null);
  const [pendingOrderDraft, setPendingOrderDraft] = useState<ShopOrder | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<ShopOrder | null>(null);
  const sumupMountRef = useRef<{ unmount?: () => void } | null>(null);

  useEffect(() => {
    if (mode !== 'checkout') return;
    let active = true;
    fetch('/api/sumup/status')
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        setSumupStatus({
          checked: true,
          configured: Boolean(data?.configured) && !data?.blocked,
          mode: String(data?.mode || (data?.testMode ? 'sandbox_simulator' : 'live')),
          blocked: Boolean(data?.blocked),
          safeTestGuaranteed: Boolean(data?.safeTestGuaranteed ?? data?.testMode),
          currency: data?.currency || currency,
          testMode: Boolean(data?.testMode),
        });
      })
      .catch(() => {
        if (!active) return;
        setSumupStatus({
          checked: true,
          configured: false,
          mode: 'blocked',
          blocked: true,
          safeTestGuaranteed: true,
          currency,
          testMode: true,
        });
      });
    return () => {
      active = false;
    };
  }, [mode, currency]);

  const verifyCheckoutOnServer = async (
    checkoutId: string,
    orderDraft: ShopOrder,
    simulatedOutcome: 'PAID' | 'FAILED' | 'CANCELLED' = 'PAID'
  ) => {
    setVerifyingPayment(true);
    setCheckoutError(null);
    try {
      const res = await fetch('/api/sumup/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          checkoutId,
          order: orderDraft,
          simulatedOutcome,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCheckoutError(data?.error || 'Impossible de vérifier le paiement auprès de SumUp.');
        setVerifyingPayment(false);
        return;
      }

      if (data?.paid) {
        const isTestOrder = Boolean(
          data?.testMode || data?.isTestOrder || sumupStatus.testMode || checkoutId.startsWith('chk_test_')
        );
        const finalOrder: ShopOrder = {
          ...orderDraft,
          paymentStatus: 'PAID',
          fulfillmentStatus: 'paid_to_prepare',
          isTestOrder,
          sumupCheckoutId: checkoutId,
          sumupTransactionId: data.transactionId || undefined,
          sumupTransactionCode: data.transactionCode || undefined,
          paidAt: Date.now(),
          updatedAt: Date.now(),
        };

        await onOrderConfirmed(finalOrder);

        // Dispatch customizable confirmation email to customer AND new-order alert to admin (works on Cloudflare Workers too)
        const company = getEffectiveCompanySettings(settings);
        const vars = buildOrderEmailVariables(finalOrder);
        if (finalOrder.customer.email) {
          void sendShopTemplateEmail({
            settings,
            templateKey: 'order_confirmation_customer',
            to: finalOrder.customer.email,
            variables: vars,
            isTest: isTestOrder,
          });
        }
        const adminTarget = (company.adminNotificationEmail || 'stickyandkawaii@gmail.com').trim();
        if (adminTarget) {
          void sendShopTemplateEmail({
            settings,
            templateKey: 'new_order_admin',
            to: adminTarget,
            variables: vars,
            isTest: isTestOrder,
            replyTo: finalOrder.customer.email,
          });
        }

        setConfirmedOrder(finalOrder);
        setActiveCheckoutId(null);
        setPendingOrderDraft(null);
      } else if (data?.status === 'FAILED') {
        setCheckoutError(
          data?.message ||
            'Paiement refusé (test simulé). Aucune commande n’a été enregistrée et aucun débit n’a été effectué.'
        );
      } else if (data?.status === 'CANCELLED') {
        setCheckoutError(
          data?.message || 'Paiement annulé (test simulé). Tu peux modifier ta commande ou réessayer.'
        );
        setActiveCheckoutId(null);
        setPendingOrderDraft(null);
      } else {
        setCheckoutError(
          `Statut du paiement SumUp : ${data?.status || 'EN ATTENTE'}. Réessaye la vérification dans un instant.`
        );
      }
    } catch (err: any) {
      setCheckoutError(err?.message || 'Erreur réseau lors de la vérification du paiement.');
    } finally {
      setVerifyingPayment(false);
    }
  };

  useEffect(() => {
    if (!activeCheckoutId || !pendingOrderDraft || confirmedOrder) return;
    if (activeCheckoutId.startsWith('chk_test_')) return;

    let cancelled = false;
    const mountWidget = async () => {
      try {
        await loadSumUpSdk();
        if (cancelled) return;
        const container = document.getElementById('sumup-card');
        if (!container || !window.SumUpCard) return;
        container.innerHTML = '';
        const instance = window.SumUpCard.mount({
          id: 'sumup-card',
          checkoutId: activeCheckoutId,
          locale: 'fr-FR',
          showFooter: true,
          amount: (pendingOrderDraft.totalCents / 100).toFixed(2),
          currency: pendingOrderDraft.currency || 'EUR',
          onResponse: (type: string, body: any) => {
            if (cancelled) return;
            if (type === 'success') {
              verifyCheckoutOnServer(activeCheckoutId, pendingOrderDraft, 'PAID');
            } else if (type === 'error' || type === 'invalid') {
              setCheckoutError(
                body?.message ||
                  'Le paiement par carte n’a pas pu être validé. Vérifie tes informations bancaires ou réessaye.'
              );
            } else if (type === 'fail') {
              setCheckoutError('La transaction a été refusée ou annulée.');
            }
          },
        });
        sumupMountRef.current = instance;
      } catch (err: any) {
        if (!cancelled) {
          setCheckoutError(err?.message || 'Erreur au chargement du module SumUp.');
        }
      }
    };

    mountWidget();
    return () => {
      cancelled = true;
      try {
        sumupMountRef.current?.unmount?.();
      } catch {
        // ignore unmount errors
      }
      sumupMountRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCheckoutId]);

  const handleApplyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    const res = evaluatePromoCodeAdvanced(
      promoInput,
      settings.promoCodes || [],
      subtotalCents,
      customer.email || prefillEmail || ''
    );
    if (res.valid && res.promo) {
      setAppliedPromoCode(res.promo.code);
      setPromoFeedback(
        `Code "${res.promo.code}" appliqué (−${formatPriceCents(res.discountCents, currency)}).`
      );
    } else {
      setAppliedPromoCode('');
      setPromoFeedback(res.error || 'Code promo invalide.');
    }
  };

  const handleStartSumUpPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError(null);

    if (resolvedLines.length === 0) {
      setCheckoutError('Ton panier est vide.');
      return;
    }
    if (hasStockIssue) {
      setCheckoutError('Un ou plusieurs articles dépassent le stock disponible. Ajuste les quantités dans le panier.');
      return;
    }
    if (
      !customer.fullName.trim() ||
      !customer.email.trim() ||
      !customer.addressLine1.trim() ||
      !customer.postalCode.trim() ||
      !customer.city.trim()
    ) {
      setCheckoutError('Merci de renseigner tous les champs obligatoires de livraison.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email.trim())) {
      setCheckoutError('Adresse e-mail invalide.');
      return;
    }
    if (!cgvAccepted) {
      setCheckoutError('Tu dois accepter les Conditions Générales de Vente avant de valider ta commande.');
      return;
    }
    if (!sumupStatus.configured || sumupStatus.blocked) {
      setCheckoutError(
        'Le paiement est temporairement bloqué par sécurité (vérifie la configuration SUMUP_TEST_MODE côté serveur).'
      );
      return;
    }

    setCreatingCheckout(true);
    try {
      const now = Date.now();
      const d = new Date(now);
      const ym = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;
      const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
      const orderNumber = `SK-${ym}-${suffix}`;
      const orderId = `ord_${now}_${suffix.toLowerCase()}`;

      const orderItems: ShopOrderItem[] = resolvedLines.map((l) => ({
        productId: l.product.id,
        ...(l.cartItem.variantId ? { variantId: l.cartItem.variantId } : {}),
        ...(l.variantLabel ? { variantLabel: l.variantLabel } : {}),
        name: l.product.name,
        ...(l.variantSku ? { sku: l.variantSku } : {}),
        ...(l.product.imageUrl ? { imageUrl: l.product.imageUrl } : {}),
        unitPriceCents: l.unitPriceCents,
        quantity: l.cartItem.quantity,
        lineTotalCents: l.lineTotalCents,
      }));

      const res = await fetch('/api/sumup/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amountCents: totalCents,
          currency: currency || 'EUR',
          checkoutReference: orderNumber,
          orderNumber,
          description: `${settings.storeName || 'Sticky & Kawaii'} · ${orderNumber}`,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.checkoutId) {
        setCheckoutError(data?.error || 'Impossible d’ouvrir la session de paiement SumUp.');
        setCreatingCheckout(false);
        return;
      }

      const draftOrder: ShopOrder = {
        id: orderId,
        orderNumber,
        items: orderItems,
        subtotalCents,
        discountCents,
        ...(promoResult.valid && promoResult.promo ? { promoCode: promoResult.promo.code } : {}),
        ...(selectedShippingRule ? { shippingRuleId: selectedShippingRule.id } : {}),
        shippingLabel: selectedShippingRule?.name || 'Livraison atelier',
        shippingCents,
        totalCents,
        currency: currency || 'EUR',
        customer: {
          fullName: customer.fullName.trim(),
          email: customer.email.trim().toLowerCase(),
          ...(customer.phone?.trim() ? { phone: customer.phone.trim() } : {}),
          addressLine1: customer.addressLine1.trim(),
          ...(customer.addressLine2?.trim() ? { addressLine2: customer.addressLine2.trim() } : {}),
          postalCode: customer.postalCode.trim(),
          city: customer.city.trim(),
          countryCode: customer.countryCode,
          ...(customer.customerNote?.trim() ? { customerNote: customer.customerNote.trim() } : {}),
        },
        paymentProvider: 'sumup',
        sumupCheckoutId: data.checkoutId,
        sumupCheckoutReference: data.checkoutReference || orderNumber,
        paymentStatus: 'PENDING',
        fulfillmentStatus: 'pending_payment',
        cgvAcceptedAt: now,
        createdAt: now,
        updatedAt: now,
      };

      setPendingOrderDraft(draftOrder);
      setActiveCheckoutId(data.checkoutId);
    } catch (err: any) {
      setCheckoutError(err?.message || 'Erreur lors de la préparation du paiement.');
    } finally {
      setCreatingCheckout(false);
    }
  };

  // =========================================================================
  // CONFIRMED ORDER RECEIPT (Exact requested wording: "préparé à la main par mes soins.")
  // =========================================================================
  if (confirmedOrder) {
    return (
      <div className="max-w-[920px] mx-auto px-4 sm:px-8 py-10">
        <div className="bg-white border border-[#E5DDD0] rounded-[28px] p-6 sm:p-10 shadow-sm space-y-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-bold text-[#21463A] uppercase tracking-wider">
                {confirmedOrder.isTestOrder ? 'Commande de test validée' : 'Paiement SumUp confirmé'}
              </p>
              <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#21463A]">
                Merci pour ta commande, {confirmedOrder.customer.fullName} !
              </h1>
              <p className="text-sm text-[#5C534A] leading-relaxed">
                Chaque pli est préparé à la main par mes soins.
              </p>
            </div>
          </div>

          {confirmedOrder.isTestOrder && (
            <div className="p-4 bg-amber-50 border-2 border-dashed border-amber-300 rounded-2xl text-xs text-amber-950 flex items-start gap-3">
              <Sparkles className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Commande de Test (Sandbox isolée — Aucun débit bancaire)</p>
                <p className="text-[11px] text-amber-900 leading-relaxed mt-0.5">
                  Cette commande a été enregistrée en environnement de test : aucun prélèvement bancaire n’a été réalisé, ton stock réel n’a pas été décrémenté et aucun colis réel n’est à expédier.
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl text-xs">
            <div>
              <span className="block text-[#5C534A] font-medium">Numéro de commande</span>
              <span className="font-postal-mono font-bold text-[#1E1B18] text-sm tabular-nums select-all">
                {confirmedOrder.orderNumber}
              </span>
            </div>
            <div>
              <span className="block text-[#5C534A] font-medium">Référence SumUp</span>
              <span className="font-postal-mono font-semibold text-[#1E1B18] tabular-nums select-all">
                {confirmedOrder.sumupTransactionCode || confirmedOrder.sumupCheckoutId}
              </span>
            </div>
            <div>
              <span className="block text-[#5C534A] font-medium">Total réglé TTC</span>
              <span className="font-editorial font-bold text-[#C83E4D] text-base tabular-nums">
                {formatPriceCents(confirmedOrder.totalCents, confirmedOrder.currency)}
              </span>
            </div>
          </div>

          <div className="space-y-2.5">
            <h2 className="font-editorial text-lg font-bold text-[#1E1B18]">
              Récapitulatif des créations
            </h2>
            <div className="divide-y divide-[#E5DDD0] border border-[#E5DDD0] rounded-2xl overflow-hidden">
              {confirmedOrder.items.map((it, idx) => (
                <div key={`${it.productId}-${idx}`} className="p-3.5 bg-white flex items-center justify-between gap-4 text-sm">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#1E1B18] truncate">
                      {it.name} {it.variantLabel ? `(${it.variantLabel})` : ''}
                    </p>
                    <p className="text-xs text-[#5C534A] tabular-nums">
                      Quantité : {it.quantity} × {formatPriceCents(it.unitPriceCents, confirmedOrder.currency)}
                    </p>
                  </div>
                  <span className="font-bold text-[#1E1B18] tabular-nums shrink-0">
                    {formatPriceCents(it.lineTotalCents, confirmedOrder.currency)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="p-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl text-xs text-[#5C534A] space-y-1">
            <p className="font-bold text-[#1E1B18]">Adresse d’expédition · {confirmedOrder.shippingLabel}</p>
            <p>{confirmedOrder.customer.fullName}</p>
            <p>{confirmedOrder.customer.addressLine1}</p>
            {confirmedOrder.customer.addressLine2 && <p>{confirmedOrder.customer.addressLine2}</p>}
            <p>
              {confirmedOrder.customer.postalCode} {confirmedOrder.customer.city} ({confirmedOrder.customer.countryCode})
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex flex-wrap gap-2">
              {onOpenTracking && (
                <button
                  type="button"
                  onClick={onOpenTracking}
                  className="px-4 py-2.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] text-xs font-bold rounded-full cursor-pointer"
                >
                  Suivre ma commande
                </button>
              )}
              {onOpenRetraction && (
                <button
                  type="button"
                  onClick={onOpenRetraction}
                  className="px-4 py-2.5 bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] text-[#5C534A] text-xs font-semibold rounded-full cursor-pointer"
                >
                  Droit de rétractation
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={onContinueShopping}
              className="px-6 py-3 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-sm font-bold rounded-full cursor-pointer"
            >
              Retourner à la boutique
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // EMPTY CART STATE
  // =========================================================================
  if (resolvedLines.length === 0) {
    return (
      <div className="max-w-[920px] mx-auto px-4 sm:px-8 py-12">
        <div className="bg-white border border-[#E5DDD0] rounded-[28px] p-8 sm:p-12 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD0] text-[#C83E4D] flex items-center justify-center mx-auto">
            <ShoppingBag className="w-7 h-7" />
          </div>
          <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#21463A]">
            Ton panier est vide
          </h1>
          <p className="text-sm text-[#5C534A] max-w-md mx-auto leading-relaxed">
            Parcours les collections de stickers, cartes postales et papeterie illustrée pour composer ta commande.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={onContinueShopping}
              className="px-6 py-3 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-sm font-bold rounded-full cursor-pointer inline-flex items-center gap-2"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Découvrir tous les produits</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const freeThreshold = settings.freeShippingGlobalThresholdCents || 0;
  const remainingForFree = Math.max(0, freeThreshold - subtotalAfterDiscount);
  const freeProgressPct =
    freeThreshold > 0 ? Math.min(100, Math.round((subtotalAfterDiscount / freeThreshold) * 100)) : 0;

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-10 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={mode === 'checkout' ? onBackToCart : onContinueShopping}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#C83E4D] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{mode === 'checkout' ? 'Revenir au panier' : 'Continuer mes achats'}</span>
        </button>

        <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#21463A]">
          {mode === 'checkout' ? 'Validation de commande & Paiement' : 'Mon Panier'}
        </h1>
      </div>

      {/* Free Shipping Progress Banner */}
      {freeThreshold > 0 && customer.countryCode === 'FR' && (
        <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4 space-y-2 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-semibold text-[#1E1B18]">
            <span className="inline-flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#21463A]" />
              {remainingForFree === 0 ? (
                <span className="text-[#21463A]">Livraison suivie offerte en France débloquée !</span>
              ) : (
                <span>
                  Plus que{' '}
                  <strong className="text-[#C83E4D] tabular-nums">
                    {formatPriceCents(remainingForFree, currency)}
                  </strong>{' '}
                  pour profiter des frais de port offerts en France.
                </span>
              )}
            </span>
            <span className="text-xs text-[#5C534A] tabular-nums">{freeProgressPct}%</span>
          </div>
          <div className="h-2 bg-[#FAF7F2] rounded-full overflow-hidden border border-[#E5DDD0]">
            <div className="h-full bg-[#21463A] transition-all duration-300" style={{ width: `${freeProgressPct}%` }} />
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          {mode === 'cart' ? (
            <div className="bg-white border border-[#E5DDD0] rounded-[24px] divide-y divide-[#E5DDD0] overflow-hidden shadow-2xs">
              {resolvedLines.map((line) => {
                const overStock = line.availableStock < line.cartItem.quantity;
                return (
                  <div
                    key={`${line.product.id}-${line.cartItem.variantId || 'base'}`}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4"
                  >
                    <div className="w-18 h-18 rounded-xl overflow-hidden bg-[#F4EBE4] border border-[#EAE0D5] shrink-0">
                      {line.product.imageUrl ? (
                        <img
                          src={line.product.imageUrl}
                          alt={line.product.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#8E8478]">
                          <Package className="w-6 h-6" />
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0 space-y-1">
                      <h2 className="font-editorial text-base font-bold text-[#1E1B18] truncate">
                        {line.product.name}
                      </h2>
                      {line.variantLabel && (
                        <p className="text-xs font-medium text-[#5C534A]">Déclinaison : {line.variantLabel}</p>
                      )}
                      <p className="text-xs font-semibold text-[#5C534A] tabular-nums">
                        {formatPriceCents(line.unitPriceCents, currency)} / unité · Stock : {line.availableStock}
                      </p>
                      {overStock && (
                        <p className="text-xs font-bold text-[#C83E4D]">
                          Stock insuffisant (maximum {line.availableStock}).
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4">
                      <div className="inline-flex items-center border border-[#D6CEC2] bg-[#FAF7F2] rounded-xl px-1">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQty(
                              line.product.id,
                              line.cartItem.variantId,
                              Math.max(1, line.cartItem.quantity - 1)
                            )
                          }
                          disabled={line.cartItem.quantity <= 1}
                          className="w-8 h-8 flex items-center justify-center text-[#1E1B18] font-bold disabled:opacity-40 cursor-pointer"
                          aria-label="Retirer un exemplaire"
                        >
                          −
                        </button>
                        <span className="px-3 text-xs font-bold tabular-nums">{line.cartItem.quantity}</span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQty(
                              line.product.id,
                              line.cartItem.variantId,
                              Math.min(line.availableStock, line.cartItem.quantity + 1)
                            )
                          }
                          disabled={line.cartItem.quantity >= line.availableStock}
                          className="w-8 h-8 flex items-center justify-center text-[#1E1B18] font-bold disabled:opacity-40 cursor-pointer"
                          aria-label="Ajouter un exemplaire"
                        >
                          +
                        </button>
                      </div>

                      <div className="text-right min-w-[72px]">
                        <span className="font-editorial font-bold text-base text-[#1E1B18] tabular-nums">
                          {formatPriceCents(line.lineTotalCents, currency)}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemoveItem(line.product.id, line.cartItem.variantId)}
                        className="p-2 text-[#8E8478] hover:text-[#C83E4D] rounded-lg hover:bg-rose-50 cursor-pointer"
                        title="Retirer du panier"
                        aria-label="Retirer du panier"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <form onSubmit={handleStartSumUpPayment} className="space-y-6">
              {/* Customer Coordinates */}
              <section className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-7 space-y-4 shadow-2xs">
                <h2 className="font-editorial text-lg sm:text-xl font-bold text-[#1E1B18]">
                  1. Tes coordonnées de livraison
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#1E1B18]">Nom complet *</span>
                    <input
                      type="text"
                      required
                      disabled={Boolean(activeCheckoutId)}
                      value={customer.fullName}
                      onChange={(e) => setCustomer((p) => ({ ...p, fullName: e.target.value }))}
                      placeholder="Prénom et Nom"
                      className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm focus:outline-none select-text disabled:opacity-60"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#1E1B18]">Adresse e-mail *</span>
                    <input
                      type="email"
                      required
                      disabled={Boolean(activeCheckoutId)}
                      value={customer.email}
                      onChange={(e) => setCustomer((p) => ({ ...p, email: e.target.value }))}
                      placeholder="toi@exemple.com"
                      className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm focus:outline-none select-text disabled:opacity-60"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#1E1B18]">Téléphone (suivi transporteur)</span>
                    <input
                      type="tel"
                      disabled={Boolean(activeCheckoutId)}
                      value={customer.phone || ''}
                      onChange={(e) => setCustomer((p) => ({ ...p, phone: e.target.value }))}
                      placeholder="06 00 00 00 00"
                      className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm focus:outline-none select-text disabled:opacity-60"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#1E1B18]">Pays / Zone de livraison *</span>
                    <select
                      disabled={Boolean(activeCheckoutId)}
                      value={customer.countryCode}
                      onChange={(e) =>
                        setCustomer((p) => ({
                          ...p,
                          countryCode: e.target.value as ShopCustomerAddress['countryCode'],
                        }))
                      }
                      className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm focus:outline-none cursor-pointer disabled:opacity-60"
                    >
                      {COUNTRY_OPTIONS.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1E1B18]">Adresse postale *</span>
                  <input
                    type="text"
                    required
                    disabled={Boolean(activeCheckoutId)}
                    value={customer.addressLine1}
                    onChange={(e) => setCustomer((p) => ({ ...p, addressLine1: e.target.value }))}
                    placeholder="Numéro et nom de rue"
                    className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm focus:outline-none select-text disabled:opacity-60"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#1E1B18]">Complément</span>
                    <input
                      type="text"
                      disabled={Boolean(activeCheckoutId)}
                      value={customer.addressLine2 || ''}
                      onChange={(e) => setCustomer((p) => ({ ...p, addressLine2: e.target.value }))}
                      placeholder="Bâtiment, apprt..."
                      className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm focus:outline-none select-text disabled:opacity-60"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#1E1B18]">Code postal *</span>
                    <input
                      type="text"
                      required
                      disabled={Boolean(activeCheckoutId)}
                      value={customer.postalCode}
                      onChange={(e) => setCustomer((p) => ({ ...p, postalCode: e.target.value }))}
                      placeholder="62100"
                      className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm focus:outline-none select-text disabled:opacity-60"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#1E1B18]">Ville *</span>
                    <input
                      type="text"
                      required
                      disabled={Boolean(activeCheckoutId)}
                      value={customer.city}
                      onChange={(e) => setCustomer((p) => ({ ...p, city: e.target.value }))}
                      placeholder="Calais"
                      className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm focus:outline-none select-text disabled:opacity-60"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1E1B18]">Note pour l’atelier (optionnel)</span>
                  <textarea
                    rows={2}
                    disabled={Boolean(activeCheckoutId)}
                    value={customer.customerNote || ''}
                    onChange={(e) => setCustomer((p) => ({ ...p, customerNote: e.target.value }))}
                    placeholder="Mot cadeau, précision pour le facteur..."
                    className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm focus:outline-none select-text disabled:opacity-60"
                  />
                </label>
              </section>

              {/* Shipping Methods */}
              <section className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-7 space-y-4 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-editorial text-lg sm:text-xl font-bold text-[#1E1B18]">
                    2. Mode d’expédition
                  </h2>
                  <span className="text-xs text-[#7D746A] tabular-nums">Poids estimé : {totalWeightGrams} g</span>
                </div>
                <div className="space-y-2.5">
                  {eligibleShippingRules.map((rule) => {
                    const priceForRule = computeRuleShippingCents(
                      rule,
                      subtotalAfterDiscount,
                      settings.freeShippingGlobalThresholdCents
                    );
                    const isChecked = selectedShippingRule?.id === rule.id;
                    return (
                      <label
                        key={rule.id}
                        className={`flex items-start justify-between gap-4 p-4 rounded-2xl border transition-colors cursor-pointer ${
                          isChecked
                            ? 'bg-[#FFF9F6] border-[#C83E4D]'
                            : 'bg-[#FAF7F2] border-[#E5DDD0] hover:border-[#C83E4D]/50'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <input
                            type="radio"
                            name="shippingRule"
                            disabled={Boolean(activeCheckoutId)}
                            checked={isChecked}
                            onChange={() => setSelectedShippingId(rule.id)}
                            className="mt-1 accent-[#C83E4D]"
                          />
                          <div>
                            <p className="text-sm font-bold text-[#1E1B18]">
                              {rule.name}
                              {rule.estimatedDays && (
                                <span className="ml-2 text-xs font-medium text-[#5C534A]">
                                  ({rule.estimatedDays})
                                </span>
                              )}
                            </p>
                            {rule.description && (
                              <p className="text-xs text-[#5C534A] mt-0.5 leading-relaxed">{rule.description}</p>
                            )}
                          </div>
                        </div>
                        <span className="font-editorial font-bold text-sm text-[#1E1B18] tabular-nums shrink-0">
                          {priceForRule === 0 ? 'Offert' : formatPriceCents(priceForRule, currency)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </section>

              {/* Legal Consent + SumUp Payment */}
              <section className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-7 space-y-4 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-editorial text-lg sm:text-xl font-bold text-[#1E1B18] inline-flex items-center gap-2">
                    <CreditCard className="w-5 h-5 text-[#C83E4D]" />
                    <span>3. Paiement sécurisé par SumUp</span>
                  </h2>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#21463A]">
                    <Lock className="w-3.5 h-3.5" />
                    <span>{sumupStatus.testMode ? 'Environnement Test sécurisé' : 'Chiffrement SSL SumUp'}</span>
                  </span>
                </div>

                {sumupStatus.checked && sumupStatus.testMode && !sumupStatus.blocked && (
                  <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-2xl text-xs text-amber-950 flex items-start gap-2.5">
                    <Sparkles className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">MODE TEST ACTIF — Aucun débit bancaire réel</p>
                      <p className="text-[11px] text-amber-900 leading-relaxed mt-0.5">
                        Ta clé SumUp de production est totalement isolée tant que{' '}
                        <code className="font-postal-mono font-bold">SUMUP_TEST_MODE=true</code>. Tu peux tester un paiement accepté, refusé ou annulé en toute sécurité.
                      </p>
                    </div>
                  </div>
                )}

                {sumupStatus.checked && (sumupStatus.blocked || !sumupStatus.configured) && (
                  <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-950 space-y-2">
                    <p className="font-bold flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4 text-[#C83E4D] shrink-0" />
                      <span>Paiement temporairement bloqué par sécurité</span>
                    </p>
                    <p className="leading-relaxed">
                      Vérifie que <code className="font-postal-mono font-bold">SUMUP_TEST_MODE</code> est explicitement défini sur <code className="font-postal-mono font-bold">true</code> (tests) ou <code className="font-postal-mono font-bold">false</code> (production).
                    </p>
                    {isAdmin && onOpenBV && (
                      <button
                        type="button"
                        onClick={() => onOpenBV('import')}
                        className="px-3.5 py-2 bg-[#1E1B18] text-white text-xs font-semibold rounded-xl cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Ouvrir le guide dans le BV</span>
                      </button>
                    )}
                  </div>
                )}

                {hasRetractionExceptionItems && (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      Ton panier contient un ou plusieurs articles soumis à une exception légale au droit de rétractation (article L221-28 du Code de la consommation).
                    </p>
                  </div>
                )}

                {/* Mandatory Unchecked CGV Checkbox */}
                {!activeCheckoutId && (
                  <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] text-xs text-[#1E1B18] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cgvAccepted}
                      onChange={(e) => setCgvAccepted(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-[#C83E4D] shrink-0"
                    />
                    <span className="leading-relaxed">
                      J’ai lu et j’accepte les{' '}
                      <a
                        href="#cgv"
                        onClick={(e) => {
                          e.preventDefault();
                          onOpenLegalPage?.('cgv');
                        }}
                        className="font-bold text-[#C83E4D] underline"
                      >
                        Conditions Générales de Vente (CGV)
                      </a>{' '}
                      ainsi que la{' '}
                      <a
                        href="#politique-confidentialite"
                        onClick={(e) => {
                          e.preventDefault();
                          onOpenLegalPage?.('politique-confidentialite');
                        }}
                        className="font-bold text-[#C83E4D] underline"
                      >
                        Politique de confidentialité
                      </a>
                      . Je reconnais que cette commande comporte une obligation de paiement.
                    </span>
                  </label>
                )}

                {checkoutError && (
                  <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs font-semibold text-[#C83E4D] flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{checkoutError}</span>
                  </div>
                )}

                {!activeCheckoutId ? (
                  <button
                    type="submit"
                    disabled={creatingCheckout || hasStockIssue || !sumupStatus.configured || sumupStatus.blocked}
                    className="w-full py-3.5 px-6 bg-[#C83E4D] hover:bg-[#A9313F] disabled:bg-stone-300 disabled:text-stone-500 text-white text-sm sm:text-base font-bold rounded-full shadow-[0_3px_0_#8B2235] disabled:shadow-none transition-all cursor-pointer inline-flex items-center justify-center gap-2 min-h-[48px]"
                  >
                    {creatingCheckout ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Préparation du paiement sécurisé…</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-5 h-5" />
                        <span>
                          Confirmer et payer (obligation de paiement) · {formatPriceCents(totalCents, currency)}
                        </span>
                      </>
                    )}
                  </button>
                ) : (
                  <div className="space-y-4">
                    <div className="p-3 bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-[#5C534A]">
                        Session : <strong className="font-postal-mono text-[#1E1B18]">{activeCheckoutId}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveCheckoutId(null);
                          setPendingOrderDraft(null);
                          setCheckoutError(null);
                        }}
                        className="text-[#C83E4D] font-semibold hover:underline cursor-pointer"
                      >
                        Modifier l’adresse ou la livraison
                      </button>
                    </div>

                    {activeCheckoutId.startsWith('chk_test_') ? (
                      /* Hardened Safe Sandbox Interactive Simulator with 3 Explicit Outcomes */
                      <div className="bg-[#FFFDF5] border-2 border-dashed border-amber-400 rounded-2xl p-4 sm:p-5 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
                            <strong className="text-xs sm:text-sm font-bold text-amber-950 font-editorial">
                              MODE TEST — Sandbox isolée (aucun débit bancaire)
                            </strong>
                          </div>
                          <span className="text-[10px] font-black uppercase tracking-wider bg-amber-200 text-amber-950 px-2.5 py-0.5 rounded-md">
                            0 € débité
                          </span>
                        </div>

                        <p className="text-xs text-amber-900 leading-relaxed">
                          Choisis le scénario que tu veux tester pour vérifier tout le parcours commande, les e-mails et le Bureau de Vente :
                        </p>

                        <div className="bg-white border border-[#E5DDD0] rounded-xl p-3 space-y-1.5 text-xs">
                          <div className="flex justify-between text-[#5C534A]">
                            <span>Commande test</span>
                            <span className="font-postal-mono font-bold text-[#1E1B18]">
                              {pendingOrderDraft?.orderNumber}
                            </span>
                          </div>
                          <div className="flex justify-between text-[#5C534A]">
                            <span>Client</span>
                            <span className="text-[#1E1B18]">{pendingOrderDraft?.customer.fullName}</span>
                          </div>
                          <div className="flex justify-between text-[#5C534A] pt-1 border-t border-[#F2ECE1]">
                            <span className="font-semibold">Montant simulé</span>
                            <strong className="text-sm font-bold text-[#1E1B18] tabular-nums">
                              {formatPriceCents(pendingOrderDraft?.totalCents || totalCents, currency)}
                            </strong>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <button
                            type="button"
                            disabled={verifyingPayment}
                            onClick={() =>
                              pendingOrderDraft &&
                              verifyCheckoutOnServer(activeCheckoutId, pendingOrderDraft, 'PAID')
                            }
                            className="py-3 px-3 bg-[#21463A] hover:bg-[#18342B] disabled:bg-stone-300 text-white text-xs font-bold rounded-xl transition-all cursor-pointer inline-flex items-center justify-center gap-1.5"
                          >
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>Simuler paiement accepté</span>
                          </button>

                          <button
                            type="button"
                            disabled={verifyingPayment}
                            onClick={() =>
                              pendingOrderDraft &&
                              verifyCheckoutOnServer(activeCheckoutId, pendingOrderDraft, 'FAILED')
                            }
                            className="py-3 px-3 bg-[#C83E4D] hover:bg-[#A9313F] disabled:bg-stone-300 text-white text-xs font-bold rounded-xl transition-all cursor-pointer inline-flex items-center justify-center gap-1.5"
                          >
                            <XCircle className="w-4 h-4 shrink-0" />
                            <span>Simuler paiement refusé</span>
                          </button>

                          <button
                            type="button"
                            disabled={verifyingPayment}
                            onClick={() =>
                              pendingOrderDraft &&
                              verifyCheckoutOnServer(activeCheckoutId, pendingOrderDraft, 'CANCELLED')
                            }
                            className="py-3 px-3 bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] text-[#1E1B18] text-xs font-bold rounded-xl transition-all cursor-pointer inline-flex items-center justify-center gap-1.5"
                          >
                            <Ban className="w-4 h-4 shrink-0 text-[#5C534A]" />
                            <span>Simuler paiement annulé</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      /* Official SumUp Card SDK v2 Container (only used in live mode or official sandbox keys) */
                      <div
                        id="sumup-card"
                        className="min-h-[260px] bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl p-4"
                      />
                    )}

                    {verifyingPayment && !activeCheckoutId.startsWith('chk_test_') && (
                      <p className="text-xs font-semibold text-[#532989] inline-flex items-center gap-2">
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Vérification du règlement auprès de SumUp en cours…</span>
                      </p>
                    )}

                    {pendingOrderDraft && !activeCheckoutId.startsWith('chk_test_') && (
                      <button
                        type="button"
                        disabled={verifyingPayment}
                        onClick={() => verifyCheckoutOnServer(activeCheckoutId, pendingOrderDraft, 'PAID')}
                        className="text-xs font-semibold text-[#5C534A] hover:text-[#1E1B18] underline cursor-pointer"
                      >
                        J’ai validé mon paiement (vérifier le statut maintenant)
                      </button>
                    )}
                  </div>
                )}
              </section>
            </form>
          )}
        </div>

        {/* RIGHT COLUMN: STICKY SUMMARY & PROMO CODE */}
        <aside className="lg:col-span-5 bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-7 space-y-5 shadow-2xs lg:sticky lg:top-20">
          <h2 className="font-editorial text-xl font-bold text-[#1E1B18]">
            Récapitulatif de la commande
          </h2>

          <form onSubmit={handleApplyPromo} className="space-y-2">
            <label className="block text-xs font-semibold text-[#5C534A]">Code promo boutique</label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="w-4 h-4 text-[#8E8478] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  disabled={Boolean(activeCheckoutId)}
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                  placeholder="EX : KAWAII10"
                  className="w-full pl-9 pr-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-xs font-postal-mono uppercase focus:outline-none select-text disabled:opacity-60"
                />
              </div>
              <button
                type="submit"
                disabled={Boolean(activeCheckoutId)}
                className="px-4 py-2 bg-[#1E1B18] hover:bg-[#C83E4D] text-white text-xs font-bold rounded-xl cursor-pointer disabled:opacity-50"
              >
                Appliquer
              </button>
            </div>
            {promoFeedback && (
              <p className={`text-xs font-semibold ${promoResult.valid ? 'text-[#21463A]' : 'text-[#C83E4D]'}`}>
                {promoFeedback}
              </p>
            )}
          </form>

          {mode === 'checkout' && (
            <div className="max-h-56 overflow-y-auto divide-y divide-[#E5DDD0] border-t border-b border-[#E5DDD0] py-1">
              {resolvedLines.map((line) => (
                <div
                  key={`${line.product.id}-${line.cartItem.variantId || 'base'}`}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <span className="text-[#1E1B18] font-medium truncate">
                    {line.product.name}
                    {line.variantLabel ? ` (${line.variantLabel})` : ''} × {line.cartItem.quantity}
                  </span>
                  <span className="font-bold text-[#1E1B18] tabular-nums shrink-0">
                    {formatPriceCents(line.lineTotalCents, currency)}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2.5 text-sm border-t border-[#E5DDD0] pt-4">
            <div className="flex justify-between text-[#5C534A]">
              <span>Sous-total articles</span>
              <span className="font-semibold text-[#1E1B18] tabular-nums">
                {formatPriceCents(subtotalCents, currency)}
              </span>
            </div>

            {discountCents > 0 && (
              <div className="flex justify-between text-[#21463A] font-semibold">
                <span>Remise ({promoResult.promo?.code})</span>
                <span className="tabular-nums">−{formatPriceCents(discountCents, currency)}</span>
              </div>
            )}

            <div className="flex justify-between text-[#5C534A]">
              <span>Frais de port ({selectedShippingRule ? selectedShippingRule.name : 'France'})</span>
              <span className="font-semibold text-[#1E1B18] tabular-nums">
                {shippingCents === 0 ? 'Offert' : formatPriceCents(shippingCents, currency)}
              </span>
            </div>

            <div className="flex justify-between items-baseline border-t border-[#E5DDD0] pt-3">
              <span className="font-editorial text-lg font-bold text-[#1E1B18]">Total TTC</span>
              <span className="font-editorial text-2xl font-bold text-[#C83E4D] tabular-nums">
                {formatPriceCents(totalCents, currency)}
              </span>
            </div>
          </div>

          {mode === 'cart' && (
            <button
              type="button"
              disabled={hasStockIssue}
              onClick={onProceedToCheckout}
              className="w-full py-3.5 px-6 bg-[#C83E4D] hover:bg-[#A9313F] disabled:bg-stone-300 text-white text-sm sm:text-base font-bold rounded-full shadow-[0_3px_0_#8B2235] disabled:shadow-none transition-all cursor-pointer"
            >
              Passer à la commande →
            </button>
          )}

          <p className="text-[11px] text-[#5C534A] text-center leading-relaxed">
            Paiement 100% sécurisé par carte bancaire via SumUp · Droit de rétractation légal de 14 jours.
          </p>
        </aside>
      </div>
    </div>
  );
};
