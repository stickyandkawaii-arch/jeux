import {
  MailClubFormula,
  LoyaltyAccount,
  ShopAnalyticsDailyDoc,
  ShopCartRecord,
  ShopCompanySettings,
  ShopCustomerProfile,
  ShopEmailTemplateKey,
  ShopFlashSaleAlert,
  ShopNewsletterSubscriber,
  ShopOrder,
  ShopProductReview,
  ShopReminderLog,
  ShopReturnCase,
  ShopStoreSettings,
  ShopSubscription,
  ShopSubscriptionGiftReason,
  ShopSupportTicket,
} from '../types';
import {
  auth,
  collection,
  db,
  deleteDoc,
  deleteField,
  deserializeFromFirestore,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  where,
} from '../firebase';
import {
  DEFAULT_COMPANY_SETTINGS,
  DEFAULT_EMAIL_TEMPLATES,
  renderEmailTemplate,
} from '../data/defaultLegalContent';
import { getActiveSiteTheme } from './siteTheme';

import { isAdminEmail } from './categoriesAndUrls';

const ADMIN_ONLY_FS_COLLECTIONS = new Set([
  'shop_customers',
  'shop_newsletter',
  'shop_support_tickets',
  'shop_return_cases',
  'shop_subscriptions',
  'shop_loyalty',
  'shop_carts',
  'shop_reminders',
]);

async function fetchCloudCollection<T extends { id: string }>(
  fsCollection: string,
  apiUrl: string,
  apiListKey: string,
  maxDocs: number = 250
): Promise<T[]> {
  const byId = new Map<string, T>();
  const authedEmail = (auth.currentUser?.email || '').trim().toLowerCase();
  const isAuthedAdmin = Boolean(authedEmail && isAdminEmail(authedEmail));
  const canQueryFirestore =
    !ADMIN_ONLY_FS_COLLECTIONS.has(fsCollection) || isAuthedAdmin;

  if (canQueryFirestore) {
    try {
      const snap = await getDocs(query(collection(db, fsCollection), limit(maxDocs)));
      snap.forEach((d) => {
        const val = deserializeFromFirestore(d.data()) as T;
        if (val && (val.id || d.id)) {
          byId.set(val.id || d.id, { ...val, id: val.id || d.id });
        }
      });
    } catch {
      // Firestore fallback to API
    }
  }
  try {
    const res = await fetch(apiUrl);
    if (res.ok) {
      const data = await res.json();
      const arr = data?.[apiListKey];
      if (Array.isArray(arr)) {
        arr.forEach((it: T) => {
          if (!it?.id) return;
          const existing = byId.get(it.id) as any;
          const incomingUpdated = Number((it as any).updatedAt || 0);
          const existingUpdated = Number(existing?.updatedAt || 0);
          if (!existing || incomingUpdated >= existingUpdated) {
            byId.set(it.id, it);
          }
        });
      }
    }
  } catch {
    // API optional
  }
  return Array.from(byId.values());
}

async function upsertCloudRecord<T extends { id: string }>(
  fsCollection: string,
  apiUrl: string,
  apiItemKey: string,
  item: T
): Promise<void> {
  await Promise.allSettled([
    setDoc(doc(db, fsCollection, item.id), item, { merge: true }),
    fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ [apiItemKey]: item }),
    }),
  ]);
}

async function deleteCloudRecord(
  fsCollection: string,
  apiUrl: string,
  id: string
): Promise<void> {
  await Promise.allSettled([
    deleteDoc(doc(db, fsCollection, id)),
    fetch(`${apiUrl}/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  ]);
}

const LOCAL_CUSTOMER_PROFILE_PREFIX = 'sticky_shop_customer_profile_v1:';

function readLocalCustomerProfile(email: string): ShopCustomerProfile | null {
  try {
    const clean = email.trim().toLowerCase();
    if (!clean) return null;
    const raw = localStorage.getItem(`${LOCAL_CUSTOMER_PROFILE_PREFIX}${clean}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ShopCustomerProfile;
    return parsed && parsed.email ? parsed : null;
  } catch {
    return null;
  }
}

function writeLocalCustomerProfile(customer: ShopCustomerProfile): void {
  try {
    const clean = (customer.email || '').trim().toLowerCase();
    if (!clean) return;
    localStorage.setItem(`${LOCAL_CUSTOMER_PROFILE_PREFIX}${clean}`, JSON.stringify(customer));
  } catch {
    // ignore quota errors
  }
}

export async function loadShopCustomerForUser(
  email?: string | null,
  uid?: string | null
): Promise<ShopCustomerProfile | null> {
  const cleanEmail = (email || '').trim().toLowerCase();
  const cleanUid = (uid || '').trim();
  if (!cleanEmail && !cleanUid) return null;

  const candidates: ShopCustomerProfile[] = [];

  let foundInFirestore = false;

  if (cleanEmail) {
    const localCached = readLocalCustomerProfile(cleanEmail);
    if (localCached) candidates.push(localCached);

    const expectedDocId = `cust_${cleanEmail.replace(/[^a-z0-9]/g, '_')}`;
    try {
      const snap = await getDoc(doc(db, 'shop_customers', expectedDocId));
      if (snap.exists()) {
        const val = deserializeFromFirestore(snap.data()) as ShopCustomerProfile;
        if (val) {
          candidates.push({ ...val, id: val.id || snap.id });
          foundInFirestore = true;
        }
      }
    } catch {
      // ignore if permission or offline
    }

    // Only run fallback email query if direct doc ID lookup missed
    if (!foundInFirestore) {
      try {
        const qSnap = await getDocs(
          query(collection(db, 'shop_customers'), where('email', '==', cleanEmail), limit(5))
        );
        qSnap.forEach((d) => {
          const val = deserializeFromFirestore(d.data()) as ShopCustomerProfile;
          if (val) {
            candidates.push({ ...val, id: val.id || d.id });
            foundInFirestore = true;
          }
        });
      } catch {
        // ignore
      }
    }
  }

  if (cleanUid && !foundInFirestore) {
    try {
      const uSnap = await getDocs(
        query(collection(db, 'shop_customers'), where('uid', '==', cleanUid), limit(5))
      );
      uSnap.forEach((d) => {
        const val = deserializeFromFirestore(d.data()) as ShopCustomerProfile;
        if (val) candidates.push({ ...val, id: val.id || d.id });
      });
    } catch {
      // ignore
    }
  }

  if (candidates.length === 0) return null;
  // Prefer the record with an address and the latest updatedAt
  candidates.sort((a, b) => {
    const aHasAddr = Boolean(a.shippingAddress?.addressLine1 || a.savedAddresses?.length) ? 1 : 0;
    const bHasAddr = Boolean(b.shippingAddress?.addressLine1 || b.savedAddresses?.length) ? 1 : 0;
    if (bHasAddr !== aHasAddr) return bHasAddr - aHasAddr;
    return Number(b.updatedAt || b.createdAt || 0) - Number(a.updatedAt || a.createdAt || 0);
  });
  const best = candidates[0];
  writeLocalCustomerProfile(best);
  return best;
}

export const loadShopCustomers = async (): Promise<ShopCustomerProfile[]> => {
  const currentUser = auth.currentUser;
  const cleanEmail = (currentUser?.email || '').trim().toLowerCase();
  const isAuthedAdmin = Boolean(cleanEmail && isAdminEmail(cleanEmail));

  if (isAuthedAdmin) {
    return fetchCloudCollection<ShopCustomerProfile>(
      'shop_customers',
      '/api/shop/customers',
      'customers'
    );
  }

  // Non-admin user: only fetch their own profile (1 read instead of full collection scan)
  if (currentUser?.email || currentUser?.uid) {
    const own = await loadShopCustomerForUser(currentUser.email, currentUser.uid);
    return own ? [own] : [];
  }
  return [];
};

export const saveShopCustomer = (customer: ShopCustomerProfile) => {
  writeLocalCustomerProfile(customer);
  return upsertCloudRecord('shop_customers', '/api/shop/customers', 'customer', customer);
};

export const deleteShopCustomer = (id: string) =>
  deleteCloudRecord('shop_customers', '/api/shop/customers', id);

export const loadShopCarts = () =>
  fetchCloudCollection<ShopCartRecord>('shop_carts', '/api/shop/carts', 'carts');

export const saveShopCart = (cart: ShopCartRecord) =>
  upsertCloudRecord('shop_carts', '/api/shop/carts', 'cart', cart);

export const deleteShopCart = (id: string) =>
  deleteCloudRecord('shop_carts', '/api/shop/carts', id);

export const deleteShopNewsletterSubscriber = (id: string) =>
  deleteCloudRecord('shop_newsletter', '/api/shop/newsletter', id);

export const loadShopReminderLogs = () =>
  fetchCloudCollection<ShopReminderLog>('shop_reminders', '/api/shop/reminders', 'reminderLogs');

export const saveShopReminderLog = (log: ShopReminderLog) =>
  upsertCloudRecord('shop_reminders', '/api/shop/reminders', 'reminderLog', log);

export const loadShopAnalyticsDaily = async (): Promise<ShopAnalyticsDailyDoc[]> => [];

export const saveShopAnalyticsDaily = async (_docItem: ShopAnalyticsDailyDoc) => ({
  synced: false,
});

export const loadShopNewsletter = () =>
  fetchCloudCollection<ShopNewsletterSubscriber>(
    'shop_newsletter',
    '/api/shop/newsletter',
    'subscribers'
  );

export const saveShopNewsletterSubscriber = async (
  sub: ShopNewsletterSubscriber
): Promise<{ synced: boolean; warning?: string }> => {
  const normalizedSub: ShopNewsletterSubscriber = {
    ...sub,
    consentedAt: sub.consentedAt || (sub as any).consentAt || Date.now(),
    consentText:
      sub.consentText ||
      (sub as any).consentProof ||
      'Inscription explicite à la newsletter Sticky & Kawaii',
    updatedAt: Date.now(),
  };
  await upsertCloudRecord(
    'shop_newsletter',
    '/api/shop/newsletter',
    'subscriber',
    normalizedSub
  );
  try {
    const res = await fetch('/api/shop/newsletter-sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: normalizedSub.email,
        firstName: normalizedSub.firstName || '',
        unsubscribed: normalizedSub.status === 'unsubscribed',
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (data?.synced) {
      const syncedSub: ShopNewsletterSubscriber = {
        ...normalizedSub,
        brevoSyncedAt: Date.now(),
      };
      await upsertCloudRecord(
        'shop_newsletter',
        '/api/shop/newsletter',
        'subscriber',
        syncedSub
      );
      return { synced: true };
    }
    return { synced: false, warning: data?.warning };
  } catch (err: any) {
    return { synced: false, warning: err?.message };
  }
};

export const loadShopTickets = () =>
  fetchCloudCollection<ShopSupportTicket>(
    'shop_support_tickets',
    '/api/shop/tickets',
    'tickets'
  );

export const saveShopTicket = (ticket: ShopSupportTicket) =>
  upsertCloudRecord('shop_support_tickets', '/api/shop/tickets', 'ticket', ticket);

export const deleteShopTicket = (id: string) =>
  deleteCloudRecord('shop_support_tickets', '/api/shop/tickets', id);

export const loadShopReturnCases = () =>
  fetchCloudCollection<ShopReturnCase>(
    'shop_return_cases',
    '/api/shop/returns',
    'returns'
  );

export const saveShopReturnCase = (rc: ShopReturnCase) =>
  upsertCloudRecord('shop_return_cases', '/api/shop/returns', 'returnCase', rc);

export function getEffectiveCompanySettings(settings?: ShopStoreSettings): ShopCompanySettings {
  const custom = settings?.companySettings;
  return {
    ...DEFAULT_COMPANY_SETTINGS,
    ...(custom || {}),
    emailTemplates: {
      ...DEFAULT_EMAIL_TEMPLATES,
      ...(custom?.emailTemplates || {}),
    },
  };
}

export async function sendShopTemplateEmail(params: {
  settings?: ShopStoreSettings;
  templateKey: ShopEmailTemplateKey;
  to: string;
  variables: Record<string, string>;
  isTest?: boolean;
  replyTo?: string;
  subjectOverride?: string;
  bodyOverride?: string;
}): Promise<{ sent: boolean; provider?: string; error?: string }> {
  const company = getEffectiveCompanySettings(params.settings);
  const baseTpl = company.emailTemplates?.[params.templateKey] || DEFAULT_EMAIL_TEMPLATES[params.templateKey];
  if (!baseTpl || baseTpl.enabled === false) {
    return { sent: false, provider: 'disabled' };
  }
  const tpl = {
    ...baseTpl,
    ...(params.subjectOverride !== undefined ? { subject: params.subjectOverride } : {}),
    ...(params.bodyOverride !== undefined ? { body: params.bodyOverride } : {}),
  };
  const activeTheme = getActiveSiteTheme(params.settings?.siteTheme);
  const rendered = renderEmailTemplate(tpl, params.variables, Boolean(params.isTest), activeTheme);
  try {
    const res = await fetch('/api/shop/send-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: params.to,
        subject: rendered.subject,
        text: rendered.text,
        html: rendered.html,
        siteTheme: activeTheme,
        isTest: Boolean(params.isTest),
        replyTo: params.replyTo || company.contactEmail || undefined,
      }),
    });
    const data = await res.json().catch(() => ({}));
    return {
      sent: Boolean(data?.sent || data?.delivered),
      provider: data?.provider,
      error: data?.error || data?.reason,
    };
  } catch (err: any) {
    return { sent: false, error: err?.message || 'Erreur réseau' };
  }
}

const recentFailureAlertCache = new Map<string, number>();

export async function notifyAdminPaymentFailed(params: {
  settings?: ShopStoreSettings;
  paymentMethod: string;
  contextLabel: string;
  reference?: string;
  amountCents?: number;
  currency?: string;
  customerName?: string;
  customerEmail?: string;
  reason: string;
  isTest?: boolean;
  dedupeKey?: string;
  dedupeWindowMs?: number;
}): Promise<{ sent: boolean; provider?: string; error?: string; skippedDedupe?: boolean }> {
  if (params.dedupeKey) {
    const windowMs = params.dedupeWindowMs ?? 60_000;
    const prevTs = recentFailureAlertCache.get(params.dedupeKey) || 0;
    if (Date.now() - prevTs < windowMs) {
      return { sent: false, skippedDedupe: true };
    }
    recentFailureAlertCache.set(params.dedupeKey, Date.now());
  }

  const company = getEffectiveCompanySettings(params.settings);
  const adminEmail = (company.adminNotificationEmail || 'stickyandkawaii@gmail.com').trim();
  if (!adminEmail) {
    return { sent: false, error: 'Aucune adresse e-mail administrateur configurée.' };
  }

  const currencyLabel = (params.currency || 'EUR').toUpperCase() === 'EUR' ? '€' : params.currency || 'EUR';
  const amountFormatted =
    typeof params.amountCents === 'number' && Number.isFinite(params.amountCents)
      ? `${(params.amountCents / 100).toFixed(2).replace('.', ',')} ${currencyLabel}`
      : 'Non précisé';

  const dateFormatted = new Date().toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  return sendShopTemplateEmail({
    settings: params.settings,
    templateKey: 'payment_failed_admin',
    to: adminEmail,
    isTest: Boolean(params.isTest),
    replyTo: params.customerEmail?.trim() || undefined,
    variables: {
      moyen_paiement: params.paymentMethod || 'Paiement en ligne',
      contexte: params.contextLabel || 'Boutique',
      reference: params.reference || `FAIL-${Date.now()}`,
      montant: amountFormatted,
      nom_client: params.customerName?.trim() || 'Client non renseigné',
      email_client: params.customerEmail?.trim() || 'non renseigné',
      motif_echec: params.reason || 'Paiement refusé ou erreur technique',
      date_heure: dateFormatted,
    },
  });
}

export function buildOrderEmailVariables(order: ShopOrder, extra?: Record<string, string>): Record<string, string> {
  const fmt = (cents: number) => `${(cents / 100).toFixed(2).replace('.', ',')} €`;
  const itemsList = (order.items || [])
    .map((it) => {
      if (it.boxMode === 'surprise') {
        return `- ${it.name} (Mode : Surprends-moi ! · ${it.boxItemCount || '?'} créations secrètes) × ${it.quantity} — ${fmt(it.lineTotalCents)}`;
      }
      if (it.boxMode === 'custom' && Array.isArray(it.boxItems)) {
        const inner = it.boxItems
          .map((bi) => `   • ${bi.illustrationName || bi.variantLabel}${bi.formatLabel ? ` — ${bi.formatLabel}` : ''}`)
          .join('\n');
        return `- ${it.name} (Coffret personnalisé · ${it.boxItems.length} créations) × ${it.quantity} — ${fmt(it.lineTotalCents)}${inner ? `\n${inner}` : ''}`;
      }
      return `- ${it.name}${it.variantLabel ? ` — ${it.variantLabel}` : ''}${it.sku ? ` (Réf. ${it.sku})` : ''} × ${it.quantity} — ${fmt(it.lineTotalCents)}`;
    })
    .join('\n');
  const address = [
    order.customer.fullName,
    order.customer.addressLine1,
    order.customer.addressLine2,
    `${order.customer.postalCode} ${order.customer.city} (${order.customer.countryCode})`,
  ]
    .filter(Boolean)
    .join('\n');
  const fullName = order.customer.fullName || 'Client';
  const firstName = fullName.split(' ')[0] || fullName;
  const isGuest = !order.customerUid;
  const guestSignupText = isGuest
    ? `\n\n✦ Tu as passé commande en mode invité (sans mot de passe). Pour retrouver l’historique de tes créations, sauvegarder tes adresses et cumuler tes points fidélité, tu peux créer ton compte client en 1 clic : https://stickyandkawaii.eu/mon-compte`
    : '';

  return {
    prenom: firstName,
    nom_client: fullName,
    email_client: order.customer.email || '',
    numero_commande: order.orderNumber,
    total: fmt(order.totalCents),
    montant_total: fmt(order.totalCents),
    articles: itemsList,
    liste_articles: itemsList,
    mode_livraison: order.shippingLabel || '',
    adresse: address,
    adresse_livraison: address,
    transporteur: order.shippingCarrier || 'La Poste / Transporteur',
    numero_suivi: order.trackingNumber || 'En cours de mise à jour',
    lien_suivi: order.trackingUrl || 'https://stickyandkawaii.eu/suivi-commande',
    is_guest: isGuest ? 'true' : 'false',
    proposition_creation_compte: guestSignupText,
    ...(extra || {}),
  };
}

export function parseFormulaPriceCents(formula: Pick<MailClubFormula, 'priceCents' | 'priceLabel'>): number {
  if (typeof formula.priceCents === 'number' && Number.isFinite(formula.priceCents) && formula.priceCents > 0) {
    return Math.round(formula.priceCents);
  }
  const match = String(formula.priceLabel || '').replace(',', '.').match(/(\d+(?:\.\d{1,2})?)/);
  if (!match) return 900;
  const parsed = Math.round(parseFloat(match[1]) * 100);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 900;
}

export async function loadShopOrdersForUser(email?: string | null): Promise<ShopOrder[]> {
  const rawEmail = (email || '').trim();
  const cleanEmail = rawEmail.toLowerCase();
  if (!cleanEmail) return [];

  const byId = new Map<string, ShopOrder>();
  const emailVariants = Array.from(new Set([cleanEmail, rawEmail].filter(Boolean)));

  await Promise.all(
    emailVariants.map(async (targetEmail) => {
      try {
        const snap = await getDocs(
          query(
            collection(db, 'shop_orders'),
            where('customer.email', '==', targetEmail),
            limit(50)
          )
        );
        snap.forEach((d) => {
          const val = deserializeFromFirestore(d.data()) as ShopOrder;
          if (val && (val.id || d.id)) {
            const id = val.id || d.id;
            const existing = byId.get(id);
            if (!existing || (val.updatedAt || val.createdAt || 0) >= (existing.updatedAt || existing.createdAt || 0)) {
              byId.set(id, { ...val, id });
            }
          }
        });
      } catch {
        // Ignore if not permitted or offline
      }
    })
  );

  return Array.from(byId.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

export const loadShopSubscriptions = async (): Promise<ShopSubscription[]> => {
  const currentUser = auth.currentUser;
  const cleanEmail = (currentUser?.email || '').trim().toLowerCase();
  const cleanUid = (currentUser?.uid || '').trim();
  const isAuthedAdmin = Boolean(cleanEmail && isAdminEmail(cleanEmail));

  if (isAuthedAdmin) {
    const baseList = await fetchCloudCollection<ShopSubscription>(
      'shop_subscriptions',
      '/api/shop/subscriptions',
      'subscriptions'
    );
    return baseList.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }

  const byId = new Map<string, ShopSubscription>();
  if (cleanEmail) {
    try {
      const snap = await getDocs(
        query(collection(db, 'shop_subscriptions'), where('customerEmail', '==', cleanEmail), limit(25))
      );
      snap.forEach((d) => {
        const val = deserializeFromFirestore(d.data()) as ShopSubscription;
        if (val && (val.id || d.id)) {
          const id = val.id || d.id;
          const existing = byId.get(id);
          if (!existing || Number(val.updatedAt || 0) >= Number(existing.updatedAt || 0)) {
            byId.set(id, { ...val, id });
          }
        }
      });
    } catch {
      // ignore
    }
  }

  // Only query by UID if email query returned nothing
  if (cleanUid && byId.size === 0) {
    try {
      const snap = await getDocs(
        query(collection(db, 'shop_subscriptions'), where('customerUid', '==', cleanUid), limit(25))
      );
      snap.forEach((d) => {
        const val = deserializeFromFirestore(d.data()) as ShopSubscription;
        if (val && (val.id || d.id)) {
          const id = val.id || d.id;
          const existing = byId.get(id);
          if (!existing || Number(val.updatedAt || 0) >= Number(existing.updatedAt || 0)) {
            byId.set(id, { ...val, id });
          }
        }
      });
    } catch {
      // ignore
    }
  }

  return Array.from(byId.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
};

export const saveShopSubscription = async (subscription: ShopSubscription) => {
  const explicitClearValbrume =
    Object.prototype.hasOwnProperty.call(subscription, 'valbrumeBuildingId') &&
    !subscription.valbrumeBuildingId;

  const cleanSub: ShopSubscription = { ...subscription };
  if (explicitClearValbrume) {
    delete cleanSub.valbrumeBuildingId;
    delete cleanSub.valbrumeAddress;
    delete cleanSub.valbrumeAssignedAt;
  }

  if (explicitClearValbrume && isAdminEmail(auth.currentUser?.email)) {
    const fsPayload = {
      ...cleanSub,
      valbrumeBuildingId: deleteField(),
      valbrumeAddress: deleteField(),
      valbrumeAssignedAt: deleteField(),
    };
    await Promise.allSettled([
      setDoc(doc(db, 'shop_subscriptions', cleanSub.id), fsPayload as any, { merge: true }),
      fetch('/api/shop/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription: cleanSub }),
      }),
    ]);
    return;
  }

  await upsertCloudRecord(
    'shop_subscriptions',
    '/api/shop/subscriptions',
    'subscription',
    cleanSub
  );
};

export const deleteShopSubscription = (id: string) =>
  deleteCloudRecord('shop_subscriptions', '/api/shop/subscriptions', id);

export const GIFT_REASON_OPTIONS: {
  id: ShopSubscriptionGiftReason;
  badgeLabel: string;
  label: string;
  description: string;
  emailSentence: string;
}[] = [
  {
    id: 'off_site_subscriber',
    badgeLabel: 'Abonné(e) hors du site',
    label: 'Abonné(e) hors du site',
    description: 'Déjà abonné(e) ailleurs ou en direct — accès offert sur le site sans frais.',
    emailSentence:
      'Cet accès t’est offert car tu fais déjà partie des abonné(e)s en dehors du site (plateforme externe ou règlement en direct) : ton espace membre en ligne est désormais débloqué sans aucun frais ni prélèvement supplémentaire.',
  },
  {
    id: 'contest_prize',
    badgeLabel: 'Cadeau concours / jeu',
    label: 'Cadeau suite à un concours / jeu',
    description: 'Récompense gagnée lors d’un concours, tirage au sort ou jeu Sticky & Kawaii.',
    emailSentence:
      'Cet accès t’est offert en cadeau suite à un concours / jeu organisé par Sticky & Kawaii ! Encore bravo à toi.',
  },
  {
    id: 'custom',
    badgeLabel: 'Accès offert',
    label: 'Autre motif / cadeau surprise',
    description: 'Remerciement, geste commercial ou cadeau libre avec ton message perso.',
    emailSentence: 'Cet accès t’est offert avec plaisir par l’atelier Sticky & Kawaii !',
  },
];

export function getGiftReasonMetadata(reason?: ShopSubscriptionGiftReason) {
  return GIFT_REASON_OPTIONS.find((opt) => opt.id === reason) || GIFT_REASON_OPTIONS[2];
}

export function buildSubscriptionEmailVariables(
  subscription: ShopSubscription,
  extra?: Record<string, string>
): Record<string, string> {
  const fmt = (cents: number) => `${(cents / 100).toFixed(2).replace('.', ',')} €`;
  const address = [
    subscription.customer.fullName,
    subscription.customer.addressLine1,
    subscription.customer.addressLine2,
    `${subscription.customer.postalCode} ${subscription.customer.city} (${subscription.customer.countryCode})`,
  ]
    .filter(Boolean)
    .join('\n');
  const fullName = subscription.customer.fullName || 'Abonné(e)';
  const firstName = fullName.split(' ')[0] || fullName;
  const nextDate = subscription.nextBillingAt
    ? new Date(subscription.nextBillingAt).toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      })
    : 'Prochain mois';

  const endMonthInfo = subscription.endMonthLabel
    ? `${subscription.endMonthLabel}${subscription.endIssueNumber ? ` (N° ${subscription.endIssueNumber})` : ''}`
    : subscription.startMonthLabel
    ? `${subscription.startMonthLabel}${subscription.startIssueNumber ? ` (N° ${subscription.startIssueNumber})` : ''}`
    : nextDate;

  const durationLabel =
    subscription.interval === 'month' || subscription.planType === 'recurring_monthly'
      ? 'Accès continu (sans date de fin)'
      : `${subscription.durationMonths || 1} mois`;

  const periodCovered =
    subscription.interval === 'month' || subscription.planType === 'recurring_monthly'
      ? subscription.startMonthLabel
        ? `À partir de ${subscription.startMonthLabel}`
        : 'Accès continu'
      : subscription.startMonthLabel && subscription.endMonthLabel && subscription.startMonthLabel !== subscription.endMonthLabel
      ? `De ${subscription.startMonthLabel} à ${subscription.endMonthLabel}`
      : subscription.startMonthLabel || endMonthInfo;

  const giftMeta = getGiftReasonMetadata(subscription.giftReason);
  const personalMsg = (subscription.giftPersonalMessage || '').trim();

  return {
    prenom: firstName,
    nom_client: fullName,
    email_client: subscription.customerEmail || subscription.customer.email || '',
    numero_abonnement: subscription.subscriptionNumber,
    formule: subscription.formulaName,
    montant_mensuel: fmt(subscription.amountCents),
    prochain_prelevement: nextDate,
    fin_droit_mail_club: endMonthInfo,
    duree_offerte: durationLabel,
    periode_couverte: periodCovered,
    motif_cadeau: giftMeta.emailSentence,
    message_perso: personalMsg ? `Petit mot de l'atelier : « ${personalMsg} »` : '',
    adresse: address,
    adresse_livraison: address,
    motif_echec: subscription.lastError || 'Carte refusée ou expirée',
    ...(extra || {}),
  };
}

export const loadShopLoyaltyAccounts = () =>
  fetchCloudCollection<LoyaltyAccount>(
    'shop_loyalty',
    '/api/shop/loyalty',
    'loyaltyAccounts'
  );

export const saveShopLoyaltyAccount = (account: LoyaltyAccount) =>
  upsertCloudRecord(
    'shop_loyalty',
    '/api/shop/loyalty',
    'loyaltyAccount',
    account
  );

export const deleteShopLoyaltyAccount = (id: string) =>
  deleteCloudRecord('shop_loyalty', '/api/shop/loyalty', id);

export const loadShopReviews = () =>
  fetchCloudCollection<ShopProductReview>(
    'shop_reviews',
    '/api/shop/reviews',
    'reviews'
  );

export const saveShopReview = (review: ShopProductReview) =>
  upsertCloudRecord(
    'shop_reviews',
    '/api/shop/reviews',
    'review',
    review
  );

export const deleteShopReview = (id: string) =>
  deleteCloudRecord('shop_reviews', '/api/shop/reviews', id);

export const loadFlashSaleAlerts = () =>
  fetchCloudCollection<ShopFlashSaleAlert>(
    'shop_flash_sale_alerts',
    '/api/shop/flash-sale-alerts',
    'alerts'
  );

export async function subscribeFlashSaleAlert(input: {
  flashSaleId: string;
  flashSaleName: string;
  productId?: string;
  productName?: string;
  productSlug?: string;
  email: string;
  startAt: number;
}): Promise<{ ok: boolean; alreadySubscribed?: boolean; alert?: ShopFlashSaleAlert; error?: string }> {
  const cleanEmail = (input.email || '').trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { ok: false, error: 'Merci de saisir une adresse e-mail valide.' };
  }

  const now = Date.now();
  const fallbackRecord: ShopFlashSaleAlert = {
    id: `fsa_${now}_${Math.random().toString(36).slice(2, 8)}`,
    flashSaleId: input.flashSaleId.slice(0, 128),
    flashSaleName: input.flashSaleName.slice(0, 180),
    ...(input.productId ? { productId: input.productId.slice(0, 128) } : {}),
    ...(input.productName ? { productName: input.productName.slice(0, 220) } : {}),
    ...(input.productSlug ? { productSlug: input.productSlug.slice(0, 160) } : {}),
    email: cleanEmail.slice(0, 200),
    startAt: input.startAt,
    createdAt: now,
    updatedAt: now,
  };

  let serverAlert: ShopFlashSaleAlert | undefined;
  let alreadySubscribed = false;

  try {
    const res = await fetch('/api/shop/flash-sale-alerts/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.success) {
      serverAlert = data.alert || fallbackRecord;
      alreadySubscribed = Boolean(data.alreadySubscribed);
    } else if (data?.error) {
      return { ok: false, error: data.error };
    }
  } catch {
    // Fallback to Firestore write below
  }

  const recordToPersist = serverAlert || fallbackRecord;
  try {
    await setDoc(doc(db, 'shop_flash_sale_alerts', recordToPersist.id), recordToPersist, {
      merge: true,
    });
  } catch {
    // Server JSON storage already persisted when online
  }

  return { ok: true, alreadySubscribed, alert: recordToPersist };
}

export const deleteFlashSaleAlert = (id: string) =>
  deleteCloudRecord('shop_flash_sale_alerts', '/api/shop/flash-sale-alerts', id);

export async function dispatchDueFlashSaleAlerts(): Promise<{ checked: number; sent: number }> {
  try {
    const res = await fetch('/api/shop/flash-sale-alerts/dispatch-due', { method: 'POST' });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      return { checked: Number(data.checked || 0), sent: Number(data.sent || 0) };
    }
  } catch {
    // ignore
  }
  return { checked: 0, sent: 0 };
}



