import {
  MailClubFormula,
  MailClubPageSettings,
  ShopShippingRule,
  ShopSubscriptionPlanType,
} from '../types';
import {
  DEFAULT_SHIPPING_RULES,
  formatPriceCents,
  getZoneFromCountryCode,
  isPickupShippingRule,
  selectOptimalShippingBrackets,
} from '../data/defaultShopSettings';
import { parseFormulaPriceCents } from './shopDataService';

const FRENCH_MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

function capitalizeFirst(str: string): string {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export function replaceVisiteurWithVoyageur(text?: string): string {
  if (typeof text !== 'string') return '';
  return text.replace(/\bvisiteur(s)?\b/gi, (match, plural) => {
    const suffix = plural ? (match === match.toUpperCase() ? 'S' : 's') : '';
    if (match === match.toUpperCase()) return `VOYAGEUR${suffix}`;
    if (match.charAt(0) === match.charAt(0).toUpperCase()) return `Voyageur${suffix}`;
    return `voyageur${suffix}`;
  });
}

export function normalizeFormulaVoyageurWording(formula: MailClubFormula): MailClubFormula {
  return {
    ...formula,
    name: replaceVisiteurWithVoyageur(formula.name),
    badge: formula.badge !== undefined ? replaceVisiteurWithVoyageur(formula.badge) : formula.badge,
    description: replaceVisiteurWithVoyageur(formula.description),
    billingNote:
      formula.billingNote !== undefined
        ? replaceVisiteurWithVoyageur(formula.billingNote)
        : formula.billingNote,
    ctaLabel: replaceVisiteurWithVoyageur(formula.ctaLabel),
    contents: Array.isArray(formula.contents)
      ? formula.contents.map((item) => replaceVisiteurWithVoyageur(item))
      : formula.contents,
  };
}

export interface MailClubDeliverySchedule {
  purchaseMonthLabel: string;
  startYear: number;
  startMonth: number; // 1..12
  startMonthYearKey: string; // e.g. '2027-01'
  startMonthLabel: string; // e.g. 'Janvier 2027'
  startIssueNumber: number; // e.g. 5
  endYear: number;
  endMonth: number; // 1..12
  endMonthLabel: string; // e.g. 'Mars 2027'
  endIssueNumber: number; // e.g. 7
  durationMonths: 1 | 3;
  issues: Array<{
    month: number;
    year: number;
    monthLabel: string;
    shortLabel: string;
    issueNumber: number;
  }>;
  summaryText: string;
}

/**
 * Computes which Mail Club month & issue number a customer receives.
 * Rule: always M+1 (e.g. an order placed in December starts with January's issue).
 * Default anchor: Issue #1 = January 2027 (so Dec 2026 orders get Jan 2027 #1, and 3 months = #1 to #3).
 */
export function computeMailClubDeliverySchedule(
  purchaseDateMs: number = Date.now(),
  durationMonths: 1 | 3 = 1,
  mailClubSettings?: Partial<MailClubPageSettings>
): MailClubDeliverySchedule {
  const anchorYear = mailClubSettings?.firstIssueYear || 2027;
  const anchorMonth = mailClubSettings?.firstIssueMonth || 1; // 1..12 (January)
  const anchorIssue = mailClubSettings?.firstIssueNumber || 1;

  const purchaseDate = new Date(purchaseDateMs);
  const purchaseMonthIdx0 = purchaseDate.getFullYear() * 12 + purchaseDate.getMonth();
  const anchorIdx0 = anchorYear * 12 + (anchorMonth - 1);

  const purchaseMonthLabel = `${capitalizeFirst(
    FRENCH_MONTHS[purchaseDate.getMonth()] || 'mois'
  )} ${purchaseDate.getFullYear()}`;

  // M+1 = strictly next calendar month
  const startTotalMonths0 = purchaseMonthIdx0 + 1;
  const issues: MailClubDeliverySchedule['issues'] = [];

  for (let i = 0; i < durationMonths; i++) {
    const m0 = startTotalMonths0 + i;
    const y = Math.floor(m0 / 12);
    const mIdx = ((m0 % 12) + 12) % 12; // 0..11
    const monthName = capitalizeFirst(FRENCH_MONTHS[mIdx] || '');
    const issueNumber = Math.max(1, anchorIssue + (m0 - anchorIdx0));
    issues.push({
      month: mIdx + 1,
      year: y,
      monthLabel: `${monthName} ${y}`,
      shortLabel: `${monthName.slice(0, 4)}. ${y}`,
      issueNumber,
    });
  }

  const first = issues[0];
  const last = issues[issues.length - 1];

  const summaryText =
    durationMonths === 3
      ? `${first.monthLabel} → ${last.monthLabel}`
      : first.monthLabel;

  return {
    purchaseMonthLabel,
    startYear: first.year,
    startMonth: first.month,
    startMonthYearKey: `${first.year}-${String(first.month).padStart(2, '0')}`,
    startMonthLabel: first.monthLabel,
    startIssueNumber: first.issueNumber,
    endYear: last.year,
    endMonth: last.month,
    endMonthLabel: last.monthLabel,
    endIssueNumber: last.issueNumber,
    durationMonths,
    issues,
    summaryText,
  };
}

export function addMonthsPreservingDay(baseMs: number, monthsToAdd: number): number {
  const d = new Date(baseMs);
  const targetMonth = d.getMonth() + monthsToAdd;
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(targetMonth);
  const maxDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, maxDay));
  return d.getTime();
}

export function parsePriceTextCents(priceText?: string): number {
  if (!priceText) return 0;
  const match = String(priceText).replace(',', '.').match(/(\d+(?:\.\d{1,2})?)/);
  if (!match) return 0;
  const val = parseFloat(match[1]);
  return Number.isFinite(val) && val > 0 ? Math.round(val * 100) : 0;
}

export function getMailClubPlanAmountCents(
  formula: MailClubFormula,
  planType: ShopSubscriptionPlanType
): number {
  const baseMonthly = parseFormulaPriceCents(formula);

  if (planType === 'recurring_monthly') {
    return baseMonthly;
  }

  const options = Array.isArray(formula.oneShotOptions) ? formula.oneShotOptions : [];

  if (planType === 'fixed_1_month') {
    if (typeof formula.oneMonthPriceCents === 'number' && formula.oneMonthPriceCents > 0) {
      return formula.oneMonthPriceCents;
    }
    const matchedOpt = options.find((o) =>
      /1\s*mois|unit[eé]/i.test(o.label || '')
    );
    const optCents = parsePriceTextCents(matchedOpt?.price);
    return optCents > 0 ? optCents : baseMonthly;
  }

  if (planType === 'fixed_3_months') {
    if (typeof formula.threeMonthsPriceCents === 'number' && formula.threeMonthsPriceCents > 0) {
      return formula.threeMonthsPriceCents;
    }
    const matchedOpt = options.find((o) => /3\s*mois|trimestre/i.test(o.label || ''));
    const optCents = parsePriceTextCents(matchedOpt?.price);
    return optCents > 0 ? optCents : baseMonthly * 3;
  }

  return baseMonthly;
}

export function getSubscriptionPlanBadgeLabel(
  planType?: ShopSubscriptionPlanType,
  durationMonths?: number,
  options?: { isGifted?: boolean; paymentProvider?: string }
): string {
  const isGifted = Boolean(options?.isGifted || options?.paymentProvider === 'gift');
  const isCash = options?.paymentProvider === 'cash';
  if (isGifted) {
    if (planType === 'recurring_monthly') return 'Abonnement offert · Continu';
    const d = Math.max(1, Number(durationMonths || (planType === 'fixed_3_months' ? 3 : 1)));
    return `Abonnement offert · ${d} mois`;
  }
  if (isCash) {
    if (planType === 'recurring_monthly') return 'Espèces · Mensuel sans CB';
    const d = Math.max(1, Number(durationMonths || (planType === 'fixed_3_months' ? 3 : 1)));
    return `Espèces · ${d} mois`;
  }
  if (planType === 'custom_duration' && typeof durationMonths === 'number' && durationMonths > 0) {
    return `Durée fixe · ${durationMonths} mois`;
  }
  if (planType === 'fixed_3_months' || durationMonths === 3) {
    return 'Pack 3 mois (sans abonnement · FDP non inclus)';
  }
  if (planType === 'fixed_1_month' || durationMonths === 1) {
    return '1 mois (sans abonnement · FDP non inclus)';
  }
  if (typeof durationMonths === 'number' && durationMonths > 1) {
    return `Durée fixe · ${durationMonths} mois`;
  }
  return 'Abonnement mensuel (FDP inclus)';
}

export function getEnabledMailClubPlans(formula: MailClubFormula): ShopSubscriptionPlanType[] {
  const plans: ShopSubscriptionPlanType[] = [];
  if (formula.allowRecurringMonthly !== false) plans.push('recurring_monthly');
  if (formula.allowFixed1Month !== false) plans.push('fixed_1_month');
  if (formula.allowFixed3Months !== false) plans.push('fixed_3_months');
  return plans;
}

export function isSecondMailClubFormula(formula: MailClubFormula, formulaIndex?: number): boolean {
  if (typeof formulaIndex === 'number') return formulaIndex >= 1;
  const id = (formula.id || '').toLowerCase();
  const name = (formula.name || '').toLowerCase();
  if (id.includes('resident') || id.includes('2') || name.includes('résident') || name.includes('resident')) {
    return true;
  }
  return false;
}

export function resolveMailClubShipmentWeightGrams(params: {
  formula: MailClubFormula;
  formulaIndex?: number;
  startMonthYearKey?: string;
  storeSettings?: {
    mailClubFormula1WeightGrams?: number;
    mailClubFormula2WeightGrams?: number;
    mailClubMonthlyWeights?: Record<string, { formula1Grams?: number; formula2Grams?: number; note?: string }>;
  };
}): number {
  const isF2 = isSecondMailClubFormula(params.formula, params.formulaIndex);
  const defaultF1 =
    typeof params.storeSettings?.mailClubFormula1WeightGrams === 'number' &&
    params.storeSettings.mailClubFormula1WeightGrams > 0
      ? params.storeSettings.mailClubFormula1WeightGrams
      : 35;
  const defaultF2 =
    typeof params.storeSettings?.mailClubFormula2WeightGrams === 'number' &&
    params.storeSettings.mailClubFormula2WeightGrams > 0
      ? params.storeSettings.mailClubFormula2WeightGrams
      : 45;

  const monthKey = params.startMonthYearKey || computeMailClubDeliverySchedule(Date.now(), 1).startMonthYearKey;
  const monthlyOverride = monthKey ? params.storeSettings?.mailClubMonthlyWeights?.[monthKey] : undefined;
  if (monthlyOverride) {
    const candidate = isF2 ? monthlyOverride.formula2Grams : monthlyOverride.formula1Grams;
    if (typeof candidate === 'number' && candidate > 0) {
      return Math.round(candidate);
    }
  }
  return Math.round(isF2 ? defaultF2 : defaultF1);
}

export function getMailClubShippingRulesForCountry(
  rules: ShopShippingRule[] | undefined,
  countryCode: string = 'FR',
  weightGrams: number = 0
): ShopShippingRule[] {
  const sourceRules = Array.isArray(rules) && rules.length > 0 ? rules : DEFAULT_SHIPPING_RULES;
  const zone = getZoneFromCountryCode(countryCode);
  const zoneActive = sourceRules
    .filter((r) => r && r.active && r.zone === zone && !/colissimo/i.test(r.name || '') && !isPickupShippingRule(r))
    .sort((a, b) => (a.priceCents || 0) - (b.priceCents || 0));

  if (weightGrams > 0 && zoneActive.length > 0) {
    const weightEligible = zoneActive.filter(
      (r) => !(typeof r.maxWeightGrams === 'number' && r.maxWeightGrams > 0 && weightGrams > r.maxWeightGrams)
    );
    if (weightEligible.length > 0) return selectOptimalShippingBrackets(weightEligible);
  }

  if (zoneActive.length > 0) return selectOptimalShippingBrackets(zoneActive);
  return selectOptimalShippingBrackets(
    sourceRules.filter((r) => r && r.active && !/colissimo/i.test(r.name || '') && !isPickupShippingRule(r))
  );
}

export function getDefaultFranceShippingCents(
  rules?: ShopShippingRule[],
  weightGrams: number = 0
): number {
  const frRules = getMailClubShippingRulesForCountry(rules, 'FR', weightGrams);
  return frRules[0]?.priceCents ?? 266;
}

export function computeMailClubPricingBreakdown(params: {
  formula: MailClubFormula;
  formulaIndex?: number;
  planType: ShopSubscriptionPlanType;
  shippingRules?: ShopShippingRule[];
  countryCode?: string;
  selectedShippingRuleId?: string;
  startMonthYearKey?: string;
  storeSettings?: {
    mailClubFormula1WeightGrams?: number;
    mailClubFormula2WeightGrams?: number;
    mailClubMonthlyWeights?: Record<string, { formula1Grams?: number; formula2Grams?: number; note?: string }>;
    mailClubThreeMonthsShippingMultiplier?: 1 | 3;
  };
}): {
  baseAmountCents: number;
  shippingCents: number;
  shippingIncluded: boolean;
  totalCents: number;
  shippingLabel: string;
  selectedRule?: ShopShippingRule;
  availableRules: ShopShippingRule[];
  weightGrams: number;
} {
  const baseAmountCents = getMailClubPlanAmountCents(params.formula, params.planType);
  const weightGrams = resolveMailClubShipmentWeightGrams({
    formula: params.formula,
    formulaIndex: params.formulaIndex,
    startMonthYearKey: params.startMonthYearKey,
    storeSettings: params.storeSettings,
  });

  if (params.planType === 'recurring_monthly') {
    return {
      baseAmountCents,
      shippingCents: 0,
      shippingIncluded: true,
      totalCents: baseAmountCents,
      shippingLabel: 'Frais d’envoi inclus',
      selectedRule: undefined,
      availableRules: [],
      weightGrams,
    };
  }
  const availableRules = getMailClubShippingRulesForCountry(
    params.shippingRules,
    params.countryCode || 'FR',
    weightGrams
  );
  const selectedRule =
    (params.selectedShippingRuleId
      ? availableRules.find((r) => r.id === params.selectedShippingRuleId)
      : undefined) || availableRules[0];
  const unitShippingCents = selectedRule ? Math.max(0, Math.round(selectedRule.priceCents || 0)) : 266;
  const multiplier =
    params.planType === 'fixed_3_months' && params.storeSettings?.mailClubThreeMonthsShippingMultiplier === 3
      ? 3
      : 1;
  const shippingCents = unitShippingCents * multiplier;
  const baseLabel = selectedRule?.name || 'Frais d’envoi postaux (hors abonnement)';
  return {
    baseAmountCents,
    shippingCents,
    shippingIncluded: false,
    totalCents: baseAmountCents + shippingCents,
    shippingLabel: multiplier === 3 ? `${baseLabel} (× 3 envois mensuels)` : baseLabel,
    selectedRule,
    availableRules,
    weightGrams,
  };
}

export function buildFormulaPriceDifferenceText(params: {
  formula: MailClubFormula;
  planType?: ShopSubscriptionPlanType;
  shippingCents?: number;
}): {
  headline: string;
  detail: string;
  monthlyAllInCents: number;
  oneMonthWithShippingCents: number;
  threeMonthsWithShippingCents: number;
  savingsPerMonthCents: number;
} {
  const shipping = Math.max(0, Math.round(params.shippingCents ?? 350));
  const monthlyAllInCents = getMailClubPlanAmountCents(params.formula, 'recurring_monthly');
  const oneMonthBaseCents = getMailClubPlanAmountCents(params.formula, 'fixed_1_month');
  const threeMonthsBaseCents = getMailClubPlanAmountCents(params.formula, 'fixed_3_months');
  const oneMonthWithShippingCents = oneMonthBaseCents + shipping;
  const threeMonthsWithShippingCents = threeMonthsBaseCents + shipping;
  const savingsPerMonthCents = oneMonthWithShippingCents - monthlyAllInCents;

  if (params.planType === 'fixed_3_months') {
    const totalShipping = shipping * 3;
    const threeMonthsWithShippingCents = threeMonthsBaseCents + totalShipping;
    return {
      headline: `Avec abonnement : port inclus (${formatPriceCents(monthlyAllInCents, 'EUR')}/mois tout compris) · Pack 3 mois sans abo : + frais d’envoi pour 3 envois`,
      detail: `${formatPriceCents(threeMonthsBaseCents, 'EUR')} hors frais d’envoi (+ dès ${formatPriceCents(totalShipping, 'EUR')} pour 3 envois).`,
      monthlyAllInCents,
      oneMonthWithShippingCents,
      threeMonthsWithShippingCents,
      savingsPerMonthCents,
    };
  }

  if (params.planType === 'fixed_1_month') {
    return {
      headline: `Sans abonnement : frais de port en sus`,
      detail: `${formatPriceCents(oneMonthBaseCents, 'EUR')} hors frais d’envoi (+ dès ${formatPriceCents(shipping, 'EUR')} d’envoi).`,
      monthlyAllInCents,
      oneMonthWithShippingCents,
      threeMonthsWithShippingCents,
      savingsPerMonthCents,
    };
  }

  return {
    headline: `Abonnement = frais de port inclus`,
    detail: `En abonnement : ${formatPriceCents(monthlyAllInCents, 'EUR')} tout compris (affranchissement offert).`,
    monthlyAllInCents,
    oneMonthWithShippingCents,
    threeMonthsWithShippingCents,
    savingsPerMonthCents,
  };
}

export interface MailClubMemberTenureInfo {
  isFixedPack: boolean;
  isEntitledNow: boolean;
  monthsActiveCount: number;
  tenureBadgeLabel: string;
  entitlementEndMs: number;
  entitlementEndDateFormatted: string;
  entitlementSummary: string;
  issuesSummary: string;
  shouldSendContinuationEmail: boolean;
}

/**
 * Computes for any Mail Club subscription or 1/3-month pack:
 * - Whether the member is currently active/entitled
 * - How many months they have been active ("Depuis X mois")
 * - Until what exact date & edition they have a right to the Mail Club
 * - Whether the end-of-month automatic "continue the adventure" email is due
 */
export function computeMailClubMemberTenure(
  sub: {
    status: string;
    interval?: 'month' | 'one_time';
    planType?: ShopSubscriptionPlanType;
    durationMonths?: number;
    startMonthYear?: string;
    startMonthLabel?: string;
    startIssueNumber?: number;
    endMonthLabel?: string;
    endIssueNumber?: number;
    startedAt?: number;
    createdAt?: number;
    nextBillingAt?: number;
    cancelAtPeriodEnd?: boolean;
    continuationEmailSentAt?: number;
    isGifted?: boolean;
    paymentProvider?: string;
    billingHistory?: Array<{ status: string; at: number }>;
  },
  nowMs: number = Date.now(),
  mailClubSettings?: Partial<MailClubPageSettings>
): MailClubMemberTenureInfo {
  const isFixedPack =
    sub.interval === 'one_time' ||
    sub.planType === 'fixed_1_month' ||
    sub.planType === 'fixed_3_months' ||
    sub.planType === 'custom_duration';
  const duration = isFixedPack
    ? Math.max(1, Math.round(Number(sub.durationMonths || (sub.planType === 'fixed_3_months' ? 3 : 1))))
    : 1;
  const isGifted = Boolean(sub.isGifted || sub.paymentProvider === 'gift');
  const isCash = sub.paymentProvider === 'cash';

  const startTs = sub.startedAt || sub.createdAt || nowMs;
  const schedule = computeMailClubDeliverySchedule(startTs, duration === 3 ? 3 : 1, mailClubSettings);

  // Determine start & end calendar month for fixed packs
  let startY = schedule.startYear;
  let startM = schedule.startMonth; // 1..12
  if (sub.startMonthYear && /^\d{4}-\d{2}$/.test(sub.startMonthYear)) {
    const [yStr, mStr] = sub.startMonthYear.split('-');
    const parsedY = parseInt(yStr, 10);
    const parsedM = parseInt(mStr, 10);
    if (parsedY >= 2024 && parsedM >= 1 && parsedM <= 12) {
      startY = parsedY;
      startM = parsedM;
    }
  }

  const endTotalMonths0 = startY * 12 + (startM - 1) + (isFixedPack ? duration - 1 : 0);
  const endY = Math.floor(endTotalMonths0 / 12);
  const endM0 = ((endTotalMonths0 % 12) + 12) % 12; // 0..11
  const endM = endM0 + 1;

  // Last millisecond of the final entitled calendar month (e.g. 31 mars 2027 23:59:59)
  const endOfFinalMonthDate = new Date(endY, endM, 0, 23, 59, 59, 999);
  const entitlementEndMs = isFixedPack
    ? endOfFinalMonthDate.getTime()
    : sub.nextBillingAt || endOfFinalMonthDate.getTime();

  const entitlementEndDateFormatted = new Date(entitlementEndMs).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const startLabel = sub.startMonthLabel || schedule.startMonthLabel;
  const endLabel =
    sub.endMonthLabel ||
    `${capitalizeFirst(FRENCH_MONTHS[endM0] || '')} ${endY}`;

  // Compute months active
  const paidCycles = Array.isArray(sub.billingHistory)
    ? sub.billingHistory.filter((e) => e.status === 'PAID').length
    : 1;
  const elapsedDays = Math.max(0, (nowMs - startTs) / (1000 * 60 * 60 * 24));
  const calendarMonthsElapsed = Math.max(1, Math.floor(elapsedDays / 29.5) + 1);

  const monthsActiveCount = isFixedPack
    ? Math.min(duration, Math.max(1, calendarMonthsElapsed))
    : Math.max(paidCycles, calendarMonthsElapsed);

  const isEntitledNow =
    sub.status === 'active' ||
    (isFixedPack && nowMs <= entitlementEndMs && sub.status !== 'paused' && sub.status !== 'cancelled');

  const tenureBadgeLabel = isEntitledNow
    ? isFixedPack
      ? `Actif · ${duration} mois (${monthsActiveCount}/${duration})`
      : `Actif · Depuis ${monthsActiveCount} mois`
    : sub.status === 'paused'
    ? `En pause · ${monthsActiveCount} mois d’ancienneté`
    : `Terminé · ${monthsActiveCount} mois reçu(s)`;

  const issuesSummary =
    isFixedPack && duration > 1
      ? `${startLabel} → ${endLabel}`
      : startLabel;

  const entitlementSummary = isFixedPack
    ? `Droit au Mail Club jusqu’au ${entitlementEndDateFormatted} (fin ${endLabel} · ${issuesSummary})`
    : sub.cancelAtPeriodEnd
    ? `Droit au Mail Club jusqu’au ${entitlementEndDateFormatted} (fin de période)`
    : isGifted
    ? `Abonnement offert en continu (depuis ${startLabel})`
    : isCash
    ? `Abonnement espèces sans CB en continu (prochain pointage le ${entitlementEndDateFormatted})`
    : `Abonnement actif en continu (prochaine échéance le ${entitlementEndDateFormatted})`;

  // Trigger continuation email at the end of the final month for standard paid fixed packs only (never gifted/cash)
  const fourDaysMs = 4 * 24 * 60 * 60 * 1000;
  const isEndOfFinalMonthReached =
    nowMs >= entitlementEndMs - fourDaysMs ||
    (typeof sub.nextBillingAt === 'number' && sub.nextBillingAt > 0 && nowMs >= sub.nextBillingAt);

  const shouldSendContinuationEmail =
    isFixedPack &&
    !isGifted &&
    !isCash &&
    !sub.continuationEmailSentAt &&
    isEndOfFinalMonthReached;

  return {
    isFixedPack,
    isEntitledNow,
    monthsActiveCount,
    tenureBadgeLabel,
    entitlementEndMs,
    entitlementEndDateFormatted,
    entitlementSummary,
    issuesSummary,
    shouldSendContinuationEmail,
  };
}

