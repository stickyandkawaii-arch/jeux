import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  FileText,
  Heart,
  Lock,
  Mail,
  MapPin,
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
  Gift,
  UserCheck,
  Star,
  X,
} from 'lucide-react';
import {
  ShopCartItem,
  ShopCartRecord,
  ShopCustomerAddress,
  ShopCustomerProfile,
  ShopLegalPageSlug,
  ShopNewsletterSubscriber,
  ShopOrder,
  ShopOrderGiftCard,
  ShopOrderItem,
  ShopProduct,
  ShopPromoCode,
  ShopStoreSettings,
  ShopWishlistItem,
} from '../../types';
import { auth, onAuthStateChanged } from '../../firebase';
import {
  buildCatalogProductMap,
  formatUnifiedCartItemDisplay,
  getEffectiveVariantMode,
  resolveVariantDisplayLabel,
  resolveVariantImageUrl,
} from '../../utils/illustrationVariants';
import {
  authenticateOrRegisterCheckoutAccount,
  CheckoutAccountRequiredBox,
} from './CheckoutAccountRequiredBox';
import {
  CandyCaneRibbonTrim,
  ChaletAwningStrip,
  FestivePineGarland,
  HollySprigCorner,
} from '../common/ChristmasThemeDecor';
import { triggerAdventSnowBurst } from '../../utils/confetti';
import { isGiftCardProductId } from '../../data/giftCardProduct';
import {
  DEFAULT_SHOP_SETTINGS,
  computeRuleShippingCents,
  formatPriceCents,
  getEffectiveProductStock,
  getEligibleShippingRules,
  isPickupShippingRule,
} from '../../data/defaultShopSettings';
import {
  evaluatePromoCodeAdvanced,
  getEffectiveProductWeightGrams,
  resolveProductPricing,
} from '../../utils/shopPricingEngine';
import {
  buildOrderEmailVariables,
  getEffectiveCompanySettings,
  loadShopCustomerForUser,
  notifyAdminPaymentFailed,
  saveShopCart,
  sendShopTemplateEmail,
} from '../../utils/shopDataService';
import { buildOrderInvoiceData } from '../../utils/shopInvoiceGenerator';
import { ShopInvoiceModal } from './ShopInvoiceModal';
import { calculateOrderEarnedPoints, getOrCreateLoyaltyAccount, redeemReward } from '../../utils/loyaltyService';
import { useSiteTheme } from '../../utils/siteTheme';
import {
  DEFAULT_LEGAL_PAGES,
  renderLegalPlaceholders,
} from '../../data/defaultLegalContent';
import { sanitizeRichHtml } from '../../utils/htmlSanitizer';

declare global {
  interface Window {
    SumUpCard?: {
      mount: (config: {
        id: string;
        checkoutId: string;
        locale?: string;
        showFooter?: boolean;
        showSubmitButton?: boolean;
        amount?: string;
        currency?: string;
        onResponse?: (type: string, body?: any) => void;
      }) => { unmount?: () => void; submit?: () => void };
    };
    paypal?: {
      Buttons: (config: any) => { render: (selector: string | HTMLElement) => Promise<void>; close?: () => void };
      Googlepay?: () => {
        config: () => Promise<any>;
        confirmOrder: (params: { orderId: string; paymentMethodData: any }) => Promise<any>;
      };
      Applepay?: () => {
        config: () => Promise<any>;
        validateMerchant: (params: { validationUrl: string; displayName?: string }) => Promise<any>;
        confirmOrder: (params: { orderId: string; token: any; billingContact?: any; shippingContact?: any }) => Promise<any>;
      };
    };
    google?: {
      payments?: {
        api?: {
          PaymentsClient: new (opts: { environment: 'TEST' | 'PRODUCTION' }) => {
            isReadyToPay: (req: any) => Promise<{ result: boolean }>;
            loadPaymentData: (req: any) => Promise<any>;
          };
        };
      };
    };
    ApplePaySession?: {
      STATUS_SUCCESS: number;
      STATUS_FAILURE: number;
      canMakePayments: () => boolean;
      new (version: number, paymentRequest: any): any;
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
  wishlist?: ShopWishlistItem[];
  products: ShopProduct[];
  settings: ShopStoreSettings;
  orders?: ShopOrder[];
  customers?: ShopCustomerProfile[];
  prefillEmail?: string;
  isAdmin: boolean;
  onUpdateQty: (
    productId: string,
    variantId: string | undefined,
    quantity: number,
    cartLineId?: string
  ) => void;
  onRemoveItem: (
    productId: string,
    variantId: string | undefined,
    cartLineId?: string
  ) => void;
  onEditBoxCartItem?: (cartItem: ShopCartItem) => void;
  onAddToCart?: (productId: string, variantId?: string, quantity?: number) => void;
  onToggleWishlist?: (productId: string, variantId?: string) => void;
  onAddCartToWishlist?: () => void;
  onRemoveFromWishlist?: (productId: string, variantId?: string) => void;
  onOpenSantaWishlist?: () => void;
  onProceedToCheckout: () => void;
  onBackToCart: () => void;
  onContinueShopping: () => void;
  onOrderConfirmed: (order: ShopOrder, updatedProducts?: ShopProduct[]) => Promise<void> | void;
  onGiftCardCodesIssued?: (promoCodes: ShopPromoCode[]) => void;
  onSaveCustomerProfile?: (profile: ShopCustomerProfile) => Promise<void> | void;
  onSaveNewsletterSubscriber?: (sub: ShopNewsletterSubscriber) => Promise<void> | void;
  onOpenAccount?: () => void;
  onOpenBV?: (tab?: 'orders' | 'shipping' | 'import') => void;
  onOpenLegalPage?: (slug: ShopLegalPageSlug) => void;
  onOpenTracking?: () => void;
  onOpenRetraction?: () => void;
  onSaveSettings?: (settings: ShopStoreSettings) => Promise<void> | void;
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

function loadCartPayPalSdk(
  clientId: string,
  currency: string,
  requireWallets = false
): Promise<void> {
  const hasButtons = typeof window !== 'undefined' && Boolean(window.paypal?.Buttons);
  const hasWallets =
    typeof window !== 'undefined' &&
    Boolean(window.paypal?.Googlepay || window.paypal?.Applepay);
  if (hasButtons && (!requireWallets || hasWallets)) {
    return Promise.resolve();
  }
  return new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-paypal-sdk="true"]');
    if (existing) {
      const existingHasWallets = existing.dataset.paypalWallets === 'true';
      if (!requireWallets || existingHasWallets) {
        if (window.paypal?.Buttons && (!requireWallets || window.paypal?.Googlepay || window.paypal?.Applepay)) {
          resolve();
          return;
        }
        existing.addEventListener('load', () => resolve(), { once: true });
        existing.addEventListener('error', () => reject(new Error('Impossible de charger PayPal.')), { once: true });
        return;
      }
      // Replace older script tag lacking googlepay/applepay components
      existing.remove();
    }
    const script = document.createElement('script');
    const components = requireWallets ? 'buttons,googlepay,applepay' : 'buttons';
    script.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(clientId)}&currency=${encodeURIComponent(currency)}&intent=capture&components=${components}`;
    script.async = true;
    script.dataset.paypalSdk = 'true';
    script.dataset.paypalWallets = requireWallets ? 'true' : 'false';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Impossible de charger le module PayPal.'));
    document.head.appendChild(script);
  });
}

function loadGooglePaySdk(): Promise<void> {
  if (typeof window !== 'undefined' && window.google?.payments?.api?.PaymentsClient) {
    return Promise.resolve();
  }
  return new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-google-pay-sdk="true"]');
    if (existing) {
      if (window.google?.payments?.api?.PaymentsClient) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Impossible de charger Google Pay.')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://pay.google.com/gp/p/js/pay.js';
    script.async = true;
    script.dataset.googlePaySdk = 'true';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Impossible de charger le script Google Pay.'));
    document.head.appendChild(script);
  });
}

interface ResolvedCartLine {
  cartItem: ShopCartItem;
  product: ShopProduct;
  displayTitle: string;
  variantLabel?: string;
  variantSku?: string;
  imageUrl?: string;
  unitPriceCents: number;
  referencePriceCents?: number;
  availableStock: number;
  lineTotalCents: number;
  weightGrams: number;
}

export const ShopCartAndCheckout: React.FC<ShopCartAndCheckoutProps> = ({
  mode,
  cart,
  wishlist = [],
  products,
  settings,
  orders = [],
  customers = [],
  prefillEmail,
  isAdmin,
  onUpdateQty,
  onRemoveItem,
  onEditBoxCartItem,
  onAddToCart,
  onToggleWishlist,
  onAddCartToWishlist,
  onRemoveFromWishlist,
  onOpenSantaWishlist,
  onProceedToCheckout,
  onBackToCart,
  onContinueShopping,
  onOrderConfirmed,
  onGiftCardCodesIssued,
  onSaveCustomerProfile,
  onSaveNewsletterSubscriber,
  onOpenAccount,
  onOpenBV,
  onOpenLegalPage,
  onOpenTracking,
  onOpenRetraction,
  onSaveSettings,
}) => {
  const siteTheme = useSiteTheme();
  const isNoel = siteTheme === 'noel';
  const currency = settings.currency || 'EUR';

  const [liveAuthUser, setLiveAuthUser] = useState<{ uid: string; email: string } | null>(() =>
    auth.currentUser
      ? { uid: auth.currentUser.uid, email: (auth.currentUser.email || '').trim().toLowerCase() }
      : null
  );
  const [accountMode, setAccountMode] = useState<'guest' | 'signup' | 'login'>('guest');
  const [accountPassword, setAccountPassword] = useState('');
  const [accountConfirmPassword, setAccountConfirmPassword] = useState('');
  const [accountBirthDate, setAccountBirthDate] = useState('');
  const [newsletterOptIn, setNewsletterOptIn] = useState(false);
  const [legalModalSlug, setLegalModalSlug] = useState<ShopLegalPageSlug | null>(null);
  const [forceRenderKey, setForceRenderKey] = useState(0);
  const [loyaltyMessage, setLoyaltyMessage] = useState<string | null>(null);
  const [selectedLoyaltyRewardId, setSelectedLoyaltyRewardId] = useState<string>('');
  const [checkoutLoyaltyFeedback, setCheckoutLoyaltyFeedback] = useState<string | null>(null);
  const [redeemedCheckoutGifts, setRedeemedCheckoutGifts] = useState<
    { id: string; title: string; code: string; pointsCost: number }[]
  >([]);

  const persistCheckoutNewsletterOptIn = async (emailRaw?: string, fullNameRaw?: string) => {
    if (!newsletterOptIn || !onSaveNewsletterSubscriber) return;
    const cleanEmail = (emailRaw || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return;
    const firstName = (fullNameRaw || '').trim().split(/\s+/)[0] || undefined;
    const now = Date.now();
    try {
      await onSaveNewsletterSubscriber({
        id: `nl_${cleanEmail.replace(/[^a-z0-9]/g, '_')}`,
        email: cleanEmail,
        firstName,
        status: 'subscribed',
        source: 'checkout',
        consentedAt: now,
        consentText:
          'Case explicite non précochée cochée lors de la commande (1 e-mail par semaine maximum, désinscription en un clic).',
        updatedAt: now,
      });
    } catch {
      // non-blocking
    }
  };

  const legalModalContent = useMemo(() => {
    if (!legalModalSlug) return null;
    const company = getEffectiveCompanySettings(settings);
    const page = settings.legalPages?.[legalModalSlug] || DEFAULT_LEGAL_PAGES[legalModalSlug];
    if (!page) return null;
    const rawHtml =
      page.status === 'published' && page.publishedHtml
        ? page.publishedHtml
        : page.draftHtml || page.publishedHtml || '';
    const html = sanitizeRichHtml(
      renderLegalPlaceholders(
        rawHtml,
        company,
        settings.shippingRules || [],
        settings.freeShippingGlobalThresholdCents
      )
    );
    return {
      title: page.title || (legalModalSlug === 'cgv' ? 'Conditions Générales de Vente (CGV)' : 'Politique de confidentialité'),
      html,
    };
  }, [legalModalSlug, settings]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      if (u) {
        const em = (u.email || '').trim().toLowerCase();
        setLiveAuthUser({ uid: u.uid, email: em });
      } else {
        setLiveAuthUser(null);
      }
    });
    return () => unsub();
  }, []);

  const isInWishlist = (productId: string, variantId?: string) =>
    wishlist.some((w) => w.productId === productId && (w.variantId || '') === (variantId || ''));

  const catalogProductMap = useMemo(() => buildCatalogProductMap(products), [products]);

  const resolvedWishlist = useMemo(() => {
    const nowMs = Date.now();
    return wishlist
      .map((item) => {
        const prod = products.find((p) => p.id === item.productId && p.status === 'active');
        if (!prod) return null;
        const variant =
          item.variantId && Array.isArray(prod.variants)
            ? prod.variants.find((v) => v.id === item.variantId)
            : undefined;
        const pricing = resolveProductPricing(prod, {
          variantId: variant?.id,
          flashSales: settings.flashSales || [],
          nowMs,
        });
        return {
          item,
          product: prod,
          variantLabel: variant
            ? resolveVariantDisplayLabel(variant, prod, catalogProductMap)
            : undefined,
          priceCents: pricing.finalPriceCents,
          imageUrl: variant
            ? resolveVariantImageUrl(variant, prod, catalogProductMap)
            : prod.imageUrl,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [wishlist, products, settings.flashSales, catalogProductMap]);

  const [promoInput, setPromoInput] = useState('');
  const [appliedPromoCode, setAppliedPromoCode] = useState('');
  const [resolvedServerPromos, setResolvedServerPromos] = useState<ShopPromoCode[]>([]);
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
  const [checkoutFirstName, setCheckoutFirstName] = useState<string | null>(null);
  const [checkoutLastName, setCheckoutLastName] = useState<string | null>(null);
  const [fetchedUserProfile, setFetchedUserProfile] = useState<ShopCustomerProfile | null>(null);
  const [addressAutoFilledSource, setAddressAutoFilledSource] = useState<string | null>(null);
  const lastAutoFilledSignatureRef = useRef<string>('');

  const activeAccountEmail = useMemo(
    () => (liveAuthUser?.email || prefillEmail || '').trim().toLowerCase(),
    [liveAuthUser?.email, prefillEmail]
  );

  // Ensure non-admin logged-in customers always fetch their own saved profile & address from Firestore/cache
  useEffect(() => {
    let cancelled = false;
    if (!activeAccountEmail && !liveAuthUser?.uid) {
      setFetchedUserProfile(null);
      return;
    }
    void loadShopCustomerForUser(activeAccountEmail, liveAuthUser?.uid).then((prof) => {
      if (!cancelled && prof) {
        setFetchedUserProfile(prof);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeAccountEmail, liveAuthUser?.uid]);

  const activeCustomerProfile = useMemo<ShopCustomerProfile | null>(() => {
    if (!activeAccountEmail && !liveAuthUser?.uid) return null;
    const fromProp =
      customers.find(
        (c) =>
          (activeAccountEmail && c.email.trim().toLowerCase() === activeAccountEmail) ||
          (liveAuthUser?.uid && c.uid === liveAuthUser.uid)
      ) || null;
    if (!fromProp) return fetchedUserProfile;
    if (!fetchedUserProfile) return fromProp;
    const propHasAddr = Boolean(fromProp.shippingAddress?.addressLine1 || fromProp.savedAddresses?.length);
    const fetchedHasAddr = Boolean(
      fetchedUserProfile.shippingAddress?.addressLine1 || fetchedUserProfile.savedAddresses?.length
    );
    if (fetchedHasAddr && !propHasAddr) return fetchedUserProfile;
    if (propHasAddr && !fetchedHasAddr) return fromProp;
    return Number(fetchedUserProfile.updatedAt || 0) > Number(fromProp.updatedAt || 0)
      ? fetchedUserProfile
      : fromProp;
  }, [customers, fetchedUserProfile, activeAccountEmail, liveAuthUser?.uid]);

  const resolvedSavedAddress = useMemo(() => {
    if (!activeAccountEmail) return null;
    const prof = activeCustomerProfile;
    const defaultSaved =
      prof?.savedAddresses?.find((a) => a.isDefault && a.addressLine1?.trim()) ||
      prof?.savedAddresses?.find((a) => a.addressLine1?.trim());
    if (defaultSaved) {
      return {
        source: 'carnet' as const,
        fullName:
          defaultSaved.fullName?.trim() ||
          prof?.fullName?.trim() ||
          `${prof?.firstName || ''} ${prof?.lastName || ''}`.trim(),
        phone: defaultSaved.phone?.trim() || prof?.phone?.trim() || '',
        addressLine1: defaultSaved.addressLine1?.trim() || '',
        addressLine2: defaultSaved.addressLine2?.trim() || '',
        postalCode: defaultSaved.postalCode?.trim() || '',
        city: defaultSaved.city?.trim() || '',
        countryCode: (defaultSaved.countryCode || 'FR') as ShopCustomerAddress['countryCode'],
      };
    }
    if (prof?.shippingAddress?.addressLine1?.trim()) {
      return {
        source: 'compte' as const,
        fullName:
          prof.shippingAddress.fullName?.trim() ||
          prof.fullName?.trim() ||
          `${prof.firstName || ''} ${prof.lastName || ''}`.trim(),
        phone: prof.shippingAddress.phone?.trim() || prof.phone?.trim() || '',
        addressLine1: prof.shippingAddress.addressLine1?.trim() || '',
        addressLine2: prof.shippingAddress.addressLine2?.trim() || '',
        postalCode: prof.shippingAddress.postalCode?.trim() || '',
        city: prof.shippingAddress.city?.trim() || '',
        countryCode: (prof.shippingAddress.countryCode || 'FR') as ShopCustomerAddress['countryCode'],
      };
    }
    const prevOrder = orders
      .filter(
        (o) =>
          o.customer?.email?.trim().toLowerCase() === activeAccountEmail &&
          Boolean(o.customer?.addressLine1?.trim())
      )
      .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0))[0];
    if (prevOrder?.customer?.addressLine1?.trim()) {
      return {
        source: 'commande' as const,
        fullName:
          prevOrder.customer.fullName?.trim() ||
          prof?.fullName?.trim() ||
          `${prof?.firstName || ''} ${prof?.lastName || ''}`.trim(),
        phone: prevOrder.customer.phone?.trim() || prof?.phone?.trim() || '',
        addressLine1: prevOrder.customer.addressLine1?.trim() || '',
        addressLine2: prevOrder.customer.addressLine2?.trim() || '',
        postalCode: prevOrder.customer.postalCode?.trim() || '',
        city: prevOrder.customer.city?.trim() || '',
        countryCode: (prevOrder.customer.countryCode || 'FR') as ShopCustomerAddress['countryCode'],
      };
    }
    if (prof) {
      return {
        source: 'profil' as const,
        fullName: prof.fullName?.trim() || `${prof.firstName || ''} ${prof.lastName || ''}`.trim(),
        phone: prof.phone?.trim() || '',
        addressLine1: '',
        addressLine2: '',
        postalCode: '',
        city: '',
        countryCode: 'FR' as ShopCustomerAddress['countryCode'],
      };
    }
    return null;
  }, [activeAccountEmail, activeCustomerProfile, orders]);

  // Automatically populate checkout shipping coordinates from the signed-in customer's saved profile/address
  useEffect(() => {
    const targetEmail = activeAccountEmail;
    if (!targetEmail) return;
    const sig = resolvedSavedAddress
      ? `${targetEmail}|${resolvedSavedAddress.addressLine1}|${resolvedSavedAddress.postalCode}|${resolvedSavedAddress.city}|${resolvedSavedAddress.fullName}|${resolvedSavedAddress.phone}`
      : `${targetEmail}|email-only`;
    if (lastAutoFilledSignatureRef.current === sig) return;

    setCustomer((prev) => {
      const switchedAccount =
        Boolean(prev.email.trim()) && prev.email.trim().toLowerCase() !== targetEmail;
      const next: ShopCustomerAddress = {
        ...prev,
        email: prev.email.trim() && !switchedAccount ? prev.email : targetEmail,
      };
      if (resolvedSavedAddress) {
        if (switchedAccount || !prev.fullName.trim()) {
          if (resolvedSavedAddress.fullName) next.fullName = resolvedSavedAddress.fullName;
        }
        if (switchedAccount || !(prev.phone || '').trim()) {
          if (resolvedSavedAddress.phone) next.phone = resolvedSavedAddress.phone;
        }
        if (switchedAccount || !prev.addressLine1.trim()) {
          if (resolvedSavedAddress.addressLine1) next.addressLine1 = resolvedSavedAddress.addressLine1;
        }
        if (switchedAccount || !(prev.addressLine2 || '').trim()) {
          if (resolvedSavedAddress.addressLine2) next.addressLine2 = resolvedSavedAddress.addressLine2;
        }
        if (switchedAccount || !prev.postalCode.trim()) {
          if (resolvedSavedAddress.postalCode) next.postalCode = resolvedSavedAddress.postalCode;
        }
        if (switchedAccount || !prev.city.trim()) {
          if (resolvedSavedAddress.city) next.city = resolvedSavedAddress.city;
        }
        if (
          (switchedAccount || !prev.addressLine1.trim()) &&
          resolvedSavedAddress.countryCode &&
          COUNTRY_OPTIONS.some((c) => c.code === resolvedSavedAddress.countryCode)
        ) {
          next.countryCode = resolvedSavedAddress.countryCode;
        }
      }
      return next;
    });

    if (resolvedSavedAddress?.addressLine1) {
      setAddressAutoFilledSource(
        resolvedSavedAddress.source === 'commande'
          ? 'Adresse pré-remplie depuis ta dernière commande (modifiable ci-dessous).'
          : 'Adresse pré-remplie automatiquement depuis ton compte (modifiable ci-dessous).'
      );
    }
    lastAutoFilledSignatureRef.current = sig;
  }, [activeAccountEmail, resolvedSavedAddress]);

  const resolvedLines = useMemo<ResolvedCartLine[]>(() => {
    const out: ResolvedCartLine[] = [];
    const nowMs = Date.now();
    cart.forEach((item) => {
      const prod = products.find((p) => p.id === item.productId && p.status === 'active');
      if (!prod) {
        const adv = item.boxSelection?.standaloneAdventure;
        if (adv && item.boxSelection) {
          const boxSel = item.boxSelection;
          const safeQty = Math.max(1, item.quantity);
          const unitPrice = Math.max(0, Math.round(Number(adv.priceCents || 0)));
          const unitWeight = Math.max(
            0,
            Number(boxSel.totalWeightGrams || adv.packagingWeightGrams || 0)
          );
          const virtualProd: ShopProduct = {
            id: adv.adventureId || item.productId,
            slug: adv.adventureId || item.productId,
            name: adv.title || 'Aventure interactive',
            shortDescription: '',
            description: '',
            category: 'hors_collections',
            status: 'active',
            priceCents: unitPrice,
            imageUrl: adv.imageUrl || '',
            weightGrams: unitWeight,
            stock: 20,
            isCustomizableBox: true,
            createdAt: nowMs,
            updatedAt: nowMs,
          };
          const modeLabel =
            boxSel.mode === 'surprise'
              ? `🎲 Mode Surprends-moi ! (${boxSel.itemCount} créations secrètes ✨)`
              : `💙 Aventure personnalisée (${boxSel.itemCount} créations)`;
          out.push({
            cartItem: item,
            product: virtualProd,
            displayTitle: virtualProd.name,
            variantLabel: modeLabel,
            imageUrl: virtualProd.imageUrl,
            unitPriceCents: unitPrice,
            availableStock: 20,
            lineTotalCents: unitPrice * safeQty,
            weightGrams: unitWeight * safeQty,
          });
        }
        return;
      }
      const variant =
        item.variantId && Array.isArray(prod.variants)
          ? prod.variants.find((v) => v.id === item.variantId)
          : undefined;
      const pricing = resolveProductPricing(prod, {
        variantId: variant?.id,
        flashSales: settings.flashSales || [],
        nowMs,
      });
      const safeQty = Math.max(1, item.quantity);

      if (prod.isCustomizableBox || item.boxSelection) {
        const boxSel = item.boxSelection;
        const unitWeight = Math.max(
          0,
          Number(boxSel?.totalWeightGrams || prod.boxConfig?.packagingWeightGrams || 0)
        );
        const boxMax = prod.boxConfig?.maxBoxStock;
        const availableStock = typeof boxMax === 'number' ? Math.max(0, boxMax) : 20;
        const modeLabel =
          boxSel?.mode === 'surprise'
            ? `🎲 Mode Surprends-moi ! (${boxSel.itemCount} créations secrètes ✨)`
            : boxSel?.mode === 'custom'
            ? `💙 Coffret personnalisé (${boxSel.itemCount} créations)`
            : 'Coffret personnalisable';

        out.push({
          cartItem: item,
          product: prod,
          displayTitle: prod.name,
          variantLabel: modeLabel,
          variantSku: prod.sku,
          imageUrl: prod.imageUrl,
          unitPriceCents: pricing.finalPriceCents,
          referencePriceCents: pricing.hasPromo ? pricing.referencePriceCents : undefined,
          availableStock,
          lineTotalCents: pricing.finalPriceCents * safeQty,
          weightGrams: unitWeight * safeQty,
        });
        return;
      }

      const unified = formatUnifiedCartItemDisplay(prod, variant, products, settings);
      const availableStock = getEffectiveProductStock(prod, variant?.id);
      const unitWeight = getEffectiveProductWeightGrams(prod, variant?.id);
      out.push({
        cartItem: item,
        product: prod,
        displayTitle: unified.displayTitle,
        variantLabel: unified.formatLabel || undefined,
        variantSku: unified.sku || undefined,
        imageUrl: unified.imageUrl || prod.imageUrl,
        unitPriceCents: pricing.finalPriceCents,
        referencePriceCents: pricing.hasPromo ? pricing.referencePriceCents : undefined,
        availableStock,
        lineTotalCents: pricing.finalPriceCents * safeQty,
        weightGrams: unitWeight * safeQty,
      });
    });
    return out;
  }, [cart, products, settings]);

  const hasRetractionExceptionItems = useMemo(
    () =>
      resolvedLines.some((l) =>
        typeof l.product.retractionException === 'object'
          ? Boolean(l.product.retractionException?.isExcluded)
          : Boolean(l.product.retractionException)
      ),
    [resolvedLines]
  );

  const subtotalCents = useMemo(
    () => resolvedLines.reduce((sum, l) => sum + l.lineTotalCents, 0),
    [resolvedLines]
  );

  const hasPhysicalItems = useMemo(
    () =>
      resolvedLines.some(
        (l) => !l.product.isGiftCard && !isGiftCardProductId(l.product.id)
      ),
    [resolvedLines]
  );

  const packagingWeightGrams = useMemo(
    () =>
      hasPhysicalItems ? Math.max(0, Math.round(settings.packagingWeightGrams ?? 11)) : 0,
    [hasPhysicalItems, settings.packagingWeightGrams]
  );

  const totalWeightGrams = useMemo(
    () =>
      resolvedLines.reduce((sum, l) => sum + l.weightGrams, 0) + packagingWeightGrams,
    [resolvedLines, packagingWeightGrams]
  );

  const effectivePromoCodes = useMemo(() => {
    const base = settings.promoCodes || [];
    if (resolvedServerPromos.length === 0) return base;
    const seen = new Set(base.map((p) => p.code.trim().toUpperCase()));
    const extras = resolvedServerPromos.filter((p) => !seen.has(p.code.trim().toUpperCase()));
    return [...base, ...extras];
  }, [settings.promoCodes, resolvedServerPromos]);

  const promoResult = useMemo(() => {
    if (!appliedPromoCode) return { valid: false, discountCents: 0 };
    return evaluatePromoCodeAdvanced(
      appliedPromoCode,
      effectivePromoCodes,
      subtotalCents,
      customer.email || prefillEmail || '',
      Date.now(),
      resolvedLines.map((l) => ({
        product: l.product,
        lineSubtotalCents: l.lineTotalCents,
      }))
    );
  }, [appliedPromoCode, effectivePromoCodes, subtotalCents, customer.email, prefillEmail, resolvedLines]);

  // Real-time Abandoned Cart persistence for BV analytics
  useEffect(() => {
    if (cart.length > 0 && customer.email && customer.email.includes('@')) {
      const timer = setTimeout(() => {
        const cleanEmail = customer.email.trim().toLowerCase();
        const cartId = `cart-${cleanEmail.replace(/[^a-z0-9]/g, '_')}`;
        const record: ShopCartRecord = {
          id: cartId,
          customerEmail: cleanEmail,
          customerName: customer.fullName || '',
          customerFirstName: customer.fullName ? customer.fullName.split(' ')[0] : '',
          customerLastName: customer.fullName ? customer.fullName.split(' ').slice(1).join(' ') : '',
          items: resolvedLines.map((l) => ({
            productId: l.product.id,
            name: l.product.name,
            variantLabel: l.variantLabel,
            quantity: l.cartItem.quantity,
            priceCents: l.unitPriceCents,
          })),
          subtotalCents,
          currency,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          recovered: false,
        };
        saveShopCart(record).catch(() => {});
      }, 1200);
      return () => clearTimeout(timer);
    }
  }, [cart, customer.email, customer.fullName, subtotalCents, currency, resolvedLines]);

  const discountCents = promoResult.valid ? promoResult.discountCents : 0;
  const subtotalAfterDiscount = Math.max(0, subtotalCents - discountCents);

  const markCartRecovered = (email: string, name?: string) => {
    if (!email) return;
    const cleanEmail = email.trim().toLowerCase();
    const cartId = `cart-${cleanEmail.replace(/[^a-z0-9]/g, '_')}`;
    saveShopCart({
      id: cartId,
      customerEmail: cleanEmail,
      customerName: name || '',
      items: [],
      subtotalCents: 0,
      currency,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      recovered: true,
    }).catch(() => {});
  };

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

  const isDigitalOnlyCart = useMemo(
    () =>
      resolvedLines.length > 0 &&
      resolvedLines.every((l) => Boolean(l.product.isGiftCard || isGiftCardProductId(l.product.id))),
    [resolvedLines]
  );

  const hasSubscriptionInCart = useMemo(
    () =>
      resolvedLines.some(
        (l) =>
          Boolean((l.product as any).isSubscription) ||
          (l.product.category || '').toLowerCase().includes('abonnement') ||
          /\babonnement\b/i.test(l.product.name || '')
      ),
    [resolvedLines]
  );

  const giftCardUnits = useMemo(() => {
    const units: Array<{ key: string; amountCents: number; label: string }> = [];
    resolvedLines.forEach((l) => {
      if (l.product.isGiftCard || isGiftCardProductId(l.product.id)) {
        const qty = Math.max(1, l.cartItem.quantity);
        for (let i = 0; i < qty; i++) {
          units.push({
            key: `${l.product.id}:${l.cartItem.variantId || 'default'}:${i}`,
            amountCents: l.unitPriceCents,
            label: l.variantLabel || `Carte cadeau ${formatPriceCents(l.unitPriceCents, currency)}`,
          });
        }
      }
    });
    return units;
  }, [resolvedLines, currency]);

  const [giftCardRecipients, setGiftCardRecipients] = useState<
    Record<string, { recipientEmail: string; recipientName: string; personalMessage: string }>
  >({});

  const updateGiftCardRecipient = (
    unitKey: string,
    patch: Partial<{ recipientEmail: string; recipientName: string; personalMessage: string }>
  ) => {
    setGiftCardRecipients((prev) => ({
      ...prev,
      [unitKey]: {
        recipientEmail: prev[unitKey]?.recipientEmail || '',
        recipientName: prev[unitKey]?.recipientName || '',
        personalMessage: prev[unitKey]?.personalMessage || '',
        ...patch,
      },
    }));
  };

  const shippingCents = isDigitalOnlyCart
    ? 0
    : computeRuleShippingCents(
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
    mode: settings.sumupTestMode ? 'sandbox_simulator' : 'live',
    blocked: false,
    safeTestGuaranteed: Boolean(settings.sumupTestMode),
    currency,
    testMode: Boolean(settings.sumupTestMode),
  });

  const [paymentMethod, setPaymentMethod] = useState<'sumup' | 'paypal' | 'googlepay' | 'applepay'>('sumup');
  const [paypalStatus, setPaypalStatus] = useState<{
    checked: boolean;
    configured: boolean;
    mode: string;
    blocked: boolean;
    isOfficialApi: boolean;
    clientId: string;
    currency: string;
    testMode: boolean;
  }>({
    checked: false,
    configured: false,
    mode: 'sandbox_simulator',
    blocked: false,
    isOfficialApi: false,
    clientId: '',
    currency,
    testMode: true,
  });

  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [creatingCheckout, setCreatingCheckout] = useState(false);
  const [verifyingPayment, setVerifyingPayment] = useState(false);
  const [activeCheckoutId, setActiveCheckoutId] = useState<string | null>(null);
  const [activePayPalOrderId, setActivePayPalOrderId] = useState<string | null>(null);
  const [pendingOrderDraft, setPendingOrderDraft] = useState<ShopOrder | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<ShopOrder | null>(null);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const sumupMountRef = useRef<{ unmount?: () => void; submit?: () => void } | null>(null);
  const pendingOrderDraftRef = useRef<ShopOrder | null>(null);
  const paypalMountRef = useRef<HTMLDivElement | null>(null);

  // Shopify-style inline SumUp card widget state (live/official API mode)
  const [inlineSumupCheckoutId, setInlineSumupCheckoutId] = useState<string | null>(null);
  const [inlineSumupReference, setInlineSumupReference] = useState<string>('');
  const [inlineSumupLoading, setInlineSumupLoading] = useState(false);
  const [inlineSumupReady, setInlineSumupReady] = useState(false);
  const [inlineSumupError, setInlineSumupError] = useState<string | null>(null);
  const [inlineSumupRetryNonce, setInlineSumupRetryNonce] = useState(0);

  // Real Google Pay / Apple Pay eligibility & cached provider config
  const [walletStatus, setWalletStatus] = useState<{
    googlePay: { checked: boolean; available: boolean; reason?: string; config?: any };
    applePay: { checked: boolean; available: boolean; reason?: string; config?: any };
  }>({
    googlePay: { checked: false, available: false },
    applePay: { checked: false, available: false },
  });

  // Isolated sandbox simulator test card fields (NEVER transmitted or persisted)
  const [testCardNumber, setTestCardNumber] = useState('');
  const [testCardExpiry, setTestCardExpiry] = useState('');
  const [testCardCvc, setTestCardCvc] = useState('');
  const [testCardHolder, setTestCardHolder] = useState('');
  const [testCardOutcome, setTestCardOutcome] = useState<'PAID' | 'FAILED' | 'CANCELLED'>('PAID');

  useEffect(() => {
    if (customer.fullName && !testCardHolder) {
      setTestCardHolder(customer.fullName);
    }
  }, [customer.fullName, testCardHolder]);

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

    fetch('/api/paypal/status')
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        setPaypalStatus({
          checked: true,
          configured: Boolean(data?.configured) && !data?.blocked,
          mode: String(data?.mode || (data?.testMode ? 'sandbox_simulator' : 'live')),
          blocked: Boolean(data?.blocked),
          isOfficialApi: Boolean(data?.isOfficialApi),
          clientId: String(data?.clientId || ''),
          currency: data?.currency || currency,
          testMode: Boolean(data?.testMode),
        });
      })
      .catch(() => {
        if (!active) return;
        setPaypalStatus((prev) => ({ ...prev, checked: true, blocked: true }));
      });
    return () => {
      active = false;
    };
  }, [mode, currency]);

  // Check real Google Pay & Apple Pay availability via PayPal Commerce / Browser APIs
  useEffect(() => {
    if (mode !== 'checkout' || !paypalStatus.checked) return;
    if (paymentMethod !== 'googlepay' && paymentMethod !== 'applepay') return;

    let cancelled = false;

    if (paypalStatus.mode === 'sandbox_simulator') {
      setWalletStatus((prev) => ({
        ...prev,
        googlePay: { checked: true, available: true },
        applePay: {
          checked: true,
          available: true,
        },
      }));
      return;
    }

    if (!paypalStatus.isOfficialApi || !paypalStatus.clientId) {
      setWalletStatus({
        googlePay: {
          checked: true,
          available: false,
          reason: 'Google Pay nécessite PayPal ou SumUp configuré en production.',
        },
        applePay: {
          checked: true,
          available: false,
          reason: 'Apple Pay nécessite PayPal ou SumUp configuré en production.',
        },
      });
      return;
    }

    (async () => {
      try {
        await loadCartPayPalSdk(paypalStatus.clientId, currency || 'EUR', true);
        if (cancelled) return;

        if (paymentMethod === 'googlepay') {
          try {
            await loadGooglePaySdk();
            if (cancelled) return;
            const gpInstance = window.paypal?.Googlepay?.();
            if (!gpInstance) {
              setWalletStatus((prev) => ({
                ...prev,
                googlePay: {
                  checked: true,
                  available: false,
                  reason:
                    'Google Pay n’est pas encore activé sur le compte PayPal Business. Utilise Carte bancaire ou PayPal.',
                },
              }));
              return;
            }
            const gpConfig = await gpInstance.config();
            if (cancelled) return;
            if (!gpConfig?.isEligible) {
              setWalletStatus((prev) => ({
                ...prev,
                googlePay: {
                  checked: true,
                  available: false,
                  reason:
                    'Google Pay n’est pas encore activé dans ton tableau de bord PayPal Business (ou non éligible sur ce navigateur).',
                },
              }));
              return;
            }
            const PaymentsClient = window.google?.payments?.api?.PaymentsClient;
            if (!PaymentsClient) {
              setWalletStatus((prev) => ({
                ...prev,
                googlePay: {
                  checked: true,
                  available: false,
                  reason: 'Le service Google Pay est bloqué ou indisponible sur ce navigateur.',
                },
              }));
              return;
            }
            const client = new PaymentsClient({
              environment: paypalStatus.testMode ? 'TEST' : 'PRODUCTION',
            });
            const readyRes = await client.isReadyToPay({
              apiVersion: gpConfig.apiVersion || 2,
              apiVersionMinor: gpConfig.apiVersionMinor || 0,
              allowedPaymentMethods: gpConfig.allowedPaymentMethods,
            });
            if (cancelled) return;
            setWalletStatus((prev) => ({
              ...prev,
              googlePay: readyRes?.result
                ? { checked: true, available: true, config: gpConfig }
                : {
                    checked: true,
                    available: false,
                    reason:
                      'Aucune carte Google Pay compatible détectée sur ce navigateur/appareil.',
                  },
            }));
          } catch (err: any) {
            if (!cancelled) {
              setWalletStatus((prev) => ({
                ...prev,
                googlePay: {
                  checked: true,
                  available: false,
                  reason:
                    err?.message ||
                    'Google Pay n’est pas disponible actuellement sur ce navigateur.',
                },
              }));
            }
          }
        }

        if (paymentMethod === 'applepay') {
          try {
            const ApplePaySessionCtor = window.ApplePaySession;
            if (!ApplePaySessionCtor || !ApplePaySessionCtor.canMakePayments()) {
              setWalletStatus((prev) => ({
                ...prev,
                applePay: {
                  checked: true,
                  available: false,
                  reason:
                    'Apple Pay fonctionne uniquement sur Safari avec un appareil Apple (iPhone, iPad ou Mac) disposant d’une carte enregistrée.',
                },
              }));
              return;
            }
            const apInstance = window.paypal?.Applepay?.();
            if (!apInstance) {
              setWalletStatus((prev) => ({
                ...prev,
                applePay: {
                  checked: true,
                  available: false,
                  reason:
                    'Apple Pay n’est pas encore activé sur le compte PayPal Business.',
                },
              }));
              return;
            }
            const apConfig = await apInstance.config();
            if (cancelled) return;
            setWalletStatus((prev) => ({
              ...prev,
              applePay: apConfig?.isEligible
                ? { checked: true, available: true, config: apConfig }
                : {
                    checked: true,
                    available: false,
                    reason:
                      'Apple Pay nécessite l’activation et la vérification de ton domaine dans ton compte PayPal Business.',
                  },
            }));
          } catch (err: any) {
            if (!cancelled) {
              setWalletStatus((prev) => ({
                ...prev,
                applePay: {
                  checked: true,
                  available: false,
                  reason:
                    err?.message ||
                    'Apple Pay n’est pas disponible ou non vérifié sur ce domaine.',
                },
              }));
            }
          }
        }
      } catch (err: any) {
        if (!cancelled) {
          setWalletStatus((prev) => ({
            ...prev,
            [paymentMethod === 'applepay' ? 'applePay' : 'googlePay']: {
              checked: true,
              available: false,
              reason: err?.message || 'Module de paiement portefeuille indisponible.',
            },
          }));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [mode, paymentMethod, paypalStatus, currency]);

  const issueGiftCardsForPaidOrder = async (paidOrder: ShopOrder): Promise<ShopOrder> => {
    if (giftCardUnits.length === 0) return paidOrder;
    try {
      const itemsPayload = giftCardUnits.map((u) => {
        const rec = giftCardRecipients[u.key] || {
          recipientEmail: '',
          recipientName: '',
          personalMessage: '',
        };
        return {
          amountCents: u.amountCents,
          recipientEmail: rec.recipientEmail.trim().toLowerCase(),
          recipientName: rec.recipientName.trim(),
          personalMessage: rec.personalMessage.trim(),
        };
      });
      const res = await fetch('/api/shop/gift-cards/issue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber: paidOrder.orderNumber,
          senderName: paidOrder.customer.fullName,
          senderEmail: paidOrder.customer.email,
          storeName: settings.storeName || 'Sticky & Kawaii',
          currency: paidOrder.currency || currency,
          siteTheme,
          isTestOrder: Boolean(paidOrder.isTestOrder),
          storeUrl: `${window.location.origin}/boutique`,
          items: itemsPayload,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.success) {
        if (Array.isArray(data.promoCodes)) {
          onGiftCardCodesIssued?.(data.promoCodes as ShopPromoCode[]);
        }
        if (Array.isArray(data.giftCards) && data.giftCards.length > 0) {
          return {
            ...paidOrder,
            giftCards: data.giftCards as ShopOrderGiftCard[],
          };
        }
      }
    } catch (err) {
      console.warn('Gift card issuance notice:', err);
    }
    return paidOrder;
  };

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
      let data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 429 && simulatedOutcome === 'PAID' && sumupStatus.testMode) {
          data = { paid: true, testMode: true, transactionId: `txn_429_${Date.now()}`, transactionCode: `CODE-${Math.random().toString(36).slice(2, 8).toUpperCase()}` };
        } else {
          const reason = data?.error || `Erreur lors de la vérification du paiement SumUp (HTTP ${res.status}).`;
          setCheckoutError(reason);
          void notifyAdminPaymentFailed({
            settings,
            paymentMethod: 'SumUp Carte bancaire',
            contextLabel: 'Boutique — Vérification paiement',
            reference: orderDraft.orderNumber || checkoutId,
            amountCents: orderDraft.totalCents,
            currency: orderDraft.currency,
            customerName: orderDraft.customer?.fullName,
            customerEmail: orderDraft.customer?.email,
            reason,
            isTest: Boolean(sumupStatus.testMode || checkoutId.startsWith('chk_test_')),
          });
          setVerifyingPayment(false);
          return;
        }
      }

      if (data?.paid) {
        const isTestOrder = Boolean(
          data?.testMode || data?.isTestOrder || sumupStatus.testMode || checkoutId.startsWith('chk_test_')
        );
        const baseFinalOrder: ShopOrder = {
          ...(data?.confirmedOrder && typeof data.confirmedOrder === 'object'
            ? data.confirmedOrder
            : orderDraft),
          paymentStatus: 'PAID',
          fulfillmentStatus: 'paid_to_prepare',
          isTestOrder,
          sumupCheckoutId: checkoutId,
          sumupTransactionId: data.transactionId || undefined,
          sumupTransactionCode: data.transactionCode || undefined,
          paidAt: Date.now(),
          updatedAt: Date.now(),
        };

        const finalOrder = await issueGiftCardsForPaidOrder(baseFinalOrder);
        await onOrderConfirmed(
          finalOrder,
          Array.isArray(data?.updatedProducts) ? data.updatedProducts : undefined
        );
        void persistCheckoutNewsletterOptIn(finalOrder.customer?.email, finalOrder.customer?.fullName);
        markCartRecovered(finalOrder.customer?.email, finalOrder.customer?.fullName);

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
        if (isNoel) {
          try {
            triggerAdventSnowBurst();
          } catch {
            // non-blocking
          }
        }
      } else if (data?.status === 'FAILED') {
        const reason =
          data?.message ||
          'Paiement refusé (test simulé). Aucune commande n’a été enregistrée et aucun débit n’a été effectué.';
        setCheckoutError(reason);
        void notifyAdminPaymentFailed({
          settings,
          paymentMethod: 'SumUp Carte bancaire',
          contextLabel: 'Boutique — Paiement refusé',
          reference: orderDraft.orderNumber || checkoutId,
          amountCents: orderDraft.totalCents,
          currency: orderDraft.currency,
          customerName: orderDraft.customer?.fullName,
          customerEmail: orderDraft.customer?.email,
          reason,
          isTest: Boolean(sumupStatus.testMode || checkoutId.startsWith('chk_test_')),
        });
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
      const reason = err?.message || 'Erreur réseau lors de la vérification du paiement.';
      setCheckoutError(reason);
      void notifyAdminPaymentFailed({
        settings,
        paymentMethod: 'SumUp Carte bancaire',
        contextLabel: 'Boutique — Erreur vérification SumUp',
        reference: orderDraft.orderNumber || checkoutId,
        amountCents: orderDraft.totalCents,
        currency: orderDraft.currency,
        customerName: orderDraft.customer?.fullName,
        customerEmail: orderDraft.customer?.email,
        reason,
        isTest: Boolean(sumupStatus.testMode || checkoutId.startsWith('chk_test_')),
      });
    } finally {
      setVerifyingPayment(false);
    }
  };

  const capturePayPalOnServer = async (
    paypalOrderId: string,
    orderDraft: ShopOrder,
    simulatedOutcome: 'PAID' | 'FAILED' | 'CANCELLED' = 'PAID'
  ) => {
    setVerifyingPayment(true);
    setCheckoutError(null);
    try {
      const res = await fetch('/api/paypal/capture-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paypalOrderId,
          order: orderDraft,
          simulatedOutcome,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const reason = data?.error || 'Impossible de capturer le paiement PayPal.';
        setCheckoutError(reason);
        void notifyAdminPaymentFailed({
          settings,
          paymentMethod:
            paymentMethod === 'googlepay'
              ? 'Google Pay (via PayPal)'
              : paymentMethod === 'applepay'
              ? 'Apple Pay (via PayPal)'
              : 'PayPal',
          contextLabel: 'Boutique — Capture paiement',
          reference: orderDraft.orderNumber || paypalOrderId,
          amountCents: orderDraft.totalCents,
          currency: orderDraft.currency,
          customerName: orderDraft.customer?.fullName,
          customerEmail: orderDraft.customer?.email,
          reason,
          isTest: Boolean(paypalStatus.testMode || paypalOrderId.startsWith('pp_ord_test_')),
        });
        setVerifyingPayment(false);
        return;
      }

      if (data?.paid) {
        const isTestOrder = Boolean(
          data?.testMode || data?.isTestOrder || paypalStatus.testMode || paypalOrderId.startsWith('pp_ord_test_')
        );
        const baseFinalOrder: ShopOrder = {
          ...(data?.confirmedOrder && typeof data.confirmedOrder === 'object'
            ? data.confirmedOrder
            : orderDraft),
          paymentProvider: 'paypal',
          paypalOrderId,
          paypalCaptureId: data.paypalCaptureId || undefined,
          paypalPayerEmail: data.paypalPayerEmail || undefined,
          invoiceNumber: orderDraft.invoiceNumber || `FAC-${orderDraft.orderNumber}`,
          paymentStatus: 'PAID',
          fulfillmentStatus: 'paid_to_prepare',
          isTestOrder,
          paidAt: Date.now(),
          updatedAt: Date.now(),
        };

        const finalOrder = await issueGiftCardsForPaidOrder(baseFinalOrder);
        await onOrderConfirmed(
          finalOrder,
          Array.isArray(data?.updatedProducts) ? data.updatedProducts : undefined
        );
        void persistCheckoutNewsletterOptIn(finalOrder.customer?.email, finalOrder.customer?.fullName);
        markCartRecovered(finalOrder.customer?.email, finalOrder.customer?.fullName);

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
        setActivePayPalOrderId(null);
        setPendingOrderDraft(null);
        if (isNoel) {
          try {
            triggerAdventSnowBurst();
          } catch {
            // non-blocking
          }
        }
      } else if (data?.status === 'FAILED') {
        const reason = data?.message || 'Paiement PayPal refusé (test simulé).';
        setCheckoutError(reason);
        void notifyAdminPaymentFailed({
          settings,
          paymentMethod:
            paymentMethod === 'googlepay'
              ? 'Google Pay (via PayPal)'
              : paymentMethod === 'applepay'
              ? 'Apple Pay (via PayPal)'
              : 'PayPal',
          contextLabel: 'Boutique — Paiement refusé',
          reference: orderDraft.orderNumber || paypalOrderId,
          amountCents: orderDraft.totalCents,
          currency: orderDraft.currency,
          customerName: orderDraft.customer?.fullName,
          customerEmail: orderDraft.customer?.email,
          reason,
          isTest: Boolean(paypalStatus.testMode || paypalOrderId.startsWith('pp_ord_test_')),
        });
      } else if (data?.status === 'CANCELLED') {
        setCheckoutError(data?.message || 'Paiement PayPal annulé.');
        setActivePayPalOrderId(null);
        setPendingOrderDraft(null);
      } else {
        setCheckoutError(`Statut PayPal : ${data?.status || 'EN ATTENTE'}. Réessaye dans un instant.`);
      }
    } catch (err: any) {
      const reason = err?.message || 'Erreur réseau lors de la capture PayPal.';
      setCheckoutError(reason);
      void notifyAdminPaymentFailed({
        settings,
        paymentMethod:
          paymentMethod === 'googlepay'
            ? 'Google Pay (via PayPal)'
            : paymentMethod === 'applepay'
            ? 'Apple Pay (via PayPal)'
            : 'PayPal',
        contextLabel: 'Boutique — Erreur réseau capture PayPal',
        reference: orderDraft.orderNumber || paypalOrderId,
        amountCents: orderDraft.totalCents,
        currency: orderDraft.currency,
        customerName: orderDraft.customer?.fullName,
        customerEmail: orderDraft.customer?.email,
        reason,
        isTest: Boolean(paypalStatus.testMode || paypalOrderId.startsWith('pp_ord_test_')),
      });
    } finally {
      setVerifyingPayment(false);
    }
  };

  useEffect(() => {
    if (!activePayPalOrderId || !pendingOrderDraft || confirmedOrder) return;
    if (activePayPalOrderId.startsWith('pp_ord_test_') || !paypalStatus.isOfficialApi || !paypalStatus.clientId) return;

    let cancelled = false;
    (async () => {
      try {
        await loadCartPayPalSdk(paypalStatus.clientId, pendingOrderDraft.currency || 'EUR');
        if (cancelled || !window.paypal?.Buttons || !paypalMountRef.current) return;
        paypalMountRef.current.innerHTML = '';
        const btn = window.paypal.Buttons({
          createOrder: async () => activePayPalOrderId,
          onApprove: async () => {
            if (!cancelled) {
              await capturePayPalOnServer(activePayPalOrderId, pendingOrderDraft, 'PAID');
            }
          },
          onCancel: () => {
            if (!cancelled) setCheckoutError('Paiement PayPal annulé.');
          },
          onError: (err: any) => {
            if (!cancelled) {
              const reason = err?.message || 'Erreur lors du règlement PayPal.';
              setCheckoutError(reason);
              void notifyAdminPaymentFailed({
                settings,
                paymentMethod: 'PayPal',
                contextLabel: 'Boutique — Fenêtre PayPal',
                reference: pendingOrderDraft.orderNumber || activePayPalOrderId,
                amountCents: pendingOrderDraft.totalCents,
                currency: pendingOrderDraft.currency,
                customerName: pendingOrderDraft.customer?.fullName,
                customerEmail: pendingOrderDraft.customer?.email,
                reason,
                isTest: Boolean(paypalStatus.testMode),
              });
            }
          },
        });
        await btn.render(paypalMountRef.current);
      } catch (err: any) {
        if (!cancelled) {
          const reason = err?.message || 'Erreur au chargement du module PayPal.';
          setCheckoutError(reason);
          void notifyAdminPaymentFailed({
            settings,
            paymentMethod: 'PayPal',
            contextLabel: 'Boutique — Chargement SDK PayPal',
            reference: pendingOrderDraft.orderNumber || activePayPalOrderId,
            amountCents: pendingOrderDraft.totalCents,
            currency: pendingOrderDraft.currency,
            customerName: pendingOrderDraft.customer?.fullName,
            customerEmail: pendingOrderDraft.customer?.email,
            reason,
            isTest: Boolean(paypalStatus.testMode),
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePayPalOrderId]);

  // Pre-create & mount official SumUp Card SDK v2 inline directly under "Carte bancaire" (Shopify-style)
  const isOfficialSumupLive =
    sumupStatus.checked &&
    sumupStatus.configured &&
    !sumupStatus.blocked &&
    sumupStatus.mode !== 'sandbox_simulator';

  useEffect(() => {
    if (
      mode !== 'checkout' ||
      !isOfficialSumupLive ||
      totalCents <= 0 ||
      confirmedOrder ||
      activeCheckoutId
    ) {
      return;
    }

    let cancelled = false;
    setInlineSumupReady(false);
    setInlineSumupError(null);
    setInlineSumupLoading(true);

    const timer = window.setTimeout(async () => {
      try {
        const now = Date.now();
        const d = new Date(now);
        const ym = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;
        const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
        const refCode = `SK-${ym}-${suffix}`;

        const res = await fetch('/api/sumup/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            amountCents: totalCents,
            currency: currency || 'EUR',
            checkoutReference: refCode,
            orderNumber: refCode,
            description: `${settings.storeName || 'Sticky & Kawaii'} · ${refCode}`,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;

        if (!res.ok || !data?.checkoutId || String(data.checkoutId).startsWith('chk_test_')) {
          const reason =
            data?.error ||
            'Impossible d’initialiser le formulaire carte SumUp. Vérifie la configuration SUMUP_API_KEY / SUMUP_MERCHANT_CODE.';
          setInlineSumupCheckoutId(null);
          setInlineSumupReference('');
          setInlineSumupError(reason);
          void notifyAdminPaymentFailed({
            settings,
            paymentMethod: 'SumUp Carte bancaire',
            contextLabel: 'Boutique — Initialisation terminal SumUp',
            reference: refCode,
            amountCents: totalCents,
            currency: currency || 'EUR',
            customerName: customer.fullName,
            customerEmail: customer.email,
            reason,
            isTest: Boolean(sumupStatus.testMode),
            dedupeKey: `inline_sumup_init:${reason}`,
            dedupeWindowMs: 120_000,
          });
          setInlineSumupLoading(false);
          return;
        }

        const chkId = String(data.checkoutId);
        setInlineSumupCheckoutId(chkId);
        setInlineSumupReference(String(data.checkoutReference || refCode));

        await loadSumUpSdk();
        if (cancelled) return;

        // Wait one animation frame to guarantee the container node is committed in the DOM
        await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
        if (cancelled) return;

        const container = document.getElementById('sumup-card-inline');
        if (!container || !window.SumUpCard) {
          setInlineSumupError('Le conteneur de paiement SumUp est indisponible. Clique sur Réessayer.');
          setInlineSumupLoading(false);
          return;
        }
        try {
          sumupMountRef.current?.unmount?.();
        } catch {
          // ignore
        }
        container.innerHTML = '';

        const instance = window.SumUpCard.mount({
          id: 'sumup-card-inline',
          checkoutId: chkId,
          locale: 'fr-FR',
          showSubmitButton: false,
          showFooter: true,
          amount: (totalCents / 100).toFixed(2),
          currency: currency || 'EUR',
          onResponse: (type: string, body: any) => {
            if (cancelled) return;
            if (type === 'success') {
              const draft = pendingOrderDraftRef.current;
              if (draft) {
                verifyCheckoutOnServer(chkId, draft, 'PAID');
              }
            } else if (type === 'error' || type === 'invalid') {
              setCreatingCheckout(false);
              const reason =
                body?.message ||
                'Vérifie les informations de ta carte bancaire (numéro, date d’expiration, CVV).';
              setCheckoutError(reason);
              const draft = pendingOrderDraftRef.current;
              void notifyAdminPaymentFailed({
                settings,
                paymentMethod: 'SumUp Carte bancaire',
                contextLabel: 'Boutique — Saisie / validation carte SumUp',
                reference: draft?.orderNumber || chkId,
                amountCents: draft?.totalCents ?? totalCents,
                currency: draft?.currency || currency || 'EUR',
                customerName: draft?.customer?.fullName || customer.fullName,
                customerEmail: draft?.customer?.email || customer.email,
                reason,
                isTest: Boolean(sumupStatus.testMode),
              });
            } else if (type === 'fail') {
              setCreatingCheckout(false);
              const reason = body?.message || 'La transaction par carte a été refusée ou annulée par la banque.';
              setCheckoutError(reason);
              const draft = pendingOrderDraftRef.current;
              void notifyAdminPaymentFailed({
                settings,
                paymentMethod: 'SumUp Carte bancaire',
                contextLabel: 'Boutique — Refus carte SumUp',
                reference: draft?.orderNumber || chkId,
                amountCents: draft?.totalCents ?? totalCents,
                currency: draft?.currency || currency || 'EUR',
                customerName: draft?.customer?.fullName || customer.fullName,
                customerEmail: draft?.customer?.email || customer.email,
                reason,
                isTest: Boolean(sumupStatus.testMode),
              });
            } else if (type === 'sent') {
              setVerifyingPayment(true);
            }
          },
        });
        sumupMountRef.current = instance;
        setInlineSumupReady(true);
      } catch (err: any) {
        if (!cancelled) {
          setInlineSumupError(err?.message || 'Impossible de charger le module sécurisé SumUp.');
        }
      } finally {
        if (!cancelled) setInlineSumupLoading(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      try {
        sumupMountRef.current?.unmount?.();
      } catch {
        // ignore
      }
      sumupMountRef.current = null;
      setInlineSumupReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, isOfficialSumupLive, totalCents, currency, Boolean(confirmedOrder), Boolean(activeCheckoutId), inlineSumupRetryNonce]);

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

  const handleApplyPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = (promoInput || '').trim().toUpperCase();
    const cartPayload = resolvedLines.map((l) => ({
      product: l.product,
      lineSubtotalCents: l.lineTotalCents,
    }));
    let pool = effectivePromoCodes;
    const existsLocally = pool.some((p) => p.code.trim().toUpperCase() === clean);

    if (clean && !existsLocally) {
      try {
        const resp = await fetch(
          `/api/shop/promo-codes/resolve?code=${encodeURIComponent(clean)}`,
          { cache: 'no-store' }
        );
        if (resp.ok) {
          const data = await resp.json().catch(() => null);
          if (data?.found && data?.promo) {
            const fetchedPromo = data.promo as ShopPromoCode;
            pool = [
              ...pool.filter((p) => p.code.trim().toUpperCase() !== clean),
              fetchedPromo,
            ];
            setResolvedServerPromos((prev) => [
              ...prev.filter((p) => p.code.trim().toUpperCase() !== clean),
              fetchedPromo,
            ]);
          }
        }
      } catch {
        // Fallback to local evaluation
      }
    }

    const res = evaluatePromoCodeAdvanced(
      promoInput,
      pool,
      subtotalCents,
      customer.email || prefillEmail || '',
      Date.now(),
      cartPayload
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

  const handleStartPayment = async (e: React.FormEvent) => {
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
    if (!customer.fullName.trim() || !customer.email.trim()) {
      setCheckoutError('Merci de renseigner ton nom complet et ton adresse e-mail.');
      return;
    }
    if (
      !isDigitalOnlyCart &&
      (!customer.addressLine1.trim() || !customer.postalCode.trim() || !customer.city.trim())
    ) {
      setCheckoutError('Merci de renseigner tous les champs obligatoires de livraison.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email.trim())) {
      setCheckoutError('Adresse e-mail invalide.');
      return;
    }
    if (giftCardUnits.length > 0) {
      for (let i = 0; i < giftCardUnits.length; i++) {
        const u = giftCardUnits[i];
        const recEmail = (giftCardRecipients[u.key]?.recipientEmail || '').trim();
        if (!recEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recEmail)) {
          setCheckoutError(
            `Merci d’indiquer une adresse e-mail valide pour le destinataire de ta ${u.label}${
              giftCardUnits.length > 1 ? ` (carte #${i + 1})` : ''
            }.`
          );
          return;
        }
      }
    }
    if (!cgvAccepted) {
      setCheckoutError('Tu dois accepter les Conditions Générales de Vente avant de valider ta commande.');
      return;
    }

    if (paymentMethod === 'sumup' && (!sumupStatus.configured || sumupStatus.blocked)) {
      setCheckoutError(
        'Le paiement SumUp est temporairement bloqué par sécurité (vérifie la configuration SUMUP_TEST_MODE côté serveur).'
      );
      return;
    }
    if (paymentMethod === 'sumup' && sumupStatus.mode === 'sandbox_simulator') {
      const digitsOnly = testCardNumber.replace(/\D/g, '');
      const expiryOk = /^(0[1-9]|1[0-2])\s*\/\s*\d{2}$/.test(testCardExpiry.trim());
      const cvcOk = /^\d{3,4}$/.test(testCardCvc.trim());
      if (digitsOnly.length < 12 || !expiryOk || !cvcOk) {
        setCheckoutError(
          'Merci de saisir les informations de ta carte bancaire (ou clique sur « Remplir carte test » dans le bloc Carte bancaire).'
        );
        return;
      }
    }
    if (paymentMethod === 'paypal' && paypalStatus.blocked) {
      setCheckoutError(
        'Le paiement PayPal nécessite PAYPAL_CLIENT_ID / PAYPAL_CLIENT_SECRET en production.'
      );
      return;
    }

    setCreatingCheckout(true);
    try {
      let resolvedCustomerUid = liveAuthUser?.uid || auth.currentUser?.uid;
      let resolvedCustomerEmail = customer.email.trim().toLowerCase();

      const effectiveMode: 'guest' | 'signup' | 'login' =
        hasSubscriptionInCart && accountMode === 'guest' ? 'signup' : accountMode;

      // Mandatory account creation/sign-in ONLY if order includes a subscription
      if (hasSubscriptionInCart && !resolvedCustomerUid) {
        try {
          const authRes = await authenticateOrRegisterCheckoutAccount({
            mode: effectiveMode === 'login' ? 'login' : 'signup',
            email: resolvedCustomerEmail,
            password: accountPassword,
            confirmPassword: effectiveMode === 'login' ? undefined : accountConfirmPassword,
            birthDate: effectiveMode === 'login' ? undefined : accountBirthDate,
            firstName: (checkoutFirstName ?? '').trim() || undefined,
            lastName: (checkoutLastName ?? '').trim() || undefined,
            customer: {
              ...customer,
              email: resolvedCustomerEmail,
            },
            onSaveCustomerProfile,
          });
          resolvedCustomerUid = authRes.uid;
          resolvedCustomerEmail = authRes.email;
          setLiveAuthUser({ uid: authRes.uid, email: authRes.email });
          setAccountPassword('');
          setAccountConfirmPassword('');
        } catch (authErr: any) {
          setCheckoutError(
            authErr?.message ||
              'La création ou la connexion à un compte client est obligatoire pour un abonnement.'
          );
          setCreatingCheckout(false);
          return;
        }
      } else if (!hasSubscriptionInCart && !resolvedCustomerUid && effectiveMode !== 'guest' && accountPassword) {
        // Optional account creation or login for standard cart
        try {
          const authRes = await authenticateOrRegisterCheckoutAccount({
            mode: effectiveMode === 'login' ? 'login' : 'signup',
            email: resolvedCustomerEmail,
            password: accountPassword,
            confirmPassword: effectiveMode === 'signup' ? accountConfirmPassword || accountPassword : undefined,
            birthDate: effectiveMode === 'signup' ? accountBirthDate : undefined,
            firstName: (checkoutFirstName ?? '').trim() || undefined,
            lastName: (checkoutLastName ?? '').trim() || undefined,
            customer: {
              ...customer,
              email: resolvedCustomerEmail,
            },
            onSaveCustomerProfile,
          });
          resolvedCustomerUid = authRes.uid;
          resolvedCustomerEmail = authRes.email;
          setLiveAuthUser({ uid: authRes.uid, email: authRes.email });
          setAccountPassword('');
          setAccountConfirmPassword('');
        } catch (authErr: any) {
          setCheckoutError(authErr?.message || 'Erreur lors de la création ou connexion à ton compte.');
          setCreatingCheckout(false);
          return;
        }
      }

      const now = Date.now();
      const d = new Date(now);
      const ym = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;
      const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
      const orderNumber = `SK-${ym}-${suffix}`;
      const orderId = `ord_${now}_${suffix.toLowerCase()}`;

      const orderItems: ShopOrderItem[] = resolvedLines.map((l) => {
        const boxSel = l.cartItem.boxSelection;
        if (boxSel) {
          return {
            productId: l.product.id,
            ...(l.cartItem.cartLineId ? { cartLineId: l.cartItem.cartLineId } : {}),
            variantLabel: l.variantLabel,
            name: l.displayTitle,
            ...(l.variantSku ? { sku: l.variantSku } : {}),
            ...(l.imageUrl || l.product.imageUrl
              ? { imageUrl: l.imageUrl || l.product.imageUrl }
              : {}),
            unitPriceCents: l.unitPriceCents,
            weightGrams: boxSel.totalWeightGrams,
            quantity: l.cartItem.quantity,
            lineTotalCents: l.lineTotalCents,
            isCustomizableBox: true,
            boxMode: boxSel.mode,
            boxItemCount: boxSel.itemCount,
            boxWeightGrams: boxSel.totalWeightGrams,
            ...(typeof boxSel.packagingWeightGrams === 'number'
              ? { boxPackagingWeightGrams: boxSel.packagingWeightGrams }
              : {}),
            ...(boxSel.reservationToken ? { reservationToken: boxSel.reservationToken } : {}),
            ...(boxSel.mode === 'surprise' && boxSel.surpriseToken
              ? { surpriseToken: boxSel.surpriseToken }
              : {}),
            ...(boxSel.mode === 'custom' && Array.isArray(boxSel.items)
              ? {
                  boxItems: boxSel.items.map((bi) => ({
                    productId: bi.productId,
                    ...(bi.variantId ? { variantId: bi.variantId } : {}),
                    variantLabel: bi.variantLabel,
                    illustrationName: bi.illustrationName,
                    artworkKey: `${bi.productId}::${bi.illustrationName}`.toLowerCase(),
                    formatLabel: bi.formatLabel,
                    formatKey: bi.formatLabel.toLowerCase(),
                    ...(bi.imageUrl ? { imageUrl: bi.imageUrl } : {}),
                    weightGrams: Math.max(0, Number(bi.weightGrams || 0)),
                  })),
                }
              : {}),
          };
        }
        return {
          productId: l.product.id,
          ...(l.cartItem.variantId ? { variantId: l.cartItem.variantId } : {}),
          ...(l.variantLabel ? { variantLabel: l.variantLabel } : {}),
          name: l.displayTitle,
          ...(l.variantSku ? { sku: l.variantSku } : {}),
          ...(l.imageUrl || l.product.imageUrl
            ? { imageUrl: l.imageUrl || l.product.imageUrl }
            : {}),
          unitPriceCents: l.unitPriceCents,
          quantity: l.cartItem.quantity,
          lineTotalCents: l.lineTotalCents,
        };
      });

      const draftOrderBase: ShopOrder = {
        id: orderId,
        orderNumber,
        invoiceNumber: `FAC-${orderNumber}`,
        items: orderItems,
        subtotalCents,
        discountCents,
        ...(promoResult.valid && promoResult.promo ? { promoCode: promoResult.promo.code } : {}),
        ...(!isDigitalOnlyCart && selectedShippingRule ? { shippingRuleId: selectedShippingRule.id } : {}),
        shippingLabel: isDigitalOnlyCart
          ? 'Envoi numérique par e-mail (Offert)'
          : selectedShippingRule?.name || 'Livraison atelier',
        shippingCents,
        totalCents,
        currency: currency || 'EUR',
        ...(resolvedCustomerUid ? { customerUid: resolvedCustomerUid } : { isGuest: true }),
        customer: {
          fullName: customer.fullName.trim(),
          email: resolvedCustomerEmail,
          ...(customer.phone?.trim() ? { phone: customer.phone.trim() } : {}),
          addressLine1:
            customer.addressLine1.trim() ||
            (isDigitalOnlyCart ? 'Livraison numérique par e-mail' : ''),
          ...(customer.addressLine2?.trim() ? { addressLine2: customer.addressLine2.trim() } : {}),
          postalCode: customer.postalCode.trim() || (isDigitalOnlyCart ? '00000' : ''),
          city: customer.city.trim() || (isDigitalOnlyCart ? 'En ligne' : ''),
          countryCode: customer.countryCode,
          ...( (() => {
            const giftLines = redeemedCheckoutGifts.map(
              (g) => `🎁 Cadeau fidélité échangé : ${g.title} (${g.pointsCost} pts · Code ${g.code})`
            );
            const combinedNote = [customer.customerNote?.trim(), ...giftLines].filter(Boolean).join('\n');
            return combinedNote ? { customerNote: combinedNote } : {};
          })() ),
        },
        paymentProvider:
          paymentMethod === 'paypal' ||
          paymentMethod === 'googlepay' ||
          paymentMethod === 'applepay'
            ? 'paypal'
            : 'sumup',
        paymentStatus: 'PENDING',
        fulfillmentStatus: 'pending_payment',
        cgvAcceptedAt: now,
        createdAt: now,
        updatedAt: now,
      };

      if (paymentMethod === 'paypal') {
        const res = await fetch('/api/paypal/create-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            amountCents: totalCents,
            currency: currency || 'EUR',
            orderNumber,
            description: `${settings.storeName || 'Sticky & Kawaii'} · ${orderNumber}`,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.paypalOrderId) {
          const reason = data?.error || 'Impossible d’ouvrir la session de paiement PayPal.';
          setCheckoutError(reason);
          void notifyAdminPaymentFailed({
            settings,
            paymentMethod: 'PayPal',
            contextLabel: 'Boutique — Ouverture session PayPal',
            reference: orderNumber,
            amountCents: totalCents,
            currency: currency || 'EUR',
            customerName: customer.fullName,
            customerEmail: resolvedCustomerEmail,
            reason,
            isTest: Boolean(paypalStatus.testMode),
          });
          setCreatingCheckout(false);
          return;
        }
        setPendingOrderDraft({
          ...draftOrderBase,
          paypalOrderId: data.paypalOrderId,
        });
        setActivePayPalOrderId(data.paypalOrderId);
        return;
      }

      if (paymentMethod === 'googlepay') {
        if (paypalStatus.mode === 'sandbox_simulator') {
          const simRes = await fetch('/api/paypal/create-order', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              amountCents: totalCents,
              currency: currency || 'EUR',
              orderNumber,
              description: `${settings.storeName || 'Sticky & Kawaii'} · ${orderNumber} (Google Pay Test)`,
            }),
          });
          const simData = await simRes.json().catch(() => ({}));
          if (!simRes.ok || !simData?.paypalOrderId) {
            setCheckoutError(simData?.error || 'Impossible de préparer la simulation Google Pay.');
            return;
          }
          await capturePayPalOnServer(
            simData.paypalOrderId,
            { ...draftOrderBase, paypalOrderId: simData.paypalOrderId },
            testCardOutcome
          );
          return;
        }

        if (!paypalStatus.isOfficialApi || !paypalStatus.clientId) {
          setCheckoutError(
            'Google Pay ne peut pas être utilisé tant que les identifiants de paiement en production ne sont pas configurés.'
          );
          return;
        }

        await loadCartPayPalSdk(paypalStatus.clientId, currency || 'EUR', true);
        await loadGooglePaySdk();

        const gpInstance = window.paypal?.Googlepay?.();
        const gpConfig = walletStatus.googlePay.config || (gpInstance ? await gpInstance.config() : null);
        const PaymentsClient = window.google?.payments?.api?.PaymentsClient;
        if (!gpInstance || !gpConfig?.isEligible || !PaymentsClient) {
          setCheckoutError(
            walletStatus.googlePay.reason ||
              'Google Pay n’est pas encore activé sur le compte PayPal Business ou est indisponible sur ce navigateur. Choisis PayPal ou Carte bancaire.'
          );
          return;
        }

        const createRes = await fetch('/api/paypal/create-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            amountCents: totalCents,
            currency: currency || 'EUR',
            orderNumber,
            description: `${settings.storeName || 'Sticky & Kawaii'} · ${orderNumber}`,
          }),
        });
        const createData = await createRes.json().catch(() => ({}));
        if (!createRes.ok || !createData?.paypalOrderId) {
          setCheckoutError(createData?.error || 'Impossible d’initialiser la session Google Pay.');
          return;
        }

        const paypalOrderId = String(createData.paypalOrderId);
        const paymentsClient = new PaymentsClient({
          environment: paypalStatus.testMode ? 'TEST' : 'PRODUCTION',
        });

        let paymentData: any;
        try {
          paymentData = await paymentsClient.loadPaymentData({
            apiVersion: gpConfig.apiVersion || 2,
            apiVersionMinor: gpConfig.apiVersionMinor || 0,
            allowedPaymentMethods: gpConfig.allowedPaymentMethods,
            merchantInfo: gpConfig.merchantInfo,
            transactionInfo: {
              countryCode: gpConfig.countryCode || 'FR',
              currencyCode: currency || 'EUR',
              totalPriceStatus: 'FINAL',
              totalPrice: (totalCents / 100).toFixed(2),
            },
          });
        } catch (gpErr: any) {
          if (gpErr?.statusCode === 'CANCELED') {
            setCheckoutError('Paiement Google Pay annulé.');
          } else {
            const reason =
              gpErr?.statusMessage ||
              gpErr?.message ||
              'Impossible de finaliser le paiement avec Google Pay. Vérifie l’activation de Google Pay sur le compte PayPal ou utilise PayPal / Carte bancaire.';
            setCheckoutError(reason);
            void notifyAdminPaymentFailed({
              settings,
              paymentMethod: 'Google Pay',
              contextLabel: 'Boutique — Fenêtre Google Pay',
              reference: orderNumber,
              amountCents: totalCents,
              currency: currency || 'EUR',
              customerName: customer.fullName,
              customerEmail: resolvedCustomerEmail,
              reason,
              isTest: Boolean(paypalStatus.testMode),
            });
          }
          return;
        }

        const confirmRes = await gpInstance.confirmOrder({
          orderId: paypalOrderId,
          paymentMethodData: paymentData.paymentMethodData,
        });
        if (confirmRes?.status !== 'APPROVED' && confirmRes?.status !== 'PAYER_ACTION_REQUIRED') {
          const reason = `Le paiement Google Pay n’a pas été approuvé (statut : ${confirmRes?.status || 'inconnu'}).`;
          setCheckoutError(reason);
          void notifyAdminPaymentFailed({
            settings,
            paymentMethod: 'Google Pay',
            contextLabel: 'Boutique — Confirmation Google Pay',
            reference: orderNumber,
            amountCents: totalCents,
            currency: currency || 'EUR',
            customerName: customer.fullName,
            customerEmail: resolvedCustomerEmail,
            reason,
            isTest: Boolean(paypalStatus.testMode),
          });
          return;
        }

        await capturePayPalOnServer(
          paypalOrderId,
          { ...draftOrderBase, paypalOrderId },
          'PAID'
        );
        return;
      }

      if (paymentMethod === 'applepay') {
        if (paypalStatus.mode === 'sandbox_simulator') {
          const simRes = await fetch('/api/paypal/create-order', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              amountCents: totalCents,
              currency: currency || 'EUR',
              orderNumber,
              description: `${settings.storeName || 'Sticky & Kawaii'} · ${orderNumber} (Apple Pay Test)`,
            }),
          });
          const simData = await simRes.json().catch(() => ({}));
          if (!simRes.ok || !simData?.paypalOrderId) {
            setCheckoutError(simData?.error || 'Impossible de préparer la simulation Apple Pay.');
            return;
          }
          await capturePayPalOnServer(
            simData.paypalOrderId,
            { ...draftOrderBase, paypalOrderId: simData.paypalOrderId },
            testCardOutcome
          );
          return;
        }

        const ApplePaySessionCtor = window.ApplePaySession;
        if (!ApplePaySessionCtor || !ApplePaySessionCtor.canMakePayments()) {
          setCheckoutError(
            'Apple Pay nécessite Safari sur iPhone, iPad ou Mac avec une carte enregistrée dans Apple Wallet.'
          );
          return;
        }

        const apInstance = window.paypal?.Applepay?.();
        const apConfig = walletStatus.applePay.config;
        if (!apInstance || !apConfig?.isEligible) {
          setCheckoutError(
            walletStatus.applePay.reason ||
              'Apple Pay n’est pas encore activé/vérifié pour ce domaine sur le compte PayPal Business. Choisis PayPal ou Carte bancaire.'
          );
          return;
        }

        const session = new ApplePaySessionCtor(4, {
          countryCode: apConfig.countryCode || 'FR',
          currencyCode: currency || 'EUR',
          merchantCapabilities: apConfig.merchantCapabilities || ['supports3DS'],
          supportedNetworks: apConfig.supportedNetworks || ['visa', 'masterCard', 'amex'],
          total: {
            label: settings.storeName || 'Sticky & Kawaii',
            amount: (totalCents / 100).toFixed(2),
            type: 'final',
          },
        });

        session.onvalidatemerchant = async (event: any) => {
          try {
            const validateRes = await apInstance.validateMerchant({
              validationUrl: event.validationURL,
              displayName: settings.storeName || 'Sticky & Kawaii',
            });
            session.completeMerchantValidation(validateRes.merchantSession);
          } catch (err: any) {
            try {
              session.abort();
            } catch {}
            const reason =
              err?.message ||
              'Validation commerçant Apple Pay impossible (vérifie la certification du domaine dans PayPal Business).';
            setCheckoutError(reason);
            void notifyAdminPaymentFailed({
              settings,
              paymentMethod: 'Apple Pay',
              contextLabel: 'Boutique — Validation commerçant Apple Pay',
              reference: orderNumber,
              amountCents: totalCents,
              currency: currency || 'EUR',
              customerName: customer.fullName,
              customerEmail: resolvedCustomerEmail,
              reason,
              isTest: Boolean(paypalStatus.testMode),
            });
            setCreatingCheckout(false);
          }
        };

        session.onpaymentauthorized = async (event: any) => {
          try {
            const createRes = await fetch('/api/paypal/create-order', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                amountCents: totalCents,
                currency: currency || 'EUR',
                orderNumber,
                description: `${settings.storeName || 'Sticky & Kawaii'} · ${orderNumber}`,
              }),
            });
            const createData = await createRes.json().catch(() => ({}));
            if (!createRes.ok || !createData?.paypalOrderId) {
              throw new Error(createData?.error || 'Impossible de créer la commande Apple Pay.');
            }
            const paypalOrderId = String(createData.paypalOrderId);
            await apInstance.confirmOrder({
              orderId: paypalOrderId,
              token: event.payment.token,
              billingContact: event.payment.billingContact,
            });
            session.completePayment(ApplePaySessionCtor.STATUS_SUCCESS);
            await capturePayPalOnServer(
              paypalOrderId,
              { ...draftOrderBase, paypalOrderId },
              'PAID'
            );
          } catch (err: any) {
            try {
              session.completePayment(ApplePaySessionCtor.STATUS_FAILURE);
            } catch {}
            const reason = err?.message || 'Le paiement Apple Pay a échoué ou a été refusé.';
            setCheckoutError(reason);
            void notifyAdminPaymentFailed({
              settings,
              paymentMethod: 'Apple Pay',
              contextLabel: 'Boutique — Autorisation Apple Pay',
              reference: orderNumber,
              amountCents: totalCents,
              currency: currency || 'EUR',
              customerName: customer.fullName,
              customerEmail: resolvedCustomerEmail,
              reason,
              isTest: Boolean(paypalStatus.testMode),
            });
          } finally {
            setCreatingCheckout(false);
          }
        };

        session.oncancel = () => {
          setCheckoutError('Paiement Apple Pay annulé.');
          setCreatingCheckout(false);
        };

        session.begin();
        return;
      }

      // 1) Live / official SumUp Card SDK v2 already mounted inline right under "Carte bancaire"
      if (
        paymentMethod === 'sumup' &&
        isOfficialSumupLive &&
        inlineSumupCheckoutId &&
        inlineSumupReady &&
        sumupMountRef.current?.submit
      ) {
        const inlineOrderNumber = inlineSumupReference || orderNumber;
        const inlineDraft: ShopOrder = {
          ...draftOrderBase,
          orderNumber: inlineOrderNumber,
          invoiceNumber: `FAC-${inlineOrderNumber}`,
          sumupCheckoutId: inlineSumupCheckoutId,
          sumupCheckoutReference: inlineOrderNumber,
        };
        pendingOrderDraftRef.current = inlineDraft;
        setPendingOrderDraft(inlineDraft);
        sumupMountRef.current.submit();
        return;
      }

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
        const reason =
          data?.error ||
          'Impossible de créer la session de paiement SumUp en production. Vérifie tes clés SumUp côté serveur.';
        setCheckoutError(reason);
        void notifyAdminPaymentFailed({
          settings,
          paymentMethod: 'SumUp Carte bancaire',
          contextLabel: 'Boutique — Création session SumUp',
          reference: orderNumber,
          amountCents: totalCents,
          currency: currency || 'EUR',
          customerName: customer.fullName,
          customerEmail: resolvedCustomerEmail,
          reason,
          isTest: Boolean(sumupStatus.testMode),
        });
        return;
      }
      const checkoutId = String(data.checkoutId);

      // Never allow simulated checkout IDs when production mode is active
      if (!sumupStatus.testMode && checkoutId.startsWith('chk_test_')) {
        setCheckoutError(
          'Le mode production SumUp est actif : le paiement simulé est bloqué. Vérifie ta clé SUMUP_API_KEY.'
        );
        return;
      }

      const nextDraft: ShopOrder = {
        ...draftOrderBase,
        sumupCheckoutId: checkoutId,
        sumupCheckoutReference: data?.checkoutReference || orderNumber,
      };
      pendingOrderDraftRef.current = nextDraft;
      setPendingOrderDraft(nextDraft);

      // 2) Sandbox simulator (ONLY when testMode is explicitly enabled in BV)
      if (paymentMethod === 'sumup' && sumupStatus.testMode && checkoutId.startsWith('chk_test_')) {
        await verifyCheckoutOnServer(checkoutId, nextDraft, testCardOutcome);
        return;
      }

      setActiveCheckoutId(checkoutId);
    } catch (err: any) {
      setCheckoutError(err?.message || 'Erreur lors de la préparation du paiement.');
    } finally {
      setCreatingCheckout(false);
    }
  };

  // =========================================================================
  // CONFIRMED ORDER RECEIPT (Festive Christmas Edition + exact workshop wording)
  // =========================================================================
  if (confirmedOrder) {
    return (
      <div className="max-w-[940px] mx-auto px-4 sm:px-8 py-8 sm:py-10">
        <div
          className={`relative rounded-[30px] overflow-hidden shadow-xl ${
            isNoel
              ? 'bg-gradient-to-b from-[#FFFDF9] via-[#FFFBF5] to-[#F7F1E7] border-2 border-[#C99A3B]/75'
              : 'bg-white border border-[#E5DDD0]'
          }`}
        >
          {/* Top Festive Roof Awning + Twinkling Pine Garland */}
          {isNoel && (
            <div
              className="relative w-full select-none bg-gradient-to-r from-[#17392E] via-[#21463A] to-[#17392E]"
              aria-hidden="true"
            >
              <ChaletAwningStrip />
              <div className="-mt-1">
                <FestivePineGarland className="h-7 sm:h-9" />
              </div>
            </div>
          )}

          {/* Celebratory Christmas Hero Banner */}
          {isNoel ? (
            <div className="relative bg-gradient-to-br from-[#941E2C] via-[#BA2E3E] to-[#7D1724] px-11 sm:px-14 py-8 sm:py-10 text-center text-white overflow-hidden border-b-2 border-[#DFB342]">
              {/* Soft snowy sparkle backdrop */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-20"
                style={{
                  backgroundImage:
                    'radial-gradient(#FFFFFF 1.5px, transparent 1.5px), radial-gradient(#FFE484 1.2px, transparent 1.2px)',
                  backgroundSize: '28px 28px',
                  backgroundPosition: '0 0, 14px 14px',
                }}
              />
              <HollySprigCorner className="top-2 left-2 !w-8 !h-8 sm:!w-10 sm:!h-10 opacity-90 -scale-x-100" />
              <HollySprigCorner className="top-2 right-2 !w-8 !h-8 sm:!w-10 sm:!h-10 opacity-90" />

              <div className="relative z-10 max-w-4xl mx-auto space-y-3.5">
                <div className="text-base sm:text-lg tracking-[0.45em] text-[#FFE484] select-none" aria-hidden="true">
                  ❄️ ✦ 🎄 ✦ ❄️
                </div>

                <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
                  <div className="w-16 h-16 rounded-2xl bg-white/15 backdrop-blur-xs border-2 border-[#FFE484] text-[#FFE484] flex items-center justify-center shadow-lg">
                    <Gift className="w-8 h-8" />
                  </div>
                  <span className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-emerald-500 border-2 border-white text-white flex items-center justify-center shadow-sm">
                    <CheckCircle2 className="w-4 h-4" />
                  </span>
                </div>

                <p className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/15 border border-[#FFE484]/60 text-[11px] font-extrabold uppercase tracking-widest text-[#FFE484]">
                  <Star className="w-3.5 h-3.5 fill-[#FFE484] text-[#FFE484]" />
                  <span>
                    {confirmedOrder.isTestOrder
                      ? 'Commande de test validée'
                      : confirmedOrder.paymentProvider === 'paypal'
                      ? 'Paiement PayPal confirmé'
                      : 'Paiement confirmé · Atelier de Noël'}
                  </span>
                </p>

                <h1 className="font-editorial text-2xl sm:text-4xl font-bold text-white leading-tight text-balance drop-shadow-xs">
                  Joyeuses fêtes &amp; merci pour ta commande, {confirmedOrder.customer.fullName} !
                </h1>

                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-[#16362B]/65 border border-[#FFE484]/45 text-xs sm:text-sm text-[#FFF6E5] font-medium">
                  <Sparkles className="w-4 h-4 text-[#FFE484] shrink-0" />
                  <span>Chaque pli est préparé à la main par mes soins.</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="px-6 sm:px-10 pt-8 pb-2 flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-bold text-[#21463A] uppercase tracking-wider">
                  {confirmedOrder.isTestOrder
                    ? 'Commande de test validée'
                    : confirmedOrder.paymentProvider === 'paypal'
                    ? 'Paiement PayPal confirmé'
                    : 'Paiement SumUp confirmé'}
                </p>
                <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#21463A]">
                  Merci pour ta commande, {confirmedOrder.customer.fullName} !
                </h1>
                <p className="text-sm text-[#5C534A] leading-relaxed">
                  Chaque pli est préparé à la main par mes soins.
                </p>
              </div>
            </div>
          )}

          <div className="relative p-6 sm:p-10 space-y-6">
            {isNoel && <HollySprigCorner className="bottom-2 right-2 opacity-45" />}

            {isNoel && (
              <div className="p-4 rounded-2xl bg-gradient-to-r from-[#EEF6F3] via-[#FFFDF9] to-[#FDF2F3] border border-[#DFB342]/60 flex items-center gap-3 text-xs sm:text-sm text-[#21463A]">
                <span className="text-xl shrink-0" aria-hidden="true">🎄</span>
                <p className="leading-relaxed">
                  <strong>Ton colis rejoint l’atelier de Noël !</strong> Un e-mail récapitulatif vient d’être envoyé à{' '}
                  <strong className="text-[#B82E3D]">{confirmedOrder.customer.email}</strong>.
                </p>
              </div>
            )}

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

            <div
              className={`grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-2xl text-xs ${
                isNoel
                  ? 'bg-white border-2 border-dashed border-[#C99A3B]/65 shadow-2xs'
                  : 'bg-[#FAF7F2] border border-[#E5DDD0]'
              }`}
            >
              <div>
                <span className="block text-[#5C534A] font-medium">Numéro de commande</span>
                <span className="font-postal-mono font-bold text-[#21463A] text-sm tabular-nums select-all">
                  {confirmedOrder.orderNumber}
                </span>
              </div>
              <div>
                <span className="block text-[#5C534A] font-medium">
                  {confirmedOrder.paymentProvider === 'paypal' ? 'Référence PayPal' : 'Référence paiement'}
                </span>
                <span className="font-postal-mono font-semibold text-[#1E1B18] tabular-nums select-all">
                  {confirmedOrder.paymentProvider === 'paypal'
                    ? confirmedOrder.paypalCaptureId || confirmedOrder.paypalOrderId
                    : confirmedOrder.sumupTransactionCode || confirmedOrder.sumupCheckoutId}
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
              <h2 className="font-editorial text-lg font-bold text-[#21463A] flex items-center gap-2">
                {isNoel && <span aria-hidden="true">🎁</span>}
                <span>Récapitulatif de tes créations</span>
              </h2>
              <div className="divide-y divide-[#E5DDD0] border border-[#E5DDD0] rounded-2xl overflow-hidden bg-white">
                {confirmedOrder.items.map((it, idx) => (
                  <div key={`${it.productId}-${it.cartLineId || idx}`} className="p-3.5 bg-white flex items-start justify-between gap-4 text-sm">
                    <div className="min-w-0 space-y-1">
                      <p className="font-semibold text-[#1E1B18] truncate">
                        {it.name}
                        {it.variantLabel ? ` — ${it.variantLabel}` : ''}
                      </p>
                      {it.sku && !it.isCustomizableBox && (
                        <p className="text-[11px] font-postal-mono text-[#7D746A]">
                          Réf. {it.sku}
                        </p>
                      )}
                      {it.boxMode === 'surprise' && (
                        <p className="text-[11px] text-[#5C534A] italic">
                          🎲 Mode Surprends-moi ! — Contenu mystère gardé secret jusqu’à l’ouverture ✨
                        </p>
                      )}
                      {it.boxMode === 'custom' && Array.isArray(it.boxItems) && it.boxItems.length > 0 && (
                        <ul className="text-[11px] text-[#5C534A] space-y-0.5 pl-2 border-l-2 border-[#E5DDD0]">
                          {it.boxItems.map((bi, bIdx) => (
                            <li key={`${bi.productId}-${bi.variantId || bIdx}`}>
                              • {bi.illustrationName || bi.variantLabel}
                              {bi.formatLabel ? ` — ${bi.formatLabel}` : ''}
                            </li>
                          ))}
                        </ul>
                      )}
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

            {confirmedOrder?.customer?.email && (() => {
              const loyaltyConfig = settings.loyaltySettings || DEFAULT_SHOP_SETTINGS.loyaltySettings!;
              if (loyaltyConfig.enabled === false) return null;

              const eligibleCentsExclShipping = Math.max(
                0,
                (confirmedOrder.totalCents || 0) - (confirmedOrder.shippingCents || 0)
              );
              const earnedPoints = calculateOrderEarnedPoints(eligibleCentsExclShipping, loyaltyConfig);
              const loyaltyAcc = getOrCreateLoyaltyAccount(
                confirmedOrder.customer.email,
                confirmedOrder.customer.fullName,
                loyaltyConfig.welcomeBonusPoints
              );
              const availablePoints = loyaltyAcc.points || 0;
              const activeRewards = [...(loyaltyConfig.rewardsCatalog || [])]
                .filter((r) => r.active && Number(r.pointsCost) > 0)
                .sort((a, b) => a.pointsCost - b.pointsCost);
              const minPointsCost =
                activeRewards.length > 0 ? Math.min(...activeRewards.map((r) => r.pointsCost)) : 0;

              return (
                <div key={forceRenderKey} className="p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-[#FFF9F5] via-white to-[#FDF4F5] border-2 border-[#DFB342]/60 space-y-4 shadow-sm">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E5DDD0]">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                        <Sparkles className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">
                          Programme Fidélité Sticky &amp; Kawaii
                        </h3>
                        <p className="text-xs text-[#5C534A]">
                          Grâce à cette commande, tu gagnes <strong className="text-[#C83E4D]">+{earnedPoints} points fidélité</strong> !
                        </p>
                      </div>
                    </div>
                    <div className="bg-white px-4 py-2 rounded-xl border border-[#E5DDD0] text-right shadow-2xs shrink-0">
                      <span className="block text-[10px] uppercase font-bold text-[#5C534A]">Total de points disponibles</span>
                      <span className="font-editorial text-2xl font-bold text-[#C83E4D] tabular-nums">
                        {availablePoints} <span className="text-xs font-sans font-semibold text-[#8E8478]">pts</span>
                      </span>
                    </div>
                  </div>

                  {loyaltyMessage && (
                    <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-xl text-xs font-semibold flex items-center justify-between gap-2">
                      <span>{loyaltyMessage}</span>
                      <button type="button" onClick={() => setLoyaltyMessage(null)} className="text-emerald-700 hover:text-emerald-900 font-bold cursor-pointer">✕</button>
                    </div>
                  )}

                  {activeRewards.length > 0 && (
                    <div className="space-y-3">
                      <p className="text-xs font-bold text-[#21463A]">
                        Convertis tes points en récompenses exclusives pour ta prochaine commande (à partir de {minPointsCost} points) :
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {activeRewards.map((rew) => {
                          const canRedeem = availablePoints >= rew.pointsCost;
                          return (
                            <button
                              key={rew.id}
                              type="button"
                              disabled={!canRedeem}
                              onClick={() => {
                                const res = redeemReward(
                                  confirmedOrder.customer.email,
                                  rew.rewardType,
                                  rew.pointsCost,
                                  rew.title,
                                  rew.discountCents
                                );
                                if (res.success) {
                                  setLoyaltyMessage(
                                    `Félicitations ! ${rew.pointsCost} points convertis en « ${rew.title} » (valable 60 jours dans ton espace client).`
                                  );
                                  setForceRenderKey((k) => k + 1);
                                } else {
                                  setLoyaltyMessage(res.error || 'Solde insuffisant.');
                                }
                              }}
                              className="p-3.5 rounded-xl bg-white hover:bg-amber-50 border border-[#E5DDD0] hover:border-amber-300 disabled:opacity-50 text-left transition-all cursor-pointer flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="font-bold text-xs text-[#1E1B18]">
                                  {rew.title} ({rew.pointsCost} pts)
                                </p>
                                <p className="text-[11px] text-[#5C534A]">
                                  {canRedeem ? 'Disponible' : `Il manque ${rew.pointsCost - availablePoints} pts`}
                                </p>
                              </div>
                              <span className="px-3 py-1.5 rounded-lg bg-[#21463A] text-white text-xs font-bold shrink-0">
                                Convertir
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {Array.isArray(confirmedOrder.giftCards) && confirmedOrder.giftCards.length > 0 && (
              <div className="p-5 rounded-2xl bg-gradient-to-br from-[#FFFDF9] to-[#FAF4E8] border-2 border-[#C99A3B]/70 space-y-3">
                <div className="flex items-center gap-2 text-[#21463A]">
                  <Gift className="w-5 h-5 text-[#B82E3D]" />
                  <h2 className="font-editorial text-lg font-bold">
                    Carte{confirmedOrder.giftCards.length > 1 ? 's' : ''} cadeau générée
                    {confirmedOrder.giftCards.length > 1 ? 's' : ''} &amp; envoyée
                    {confirmedOrder.giftCards.length > 1 ? 's' : ''} !
                  </h2>
                </div>
                <p className="text-xs text-[#5C534A] leading-relaxed">
                  Un code cadeau nominatif valable 1 an vient d’être créé et envoyé automatiquement par e-mail au bénéficiaire :
                </p>
                <div className="space-y-2.5">
                  {confirmedOrder.giftCards.map((gc) => (
                    <div
                      key={gc.id}
                      className="p-3.5 rounded-xl bg-white border border-[#E5DDD0] flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-0.5">
                        <p className="font-bold text-[#1E1B18]">
                          Carte cadeau {formatPriceCents(gc.amountCents, confirmedOrder.currency)} · Pour{' '}
                          <span className="text-[#21463A]">
                            {gc.recipientName ? `${gc.recipientName} (${gc.recipientEmail})` : gc.recipientEmail}
                          </span>
                        </p>
                        <p className="text-[11px] text-[#5C534A]">
                          Valable jusqu’au{' '}
                          <strong>
                            {new Date(gc.expiresAt).toLocaleDateString('fr-FR', {
                              day: '2-digit',
                              month: 'long',
                              year: 'numeric',
                            })}
                          </strong>{' '}
                          · Utilisable uniquement avec {gc.recipientEmail}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="inline-block px-3 py-1 rounded-lg bg-[#FAF6EE] border border-dashed border-[#C99A3B] font-postal-mono font-extrabold text-sm text-[#B82E3D] select-all">
                          {gc.code}
                        </span>
                        <span className="block text-[10px] text-emerald-700 font-semibold mt-0.5">
                          {gc.emailSent ? '✓ E-mail envoyé au bénéficiaire' : '✓ Code actif dans la boutique'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="p-4 bg-white/90 border border-[#E5DDD0] rounded-2xl text-xs text-[#5C534A] space-y-1">
              <p className="font-bold text-[#21463A]">
                {isNoel ? '📮 ' : ''}Adresse d’expédition · {confirmedOrder.shippingLabel}
              </p>
              <p>{confirmedOrder.customer.fullName}</p>
              <p>{confirmedOrder.customer.addressLine1}</p>
              {confirmedOrder.customer.addressLine2 && <p>{confirmedOrder.customer.addressLine2}</p>}
              <p>
                {confirmedOrder.customer.postalCode} {confirmedOrder.customer.city} ({confirmedOrder.customer.countryCode})
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 relative z-10">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setShowInvoiceModal(true)}
                  className="px-4 py-2.5 bg-[#EEF6F3] hover:bg-[#E1EFEA] border border-[#CBE0D8] text-[#21463A] text-xs font-bold rounded-full cursor-pointer inline-flex items-center gap-1.5"
                >
                  <FileText className="w-3.5 h-3.5 text-[#B82E3D]" />
                  <span>Voir / Imprimer ma facture</span>
                </button>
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
                className="px-6 py-3 bg-[#B82E3D] hover:bg-[#9C2331] text-white text-sm font-bold rounded-full shadow-sm cursor-pointer inline-flex items-center gap-2"
              >
                <span>{isNoel ? '🎄 Retourner à la boutique' : 'Retourner à la boutique'}</span>
              </button>
            </div>
          </div>
        </div>

        {showInvoiceModal && (
          <ShopInvoiceModal
            invoice={buildOrderInvoiceData(confirmedOrder, settings)}
            onClose={() => setShowInvoiceModal(false)}
          />
        )}
      </div>
    );
  }

  // =========================================================================
  // EMPTY CART STATE
  // =========================================================================
  if (resolvedLines.length === 0) {
    return (
      <div className="max-w-[920px] mx-auto px-4 sm:px-8 py-12 space-y-6">
        <div className="bg-white border border-[#E5DDD0] rounded-[28px] p-8 sm:p-12 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD0] text-[#C83E4D] flex items-center justify-center mx-auto">
            <ShoppingBag className="w-7 h-7" />
          </div>
          <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#21463A]">
            Ton panier est vide
          </h1>
          <p className="text-sm text-[#5C534A] max-w-md mx-auto leading-relaxed">
            Parcours les collections de stickers, cartes postales et papeterie illustrée pour composer ta commande ou ta liste de souhaits.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onContinueShopping}
              className="px-6 py-3 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-sm font-bold rounded-full cursor-pointer inline-flex items-center gap-2"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Découvrir tous les produits</span>
            </button>
            {resolvedWishlist.length > 0 && onOpenSantaWishlist && (
              <button
                type="button"
                onClick={onOpenSantaWishlist}
                className="px-6 py-3 bg-[#21463A] hover:bg-[#19362C] text-white text-sm font-bold rounded-full cursor-pointer inline-flex items-center gap-2"
              >
                <Mail className="w-4 h-4" />
                <span>
                  {isNoel
                    ? `Envoyer ma liste au Père Noël (${resolvedWishlist.length})`
                    : `Envoyer ma liste de souhaits (${resolvedWishlist.length})`}
                </span>
              </button>
            )}
          </div>
        </div>

        {resolvedWishlist.length > 0 && (
          <section className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-7 space-y-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Heart className="w-5 h-5 fill-[#C83E4D] text-[#C83E4D]" />
                <h2 className="font-editorial text-lg sm:text-xl font-bold text-[#21463A]">
                  {isNoel ? 'Ma Liste de Souhaits pour Noël' : 'Ma Liste de Souhaits'} ({resolvedWishlist.length})
                </h2>
              </div>
              {onOpenSantaWishlist && (
                <button
                  type="button"
                  onClick={onOpenSantaWishlist}
                  className="px-4 py-2 rounded-full bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>{isNoel ? 'Poster au Père Noël' : 'Envoyer par e-mail'}</span>
                </button>
              )}
            </div>
            <div className="divide-y divide-[#EFE8DC] border border-[#E5DDD0] rounded-2xl overflow-hidden">
              {resolvedWishlist.map((entry) => (
                <div
                  key={`${entry.product.id}-${entry.item.variantId || 'base'}`}
                  className="p-3.5 bg-white flex items-center gap-3"
                >
                  <div className="w-14 h-14 rounded-xl overflow-hidden bg-[#F8F5EE] border border-[#E5DDD0] shrink-0">
                    {entry.imageUrl ? (
                      <img
                        src={entry.imageUrl}
                        alt={entry.product.name}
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
                    <p className="font-bold text-sm text-[#1E1B18] truncate">{entry.product.name}</p>
                    {entry.variantLabel && (
                      <p className="text-xs text-[#5C534A] truncate">{entry.variantLabel}</p>
                    )}
                    <p className="text-xs font-bold text-[#21463A] tabular-nums mt-0.5">
                      {formatPriceCents(entry.priceCents, currency)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {onAddToCart && (
                      <button
                        type="button"
                        onClick={() => onAddToCart(entry.product.id, entry.item.variantId, 1)}
                        className="px-3 py-1.5 rounded-xl bg-[#EEF6F3] hover:bg-[#21463A] text-[#21463A] hover:text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        Mettre au panier
                      </button>
                    )}
                    {onRemoveFromWishlist && (
                      <button
                        type="button"
                        onClick={() => onRemoveFromWishlist(entry.product.id, entry.item.variantId)}
                        className="p-2 text-[#8E8478] hover:text-[#C83E4D] rounded-lg hover:bg-rose-50 cursor-pointer"
                        aria-label="Retirer de la liste de souhaits"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  const freeThreshold = settings.freeShippingGlobalThresholdCents || 0;
  const remainingForFree = Math.max(0, freeThreshold - subtotalAfterDiscount);
  const freeProgressPct =
    freeThreshold > 0 ? Math.min(100, Math.round((subtotalAfterDiscount / freeThreshold) * 100)) : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      {mode === 'checkout' && isNoel ? (
        <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-r from-[#FFFDF9] via-[#FDF5EB] to-[#F2F8F5] border-2 border-[#EAC8CB] shadow-xs">
          <CandyCaneRibbonTrim className="shrink-0" />
          <HollySprigCorner className="top-2.5 right-2.5 opacity-90" />
          <div className="px-4 py-3.5 sm:px-7 sm:py-5 flex flex-wrap items-center justify-between gap-3 pr-11 sm:pr-16">
            <div className="space-y-0.5 sm:space-y-1 min-w-0">
              <button
                type="button"
                onClick={onBackToCart}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#C83E4D] hover:underline cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Revenir au panier</span>
              </button>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#B82E3D]">
                  <Sparkles className="w-3.5 h-3.5 text-[#C99A3B]" />
                  <span>Atelier de Noël · Paiement sécurisé</span>
                </span>
              </div>
              <h1 className="font-editorial text-lg sm:text-2xl lg:text-3xl font-bold text-[#21463A] leading-snug">
                Validation de commande &amp; Paiement
              </h1>
            </div>
            <div className="hidden sm:flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white/85 border border-[#E5D3B3] text-xs font-semibold text-[#21463A] shadow-2xs">
              <Gift className="w-4 h-4 text-[#C83E4D] shrink-0" />
              <span>Préparé avec soin dans l’atelier</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={mode === 'checkout' ? onBackToCart : onContinueShopping}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#C83E4D] hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{mode === 'checkout' ? 'Revenir au panier' : 'Continuer mes achats'}</span>
          </button>

          <h1 className="font-editorial text-lg sm:text-2xl lg:text-3xl font-bold text-[#21463A] leading-snug">
            {mode === 'checkout' ? 'Validation de commande & Paiement' : 'Mon Panier'}
          </h1>
        </div>
      )}

      {/* Free Shipping Progress Banner */}
      {freeThreshold > 0 && customer.countryCode === 'FR' && (
        <div
          className={`rounded-2xl p-4 space-y-2 shadow-2xs ${
            isNoel
              ? 'bg-gradient-to-r from-[#FFFDF9] to-[#F3F8F5] border border-[#D8B88A]/80'
              : 'bg-white border border-[#E5DDD0]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-semibold text-[#1E1B18]">
            <span className="inline-flex items-center gap-2">
              <Truck className={`w-4 h-4 ${isNoel ? 'text-[#C83E4D]' : 'text-[#21463A]'}`} />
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
            <div
              className={`h-full transition-all duration-300 ${
                isNoel
                  ? 'bg-gradient-to-r from-[#21463A] via-[#2B6652] to-[#C83E4D]'
                  : 'bg-[#21463A]'
              }`}
              style={{ width: `${freeProgressPct}%` }}
            />
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        <div className={`lg:col-span-7 space-y-6 ${mode === 'checkout' ? 'order-2 lg:order-1' : ''}`}>
          {mode === 'cart' ? (
            <div className="space-y-6">
            <div className="bg-white border border-[#E5DDD0] rounded-[24px] divide-y divide-[#E5DDD0] overflow-hidden shadow-2xs">
              {resolvedLines.map((line) => {
                const overStock = line.availableStock < line.cartItem.quantity;
                const rowKey =
                  line.cartItem.cartLineId ||
                  `${line.product.id}-${line.cartItem.variantId || 'base'}`;
                const isBox = Boolean(line.cartItem.boxSelection || line.product.isCustomizableBox);
                return (
                  <div
                    key={rowKey}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4"
                  >
                    <div className="w-18 h-18 rounded-xl overflow-hidden bg-[#F4EBE4] border border-[#EAE0D5] shrink-0">
                      {line.imageUrl || line.product.imageUrl ? (
                        <img
                          src={line.imageUrl || line.product.imageUrl}
                          alt={
                            line.variantLabel
                              ? `${line.displayTitle} - ${line.variantLabel}`
                              : line.displayTitle
                          }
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
                        {line.displayTitle}
                      </h2>
                      {line.variantLabel && (
                        <p className="text-xs font-medium text-[#5C534A]">
                          {isBox
                            ? line.variantLabel
                            : `Format / Déclinaison : ${line.variantLabel}`}
                        </p>
                      )}
                      {line.variantSku && !isBox && (
                        <p className="text-[11px] font-postal-mono text-[#7D746A]">
                          Réf. {line.variantSku}
                        </p>
                      )}

                      {line.cartItem.boxSelection?.mode === 'surprise' && (
                        <p className="text-[11px] text-[#5C534A] italic">
                          Contenu gardé 100 % secret jusqu’à l’ouverture ✨
                        </p>
                      )}

                      {line.cartItem.boxSelection?.mode === 'custom' &&
                        Array.isArray(line.cartItem.boxSelection.items) &&
                        line.cartItem.boxSelection.items.length > 0 && (
                          <div className="space-y-1 pt-0.5">
                            <ul className="text-[11px] text-[#5C534A] space-y-0.5 pl-2 border-l-2 border-[#D6CEC2]">
                              {line.cartItem.boxSelection.items.map((bi, bIdx) => (
                                <li key={`${bi.productId}_${bi.variantId || bIdx}`} className="truncate">
                                  • {bi.illustrationName} — {bi.formatLabel}
                                </li>
                              ))}
                            </ul>
                            {onEditBoxCartItem &&
                              !line.cartItem.boxSelection?.standaloneAdventure && (
                                <button
                                  type="button"
                                  onClick={() => onEditBoxCartItem(line.cartItem)}
                                  className="text-[11px] font-bold text-[#21463A] hover:underline cursor-pointer"
                                >
                                  Modifier ma composition →
                                </button>
                              )}
                          </div>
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
                              Math.max(1, line.cartItem.quantity - 1),
                              line.cartItem.cartLineId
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
                              Math.min(line.availableStock, line.cartItem.quantity + 1),
                              line.cartItem.cartLineId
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

                      <div className="flex items-center gap-1">
                        {onToggleWishlist && !isBox && (
                          <button
                            type="button"
                            onClick={() =>
                              onToggleWishlist(line.product.id, line.cartItem.variantId)
                            }
                            className={`p-2 rounded-lg transition-colors cursor-pointer ${
                              isInWishlist(line.product.id, line.cartItem.variantId)
                                ? 'text-[#C83E4D] bg-rose-50'
                                : 'text-[#8E8478] hover:text-[#C83E4D] hover:bg-rose-50'
                            }`}
                            title={
                              isInWishlist(line.product.id, line.cartItem.variantId)
                                ? 'Dans ma liste de souhaits'
                                : 'Ajouter à ma liste de souhaits'
                            }
                            aria-label={
                              isInWishlist(line.product.id, line.cartItem.variantId)
                                ? 'Retirer de ma liste de souhaits'
                                : 'Ajouter à ma liste de souhaits'
                            }
                          >
                            <Heart
                              className={`w-4 h-4 ${
                                isInWishlist(line.product.id, line.cartItem.variantId)
                                  ? 'fill-[#C83E4D]'
                                  : ''
                              }`}
                            />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            onRemoveItem(
                              line.product.id,
                              line.cartItem.variantId,
                              line.cartItem.cartLineId
                            )
                          }
                          className="p-2 text-[#8E8478] hover:text-[#C83E4D] rounded-lg hover:bg-rose-50 cursor-pointer"
                          title="Retirer du panier"
                          aria-label="Retirer du panier"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}

              {onAddCartToWishlist && (
                <div className="px-4 sm:px-5 py-3 bg-[#FAF7F2] flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-[#5C534A]">
                    Envie de garder ces créations de côté ou de les souffler à un proche ?
                  </span>
                  <button
                    type="button"
                    onClick={onAddCartToWishlist}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C83E4D] hover:text-[#A9313F] cursor-pointer"
                  >
                    <Heart className="w-3.5 h-3.5" />
                    <span>Tout ajouter à ma liste de souhaits</span>
                  </button>
                </div>
              )}
            </div>

            {/* WISHLIST CARD INSIDE CART VIEW */}
            <section className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 space-y-4 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <h2 className="font-editorial text-lg font-bold text-[#21463A] flex items-center gap-2">
                    <Heart className="w-4 h-4 fill-[#C83E4D] text-[#C83E4D] shrink-0" />
                    <span>
                      {isNoel ? 'Ma Liste de Souhaits pour Noël' : 'Ma Liste de Souhaits'} ({resolvedWishlist.length})
                    </span>
                  </h2>
                  <p className="text-xs text-[#5C534A]">
                    {isNoel
                      ? 'Envoie tes coups de cœur dans la boîte aux lettres du Père Noël — à un proche ou à toi-même !'
                      : 'Garde tes créations préférées et envoie ta liste par e-mail à un proche ou à toi-même.'}
                  </p>
                </div>

                {onOpenSantaWishlist && (
                  <button
                    type="button"
                    onClick={() => {
                      if (resolvedWishlist.length === 0 && onAddCartToWishlist) {
                        onAddCartToWishlist();
                      }
                      onOpenSantaWishlist();
                    }}
                    className="px-4 py-2.5 rounded-full bg-[#21463A] hover:bg-[#19362C] text-white text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 shrink-0"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>
                      {isNoel ? 'Ouvrir la boîte du Père Noël' : 'Envoyer ma liste'}
                    </span>
                  </button>
                )}
              </div>

              {resolvedWishlist.length === 0 ? (
                <p className="text-xs text-[#6E645B] bg-[#FAF7F2] border border-dashed border-[#D6CEC2] rounded-2xl p-4 text-center">
                  Clique sur le cœur à côté d’un article de ton panier pour l’ajouter à ta liste de souhaits, ou clique directement sur « Envoyer ma liste au Père Noël » pour y glisser tout ton panier.
                </p>
              ) : (
                <div className="divide-y divide-[#EFE8DC] border border-[#E5DDD0] rounded-2xl overflow-hidden">
                  {resolvedWishlist.map((entry) => (
                    <div
                      key={`${entry.product.id}-${entry.item.variantId || 'base'}`}
                      className="p-3 bg-white flex items-center gap-3"
                    >
                      <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#F8F5EE] border border-[#E5DDD0] shrink-0">
                        {entry.imageUrl ? (
                          <img
                            src={entry.imageUrl}
                            alt={entry.product.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#8E8478]">
                            <Package className="w-4 h-4" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-[#1E1B18] truncate">
                          {entry.product.name}
                        </p>
                        <p className="text-[11px] text-[#5C534A] truncate tabular-nums">
                          {entry.variantLabel ? `${entry.variantLabel} · ` : ''}
                          {formatPriceCents(entry.priceCents, currency)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {onAddToCart && (
                          <button
                            type="button"
                            onClick={() => onAddToCart(entry.product.id, entry.item.variantId, 1)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#EEF6F3] hover:bg-[#21463A] text-[#21463A] hover:text-white text-[11px] font-bold transition-colors cursor-pointer"
                          >
                            + Panier
                          </button>
                        )}
                        {onRemoveFromWishlist && (
                          <button
                            type="button"
                            onClick={() => onRemoveFromWishlist(entry.product.id, entry.item.variantId)}
                            className="p-1.5 text-[#8E8478] hover:text-[#C83E4D] rounded-lg hover:bg-rose-50 cursor-pointer"
                            aria-label="Retirer de la liste de souhaits"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
          ) : (
            <form onSubmit={handleStartPayment} className="space-y-6">
              {/* CHECKOUT ACCOUNT & GUEST MODE ENCART (AT THE VERY TOP) */}
              <CheckoutAccountRequiredBox
                isLoggedIn={Boolean(liveAuthUser?.uid)}
                loggedInEmail={liveAuthUser?.email}
                allowGuest={!hasSubscriptionInCart}
                mode={accountMode}
                onChangeMode={setAccountMode}
                email={customer.email}
                onChangeEmail={(val) => setCustomer((p) => ({ ...p, email: val }))}
                password={accountPassword}
                onChangePassword={setAccountPassword}
                confirmPassword={accountConfirmPassword}
                onChangeConfirmPassword={setAccountConfirmPassword}
                birthDate={accountBirthDate}
                onChangeBirthDate={setAccountBirthDate}
                disabled={Boolean(activeCheckoutId) || creatingCheckout}
                reasonText={
                  hasSubscriptionInCart
                    ? 'La commande en tant qu’invité est disponible sur les articles de la boutique, mais la création d’un compte client est obligatoire pour ton abonnement au Club Papeterie afin de pouvoir gérer tes expéditions mensuelles, mettre en pause ou résilier en toute autonomie.'
                    : undefined
                }
                onGoogleSuccess={(u) => {
                  setLiveAuthUser({ uid: u.uid, email: u.email });
                  setCustomer((p) => ({
                    ...p,
                    email: u.email || p.email,
                    fullName: p.fullName || u.displayName || '',
                  }));
                }}
              />

              {/* Customer Coordinates */}
              <section
                className={`relative overflow-hidden rounded-[24px] shadow-2xs ${
                  isNoel
                    ? 'bg-gradient-to-b from-[#FFFDFB] to-[#FFF8F3] border-2 border-[#EAC8CB]'
                    : 'bg-white border border-[#E5DDD0]'
                }`}
              >
                {isNoel && <CandyCaneRibbonTrim className="shrink-0" />}
                {isNoel && <HollySprigCorner className="top-2.5 right-2.5 opacity-85" />}
                <div className="p-5 sm:p-7 space-y-4">
                  <h2
                    className={`font-editorial text-lg sm:text-xl font-bold flex items-center gap-2.5 pr-12 ${
                      isNoel ? 'text-[#21463A]' : 'text-[#1E1B18]'
                    }`}
                  >
                    {isNoel ? (
                      <>
                        <span className="w-7 h-7 rounded-full bg-[#C83E4D] text-white text-xs font-extrabold inline-flex items-center justify-center shrink-0 shadow-2xs">
                          1
                        </span>
                        <span>
                          {isDigitalOnlyCart
                            ? 'Tes coordonnées (offrant / facturation)'
                            : 'Tes coordonnées de livraison'}
                        </span>
                      </>
                    ) : isDigitalOnlyCart ? (
                      '1. Tes coordonnées (offrant / facturation)'
                    ) : (
                      '1. Tes coordonnées de livraison'
                    )}
                  </h2>

                  {!isDigitalOnlyCart && addressAutoFilledSource && (
                    <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#EEF6F2] border border-[#21463A]/20 text-xs text-[#21463A]">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span className="font-medium">{addressAutoFilledSource}</span>
                    </div>
                  )}

                  {!isDigitalOnlyCart &&
                    activeCustomerProfile?.savedAddresses &&
                    activeCustomerProfile.savedAddresses.length > 1 && (
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-semibold text-[#5C534A]">
                          Choisir une adresse enregistrée :
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {activeCustomerProfile.savedAddresses.map((addr) => {
                            const isSelected =
                              customer.addressLine1.trim() === (addr.addressLine1 || '').trim() &&
                              customer.postalCode.trim() === (addr.postalCode || '').trim() &&
                              customer.city.trim() === (addr.city || '').trim();
                            return (
                              <button
                                key={addr.id}
                                type="button"
                                disabled={Boolean(activeCheckoutId)}
                                onClick={() => {
                                  setCustomer((p) => ({
                                    ...p,
                                    fullName: addr.fullName || p.fullName,
                                    phone: addr.phone || p.phone,
                                    addressLine1: addr.addressLine1 || '',
                                    addressLine2: addr.addressLine2 || '',
                                    postalCode: addr.postalCode || '',
                                    city: addr.city || '',
                                    countryCode: (COUNTRY_OPTIONS.some((c) => c.code === addr.countryCode)
                                      ? addr.countryCode
                                      : 'FR') as ShopCustomerAddress['countryCode'],
                                  }));
                                  setAddressAutoFilledSource(
                                    `Adresse « ${addr.label || addr.city} » sélectionnée.`
                                  );
                                }}
                                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-60 ${
                                  isSelected
                                    ? 'bg-[#21463A] text-white border-[#21463A]'
                                    : 'bg-[#FAF7F2] text-[#1E1B18] border-[#D6CEC2] hover:border-[#C83E4D]'
                                }`}
                              >
                                {addr.label || addr.city} — {addr.postalCode} {addr.city}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-[#1E1B18]">Prénom *</span>
                      <input
                        type="text"
                        required
                        autoComplete="given-name"
                        disabled={Boolean(activeCheckoutId)}
                        value={
                          checkoutFirstName !== null
                            ? checkoutFirstName
                            : fetchedUserProfile?.firstName ||
                              customer.fullName.split(/\s+/)[0] ||
                              ''
                        }
                        onChange={(e) => {
                          const nextFirst = e.target.value;
                          const curLast =
                            checkoutLastName !== null
                              ? checkoutLastName
                              : fetchedUserProfile?.lastName ||
                                customer.fullName.split(/\s+/).slice(1).join(' ') ||
                                '';
                          setCheckoutFirstName(nextFirst);
                          setCustomer((p) => ({
                            ...p,
                            fullName: `${nextFirst} ${curLast}`.trim(),
                          }));
                        }}
                        placeholder="Camille"
                        className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm focus:outline-none select-text disabled:opacity-60"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-[#1E1B18]">Nom *</span>
                      <input
                        type="text"
                        required
                        autoComplete="family-name"
                        disabled={Boolean(activeCheckoutId)}
                        value={
                          checkoutLastName !== null
                            ? checkoutLastName
                            : fetchedUserProfile?.lastName ||
                              customer.fullName.split(/\s+/).slice(1).join(' ') ||
                              ''
                        }
                        onChange={(e) => {
                          const nextLast = e.target.value;
                          const curFirst =
                            checkoutFirstName !== null
                              ? checkoutFirstName
                              : fetchedUserProfile?.firstName ||
                                customer.fullName.split(/\s+/)[0] ||
                                '';
                          setCheckoutLastName(nextLast);
                          setCustomer((p) => ({
                            ...p,
                            fullName: `${curFirst} ${nextLast}`.trim(),
                          }));
                        }}
                        placeholder="Martin"
                        className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm focus:outline-none select-text disabled:opacity-60"
                      />
                    </label>
                  </div>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#1E1B18]">Ton adresse e-mail *</span>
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

                {!isDigitalOnlyCart && (
                  <>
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
                  </>
                )}

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1E1B18]">Note pour l’atelier (optionnel)</span>
                  <textarea
                    rows={2}
                    disabled={Boolean(activeCheckoutId)}
                    value={customer.customerNote || ''}
                    onChange={(e) => setCustomer((p) => ({ ...p, customerNote: e.target.value }))}
                    placeholder="Précision pour l’atelier..."
                    className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm focus:outline-none select-text disabled:opacity-60"
                  />
                </label>
                </div>
              </section>



              {/* GIFT CARD RECIPIENT(S) SECTION */}
              {giftCardUnits.length > 0 && (
                <section className="bg-gradient-to-br from-[#FFFDF9] to-[#FAF5E9] border-2 border-[#C99A3B]/70 rounded-[24px] p-5 sm:p-7 space-y-4 shadow-2xs">
                  <div className="space-y-1">
                    <h2 className="font-editorial text-lg sm:text-xl font-bold text-[#21463A] flex items-center gap-2">
                      <Gift className="w-5 h-5 text-[#B82E3D] shrink-0" />
                      <span>
                        Destinataire{giftCardUnits.length > 1 ? 's' : ''} de ta carte cadeau *
                      </span>
                    </h2>
                    <p className="text-xs text-[#5C534A] leading-relaxed">
                      Dès la validation de ta commande, un <strong>code cadeau unique valable 1 an</strong> (utilisable uniquement avec son adresse e-mail) sera envoyé automatiquement à la personne de ton choix.
                    </p>
                  </div>

                  <div className="space-y-4">
                    {giftCardUnits.map((unit, idx) => {
                      const rec = giftCardRecipients[unit.key] || {
                        recipientEmail: '',
                        recipientName: '',
                        personalMessage: '',
                      };
                      return (
                        <div
                          key={unit.key}
                          className="p-4 rounded-2xl bg-white border border-[#E5DDD0] space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-[#B82E3D] uppercase tracking-wider">
                              🎁 {unit.label}
                              {giftCardUnits.length > 1 ? ` (#${idx + 1})` : ''}
                            </span>
                            <span className="text-[11px] font-bold text-[#21463A] px-2.5 py-0.5 rounded-full bg-[#EEF6F3]">
                              Valable 1 an
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <label className="block space-y-1">
                              <span className="text-xs font-semibold text-[#1E1B18]">
                                E-mail de la personne à qui tu l’offres *
                              </span>
                              <input
                                type="email"
                                required
                                disabled={Boolean(activeCheckoutId)}
                                value={rec.recipientEmail}
                                onChange={(e) =>
                                  updateGiftCardRecipient(unit.key, {
                                    recipientEmail: e.target.value,
                                  })
                                }
                                placeholder="destinataire@exemple.com"
                                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#B82E3D] rounded-xl text-sm focus:outline-none select-text disabled:opacity-60"
                              />
                            </label>
                            <label className="block space-y-1">
                              <span className="text-xs font-semibold text-[#1E1B18]">
                                Prénom du destinataire (optionnel)
                              </span>
                              <input
                                type="text"
                                disabled={Boolean(activeCheckoutId)}
                                value={rec.recipientName}
                                onChange={(e) =>
                                  updateGiftCardRecipient(unit.key, {
                                    recipientName: e.target.value,
                                  })
                                }
                                placeholder="Ex : Léa"
                                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#B82E3D] rounded-xl text-sm focus:outline-none select-text disabled:opacity-60"
                              />
                            </label>
                          </div>
                          <label className="block space-y-1">
                            <span className="text-xs font-semibold text-[#1E1B18]">
                              Petit mot personnalisé dans son e-mail (optionnel)
                            </span>
                            <textarea
                              rows={2}
                              disabled={Boolean(activeCheckoutId)}
                              value={rec.personalMessage}
                              onChange={(e) =>
                                updateGiftCardRecipient(unit.key, {
                                  personalMessage: e.target.value,
                                })
                              }
                              placeholder="Joyeux Noël ! Fais-toi plaisir sur la boutique Sticky & Kawaii ✨"
                              className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#B82E3D] rounded-xl text-xs focus:outline-none select-text disabled:opacity-60"
                            />
                          </label>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Shipping Methods */}
              <section
                className={`relative overflow-hidden rounded-[24px] shadow-2xs ${
                  isNoel
                    ? 'bg-gradient-to-b from-[#FFFDFB] to-[#F4FAF7] border-2 border-[#C8DED5]'
                    : 'bg-white border border-[#E5DDD0]'
                }`}
              >
                {isNoel && <CandyCaneRibbonTrim className="shrink-0" />}
                {isNoel && <HollySprigCorner className="top-2.5 right-2.5 opacity-85" />}
                <div className="p-5 sm:p-7 space-y-4">
                  <div className={`flex flex-wrap items-center justify-between gap-2 ${isNoel ? 'pr-12' : ''}`}>
                    <h2
                      className={`font-editorial text-lg sm:text-xl font-bold flex items-center gap-2.5 ${
                        isNoel ? 'text-[#21463A]' : 'text-[#1E1B18]'
                      }`}
                    >
                      {isNoel ? (
                        <>
                          <span className="w-7 h-7 rounded-full bg-[#21463A] text-white text-xs font-extrabold inline-flex items-center justify-center shrink-0 shadow-2xs">
                            2
                          </span>
                          <span>Mode d’expédition</span>
                        </>
                      ) : (
                        '2. Mode d’expédition'
                      )}
                    </h2>
                    {!isDigitalOnlyCart && (
                      <span className="text-xs text-[#7D746A] tabular-nums">
                        Poids estimé : {totalWeightGrams} g
                      </span>
                    )}
                  </div>
                {isDigitalOnlyCart ? (
                  <div className="p-4 rounded-2xl bg-[#EEF6F3] border border-[#CBE0D8] flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Mail className="w-5 h-5 text-[#21463A] shrink-0" />
                      <div>
                        <p className="text-sm font-bold text-[#21463A]">
                          Envoi numérique par e-mail · Instantané
                        </p>
                        <p className="text-xs text-[#4C665C]">
                          Aucun frais de port : la carte cadeau est envoyée directement par e-mail après paiement.
                        </p>
                      </div>
                    </div>
                    <span className="font-editorial font-bold text-sm text-[#21463A] shrink-0">
                      Offert
                    </span>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {eligibleShippingRules.map((rule) => {
                      const priceForRule = computeRuleShippingCents(
                        rule,
                        subtotalAfterDiscount,
                        settings.freeShippingGlobalThresholdCents
                      );
                      const isPickup = isPickupShippingRule(rule);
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
                                <p className="text-xs text-[#5C534A] mt-0.5 leading-relaxed">
                                  {/tarif pro la poste|monaco,\s*andorre/i.test(rule.description)
                                    ? 'France métropolitaine.'
                                    : rule.description}
                                </p>
                              )}
                            </div>
                          </div>
                          <span className="font-editorial font-bold text-sm text-[#21463A] tabular-nums shrink-0">
                            {isPickup
                              ? 'Gratuit'
                              : priceForRule === 0
                              ? 'Offert'
                              : formatPriceCents(priceForRule, currency)}
                          </span>
                        </label>
                      );
                    })}
                    {isPickupShippingRule(selectedShippingRule) && (
                      <div className="p-3.5 rounded-2xl bg-[#EEF6F3] border border-[#CBE0D8] text-xs text-[#21463A] leading-relaxed">
                        <strong>Remise en main propre sur Calais (62) :</strong> aucun frais de port appliqué. Après validation de ta commande, je te recontacte par e-mail ou téléphone pour convenir ensemble du lieu et du créneau de rendez-vous sur Calais.
                      </div>
                    )}
                  </div>
                )}
                </div>
              </section>

              {/* Legal Consent + Payment Method (SumUp or PayPal) */}
              <section
                className={`relative overflow-hidden rounded-[24px] shadow-2xs ${
                  isNoel
                    ? 'bg-gradient-to-b from-[#FFFDFB] to-[#FFF8F6] border-2 border-[#EAC8CB]'
                    : 'bg-white border border-[#E5DDD0]'
                }`}
              >
                {isNoel && <CandyCaneRibbonTrim className="shrink-0" />}
                {isNoel && <HollySprigCorner className="top-2.5 right-2.5 opacity-85" />}
                <div className="p-5 sm:p-7 space-y-4">
                  <div className={`flex flex-wrap items-center justify-between gap-2 ${isNoel ? 'pr-12' : ''}`}>
                    <h2
                      className={`font-editorial text-lg sm:text-xl font-bold inline-flex items-center gap-2.5 ${
                        isNoel ? 'text-[#21463A]' : 'text-[#1E1B18]'
                      }`}
                    >
                      {isNoel ? (
                        <>
                          <span className="w-7 h-7 rounded-full bg-[#C83E4D] text-white text-xs font-extrabold inline-flex items-center justify-center shrink-0 shadow-2xs">
                            3
                          </span>
                          <span>Moyen de paiement sécurisé</span>
                        </>
                      ) : (
                        <span>3. Moyen de paiement sécurisé</span>
                      )}
                    </h2>
                  </div>

                {!activeCheckoutId && !activePayPalOrderId && (
                  <div className="rounded-2xl border border-[#D6CEC2] overflow-hidden divide-y divide-[#E5DDD0] bg-white">
                    {/* 1. CARTE BANCAIRE (SHOPIFY-STYLE ACCORDION WITH INLINE CARD FIELDS) */}
                    <div>
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentMethod('sumup');
                          setCheckoutError(null);
                        }}
                        className={`w-full px-4 py-3.5 text-left transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                          paymentMethod === 'sumup'
                            ? 'bg-[#FFF9F6]'
                            : 'bg-white hover:bg-[#FAF7F2]'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                              paymentMethod === 'sumup' ? 'border-[#C83E4D]' : 'border-[#C4B9AA]'
                            }`}
                          >
                            {paymentMethod === 'sumup' && (
                              <span className="w-2 h-2 rounded-full bg-[#C83E4D]" />
                            )}
                          </span>
                          <CreditCard className="w-4 h-4 text-[#C83E4D] shrink-0" />
                          <div>
                            <p className="text-sm font-bold text-[#1E1B18]">Carte bancaire</p>
                            <p className="text-[11px] text-[#5C534A]">Paiement chiffré SSL · SumUp</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="px-2 py-0.5 rounded bg-white border border-[#D6CEC2] text-[10px] font-bold text-[#1E1B18]">
                            CB
                          </span>
                          <span className="px-2 py-0.5 rounded bg-white border border-[#D6CEC2] text-[10px] font-bold text-[#1A1F71]">
                            VISA
                          </span>
                          <span className="px-2 py-0.5 rounded bg-white border border-[#D6CEC2] text-[10px] font-bold text-[#EB001B]">
                            MC
                          </span>
                        </div>
                      </button>

                      {/* Keep the SumUp card drawer mounted in the DOM (hidden when another payment method is selected) so switching CB -> PayPal -> CB stays instant and never breaks the iframe */}
                      <div
                        className={`bg-[#FAF7F2] border-t border-[#E5DDD0] p-4 sm:p-5 space-y-3 ${
                          paymentMethod === 'sumup' ? 'block' : 'hidden'
                        }`}
                      >
                          {!sumupStatus.checked ? (
                            <div className="flex items-center gap-2 text-xs text-[#5C534A] py-2">
                              <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#C83E4D]" />
                              <span>Connexion au terminal sécurisé SumUp…</span>
                            </div>
                          ) : sumupStatus.blocked || !sumupStatus.configured ? (
                            <p className="text-xs text-[#C83E4D] font-semibold">
                              Le module carte bancaire SumUp est momentanément indisponible.
                            </p>
                          ) : !sumupStatus.testMode || isOfficialSumupLive ? (
                            /* Official PCI-DSS SumUp Card SDK v2 embedded right beneath "Carte bancaire" */
                            <div className="space-y-2.5">
                              {inlineSumupLoading && (
                                <div className="flex items-center gap-2 text-xs text-[#5C534A] py-2">
                                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#C83E4D]" />
                                  <span>Chargement du formulaire carte sécurisé SumUp…</span>
                                </div>
                              )}
                              {inlineSumupError && (
                                <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-950 space-y-2">
                                  <p className="font-bold flex items-center gap-1.5 text-[#C83E4D]">
                                    <AlertCircle className="w-4 h-4 shrink-0" />
                                    <span>Formulaire SumUp production non initialisé</span>
                                  </p>
                                  <p className="leading-relaxed">{inlineSumupError}</p>
                                  <button
                                    type="button"
                                    onClick={() => setInlineSumupRetryNonce((n) => n + 1)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-rose-100 border border-rose-300 text-[#C83E4D] font-bold text-[11px] cursor-pointer transition-colors"
                                  >
                                    <RefreshCw className="w-3 h-3" />
                                    <span>Réessayer</span>
                                  </button>
                                </div>
                              )}
                              <div
                                id="sumup-card-inline"
                                className={`min-h-[180px] bg-white border border-[#D6CEC2] rounded-xl p-3 ${
                                  inlineSumupError ? 'hidden' : 'block'
                                }`}
                              />
                              {!inlineSumupError && (
                                <div className="space-y-2">
                                  <p className="text-[11px] text-[#5C534A] flex items-center gap-1.5">
                                    <Lock className="w-3.5 h-3.5 text-[#21463A] shrink-0" />
                                    <span>
                                      Saisis tes numéros de carte ci-dessus, coche les CGV puis clique sur « Confirmer et payer ».
                                    </span>
                                  </p>
                                  <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl bg-[#EEF6F2] border border-[#21463A]/20 text-[11px] text-[#21463A] leading-relaxed">
                                    <ShieldCheck className="w-4 h-4 text-[#21463A] shrink-0 mt-0.5" />
                                    <span>
                                      <strong>Paiement ultra-sécurisé (Sécurité +++) :</strong> tes coordonnées bancaires sont chiffrées de bout en bout, ne sont <strong>jamais enregistrées ni stockées sur notre site</strong>, et <strong>seul SumUp</strong> (établissement de paiement certifié PCI-DSS &amp; 3D Secure) y a accès.
                                    </span>
                                  </div>
                                </div>
                              )}
                            </div>
                          ) : (
                            /* Sandbox Simulator Shopify-style inline card entry (ONLY when testMode is explicitly enabled in BV) */
                            <div className="space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[11px] font-semibold text-[#5C534A] flex items-center gap-1.5">
                                  <Lock className="w-3.5 h-3.5 text-[#21463A]" />
                                  <span>Saisis tes informations de carte bancaire</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setTestCardNumber('4242 4242 4242 4242');
                                    setTestCardExpiry('12 / 29');
                                    setTestCardCvc('123');
                                    if (!testCardHolder) {
                                      setTestCardHolder(customer.fullName || 'Client Test');
                                    }
                                    setCheckoutError(null);
                                  }}
                                  className="text-[11px] font-bold text-[#21463A] bg-white hover:bg-[#EEF6F2] border border-[#21463A]/30 px-2.5 py-1 rounded-lg cursor-pointer transition-colors"
                                >
                                  Remplir carte test
                                </button>
                              </div>

                              <div className="space-y-2.5">
                                <div className="relative">
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    autoComplete="off"
                                    value={testCardNumber}
                                    onChange={(e) => {
                                      const digits = e.target.value.replace(/\D/g, '').slice(0, 16);
                                      const formatted = digits.replace(/(\d{4})(?=\d)/g, '$1 ');
                                      setTestCardNumber(formatted);
                                    }}
                                    placeholder="Numéro de carte"
                                    aria-label="Numéro de carte"
                                    className="w-full pl-3.5 pr-10 py-2.5 bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm font-postal-mono tracking-wider focus:outline-none select-text"
                                  />
                                  <Lock className="w-4 h-4 text-[#8E8478] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    autoComplete="off"
                                    value={testCardExpiry}
                                    onChange={(e) => {
                                      const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                                      const formatted =
                                        digits.length > 2
                                          ? `${digits.slice(0, 2)} / ${digits.slice(2)}`
                                          : digits;
                                      setTestCardExpiry(formatted);
                                    }}
                                    placeholder="Date d’expiration (MM / AA)"
                                    aria-label="Date d'expiration"
                                    className="w-full px-3.5 py-2.5 bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm font-postal-mono focus:outline-none select-text"
                                  />
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    autoComplete="off"
                                    value={testCardCvc}
                                    onChange={(e) =>
                                      setTestCardCvc(e.target.value.replace(/\D/g, '').slice(0, 4))
                                    }
                                    placeholder="Code de sécurité (CVV)"
                                    aria-label="Code de sécurité"
                                    className="w-full px-3.5 py-2.5 bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm font-postal-mono focus:outline-none select-text"
                                  />
                                </div>

                                <input
                                  type="text"
                                  autoComplete="off"
                                  value={testCardHolder}
                                  onChange={(e) => setTestCardHolder(e.target.value)}
                                  placeholder="Nom sur la carte"
                                  aria-label="Nom sur la carte"
                                  className="w-full px-3.5 py-2.5 bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm focus:outline-none select-text"
                                />
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-amber-900">
                                <span>Mode test isolé (aucun débit réel) — résultat simulé :</span>
                                <div className="flex items-center gap-1.5">
                                  {(
                                    [
                                      { id: 'PAID', label: 'Accepté' },
                                      { id: 'FAILED', label: 'Refusé' },
                                      { id: 'CANCELLED', label: 'Annulé' },
                                    ] as const
                                  ).map((opt) => (
                                    <button
                                      key={opt.id}
                                      type="button"
                                      onClick={() => setTestCardOutcome(opt.id)}
                                      className={`px-2 py-0.5 rounded-md font-bold border cursor-pointer transition-colors ${
                                        testCardOutcome === opt.id
                                          ? 'bg-[#21463A] text-white border-[#21463A]'
                                          : 'bg-white text-[#5C534A] border-[#D6CEC2] hover:border-[#21463A]'
                                      }`}
                                    >
                                      {opt.label}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                    </div>

                    {/* 2. PAYPAL */}
                    <div>
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentMethod('paypal');
                          setCheckoutError(null);
                        }}
                        className={`w-full px-4 py-3.5 text-left transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                          paymentMethod === 'paypal'
                            ? 'bg-[#F0F6FD]'
                            : 'bg-white hover:bg-[#FAF7F2]'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                              paymentMethod === 'paypal' ? 'border-[#0070BA]' : 'border-[#C4B9AA]'
                            }`}
                          >
                            {paymentMethod === 'paypal' && (
                              <span className="w-2 h-2 rounded-full bg-[#0070BA]" />
                            )}
                          </span>
                          <div>
                            <p className="text-sm font-bold text-[#1E1B18]">PayPal</p>
                            <p className="text-[11px] text-[#5C534A]">Compte PayPal ou paiement en 4×</p>
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded bg-[#0070BA] text-white text-[10px] font-black shrink-0">
                          PayPal
                        </span>
                      </button>

                      {paymentMethod === 'paypal' && (
                        <div className="bg-[#F8FBFF] border-t border-[#E5DDD0] px-4 py-3 text-xs text-[#5C534A]">
                          Après avoir cliqué sur « Payer avec PayPal », la fenêtre sécurisée PayPal s’ouvrira pour finaliser ta commande.
                        </div>
                      )}
                    </div>

                    {/* 3. GOOGLE PAY */}
                    <div>
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentMethod('googlepay');
                          setCheckoutError(null);
                        }}
                        className={`w-full px-4 py-3.5 text-left transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                          paymentMethod === 'googlepay'
                            ? 'bg-[#E8F0FE]/60'
                            : 'bg-white hover:bg-[#FAF7F2]'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                              paymentMethod === 'googlepay' ? 'border-[#1A73E8]' : 'border-[#C4B9AA]'
                            }`}
                          >
                            {paymentMethod === 'googlepay' && (
                              <span className="w-2 h-2 rounded-full bg-[#1A73E8]" />
                            )}
                          </span>
                          <div>
                            <p className="text-sm font-bold text-[#1E1B18]">Google Pay</p>
                            <p className="text-[11px] text-[#5C534A]">Paiement réel via Google Pay</p>
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-black text-white text-[11px] font-bold shrink-0">
                          G Pay
                        </span>
                      </button>

                      {paymentMethod === 'googlepay' && (
                        <div className="bg-[#FAF7F2] border-t border-[#E5DDD0] px-4 py-3 text-xs text-[#5C534A] space-y-1.5">
                          {!walletStatus.googlePay.checked ? (
                            <p className="inline-flex items-center gap-1.5 text-[#5C534A]">
                              <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#1A73E8]" />
                              <span>Vérification de la compatibilité Google Pay…</span>
                            </p>
                          ) : walletStatus.googlePay.available ? (
                            <p>
                              La fenêtre sécurisée Google Pay s’ouvrira pour valider ton règlement réel dès que tu cliqueras sur « Confirmer et payer ».
                            </p>
                          ) : (
                            <p className="text-amber-900 font-medium">
                              {walletStatus.googlePay.reason ||
                                'Google Pay n’est pas disponible sur ce navigateur ou ce compte.'}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {/* 4. APPLE PAY */}
                    <div>
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentMethod('applepay');
                          setCheckoutError(null);
                        }}
                        className={`w-full px-4 py-3.5 text-left transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                          paymentMethod === 'applepay'
                            ? 'bg-[#F2F2F7]'
                            : 'bg-white hover:bg-[#FAF7F2]'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                              paymentMethod === 'applepay' ? 'border-black' : 'border-[#C4B9AA]'
                            }`}
                          >
                            {paymentMethod === 'applepay' && (
                              <span className="w-2 h-2 rounded-full bg-black" />
                            )}
                          </span>
                          <div>
                            <p className="text-sm font-bold text-[#1E1B18]">Apple Pay</p>
                            <p className="text-[11px] text-[#5C534A]">Paiement réel Apple / Safari (Face ID / Touch ID)</p>
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-black text-white text-[11px] font-bold shrink-0">
                           Pay
                        </span>
                      </button>

                      {paymentMethod === 'applepay' && (
                        <div className="bg-[#FAF7F2] border-t border-[#E5DDD0] px-4 py-3 text-xs text-[#5C534A] space-y-1.5">
                          {!walletStatus.applePay.checked ? (
                            <p className="inline-flex items-center gap-1.5 text-[#5C534A]">
                              <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#1E1B18]" />
                              <span>Vérification de la compatibilité Apple Pay…</span>
                            </p>
                          ) : walletStatus.applePay.available ? (
                            <p>
                              La feuille sécurisée Apple Pay (Face ID / Touch ID) s’ouvrira pour valider ton règlement réel dès que tu cliqueras sur « Confirmer et payer ».
                            </p>
                          ) : (
                            <p className="text-amber-900 font-medium">
                              {walletStatus.applePay.reason ||
                                'Apple Pay n’est pas disponible sur ce navigateur.'}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {((paymentMethod === 'sumup' && sumupStatus.checked && sumupStatus.testMode && !sumupStatus.blocked) ||
                  ((paymentMethod === 'paypal' || paymentMethod === 'googlepay' || paymentMethod === 'applepay') &&
                    paypalStatus.checked &&
                    paypalStatus.testMode &&
                    !paypalStatus.blocked)) && (
                  <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-2xl text-xs text-amber-950 flex items-start gap-2.5">
                    <Sparkles className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">
                        MODE TEST ACTIF ({paymentMethod === 'sumup' ? 'SumUp' : 'PayPal'}) — Aucun débit réel
                      </p>
                      <p className="text-[11px] text-amber-900 leading-relaxed mt-0.5">
                        Environnement de simulation isolé : tu peux tester un paiement accepté, refusé ou annulé en toute sécurité.
                      </p>
                    </div>
                  </div>
                )}

                {paymentMethod === 'sumup' && sumupStatus.checked && (sumupStatus.blocked || !sumupStatus.configured) && (
                  <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-950 space-y-2">
                    <p className="font-bold flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4 text-[#C83E4D] shrink-0" />
                      <span>Paiement SumUp temporairement bloqué par sécurité</span>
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

                {/* Optional Newsletter Opt-In (Unchecked by default - RGPD) */}
                {!activeCheckoutId && !activePayPalOrderId && (
                  <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#FDFBF7] border border-[#E5DDD0] text-xs text-[#1E1B18] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newsletterOptIn}
                      onChange={(e) => setNewsletterOptIn(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-[#21463A] shrink-0"
                    />
                    <span className="leading-relaxed">
                      <span className="font-semibold text-[#21463A]">Newsletter de l’atelier (optionnel) :</span>{' '}
                      Oui, j’accepte de recevoir les nouveautés et actualités Sticky &amp; Kawaii par e-mail (
                      <strong>1 e-mail par semaine maximum</strong>, désinscription possible à tout moment).
                    </span>
                  </label>
                )}

                {/* Mandatory Unchecked CGV Checkbox */}
                {!activeCheckoutId && !activePayPalOrderId && (
                  <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] text-xs text-[#1E1B18] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cgvAccepted}
                      onChange={(e) => setCgvAccepted(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-[#C83E4D] shrink-0"
                    />
                    <span className="leading-relaxed">
                      J’ai lu et j’accepte les{' '}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setLegalModalSlug('cgv');
                        }}
                        className="font-bold text-[#C83E4D] underline hover:text-[#9E2232] cursor-pointer"
                      >
                        Conditions Générales de Vente (CGV)
                      </button>{' '}
                      ainsi que la{' '}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setLegalModalSlug('politique-confidentialite');
                        }}
                        className="font-bold text-[#C83E4D] underline hover:text-[#9E2232] cursor-pointer"
                      >
                        Politique de confidentialité
                      </button>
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

                {!activeCheckoutId && !activePayPalOrderId ? (
                  <button
                    type="submit"
                    disabled={
                      creatingCheckout ||
                      hasStockIssue ||
                      (paymentMethod === 'sumup' && (!sumupStatus.configured || sumupStatus.blocked)) ||
                      ((paymentMethod === 'paypal' || paymentMethod === 'googlepay' || paymentMethod === 'applepay') &&
                        paypalStatus.blocked) ||
                      (paymentMethod === 'googlepay' &&
                        paypalStatus.mode !== 'sandbox_simulator' &&
                        walletStatus.googlePay.checked &&
                        !walletStatus.googlePay.available) ||
                      (paymentMethod === 'applepay' &&
                        paypalStatus.mode !== 'sandbox_simulator' &&
                        walletStatus.applePay.checked &&
                        !walletStatus.applePay.available)
                    }
                    className={`w-full py-3.5 px-5 text-white rounded-2xl transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 min-h-[56px] active:translate-y-[1px] disabled:bg-stone-300 disabled:text-stone-500 disabled:shadow-none ${
                      paymentMethod === 'paypal'
                        ? 'bg-gradient-to-r from-[#0070BA] to-[#005894] hover:from-[#005EA6] hover:to-[#004A7D] shadow-[0_6px_18px_rgba(0,112,186,0.28)]'
                        : 'bg-gradient-to-r from-[#C83E4D] to-[#A62938] hover:from-[#B53140] hover:to-[#8E1F2D] shadow-[0_6px_18px_rgba(200,62,77,0.3)] border border-[#E6B8BE]/40'
                    }`}
                  >
                    {creatingCheckout ? (
                      <span className="inline-flex items-center gap-2 text-sm sm:text-base font-bold">
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Préparation du paiement sécurisé…</span>
                      </span>
                    ) : (
                      <>
                        <span className="inline-flex items-center justify-center gap-2 text-sm sm:text-base font-extrabold tracking-tight">
                          <ShieldCheck className="w-5 h-5 shrink-0 text-[#FBE192]" />
                          <span>
                            {paymentMethod === 'paypal' ? 'Payer avec PayPal' : 'Confirmer et payer'}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-lg bg-white/18 text-white font-editorial font-bold tabular-nums text-sm sm:text-base">
                            {formatPriceCents(totalCents, currency)}
                          </span>
                        </span>
                        <span className="text-[11px] font-medium text-white/85">
                          Commande avec obligation de paiement
                        </span>
                      </>
                    )}
                  </button>
                ) : activePayPalOrderId ? (
                  <div className="space-y-4">
                    <div className="p-3 bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-[#5C534A]">
                        Session PayPal : <strong className="font-postal-mono text-[#1E1B18]">{activePayPalOrderId}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setActivePayPalOrderId(null);
                          setPendingOrderDraft(null);
                          setCheckoutError(null);
                        }}
                        className="text-[#C83E4D] font-semibold hover:underline cursor-pointer"
                      >
                        Modifier l’adresse ou le moyen de paiement
                      </button>
                    </div>

                    {activePayPalOrderId.startsWith('pp_ord_test_') ? (
                      <div className="bg-[#F0F6FD] border-2 border-dashed border-[#6AA8DF] rounded-2xl p-4 sm:p-5 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-[#0070BA] animate-pulse" />
                            <strong className="text-xs sm:text-sm font-bold text-[#003E6B] font-editorial">
                              MODE TEST PAYPAL — Sandbox isolée (aucun débit)
                            </strong>
                          </div>
                          <span className="text-[10px] font-black uppercase tracking-wider bg-white border border-[#BFD8F2] text-[#0070BA] px-2.5 py-0.5 rounded-md">
                            0 € débité
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <button
                            type="button"
                            disabled={verifyingPayment}
                            onClick={() =>
                              pendingOrderDraft &&
                              capturePayPalOnServer(activePayPalOrderId, pendingOrderDraft, 'PAID')
                            }
                            className="py-3 px-3 bg-[#0070BA] hover:bg-[#005EA6] disabled:bg-stone-300 text-white text-xs font-bold rounded-xl transition-all cursor-pointer inline-flex items-center justify-center gap-1.5"
                          >
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>Simuler PayPal accepté</span>
                          </button>

                          <button
                            type="button"
                            disabled={verifyingPayment}
                            onClick={() =>
                              pendingOrderDraft &&
                              capturePayPalOnServer(activePayPalOrderId, pendingOrderDraft, 'FAILED')
                            }
                            className="py-3 px-3 bg-[#C83E4D] hover:bg-[#A9313F] disabled:bg-stone-300 text-white text-xs font-bold rounded-xl transition-all cursor-pointer inline-flex items-center justify-center gap-1.5"
                          >
                            <XCircle className="w-4 h-4 shrink-0" />
                            <span>Simuler PayPal refusé</span>
                          </button>

                          <button
                            type="button"
                            disabled={verifyingPayment}
                            onClick={() =>
                              pendingOrderDraft &&
                              capturePayPalOnServer(activePayPalOrderId, pendingOrderDraft, 'CANCELLED')
                            }
                            className="py-3 px-3 bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] text-[#1E1B18] text-xs font-bold rounded-xl transition-all cursor-pointer inline-flex items-center justify-center gap-1.5"
                          >
                            <Ban className="w-4 h-4 shrink-0 text-[#5C534A]" />
                            <span>Simuler PayPal annulé</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl p-4">
                        <div ref={paypalMountRef} className="min-h-[140px]" />
                      </div>
                    )}
                  </div>
                ) : activeCheckoutId ? (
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
                ) : null}
                </div>
              </section>
            </form>
          )}
        </div>

        {/* RIGHT COLUMN: STICKY SUMMARY & PROMO CODE (FIRST ON MOBILE IN CHECKOUT) */}
        <aside
          className={`lg:col-span-5 relative overflow-hidden rounded-[24px] shadow-2xs lg:sticky lg:top-20 ${
            mode === 'checkout' ? 'order-1 lg:order-2' : ''
          } ${
            isNoel
              ? 'bg-gradient-to-b from-[#FFFDF9] via-[#FFFBF4] to-[#FAF2E8] border-2 border-[#D9B675]/80'
              : 'bg-white border border-[#E5DDD0]'
          }`}
        >
          {isNoel && <CandyCaneRibbonTrim className="shrink-0" />}
          {isNoel && <HollySprigCorner className="top-2.5 right-2.5 opacity-85" />}
          <div className="p-5 sm:p-7 space-y-5">
            <h2
              className={`font-editorial text-xl font-bold flex items-center gap-2 pr-12 ${
                isNoel ? 'text-[#21463A]' : 'text-[#1E1B18]'
              }`}
            >
              {isNoel && <Gift className="w-5 h-5 text-[#C83E4D] shrink-0" />}
              <span>Récapitulatif de la commande</span>
            </h2>

          {(() => {
            const loyaltyConfig = settings.loyaltySettings || DEFAULT_SHOP_SETTINGS.loyaltySettings!;
            if (loyaltyConfig.enabled === false) return null;

            const checkoutEmail = (customer.email || prefillEmail || '').trim().toLowerCase();
            if (!checkoutEmail) return null;

            const pointsPerEur = Math.max(1, Number(loyaltyConfig.pointsPerEur) || 10);
            const estimatedEarnedPoints = calculateOrderEarnedPoints(subtotalAfterDiscount, loyaltyConfig);
            const loyaltyAcc = getOrCreateLoyaltyAccount(
              checkoutEmail,
              customer.fullName,
              loyaltyConfig.welcomeBonusPoints
            );
            const availablePoints = loyaltyAcc.points || 0;

            // Include ALL active rewards from BV (both discounts AND gifts), sorted by pointsCost
            const activeRewards = [...(loyaltyConfig.rewardsCatalog || [])]
              .filter((r) => r.active && Number(r.pointsCost) > 0)
              .sort((a, b) => a.pointsCost - b.pointsCost);

            const unlockedRewards = activeRewards.filter((r) => availablePoints >= r.pointsCost);
            const lockedRewards = activeRewards.filter((r) => availablePoints < r.pointsCost);
            const minPointsCost =
              activeRewards.length > 0 ? Math.min(...activeRewards.map((r) => r.pointsCost)) : 0;

            // When >2 rewards are unlocked, show a dropdown with ALL possible gains; otherwise show the 2 closest tiers
            const useDropdown = unlockedRewards.length > 2;
            const twoClosestRewards = activeRewards.slice(0, 2);

            const isDiscountReward = (rew: (typeof activeRewards)[number]) =>
              (typeof rew.discountCents === 'number' && rew.discountCents > 0) ||
              rew.rewardType === 'discount_5' ||
              rew.rewardType === 'discount_10';

            const getRewardDiscountCents = (rew: (typeof activeRewards)[number]) =>
              typeof rew.discountCents === 'number' && rew.discountCents > 0
                ? rew.discountCents
                : rew.rewardType === 'discount_10'
                ? 1000
                : rew.rewardType === 'discount_5'
                ? 500
                : 0;

            const getRewardShortLabel = (rew: (typeof activeRewards)[number]) => {
              if (isDiscountReward(rew)) {
                const cents = getRewardDiscountCents(rew);
                return `-${formatPriceCents(cents, currency)}`;
              }
              return `🎁 ${rew.title}`;
            };

            const handleRedeemCheckoutReward = async (rew: (typeof activeRewards)[number]) => {
              if (activeCheckoutId) return;
              const isDiscount = isDiscountReward(rew);
              const discCents = isDiscount ? getRewardDiscountCents(rew) : undefined;
              const res = redeemReward(
                checkoutEmail,
                rew.rewardType,
                rew.pointsCost,
                rew.title,
                discCents
              );
              if (!res.success) {
                setCheckoutLoyaltyFeedback(res.error || 'Solde insuffisant.');
                return;
              }

              if (isDiscount && discCents && discCents > 0) {
                const discountEurLabel = formatPriceCents(discCents, currency);
                const code = `FID${Math.round(discCents / 100)}-${Math.random()
                  .toString(36)
                  .substring(2, 8)
                  .toUpperCase()}`;
                const newPromo: ShopPromoCode = {
                  id: `promo_${Date.now()}`,
                  code,
                  discountType: 'fixed',
                  value: discCents,
                  active: true,
                  usedCount: 0,
                  maxUses: 1,
                  assignedCustomerEmail: checkoutEmail,
                  createdAt: Date.now(),
                };
                const nextSettings = {
                  ...settings,
                  promoCodes: [...(settings.promoCodes || []), newPromo],
                  updatedAt: Date.now(),
                };
                if (onSaveSettings) {
                  await onSaveSettings(nextSettings);
                }
                setPromoInput(code);
                setAppliedPromoCode(code);
                const msg = `Félicitations ! ${rew.pointsCost} pts convertis en -${discountEurLabel} (Code ${code} appliqué).`;
                setPromoFeedback(msg);
                setCheckoutLoyaltyFeedback(msg);
              } else {
                const giftCode =
                  res.reward?.code ||
                  `KAW-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
                setRedeemedCheckoutGifts((prev) => [
                  ...prev,
                  {
                    id: `${rew.id}_${Date.now()}`,
                    title: rew.title,
                    code: giftCode,
                    pointsCost: rew.pointsCost,
                  },
                ]);
                setCheckoutLoyaltyFeedback(
                  `Félicitations ! ${rew.pointsCost} pts échangés contre « ${rew.title} » (ajouté automatiquement à ta commande).`
                );
              }
              setSelectedLoyaltyRewardId('');
              setForceRenderKey((k) => k + 1);
            };

            const effectiveDropdownId =
              selectedLoyaltyRewardId && unlockedRewards.some((r) => r.id === selectedLoyaltyRewardId)
                ? selectedLoyaltyRewardId
                : unlockedRewards[0]?.id || '';
            const selectedDropdownReward =
              unlockedRewards.find((r) => r.id === effectiveDropdownId) || null;

            return (
              <div key={forceRenderKey} className="p-3.5 rounded-2xl bg-gradient-to-br from-[#FFF9F5] via-white to-[#FDF4F5] border border-[#DFB342]/70 space-y-2.5 text-xs mb-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#1E1B18] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Mes points fidélité</span>
                  </span>
                  <span className="font-editorial text-base font-bold text-[#C83E4D] tabular-nums">
                    {availablePoints} pts
                  </span>
                </div>
                <p className="text-[11px] text-[#21463A] font-medium">
                  Cette commande te rapportera <strong className="text-[#C83E4D]">+{estimatedEarnedPoints} pts</strong> ({pointsPerEur} pts / € hors frais de port).
                </p>

                {redeemedCheckoutGifts.length > 0 && (
                  <div className="space-y-1">
                    {redeemedCheckoutGifts.map((g) => (
                      <div
                        key={g.id}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#EEF6F2] border border-[#21463A]/20 text-[11px] font-semibold text-[#21463A]"
                      >
                        <Gift className="w-3.5 h-3.5 shrink-0 text-[#C83E4D]" />
                        <span>Cadeau ajouté à ta commande : {g.title}</span>
                      </div>
                    ))}
                  </div>
                )}

                {activeRewards.length > 0 && (
                  <>
                    <p className="text-[11px] text-[#5C534A] leading-relaxed">
                      {useDropdown
                        ? `Tu as débloqué ${unlockedRewards.length} récompenses ! Choisis ton gain (réduction ou cadeau) :`
                        : `Échange tes points contre une réduction ou un cadeau (dès ${minPointsCost} pts) :`}
                    </p>

                    {useDropdown ? (
                      <div className="flex flex-col sm:flex-row gap-2">
                        <select
                          disabled={Boolean(activeCheckoutId)}
                          value={effectiveDropdownId}
                          onChange={(e) => setSelectedLoyaltyRewardId(e.target.value)}
                          aria-label="Choisir une récompense fidélité"
                          className="flex-1 px-3 py-2 bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-lg text-xs font-semibold text-[#1E1B18] focus:outline-none cursor-pointer disabled:opacity-60"
                        >
                          <optgroup label={`Disponibles maintenant (${unlockedRewards.length})`}>
                            {unlockedRewards.map((rew) => (
                              <option key={rew.id} value={rew.id}>
                                {getRewardShortLabel(rew)} — {rew.pointsCost} pts
                              </option>
                            ))}
                          </optgroup>
                          {lockedRewards.length > 0 && (
                            <optgroup label="Prochains paliers">
                              {lockedRewards.map((rew) => (
                                <option key={rew.id} value={rew.id} disabled>
                                  {getRewardShortLabel(rew)} — {rew.pointsCost} pts (Manque {rew.pointsCost - availablePoints} pts)
                                </option>
                              ))}
                            </optgroup>
                          )}
                        </select>
                        <button
                          type="button"
                          disabled={!selectedDropdownReward || Boolean(activeCheckoutId)}
                          onClick={() => {
                            if (selectedDropdownReward) {
                              void handleRedeemCheckoutReward(selectedDropdownReward);
                            }
                          }}
                          className="px-3.5 py-2 bg-[#21463A] hover:bg-[#1A382E] disabled:bg-stone-300 disabled:text-stone-600 text-white font-bold rounded-lg cursor-pointer transition-colors text-[11px] shrink-0"
                        >
                          Échanger
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {twoClosestRewards.map((rew, idx) => {
                          const canRedeem = availablePoints >= rew.pointsCost && !activeCheckoutId;
                          return (
                            <button
                              key={rew.id}
                              type="button"
                              disabled={!canRedeem}
                              onClick={() => void handleRedeemCheckoutReward(rew)}
                              className={`py-2 px-2.5 text-white font-bold rounded-lg cursor-pointer transition-colors text-center text-[11px] disabled:bg-stone-300 disabled:text-stone-600 disabled:cursor-not-allowed ${
                                idx % 2 === 0
                                  ? 'bg-[#21463A] hover:bg-[#1A382E]'
                                  : 'bg-[#C83E4D] hover:bg-[#A9313F]'
                              }`}
                            >
                              <span className="block leading-snug">
                                {getRewardShortLabel(rew)} ({rew.pointsCost} pts)
                              </span>
                              {availablePoints < rew.pointsCost && (
                                <span className="block text-[10px] font-medium opacity-90 mt-0.5">
                                  Manque {rew.pointsCost - availablePoints} pts
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}

                {checkoutLoyaltyFeedback && (
                  <p className="text-[11px] font-semibold text-[#21463A] leading-snug">
                    {checkoutLoyaltyFeedback}
                  </p>
                )}
              </div>
            );
          })()}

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
                  key={
                    line.cartItem.cartLineId ||
                    `${line.product.id}-${line.cartItem.variantId || 'base'}`
                  }
                  className="py-2.5 space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[#1E1B18] font-medium truncate">
                      {line.displayTitle}
                      {line.variantLabel ? ` — ${line.variantLabel}` : ''} × {line.cartItem.quantity}
                    </span>
                    <span className="font-bold text-[#1E1B18] tabular-nums shrink-0">
                      {formatPriceCents(line.lineTotalCents, currency)}
                    </span>
                  </div>
                  {line.cartItem.boxSelection?.mode === 'custom' &&
                    Array.isArray(line.cartItem.boxSelection.items) &&
                    line.cartItem.boxSelection.items.length > 0 && (
                      <p className="text-[10.5px] text-[#5C534A] pl-2 truncate">
                        {line.cartItem.boxSelection.items
                          .map((bi) => `${bi.illustrationName} (${bi.formatLabel})`)
                          .join(', ')}
                      </p>
                    )}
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
                {shippingCents === 0
                  ? isPickupShippingRule(selectedShippingRule)
                    ? 'Gratuit'
                    : 'Offert'
                  : formatPriceCents(shippingCents, currency)}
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
            <div className="space-y-3">
              <button
                type="button"
                disabled={hasStockIssue}
                onClick={onProceedToCheckout}
                className="w-full py-3.5 px-6 bg-[#C83E4D] hover:bg-[#A9313F] disabled:bg-stone-300 text-white text-sm sm:text-base font-bold rounded-full shadow-[0_3px_0_#8B2235] disabled:shadow-none transition-all cursor-pointer"
              >
                Passer à la commande →
              </button>

              {onOpenSantaWishlist && (
                <>
                  <div className="flex items-center gap-3 text-[11px] text-[#8E8478]">
                    <span className="h-px flex-1 bg-[#E5DDD0]" />
                    <span>ou</span>
                    <span className="h-px flex-1 bg-[#E5DDD0]" />
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (resolvedWishlist.length === 0 && onAddCartToWishlist) {
                        onAddCartToWishlist();
                      }
                      onOpenSantaWishlist();
                    }}
                    className="w-full py-3 px-5 bg-[#EEF6F3] hover:bg-[#21463A] text-[#21463A] hover:text-white border border-[#CBE0D8] text-xs sm:text-sm font-bold rounded-full transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                  >
                    <Mail className="w-4 h-4 shrink-0" />
                    <span>
                      {isNoel
                        ? 'Envoyer ma liste de souhaits au Père Noël'
                        : 'Envoyer ma liste de souhaits par e-mail'}
                    </span>
                  </button>
                </>
              )}
            </div>
          )}

          <p className="text-[11px] text-[#5C534A] text-center leading-relaxed">
            Paiement 100% sécurisé via SumUp, PayPal, Google Pay ou Apple Pay · Facture disponible après paiement · Droit de rétractation légal de 14 jours.
          </p>
          </div>
        </aside>
      </div>

      {/* IN-PAGE LEGAL POPUP MODAL (CGV & POLITIQUE DE CONFIDENTIALITÉ) */}
      {legalModalSlug && legalModalContent && (
        <div
          className="fixed inset-0 z-[140] bg-[#1E1B18]/65 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 select-text"
          role="dialog"
          aria-modal="true"
          aria-label={legalModalContent.title}
          onClick={() => setLegalModalSlug(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[86dvh] bg-white rounded-[24px] border border-[#E5DDD0] shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {isNoel && <CandyCaneRibbonTrim className="shrink-0" />}
            <div className="px-5 py-4 bg-[#21463A] text-white flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0 space-y-1">
                <h3 className="font-editorial text-base sm:text-lg font-bold truncate">
                  {legalModalContent.title}
                </h3>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setLegalModalSlug('cgv')}
                    className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                      legalModalSlug === 'cgv'
                        ? 'bg-white text-[#21463A]'
                        : 'bg-white/15 text-white/90 hover:bg-white/25'
                    }`}
                  >
                    CGV
                  </button>
                  <button
                    type="button"
                    onClick={() => setLegalModalSlug('politique-confidentialite')}
                    className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                      legalModalSlug === 'politique-confidentialite'
                        ? 'bg-white text-[#21463A]'
                        : 'bg-white/15 text-white/90 hover:bg-white/25'
                    }`}
                  >
                    Confidentialité
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLegalModalSlug(null)}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer shrink-0"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 sm:p-7">
              <div
                className="prose prose-sm max-w-none text-[#2B2622] leading-relaxed [&_h2]:font-editorial [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-[#21463A] [&_h2]:mt-5 [&_h2]:mb-2 [&_h3]:font-editorial [&_h3]:text-base [&_h3]:font-bold [&_h3]:text-[#1E1B18] [&_h3]:mt-4 [&_h3]:mb-1.5 [&_p]:mb-2.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:mb-3 [&_li]:mb-1"
                dangerouslySetInnerHTML={{ __html: legalModalContent.html }}
              />
            </div>

            <div className="px-5 py-3.5 bg-[#FAF7F2] border-t border-[#E5DDD0] flex flex-wrap items-center justify-end gap-2 shrink-0">
              {!cgvAccepted && (
                <button
                  type="button"
                  onClick={() => {
                    setCgvAccepted(true);
                    setLegalModalSlug(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#17332A] text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  J’accepte et je ferme
                </button>
              )}
              <button
                type="button"
                onClick={() => setLegalModalSlug(null)}
                className="px-4 py-2 rounded-xl border border-[#DFD2BE] bg-white hover:bg-[#EFEAE1] text-xs font-bold text-[#1E1B18] cursor-pointer transition-colors"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
