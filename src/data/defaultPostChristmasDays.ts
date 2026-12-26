import {
  CachetsCollectionConfig,
  CachetsFinaleConfig,
  CachetsRulesConfig,
  PostChristmasCalendarConfig,
  PostChristmasDayItem,
} from '../types';
import { VALBRUME_15_CACHETS_SEED } from './valbrume15CachetsSeed';

export const POST_CHRISTMAS_BLOCK_ID = '__post_christmas_15';
export const DEFAULT_TREASURE_HUNT_ID =
  VALBRUME_15_CACHETS_SEED.id || 'valbrume-registre-hiver-2026-2027';

export interface PostChristmasDateInfo {
  day: number;
  shortDateLabel: string;
  fullDateLabel: string;
  specialLabel?: string;
  unlockDateKey: string; // YYYY-MM-DD
  unlockTimeLabel: string; // e.g. "minuit" or "8 h"
  todayDateKey: string; // YYYY-MM-DD in target timezone
  isUnlocked: boolean;
  isToday: boolean;
  isClosed: boolean;
}

const getZonedNowParts = (
  nowMs: number,
  timeZone: string = 'Europe/Paris'
): { year: number; month: number; day: number; hour: number; minute: number } => {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(new Date(nowMs));
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    return {
      year: Number(map.year),
      month: Number(map.month),
      day: Number(map.day),
      hour: Number(map.hour) % 24,
      minute: Number(map.minute),
    };
  } catch {
    const d = new Date(nowMs);
    return {
      year: d.getFullYear(),
      month: d.getMonth() + 1,
      day: d.getDate(),
      hour: d.getHours(),
      minute: d.getMinutes(),
    };
  }
};

const pad2 = (n: number) => String(n).padStart(2, '0');

export function getPostChristmasNowDateKey(
  nowMs: number = Date.now(),
  timeZone: string = 'Europe/Paris'
): string {
  const parts = getZonedNowParts(nowMs, timeZone);
  return `${parts.year}-${pad2(parts.month)}-${pad2(parts.day)}`;
}

export function formatUnlockTimeFr(unlockAt?: string): string {
  const clean = (unlockAt || '00:00').trim();
  const match = /^(\d{1,2}):(\d{2})$/.exec(clean);
  if (!match) return 'minuit';
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h === 0 && m === 0) return 'minuit';
  return m === 0 ? `${h} h` : `${h} h ${pad2(m)}`;
}

const MONTHS_FR_FULL = [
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

const MONTHS_FR_SHORT = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
];

export function formatIsoDateLabelsFr(dateIso: string): {
  shortDateLabel: string;
  fullDateLabel: string;
} | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((dateIso || '').trim());
  if (!match) return null;
  const monthIdx = Number(match[2]) - 1;
  const dayNum = Number(match[3]);
  if (monthIdx < 0 || monthIdx > 11 || dayNum < 1 || dayNum > 31) return null;
  const dayText = dayNum === 1 ? '1er' : String(dayNum);
  return {
    shortDateLabel: `${dayText} ${MONTHS_FR_SHORT[monthIdx]}`,
    fullDateLabel: `${dayText} ${MONTHS_FR_FULL[monthIdx]}`,
  };
}

/**
 * Computes Paris unlock state for each envelope.
 * - Unlocks at `unlockAt` (default "00:00" = minuit Europe/Paris) on `dateIso`.
 * - Past days stay accessible when `catchUp !== false` (default true).
 * - `lastUnlockDate` (Jan 9) is NOT a closing date; only a configured `closeDate` closes it.
 */
export function getPostChristmasDayDateInfo(
  dayNumber: number,
  nowMs: number = Date.now(),
  options?: {
    dateIso?: string;
    customDateLabel?: string;
    unlockAt?: string;
    timeZone?: string;
    catchUp?: boolean;
    closeDate?: string | null;
  }
): PostChristmasDateInfo {
  const safeDay = Math.max(1, Math.min(31, Math.round(dayNumber)));
  const tz = options?.timeZone || 'Europe/Paris';
  const unlockAt = options?.unlockAt || '00:00';
  const unlockTimeLabel = formatUnlockTimeFr(unlockAt);
  const paris = getZonedNowParts(nowMs, tz);
  const todayDateKey = `${paris.year}-${pad2(paris.month)}-${pad2(paris.day)}`;

  const unlockMatch = /^(\d{1,2}):(\d{2})$/.exec(unlockAt.trim());
  const unlockHour = unlockMatch ? Number(unlockMatch[1]) : 0;
  const unlockMinute = unlockMatch ? Number(unlockMatch[2]) : 0;

  let unlockDateKey = '';
  let shortDateLabel = '';
  let fullDateLabel = '';

  const isoLabels = options?.dateIso ? formatIsoDateLabelsFr(options.dateIso) : null;
  if (options?.dateIso && isoLabels) {
    unlockDateKey = options.dateIso.trim();
    shortDateLabel = isoLabels.shortDateLabel;
    fullDateLabel = options.customDateLabel?.trim() || isoLabels.fullDateLabel;
  } else {
    const anchorYear = paris.month === 1 && paris.day <= 20 ? paris.year - 1 : paris.year;
    const isDecember = safeDay <= 6;
    const calendarDay = isDecember ? 25 + safeDay : safeDay - 6;
    const calendarMonth = isDecember ? 12 : 1;
    const calendarYear = isDecember ? anchorYear : anchorYear + 1;

    unlockDateKey = `${calendarYear}-${pad2(calendarMonth)}-${pad2(calendarDay)}`;
    shortDateLabel = isDecember
      ? `${calendarDay} déc.`
      : calendarDay === 1
      ? '1er janv.'
      : `${calendarDay} janv.`;
    fullDateLabel =
      options?.customDateLabel?.trim() ||
      (isDecember
        ? `${calendarDay} décembre`
        : calendarDay === 1
        ? '1er janvier'
        : `${calendarDay} janvier`);
  }

  let specialLabel: string | undefined;
  if (unlockDateKey.endsWith('-12-31')) specialLabel = 'Réveillon';
  else if (unlockDateKey.endsWith('-01-01')) specialLabel = 'Nouvel An';
  else if (safeDay === 15) specialLabel = 'Dernier pli';

  const isClosed =
    typeof options?.closeDate === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(options.closeDate.trim()) &&
    todayDateKey > options.closeDate.trim();

  const isToday = todayDateKey === unlockDateKey;
  const passedTodayUnlockTime =
    paris.hour > unlockHour || (paris.hour === unlockHour && paris.minute >= unlockMinute);
  const allowCatchUp = options?.catchUp !== false;

  const isUnlocked =
    !isClosed &&
    (allowCatchUp
      ? todayDateKey > unlockDateKey || (isToday && passedTodayUnlockTime)
      : isToday && passedTodayUnlockTime);

  return {
    day: safeDay,
    shortDateLabel,
    fullDateLabel,
    specialLabel,
    unlockDateKey,
    unlockTimeLabel,
    todayDateKey,
    isUnlocked,
    isToday,
    isClosed,
  };
}

function cloneSeedConfig(): PostChristmasCalendarConfig {
  return JSON.parse(JSON.stringify(VALBRUME_15_CACHETS_SEED)) as PostChristmasCalendarConfig;
}

export const DEFAULT_POST_CHRISTMAS_DAYS: PostChristmasDayItem[] = cloneSeedConfig().days;

export const DEFAULT_POST_CHRISTMAS_CONFIG: PostChristmasCalendarConfig = cloneSeedConfig();

const LEGACY_POST_XMAS_TITLES = new Set([
  '15 jours de douceur après noël',
  '15 jours de douceur apres noel',
  'les trésors de valbrume',
  'les tresors de valbrume',
]);

function normalizeRules(
  raw?: Partial<CachetsRulesConfig> | null,
  fallback?: CachetsRulesConfig
): CachetsRulesConfig {
  const base = fallback || {};
  return {
    dailyUnlockAt:
      typeof raw?.dailyUnlockAt === 'string' && /^\d{1,2}:\d{2}$/.test(raw.dailyUnlockAt.trim())
        ? raw.dailyUnlockAt.trim().padStart(5, '0')
        : base.dailyUnlockAt || '00:00',
    catchUp: raw?.catchUp !== undefined ? Boolean(raw.catchUp) : base.catchUp ?? true,
    closeDate:
      raw?.closeDate === null
        ? null
        : typeof raw?.closeDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.closeDate.trim())
        ? raw.closeDate.trim()
        : base.closeDate ?? null,
    unlimitedAttempts:
      raw?.unlimitedAttempts !== undefined
        ? Boolean(raw.unlimitedAttempts)
        : base.unlimitedAttempts ?? true,
    hintAvailableImmediately:
      raw?.hintAvailableImmediately !== undefined
        ? Boolean(raw.hintAvailableImmediately)
        : base.hintAvailableImmediately ?? true,
    requiresPurchase:
      raw?.requiresPurchase !== undefined
        ? Boolean(raw.requiresPurchase)
        : base.requiresPurchase ?? false,
    requiresAccount:
      raw?.requiresAccount !== undefined
        ? Boolean(raw.requiresAccount)
        : base.requiresAccount ?? false,
    stampsOnSuccessOnly:
      raw?.stampsOnSuccessOnly !== undefined
        ? Boolean(raw.stampsOnSuccessOnly)
        : base.stampsOnSuccessOnly ?? true,
    progressStorageKey:
      typeof raw?.progressStorageKey === 'string' && raw.progressStorageKey.trim()
        ? raw.progressStorageKey.trim()
        : base.progressStorageKey || 'valbrume-registre-hiver-2026-2027-v3',
  };
}

function normalizeCollection(
  raw?: Partial<CachetsCollectionConfig> | null,
  fallback?: CachetsCollectionConfig
): CachetsCollectionConfig | undefined {
  const base = fallback;
  if (!base && !raw) return undefined;
  const rawCollectionTitle =
    typeof raw?.title === 'string' ? raw.title.trim() : '';
  const resolvedCollectionTitle =
    rawCollectionTitle && rawCollectionTitle !== 'Mon registre de cachets'
      ? rawCollectionTitle
      : base?.title || 'Ma collection de cachets';
  return {
    title: resolvedCollectionTitle,
    counterLabel:
      typeof raw?.counterLabel === 'string' && raw.counterLabel.trim()
        ? raw.counterLabel.trim()
        : base?.counterLabel || 'Cachets retrouvés',
    total:
      typeof raw?.total === 'number' && Number.isInteger(raw.total) && raw.total > 0
        ? raw.total
        : base?.total || 15,
    milestones:
      Array.isArray(raw?.milestones) && raw.milestones.length > 0
        ? raw.milestones.map((m) => ({
            count: Number(m.count) || 5,
            title: String(m.title || ''),
            message: String(m.message || ''),
          }))
        : (base?.milestones || []).map((m) => ({ ...m })),
    optionalRewards: Array.isArray(raw?.optionalRewards)
      ? raw.optionalRewards.map((r) => ({
          count: Number(r.count) || 5,
          enabled: Boolean(r.enabled),
          label: String(r.label || ''),
          promoCode: String(r.promoCode || ''),
        }))
      : (base?.optionalRewards || []).map((r) => ({ ...r })),
  };
}

function normalizeFinale(
  raw?: Partial<CachetsFinaleConfig> | null,
  fallback?: CachetsFinaleConfig
): CachetsFinaleConfig | undefined {
  const base = fallback;
  if (!base && !raw) return undefined;
  const acceptedAnswers = Array.isArray(raw?.acceptedAnswers)
    ? raw.acceptedAnswers.map((a) => String(a || '').trim()).filter(Boolean)
    : [];
  return {
    requiresCompletedDays:
      typeof raw?.requiresCompletedDays === 'number' && raw.requiresCompletedDays > 0
        ? Math.round(raw.requiresCompletedDays)
        : base?.requiresCompletedDays || 15,
    title:
      typeof raw?.title === 'string' && raw.title.trim()
        ? raw.title.trim()
        : base?.title || 'Le dernier message de Valbrume',
    prompt:
      typeof raw?.prompt === 'string' && raw.prompt.trim()
        ? raw.prompt.trim()
        : base?.prompt || '',
    acceptedAnswers:
      acceptedAnswers.length > 0 ? acceptedAnswers : [...(base?.acceptedAnswers || [])],
    successTitle:
      typeof raw?.successTitle === 'string' && raw.successTitle.trim()
        ? raw.successTitle.trim()
        : base?.successTitle || 'Gardien·ne des cachets d’hiver',
    message:
      typeof raw?.message === 'string' && raw.message.trim()
        ? raw.message
        : base?.message || '',
    badge:
      typeof raw?.badge === 'string' && raw.badge.trim()
        ? raw.badge.trim()
        : base?.badge || 'Gardien·ne des cachets d’hiver',
    rewardEnabled:
      raw?.rewardEnabled !== undefined
        ? Boolean(raw.rewardEnabled)
        : Boolean(base?.rewardEnabled),
    rewardLabel:
      typeof raw?.rewardLabel === 'string' ? raw.rewardLabel : base?.rewardLabel || '',
    rewardCode:
      typeof raw?.rewardCode === 'string' ? raw.rewardCode : base?.rewardCode || '',
  };
}

export function normalizePostChristmasConfig(
  raw?: Partial<PostChristmasCalendarConfig> | null
): PostChristmasCalendarConfig {
  const seed = cloneSeedConfig();
  const rawSchemaVersion = Number(raw?.schemaVersion || 0);
  const rawTitleLower = typeof raw?.title === 'string' ? raw.title.trim().toLowerCase() : '';
  const hasV3Challenges =
    Array.isArray(raw?.days) && raw.days.some((d) => Boolean(d?.challenge && d?.stamp));

  // Automatically upgrade any pre-v3 / legacy calendar ("Les Trésors de Valbrume" or older 15-day configs)
  // to the new "Les quinze cachets de Valbrume" v3 interactive calendar.
  const isPreV3Legacy =
    Boolean(raw) &&
    rawSchemaVersion < 3 &&
    !hasV3Challenges &&
    (LEGACY_POST_XMAS_TITLES.has(rawTitleLower) ||
      raw?.huntId === 'les-tresors-de-valbrume' ||
      raw?.id === 'les-tresors-de-valbrume');

  if (!raw || isPreV3Legacy) {
    return seed;
  }

  const seedByDay = new Map<number, PostChristmasDayItem>();
  seed.days.forEach((d) => seedByDay.set(d.day, d));

  const mergedByDay = new Map<number, PostChristmasDayItem>();
  seed.days.forEach((d) => mergedByDay.set(d.day, JSON.parse(JSON.stringify(d))));

  if (Array.isArray(raw.days)) {
    raw.days.forEach((item) => {
      const dayNum = Number(item?.day);
      if (!Number.isInteger(dayNum) || dayNum < 1 || dayNum > 15) return;
      const base = seedByDay.get(dayNum) || seed.days[dayNum - 1];
      const itemStampEmoji =
        typeof item.stampEmoji === 'string' && item.stampEmoji.trim()
          ? item.stampEmoji.trim()
          : item.stamp?.emoji || base.stampEmoji;

      mergedByDay.set(dayNum, {
        ...base,
        ...item,
        day: dayNum,
        date:
          typeof item.date === 'string' && item.date.trim()
            ? item.date.trim()
            : base.date,
        dateISO:
          typeof item.dateISO === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.dateISO.trim())
            ? item.dateISO.trim()
            : base.dateISO,
        title: typeof item.title === 'string' && item.title.trim() ? item.title : base.title,
        message: typeof item.message === 'string' ? item.message : base.message,
        stampEmoji: itemStampEmoji,
        challenge: item.challenge ? JSON.parse(JSON.stringify(item.challenge)) : base.challenge,
        stamp: item.stamp ? JSON.parse(JSON.stringify(item.stamp)) : base.stamp,
        successMessage:
          typeof item.successMessage === 'string'
            ? item.successMessage
            : base.successMessage,
      });
    });
  }

  const normalizedRules = normalizeRules(raw.rules, seed.rules);
  const dailyUnlockAt =
    normalizedRules.dailyUnlockAt ||
    (typeof raw.unlockAt === 'string' && /^\d{1,2}:\d{2}$/.test(raw.unlockAt.trim())
      ? raw.unlockAt.trim()
      : '00:00');

  return {
    schemaVersion: rawSchemaVersion >= 3 ? rawSchemaVersion : 3,
    id:
      typeof raw.id === 'string' && raw.id.trim()
        ? raw.id.trim()
        : seed.id,
    huntId:
      typeof raw.huntId === 'string' && raw.huntId.trim()
        ? raw.huntId.trim()
        : undefined,
    kicker:
      typeof raw.kicker === 'string' && raw.kicker.trim()
        ? raw.kicker.trim()
        : seed.kicker,
    title:
      typeof raw.title === 'string' &&
      raw.title.trim() &&
      raw.title.trim() !== 'Les quinze cachets de Valbrume'
        ? raw.title.trim()
        : seed.title,
    subtitle:
      typeof raw.subtitle === 'string' &&
      !raw.subtitle.trim().startsWith('Le registre des cachets d’hiver attend d’être complété.')
        ? raw.subtitle
        : seed.subtitle,
    startDate:
      typeof raw.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.startDate.trim())
        ? raw.startDate.trim()
        : seed.startDate,
    lastUnlockDate:
      typeof raw.lastUnlockDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.lastUnlockDate.trim())
        ? raw.lastUnlockDate.trim()
        : seed.lastUnlockDate,
    timezone:
      typeof raw.timezone === 'string' && raw.timezone.trim()
        ? raw.timezone.trim()
        : seed.timezone || 'Europe/Paris',
    access: typeof raw.access === 'string' && raw.access.trim() ? raw.access.trim() : 'public',
    unlockAt: dailyUnlockAt,
    rules: normalizedRules,
    collection: normalizeCollection(raw.collection, seed.collection),
    finale: normalizeFinale(raw.finale, seed.finale),
    days: Array.from({ length: 15 }, (_, i) => mergedByDay.get(i + 1)!),
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : undefined,
  };
}
