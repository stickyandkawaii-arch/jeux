import {
  auth,
  collection,
  db,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  sanitizeForFirestore,
  setDoc,
} from '../firebase';
import { limit } from 'firebase/firestore';
import {
  MailClubExclusiveAudience,
  MailClubExclusiveItem,
  MailClubMonthlyExclusive,
  ShopSubscription,
} from '../types';

const COLLECTION_NAME = 'mail_club_exclusives';

const FRENCH_MONTHS = [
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

async function getBearerHeaders(): Promise<Record<string, string>> {
  try {
    const user = auth.currentUser;
    if (!user) return {};
    const token = await user.getIdToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

export function formatMonthKeyFromDate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function parseMonthKey(monthKey: string): { year: number; month: number } | null {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec((monthKey || '').trim());
  if (!match) return null;
  return {
    year: parseInt(match[1], 10),
    month: parseInt(match[2], 10),
  };
}

export function addMonthsToMonthKey(monthKey: string, delta: number): string {
  const parsed = parseMonthKey(monthKey);
  if (!parsed) return monthKey;
  const shifted = new Date(parsed.year, parsed.month - 1 + delta, 1);
  return formatMonthKeyFromDate(shifted);
}

export function getCurrentMonthKey(nowMs: number = Date.now()): string {
  return formatMonthKeyFromDate(new Date(nowMs));
}

export function getNextMonthKey(nowMs: number = Date.now()): string {
  return addMonthsToMonthKey(getCurrentMonthKey(nowMs), 1);
}

/**
 * Members always see 1 month ahead (M+1): in December, they see January's showcase until Dec 31.
 */
export function getActiveExclusiveMonthKey(nowMs: number = Date.now()): string {
  return addMonthsToMonthKey(getCurrentMonthKey(nowMs), 1);
}

/**
 * Backup month editable in advance by admin (M+2): in December, February can be prepared,
 * and stays strictly hidden from members until January 1st.
 */
export function getBackupExclusiveMonthKey(nowMs: number = Date.now()): string {
  return addMonthsToMonthKey(getCurrentMonthKey(nowMs), 2);
}

export function formatMonthKeyLabel(monthKey: string): string {
  const parsed = parseMonthKey(monthKey);
  if (!parsed) return monthKey;
  return `${FRENCH_MONTHS[parsed.month - 1] || ''} ${parsed.year}`.trim();
}

export function getMonthEndTimestamp(monthKey: string): number {
  const parsed = parseMonthKey(monthKey);
  if (!parsed) return Date.now();
  return new Date(parsed.year, parsed.month, 0, 23, 59, 59, 999).getTime();
}

/**
 * End of the presentation window for exclusive `monthKey` (M+1):
 * it is visible during month M until the very last millisecond of month M
 * (e.g. '2027-01' is visible until 31 décembre 2026 23:59:59.999).
 */
export function getPresentationWindowEndTimestamp(monthKey: string): number {
  const parsed = parseMonthKey(monthKey);
  if (!parsed) return Date.now();
  return new Date(parsed.year, parsed.month - 1, 0, 23, 59, 59, 999).getTime();
}

export function getTargetMonthStartTimestamp(monthKey: string): number {
  const parsed = parseMonthKey(monthKey);
  if (!parsed) return Date.now();
  return new Date(parsed.year, parsed.month - 1, 1, 0, 0, 0, 0).getTime();
}

export function getDisappearanceTimestamp(monthKey: string): number {
  return getTargetMonthStartTimestamp(monthKey);
}

function formatFrenchLongDate(ts: number): string {
  const d = new Date(ts);
  const formatted = d.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return d.getDate() === 1 ? formatted.replace(/^1\b/, '1er') : formatted;
}

export function formatMonthEndFrenchDate(monthKey: string): string {
  return formatFrenchLongDate(getPresentationWindowEndTimestamp(monthKey));
}

export function formatPresentationEndFrenchDate(monthKey: string): string {
  return formatMonthEndFrenchDate(monthKey);
}

export function formatDisappearanceFrenchDate(monthKey: string): string {
  return formatFrenchLongDate(getDisappearanceTimestamp(monthKey));
}

export function formatPublishedFrenchDate(ts?: number): string | null {
  if (!ts || !Number.isFinite(ts) || ts <= 0) return null;
  return formatFrenchLongDate(ts);
}

export function formatFrenchDateTime(ts?: number): string | null {
  if (!ts || !Number.isFinite(ts) || ts <= 0) return null;
  const d = new Date(ts);
  const datePart = formatFrenchLongDate(ts);
  const hours = String(d.getHours()).padStart(2, '0');
  const mins = String(d.getMinutes()).padStart(2, '0');
  return `${datePart} à ${hours}h${mins}`;
}

export function isExclusiveItemLive(
  item?: Pick<MailClubExclusiveItem, 'scheduledPublishAt'> | null,
  nowMs: number = Date.now()
): boolean {
  if (!item) return false;
  const scheduledAt = Number(item.scheduledPublishAt || 0);
  if (Number.isFinite(scheduledAt) && scheduledAt > 0) {
    return scheduledAt <= nowMs;
  }
  return true;
}

export function formatExclusiveLifecycleDates(
  exclusive: Pick<MailClubMonthlyExclusive, 'monthKey' | 'published' | 'publishedAt' | 'updatedAt'>,
  item?: Pick<MailClubExclusiveItem, 'publishedAt' | 'scheduledPublishAt'>,
  nowMs: number = Date.now()
): {
  publishedAt?: number;
  publishedDateLabel: string | null;
  isScheduled: boolean;
  scheduledAt?: number;
  scheduledDateTimeLabel: string | null;
  lastVisibleDateLabel: string;
  disappearanceDateLabel: string;
} {
  const rawScheduledAt = Number(item?.scheduledPublishAt || 0);
  const scheduledAt =
    Number.isFinite(rawScheduledAt) && rawScheduledAt > 0 ? rawScheduledAt : undefined;
  const isScheduled = Boolean(scheduledAt && scheduledAt > nowMs);
  const effectivePublishedAt = exclusive.published
    ? isScheduled
      ? undefined
      : scheduledAt && scheduledAt <= nowMs
        ? scheduledAt
        : item?.publishedAt || exclusive.publishedAt || exclusive.updatedAt
    : undefined;
  return {
    publishedAt: effectivePublishedAt,
    publishedDateLabel: formatPublishedFrenchDate(effectivePublishedAt),
    isScheduled,
    scheduledAt,
    scheduledDateTimeLabel: scheduledAt ? formatFrenchDateTime(scheduledAt) : null,
    lastVisibleDateLabel: formatPresentationEndFrenchDate(exclusive.monthKey),
    disappearanceDateLabel: formatDisappearanceFrenchDate(exclusive.monthKey),
  };
}

export function stripExclusiveMarkdown(raw?: string): string {
  return String(raw || '')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildExclusiveArticleSummary(
  item: Pick<MailClubExclusiveItem, 'summary' | 'description' | 'linkLabel' | 'kind'>,
  maxLength: number = 155
): string {
  const custom = (item.summary || '').trim();
  const base = custom || stripExclusiveMarkdown(item.description);
  if (base) {
    if (base.length <= maxLength) return base;
    const clipped = base.slice(0, maxLength);
    const lastSpace = clipped.lastIndexOf(' ');
    return `${(lastSpace > maxLength * 0.55 ? clipped.slice(0, lastSpace) : clipped).trim()}…`;
  }
  if (item.linkLabel?.trim()) {
    return `Découvre le lien exclusif : ${item.linkLabel.trim()}.`;
  }
  if (item.kind === 'visual') return 'Clique pour découvrir ce visuel exclusif en détail.';
  if (item.kind === 'bonus') return 'Clique pour accéder à ton bonus exclusif du mois.';
  return 'Clique pour lire cet article exclusif réservé aux membres.';
}

/**
 * An exclusive edition is expired once its edition month has started (<= current calendar month M),
 * because it was presented during M-1 and switches on the 1st of month M.
 */
export function isMonthKeyExpired(monthKey: string, nowMs: number = Date.now()): boolean {
  const currentKey = getCurrentMonthKey(nowMs);
  return (monthKey || '') <= currentKey;
}

export function createEmptyMonthlyExclusive(monthKey: string): MailClubMonthlyExclusive {
  const label = formatMonthKeyLabel(monthKey);
  return {
    id: monthKey,
    monthKey,
    monthLabel: label,
    title: `Les exclusivités de ${label}`,
    introText: '',
    items: [],
    published: false,
    expiresAt: getPresentationWindowEndTimestamp(monthKey),
    updatedAt: Date.now(),
  };
}

export interface CustomerMailClubExclusiveAccess {
  hasAccess: boolean;
  targetMonthKey: string;
  allowedAudiences: MailClubExclusiveAudience[];
  entitledSubscriptions: ShopSubscription[];
}

export function isSubscriptionPaid(sub: ShopSubscription): boolean {
  if (!sub) return false;
  if (sub.isGifted || sub.paymentProvider === 'gift' || sub.paymentProvider === 'cash') {
    return true;
  }
  const paidEvents = Array.isArray(sub.billingHistory)
    ? sub.billingHistory.filter((ev) => ev && ev.status === 'PAID')
    : [];
  const lastCharged = Number(sub.lastChargedAt || 0);
  return paidEvents.length > 0 || lastCharged > 0;
}

/**
 * Verifies BOTH requirements requested for Mail Club exclusives:
 * 1) The member has actually PAID (billingHistory PAID or lastChargedAt), OR has an admin-granted gifted/cash subscription
 * 2) The member is considered active/subscribed for the NEXT month (`targetMonthKey` = M+1).
 */
export function isSubscriptionEntitledForMonth(
  sub: ShopSubscription,
  targetMonthKey: string,
  nowMs: number = Date.now()
): boolean {
  if (!sub || sub.status !== 'active') return false;
  if (!isSubscriptionPaid(sub)) return false;

  const isAdminManual = Boolean(
    sub.isGifted || sub.paymentProvider === 'gift' || sub.paymentProvider === 'cash'
  );
  const paidEvents = Array.isArray(sub.billingHistory)
    ? sub.billingHistory.filter((ev) => ev && ev.status === 'PAID')
    : [];
  const latestPaidEventAt = paidEvents.reduce(
    (maxAt, ev) => Math.max(maxAt, Number(ev?.at || 0)),
    0
  );
  const latestPaidAt = Math.max(latestPaidEventAt, Number(sub.lastChargedAt || 0));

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
    let startMonthKey = '';
    if (sub.startMonthYear && parseMonthKey(sub.startMonthYear)) {
      startMonthKey = sub.startMonthYear.trim();
    } else {
      const baseTs = sub.startedAt || sub.createdAt || nowMs;
      startMonthKey = addMonthsToMonthKey(getCurrentMonthKey(baseTs), 1);
    }
    const endMonthKey = addMonthsToMonthKey(startMonthKey, duration - 1);
    return startMonthKey <= targetMonthKey && targetMonthKey <= endMonthKey;
  }

  // Recurring monthly subscription: must not be overdue unpaid (>24h past nextBillingAt) unless admin-managed gift/cash
  if (
    !isAdminManual &&
    typeof sub.nextBillingAt === 'number' &&
    sub.nextBillingAt > 0 &&
    sub.nextBillingAt < nowMs - 24 * 3600 * 1000
  ) {
    return false;
  }

  if (sub.cancelAtPeriodEnd) {
    const currentMonthKey = getCurrentMonthKey(nowMs);
    const paidInCurrentMonth =
      latestPaidAt > 0 && formatMonthKeyFromDate(new Date(latestPaidAt)) === currentMonthKey;
    const targetStartMs = getTargetMonthStartTimestamp(targetMonthKey);
    return (
      (typeof sub.nextBillingAt === 'number' && sub.nextBillingAt >= targetStartMs) ||
      paidInCurrentMonth ||
      sub.startMonthYear === targetMonthKey
    );
  }

  return true;
}

/**
 * Determines whether a customer has paid & active access for next month's Mail Club edition (M+1),
 * and which formula audiences they unlock.
 */
export function resolveCustomerMailClubAccess(
  subscriptions: ShopSubscription[],
  nowMs: number = Date.now()
): CustomerMailClubExclusiveAccess {
  const targetMonthKey = getActiveExclusiveMonthKey(nowMs);
  const entitled: ShopSubscription[] = [];
  const audiences = new Set<MailClubExclusiveAudience>();

  for (const sub of subscriptions || []) {
    if (!isSubscriptionEntitledForMonth(sub, targetMonthKey, nowMs)) continue;
    entitled.push(sub);
    audiences.add('all');

    const hay = `${sub.formulaId || ''} ${sub.formulaName || ''}`.toLowerCase();
    if (
      hay.includes('résident') ||
      hay.includes('resident') ||
      hay.includes('mousquetaire') ||
      hay.includes('2')
    ) {
      audiences.add('resident');
      audiences.add('voyageur');
    } else {
      audiences.add('voyageur');
    }
  }

  return {
    hasAccess: entitled.length > 0,
    targetMonthKey,
    allowedAudiences: Array.from(audiences),
    entitledSubscriptions: entitled,
  };
}

export function filterExclusiveItemsForMember(
  items: MailClubExclusiveItem[],
  allowedAudiences: MailClubExclusiveAudience[],
  nowMs: number = Date.now()
): MailClubExclusiveItem[] {
  const set = new Set(allowedAudiences);
  return (items || []).filter((item) => {
    if (!item || !item.title?.trim()) return false;
    if (!isExclusiveItemLive(item, nowMs)) return false;
    const aud = item.audience || 'all';
    return aud === 'all' || set.has(aud);
  });
}

function normalizeExclusiveDoc(
  raw: any,
  fallbackId: string
): MailClubMonthlyExclusive {
  const mk = String(raw?.monthKey || raw?.id || fallbackId).trim();
  const published = Boolean(raw?.published);
  const updatedAt = Number(raw?.updatedAt || Date.now());
  const publishedAt = Number(raw?.publishedAt || 0) || (published ? updatedAt : undefined);
  const rawItems = Array.isArray(raw?.items) ? raw.items : [];
  const items: MailClubExclusiveItem[] = rawItems.map((it: any) => {
    const sched = Number(it?.scheduledPublishAt || 0);
    const pub = Number(it?.publishedAt || 0);
    const notif = Number(it?.notifiedAt || 0);
    return {
      ...it,
      ...(pub > 0 ? { publishedAt: pub } : {}),
      ...(sched > 0 ? { scheduledPublishAt: sched } : {}),
      ...(notif > 0 ? { notifiedAt: notif } : {}),
    };
  });
  return {
    id: mk,
    monthKey: mk,
    monthLabel: raw?.monthLabel || formatMonthKeyLabel(mk),
    title: raw?.title || `Les exclusivités de ${formatMonthKeyLabel(mk)}`,
    introText: raw?.introText || '',
    items,
    published,
    ...(publishedAt ? { publishedAt } : {}),
    expiresAt: Number(raw?.expiresAt || getPresentationWindowEndTimestamp(mk)),
    updatedAt,
  };
}

/**
 * Loads ONLY the currently showcased next-month exclusive (M+1, e.g. Janvier in Dec).
 * Never returns backup M+2 or expired months <= M.
 */
export async function loadCurrentMailClubExclusive(
  nowMs: number = Date.now()
): Promise<MailClubMonthlyExclusive | null> {
  const activeKey = getActiveExclusiveMonthKey(nowMs);
  const headers = await getBearerHeaders();

  if (headers.Authorization) {
    try {
      const resp = await fetch('/api/mail-club-exclusives/active', { headers });
      if (resp.ok) {
        const data = await resp.json().catch(() => null);
        if (data?.exclusive && data.exclusive.published) {
          const mk = String(data.exclusive.monthKey || data.exclusive.id || '');
          if (mk === activeKey && !isMonthKeyExpired(mk, nowMs)) {
            return normalizeExclusiveDoc(data.exclusive, activeKey);
          }
        }
        if (data && data.entitled === false) {
          return null;
        }
      }
    } catch {
      // Fallback safely below
    }
  }

  try {
    const snap = await getDoc(doc(db, COLLECTION_NAME, activeKey));
    if (!snap.exists()) return null;
    const data = snap.data() as MailClubMonthlyExclusive;
    if (!data || !data.published) return null;
    const mk = data.monthKey || snap.id;
    if (mk !== activeKey || isMonthKeyExpired(mk, nowMs)) return null;
    return normalizeExclusiveDoc(data, snap.id);
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      return null;
    }
    console.warn('Could not load active mail club exclusive:', err);
    return null;
  }
}

/**
 * Admin loader: loads M+1 showcase + M+2 backup AND automatically purges
 * every expired month (<= current calendar month M) cleanly without crashing on Firestore rule blocks.
 */
export async function loadAndPurgeMailClubExclusivesAdmin(
  nowMs: number = Date.now()
): Promise<{
  current: MailClubMonthlyExclusive | null;
  next: MailClubMonthlyExclusive | null;
  purgedMonthKeys: string[];
}> {
  const activeKey = getActiveExclusiveMonthKey(nowMs);
  const backupKey = getBackupExclusiveMonthKey(nowMs);
  const purgedSet = new Set<string>();
  let current: MailClubMonthlyExclusive | null = null;
  let next: MailClubMonthlyExclusive | null = null;

  const headers = await getBearerHeaders();
  if (headers.Authorization) {
    try {
      const resp = await fetch('/api/mail-club-exclusives/admin', { headers });
      if (resp.ok) {
        const data = await resp.json().catch(() => null);
        if (data?.current) {
          current = normalizeExclusiveDoc(data.current, activeKey);
        }
        if (data?.next) {
          next = normalizeExclusiveDoc(data.next, backupKey);
        }
        if (Array.isArray(data?.purgedMonthKeys)) {
          data.purgedMonthKeys.forEach((k: string) => purgedSet.add(k));
        }
      } else if (resp.status === 401 || resp.status === 403) {
        const errData = await resp.json().catch(() => null);
        throw new Error(errData?.error || 'Accès administrateur requis.');
      }
    } catch (apiErr: any) {
      if (apiErr?.message && apiErr.message.includes('administrateur')) {
        throw apiErr;
      }
      console.warn('Server exclusives admin fetch skipped:', apiErr);
    }
  }

  // Optional Firestore dual-sync & purge (gracefully ignores permission-denied if rules aren't deployed yet)
  try {
    const snap = await getDocs(query(collection(db, COLLECTION_NAME), limit(24)));
    for (const docSnap of snap.docs) {
      const data = docSnap.data() as MailClubMonthlyExclusive;
      const monthKey = data?.monthKey || docSnap.id;

      if (isMonthKeyExpired(monthKey, nowMs)) {
        try {
          await deleteDoc(doc(db, COLLECTION_NAME, docSnap.id));
          purgedSet.add(monthKey);
        } catch {
          // ignore
        }
        continue;
      }

      const normalized = normalizeExclusiveDoc(data, docSnap.id);
      if (monthKey === activeKey) {
        if (!current || (normalized.updatedAt || 0) > (current.updatedAt || 0)) {
          current = normalized;
        }
      } else if (monthKey === backupKey) {
        if (!next || (normalized.updatedAt || 0) > (next.updatedAt || 0)) {
          next = normalized;
        }
      }
    }
  } catch (fsErr: any) {
    if (fsErr?.code !== 'permission-denied') {
      console.warn('Firestore exclusives sync skipped:', fsErr);
    }
  }

  return { current, next, purgedMonthKeys: Array.from(purgedSet) };
}

export interface ExclusiveSaveNotificationSummary {
  recipientCount: number;
  sentCount: number;
  provider?: string;
}

export async function saveMailClubExclusive(
  draft: MailClubMonthlyExclusive,
  options?: {
    notifySubscribers?: boolean;
    onNotificationResult?: (summary: ExclusiveSaveNotificationSummary | null) => void;
  }
): Promise<MailClubMonthlyExclusive> {
  const monthKey = (draft.monthKey || draft.id || getActiveExclusiveMonthKey()).trim();
  const parsed = parseMonthKey(monthKey);
  if (!parsed) {
    throw new Error('Mois invalide (format attendu : AAAA-MM).');
  }

  const now = Date.now();
  const isPublished = Boolean(draft.published);
  const resolvedPublishedAt = isPublished
    ? Number(draft.publishedAt || 0) || now
    : Number(draft.publishedAt || 0) || undefined;

  const cleanItems: MailClubExclusiveItem[] = (draft.items || [])
    .slice(0, 12)
    .map((item, idx): MailClubExclusiveItem => {
      const kind: MailClubExclusiveItem['kind'] =
        item.kind === 'visual' || item.kind === 'bonus' ? item.kind : 'info';
      const audience: MailClubExclusiveItem['audience'] =
        item.audience === 'voyageur' || item.audience === 'resident'
          ? item.audience
          : 'all';
      const scheduledAt = Number(item.scheduledPublishAt || 0);
      const validScheduledAt = Number.isFinite(scheduledAt) && scheduledAt > 0 ? scheduledAt : undefined;
      const notifiedAt = Number(item.notifiedAt || 0);
      const validNotifiedAt = Number.isFinite(notifiedAt) && notifiedAt > 0 ? notifiedAt : undefined;
      const itemPublishedAt = validScheduledAt
        ? validScheduledAt
        : Number(item.publishedAt || 0) || (isPublished ? resolvedPublishedAt || now : undefined);
      return {
        id: (item.id || `excl-${idx + 1}`).slice(0, 80),
        kind,
        title: (item.title || '').trim().slice(0, 140),
        ...(item.summary?.trim() ? { summary: item.summary.trim().slice(0, 260) } : {}),
        ...(item.description?.trim() ? { description: item.description.trim().slice(0, 4000) } : {}),
        ...(item.imageUrl?.trim() ? { imageUrl: item.imageUrl.trim().slice(0, 260000) } : {}),
        ...(item.linkUrl?.trim() ? { linkUrl: item.linkUrl.trim().slice(0, 500) } : {}),
        ...(item.linkLabel?.trim() ? { linkLabel: item.linkLabel.trim().slice(0, 80) } : {}),
        audience,
        ...(itemPublishedAt ? { publishedAt: itemPublishedAt } : {}),
        ...(validScheduledAt ? { scheduledPublishAt: validScheduledAt } : {}),
        ...(validNotifiedAt ? { notifiedAt: validNotifiedAt } : {}),
      };
    })
    .filter((item) => item.title.length > 0);

  let payload: MailClubMonthlyExclusive = {
    id: monthKey,
    monthKey,
    monthLabel: formatMonthKeyLabel(monthKey).slice(0, 60),
    title: ((draft.title || '').trim() || `Les exclusivités de ${formatMonthKeyLabel(monthKey)}`).slice(0, 180),
    ...(draft.introText?.trim() ? { introText: draft.introText.trim().slice(0, 1200) } : {}),
    items: cleanItems,
    published: isPublished,
    ...(resolvedPublishedAt ? { publishedAt: resolvedPublishedAt } : {}),
    expiresAt: getPresentationWindowEndTimestamp(monthKey),
    updatedAt: now,
  };

  const approxBytes = new Blob([JSON.stringify(payload)]).size;
  if (approxBytes > 880_000) {
    throw new Error(
      'Ce mois contient trop d’images lourdes. Réduis le nombre d’images ou utilise des liens d’images.'
    );
  }

  let savedToServer = false;
  let serverError = '';
  let notificationSummary: ExclusiveSaveNotificationSummary | null = null;
  const headers = await getBearerHeaders();
  if (headers.Authorization) {
    try {
      const resp = await fetch('/api/mail-club-exclusives/admin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
        body: JSON.stringify({
          exclusive: payload,
          notifySubscribers: options?.notifySubscribers !== false,
        }),
      });
      const resJson = await resp.json().catch(() => null);
      if (resp.ok && resJson?.success) {
        savedToServer = true;
        if (resJson.exclusive) {
          payload = normalizeExclusiveDoc(resJson.exclusive, monthKey);
        }
        if (resJson.notification) {
          notificationSummary = resJson.notification;
        }
      } else {
        serverError = resJson?.error || `HTTP ${resp.status}`;
      }
    } catch (e: any) {
      serverError = e?.message || 'Erreur réseau';
    }
  }

  let savedToFirestore = false;
  try {
    await setDoc(doc(db, COLLECTION_NAME, monthKey), sanitizeForFirestore(payload));
    savedToFirestore = true;
  } catch (fsErr: any) {
    if (fsErr?.code !== 'permission-denied') {
      console.warn('Firestore exclusive save error:', fsErr);
    }
  }

  if (!savedToServer && !savedToFirestore) {
    throw new Error(
      serverError || 'Impossible d’enregistrer ces exclusivités. Vérifie ta connexion administrateur.'
    );
  }

  options?.onNotificationResult?.(notificationSummary);
  return payload;
}

export async function deleteMailClubExclusive(monthKey: string): Promise<void> {
  const headers = await getBearerHeaders();
  let deletedServer = false;
  if (headers.Authorization) {
    try {
      const resp = await fetch(
        `/api/mail-club-exclusives/admin/${encodeURIComponent(monthKey)}`,
        {
          method: 'DELETE',
          headers,
        }
      );
      if (resp.ok) deletedServer = true;
    } catch {
      // ignore
    }
  }

  let deletedFirestore = false;
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, monthKey));
    deletedFirestore = true;
  } catch {
    // ignore
  }

  if (!deletedServer && !deletedFirestore) {
    throw new Error('Impossible de supprimer ce mois pour le moment.');
  }
}

/**
 * Compresses an uploaded image client-side so multiple monthly visuals easily fit
 * inside a single compact Firestore document (< 150 KB per visual).
 */
export async function compressExclusiveImageFile(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Impossible de lire le fichier image.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Format image non pris en charge.'));
    image.src = dataUrl;
  });

  const MAX_DIM = 820;
  let { width, height } = img;
  if (width > MAX_DIM || height > MAX_DIM) {
    if (width >= height) {
      height = Math.round((height * MAX_DIM) / width);
      width = MAX_DIM;
    } else {
      width = Math.round((width * MAX_DIM) / height);
      height = MAX_DIM;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  let compressed = canvas.toDataURL('image/webp', 0.72);
  if (!compressed.startsWith('data:image/webp')) {
    compressed = canvas.toDataURL('image/jpeg', 0.72);
  }
  if (compressed.length > 110_000) {
    compressed = canvas.toDataURL('image/webp', 0.58);
    if (!compressed.startsWith('data:image/webp')) {
      compressed = canvas.toDataURL('image/jpeg', 0.58);
    }
  }
  return compressed;
}
