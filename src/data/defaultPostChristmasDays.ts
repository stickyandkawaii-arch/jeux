import { PostChristmasCalendarConfig, PostChristmasDayItem } from '../types';

export const POST_CHRISTMAS_BLOCK_ID = '__post_christmas_15';

export interface PostChristmasDateInfo {
  day: number;
  shortDateLabel: string;
  fullDateLabel: string;
  specialLabel?: string;
  unlockDateKey: string; // YYYY-MM-DD in Europe/Paris
  isUnlocked: boolean;
  isToday: boolean;
}

const getParisYmd = (nowMs: number): { year: number; month: number; day: number } => {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Paris',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date(nowMs));
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    return {
      year: Number(map.year),
      month: Number(map.month),
      day: Number(map.day),
    };
  } catch {
    const d = new Date(nowMs);
    return { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() };
  }
};

const pad2 = (n: number) => String(n).padStart(2, '0');

/**
 * Returns the date label and unlock status for each of the 15 post-Christmas days:
 * Day 1 = 26 décembre -> Day 6 = 31 décembre -> Day 7 = 1er janvier -> Day 15 = 9 janvier.
 */
export function getPostChristmasDayDateInfo(
  dayNumber: number,
  nowMs: number = Date.now()
): PostChristmasDateInfo {
  const safeDay = Math.max(1, Math.min(15, Math.round(dayNumber)));
  const paris = getParisYmd(nowMs);
  const todayKey = `${paris.year}-${pad2(paris.month)}-${pad2(paris.day)}`;

  // If currently in early January (1–20 Jan), anchor to December 26 of the previous year.
  const anchorYear = paris.month === 1 && paris.day <= 20 ? paris.year - 1 : paris.year;

  const isDecember = safeDay <= 6; // Days 1..6 => Dec 26..31
  const calendarDay = isDecember ? 25 + safeDay : safeDay - 6; // Days 7..15 => Jan 1..9
  const calendarMonth = isDecember ? 12 : 1;
  const calendarYear = isDecember ? anchorYear : anchorYear + 1;

  const unlockDateKey = `${calendarYear}-${pad2(calendarMonth)}-${pad2(calendarDay)}`;
  const shortDateLabel = isDecember
    ? `${calendarDay} déc.`
    : calendarDay === 1
    ? '1er janv.'
    : `${calendarDay} janv.`;
  const fullDateLabel = isDecember
    ? `${calendarDay} décembre`
    : calendarDay === 1
    ? '1er janvier'
    : `${calendarDay} janvier`;

  let specialLabel: string | undefined;
  if (safeDay === 6) specialLabel = 'Réveillon';
  else if (safeDay === 7) specialLabel = 'Nouvel An';
  else if (safeDay === 15) specialLabel = 'Dernière enveloppe';

  return {
    day: safeDay,
    shortDateLabel,
    fullDateLabel,
    specialLabel,
    unlockDateKey,
    isUnlocked: todayKey >= unlockDateKey,
    isToday: todayKey === unlockDateKey,
  };
}

export const DEFAULT_POST_CHRISTMAS_DAYS: PostChristmasDayItem[] = [
  {
    day: 1,
    title: 'Pause chocolat chaud & papeterie',
    categoryLabel: 'Mot doux',
    stampEmoji: '☕',
    message:
      'La magie continue dès le 26 décembre ! Pendant 15 jours, je te glisse chaque matin une petite attention d’hiver : coulisses, idées papeterie, surprises et clins d’œil de l’atelier.',
  },
  {
    day: 2,
    title: 'Un secret des coulisses',
    categoryLabel: 'Coulisses',
    stampEmoji: '🎨',
    message:
      'Dans l’atelier, les nouvelles illustrations de l’année prochaine sont déjà en train de naître au crayon. Reste par ici, tu les découvriras en avant-première !',
  },
  {
    day: 3,
    title: 'Le jeu cocooning du jour',
    categoryLabel: 'Salon des jeux',
    stampEmoji: '🎲',
    message:
      'Envie d’une petite pause ludique entre deux chocolats ? Fais un tour dans le Salon des Jeux illustrés Sticky & Kawaii.',
    ctaLabel: 'Ouvrir le Salon des Jeux',
    ctaUrl: '/jeux',
  },
  {
    day: 4,
    title: 'Préparer son carnet de janvier',
    categoryLabel: 'Inspiration',
    stampEmoji: '📔',
    message:
      'Astuce papeterie : choisis 3 mots doux pour guider ton mois de janvier et décore la première page de ton carnet avec des planches hivernales.',
  },
  {
    day: 5,
    title: 'Un courrier illustré chaque mois',
    categoryLabel: 'Le Mail Club',
    stampEmoji: '💌',
    message:
      'Et si la magie d’ouvrir une enveloppe illustrée continuait toute l’année ? Découvre les deux formules du Mail Club de l’atelier.',
    ctaLabel: 'Découvrir Le Mail Club',
    ctaUrl: '/mailclub',
  },
  {
    day: 6,
    title: 'Doux réveillon du 31 décembre',
    categoryLabel: 'Réveillon',
    stampEmoji: '🥂',
    message:
      'Merci infiniment d’avoir fait vivre l’atelier tout au long de cette année. Je te souhaite une très belle soirée pleine de douceur et d’étincelles !',
  },
  {
    day: 7,
    title: 'Belle et douce nouvelle année !',
    categoryLabel: 'Nouvel An',
    stampEmoji: '🌟',
    message:
      'En ce 1er janvier, je te souhaite une année créative, lumineuse et remplie de petits bonheurs en papier. Merci d’être là.',
  },
  {
    day: 8,
    title: 'Une carte à poster au Bureau de Poste',
    categoryLabel: 'Bureau de Poste',
    stampEmoji: '📮',
    message:
      'Prends 2 minutes pour envoyer une jolie carte illustrée virtuelle à un proche depuis le Bureau de Poste Virtuel !',
    ctaLabel: 'Aller au Bureau de Poste',
    ctaUrl: '/poste',
  },
  {
    day: 9,
    title: 'L’envie papeterie du moment',
    categoryLabel: 'Sélection',
    stampEmoji: '🎀',
    message:
      'Marque-pages illustrés, stickers brillants ou blocs-notes tout doux : viens repérer tes prochains coups de cœur sur la boutique.',
    ctaLabel: 'Voir les créations',
    ctaUrl: '/boutique',
  },
  {
    day: 10,
    title: 'Idée douceur de janvier',
    categoryLabel: 'Atelier',
    stampEmoji: '🕯️',
    message:
      'Note 3 petits projets qui te mettent en joie cet hiver sur une jolie feuille et glisse-la en marque-page dans ton livre du moment.',
  },
  {
    day: 11,
    title: 'Petite pause détente',
    categoryLabel: 'Mini-défi',
    stampEmoji: '🧩',
    message:
      'Lance-toi une petite partie rapide au Salon des Jeux pour bien commencer la semaine !',
    ctaLabel: 'Jouer maintenant',
    ctaUrl: '/jeux',
  },
  {
    day: 12,
    title: 'Les nouveautés à surveiller',
    categoryLabel: 'Aperçu',
    stampEmoji: '🌸',
    message:
      'Les prochaines collections arrivent bientôt dans la boutique. Pense à vérifier les nouveautés ou la newsletter pour ne rien manquer !',
  },
  {
    day: 13,
    title: 'Un thé chaud & un bon livre',
    categoryLabel: 'Rituel d’hiver',
    stampEmoji: '✨',
    message:
      'Les journées de janvier sont parfaites pour ralentir un instant, s’offrir un moment lecture et profiter de sa papeterie préférée.',
  },
  {
    day: 14,
    title: 'Avant-dernière enveloppe d’hiver',
    categoryLabel: 'Merci',
    stampEmoji: '🧣',
    message:
      'Plus qu’une enveloppe demain ! Merci d’avoir prolongé ces jolis matins d’hiver avec moi.',
  },
  {
    day: 15,
    title: 'Clôture des 15 jours de douceur',
    categoryLabel: 'Surprise finale',
    stampEmoji: '🎁',
    message:
      'Bravo, tu as ouvert la 15e et dernière enveloppe post-Noël ! Tu peux personnaliser ce dernier mot doux ou y glisser un code promo spécial depuis le bouton Modifier ou via JSON.',
    ctaLabel: 'Visiter la boutique',
    ctaUrl: '/boutique',
  },
];

export const DEFAULT_POST_CHRISTMAS_CONFIG: PostChristmasCalendarConfig = {
  kicker: 'Du 26 décembre au 9 janvier · 15 surprises',
  title: '15 jours de douceur après Noël',
  subtitle:
    'La magie continue dès le 26 décembre : ouvre chaque matin une nouvelle enveloppe illustrée pour prolonger l’hiver en douceur.',
  days: DEFAULT_POST_CHRISTMAS_DAYS,
};

const LEGACY_25_TO_8_KICKER_RE =
  /25\s*(?:d[ée]c(?:embre|\.)?|[/-]12).*0?8\s*(?:janv(?:ier|\.)?|[/-]0?1)/i;

const LEGACY_SUBTITLE_AFTER_24 =
  'La magie continue après le 24 : ouvre chaque matin une nouvelle enveloppe illustrée pour prolonger l’hiver en douceur.';

export function normalizePostChristmasConfig(
  raw?: Partial<PostChristmasCalendarConfig> | null
): PostChristmasCalendarConfig {
  const byDay = new Map<number, PostChristmasDayItem>();
  DEFAULT_POST_CHRISTMAS_DAYS.forEach((d) => byDay.set(d.day, { ...d }));

  if (Array.isArray(raw?.days)) {
    raw.days.forEach((item) => {
      const dayNum = Number(item?.day);
      if (Number.isInteger(dayNum) && dayNum >= 1 && dayNum <= 15) {
        const base = byDay.get(dayNum) || DEFAULT_POST_CHRISTMAS_DAYS[dayNum - 1];
        byDay.set(dayNum, {
          ...base,
          ...item,
          day: dayNum,
          title: typeof item.title === 'string' && item.title.trim() ? item.title : base.title,
          message: typeof item.message === 'string' ? item.message : base.message,
        });
      }
    });
  }

  const rawKicker = typeof raw?.kicker === 'string' ? raw.kicker.trim() : '';
  const resolvedKicker =
    !rawKicker || LEGACY_25_TO_8_KICKER_RE.test(rawKicker)
      ? DEFAULT_POST_CHRISTMAS_CONFIG.kicker
      : rawKicker;

  const rawSubtitle = typeof raw?.subtitle === 'string' ? raw.subtitle : undefined;
  const resolvedSubtitle =
    rawSubtitle === undefined || rawSubtitle.trim() === LEGACY_SUBTITLE_AFTER_24
      ? DEFAULT_POST_CHRISTMAS_CONFIG.subtitle
      : rawSubtitle;

  return {
    kicker: resolvedKicker,
    title:
      typeof raw?.title === 'string' && raw.title.trim()
        ? raw.title
        : DEFAULT_POST_CHRISTMAS_CONFIG.title,
    subtitle: resolvedSubtitle,
    days: Array.from({ length: 15 }, (_, i) => byDay.get(i + 1)!),
    updatedAt: typeof raw?.updatedAt === 'number' ? raw.updatedAt : undefined,
  };
}
