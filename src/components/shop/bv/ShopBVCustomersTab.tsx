import React, { useMemo, useState } from 'react';
import {
  Download,
  Mail,
  MapPin,
  Package,
  Search,
  ShoppingCart,
  Tag,
  User,
  X,
  Save,
} from 'lucide-react';
import {
  ShopCartRecord,
  ShopCustomerProfile,
  ShopNewsletterSubscriber,
  ShopOrder,
  ShopPromoCode,
  ShopReminderLog,
} from '../../../types';
import { ORDER_STATUS_META, formatPriceCents } from '../../../data/defaultShopSettings';

export interface UnifiedCustomerRow {
  emailKey: string;
  email: string;
  fullName: string;
  phone?: string;
  city?: string;
  countryCode?: string;
  hasAccount: boolean;
  newsletterSubscribed: boolean;
  cartReminderOptIn: boolean;
  realOrders: ShopOrder[];
  testOrdersCount: number;
  realOrdersCount: number;
  totalSpentCents: number;
  lastOrderAt?: number;
  activeOrAbandonedCarts: ShopCartRecord[];
  reminderLogs: ShopReminderLog[];
  assignedPromos: ShopPromoCode[];
  profile?: ShopCustomerProfile;
}

interface ShopBVCustomersTabProps {
  customers: ShopCustomerProfile[];
  orders: ShopOrder[];
  carts: ShopCartRecord[];
  newsletterSubs: ShopNewsletterSubscriber[];
  reminderLogs: ShopReminderLog[];
  promoCodes: ShopPromoCode[];
  currency?: string;
  focusedEmail?: string | null;
  onSaveCustomerNotes: (email: string, notes: string) => Promise<void> | void;
  onOpenOrderInBV?: (orderNumber: string) => void;
}

export const ShopBVCustomersTab: React.FC<ShopBVCustomersTabProps> = ({
  customers,
  orders,
  carts,
  newsletterSubs,
  reminderLogs,
  promoCodes,
  currency = 'EUR',
  focusedEmail,
  onSaveCustomerNotes,
  onOpenOrderInBV,
}) => {
  const [search, setSearch] = useState('');
  const [filterSegment, setFilterSegment] = useState<'all' | 'buyers' | 'repeat' | 'account' | 'newsletter'>('all');
  const [selectedEmail, setSelectedEmail] = useState<string | null>(
    focusedEmail ? focusedEmail.toLowerCase() : null
  );
  const [notesDraft, setNotesDraft] = useState('');
  const [notesSavedMsg, setNotesSavedMsg] = useState<string | null>(null);

  const unifiedRows = useMemo<UnifiedCustomerRow[]>(() => {
    const map = new Map<string, UnifiedCustomerRow>();

    const getOrCreate = (rawEmail: string): UnifiedCustomerRow | null => {
      const clean = (rawEmail || '').trim().toLowerCase();
      if (!clean || !clean.includes('@')) return null;
      let existing = map.get(clean);
      if (!existing) {
        existing = {
          emailKey: clean,
          email: clean,
          fullName: '',
          hasAccount: false,
          newsletterSubscribed: false,
          cartReminderOptIn: false,
          realOrders: [],
          testOrdersCount: 0,
          realOrdersCount: 0,
          totalSpentCents: 0,
          activeOrAbandonedCarts: [],
          reminderLogs: [],
          assignedPromos: [],
        };
        map.set(clean, existing);
      }
      return existing;
    };

    customers.forEach((c) => {
      const row = getOrCreate(c.email);
      if (!row) return;
      row.profile = c;
      row.hasAccount = true;
      row.fullName = row.fullName || c.fullName || `${c.firstName || ''} ${c.lastName || ''}`.trim();
      row.phone = row.phone || c.phone;
      row.newsletterSubscribed = Boolean(c.newsletterOptIn || c.marketingOptIn);
      row.cartReminderOptIn = Boolean(c.abandonedCartEmailOptIn || c.cartReminderOptIn);
      const addr = (c.savedAddresses || c.addresses || [])[0];
      if (addr) {
        row.city = row.city || addr.city;
        row.countryCode = row.countryCode || addr.countryCode;
      }
    });

    orders.forEach((ord) => {
      const row = getOrCreate(ord.customer?.email || '');
      if (!row) return;
      row.fullName = row.fullName || ord.customer?.fullName || '';
      row.phone = row.phone || ord.customer?.phone;
      row.city = row.city || ord.customer?.city;
      row.countryCode = row.countryCode || ord.customer?.countryCode;

      if (ord.isTestOrder) {
        row.testOrdersCount += 1;
      } else if (ord.paymentStatus === 'PAID') {
        row.realOrders.push(ord);
        row.realOrdersCount += 1;
        row.totalSpentCents += ord.totalCents || 0;
        if (!row.lastOrderAt || ord.createdAt > row.lastOrderAt) {
          row.lastOrderAt = ord.createdAt;
        }
      }
    });

    newsletterSubs.forEach((sub) => {
      const row = getOrCreate(sub.email);
      if (!row) return;
      row.fullName = row.fullName || `${sub.firstName || ''} ${sub.lastName || ''}`.trim();
      if (sub.subscribed ?? sub.status === 'subscribed') row.newsletterSubscribed = true;
    });

    carts.forEach((cart) => {
      const row = getOrCreate(cart.customerEmail || '');
      if (!row) return;
      row.fullName =
        row.fullName ||
        cart.customerName ||
        [cart.customerFirstName, cart.customerLastName].filter(Boolean).join(' ').trim();
      row.activeOrAbandonedCarts.push(cart);
      if (cart.reminderConsent ?? cart.marketingOptIn ?? cart.marketingEmailAllowed) {
        row.cartReminderOptIn = true;
      }
    });

    reminderLogs.forEach((log) => {
      const row = getOrCreate(log.customerEmail || log.recipientEmail);
      if (!row) return;
      row.reminderLogs.push(log);
    });

    map.forEach((row) => {
      row.assignedPromos = promoCodes.filter(
        (pc) =>
          Array.isArray(pc.assignedCustomerEmails) &&
          pc.assignedCustomerEmails.some((em) => em.trim().toLowerCase() === row.emailKey)
      );
      row.realOrders.sort((a, b) => b.createdAt - a.createdAt);
    });

    return Array.from(map.values()).sort(
      (a, b) => b.totalSpentCents - a.totalSpentCents || b.realOrdersCount - a.realOrdersCount
    );
  }, [customers, orders, carts, newsletterSubs, reminderLogs, promoCodes]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return unifiedRows.filter((row) => {
      if (filterSegment === 'buyers' && row.realOrdersCount === 0) return false;
      if (filterSegment === 'repeat' && row.realOrdersCount < 2) return false;
      if (filterSegment === 'account' && !row.hasAccount) return false;
      if (filterSegment === 'newsletter' && !row.newsletterSubscribed) return false;
      if (q) {
        const hay = `${row.email} ${row.fullName} ${row.city || ''} ${row.phone || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [unifiedRows, search, filterSegment]);

  const selectedCustomer = useMemo(
    () => (selectedEmail ? unifiedRows.find((r) => r.emailKey === selectedEmail) || null : null),
    [selectedEmail, unifiedRows]
  );

  const openCustomerDrawer = (row: UnifiedCustomerRow) => {
    setSelectedEmail(row.emailKey);
    setNotesDraft(row.profile?.adminNotes || '');
    setNotesSavedMsg(null);
  };

  const handleExportCsv = () => {
    const header = 'EMAIL;NOM;VILLE;PAYS;COMPTE;NEWSLETTER;COMMANDES_REELLES;TOTAL_DEPENSE_EUR;DERNIERE_COMMANDE';
    const lines = filtered.map((r) =>
      [
        r.email,
        (r.fullName || '').replace(/;/g, ' '),
        (r.city || '').replace(/;/g, ' '),
        r.countryCode || '',
        r.hasAccount ? 'OUI' : 'NON',
        r.newsletterSubscribed ? 'OUI' : 'NON',
        r.realOrdersCount,
        (r.totalSpentCents / 100).toFixed(2).replace('.', ','),
        r.lastOrderAt ? new Date(r.lastOrderAt).toLocaleDateString('fr-FR') : '',
      ].join(';')
    );
    const blob = new Blob(['\uFEFF' + [header, ...lines].join('\r\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clients-sticky-kawaii-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Header & Filters */}
      <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-editorial text-xl font-bold text-[#1E1B18] inline-flex items-center gap-2">
              <User className="w-5 h-5 text-[#532989]" />
              <span>Base Clients unifiée ({unifiedRows.length})</span>
            </h2>
            <p className="text-xs text-[#5C534A]">
              Regroupe comptes inscrits, acheteurs réels (hors commandes test), paniers identifiés et abonnés newsletter sans doublon d’e-mail.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-4 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18] cursor-pointer inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exporter CSV</span>
          </button>
        </div>

        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: `Tous (${unifiedRows.length})` },
                { id: 'buyers', label: 'Acheteurs réels' },
                { id: 'repeat', label: 'Récurrents (2+)' },
                { id: 'account', label: 'Comptes créés' },
                { id: 'newsletter', label: 'Abonnés Newsletter' },
              ] as const
            ).map((seg) => (
              <button
                key={seg.id}
                type="button"
                onClick={() => setFilterSegment(seg.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                  filterSegment === seg.id
                    ? 'bg-[#1E1B18] text-white border-[#1E1B18]'
                    : 'bg-[#FAF7F2] text-[#5C534A] border-[#E5DDD0]'
                }`}
              >
                {seg.label}
              </button>
            ))}
          </div>

          <div className="relative min-w-[230px]">
            <Search className="w-4 h-4 text-[#8E8478] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Nom, e-mail, ville..."
              className="w-full pl-9 pr-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs"
            />
          </div>
        </div>
      </div>

      {/* Customers Table */}
      <div className="bg-white border border-[#E5DDD0] rounded-[24px] overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF7F2] border-b border-[#E5DDD0] text-[#5C534A] font-semibold">
              <tr>
                <th className="py-3 px-4">Client</th>
                <th className="py-3 px-4">Statuts</th>
                <th className="py-3 px-4">Commandes réelles</th>
                <th className="py-3 px-4">CA réel généré</th>
                <th className="py-3 px-4">Dernière commande</th>
                <th className="py-3 px-4 text-right">Détails</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5DDD0]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#5C534A]">
                    Aucun client trouvé pour ces critères.
                  </td>
                </tr>
              ) : (
                filtered.map((row) => (
                  <tr key={row.emailKey} className="hover:bg-[#FAF7F2]/60">
                    <td className="py-3 px-4">
                      <p className="font-bold text-[#1E1B18]">{row.fullName || 'Visiteur'}</p>
                      <p className="text-[#5C534A] select-all">{row.email}</p>
                      {row.city && (
                        <p className="text-[11px] text-[#8E8478]">
                          {row.city} {row.countryCode ? `(${row.countryCode})` : ''}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1">
                        {row.hasAccount && (
                          <span className="px-2 py-0.5 rounded-md bg-purple-50 text-[#532989] border border-purple-200 font-semibold text-[10px]">
                            Compte
                          </span>
                        )}
                        {row.newsletterSubscribed && (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-[#21463A] border border-emerald-200 font-semibold text-[10px]">
                            Newsletter
                          </span>
                        )}
                        {row.realOrdersCount >= 2 && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-200 font-semibold text-[10px]">
                            Fidèle
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 tabular-nums font-semibold">
                      {row.realOrdersCount}
                      {row.testOrdersCount > 0 && (
                        <span className="ml-1 text-[10px] text-[#8E8478]">
                          (+{row.testOrdersCount} test)
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-bold text-[#1E1B18] tabular-nums">
                      {formatPriceCents(row.totalSpentCents, currency)}
                    </td>
                    <td className="py-3 px-4 text-[#5C534A]">
                      {row.lastOrderAt ? new Date(row.lastOrderAt).toLocaleDateString('fr-FR') : '—'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openCustomerDrawer(row)}
                        className="px-3 py-1.5 bg-[#1E1B18] hover:bg-[#C83E4D] text-white rounded-xl font-semibold cursor-pointer"
                      >
                        Ouvrir fiche
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Customer Slide-over / Modal Detail Drawer */}
      {selectedCustomer && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[75] bg-black/45 backdrop-blur-xs flex justify-end"
          onClick={() => setSelectedEmail(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-2xl h-full overflow-y-auto p-6 space-y-6 shadow-2xl border-l border-[#E5DDD0]"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#E5DDD0] pb-4">
              <div>
                <p className="text-xs font-bold text-[#C83E4D] uppercase tracking-wider">Fiche Client</p>
                <h3 className="font-editorial text-2xl font-bold text-[#6E3B63]">
                  {selectedCustomer.fullName || selectedCustomer.email}
                </h3>
                <p className="text-xs text-[#5C534A] select-all">{selectedCustomer.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEmail(null)}
                className="p-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFEAE1] cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* KPIs */}
            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="p-3 bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl">
                <span className="text-[#5C534A] block">Commandes réelles</span>
                <strong className="text-lg font-bold text-[#1E1B18] tabular-nums">
                  {selectedCustomer.realOrdersCount}
                </strong>
              </div>
              <div className="p-3 bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl">
                <span className="text-[#5C534A] block">CA total réel</span>
                <strong className="text-lg font-bold text-[#C83E4D] tabular-nums">
                  {formatPriceCents(selectedCustomer.totalSpentCents, currency)}
                </strong>
              </div>
              <div className="p-3 bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl">
                <span className="text-[#5C534A] block">Consentements</span>
                <strong className="text-xs font-bold text-[#21463A]">
                  {selectedCustomer.newsletterSubscribed ? 'Newsletter OK' : 'Pas de newsletter'}
                </strong>
              </div>
            </div>

            {/* Saved Addresses */}
            {selectedCustomer.profile?.savedAddresses &&
              selectedCustomer.profile.savedAddresses.length > 0 && (
                <div className="space-y-2 text-xs">
                  <h4 className="font-bold text-[#1E1B18] inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#C83E4D]" />
                    <span>Adresses enregistrées</span>
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedCustomer.profile.savedAddresses.map((a) => (
                      <div key={a.id} className="p-3 bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl">
                        <p className="font-bold">{a.label}</p>
                        <p>{a.fullName}</p>
                        <p>{a.addressLine1}</p>
                        <p>
                          {a.postalCode} {a.city} ({a.countryCode})
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            {/* Orders */}
            <div className="space-y-2 text-xs">
              <h4 className="font-bold text-[#1E1B18] inline-flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-[#C83E4D]" />
                <span>Historique des commandes payées ({selectedCustomer.realOrders.length})</span>
              </h4>
              {selectedCustomer.realOrders.length === 0 ? (
                <p className="text-[#5C534A]">Aucune commande payée réelle.</p>
              ) : (
                <div className="space-y-2">
                  {selectedCustomer.realOrders.map((ord) => {
                    const meta = ORDER_STATUS_META[ord.fulfillmentStatus] || ORDER_STATUS_META.paid_to_prepare;
                    return (
                      <div
                        key={ord.id}
                        className="p-3 bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl flex items-center justify-between gap-2"
                      >
                        <div>
                          <p className="font-postal-mono font-bold text-[#1E1B18]">{ord.orderNumber}</p>
                          <p className="text-[#5C534A]">
                            {new Date(ord.createdAt).toLocaleDateString('fr-FR')} · {ord.items.length} article(s)
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${meta.badgeClass}`}>
                            {meta.label}
                          </span>
                          <span className="font-bold tabular-nums">
                            {formatPriceCents(ord.totalCents, ord.currency)}
                          </span>
                          {onOpenOrderInBV && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedEmail(null);
                                onOpenOrderInBV(ord.orderNumber);
                              }}
                              className="text-[#C83E4D] font-bold hover:underline cursor-pointer"
                            >
                              Voir
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Assigned Nominal Promos & Abandoned Carts & Logs */}
            {selectedCustomer.assignedPromos.length > 0 && (
              <div className="space-y-1.5 text-xs">
                <h4 className="font-bold text-[#1E1B18] inline-flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-[#532989]" />
                  <span>Codes promo nominatifs attribués</span>
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {selectedCustomer.assignedPromos.map((pc) => (
                    <span
                      key={pc.code}
                      className="px-2.5 py-1 bg-purple-50 border border-purple-200 rounded-lg font-postal-mono font-bold text-[#532989]"
                    >
                      {pc.code} ({pc.type === 'percent' ? `-${pc.value}%` : `-${(pc.value / 100).toFixed(2)}€`})
                    </span>
                  ))}
                </div>
              </div>
            )}

            {selectedCustomer.activeOrAbandonedCarts.length > 0 && (
              <div className="space-y-1.5 text-xs">
                <h4 className="font-bold text-[#1E1B18] inline-flex items-center gap-1.5">
                  <ShoppingCart className="w-3.5 h-3.5 text-amber-700" />
                  <span>Paniers enregistrés ({selectedCustomer.activeOrAbandonedCarts.length})</span>
                </h4>
                {selectedCustomer.activeOrAbandonedCarts.map((c) => (
                  <div key={c.id} className="p-2.5 bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl flex justify-between">
                    <span>
                      Statut : <strong>{c.status}</strong> · Étape : {c.stage}
                    </span>
                    <span className="font-bold tabular-nums">{formatPriceCents(c.subtotalCents, currency)}</span>
                  </div>
                ))}
              </div>
            )}

            {selectedCustomer.reminderLogs.length > 0 && (
              <div className="space-y-1.5 text-xs">
                <h4 className="font-bold text-[#1E1B18] inline-flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#21463A]" />
                  <span>Relances e-mail ({selectedCustomer.reminderLogs.length})</span>
                </h4>
                {selectedCustomer.reminderLogs.map((log) => (
                  <div key={log.id} className="p-2.5 bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl flex justify-between">
                    <span className="truncate">{log.subject}</span>
                    <span className="font-semibold shrink-0 ml-2">
                      {new Date(log.createdAt).toLocaleDateString('fr-FR')} ({log.status})
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Admin Internal Notes */}
            <div className="space-y-2 text-xs pt-3 border-t border-[#E5DDD0]">
              <h4 className="font-bold text-[#1E1B18]">Notes internes admin (privées)</h4>
              {notesSavedMsg && (
                <p className="text-[#21463A] font-semibold">{notesSavedMsg}</p>
              )}
              <textarea
                rows={3}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                placeholder="Préférences client, petit mot personnalisé, remarque SAV..."
                className="w-full p-3 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
              />
              <button
                type="button"
                onClick={async () => {
                  await onSaveCustomerNotes(selectedCustomer.emailKey, notesDraft);
                  setNotesSavedMsg('Note interne enregistrée.');
                }}
                className="px-4 py-2 bg-[#1E1B18] hover:bg-[#C83E4D] text-white text-xs font-bold rounded-full cursor-pointer inline-flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Sauvegarder la note</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
