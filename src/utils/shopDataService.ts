import {
  ShopCompanySettings,
  ShopCustomerProfile,
  ShopEmailTemplateKey,
  ShopNewsletterSubscriber,
  ShopOrder,
  ShopReturnCase,
  ShopStoreSettings,
  ShopSupportTicket,
} from '../types';
import {
  collection,
  db,
  deleteDoc,
  deserializeFromFirestore,
  doc,
  getDocs,
  setDoc,
} from '../firebase';
import {
  DEFAULT_COMPANY_SETTINGS,
  DEFAULT_EMAIL_TEMPLATES,
  renderEmailTemplate,
} from '../data/defaultLegalContent';

const LS_KEYS = {
  customers: 'sk_shop_customers_v1',
  newsletter: 'sk_shop_newsletter_v1',
  tickets: 'sk_shop_tickets_v1',
  returns: 'sk_shop_returns_v1',
};

function readLocal<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocal<T>(key: string, list: T[]) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {
    // ignore quota error
  }
}

async function fetchCollectionWithFallback<T extends { id: string }>(
  fsCollection: string,
  apiUrl: string,
  apiListKey: string,
  lsKey: string
): Promise<T[]> {
  const byId = new Map<string, T>();
  for (const item of readLocal<T>(lsKey)) {
    if (item?.id) byId.set(item.id, item);
  }
  try {
    const res = await fetch(apiUrl);
    if (res.ok) {
      const data = await res.json();
      const arr = data?.[apiListKey];
      if (Array.isArray(arr)) {
        arr.forEach((it: T) => {
          if (it?.id) byId.set(it.id, it);
        });
      }
    }
  } catch {
    // API fallback optional
  }
  try {
    const snap = await getDocs(collection(db, fsCollection));
    snap.forEach((d) => {
      const val = deserializeFromFirestore(d.data()) as T;
      if (val && (val.id || d.id)) {
        byId.set(val.id || d.id, { ...val, id: val.id || d.id });
      }
    });
  } catch {
    // Non-admin or offline: keep API/local data
  }
  const merged = Array.from(byId.values());
  writeLocal(lsKey, merged);
  return merged;
}

async function upsertRecord<T extends { id: string }>(
  fsCollection: string,
  apiUrl: string,
  apiItemKey: string,
  lsKey: string,
  item: T
): Promise<void> {
  const existing = readLocal<T>(lsKey);
  const next = existing.some((x) => x.id === item.id)
    ? existing.map((x) => (x.id === item.id ? item : x))
    : [item, ...existing];
  writeLocal(lsKey, next);

  await Promise.allSettled([
    setDoc(doc(db, fsCollection, item.id), item, { merge: true }),
    fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ [apiItemKey]: item }),
    }),
  ]);
}

async function deleteRecord(
  fsCollection: string,
  apiUrl: string,
  lsKey: string,
  id: string
): Promise<void> {
  const existing = readLocal<{ id: string }>(lsKey);
  writeLocal(
    lsKey,
    existing.filter((x) => x.id !== id)
  );
  await Promise.allSettled([
    deleteDoc(doc(db, fsCollection, id)),
    fetch(`${apiUrl}/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  ]);
}

export const loadShopCustomers = () =>
  fetchCollectionWithFallback<ShopCustomerProfile>(
    'shop_customers',
    '/api/shop/customers',
    'customers',
    LS_KEYS.customers
  );

export const saveShopCustomer = (customer: ShopCustomerProfile) =>
  upsertRecord('shop_customers', '/api/shop/customers', 'customer', LS_KEYS.customers, customer);

export const loadShopNewsletter = () =>
  fetchCollectionWithFallback<ShopNewsletterSubscriber>(
    'shop_newsletter',
    '/api/shop/newsletter',
    'subscribers',
    LS_KEYS.newsletter
  );

export const saveShopNewsletterSubscriber = async (sub: ShopNewsletterSubscriber) => {
  await upsertRecord('shop_newsletter', '/api/shop/newsletter', 'subscriber', LS_KEYS.newsletter, sub);
  try {
    await fetch('/api/shop/newsletter-sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: sub.email,
        firstName: sub.firstName || '',
        unsubscribed: sub.status === 'unsubscribed',
      }),
    });
  } catch {
    // non-blocking Brevo sync
  }
};

export const loadShopTickets = () =>
  fetchCollectionWithFallback<ShopSupportTicket>(
    'shop_support_tickets',
    '/api/shop/tickets',
    'tickets',
    LS_KEYS.tickets
  );

export const saveShopTicket = (ticket: ShopSupportTicket) =>
  upsertRecord('shop_support_tickets', '/api/shop/tickets', 'ticket', LS_KEYS.tickets, ticket);

export const deleteShopTicket = (id: string) =>
  deleteRecord('shop_support_tickets', '/api/shop/tickets', LS_KEYS.tickets, id);

export const loadShopReturnCases = () =>
  fetchCollectionWithFallback<ShopReturnCase>(
    'shop_return_cases',
    '/api/shop/returns',
    'returns',
    LS_KEYS.returns
  );

export const saveShopReturnCase = (rc: ShopReturnCase) =>
  upsertRecord('shop_return_cases', '/api/shop/returns', 'returnCase', LS_KEYS.returns, rc);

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
}): Promise<{ sent: boolean; provider?: string; error?: string }> {
  const company = getEffectiveCompanySettings(params.settings);
  const tpl = company.emailTemplates?.[params.templateKey] || DEFAULT_EMAIL_TEMPLATES[params.templateKey];
  if (!tpl || tpl.enabled === false) {
    return { sent: false, provider: 'disabled' };
  }
  const rendered = renderEmailTemplate(tpl, params.variables, Boolean(params.isTest));
  try {
    const res = await fetch('/api/shop/send-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: params.to,
        subject: rendered.subject,
        text: rendered.text,
        replyTo: params.replyTo || company.contactEmail || undefined,
      }),
    });
    const data = await res.json().catch(() => ({}));
    return {
      sent: Boolean(data?.sent),
      provider: data?.provider,
      error: data?.error,
    };
  } catch (err: any) {
    return { sent: false, error: err?.message || 'Erreur réseau' };
  }
}

export function buildOrderEmailVariables(order: ShopOrder, extra?: Record<string, string>): Record<string, string> {
  const fmt = (cents: number) => `${(cents / 100).toFixed(2).replace('.', ',')} €`;
  const itemsList = (order.items || [])
    .map(
      (it) =>
        `- ${it.name}${it.variantLabel ? ` (${it.variantLabel})` : ''} × ${it.quantity} — ${fmt(it.lineTotalCents)}`
    )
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
    lien_suivi: order.trackingUrl || 'https://stickyandkawaii.eu/#suivi-commande',
    ...(extra || {}),
  };
}
