/**
 * Date-aware seasonal notices and auto-expiring event / order cutoff helpers.
 * All date comparisons use the Europe/Paris calendar so deadlines behave
 * consistently for French visitors regardless of browser timezone.
 */

export interface ParisDateParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour: number; // 0-23
  minute: number; // 0-59
}

export function getParisDateParts(nowMs: number = Date.now()): ParisDateParts {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Paris',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(new Date(nowMs));

    const read = (type: string, fallback: number): number => {
      const val = Number(parts.find((p) => p.type === type)?.value);
      return Number.isFinite(val) ? val : fallback;
    };

    const rawHour = read('hour', 0);
    return {
      year: read('year', new Date(nowMs).getFullYear()),
      month: read('month', new Date(nowMs).getMonth() + 1),
      day: read('day', new Date(nowMs).getDate()),
      hour: rawHour === 24 ? 0 : rawHour,
      minute: read('minute', 0),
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
}

/**
 * Returns true if the current Europe/Paris time is strictly before or at the
 * specified inclusive cutoff date/time. Once passed, returns false so any
 * dated "commandez jusqu'au ..." notice or event banner erases itself cleanly.
 */
export function isWithinParisCutoff(
  cutoff: { year?: number; month: number; day: number; hour?: number; minute?: number },
  nowMs: number = Date.now()
): boolean {
  const now = getParisDateParts(nowMs);
  const targetYear = cutoff.year ?? now.year;
  const targetHour = cutoff.hour ?? 23;
  const targetMinute = cutoff.minute ?? 59;

  const nowTuple = [now.year, now.month, now.day, now.hour, now.minute];
  const endTuple = [targetYear, cutoff.month, cutoff.day, targetHour, targetMinute];

  for (let i = 0; i < nowTuple.length; i += 1) {
    if (nowTuple[i] < endTuple[i]) return true;
    if (nowTuple[i] > endTuple[i]) return false;
  }
  return true;
}

export interface ChristmasDeliveryNotice {
  status: 'before_cutoff' | 'after_cutoff';
  isAfterDeadline: boolean;
  text: string;
}

/**
 * Christmas delivery cutoff message for product sheets:
 * - Nov 15 -> Dec 14 (inclusive): invites ordering before Dec 15 for Christmas.
 * - Dec 15 -> Dec 23 (inclusive): explains the Dec 15 cutoff has passed and
 *   delivery before Dec 24 can no longer be guaranteed.
 * - Dec 24 onwards (00:00 Europe/Paris, and outside holiday season): returns null
 *   so the message automatically disappears on December 24.
 */
export function getChristmasDeliveryNotice(
  nowMs: number = Date.now(),
  options?: { isNoelTheme?: boolean }
): ChristmasDeliveryNotice | null {
  const { month, day } = getParisDateParts(nowMs);

  // Dec 15 through Dec 23 inclusive -> post-cutoff disclaimer (disappears on Dec 24 at 00:00 Paris time)
  if (month === 12 && day >= 15 && day < 24) {
    return {
      status: 'after_cutoff',
      isAfterDeadline: true,
      text: 'Pour une arrivée avant Noël, il fallait commander avant le 15 décembre. Les commandes restent ouvertes mais je ne peux garantir une arrivée avant le 24, merci de ta compréhension.',
    };
  }

  // Before Dec 15 (Dec 1-14, or mid-Nov onwards when Noel theme is active)
  if ((month === 12 && day < 15) || (options?.isNoelTheme && month === 11 && day >= 15)) {
    return {
      status: 'before_cutoff',
      isAfterDeadline: false,
      text: "Pour Noël, commande avant le 15 décembre · Expédition sous 2 à 4 jours ouvrés",
    };
  }

  // From Dec 24 onwards (Dec 24+, January, rest of year) -> auto-erase notice
  return null;
}

/**
 * Returns true if we are strictly before the Dec 15 Christmas order cutoff.
 */
export function isBeforeChristmasOrderCutoff(nowMs: number = Date.now()): boolean {
  const { month, day } = getParisDateParts(nowMs);
  return (month === 11 && day >= 15) || (month === 12 && day < 15);
}

/**
 * Returns true if the current Europe/Paris time is strictly before the
 * specified exact event end date/time (e.g. an event ending at 18h00 stays
 * active until 17h59:59 and disappears immediately at 18h00).
 */
export function isBeforeParisEndTime(
  end: { year?: number; month: number; day: number; hour: number; minute?: number },
  nowMs: number = Date.now()
): boolean {
  const now = getParisDateParts(nowMs);
  const targetYear = end.year ?? now.year;
  const targetMinute = end.minute ?? 0;

  const nowTuple = [now.year, now.month, now.day, now.hour, now.minute];
  const endTuple = [targetYear, end.month, end.day, end.hour, targetMinute];

  for (let i = 0; i < nowTuple.length; i += 1) {
    if (nowTuple[i] < endTuple[i]) return true;
    if (nowTuple[i] > endTuple[i]) return false;
  }
  return false;
}

export interface CalaisMarketBannerState {
  visible: boolean;
  scheduleTag: string;
  headline: string;
}

/**
 * Homepage banner for the Calais Cœur de Vie Market (19–20 December, 10h–18h).
 * Automatically hides as soon as the end time passes (Sunday 20 December at 18:00 Europe/Paris).
 */
export function getCalaisChristmasMarketBannerState(
  nowMs: number = Date.now(),
  theme: 'noel' | 'hiver' | 'classique' = 'noel'
): CalaisMarketBannerState {
  const now = getParisDateParts(nowMs);
  // Active during December until Sunday 20 December at 18:00 sharp (Paris time)
  const isActive =
    now.year === 2026 &&
    now.month === 12 &&
    isBeforeParisEndTime({ year: 2026, month: 12, day: 20, hour: 18, minute: 0 }, nowMs);

  if (!isActive) {
    return { visible: false, scheduleTag: '', headline: '' };
  }

  const marketKind =
    theme === 'noel'
      ? 'marché de Noël'
      : theme === 'hiver'
      ? 'marché d’hiver'
      : 'marché des créateurs';

  if (now.day === 19) {
    if (now.hour >= 18) {
      return {
        visible: true,
        scheduleTag: 'Demain · 20 décembre · 10h – 18h',
        headline: `Dernier jour demain au ${marketKind} de Calais Cœur de Vie`,
      };
    }
    return {
      visible: true,
      scheduleTag: "Aujourd'hui & demain · 19 & 20 décembre · 10h – 18h",
      headline: `Retrouve-moi ce week-end à Calais Cœur de Vie pour le ${marketKind}`,
    };
  }

  if (now.day === 20) {
    return {
      visible: true,
      scheduleTag: "Dernier jour aujourd'hui · 20 décembre · 10h – 18h",
      headline: `Dernier jour au ${marketKind} de Calais Cœur de Vie`,
    };
  }

  return {
    visible: true,
    scheduleTag: 'Ce week-end · 19 & 20 décembre · 10h – 18h',
    headline: `Retrouve-moi ce week-end des 19 & 20 décembre à Calais Cœur de Vie pour le ${marketKind}`,
  };
}

export interface MailClubDeadlineAlert {
  active: boolean;
  year: number;
  month: number;
  lastDay: number;
  daysRemaining: number; // Inclusive of today: 5..1 during the last 5 days of the month
  monthKey: string; // YYYY-MM
  clubLabel: string; // e.g. "Club de Janvier"
  deadlineDateLabel: string; // e.g. "31 décembre"
  deadlineShort: string; // e.g. "31-12"
}

const MONTH_PREFIXES = [
  'de Janvier',
  'de Février',
  'de Mars',
  "d'Avril",
  'de Mai',
  'de Juin',
  'de Juillet',
  "d'Août",
  'de Septembre',
  "d'Octobre",
  'de Novembre',
  'de Décembre',
];

const MONTH_NAMES_LOWER = [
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

/**
 * Triggers every month during the last 5 calendar days (Europe/Paris time),
 * inclusive of the last day of the month (e.g. 27–31 for a 31-day month,
 * 26–30 for a 30-day month, 24–28 or 25–29 in February).
 */
export function getMailClubDeadlineAlert(
  nowMs: number = Date.now()
): MailClubDeadlineAlert {
  const { year, month, day } = getParisDateParts(nowMs);
  const monthIndex = month - 1;
  const lastDay = new Date(year, month, 0).getDate();
  const daysRemaining = lastDay - day + 1;
  const nextMonthIndex = (monthIndex + 1) % 12;
  const monthNum = String(month).padStart(2, '0');
  const lastDayStr = String(lastDay).padStart(2, '0');

  return {
    active: daysRemaining >= 1 && daysRemaining <= 5,
    year,
    month,
    lastDay,
    daysRemaining,
    monthKey: `${year}-${monthNum}`,
    clubLabel: `Club ${MONTH_PREFIXES[nextMonthIndex]}`,
    deadlineDateLabel: `${lastDay} ${MONTH_NAMES_LOWER[monthIndex]}`,
    deadlineShort: `${lastDayStr}-${monthNum}`,
  };
}

/**
 * Replaces the expired pre-launch sentence ("L'aventure commence en janvier 2027 !
 * Abonne-toi avant le 31 décembre pour recevoir ton tout premier courrier de Valbrume.")
 * with the live Europe/Paris cutoff date for the next monthly edition.
 */
export function refreshDynamicMailClubHeroSubtitle(
  rawSubtitle: string,
  nowMs: number = Date.now()
): string {
  if (!rawSubtitle) return rawSubtitle;
  const legacyLaunchRe =
    /L['’]aventure commence en janvier 2027\s*!\s*Abonne-toi avant le 31 d[eé]cembre(?:\s+2026)?\s+pour recevoir ton tout premier courrier de Valbrume\.?/i;
  if (!legacyLaunchRe.test(rawSubtitle)) return rawSubtitle;

  const { year, month } = getParisDateParts(nowMs);
  const alert = getMailClubDeadlineAlert(nowMs);
  const nextMonthIndex = month % 12;
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonthName = MONTH_NAMES_LOWER[nextMonthIndex];
  const nextMonthPhrase = /^[aeiouyéèêëàâïîôùû]/i.test(nextMonthName)
    ? `d’${nextMonthName} ${nextYear}`
    : `de ${nextMonthName} ${nextYear}`;

  const replacement = `Abonne-toi avant le ${alert.deadlineDateLabel} pour recevoir le courrier ${nextMonthPhrase} de Valbrume.`;
  return rawSubtitle.replace(legacyLaunchRe, replacement);
}
