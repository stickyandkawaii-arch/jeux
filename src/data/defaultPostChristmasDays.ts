import { PostChristmasCalendarConfig, PostChristmasDayItem } from '../types';

export const POST_CHRISTMAS_BLOCK_ID = '__post_christmas_15';
export const DEFAULT_TREASURE_HUNT_ID = 'les-tresors-de-valbrume';

export interface PostChristmasDateInfo {
  day: number;
  shortDateLabel: string;
  fullDateLabel: string;
  specialLabel?: string;
  unlockDateKey: string; // YYYY-MM-DD in Europe/Paris
  unlockTimeLabel: string; // e.g. "8 h"
  isUnlocked: boolean;
  isToday: boolean;
}

const getParisNowParts = (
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

export function formatUnlockTimeFr(unlockAt?: string): string {
  const clean = (unlockAt || '08:00').trim();
  const match = /^(\d{1,2}):(\d{2})$/.exec(clean);
  if (!match) return '8 h';
  const h = Number(match[1]);
  const m = Number(match[2]);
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
 * Returns the date label and 08:00 Europe/Paris unlock status for each of the 15 days.
 * Supports optional custom dateIso & unlockAt from the server for reusable future treasure hunts.
 * Default schedule: Day 1 = 26 décembre -> Day 6 = 31 décembre -> Day 7 = 1er janvier -> Day 15 = 9 janvier, at 08:00 Europe/Paris.
 */
export function getPostChristmasDayDateInfo(
  dayNumber: number,
  nowMs: number = Date.now(),
  options?: {
    dateIso?: string;
    customDateLabel?: string;
    unlockAt?: string;
    timeZone?: string;
  }
): PostChristmasDateInfo {
  const safeDay = Math.max(1, Math.min(31, Math.round(dayNumber)));
  const tz = options?.timeZone || 'Europe/Paris';
  const unlockAt = options?.unlockAt || '08:00';
  const unlockTimeLabel = formatUnlockTimeFr(unlockAt);
  const paris = getParisNowParts(nowMs, tz);
  const todayKey = `${paris.year}-${pad2(paris.month)}-${pad2(paris.day)}`;

  const unlockMatch = /^(\d{1,2}):(\d{2})$/.exec(unlockAt.trim());
  const unlockHour = unlockMatch ? Number(unlockMatch[1]) : 8;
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
    // Default post-Christmas dates: Dec 26 .. Dec 31, Jan 1 .. Jan 9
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
  else if (safeDay === 15) specialLabel = 'Dernier timbre';

  const isToday = todayKey === unlockDateKey;
  const passedTodayUnlockTime =
    paris.hour > unlockHour || (paris.hour === unlockHour && paris.minute >= unlockMinute);
  const isUnlocked = todayKey > unlockDateKey || (isToday && passedTodayUnlockTime);

  return {
    day: safeDay,
    shortDateLabel,
    fullDateLabel,
    specialLabel,
    unlockDateKey,
    unlockTimeLabel,
    isUnlocked,
    isToday,
  };
}

/**
 * Public player-facing riddles for "Les Trésors de Valbrume" (from tresors-valbrume.json).
 * IMPORTANT: Never store answers, product IDs, hints, or promo reward formulas in this public client file.
 */
export const DEFAULT_POST_CHRISTMAS_DAYS: PostChristmasDayItem[] = [
  {
    day: 1,
    date: '26 décembre',
    title: 'Un drôle de réveil',
    categoryLabel: 'Énigme de Valbrume',
    stampEmoji: '🧦',
    message:
      'On m’avait suspendue près de la cheminée pour y glisser des friandises. Ce matin, je ronronne. Qui s’est installé à l’intérieur ?',
    promoCode: '',
    ctaLabel: 'Explorer la boutique',
    ctaUrl: '/boutique',
    imageUrl: '',
  },
  {
    day: 2,
    date: '27 décembre',
    title: 'Concert au beffroi',
    categoryLabel: 'Énigme de Valbrume',
    stampEmoji: '🎵',
    message:
      'Mon habit est rayé. Mon instrument respire quand j’écarte les pattes et chante quand je les rapproche. Qui donne le concert ?',
    promoCode: '',
    ctaLabel: 'Explorer la boutique',
    ctaUrl: '/boutique',
    imageUrl: '',
  },
  {
    day: 3,
    date: '28 décembre',
    title: 'Signature effacée',
    categoryLabel: 'Énigme de Valbrume',
    stampEmoji: '🎨',
    message:
      'Le peintre signe de trois lettres. Prends la première de Kiwi, la deuxième de pinceau et la dernière de portrait. Qui a signé ?',
    promoCode: '',
    ctaLabel: 'Explorer la boutique',
    ctaUrl: '/boutique',
    imageUrl: '',
  },
  {
    day: 4,
    date: '29 décembre',
    title: 'Le bal masqué',
    categoryLabel: 'Énigme de Valbrume',
    stampEmoji: '🦖',
    message:
      'Au vestiaire, on m’a rendu une peau de reptile préhistorique. Dessous, je porte déjà un habit noir et blanc et j’ai deux ailes. Qui suis-je ?',
    promoCode: '',
    ctaLabel: 'Explorer la boutique',
    ctaUrl: '/boutique',
    imageUrl: '',
  },
  {
    day: 5,
    date: '30 décembre',
    title: 'Petites annonces',
    categoryLabel: 'Énigme de Valbrume',
    stampEmoji: '✂️',
    message:
      '« Recherche modèle pour coupe courte. Paiement accepté en os à ronger. » Quel artisan a publié cette annonce ?',
    promoCode: '',
    ctaLabel: 'Explorer la boutique',
    ctaUrl: '/boutique',
    imageUrl: '',
  },
  {
    day: 6,
    date: '31 décembre',
    title: 'Minuit moins une',
    categoryLabel: 'Énigme de Valbrume',
    stampEmoji: '🕰️',
    message:
      'Le maire cherche l’heure exacte pour lancer les festivités. Qui peut l’aider avec ses longues oreilles et son garde-temps en métal précieux ?',
    promoCode: '',
    ctaLabel: 'Explorer la boutique',
    ctaUrl: '/boutique',
    imageUrl: '',
  },
  {
    day: 7,
    date: '1er janvier',
    title: 'Premier portrait de l’année',
    categoryLabel: 'Énigme de Valbrume',
    stampEmoji: '⛄',
    message:
      'Lis le début de chaque ligne pour trouver mon prénom.\nTout blanc au réveil,\nOrange au bout du nez,\nMe voilà en danger dès le premier dégel.',
    promoCode: '',
    ctaLabel: 'Explorer la boutique',
    ctaUrl: '/boutique',
    imageUrl: '',
  },
  {
    day: 8,
    date: '2 janvier',
    title: 'Avis de circulation',
    categoryLabel: 'Énigme de Valbrume',
    stampEmoji: '🚲',
    message:
      'On a vu passer deux roues, quatre sabots et une tête à hauteur du premier étage. Qui pédalait dans la rue du beffroi ?',
    promoCode: '',
    ctaLabel: 'Explorer la boutique',
    ctaUrl: '/boutique',
    imageUrl: '',
  },
  {
    day: 9,
    date: '3 janvier',
    title: 'Le goûter invisible',
    categoryLabel: 'Énigme de Valbrume',
    stampEmoji: '🍪',
    message:
      'On voit les miettes à travers mon ventre. Je peux traverser les murs, mais je préfère passer par la cuisine. Quel gourmand faut-il retrouver ?',
    promoCode: '',
    ctaLabel: 'Explorer la boutique',
    ctaUrl: '/boutique',
    imageUrl: '',
  },
  {
    day: 10,
    date: '4 janvier',
    title: 'Commande en terrasse',
    categoryLabel: 'Énigme de Valbrume',
    stampEmoji: '🍽️',
    message:
      'Pour retrouver mon nom, remets ces lettres en ordre\u2009: C A N O U T. Puis cherche celui qui prend les commandes en terrasse.',
    promoCode: '',
    ctaLabel: 'Explorer la boutique',
    ctaUrl: '/boutique',
    imageUrl: '',
  },
  {
    day: 11,
    date: '5 janvier',
    title: 'Descente express',
    categoryLabel: 'Énigme de Valbrume',
    stampEmoji: '🛷',
    message:
      'Déchiffre mon nom en décalant chaque lettre d’un cran en arrière dans l’alphabet. N P S T F. Retrouve-moi sur la pente, installé sur deux patins reliés par une planche.',
    promoCode: '',
    ctaLabel: 'Explorer la boutique',
    ctaUrl: '/boutique',
    imageUrl: '',
  },
  {
    day: 12,
    date: '6 janvier',
    title: 'Le vol à la pâtisserie',
    categoryLabel: 'Énigme de Valbrume',
    stampEmoji: '🦊',
    message:
      'Deux coques rondes, une ganache au milieu… et une queue rousse qui dépasse du comptoir. Qui a emporté la boîte ?',
    promoCode: '',
    ctaLabel: 'Explorer la boutique',
    ctaUrl: '/boutique',
    imageUrl: '',
  },
  {
    day: 13,
    date: '7 janvier',
    title: 'Portrait en double',
    categoryLabel: 'Énigme de Valbrume',
    stampEmoji: '🪞',
    message:
      'Je compte deux cornes, mais une seule créature. Quand elle baisse la tête, l’autre fait pareil. Quel objet explique ce mystère ?',
    promoCode: '',
    ctaLabel: 'Explorer la boutique',
    ctaUrl: '/boutique',
    imageUrl: '',
  },
  {
    day: 14,
    date: '8 janvier',
    title: 'Le métier secret',
    categoryLabel: 'Énigme de Valbrume',
    stampEmoji: '🌱',
    message:
      'D’habitude, j’enterre mes réserves et j’oublie où. Cette fois, j’ai préparé des rangées et je compte bien arroser. Quel métier ai-je adopté ?',
    promoCode: '',
    ctaLabel: 'Explorer la boutique',
    ctaUrl: '/boutique',
    imageUrl: '',
  },
  {
    day: 15,
    date: '9 janvier',
    title: 'Le cachet du Bureau de poste',
    categoryLabel: 'Énigme de Valbrume',
    stampEmoji: '🐝',
    message:
      'Le dernier timbre porte deux indices. Mon pelage évoque la couleur du renard et mon nom celui d’un ours noir et blanc. Autour de moi, de minuscules ouvrières fabriquent de la cire. Qui sommes-nous ?',
    promoCode: '',
    ctaLabel: 'Explorer la boutique',
    ctaUrl: '/boutique',
    imageUrl: '',
  },
];

export const DEFAULT_POST_CHRISTMAS_CONFIG: PostChristmasCalendarConfig = {
  huntId: DEFAULT_TREASURE_HUNT_ID,
  kicker: 'Du 26 décembre au 9 janvier · Chasse aux trésors gratuite',
  title: 'Les Trésors de Valbrume',
  subtitle:
    'Quinze timbres se sont échappés du registre du Bureau de poste ! Chaque matin, ouvre une enveloppe, retrouve le dessin dans la boutique et touche son étoile dorée. Tous les cinq trésors, un coffre te révèle un code promo. Tu peux rattraper les jours manqués dans l’ordre que tu veux.',
  unlockAt: '08:00',
  days: DEFAULT_POST_CHRISTMAS_DAYS,
};

const LEGACY_POST_XMAS_TITLES = new Set([
  '15 jours de douceur après noël',
  '15 jours de douceur apres noel',
]);

const LEGACY_DAY1_TITLES = new Set([
  'pause chocolat chaud & papeterie',
]);

export function normalizePostChristmasConfig(
  raw?: Partial<PostChristmasCalendarConfig> | null
): PostChristmasCalendarConfig {
  // If an untouched legacy placeholder calendar was previously saved, upgrade transparently to Les Trésors de Valbrume
  const rawTitleLower = typeof raw?.title === 'string' ? raw.title.trim().toLowerCase() : '';
  const rawDay1Lower =
    Array.isArray(raw?.days) && typeof raw.days[0]?.title === 'string'
      ? raw.days[0].title.trim().toLowerCase()
      : '';
  const isUntouchedLegacy =
    Boolean(raw) &&
    LEGACY_POST_XMAS_TITLES.has(rawTitleLower) &&
    (!rawDay1Lower || LEGACY_DAY1_TITLES.has(rawDay1Lower));

  if (!raw || isUntouchedLegacy) {
    return {
      ...DEFAULT_POST_CHRISTMAS_CONFIG,
      days: DEFAULT_POST_CHRISTMAS_DAYS.map((d) => ({ ...d })),
    };
  }

  const byDay = new Map<number, PostChristmasDayItem>();
  DEFAULT_POST_CHRISTMAS_DAYS.forEach((d) => byDay.set(d.day, { ...d }));

  if (Array.isArray(raw.days)) {
    raw.days.forEach((item) => {
      const dayNum = Number(item?.day);
      if (Number.isInteger(dayNum) && dayNum >= 1 && dayNum <= 15) {
        const base = byDay.get(dayNum) || DEFAULT_POST_CHRISTMAS_DAYS[dayNum - 1];
        byDay.set(dayNum, {
          ...base,
          ...item,
          day: dayNum,
          date:
            typeof item.date === 'string' && item.date.trim()
              ? item.date.trim()
              : base.date,
          title: typeof item.title === 'string' && item.title.trim() ? item.title : base.title,
          message: typeof item.message === 'string' ? item.message : base.message,
        });
      }
    });
  }

  const rawKicker = typeof raw.kicker === 'string' ? raw.kicker.trim() : '';
  const rawSubtitle = typeof raw.subtitle === 'string' ? raw.subtitle : undefined;
  const rawHuntId = typeof raw.huntId === 'string' ? raw.huntId.trim() : '';

  return {
    huntId: rawHuntId || DEFAULT_TREASURE_HUNT_ID,
    kicker: rawKicker || DEFAULT_POST_CHRISTMAS_CONFIG.kicker,
    title:
      typeof raw.title === 'string' && raw.title.trim()
        ? raw.title
        : DEFAULT_POST_CHRISTMAS_CONFIG.title,
    subtitle:
      rawSubtitle !== undefined ? rawSubtitle : DEFAULT_POST_CHRISTMAS_CONFIG.subtitle,
    unlockAt:
      typeof raw.unlockAt === 'string' && /^\d{1,2}:\d{2}$/.test(raw.unlockAt.trim())
        ? raw.unlockAt.trim()
        : DEFAULT_POST_CHRISTMAS_CONFIG.unlockAt,
    days: Array.from({ length: 15 }, (_, i) => byDay.get(i + 1)!),
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : undefined,
  };
}
