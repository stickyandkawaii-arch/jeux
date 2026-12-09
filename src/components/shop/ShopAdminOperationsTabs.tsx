import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileText,
  Flame,
  History,
  Mail,
  MessageSquare,
  Plus,
  RotateCcw,
  Save,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  Undo2,
  User,
  Users,
} from 'lucide-react';
import {
  ReturnCaseStatus,
  ShopCollectionCategory,
  ShopCompanySettings,
  ShopCustomerProfile,
  ShopEmailTemplateKey,
  ShopFlashSale,
  ShopLegalPageDoc,
  ShopLegalPageSlug,
  ShopNewsletterSubscriber,
  ShopOrder,
  ShopProduct,
  ShopReturnCase,
  ShopStoreSettings,
  ShopSupportTicket,
  SupportTicketStatus,
} from '../../types';
import {
  DEFAULT_EMAIL_TEMPLATES,
  DEFAULT_LEGAL_PAGES,
  RETURN_STATUS_META,
  SUPPORT_TICKET_REASONS,
  TICKET_STATUS_META,
  getMissingLegalFields,
  renderLegalPlaceholders,
} from '../../data/defaultLegalContent';
import { SHOP_CATEGORY_LABELS, formatPriceCents } from '../../data/defaultShopSettings';
import {
  DEFAULT_NEWSLETTER_BLOCK_COPY,
  resolveNewsletterBlockCopy,
} from './ShopNewsletterBlock';
import { formatParisDateTime, getFlashSaleStatus } from '../../utils/shopPricingEngine';
import { getEffectiveCompanySettings, sendShopTemplateEmail } from '../../utils/shopDataService';
import { sanitizeRichHtml } from '../../utils/htmlSanitizer';
import { RichTextEditor } from '../RichTextEditor';

function toDatetimeLocalValue(ms?: number): string {
  if (!ms) return '';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromDatetimeLocalValue(val: string): number {
  const parsed = new Date(val).getTime();
  return Number.isFinite(parsed) ? parsed : Date.now();
}

function downloadCsvFile(filename: string, content: string) {
  const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const TEMPLATE_VARIABLES_HINT: Record<ShopEmailTemplateKey, string[]> = {
  order_confirmation_customer: ['{prenom}', '{numero_commande}', '{total}', '{articles}', '{mode_livraison}', '{adresse}'],
  new_order_admin: ['{numero_commande}', '{prenom}', '{email_client}', '{total}', '{mode_livraison}', '{adresse}', '{articles}'],
  order_shipped_customer: ['{prenom}', '{numero_commande}', '{transporteur}', '{numero_suivi}', '{lien_suivi}', '{articles}'],
  contact_confirmation: ['{prenom}', '{reference}', '{motif}'],
  cancellation_request: ['{prenom}', '{numero_commande}', '{reference}'],
  retraction_acknowledgment: ['{prenom}', '{reference}', '{numero_commande}', '{date_heure}', '{adresse_retour}'],
  return_instructions: ['{prenom}', '{reference}', '{numero_commande}', '{adresse_retour}'],
  return_received: ['{prenom}', '{reference}', '{numero_commande}'],
  cancellation_confirmed: ['{prenom}', '{numero_commande}'],
  refund_confirmed: ['{prenom}', '{numero_commande}', '{montant_rembourse}'],
  support_reply: ['{prenom}', '{reference}', '{message_reponse}'],
};

// ============================================================================
// 1. FLASH SALES TAB
// ============================================================================
export const BVFlashSalesTab: React.FC<{
  products: ShopProduct[];
  settings: ShopStoreSettings;
  onSaveSettings: (next: ShopStoreSettings) => Promise<void> | void;
  showToast: (msg: string) => void;
}> = ({ products, settings, onSaveSettings, showToast }) => {
  const flashSales = settings.flashSales || [];
  const [name, setName] = useState('');
  const [targetType, setTargetType] = useState<'categories' | 'products'>('categories');
  const [selectedCategories, setSelectedCategories] = useState<ShopCollectionCategory[]>([
    'collections_actuelles',
  ]);
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [discountType, setDiscountType] = useState<'percent' | 'fixed_cents'>('percent');
  const [discountVal, setDiscountVal] = useState('15');
  const [startStr, setStartStr] = useState(() => toDatetimeLocalValue(Date.now()));
  const [endStr, setEndStr] = useState(() => toDatetimeLocalValue(Date.now() + 48 * 3600 * 1000));
  const [saving, setSaving] = useState(false);

  const toggleCategory = (cat: ShopCollectionCategory) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const toggleProduct = (id: string) => {
    setSelectedProductIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('Indique un nom pour la vente flash.');
      return;
    }
    const startAt = fromDatetimeLocalValue(startStr);
    const endAt = fromDatetimeLocalValue(endStr);
    if (endAt <= startAt) {
      showToast('La date de fin doit être postérieure à la date de début.');
      return;
    }
    const numericVal =
      discountType === 'percent'
        ? Math.min(90, Math.max(1, Math.round(Number(discountVal || 10))))
        : Math.max(10, Math.round(parseFloat(discountVal.replace(',', '.') || '1') * 100));

    const newSale: ShopFlashSale = {
      id: `flash_${Date.now()}`,
      name: name.trim(),
      targetType,
      categories: targetType === 'categories' ? selectedCategories : undefined,
      productIds: targetType === 'products' ? selectedProductIds : undefined,
      discountType,
      discountValue: numericVal,
      startAt,
      endAt,
      active: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    setSaving(true);
    try {
      await onSaveSettings({
        ...settings,
        flashSales: [newSale, ...flashSales],
        updatedAt: Date.now(),
      });
      setName('');
      showToast(`Vente flash « ${newSale.name} » programmée.`);
    } finally {
      setSaving(false);
    }
  };

  const updateFlashSales = async (next: ShopFlashSale[], msg: string) => {
    await onSaveSettings({ ...settings, flashSales: next, updatedAt: Date.now() });
    showToast(msg);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleCreate}
        className="lg:col-span-5 bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 space-y-4 shadow-2xs"
      >
        <div className="flex items-center gap-2">
          <Flame className="w-5 h-5 text-[#C83E4D]" />
          <h2 className="font-editorial text-xl font-bold text-[#6E3B63]">
            Programmer une vente flash
          </h2>
        </div>

        <div className="p-3 bg-purple-50 border border-purple-200 rounded-xl text-[11px] text-[#532989] leading-relaxed">
          <strong>Règle automatique :</strong> les produits portant le statut <strong>NOUVEAUTÉ</strong> actif sont automatiquement exclus des ventes flash et des promotions. Le prix barré affiché respecte le prix le plus bas des 30 derniers jours.
        </div>

        <label className="block space-y-1">
          <span className="text-xs font-semibold text-[#1E1B18]">Nom de l’opération *</span>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex : Vente Flash Week-end Papeterie"
            className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm select-text"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#1E1B18]">Type de remise</span>
            <select
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value as 'percent' | 'fixed_cents')}
              className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold"
            >
              <option value="percent">Pourcentage (%)</option>
              <option value="fixed_cents">Montant déduit (€)</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#1E1B18]">
              Valeur ({discountType === 'percent' ? '%' : '€'}) *
            </span>
            <input
              type="text"
              required
              value={discountVal}
              onChange={(e) => setDiscountVal(e.target.value)}
              className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm tabular-nums select-text"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#1E1B18]">Début (Europe/Paris)</span>
            <input
              type="datetime-local"
              value={startStr}
              onChange={(e) => setStartStr(e.target.value)}
              className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#1E1B18]">Fin (Europe/Paris)</span>
            <input
              type="datetime-local"
              value={endStr}
              onChange={(e) => setEndStr(e.target.value)}
              className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs"
            />
          </label>
        </div>

        <div className="space-y-2">
          <span className="text-xs font-semibold text-[#1E1B18]">Périmètre de la vente flash</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTargetType('categories')}
              className={`flex-1 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                targetType === 'categories'
                  ? 'bg-[#1E1B18] text-white border-[#1E1B18]'
                  : 'bg-[#FAF7F2] text-[#5C534A] border-[#D6CEC2]'
              }`}
            >
              Par collections
            </button>
            <button
              type="button"
              onClick={() => setTargetType('products')}
              className={`flex-1 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                targetType === 'products'
                  ? 'bg-[#1E1B18] text-white border-[#1E1B18]'
                  : 'bg-[#FAF7F2] text-[#5C534A] border-[#D6CEC2]'
              }`}
            >
              Produits choisis
            </button>
          </div>

          {targetType === 'categories' ? (
            <div className="space-y-1.5 pt-1">
              {(['collections_actuelles', 'anciennes_collections', 'hors_collections'] as ShopCollectionCategory[]).map(
                (cat) => (
                  <label
                    key={cat}
                    className="flex items-center gap-2 p-2 bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedCategories.includes(cat)}
                      onChange={() => toggleCategory(cat)}
                      className="rounded text-[#C83E4D]"
                    />
                    <span>{SHOP_CATEGORY_LABELS[cat].label}</span>
                  </label>
                )
              )}
            </div>
          ) : (
            <div className="max-h-48 overflow-y-auto space-y-1 p-2 bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl">
              {products.map((p) => (
                <label
                  key={p.id}
                  className="flex items-center justify-between gap-2 p-1.5 hover:bg-white rounded-lg text-xs cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2 truncate">
                    <input
                      type="checkbox"
                      checked={selectedProductIds.includes(p.id)}
                      onChange={() => toggleProduct(p.id)}
                      className="rounded text-[#C83E4D]"
                    />
                    <span className="truncate font-medium text-[#1E1B18]">{p.name}</span>
                  </span>
                  <span className="text-[11px] text-[#5C534A] shrink-0">
                    {formatPriceCents(p.priceCents)}
                  </span>
                </label>
              ))}
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full py-3 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-sm font-bold rounded-full cursor-pointer shadow-[0_3px_0_#8B2235]"
        >
          {saving ? 'Enregistrement…' : 'Activer la vente flash'}
        </button>
      </form>

      <div className="lg:col-span-7 bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 space-y-4 shadow-2xs">
        <h2 className="font-editorial text-xl font-bold text-[#1E1B18]">
          Ventes flash configurées ({flashSales.length})
        </h2>

        {flashSales.length === 0 ? (
          <p className="text-xs text-[#5C534A] py-8 text-center">
            Aucune vente flash programmée pour le moment.
          </p>
        ) : (
          <div className="divide-y divide-[#E5DDD0]">
            {flashSales.map((fs) => {
              const st = getFlashSaleStatus(fs);
              const badge =
                st === 'active'
                  ? { label: 'En cours', cls: 'bg-rose-50 text-[#C83E4D] border-rose-200' }
                  : st === 'upcoming'
                  ? { label: 'À venir', cls: 'bg-sky-50 text-sky-800 border-sky-200' }
                  : st === 'cancelled'
                  ? { label: 'Annulée', cls: 'bg-stone-100 text-stone-600 border-stone-200' }
                  : { label: 'Terminée', cls: 'bg-stone-100 text-stone-700 border-stone-200' };
              return (
                <div key={fs.id} className="py-4 flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-editorial font-bold text-base text-[#1E1B18]">
                        {fs.name}
                      </span>
                      <span className={`text-[11px] font-bold px-2 py-0.5 rounded-lg border ${badge.cls}`}>
                        {badge.label}
                      </span>
                      <span className="text-xs font-bold text-[#C83E4D]">
                        {fs.discountType === 'percent'
                          ? `−${fs.discountValue}%`
                          : `−${formatPriceCents(fs.discountValue)}`}
                      </span>
                    </div>
                    <p className="text-xs text-[#5C534A]">
                      Du {formatParisDateTime(fs.startAt)} au {formatParisDateTime(fs.endAt)}
                    </p>
                    <p className="text-[11px] text-[#5C534A]">
                      {fs.targetType === 'categories'
                        ? `Collections : ${(fs.categories || []).map((c) => SHOP_CATEGORY_LABELS[c].shortLabel).join(', ') || 'Toutes'}`
                        : `${fs.productIds?.length || 0} produit(s) ciblé(s)`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {st !== 'cancelled' && st !== 'ended' && (
                      <button
                        type="button"
                        onClick={() =>
                          updateFlashSales(
                            flashSales.map((x) =>
                              x.id === fs.id
                                ? { ...x, active: false, cancelledAt: Date.now(), updatedAt: Date.now() }
                                : x
                            ),
                            `Vente flash « ${fs.name} » annulée.`
                          )
                        }
                        className="px-3 py-1.5 text-xs font-bold bg-amber-50 text-amber-900 border border-amber-200 rounded-lg cursor-pointer"
                      >
                        Annuler
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        updateFlashSales(
                          flashSales.filter((x) => x.id !== fs.id),
                          `Vente flash « ${fs.name} » supprimée.`
                        )
                      }
                      className="p-2 text-[#8E8478] hover:text-[#C83E4D] cursor-pointer"
                      aria-label="Supprimer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 2. CUSTOMERS CRM TAB
// ============================================================================
export const BVCustomersTab: React.FC<{
  customers: ShopCustomerProfile[];
  orders: ShopOrder[];
  newsletterSubscribers: ShopNewsletterSubscriber[];
  settings: ShopStoreSettings;
  onSaveCustomer?: (c: ShopCustomerProfile) => Promise<void> | void;
  onOpenOrder: (orderId: string) => void;
  showToast: (msg: string) => void;
}> = ({ customers, orders, newsletterSubscribers, settings, onSaveCustomer, onOpenOrder, showToast }) => {
  const [search, setSearch] = useState('');
  const [selectedEmail, setSelectedEmail] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState('');

  // Merge explicit customer accounts with guest emails from orders
  const directory = useMemo(() => {
    const map = new Map<
      string,
      {
        email: string;
        profile?: ShopCustomerProfile;
        fullName: string;
        phone?: string;
        orders: ShopOrder[];
        realPaidOrders: ShopOrder[];
        realSpentCents: number;
        newsletterSub?: ShopNewsletterSubscriber;
      }
    >();

    for (const c of customers) {
      const em = (c.email || '').trim().toLowerCase();
      if (!em) continue;
      map.set(em, {
        email: em,
        profile: c,
        fullName: `${c.firstName || ''} ${c.lastName || ''}`.trim() || em,
        phone: c.phone,
        orders: [],
        realPaidOrders: [],
        realSpentCents: 0,
      });
    }

    for (const o of orders) {
      const em = (o.customer?.email || '').trim().toLowerCase();
      if (!em) continue;
      const entry = map.get(em) || {
        email: em,
        fullName: o.customer?.fullName || em,
        phone: o.customer?.phone,
        orders: [],
        realPaidOrders: [],
        realSpentCents: 0,
      };
      entry.orders.push(o);
      if (o.paymentStatus === 'PAID' && !o.isTestOrder) {
        entry.realPaidOrders.push(o);
        entry.realSpentCents += o.totalCents || 0;
      }
      if (!entry.phone && o.customer?.phone) entry.phone = o.customer.phone;
      map.set(em, entry);
    }

    for (const sub of newsletterSubscribers) {
      const em = (sub.email || '').trim().toLowerCase();
      if (!em) continue;
      const entry = map.get(em);
      if (entry) entry.newsletterSub = sub;
    }

    const q = search.trim().toLowerCase();
    return Array.from(map.values())
      .filter((e) => {
        if (!q) return true;
        return `${e.fullName} ${e.email} ${e.phone || ''}`.toLowerCase().includes(q);
      })
      .sort((a, b) => b.realSpentCents - a.realSpentCents || b.orders.length - a.orders.length);
  }, [customers, orders, newsletterSubscribers, search]);

  const activeEntry = useMemo(
    () => directory.find((d) => d.email === selectedEmail) || null,
    [directory, selectedEmail]
  );

  const handleSelect = (email: string) => {
    setSelectedEmail(email);
    const found = directory.find((d) => d.email === email);
    setNotesDraft(found?.profile?.adminNotes || '');
  };

  const handleSaveNotes = async () => {
    if (!activeEntry || !onSaveCustomer) return;
    const now = Date.now();
    const parts = activeEntry.fullName.split(' ');
    const base: ShopCustomerProfile = activeEntry.profile || {
      id: `cust_${activeEntry.email.replace(/[^a-z0-9]/gi, '_')}`,
      firstName: parts[0] || activeEntry.fullName,
      lastName: parts.slice(1).join(' '),
      email: activeEntry.email,
      phone: activeEntry.phone,
      newsletterSubscribed: activeEntry.newsletterSub?.status === 'subscribed',
      createdAt: now,
      updatedAt: now,
    };
    await onSaveCustomer({ ...base, adminNotes: notesDraft.trim(), updatedAt: now });
    showToast('Notes client enregistrées.');
  };

  const handleExportCustomers = () => {
    const header = 'EMAIL;NOM;TELEPHONE;COMMANDES_REELLES;TOTAL_REEL_EUR;NEWSLETTER';
    const rows = directory.map((d) =>
      [
        d.email,
        `"${d.fullName.replace(/"/g, '""')}"`,
        d.phone || '',
        d.realPaidOrders.length,
        (d.realSpentCents / 100).toFixed(2).replace('.', ','),
        d.newsletterSub?.status === 'subscribed' || d.profile?.newsletterSubscribed ? 'OUI' : 'NON',
      ].join(';')
    );
    downloadCsvFile(`clients-sticky-kawaii-${new Date().toISOString().slice(0, 10)}.csv`, [header, ...rows].join('\n'));
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="w-4 h-4 text-[#8E8478] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher un client par nom, e-mail, téléphone..."
            className="w-full pl-9 pr-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
          />
        </div>
        <button
          type="button"
          onClick={handleExportCustomers}
          disabled={directory.length === 0}
          className="px-4 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Exporter CSV ({directory.length})</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white border border-[#E5DDD0] rounded-[24px] divide-y divide-[#E5DDD0] overflow-hidden shadow-2xs">
          {directory.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#5C534A]">
              <Users className="w-7 h-7 text-[#8E8478] mx-auto mb-2" />
              Aucun client enregistré pour l’instant.
            </div>
          ) : (
            directory.map((d) => (
              <button
                key={d.email}
                type="button"
                onClick={() => handleSelect(d.email)}
                className={`w-full p-4 text-left transition-colors cursor-pointer space-y-1 ${
                  selectedEmail === d.email ? 'bg-[#FFF7F5]' : 'hover:bg-[#FAF7F2]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-[#1E1B18] truncate">{d.fullName}</span>
                  <span className="font-editorial font-bold text-sm text-[#C83E4D] tabular-nums">
                    {formatPriceCents(d.realSpentCents)}
                  </span>
                </div>
                <p className="text-xs text-[#5C534A] truncate">{d.email}</p>
                <p className="text-[11px] text-[#8E8478]">
                  {d.realPaidOrders.length} commande(s) réelle(s)
                  {d.newsletterSub?.status === 'subscribed' || d.profile?.newsletterSubscribed
                    ? ' · Inscrit newsletter'
                    : ''}
                </p>
              </button>
            ))
          )}
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E5DDD0] rounded-[24px] p-6 shadow-2xs">
          {!activeEntry ? (
            <div className="py-12 text-center text-xs text-[#5C534A] space-y-2">
              <User className="w-8 h-8 text-[#8E8478] mx-auto" />
              <p>Sélectionne un client dans la liste pour consulter sa fiche complète.</p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5DDD0] pb-4">
                <div>
                  <h3 className="font-editorial text-xl font-bold text-[#1E1B18]">
                    {activeEntry.fullName}
                  </h3>
                  <p className="text-xs text-[#5C534A] select-text">
                    {activeEntry.email}
                    {activeEntry.phone ? ` · ${activeEntry.phone}` : ''}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-semibold text-[#5C534A]">Total réel encaissé</p>
                  <p className="font-editorial text-xl font-bold text-[#C83E4D] tabular-nums">
                    {formatPriceCents(activeEntry.realSpentCents)}
                  </p>
                </div>
              </div>

              {/* Personalized promo codes */}
              {(() => {
                const assigned = (settings.promoCodes || []).filter(
                  (p) => p.assignedCustomerEmail?.trim().toLowerCase() === activeEntry.email
                );
                if (assigned.length === 0) return null;
                return (
                  <div className="p-3.5 bg-purple-50 border border-purple-200 rounded-2xl text-xs space-y-1">
                    <p className="font-bold text-[#532989]">Codes promo personnels attribués</p>
                    <div className="flex flex-wrap gap-2">
                      {assigned.map((p) => (
                        <span
                          key={p.id}
                          className="font-postal-mono font-bold bg-white px-2.5 py-1 rounded-lg border border-purple-200 text-[#1E1B18]"
                        >
                          {p.code} ({p.discountType === 'percent' ? `-${p.value}%` : `-${formatPriceCents(p.value)}`})
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Orders list — detail opens ONLY when clicking the order number */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-[#1E1B18]">
                  Historique des commandes ({activeEntry.orders.length}) — clique sur le numéro pour ouvrir
                </h4>
                {activeEntry.orders.length === 0 ? (
                  <p className="text-xs text-[#5C534A]">Aucune commande associée.</p>
                ) : (
                  <div className="divide-y divide-[#E5DDD0] border border-[#E5DDD0] rounded-2xl overflow-hidden">
                    {activeEntry.orders.map((ord) => (
                      <div key={ord.id} className="p-3 bg-[#FAF7F2] flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={() => onOpenOrder(ord.id)}
                            className="font-postal-mono font-bold text-[#C83E4D] hover:underline cursor-pointer"
                          >
                            {ord.orderNumber}
                          </button>
                          {ord.isTestOrder && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900">
                              TEST
                            </span>
                          )}
                          <span className="text-[#5C534A]">
                            {new Date(ord.createdAt).toLocaleDateString('fr-FR')}
                          </span>
                        </div>
                        <span className="font-bold text-[#1E1B18] tabular-nums">
                          {formatPriceCents(ord.totalCents, ord.currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Admin Notes */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-[#1E1B18]">
                  Notes privées atelier (jamais visibles par le client)
                </label>
                <textarea
                  rows={3}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Préférences, geste commercial, historique SAV..."
                  className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
                />
                <button
                  type="button"
                  onClick={handleSaveNotes}
                  className="px-4 py-2 bg-[#1E1B18] hover:bg-[#3A342E] text-white text-xs font-bold rounded-full cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Enregistrer la note client</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 3. SUPPORT TICKETS (SAV) TAB
// ============================================================================
export const BVSupportTicketsTab: React.FC<{
  tickets: ShopSupportTicket[];
  settings: ShopStoreSettings;
  onSaveTicket?: (t: ShopSupportTicket) => Promise<void> | void;
  onDeleteTicket?: (id: string) => Promise<void> | void;
  showToast: (msg: string) => void;
}> = ({ tickets, settings, onSaveTicket, onDeleteTicket, showToast }) => {
  const [statusFilter, setStatusFilter] = useState<'all' | SupportTicketStatus>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(
    () =>
      [...tickets]
        .sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt))
        .filter((t) => statusFilter === 'all' || t.status === statusFilter),
    [tickets, statusFilter]
  );

  const activeTicket = useMemo(
    () => tickets.find((t) => t.id === selectedId) || null,
    [tickets, selectedId]
  );

  const handleSelectTicket = (t: ShopSupportTicket) => {
    setSelectedId(t.id);
    setNotesDraft(t.internalNotes || '');
    setReplyText('');
    setConfirmDeleteId(null);
  };

  const handleStatusChange = async (nextStatus: SupportTicketStatus) => {
    if (!activeTicket || !onSaveTicket) return;
    await onSaveTicket({ ...activeTicket, status: nextStatus, updatedAt: Date.now() });
    showToast(`Statut mis à jour : ${TICKET_STATUS_META[nextStatus]?.label || nextStatus}`);
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || !onSaveTicket || !replyText.trim()) return;
    setSendingReply(true);
    try {
      const emailRes = await sendShopTemplateEmail({
        settings,
        templateKey: 'support_reply',
        to: activeTicket.customerEmail,
        variables: {
          prenom: activeTicket.customerName.split(' ')[0] || activeTicket.customerName,
          reference: activeTicket.reference,
          message_reponse: replyText.trim(),
        },
      });
      const newReply = {
        id: `rep_${Date.now()}`,
        author: 'Sticky & Kawaii',
        isAdmin: true,
        body: replyText.trim(),
        createdAt: Date.now(),
        emailSent: emailRes.sent,
      };
      await onSaveTicket({
        ...activeTicket,
        status: 'en_attente_client',
        replies: [...(activeTicket.replies || []), newReply],
        internalNotes: notesDraft.trim() || undefined,
        updatedAt: Date.now(),
      });
      setReplyText('');
      showToast(
        emailRes.sent
          ? 'Réponse enregistrée et envoyée par e-mail au client.'
          : 'Réponse enregistrée dans le ticket (configure Brevo/SMTP pour l’envoi e-mail automatique).'
      );
    } finally {
      setSendingReply(false);
    }
  };

  const getReasonLabel = (reasonId: string) =>
    SUPPORT_TICKET_REASONS.find((r) => r.id === reasonId)?.label || reasonId;

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-4 shadow-2xs flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
            statusFilter === 'all' ? 'bg-[#1E1B18] text-white' : 'bg-[#FAF7F2] text-[#5C534A]'
          }`}
        >
          Toutes ({tickets.length})
        </button>
        {(Object.keys(TICKET_STATUS_META) as SupportTicketStatus[]).map((st) => {
          const count = tickets.filter((t) => t.status === st).length;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                statusFilter === st ? 'bg-[#1E1B18] text-white' : 'bg-[#FAF7F2] text-[#5C534A]'
              }`}
            >
              {TICKET_STATUS_META[st].label} ({count})
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white border border-[#E5DDD0] rounded-[24px] divide-y divide-[#E5DDD0] overflow-hidden shadow-2xs">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#5C534A]">
              <MessageSquare className="w-7 h-7 text-[#8E8478] mx-auto mb-2" />
              Aucune demande client dans ce filtre.
            </div>
          ) : (
            filtered.map((t) => {
              const meta = TICKET_STATUS_META[t.status] || TICKET_STATUS_META.nouvelle_demande;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleSelectTicket(t)}
                  className={`w-full p-4 text-left transition-colors cursor-pointer space-y-1.5 ${
                    selectedId === t.id ? 'bg-[#FFF7F5]' : 'hover:bg-[#FAF7F2]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-postal-mono text-xs font-bold text-[#1E1B18]">
                      {t.reference}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border ${meta.colorClass}`}>
                      {meta.label}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-[#1E1B18] truncate">{getReasonLabel(t.reason)}</p>
                  <p className="text-[11px] text-[#5C534A] truncate">
                    {t.customerName} ({t.customerEmail})
                    {t.orderNumber ? ` · Cmd ${t.orderNumber}` : ''}
                  </p>
                </button>
              );
            })
          )}
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E5DDD0] rounded-[24px] p-6 shadow-2xs">
          {!activeTicket ? (
            <div className="py-12 text-center text-xs text-[#5C534A]">
              Sélectionne une demande client pour lire le message et y répondre.
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5DDD0] pb-4">
                <div>
                  <p className="font-postal-mono text-xs font-bold text-[#C83E4D]">
                    {activeTicket.reference} · {getReasonLabel(activeTicket.reason)}
                  </p>
                  <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">
                    {activeTicket.subject}
                  </h3>
                  <p className="text-xs text-[#5C534A] select-text">
                    {activeTicket.customerName} — {activeTicket.customerEmail}
                    {activeTicket.orderNumber ? ` · Commande ${activeTicket.orderNumber}` : ''}
                  </p>
                </div>
                <select
                  value={activeTicket.status}
                  onChange={(e) => handleStatusChange(e.target.value as SupportTicketStatus)}
                  className="px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-bold"
                >
                  {(Object.keys(TICKET_STATUS_META) as SupportTicketStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {TICKET_STATUS_META[st].label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl text-xs text-[#1E1B18] whitespace-pre-wrap leading-relaxed select-text">
                {activeTicket.message}
              </div>

              {activeTicket.attachments && activeTicket.attachments.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#1E1B18]">Pièces jointes ({activeTicket.attachments.length})</p>
                  <div className="flex flex-wrap gap-2">
                    {activeTicket.attachments.map((att, idx) => (
                      <a
                        key={idx}
                        href={att.dataUrl}
                        download={att.name}
                        className="px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#532989] hover:underline inline-flex items-center gap-1.5"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>{att.name}</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {activeTicket.replies && activeTicket.replies.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#1E1B18]">Historique des réponses</p>
                  {activeTicket.replies.map((r) => (
                    <div key={r.id} className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-2xl text-xs space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-[#21463A] font-semibold">
                        <span>{r.author}</span>
                        <span>{new Date(r.createdAt).toLocaleString('fr-FR')}</span>
                      </div>
                      <p className="text-[#1E1B18] whitespace-pre-wrap">{r.body}</p>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleSendReply} className="space-y-3 pt-2 border-t border-[#E5DDD0]">
                <label className="block space-y-1">
                  <span className="text-xs font-bold text-[#1E1B18]">Répondre au client (envoi e-mail automatique)</span>
                  <textarea
                    rows={4}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Écris ta réponse ici..."
                    className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#5C534A]">Notes internes atelier</span>
                  <input
                    type="text"
                    value={notesDraft}
                    onChange={(e) => setNotesDraft(e.target.value)}
                    className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
                  />
                </label>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  {onDeleteTicket && (
                    confirmDeleteId === activeTicket.id ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await onDeleteTicket(activeTicket.id);
                            setSelectedId(null);
                            showToast('Ticket supprimé.');
                          }}
                          className="px-3 py-1.5 bg-[#C83E4D] text-white text-xs font-bold rounded-lg cursor-pointer"
                        >
                          Confirmer la suppression
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-3 py-1.5 text-xs font-semibold text-[#5C534A] cursor-pointer"
                        >
                          Annuler
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(activeTicket.id)}
                        className="text-xs font-semibold text-[#8E8478] hover:text-[#C83E4D] cursor-pointer inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Supprimer ce ticket</span>
                      </button>
                    )
                  )}

                  <button
                    type="submit"
                    disabled={sendingReply || !replyText.trim()}
                    className="px-5 py-2.5 bg-[#C83E4D] hover:bg-[#A9313F] disabled:opacity-50 text-white text-xs font-bold rounded-full cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{sendingReply ? 'Envoi…' : 'Envoyer la réponse'}</span>
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 4. RETURNS, RETRACTIONS & CANCELLATIONS TAB
// ============================================================================
export const BVReturnsTab: React.FC<{
  returnCases: ShopReturnCase[];
  orders: ShopOrder[];
  settings: ShopStoreSettings;
  onSaveReturnCase?: (rc: ShopReturnCase) => Promise<void> | void;
  onOpenOrderRefund: (orderId: string) => void;
  showToast: (msg: string) => void;
}> = ({ returnCases, orders, settings, onSaveReturnCase, onOpenOrderRefund, showToast }) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const company = getEffectiveCompanySettings(settings);

  const sorted = useMemo(
    () => [...returnCases].sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt)),
    [returnCases]
  );

  const activeCase = useMemo(
    () => returnCases.find((r) => r.id === selectedId) || null,
    [returnCases, selectedId]
  );

  const linkedOrder = useMemo(() => {
    if (!activeCase) return null;
    return (
      orders.find(
        (o) =>
          (activeCase.orderId && o.id === activeCase.orderId) ||
          o.orderNumber.toUpperCase() === activeCase.orderNumber.toUpperCase()
      ) || null
    );
  }, [activeCase, orders]);

  const updateCaseStatus = async (rc: ShopReturnCase, nextStatus: ReturnCaseStatus, note: string) => {
    if (!onSaveReturnCase) return;
    await onSaveReturnCase({
      ...rc,
      status: nextStatus,
      history: [...(rc.history || []), { status: nextStatus, note, at: Date.now(), by: 'Admin BV' }],
      updatedAt: Date.now(),
    });
    showToast(`Dossier ${rc.reference} : ${RETURN_STATUS_META[nextStatus]?.label || nextStatus}`);
  };

  const triggerReturnEmail = async (
    rc: ShopReturnCase,
    templateKey: 'return_instructions' | 'return_received' | 'cancellation_confirmed',
    nextStatus: ReturnCaseStatus
  ) => {
    const res = await sendShopTemplateEmail({
      settings,
      templateKey,
      to: rc.customerEmail,
      variables: {
        prenom: rc.customerName.split(' ')[0] || rc.customerName,
        reference: rc.reference,
        numero_commande: rc.orderNumber,
        adresse_retour: company.returnAddress || '[Adresse de retour à compléter dans le BV]',
      },
      isTest: Boolean(linkedOrder?.isTestOrder),
    });
    await updateCaseStatus(
      rc,
      nextStatus,
      `E-mail (${templateKey}) ${res.sent ? 'envoyé' : 'préparé'}`
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-5 bg-white border border-[#E5DDD0] rounded-[24px] divide-y divide-[#E5DDD0] overflow-hidden shadow-2xs">
        {sorted.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#5C534A]">
            <Undo2 className="w-7 h-7 text-[#8E8478] mx-auto mb-2" />
            Aucun dossier d’annulation, de rétractation ou de retour.
          </div>
        ) : (
          sorted.map((rc) => {
            const meta = RETURN_STATUS_META[rc.status] || RETURN_STATUS_META.nouvelle_demande;
            const daysLeft = rc.legalRefundDeadlineAt
              ? Math.ceil((rc.legalRefundDeadlineAt - Date.now()) / (24 * 3600 * 1000))
              : null;
            return (
              <button
                key={rc.id}
                type="button"
                onClick={() => setSelectedId(rc.id)}
                className={`w-full p-4 text-left transition-colors cursor-pointer space-y-1.5 ${
                  selectedId === rc.id ? 'bg-[#FFF7F5]' : 'hover:bg-[#FAF7F2]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-postal-mono text-xs font-bold text-[#1E1B18]">
                    {rc.reference} · {rc.orderNumber}
                  </span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border ${meta.colorClass}`}>
                    {meta.label}
                  </span>
                </div>
                <p className="text-xs font-semibold text-[#1E1B18]">{rc.customerName}</p>
                <p className="text-[11px] text-[#5C534A] flex items-center justify-between">
                  <span>
                    {rc.caseType === 'retraction'
                      ? 'Rétractation 14j'
                      : rc.caseType === 'cancellation'
                      ? 'Annulation avant envoi'
                      : 'Retour / SAV'}
                  </span>
                  {daysLeft !== null && rc.status !== 'remboursement_effectue' && rc.status !== 'dossier_cloture' && (
                    <span className={`font-bold ${daysLeft <= 3 ? 'text-[#C83E4D]' : 'text-amber-800'}`}>
                      Échéance légale : {daysLeft > 0 ? `${daysLeft}j` : 'dépassée'}
                    </span>
                  )}
                </p>
              </button>
            );
          })
        )}
      </div>

      <div className="lg:col-span-7 bg-white border border-[#E5DDD0] rounded-[24px] p-6 shadow-2xs">
        {!activeCase ? (
          <div className="py-12 text-center text-xs text-[#5C534A]">
            Sélectionne un dossier à gauche pour le traiter et déclencher les e-mails ou le remboursement SumUp.
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5DDD0] pb-4">
              <div>
                <p className="font-postal-mono text-xs font-bold text-[#C83E4D]">
                  {activeCase.reference} · Commande {activeCase.orderNumber}
                </p>
                <h3 className="font-editorial text-xl font-bold text-[#1E1B18]">
                  {activeCase.customerName}
                </h3>
                <p className="text-xs text-[#5C534A] select-text">{activeCase.customerEmail}</p>
              </div>
              <select
                value={activeCase.status}
                onChange={(e) =>
                  updateCaseStatus(activeCase, e.target.value as ReturnCaseStatus, 'Changement de statut manuel')
                }
                className="px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-bold"
              >
                {(Object.keys(RETURN_STATUS_META) as ReturnCaseStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {RETURN_STATUS_META[st].label}
                  </option>
                ))}
              </select>
            </div>

            {activeCase.comment && (
              <div className="p-3.5 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl text-xs text-[#1E1B18]">
                <span className="font-bold block mb-1">Commentaire du client :</span>
                {activeCase.comment}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  triggerReturnEmail(activeCase, 'return_instructions', 'instructions_retour_envoyees')
                }
                className="px-3.5 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Mail className="w-3.5 h-3.5 text-[#532989]" />
                <span>Envoyer instructions retour</span>
              </button>
              <button
                type="button"
                onClick={() => triggerReturnEmail(activeCase, 'return_received', 'retour_recu')}
                className="px-3.5 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-[#21463A]" />
                <span>Marquer retour reçu + e-mail</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  triggerReturnEmail(activeCase, 'cancellation_confirmed', 'commande_annulee')
                }
                className="px-3.5 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Mail className="w-3.5 h-3.5 text-[#C83E4D]" />
                <span>Confirmer annulation + e-mail</span>
              </button>
              {linkedOrder && (
                <button
                  type="button"
                  onClick={() => onOpenOrderRefund(linkedOrder.id)}
                  className="px-4 py-2 bg-[#C83E4D] hover:bg-[#A9313F] text-white rounded-xl text-xs font-bold cursor-pointer"
                >
                  Rembourser via SumUp ({linkedOrder.orderNumber})
                </button>
              )}
            </div>

            {activeCase.history && activeCase.history.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-[#E5DDD0]">
                <p className="text-xs font-bold text-[#1E1B18]">Journal horodaté du dossier</p>
                {activeCase.history.map((h, i) => (
                  <p key={i} className="text-[11px] text-[#5C534A]">
                    <span className="font-semibold text-[#1E1B18]">
                      {new Date(h.at).toLocaleString('fr-FR')}
                    </span>{' '}
                    — {h.note} ({RETURN_STATUS_META[h.status]?.label || h.status})
                  </p>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 5. NEWSLETTER & BREVO EXPORT TAB
// ============================================================================
export const BVNewsletterTab: React.FC<{
  subscribers: ShopNewsletterSubscriber[];
  settings?: ShopStoreSettings;
  onSaveSubscriber?: (sub: ShopNewsletterSubscriber) => Promise<void> | void;
  onSaveSettings?: (next: ShopStoreSettings) => Promise<void> | void;
  showToast: (msg: string) => void;
}> = ({ subscribers, settings, onSaveSubscriber, onSaveSettings, showToast }) => {
  const [filter, setFilter] = useState<'all' | 'subscribed' | 'unsubscribed'>('all');
  const [search, setSearch] = useState('');
  const [copyDraft, setCopyDraft] = useState(() => resolveNewsletterBlockCopy(settings));
  const [savingCopy, setSavingCopy] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...subscribers]
      .sort((a, b) => (b.consentedAt || 0) - (a.consentedAt || 0))
      .filter((s) => {
        if (filter !== 'all' && s.status !== filter) return false;
        if (q && !`${s.email} ${s.firstName || ''}`.toLowerCase().includes(q)) return false;
        return true;
      });
  }, [subscribers, filter, search]);

  const handleSaveNewsletterCopy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings || !onSaveSettings) return;
    setSavingCopy(true);
    try {
      const nextBlock = {
        eyebrow: copyDraft.eyebrow.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.eyebrow,
        title: copyDraft.title.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.title,
        description: copyDraft.description.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.description,
        buttonLabel: copyDraft.buttonLabel.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.buttonLabel,
        consentLabel: copyDraft.consentLabel.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.consentLabel,
      };
      const { newsletterBlock: _ignoredTopLevel, ...restSettings } = settings;
      await onSaveSettings({
        ...restSettings,
        companySettings: {
          ...(settings.companySettings || ({} as any)),
          newsletterBlock: nextBlock,
        } as any,
        updatedAt: Date.now(),
      });
      showToast('Texte du bloc newsletter enregistré.');
    } finally {
      setSavingCopy(false);
    }
  };

  const handleExportBrevoCsv = () => {
    const header = 'EMAIL;PRENOM;STATUT;SOURCE;DATE_CONSENTEMENT;PREUVE_CONSENTEMENT';
    const rows = filtered.map((s) =>
      [
        s.email,
        `"${(s.firstName || '').replace(/"/g, '""')}"`,
        s.status,
        s.source,
        new Date(s.consentedAt).toISOString(),
        `"${(s.consentText || '').replace(/"/g, '""')}"`,
      ].join(';')
    );
    downloadCsvFile(
      `newsletter-brevo-sticky-kawaii-${new Date().toISOString().slice(0, 10)}.csv`,
      [header, ...rows].join('\n')
    );
    showToast('Export CSV Brevo téléchargé.');
  };

  return (
    <div className="space-y-6">
      {settings && onSaveSettings && (
        <form
          onSubmit={handleSaveNewsletterCopy}
          className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 shadow-2xs space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-editorial text-xl font-bold text-[#21463A]">
                Texte du bloc Newsletter (boutique &amp; fiches produits)
              </h2>
              <p className="text-xs text-[#5C534A]">
                Modifie librement le texte affiché dans l’encart d’inscription en bas de toutes les pages boutique et produits.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCopyDraft({ ...DEFAULT_NEWSLETTER_BLOCK_COPY })}
              className="px-3 py-1.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] hover:bg-white text-xs font-semibold text-[#5C534A] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Réinitialiser</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <label className="block space-y-1">
              <span className="text-xs font-bold text-[#1E1B18]">Sur-titre</span>
              <input
                type="text"
                value={copyDraft.eyebrow}
                onChange={(e) => setCopyDraft((p) => ({ ...p, eyebrow: e.target.value }))}
                className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs sm:text-sm select-text"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-[#1E1B18]">Texte du bouton</span>
              <input
                type="text"
                value={copyDraft.buttonLabel}
                onChange={(e) => setCopyDraft((p) => ({ ...p, buttonLabel: e.target.value }))}
                className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs sm:text-sm select-text"
              />
            </label>
            <label className="block space-y-1 md:col-span-2">
              <span className="text-xs font-bold text-[#1E1B18]">Titre principal</span>
              <input
                type="text"
                value={copyDraft.title}
                onChange={(e) => setCopyDraft((p) => ({ ...p, title: e.target.value }))}
                className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm font-semibold select-text"
              />
            </label>
            <label className="block space-y-1 md:col-span-2">
              <span className="text-xs font-bold text-[#1E1B18]">Description</span>
              <textarea
                rows={2}
                value={copyDraft.description}
                onChange={(e) => setCopyDraft((p) => ({ ...p, description: e.target.value }))}
                className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs sm:text-sm select-text"
              />
            </label>
            <label className="block space-y-1 md:col-span-2">
              <span className="text-xs font-bold text-[#1E1B18]">Texte de la case de consentement RGPD</span>
              <input
                type="text"
                value={copyDraft.consentLabel}
                onChange={(e) => setCopyDraft((p) => ({ ...p, consentLabel: e.target.value }))}
                className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
              />
            </label>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingCopy}
              className="px-5 py-2.5 bg-[#21463A] hover:bg-[#18352C] disabled:opacity-60 text-white rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingCopy ? 'Enregistrement…' : 'Enregistrer le texte du bloc'}</span>
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 shadow-2xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-editorial text-xl font-bold text-[#21463A]">
              Abonnés Newsletter &amp; Export Brevo
            </h2>
            <p className="text-xs text-[#5C534A]">
              {subscribers.filter((s) => s.status === 'subscribed').length} inscrit(s) actif(s) ·{' '}
              {subscribers.filter((s) => s.status === 'unsubscribed').length} désinscrit(s). Les désinscriptions ne sont jamais réinscrites automatiquement.
            </p>
          </div>
        <button
          type="button"
          onClick={handleExportBrevoCsv}
          disabled={filtered.length === 0}
          className="px-4 py-2 bg-[#1E1B18] hover:bg-[#3A342E] disabled:opacity-50 text-white rounded-full text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Exporter CSV Brevo ({filtered.length})</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filtrer par e-mail ou prénom..."
          className="flex-1 min-w-[200px] max-w-xs px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
        />
        {(['all', 'subscribed', 'unsubscribed'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilter(st)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
              filter === st ? 'bg-[#1E1B18] text-white' : 'bg-[#FAF7F2] text-[#5C534A]'
            }`}
          >
            {st === 'all' ? 'Tous' : st === 'subscribed' ? 'Inscrits' : 'Désinscrits'}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <p className="text-xs text-[#5C534A] py-8 text-center">Aucun contact newsletter.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E5DDD0] text-[#5C534A]">
                <th className="py-2 pr-3 font-semibold">E-mail</th>
                <th className="py-2 px-3 font-semibold">Prénom</th>
                <th className="py-2 px-3 font-semibold">Statut</th>
                <th className="py-2 px-3 font-semibold">Source &amp; Consentement</th>
                <th className="py-2 pl-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5DDD0]">
              {filtered.map((s) => (
                <tr key={s.id}>
                  <td className="py-3 pr-3 font-semibold text-[#1E1B18] select-text">{s.email}</td>
                  <td className="py-3 px-3 text-[#5C534A]">{s.firstName || '—'}</td>
                  <td className="py-3 px-3">
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-lg border ${
                        s.status === 'subscribed'
                          ? 'bg-emerald-50 text-[#21463A] border-emerald-200'
                          : 'bg-stone-100 text-stone-600 border-stone-200'
                      }`}
                    >
                      {s.status === 'subscribed' ? 'Inscrit' : 'Désinscrit'}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-[11px] text-[#5C534A]">
                    {s.source} · {new Date(s.consentedAt).toLocaleString('fr-FR')}
                  </td>
                  <td className="py-3 pl-3 text-right">
                    {s.status === 'subscribed' && onSaveSubscriber && (
                      <button
                        type="button"
                        onClick={async () => {
                          await onSaveSubscriber({
                            ...s,
                            status: 'unsubscribed',
                            unsubscribedAt: Date.now(),
                            updatedAt: Date.now(),
                          });
                          showToast(`${s.email} désinscrit de la newsletter.`);
                        }}
                        className="text-xs font-semibold text-[#C83E4D] hover:underline cursor-pointer"
                      >
                        Désinscrire
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      </div>
    </div>
  );
};

// ============================================================================
// 6. LEGAL PAGES, COMPANY SETTINGS & AUTOMATIC EMAILS EDITOR TAB
// ============================================================================
export const BVLegalAndEmailsTab: React.FC<{
  settings: ShopStoreSettings;
  onSaveSettings: (next: ShopStoreSettings) => Promise<void> | void;
  showToast: (msg: string) => void;
}> = ({ settings, onSaveSettings, showToast }) => {
  const [subTab, setSubTab] = useState<'emails' | 'company' | 'legal_pages'>('emails');

  const [companyDraft, setCompanyDraft] = useState<ShopCompanySettings>(() =>
    getEffectiveCompanySettings(settings)
  );
  const [legalPagesDraft, setLegalPagesDraft] = useState<Record<ShopLegalPageSlug, ShopLegalPageDoc>>(
    () => ({
      ...DEFAULT_LEGAL_PAGES,
      ...(settings.legalPages || {}),
    })
  );
  const [selectedSlug, setSelectedSlug] = useState<ShopLegalPageSlug>('mentions-legales');
  const [previewLegal, setPreviewLegal] = useState(false);

  const [selectedEmailKey, setSelectedEmailKey] = useState<ShopEmailTemplateKey>(
    'order_shipped_customer'
  );
  const [testEmailTo, setTestEmailTo] = useState(
    () => getEffectiveCompanySettings(settings).adminNotificationEmail || 'stickyandkawaii@gmail.com'
  );
  const [sendingTest, setSendingTest] = useState(false);
  const [saving, setSaving] = useState(false);

  const missingLegalFields = useMemo(() => getMissingLegalFields(companyDraft), [companyDraft]);

  const currentTemplate =
    companyDraft.emailTemplates[selectedEmailKey] || DEFAULT_EMAIL_TEMPLATES[selectedEmailKey];
  const currentLegalDoc = legalPagesDraft[selectedSlug] || DEFAULT_LEGAL_PAGES[selectedSlug];

  const handleSaveCompanyAndEmails = async () => {
    setSaving(true);
    try {
      await onSaveSettings({
        ...settings,
        companySettings: { ...companyDraft, updatedAt: Date.now() },
        legalPages: legalPagesDraft,
        updatedAt: Date.now(),
      });
      showToast('Paramètres entreprise, e-mails automatiques et pages légales enregistrés.');
    } finally {
      setSaving(false);
    }
  };

  const handlePublishLegalPage = async () => {
    const now = Date.now();
    const doc = currentLegalDoc;
    const nextVersions = doc.publishedHtml
      ? [
          {
            version: doc.version,
            html: doc.publishedHtml,
            savedAt: doc.publishedAt || doc.updatedAt || now,
            note: `Version ${doc.version}`,
          },
          ...(doc.versions || []),
        ].slice(0, 15)
      : doc.versions || [];

    const updatedDoc: ShopLegalPageDoc = {
      ...doc,
      status: 'published',
      publishedHtml: doc.draftHtml,
      version: (doc.version || 1) + (doc.status === 'published' ? 1 : 0),
      publishedAt: now,
      updatedAt: now,
      versions: nextVersions,
    };
    const nextLegalPages = { ...legalPagesDraft, [selectedSlug]: updatedDoc };
    setLegalPagesDraft(nextLegalPages);
    setSaving(true);
    try {
      await onSaveSettings({
        ...settings,
        companySettings: { ...companyDraft, updatedAt: now },
        legalPages: nextLegalPages,
        updatedAt: now,
      });
      showToast(`Page « ${doc.title} » publiée (v${updatedDoc.version}).`);
    } finally {
      setSaving(false);
    }
  };

  const handleSendTestEmail = async () => {
    if (!testEmailTo.trim()) {
      showToast('Indique une adresse e-mail de test.');
      return;
    }
    setSendingTest(true);
    try {
      const res = await sendShopTemplateEmail({
        settings: { ...settings, companySettings: companyDraft },
        templateKey: selectedEmailKey,
        to: testEmailTo.trim(),
        variables: {
          prenom: 'Camille',
          nom_client: 'Camille Exemple',
          email_client: testEmailTo.trim(),
          numero_commande: 'SK-TEST-2026-001',
          total: '18,90 €',
          montant_total: '18,90 €',
          articles: '- Planche de stickers Jardin d’Hiver × 2 — 15,00 €',
          liste_articles: '- Planche de stickers Jardin d’Hiver × 2 — 15,00 €',
          mode_livraison: 'Lettre suivie France',
          adresse: '12 rue des Créations, 62000 Arras (FR)',
          adresse_livraison: '12 rue des Créations, 62000 Arras (FR)',
          transporteur: 'La Poste · Lettre suivie',
          numero_suivi: '1L00493829103',
          lien_suivi: 'https://www.laposte.fr/outils/suivre-vos-envois?code=1L00493829103',
          reference: 'SAV-2026-001',
          motif: 'Question concernant un produit',
          date_heure: formatParisDateTime(Date.now()),
          adresse_retour: companyDraft.returnAddress || '[Adresse de retour à compléter]',
          montant_rembourse: '18,90 €',
          message_reponse: 'Coucou ! Ton colis est bien pris en charge et arrive très vite.',
        },
        isTest: true,
      });
      showToast(
        res.sent
          ? `E-mail test envoyé à ${testEmailTo.trim()} (${res.provider || 'serveur'}).`
          : `Test préparé (envoi réel non configuré sur le serveur : ${res.error || 'ajoute BREVO_API_KEY dans Cloudflare'}).`
      );
    } finally {
      setSendingTest(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation */}
      <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSubTab('emails')}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 ${
              subTab === 'emails' ? 'bg-[#1E1B18] text-white' : 'bg-[#FAF7F2] text-[#5C534A]'
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            <span>E-mails automatiques (11 modèles)</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('company')}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 ${
              subTab === 'company' ? 'bg-[#1E1B18] text-white' : 'bg-[#FAF7F2] text-[#5C534A]'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Informations légales &amp; Entreprise</span>
            {missingLegalFields.length > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-[#C83E4D] text-white text-[10px]">
                {missingLegalFields.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('legal_pages')}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 ${
              subTab === 'legal_pages' ? 'bg-[#1E1B18] text-white' : 'bg-[#FAF7F2] text-[#5C534A]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Pages légales (5 pages)</span>
          </button>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={handleSaveCompanyAndEmails}
          className="px-5 py-2 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-bold rounded-full cursor-pointer inline-flex items-center gap-1.5"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{saving ? 'Enregistrement…' : 'Tout enregistrer'}</span>
        </button>
      </div>

      {/* SUB-TAB A: AUTOMATIC EMAIL TEMPLATES */}
      {subTab === 'emails' && (
        <div className="space-y-5">
          {/* Admin notification email */}
          <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 shadow-2xs flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <label className="flex-1 space-y-1">
              <span className="text-xs font-bold text-[#1E1B18]">
                Adresse e-mail administrateur recevant les alertes de nouvelles commandes *
              </span>
              <input
                type="email"
                value={companyDraft.adminNotificationEmail || ''}
                onChange={(e) =>
                  setCompanyDraft((p) => ({ ...p, adminNotificationEmail: e.target.value }))
                }
                placeholder="stickyandkawaii@gmail.com"
                className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm select-text"
              />
            </label>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveCompanyAndEmails}
              className="px-5 py-2.5 bg-[#1E1B18] hover:bg-[#3A342E] text-white text-xs font-bold rounded-full cursor-pointer shrink-0"
            >
              Enregistrer l’e-mail admin
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Template selector */}
            <div className="lg:col-span-4 bg-white border border-[#E5DDD0] rounded-[24px] divide-y divide-[#E5DDD0] overflow-hidden shadow-2xs">
              {(Object.keys(DEFAULT_EMAIL_TEMPLATES) as ShopEmailTemplateKey[]).map((key) => {
                const tpl = companyDraft.emailTemplates[key] || DEFAULT_EMAIL_TEMPLATES[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedEmailKey(key)}
                    className={`w-full p-3.5 text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                      selectedEmailKey === key ? 'bg-[#FFF7F5]' : 'hover:bg-[#FAF7F2]'
                    }`}
                  >
                    <span className="text-xs font-bold text-[#1E1B18] leading-snug">{tpl.label}</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0 ${
                        tpl.enabled !== false
                          ? 'bg-emerald-50 text-[#21463A]'
                          : 'bg-stone-100 text-stone-500'
                      }`}
                    >
                      {tpl.enabled !== false ? 'Actif' : 'Pause'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Template editor */}
            <div className="lg:col-span-8 bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 space-y-4 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DDD0] pb-3">
                <div>
                  <h3 className="font-editorial text-lg font-bold text-[#6E3B63]">
                    {currentTemplate.label}
                  </h3>
                  <p className="text-[11px] text-[#5C534A]">
                    Personnalise l’objet et le texte envoyés automatiquement. Clique sur une variable pour l’insérer.
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-bold text-[#1E1B18] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={currentTemplate.enabled !== false}
                    onChange={(e) =>
                      setCompanyDraft((p) => ({
                        ...p,
                        emailTemplates: {
                          ...p.emailTemplates,
                          [selectedEmailKey]: { ...currentTemplate, enabled: e.target.checked },
                        },
                      }))
                    }
                    className="rounded text-[#C83E4D]"
                  />
                  <span>Envoi automatique actif</span>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-bold text-[#1E1B18]">Objet de l’e-mail</span>
                <input
                  type="text"
                  value={currentTemplate.subject}
                  onChange={(e) =>
                    setCompanyDraft((p) => ({
                      ...p,
                      emailTemplates: {
                        ...p.emailTemplates,
                        [selectedEmailKey]: { ...currentTemplate, subject: e.target.value },
                      },
                    }))
                  }
                  className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm select-text"
                />
              </label>

              <div className="space-y-1.5">
                <span className="text-[11px] font-bold text-[#5C534A]">
                  Variables disponibles (clique pour insérer dans le corps) :
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(TEMPLATE_VARIABLES_HINT[selectedEmailKey] || []).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() =>
                        setCompanyDraft((p) => ({
                          ...p,
                          emailTemplates: {
                            ...p.emailTemplates,
                            [selectedEmailKey]: {
                              ...currentTemplate,
                              body: `${currentTemplate.body}${currentTemplate.body.endsWith(' ') ? '' : ' '}${v}`,
                            },
                          },
                        }))
                      }
                      className="px-2 py-1 bg-purple-50 hover:bg-purple-100 border border-purple-200 text-[#532989] rounded-lg text-[11px] font-postal-mono font-bold cursor-pointer"
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-bold text-[#1E1B18]">Contenu du message</span>
                <textarea
                  rows={12}
                  value={currentTemplate.body}
                  onChange={(e) =>
                    setCompanyDraft((p) => ({
                      ...p,
                      emailTemplates: {
                        ...p.emailTemplates,
                        [selectedEmailKey]: { ...currentTemplate, body: e.target.value },
                      },
                    }))
                  }
                  className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-mono leading-relaxed select-text"
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E5DDD0]">
                <button
                  type="button"
                  onClick={() => {
                    setCompanyDraft((p) => ({
                      ...p,
                      emailTemplates: {
                        ...p.emailTemplates,
                        [selectedEmailKey]: { ...DEFAULT_EMAIL_TEMPLATES[selectedEmailKey] },
                      },
                    }));
                    showToast('Modèle remis à sa version par défaut (pense à enregistrer).');
                  }}
                  className="text-xs font-semibold text-[#5C534A] hover:text-[#1E1B18] inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Réinitialiser ce modèle</span>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="email"
                    value={testEmailTo}
                    onChange={(e) => setTestEmailTo(e.target.value)}
                    placeholder="Destinataire test"
                    className="px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
                  />
                  <button
                    type="button"
                    disabled={sendingTest}
                    onClick={handleSendTestEmail}
                    className="px-3.5 py-1.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5 text-[#532989]" />
                    <span>{sendingTest ? 'Envoi…' : 'Envoyer un test'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSaveCompanyAndEmails}
                    className="px-5 py-2 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-bold rounded-full cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Enregistrer</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB B: COMPANY INFO */}
      {subTab === 'company' && (
        <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-7 space-y-5 shadow-2xs">
          {missingLegalFields.length > 0 && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-950 space-y-1.5">
              <p className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-700" />
                <span>Mentions obligatoires à compléter avant mise en production ({missingLegalFields.length}) :</span>
              </p>
              <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
                {missingLegalFields.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {(
              [
                ['brandName', 'Nom commercial'],
                ['legalName', 'Nom légal / titulaire *'],
                ['legalForm', 'Forme juridique * (ex: Entrepreneur individuel)'],
                ['siret', 'SIRET'],
                ['siren', 'SIREN'],
                ['registrationInfo', 'Immatriculation (RNE / RM / RCS)'],
                ['vatRegime', 'Régime TVA * (ex: TVA non applicable, art. 293 B du CGI)'],
                ['vatNumber', 'N° TVA intracommunautaire (si assujetti)'],
                ['publicationDirector', 'Directeur / Directrice de publication *'],
                ['contactEmail', 'E-mail de contact officiel *'],
                ['adminNotificationEmail', 'E-mail alertes nouvelles commandes *'],
                ['phone', 'Téléphone (optionnel)'],
                ['hostName', 'Nom de l’hébergeur * (ex: Cloudflare, Inc.)'],
                ['hostAddress', 'Adresse de l’hébergeur *'],
                ['hostContact', 'Contact hébergeur'],
                ['mediatorName', 'Médiateur de la consommation (nom) *'],
                ['mediatorAddress', 'Adresse du médiateur'],
                ['mediatorWebsite', 'Site web du médiateur'],
              ] as Array<[keyof ShopCompanySettings, string]>
            ).map(([field, label]) => (
              <label key={field} className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">{label}</span>
                <input
                  type="text"
                  value={String(companyDraft[field] || '')}
                  onChange={(e) =>
                    setCompanyDraft((p) => ({ ...p, [field]: e.target.value }))
                  }
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
                />
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">Adresse professionnelle complète *</span>
              <textarea
                rows={2}
                value={companyDraft.businessAddress}
                onChange={(e) => setCompanyDraft((p) => ({ ...p, businessAddress: e.target.value }))}
                className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">Adresse de retour des colis *</span>
              <textarea
                rows={2}
                value={companyDraft.returnAddress}
                onChange={(e) => setCompanyDraft((p) => ({ ...p, returnAddress: e.target.value }))}
                className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
              />
            </label>
          </div>
        </div>
      )}

      {/* SUB-TAB C: LEGAL PAGES EDITOR */}
      {subTab === 'legal_pages' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-3 bg-white border border-[#E5DDD0] rounded-[24px] divide-y divide-[#E5DDD0] overflow-hidden shadow-2xs">
            {(Object.keys(DEFAULT_LEGAL_PAGES) as ShopLegalPageSlug[]).map((slug) => {
              const doc = legalPagesDraft[slug] || DEFAULT_LEGAL_PAGES[slug];
              return (
                <button
                  key={slug}
                  type="button"
                  onClick={() => setSelectedSlug(slug)}
                  className={`w-full p-3.5 text-left transition-colors cursor-pointer space-y-1 ${
                    selectedSlug === slug ? 'bg-[#FFF7F5]' : 'hover:bg-[#FAF7F2]'
                  }`}
                >
                  <p className="text-xs font-bold text-[#1E1B18]">{doc.title}</p>
                  <span
                    className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-md ${
                      doc.status === 'published'
                        ? 'bg-emerald-50 text-[#21463A]'
                        : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    {doc.status === 'published' ? `Publiée · v${doc.version}` : 'Brouillon à valider'}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-9 bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 space-y-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DDD0] pb-3">
              <div>
                <h3 className="font-editorial text-xl font-bold text-[#6E3B63]">
                  {currentLegalDoc.title}
                </h3>
                <p className="text-xs text-[#5C534A]">
                  Les balises {'{{legalName}}'}, {'{{businessAddress}}'}, {'{{shippingRulesTable}}'}, etc. sont remplacées automatiquement par tes informations entreprise.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewLegal((v) => !v)}
                  className="px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{previewLegal ? 'Retour éditeur' : 'Aperçu client'}</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handlePublishLegalPage}
                  className="px-4 py-2 bg-[#21463A] hover:bg-[#19352C] text-white rounded-full text-xs font-bold cursor-pointer"
                >
                  Publier cette page
                </button>
              </div>
            </div>

            {previewLegal ? (
              <div
                className="prose prose-sm max-w-none p-5 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl text-[#1E1B18]"
                dangerouslySetInnerHTML={{
                  __html: sanitizeRichHtml(
                    renderLegalPlaceholders(
                      currentLegalDoc.draftHtml,
                      companyDraft,
                      settings.shippingRules,
                      settings.freeShippingGlobalThresholdCents
                    )
                  ),
                }}
              />
            ) : (
              <RichTextEditor
                value={currentLegalDoc.draftHtml}
                onChange={(html) =>
                  setLegalPagesDraft((p) => ({
                    ...p,
                    [selectedSlug]: { ...currentLegalDoc, draftHtml: html, updatedAt: Date.now() },
                  }))
                }
                minHeightClass="min-h-[340px]"
              />
            )}

            {currentLegalDoc.versions && currentLegalDoc.versions.length > 0 && (
              <div className="pt-3 border-t border-[#E5DDD0] space-y-2">
                <p className="text-xs font-bold text-[#1E1B18] inline-flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5" />
                  <span>Historique des versions publiées ({currentLegalDoc.versions.length})</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {currentLegalDoc.versions.map((v) => (
                    <button
                      key={`${v.version}-${v.savedAt}`}
                      type="button"
                      onClick={() => {
                        setLegalPagesDraft((p) => ({
                          ...p,
                          [selectedSlug]: { ...currentLegalDoc, draftHtml: v.html, updatedAt: Date.now() },
                        }));
                        showToast(`Version v${v.version} restaurée dans le brouillon.`);
                      }}
                      className="px-3 py-1.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                    >
                      <Clock className="w-3 h-3" />
                      <span>
                        Restaurer v{v.version} ({new Date(v.savedAt).toLocaleDateString('fr-FR')})
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
