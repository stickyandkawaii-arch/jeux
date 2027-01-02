import type {
  MailClubDigitalPerk,
  MailClubDigitalPerkAudience,
  MailClubDigitalPerkCategory,
  MailClubDigitalPerkType,
  MailClubEdition,
  MailClubEditionPublicView,
  MailClubEditionStatus,
  MailClubFormulaKey,
  ShopSubscription,
} from '../types';

export const MAIL_CLUB_TIMEZONE = 'Europe/Paris';

export const FRENCH_MONTHS_LOWER = [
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

export const FRENCH_MONTHS_CAP = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
];

export interface ParisDateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  monthKey: string; // YYYY-MM
  isoDate: string; // YYYY-MM-DD
}

/**
 * Returns the exact calendar date parts in Europe/Paris timezone regardless of server/browser locale.
 */
export function getParisDateParts(nowMs: number = Date.now()): ParisDateParts {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: MAIL_CLUB_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const parts = formatter.formatToParts(new Date(nowMs));
  const year = Number(parts.find((p) => p.type === 'year')?.value || '2027');
  const month = Number(parts.find((p) => p.type === 'month')?.value || '1');
  const day = Number(parts.find((p) => p.type === 'day')?.value || '1');
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return {
    year,
    month,
    day,
    monthKey: `${year}-${mm}`,
    isoDate: `${year}-${mm}-${dd}`,
  };
}

export function getParisCurrentMonthKey(nowMs: number = Date.now()): string {
  return getParisDateParts(nowMs).monthKey;
}

export function parseEditionMonthKey(monthKey: string): { year: number; month: number } | null {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(String(monthKey || '').trim());
  if (!m) return null;
  return { year: Number(m[1]), month: Number(m[2]) };
}

export function addMonthsToEditionMonthKey(monthKey: string, delta: number): string {
  const parsed = parseEditionMonthKey(monthKey);
  if (!parsed) return monthKey;
  const total0 = parsed.year * 12 + (parsed.month - 1) + delta;
  const y = Math.floor(total0 / 12);
  const m0 = ((total0 % 12) + 12) % 12;
  return `${y}-${String(m0 + 1).padStart(2, '0')}`;
}

export function getParisNextMonthKey(nowMs: number = Date.now()): string {
  return addMonthsToEditionMonthKey(getParisCurrentMonthKey(nowMs), 1);
}

export function formatEditionMonthLabel(monthKey: string, capitalize = true): string {
  const parsed = parseEditionMonthKey(monthKey);
  if (!parsed) return monthKey;
  const names = capitalize ? FRENCH_MONTHS_CAP : FRENCH_MONTHS_LOWER;
  return `${names[parsed.month - 1] || ''} ${parsed.year}`.trim();
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function getDefaultEnrollmentDeadlineIso(currentMonthKey: string): string {
  const parsed = parseEditionMonthKey(currentMonthKey);
  if (!parsed) return `${currentMonthKey}-28`;
  const lastDay = getDaysInMonth(parsed.year, parsed.month);
  return `${parsed.year}-${String(parsed.month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
}

export function formatFrenchIsoDate(isoDate?: string): string {
  if (!isoDate) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!m) return isoDate;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const dayStr = day === 1 ? '1er' : String(day);
  return `${dayStr} ${FRENCH_MONTHS_LOWER[month - 1] || ''} ${year}`.trim();
}

export function resolveFormulaKeyFromText(formulaIdOrName?: string): MailClubFormulaKey {
  const hay = String(formulaIdOrName || '').toLowerCase();
  if (
    hay.includes('résident') ||
    hay.includes('resident') ||
    hay.includes('mousquetaire') ||
    hay.includes('formule-2') ||
    hay === '2'
  ) {
    return 'resident';
  }
  return 'voyageur';
}

export function computeEffectiveEditionStatus(
  edition: Pick<MailClubEdition, 'monthKey' | 'status' | 'series'>,
  nowMs: number = Date.now()
): MailClubEditionStatus {
  if (edition.series === 'snails_gazette') {
    return 'past';
  }
  const currentKey = getParisCurrentMonthKey(nowMs);
  const nextKey = getParisNextMonthKey(nowMs);
  if (edition.status === 'draft') {
    // Past editions stay past so they don't disappear if archived, otherwise respect draft
    if (edition.monthKey < currentKey) return 'past';
    return 'draft';
  }
  if (edition.monthKey < currentKey) return 'past';
  if (edition.monthKey === currentKey) return 'current';
  if (edition.monthKey === nextKey) return 'upcoming';
  return 'draft';
}

export function computeSinglePurchaseAvailability(
  edition: MailClubEdition,
  formulaKey: MailClubFormulaKey,
  nowMs: number = Date.now()
): {
  canPurchase: boolean;
  reason: 'ok' | 'sold_out' | 'unavailable' | 'past_edition' | 'future_edition';
  remainingStock: number;
} {
  const currentKey = getParisCurrentMonthKey(nowMs);
  const configured = Math.max(
    0,
    Math.floor(
      Number(
        formulaKey === 'resident'
          ? edition.singleStockResident
          : edition.singleStockVoyageur
      ) || 0
    )
  );
  const sold = Math.max(
    0,
    Math.floor(
      Number(
        formulaKey === 'resident'
          ? edition.singleSoldResident
          : edition.singleSoldVoyageur
      ) || 0
    )
  );
  const remainingStock = Math.max(0, configured - sold);

  if (edition.series !== 'valbrume') {
    return { canPurchase: false, reason: 'past_edition', remainingStock: 0 };
  }
  if (edition.monthKey < currentKey) {
    return { canPurchase: false, reason: 'past_edition', remainingStock: 0 };
  }
  if (edition.monthKey > currentKey) {
    return { canPurchase: false, reason: 'future_edition', remainingStock: 0 };
  }
  if (edition.status === 'draft' || !edition.publicVisible || !edition.allowSinglePurchase) {
    return { canPurchase: false, reason: 'unavailable', remainingStock };
  }
  if (remainingStock <= 0) {
    return { canPurchase: false, reason: 'sold_out', remainingStock: 0 };
  }
  return { canPurchase: true, reason: 'ok', remainingStock };
}

export function toEditionPublicView(
  edition: MailClubEdition,
  nowMs: number = Date.now()
): MailClubEditionPublicView {
  const effectiveStatus = computeEffectiveEditionStatus(edition, nowMs);
  const availabilityVoyageur = computeSinglePurchaseAvailability(edition, 'voyageur', nowMs);
  const availabilityResident = computeSinglePurchaseAvailability(edition, 'resident', nowMs);
  return {
    ...edition,
    effectiveStatus,
    remainingStockVoyageur: availabilityVoyageur.remainingStock,
    remainingStockResident: availabilityResident.remainingStock,
    availabilityVoyageur,
    availabilityResident,
  };
}

export function getPermanentEditionId(series: MailClubEdition['series'], monthKey: string): string {
  const safeSeries = series === 'snails_gazette' ? 'gazette' : 'valbrume';
  const safeMonth = monthKey.replace(/[^0-9-]/g, '');
  return `ed_${safeSeries}_${safeMonth}`;
}

export const DIGITAL_PERK_TYPE_META: Record<
  MailClubDigitalPerkType,
  { label: string; defaultCategory: MailClubDigitalPerkCategory; actionLabel: string }
> = {
  wallpaper_desktop: {
    label: 'Fond d’écran ordinateur',
    defaultCategory: 'wallpapers',
    actionLabel: 'Télécharger',
  },
  wallpaper_mobile: {
    label: 'Fond d’écran smartphone',
    defaultCategory: 'wallpapers',
    actionLabel: 'Télécharger',
  },
  coloring: {
    label: 'Coloriage numérique',
    defaultCategory: 'creative_downloads',
    actionLabel: 'Télécharger',
  },
  illustration: {
    label: 'Illustration à télécharger',
    defaultCategory: 'creative_downloads',
    actionLabel: 'Télécharger',
  },
  pdf: {
    label: 'Document PDF',
    defaultCategory: 'creative_downloads',
    actionLabel: 'Consulter',
  },
  printable_paper: {
    label: 'Papier créatif imprimable',
    defaultCategory: 'creative_downloads',
    actionLabel: 'Télécharger',
  },
  creator_letter: {
    label: 'Lettre de la créatrice',
    defaultCategory: 'behind_the_scenes',
    actionLabel: 'Lire',
  },
  behind_the_scenes: {
    label: 'Actualités et coulisses de création',
    defaultCategory: 'behind_the_scenes',
    actionLabel: 'Lire',
  },
  tutorial: {
    label: 'Tutoriel',
    defaultCategory: 'creative_downloads',
    actionLabel: 'Consulter',
  },
  interactive_game: {
    label: 'Jeu interactif',
    defaultCategory: 'games_activities',
    actionLabel: 'Jouer',
  },
  surprise_bonus: {
    label: 'Bonus surprise',
    defaultCategory: 'rewards',
    actionLabel: 'Découvrir',
  },
  link: {
    label: 'Lien interne ou externe',
    defaultCategory: 'games_activities',
    actionLabel: 'Découvrir',
  },
  custom: {
    label: 'Autre contenu personnalisable',
    defaultCategory: 'rewards',
    actionLabel: 'Consulter',
  },
};

export const DIGITAL_PERK_CATEGORY_ORDER: Array<{
  id: MailClubDigitalPerkCategory;
  label: string;
}> = [
  { id: 'wallpapers', label: 'Fonds d’écran' },
  { id: 'creative_downloads', label: 'Téléchargements créatifs' },
  { id: 'games_activities', label: 'Jeux et activités' },
  { id: 'monthly_investigation', label: 'Enquête du mois' },
  { id: 'rewards', label: 'Récompenses' },
  { id: 'behind_the_scenes', label: 'Coulisses de Sticky & Kawaii' },
];

export const DIGITAL_PERK_AUDIENCE_LABELS: Record<MailClubDigitalPerkAudience, string> = {
  subscribers_all: 'Abonnés Voyageurs et Résidents',
  subscribers_voyageur: 'Abonnés Voyageurs uniquement',
  subscribers_resident: 'Abonnés Résidents uniquement',
  buyers_all: 'Toutes les personnes ayant acquis l’édition',
  buyers_voyageur: 'Personnes ayant acquis la formule Voyageur',
  buyers_resident: 'Personnes ayant acquis la formule Résident',
};

export interface MemberMonthEntitlement {
  monthKey: string;
  acquiredFormulas: Set<MailClubFormulaKey>;
  purchaseModes: Set<'recurring' | 'pack_3m' | 'single'>;
  subscriberFormulas: Set<MailClubFormulaKey>;
}

/**
 * Computes historical per-month entitlements from a user's subscriptions/packs/single purchases.
 * Preserves access to past acquired editions even after cancellation or formula change.
 */
export function computeMemberEditionEntitlements(
  subscriptions: ShopSubscription[],
  nowMs: number = Date.now()
): Map<string, MemberMonthEntitlement> {
  const map = new Map<string, MemberMonthEntitlement>();
  const currentMonthKey = getParisCurrentMonthKey(nowMs);

  const ensureEntry = (monthKey: string): MemberMonthEntitlement => {
    let entry = map.get(monthKey);
    if (!entry) {
      entry = {
        monthKey,
        acquiredFormulas: new Set(),
        purchaseModes: new Set(),
        subscriberFormulas: new Set(),
      };
      map.set(monthKey, entry);
    }
    return entry;
  };

  for (const sub of subscriptions || []) {
    if (!sub) continue;
    const isAdminManual = Boolean(
      sub.isGifted || sub.paymentProvider === 'gift' || sub.paymentProvider === 'cash'
    );
    const paidEvents = Array.isArray(sub.billingHistory)
      ? sub.billingHistory.filter((ev) => ev && ev.status === 'PAID')
      : [];
    const hasPaid = isAdminManual || paidEvents.length > 0 || Number(sub.lastChargedAt || 0) > 0;
    if (!hasPaid) continue;

    const formulaKey = resolveFormulaKeyFromText(`${sub.formulaId || ''} ${sub.formulaName || ''}`);
    const isFixedPack =
      sub.interval === 'one_time' ||
      sub.planType === 'fixed_1_month' ||
      sub.planType === 'fixed_3_months' ||
      sub.planType === 'custom_duration';

    if (isFixedPack) {
      const duration = Math.max(
        1,
        Math.round(Number(sub.durationMonths || (sub.planType === 'fixed_3_months' ? 3 : 1)))
      );
      const isSingle = duration === 1 && sub.planType === 'fixed_1_month';
      const mode: 'pack_3m' | 'single' = isSingle ? 'single' : 'pack_3m';

      // Use explicitly recorded editionMonthKeys when available
      let months: string[] = [];
      if (Array.isArray(sub.editionMonthKeys) && sub.editionMonthKeys.length > 0) {
        months = sub.editionMonthKeys.filter((mk) => Boolean(parseEditionMonthKey(mk)));
      } else {
        let startMk = '';
        if (sub.editionMonthKey && parseEditionMonthKey(sub.editionMonthKey)) {
          startMk = sub.editionMonthKey.trim();
        } else if (sub.startMonthYear && parseEditionMonthKey(sub.startMonthYear)) {
          startMk = sub.startMonthYear.trim();
        } else {
          const baseTs = Number(sub.startedAt || sub.createdAt || nowMs);
          startMk = isSingle
            ? getParisCurrentMonthKey(baseTs)
            : getParisNextMonthKey(baseTs);
        }
        for (let i = 0; i < duration; i++) {
          months.push(addMonthsToEditionMonthKey(startMk, i));
        }
      }

      for (const mk of months) {
        const ent = ensureEntry(mk);
        ent.acquiredFormulas.add(formulaKey);
        ent.purchaseModes.add(mode);
      }
      continue;
    }

    // Recurring subscription: grant every month actually covered by startMonthYear / paid cycles
    const startMk =
      sub.editionMonthKey && parseEditionMonthKey(sub.editionMonthKey)
        ? sub.editionMonthKey.trim()
        : sub.startMonthYear && parseEditionMonthKey(sub.startMonthYear)
        ? sub.startMonthYear.trim()
        : getParisNextMonthKey(Number(sub.startedAt || sub.createdAt || nowMs));

    const coveredMonths = new Set<string>();
    if (startMk) coveredMonths.add(startMk);

    // Every PAID billing event grants the M+1 edition of the payment date
    for (const ev of paidEvents) {
      const evAt = Number(ev?.at || 0);
      if (evAt > 0) {
        coveredMonths.add(getParisNextMonthKey(evAt));
      }
    }

    // For active recurring subscriptions (or gifted/cash active), also include up to next month (M+1)
    if (sub.status === 'active') {
      const nextMk = getParisNextMonthKey(nowMs);
      let cursor = startMk;
      let guard = 0;
      while (cursor <= nextMk && guard < 120) {
        coveredMonths.add(cursor);
        cursor = addMonthsToEditionMonthKey(cursor, 1);
        guard++;
      }
    } else if (sub.status === 'cancelled' || sub.status === 'paused') {
      // Preserve past months covered before cancellation/pause timestamp
      const stopAt = Number(sub.cancelledAt || sub.pausedAt || 0);
      if (stopAt > 0) {
        const stopNextMk = getParisNextMonthKey(stopAt);
        let cursor = startMk;
        let guard = 0;
        while (cursor <= stopNextMk && cursor <= addMonthsToEditionMonthKey(currentMonthKey, 1) && guard < 120) {
          coveredMonths.add(cursor);
          cursor = addMonthsToEditionMonthKey(cursor, 1);
          guard++;
        }
      }
    }

    for (const mk of coveredMonths) {
      const ent = ensureEntry(mk);
      ent.acquiredFormulas.add(formulaKey);
      ent.subscriberFormulas.add(formulaKey);
      ent.purchaseModes.add('recurring');
    }
  }

  return map;
}

/**
 * Checks whether a member with the given monthly entitlements can access a specific digital perk.
 * Rules match section 7 verbatim:
 * - subscribers_* requires recurring subscription
 * - buyers_* grants access to recurring, 3-month pack, AND single-unit purchase
 * - resident perks are NEVER accessible to voyageur-only members
 */
export function canEntitlementAccessPerk(
  perk: Pick<MailClubDigitalPerk, 'monthKey' | 'audience' | 'status' | 'expiresAt' | 'publishedAt'>,
  entitlements: Map<string, MemberMonthEntitlement>,
  nowMs: number = Date.now(),
  isAdmin: boolean = false
): boolean {
  if (isAdmin) return true;
  if (perk.status !== 'published') return false;
  if (perk.publishedAt && Number(perk.publishedAt) > nowMs) return false;
  if (perk.expiresAt && Number(perk.expiresAt) > 0 && Number(perk.expiresAt) <= nowMs) return false;

  const ent = entitlements.get(perk.monthKey);
  if (!ent) return false;

  const aud: MailClubDigitalPerkAudience = perk.audience || 'buyers_all';
  switch (aud) {
    case 'subscribers_all':
      return ent.subscriberFormulas.size > 0;
    case 'subscribers_voyageur':
      return ent.subscriberFormulas.has('voyageur');
    case 'subscribers_resident':
      return ent.subscriberFormulas.has('resident');
    case 'buyers_all':
      return ent.acquiredFormulas.size > 0;
    case 'buyers_voyageur':
      return ent.acquiredFormulas.has('voyageur');
    case 'buyers_resident':
      return ent.acquiredFormulas.has('resident');
    default:
      return false;
  }
}

export function isPerkNew(perk: Pick<MailClubDigitalPerk, 'publishedAt' | 'createdAt'>, nowMs: number = Date.now()): boolean {
  const ref = Number(perk.publishedAt || perk.createdAt || 0);
  if (!ref || ref > nowMs) return false;
  const fourteenDaysMs = 14 * 24 * 60 * 60 * 1000;
  return nowMs - ref <= fourteenDaysMs;
}
