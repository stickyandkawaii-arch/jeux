import {
  ShopCollectionCategory,
  ShopOrderStatus,
  ShopProduct,
  ShopPromoCode,
  ShopShippingRule,
  ShopShippingZone,
  ShopStoreSettings,
} from '../types';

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
  { label: string; colorClass: string }
> = {
  pending_payment: {
    label: 'Paiement en attente',
    colorClass: 'text-amber-800 bg-amber-50 border-amber-200',
  },
  paid_to_prepare: {
    label: 'Validée',
    colorClass: 'text-[#B82E3D] bg-rose-50 border-rose-200',
  },
  preparing: {
    label: 'En cours de préparation',
    colorClass: 'text-[#21463A] bg-[#EEF6F3] border-[#CBE0D9]',
  },
  shipped: {
    label: 'Expédiée',
    colorClass: 'text-emerald-800 bg-emerald-50 border-emerald-200',
  },
  delivered: {
    label: 'Terminée',
    colorClass: 'text-teal-800 bg-teal-50 border-teal-200',
  },
  cancellation_requested: {
    label: 'Annulation demandée',
    colorClass: 'text-amber-900 bg-amber-50 border-amber-300',
  },
  retraction_requested: {
    label: 'Rétractation demandée',
    colorClass: 'text-rose-900 bg-rose-50 border-rose-300',
  },
  return_in_progress: {
    label: 'Retour en cours',
    colorClass: 'text-sky-900 bg-sky-50 border-sky-200',
  },
  return_received: {
    label: 'Retour reçu',
    colorClass: 'text-indigo-900 bg-indigo-50 border-indigo-200',
  },
  partially_refunded: {
    label: 'Partiellement remboursée',
    colorClass: 'text-stone-800 bg-stone-100 border-stone-300',
  },
  cancelled: {
    label: 'Annulée',
    colorClass: 'text-[#5C534A] bg-stone-100 border-stone-200',
  },
  refunded: {
    label: 'Remboursée',
    colorClass: 'text-stone-700 bg-stone-100 border-stone-300',
  },
};

export const LA_POSTE_PRO_FR_RULES: ShopShippingRule[] = [
  {
    id: 'ship-fr-lvs-20g',
    name: 'Lettre Verte Suivie · jusqu’à 20 g',
    description: 'France métropolitaine.',
    zone: 'FR',
    carrier: 'La Poste · Lettre Verte Suivie',
    priceCents: 180,
    freeThresholdCents: 3000,
    maxWeightGrams: 20,
    estimatedDays: 'J+3 indicatif',
    active: true,
  },
  {
    id: 'ship-fr-lvs-50g',
    name: 'Lettre Verte Suivie · jusqu’à 50 g',
    description: 'France métropolitaine.',
    zone: 'FR',
    carrier: 'La Poste · Lettre Verte Suivie',
    priceCents: 266,
    freeThresholdCents: 3000,
    maxWeightGrams: 50,
    estimatedDays: 'J+3 indicatif',
    active: true,
  },
  {
    id: 'ship-fr-lvs-100g',
    name: 'Lettre Verte Suivie · jusqu’à 100 g',
    description: 'France métropolitaine.',
    zone: 'FR',
    carrier: 'La Poste · Lettre Verte Suivie',
    priceCents: 364,
    freeThresholdCents: 3000,
    maxWeightGrams: 100,
    estimatedDays: 'J+3 indicatif',
    active: true,
  },
  {
    id: 'ship-fr-lvs-250g',
    name: 'Lettre Verte Suivie · jusqu’à 250 g',
    description: 'France métropolitaine.',
    zone: 'FR',
    carrier: 'La Poste · Lettre Verte Suivie',
    priceCents: 565,
    freeThresholdCents: 3000,
    maxWeightGrams: 250,
    estimatedDays: 'J+3 indicatif',
    active: true,
  },
  {
    id: 'ship-fr-lvs-500g',
    name: 'Lettre Verte Suivie · jusqu’à 500 g',
    description: 'France métropolitaine.',
    zone: 'FR',
    carrier: 'La Poste · Lettre Verte Suivie',
    priceCents: 765,
    freeThresholdCents: 3000,
    maxWeightGrams: 500,
    estimatedDays: 'J+3 indicatif',
    active: true,
  },
  {
    id: 'ship-fr-lvs-1000g',
    name: 'Lettre Verte Suivie · jusqu’à 1 000 g',
    description: 'France métropolitaine.',
    zone: 'FR',
    carrier: 'La Poste · Lettre Verte Suivie',
    priceCents: 959,
    freeThresholdCents: 3000,
    maxWeightGrams: 1000,
    estimatedDays: 'J+3 indicatif',
    active: true,
  },
  {
    id: 'ship-fr-lvs-2000g',
    name: 'Lettre Verte Suivie · jusqu’à 2 000 g',
    description: 'France métropolitaine.',
    zone: 'FR',
    carrier: 'La Poste · Lettre Verte Suivie',
    priceCents: 1151,
    freeThresholdCents: 3000,
    maxWeightGrams: 2000,
    estimatedDays: 'J+3 indicatif',
    active: true,
  },
];

export const CALAIS_PICKUP_SHIPPING_RULE: ShopShippingRule = {
  id: 'ship-fr-calais-pickup',
  name: 'Remise en main propre · Calais (62)',
  description: 'Remise en main propre gratuite sur Calais (62), lieu et créneau convenus après validation de ta commande.',
  zone: 'FR',
  carrier: 'Remise en main propre',
  priceCents: 0,
  estimatedDays: 'Sur rendez-vous à Calais (62)',
  active: true,
};

export function isPickupShippingRule(
  rule?: Pick<ShopShippingRule, 'id' | 'name' | 'carrier'> | string | null
): boolean {
  if (!rule) return false;
  if (typeof rule === 'string') {
    return (
      rule === 'ship-fr-calais-pickup' ||
      /remise\s+en\s+main\s+propre|main[\s-]propre|retrait\s+calais|calais\s*\(62\)/i.test(rule)
    );
  }
  if (rule.id === 'ship-fr-calais-pickup') return true;
  return /remise\s+en\s+main\s+propre|main[\s-]propre|retrait\s+calais|calais\s*\(62\)/i.test(
    `${rule.carrier || ''} ${rule.name || ''}`
  );
}

export const DEFAULT_SHIPPING_RULES: ShopShippingRule[] = [
  ...LA_POSTE_PRO_FR_RULES,
  {
    id: 'ship-fr-colissimo',
    name: 'Colissimo Suivi · France',
    description: 'Colis suivi remis sans signature à domicile pour les commandes volumineuses ou > 3 cm d’épaisseur.',
    zone: 'FR',
    carrier: 'Colissimo',
    priceCents: 690,
    freeThresholdCents: 3000,
    estimatedDays: '2 à 3 jours ouvrés',
    active: true,
  },
  CALAIS_PICKUP_SHIPPING_RULE,
  {
    id: 'ship-eu-suivi',
    name: 'Envoi Suivi · Europe & Suisse',
    description: 'Expédition suivie vers l’Union Européenne, la Belgique, le Luxembourg et la Suisse.',
    zone: 'EU',
    carrier: 'La Poste Internationale',
    priceCents: 990,
    freeThresholdCents: 6500,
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
    freeThresholdCents: 6500,
    estimatedDays: '7 à 14 jours ouvrés',
    active: true,
  },
];

export const DEFAULT_SHOP_SETTINGS: ShopStoreSettings = {
  storeName: 'Sticky and Kawaii',
  currency: 'EUR',
  siteTheme: 'noel',
  lowStockDefaultThreshold: 3,
  freeShippingGlobalThresholdCents: 3000,
  orderConfirmationNote:
    'Merci pour ta commande ! Chaque pli est préparé à la main par mes soins.',
  sumupStatementDescriptor: 'STICKY AND KAWAII',
  sumupTestMode: false,
  shippingRules: DEFAULT_SHIPPING_RULES,
  packagingWeightGrams: 11,
  mailClubFormula1WeightGrams: 35,
  mailClubFormula2WeightGrams: 45,
  mailClubMonthlyWeights: {},
  mailClubThreeMonthsShippingMultiplier: 1,
  promoCodes: [],
  flashSales: [],
  googleAnalytics: {
    measurementId: 'G-2JGSBP1L2X',
    propertyId: '16528895342',
    propertyLabel: 'Sticky & Kawaii',
    disableLocalTracking: true,
    updatedAt: 0,
  },
  loyaltySettings: {
    enabled: true,
    pointsPerEur: 10,
    welcomeBonusPoints: 50,
    mailClubBonusPoints: 100,
    tierExplorateurPoints: 250,
    tierEmeritePoints: 750,
    rewardsCatalog: [
      {
        id: 'rew_disc_5',
        title: 'Bon d’achat de 5 €',
        pointsCost: 200,
        rewardType: 'discount_5',
        discountCents: 500,
        description: '5 € de réduction immédiate dès 20 € d’achats',
        active: true,
      },
      {
        id: 'rew_disc_10',
        title: 'Bon d’achat de 10 €',
        pointsCost: 400,
        rewardType: 'discount_10',
        discountCents: 1000,
        description: '10 € de réduction immédiate dès 35 € d’achats',
        active: true,
      },
      {
        id: 'rew_stickers',
        title: 'Planche de stickers surprise offerte',
        pointsCost: 150,
        rewardType: 'free_stickers',
        description: 'Une planche exclusive ajoutée avec amour dans ton prochain colis',
        active: true,
      },
      {
        id: 'rew_mailclub',
        title: '1 mois de Mail Club offert',
        pointsCost: 600,
        rewardType: 'free_mailclub_month',
        description: 'Reçois l’enveloppe illustrée du Mail Club du mois prochain gratuitement',
        active: true,
      },
    ],
  },
  reviewSettings: {
    enabled: true,
    delayDays: 7,
    templateKey: 'review_request_7d',
    autoPublishVerified: true,
    allowPublicReviews: true,
  },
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
  variantId?: string
): number {
  if (variantId && Array.isArray(product.variants)) {
    const v = product.variants.find((item) => item.id === variantId);
    if (v && typeof v.priceCents === 'number' && v.priceCents > 0) {
      return v.priceCents;
    }
  }
  return Math.max(0, Math.round(product.priceCents || 0));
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

export function isShopProductVisible(
  product: ShopProduct,
  nowMs: number = Date.now()
): boolean {
  if (product.status === 'active') return true;
  if (product.status === 'scheduled') {
    const sched = product.scheduledPublishAt || 0;
    return sched > 0 && nowMs >= sched;
  }
  return false;
}

export function selectOptimalShippingBrackets(
  candidates: ShopShippingRule[]
): ShopShippingRule[] {
  const bracketGroups = new Map<string, ShopShippingRule[]>();
  const standalone: ShopShippingRule[] = [];

  for (const rule of candidates) {
    const carrierKey = (rule.carrier || '').trim().toLowerCase();
    if (carrierKey && typeof rule.maxWeightGrams === 'number' && rule.maxWeightGrams > 0) {
      const groupKey = `${rule.zone}::${carrierKey}`;
      const list = bracketGroups.get(groupKey) || [];
      list.push(rule);
      bracketGroups.set(groupKey, list);
    } else {
      standalone.push(rule);
    }
  }

  const pickedFromGroups: ShopShippingRule[] = [];
  for (const groupRules of bracketGroups.values()) {
    const sorted = [...groupRules].sort(
      (a, b) =>
        (a.maxWeightGrams || 0) - (b.maxWeightGrams || 0) ||
        (a.priceCents || 0) - (b.priceCents || 0)
    );
    // Keep only the tightest matching bracket for a weight-tiered carrier service
    pickedFromGroups.push(sorted[0]);
  }

  return [...pickedFromGroups, ...standalone].sort((a, b) => {
    const aPickup = isPickupShippingRule(a) ? 1 : 0;
    const bPickup = isPickupShippingRule(b) ? 1 : 0;
    if (aPickup !== bPickup) return aPickup - bPickup;
    return (a.priceCents || 0) - (b.priceCents || 0);
  });
}

export function getEligibleShippingRules(
  rules: ShopShippingRule[],
  countryCode: string,
  subtotalAfterDiscountCents: number,
  totalWeightGrams: number
): ShopShippingRule[] {
  const zone = getZoneFromCountryCode(countryCode);
  const matching = (rules || []).filter((rule) => {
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

  const optimal = selectOptimalShippingBrackets(matching);

  // Pas de Colissimo pour les petits colis de moins de 50 g (s'il existe un autre mode éligible)
  if (totalWeightGrams < 50) {
    const withoutColissimo = optimal.filter(
      (rule) =>
        rule.id !== 'ship-fr-colissimo' &&
        !/colissimo/i.test(`${rule.carrier || ''} ${rule.name || ''}`)
    );
    if (withoutColissimo.length > 0) {
      return withoutColissimo;
    }
  }

  return optimal;
}

const CALAIS_PICKUP_DISMISSED_KEY = 'sk_calais_pickup_dismissed_v1';

function isCalaisPickupDismissed(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage?.getItem(CALAIS_PICKUP_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function markCalaisPickupDismissed(dismissed: boolean) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    if (dismissed) window.localStorage.setItem(CALAIS_PICKUP_DISMISSED_KEY, '1');
    else window.localStorage.removeItem(CALAIS_PICKUP_DISMISSED_KEY);
  } catch {
    // ignore
  }
}

export function mergeWithLaPosteProShippingRules(
  existingRules?: ShopShippingRule[]
): ShopShippingRule[] {
  const nonLvsRules = (existingRules || []).filter(
    (r) =>
      r &&
      r.id !== 'ship-fr-lettre' &&
      !r.id.startsWith('ship-fr-lvs-') &&
      !(
        r.zone === 'FR' &&
        /lettre\s*(verte\s*)?suivie/i.test(r.name || '')
      )
  );
  const merged = [...LA_POSTE_PRO_FR_RULES, ...nonLvsRules];
  if (!merged.some((r) => isPickupShippingRule(r)) && !isCalaisPickupDismissed()) {
    merged.push(CALAIS_PICKUP_SHIPPING_RULE);
  }
  return merged;
}

export function upgradeLegacyDefaultShippingIfNeeded(
  settings: ShopStoreSettings
): ShopStoreSettings {
  const currentRules = Array.isArray(settings.shippingRules) ? settings.shippingRules : [];
  const hasProLvs = currentRules.some((r) => r.id.startsWith('ship-fr-lvs-'));
  const hasUntouchedLegacyLettre =
    currentRules.length === 0 ||
    currentRules.some((r) => r.id === 'ship-fr-lettre' && r.priceCents === 350);

  let nextRules = currentRules;
  if (!hasProLvs && hasUntouchedLegacyLettre) {
    nextRules =
      currentRules.length === 0
        ? DEFAULT_SHIPPING_RULES
        : mergeWithLaPosteProShippingRules(currentRules);
  } else if (
    nextRules.length > 0 &&
    !nextRules.some((r) => isPickupShippingRule(r)) &&
    !isCalaisPickupDismissed()
  ) {
    nextRules = [...nextRules, CALAIS_PICKUP_SHIPPING_RULE];
  }

  // Always ensure standard shipping rules have correct free thresholds (FR: 30€ / 3000c, EU/WORLD: 65€ / 6500c)
  nextRules = nextRules.map((r) => {
    if (!r) return r;
    if (r.zone === 'FR') {
      return { ...r, freeThresholdCents: 3000 };
    }
    if (r.zone === 'EU' || r.zone === 'WORLD') {
      return { ...r, freeThresholdCents: 6500 };
    }
    return r;
  });

  const nextGlobalThr =
    !settings.freeShippingGlobalThresholdCents || settings.freeShippingGlobalThresholdCents === 4500
      ? 3000
      : settings.freeShippingGlobalThresholdCents;

  const nextF1 =
    settings.mailClubFormula1WeightGrams === 80 || !settings.mailClubFormula1WeightGrams
      ? 35
      : settings.mailClubFormula1WeightGrams;
  const nextF2 =
    settings.mailClubFormula2WeightGrams === 150 || !settings.mailClubFormula2WeightGrams
      ? 45
      : settings.mailClubFormula2WeightGrams;

  const nextPackagingWeight =
    typeof settings.packagingWeightGrams === 'number' && settings.packagingWeightGrams >= 0
      ? settings.packagingWeightGrams
      : 11;

  return {
    ...settings,
    freeShippingGlobalThresholdCents: nextGlobalThr,
    shippingRules: nextRules,
    packagingWeightGrams: nextPackagingWeight,
    mailClubFormula1WeightGrams: nextF1,
    mailClubFormula2WeightGrams: nextF2,
  };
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

export const DEFAULT_AUTO_REMINDER_RULES = [
  { id: 'rule_1', enabled: true, delayHours: 24, templateKey: 'cart_abandoned_1' },
];

export const DEFAULT_SHOP_EMAIL_TEMPLATES = {
  cart_abandoned_1: {
    key: 'cart_abandoned_1',
    label: 'Relance panier abandonné',
    subject: 'Ton panier t’attend sagement à l’atelier ! 💌',
    body: 'Coucou !\n\nTu as laissé de jolies choses dans ton panier sur Sticky and Kawaii...',
    enabled: true,
  },
};

