import {
  ShopAutoReminderRule,
  ShopCollectionCategory,
  ShopEmailTemplate,
  ShopFlashSale,
  ShopOrderStatus,
  ShopProduct,
  ShopPromoCode,
  ShopShippingRule,
  ShopShippingZone,
  ShopStoreSettings,
} from '../types';
import { resolveEffectiveProductPricing } from '../utils/shopPricing';

/**
 * Intentionally empty by default: no fabricated or mock products are ever created.
 * Real products come from the Admin BV (manual creation or SumUp CSV/URL import).
 */
export const DEFAULT_SHOP_PRODUCTS: ShopProduct[] = [];

export const SHOP_CATEGORY_LABELS: Record<
  ShopCollectionCategory,
  { label: string; shortLabel: string; description: string }
> = {
  collections_actuelles: {
    label: 'Collections actuelles',
    shortLabel: 'Collections actuelles',
    description:
      'Les planches de stickers, blocs-notes, cartes postales et créations de saison actuellement disponibles à l’atelier.',
  },
  anciennes_collections: {
    label: 'Anciennes collections',
    shortLabel: 'Anciennes collections',
    description:
      'Les éditions précédentes et trésors d’archives encore en stock en quantités limitées.',
  },
  hors_collections: {
    label: 'Hors collections',
    shortLabel: 'Hors collections',
    description:
      'Les essentiels intemporels, papeterie permanente, accessoires d’atelier et cartes cadeaux.',
  },
};

export const ORDER_STATUS_META: Record<
  ShopOrderStatus,
  { label: string; colorClass: string; badgeClass: string }
> = {
  pending_payment: {
    label: 'Paiement en attente',
    colorClass: 'text-amber-800 bg-amber-50 border-amber-200',
    badgeClass: 'text-amber-800 bg-amber-50 border-amber-200',
  },
  paid_to_prepare: {
    label: 'Payée · À préparer',
    colorClass: 'text-[#C83E4D] bg-rose-50 border-rose-200',
    badgeClass: 'text-[#C83E4D] bg-rose-50 border-rose-200',
  },
  preparing: {
    label: 'En préparation',
    colorClass: 'text-[#532989] bg-purple-50 border-purple-200',
    badgeClass: 'text-[#532989] bg-purple-50 border-purple-200',
  },
  shipped: {
    label: 'Expédiée',
    colorClass: 'text-emerald-800 bg-emerald-50 border-emerald-200',
    badgeClass: 'text-emerald-800 bg-emerald-50 border-emerald-200',
  },
  cancelled: {
    label: 'Annulée',
    colorClass: 'text-[#5C534A] bg-stone-100 border-stone-200',
    badgeClass: 'text-[#5C534A] bg-stone-100 border-stone-200',
  },
  refunded: {
    label: 'Remboursée',
    colorClass: 'text-stone-700 bg-stone-100 border-stone-300',
    badgeClass: 'text-stone-700 bg-stone-100 border-stone-300',
  },
};

export const DEFAULT_SHIPPING_RULES: ShopShippingRule[] = [
  {
    id: 'ship-fr-lettre',
    name: 'Lettre suivie · France',
    description: 'Enveloppe cartonnée protectrice avec numéro de suivi La Poste (stickers & cartes jusqu’à 250g).',
    zone: 'FR',
    carrier: 'La Poste',
    priceCents: 350,
    freeThresholdCents: 4500,
    maxWeightGrams: 250,
    estimatedDays: '2 à 4 jours ouvrés',
    active: true,
  },
  {
    id: 'ship-fr-colissimo',
    name: 'Colissimo Suivi · France',
    description: 'Colis suivi remis sans signature à domicile pour les commandes volumineuses ou fragiles.',
    zone: 'FR',
    carrier: 'Colissimo',
    priceCents: 690,
    freeThresholdCents: 6500,
    estimatedDays: '2 à 3 jours ouvrés',
    active: true,
  },
  {
    id: 'ship-eu-suivi',
    name: 'Envoi Suivi · Europe & Suisse',
    description: 'Expédition suivie vers l’Union Européenne, la Belgique, le Luxembourg et la Suisse.',
    zone: 'EU',
    carrier: 'La Poste Internationale',
    priceCents: 990,
    freeThresholdCents: 8500,
    estimatedDays: '4 à 8 jours ouvrés',
    active: true,
  },
  {
    id: 'ship-world-suivi',
    name: 'Envoi Suivi · International',
    description: 'Expédition internationale avec suivi hors Europe.',
    zone: 'WORLD',
    carrier: 'La Poste Internationale',
    priceCents: 1490,
    estimatedDays: '7 à 14 jours ouvrés',
    active: true,
  },
];

const TPL_CART_SOFT_HTML = `<div style="font-family: 'Plus Jakarta Sans', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background: #FAF7F2; border: 1px solid #E5DDD0; border-radius: 18px; color: #1E1B18;">
  <p style="font-size: 12px; font-weight: bold; color: #C83E4D; margin: 0 0 8px 0;">Atelier Sticky &amp; Kawaii · Papeterie illustrée</p>
  <h2 style="margin: 0 0 12px 0; color: #6E3B63;">Bonjour {{firstName}},</h2>
  <p style="font-size: 14px; line-height: 1.6;">Nous avons gardé de côté les créations que vous aviez sélectionnées à l’atelier (pour un total de <strong>{{cartTotal}}</strong>).</p>
  <div style="background: #FFFFFF; border: 1px solid #E5DDD0; border-radius: 14px; padding: 14px 18px; margin: 16px 0;">{{cartItems}}</div>
  <p style="text-align: center; margin: 22px 0;">
    <a href="{{cartUrl}}" style="display: inline-block; background: #C83E4D; color: #FFFFFF; text-decoration: none; font-weight: bold; padding: 12px 24px; border-radius: 999px;">Retrouver mon panier →</a>
  </p>
  <p style="font-size: 11px; color: #5C534A; margin-top: 20px;">Les stocks et promotions en cours sont recalculés au moment du retour.<br/><a href="{{unsubscribeUrl}}" style="color: #5C534A;">Ne plus recevoir de rappels de panier</a></p>
</div>`;

const TPL_CART_PROMO_HTML = `<div style="font-family: 'Plus Jakarta Sans', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background: #FAF7F2; border: 1px solid #E5DDD0; border-radius: 18px; color: #1E1B18;">
  <p style="font-size: 12px; font-weight: bold; color: #C83E4D; margin: 0 0 8px 0;">Atelier Sticky &amp; Kawaii · Papeterie illustrée</p>
  <h2 style="margin: 0 0 12px 0; color: #6E3B63;">Toujours envie de papeterie {{firstName}} ?</h2>
  <p style="font-size: 14px; line-height: 1.6;">Votre sélection de <strong>{{cartTotal}}</strong> est toujours disponible sous réserve des stocks.</p>
  <div style="background: #FFFFFF; border: 1px solid #E5DDD0; border-radius: 14px; padding: 14px 18px; margin: 16px 0;">{{cartItems}}</div>
  <p style="font-size: 14px; background: #FFF7F5; border: 1px dashed #C83E4D; padding: 12px; border-radius: 12px; text-align: center;">Code cadeau utilisable à la caisse : <strong style="color: #C83E4D;">{{promoCode}}</strong></p>
  <p style="text-align: center; margin: 22px 0;">
    <a href="{{cartUrl}}" style="display: inline-block; background: #C83E4D; color: #FFFFFF; text-decoration: none; font-weight: bold; padding: 12px 24px; border-radius: 999px;">Reprendre ma commande →</a>
  </p>
  <p style="font-size: 11px; color: #5C534A; margin-top: 20px;"><a href="{{unsubscribeUrl}}" style="color: #5C534A;">Me désinscrire des relances panier</a></p>
</div>`;

export const DEFAULT_SHOP_EMAIL_TEMPLATES: ShopEmailTemplate[] = [
  {
    id: 'tpl-cart-soft',
    name: 'Rappel doux · Panier conservé',
    subject: 'Votre petit colis Sticky & Kawaii vous attend toujours ✨',
    htmlBody: TPL_CART_SOFT_HTML,
    bodyHtml: TPL_CART_SOFT_HTML,
    updatedAt: 1700000000000,
  },
  {
    id: 'tpl-cart-promo',
    name: 'Relance avec avantage commercial',
    subject: 'Un petit coup de pouce pour finaliser votre commande Sticky & Kawaii 💌',
    htmlBody: TPL_CART_PROMO_HTML,
    bodyHtml: TPL_CART_PROMO_HTML,
    updatedAt: 1700000000000,
  },
];

export const DEFAULT_AUTO_REMINDER_RULES: ShopAutoReminderRule[] = [
  {
    id: 'rem-step-1',
    name: 'Relance 1 · Rappel doux',
    enabled: false,
    active: false,
    delayMinutes: 120,
    subject: DEFAULT_SHOP_EMAIL_TEMPLATES[0].subject,
    templateId: DEFAULT_SHOP_EMAIL_TEMPLATES[0].id,
    htmlBody: DEFAULT_SHOP_EMAIL_TEMPLATES[0].htmlBody,
    stepOrder: 1,
    requireMarketingConsent: true,
    requireConsent: true,
    stopOnOrderOrRecovery: true,
    updatedAt: 1700000000000,
  },
  {
    id: 'rem-step-2',
    name: 'Relance 2 · Rappel 24h',
    enabled: false,
    active: false,
    delayMinutes: 1440,
    subject: 'Vos créations Sticky & Kawaii sont toujours prêtes',
    templateId: DEFAULT_SHOP_EMAIL_TEMPLATES[0].id,
    htmlBody: DEFAULT_SHOP_EMAIL_TEMPLATES[0].htmlBody,
    stepOrder: 2,
    requireMarketingConsent: true,
    requireConsent: true,
    stopOnOrderOrRecovery: true,
    updatedAt: 1700000000000,
  },
  {
    id: 'rem-step-3',
    name: 'Relance 3 · Dernier rappel + avantage',
    enabled: false,
    active: false,
    delayMinutes: 4320,
    subject: DEFAULT_SHOP_EMAIL_TEMPLATES[1].subject,
    templateId: DEFAULT_SHOP_EMAIL_TEMPLATES[1].id,
    htmlBody: DEFAULT_SHOP_EMAIL_TEMPLATES[1].htmlBody,
    stepOrder: 3,
    requireMarketingConsent: true,
    requireConsent: true,
    stopOnOrderOrRecovery: true,
    updatedAt: 1700000000000,
  },
];

export const DEFAULT_SHOP_SETTINGS: ShopStoreSettings = {
  storeName: 'Boutique Sticky & Kawaii',
  currency: 'EUR',
  lowStockDefaultThreshold: 3,
  freeShippingGlobalThresholdCents: 4500,
  orderConfirmationNote:
    'Merci pour ta commande ! Chaque pli est préparé à la main avec soin à notre atelier de Calais.',
  sumupStatementDescriptor: 'STICKY AND KAWAII',
  sumupTestMode: true,
  abandonedCartTimeoutMinutes: 60,
  maxRemindersPerCart: 3,
  maxAutoRemindersPerCart: 3,
  autoRemindersEnabled: false,
  brevoSyncEnabled: false,
  emailTemplates: DEFAULT_SHOP_EMAIL_TEMPLATES,
  autoReminderRules: DEFAULT_AUTO_REMINDER_RULES,
  shippingRules: DEFAULT_SHIPPING_RULES,
  promoCodes: [],
  hiddenCategories: [],
};

export function formatPriceCents(cents: number, currency: string = 'EUR'): string {
  const safe = Number.isFinite(cents) ? cents / 100 : 0;
  try {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: currency || 'EUR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safe);
  } catch (e) {
    return `${safe.toFixed(2).replace('.', ',')} €`;
  }
}

export function slugifyProductName(name: string): string {
  return String(name || 'produit')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'produit';
}

export function getZoneFromCountryCode(countryCode: string): ShopShippingZone {
  const c = (countryCode || 'FR').toUpperCase();
  if (c === 'FR') return 'FR';
  if (['BE', 'CH', 'LU', 'EU'].includes(c)) return 'EU';
  return 'WORLD';
}

export function getEffectiveProductUnitPrice(
  product: ShopProduct,
  variantId?: string,
  flashSales: ShopFlashSale[] = []
): number {
  return resolveEffectiveProductPricing(product, variantId, flashSales).unitPriceCents;
}

export function getEffectiveProductStock(
  product: ShopProduct,
  variantId?: string
): number {
  if (Array.isArray(product.variants) && product.variants.length > 0) {
    if (variantId) {
      const v = product.variants.find((item) => item.id === variantId);
      return v ? Math.max(0, Math.round(v.stock || 0)) : 0;
    }
    return product.variants.reduce((sum, v) => sum + Math.max(0, Math.round(v.stock || 0)), 0);
  }
  return Math.max(0, Math.round(product.stock || 0));
}

export function getEligibleShippingRules(
  rules: ShopShippingRule[],
  countryCode: string,
  subtotalAfterDiscountCents: number,
  totalWeightGrams: number
): ShopShippingRule[] {
  const zone = getZoneFromCountryCode(countryCode);
  return (rules || []).filter((rule) => {
    if (!rule.active) return false;
    if (rule.zone !== zone) return false;
    if (
      typeof rule.minOrderCents === 'number' &&
      rule.minOrderCents > 0 &&
      subtotalAfterDiscountCents < rule.minOrderCents
    ) {
      return false;
    }
    if (
      typeof rule.maxWeightGrams === 'number' &&
      rule.maxWeightGrams > 0 &&
      totalWeightGrams > rule.maxWeightGrams
    ) {
      return false;
    }
    return true;
  });
}

export function computeRuleShippingCents(
  rule: ShopShippingRule | undefined,
  subtotalAfterDiscountCents: number,
  globalFreeThresholdCents?: number
): number {
  if (!rule) return 0;
  if (
    rule.zone === 'FR' &&
    typeof globalFreeThresholdCents === 'number' &&
    globalFreeThresholdCents > 0 &&
    subtotalAfterDiscountCents >= globalFreeThresholdCents &&
    rule.priceCents <= 690
  ) {
    return 0;
  }
  if (
    typeof rule.freeThresholdCents === 'number' &&
    rule.freeThresholdCents > 0 &&
    subtotalAfterDiscountCents >= rule.freeThresholdCents
  ) {
    return 0;
  }
  return Math.max(0, Math.round(rule.priceCents || 0));
}

export function evaluatePromoCode(
  rawCode: string,
  promoCodes: ShopPromoCode[],
  subtotalCents: number
): { valid: boolean; promo?: ShopPromoCode; discountCents: number; error?: string } {
  const clean = (rawCode || '').trim().toUpperCase();
  if (!clean) {
    return { valid: false, discountCents: 0, error: 'Saisissez un code promo.' };
  }
  const found = (promoCodes || []).find(
    (p) => p.code.trim().toUpperCase() === clean
  );
  if (!found || !found.active) {
    return { valid: false, discountCents: 0, error: 'Ce code promo n’est pas valide ou n’est plus actif.' };
  }
  if (found.expiresAt && Date.now() > found.expiresAt) {
    return { valid: false, discountCents: 0, error: 'Ce code promo a expiré.' };
  }
  if (
    typeof found.maxUses === 'number' &&
    found.maxUses > 0 &&
    (found.usedCount || 0) >= found.maxUses
  ) {
    return { valid: false, discountCents: 0, error: 'Ce code promo a atteint sa limite d’utilisations.' };
  }
  if (
    typeof found.minSubtotalCents === 'number' &&
    found.minSubtotalCents > 0 &&
    subtotalCents < found.minSubtotalCents
  ) {
    return {
      valid: false,
      discountCents: 0,
      error: `Ce code nécessite un panier d’au moins ${formatPriceCents(found.minSubtotalCents)}.`,
    };
  }
  const rawDiscount =
    found.discountType === 'percent'
      ? Math.round((subtotalCents * Math.min(100, Math.max(0, found.value))) / 100)
      : Math.max(0, Math.round(found.value));
  const discountCents = Math.min(subtotalCents, rawDiscount);
  return { valid: true, promo: found, discountCents };
}
