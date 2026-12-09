import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  FileText,
  LogOut,
  Mail,
  Package,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Truck,
  User,
} from 'lucide-react';
import {
  ShopCustomerProfile,
  ShopLegalPageSlug,
  ShopNewsletterSubscriber,
  ShopOrder,
  ShopReturnCase,
  ShopStoreSettings,
} from '../../types';
import { OfficialShopHeader } from '../OfficialShopHeader';
import { Footer } from '../Footer';
import { ScrollToTopButton } from '../ScrollToTopButton';
import {
  CHRISTMAS_PAGE_BG,
  FestivePineGarland,
  HollySprigCorner,
} from '../common/ChristmasThemeDecor';
import {
  DEFAULT_LEGAL_PAGES,
  getMissingLegalFields,
  renderLegalPlaceholders,
} from '../../data/defaultLegalContent';
import { sanitizeRichHtml } from '../../utils/htmlSanitizer';
import { formatPriceCents } from '../../data/defaultShopSettings';
import { computeFrench14DayDeadline, formatParisDateTime } from '../../utils/shopPricingEngine';
import {
  getEffectiveCompanySettings,
  sendShopTemplateEmail,
} from '../../utils/shopDataService';
import {
  auth,
  createUserWithEmailAndPassword,
  firebaseSignOut,
  googleProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from '../../firebase';

interface SharedNavProps {
  currentUserEmail: string;
  isSubscriber: boolean;
  onSwitchToHome: () => void;
  onSwitchToMailClub: () => void;
  onSwitchToPostOffice: () => void;
  onSwitchToGames: () => void;
  onSwitchToAdvent?: () => void;
  onSwitchToContact: () => void;
  onSwitchToShop: () => void;
}

const ORDER_STATUS_LABELS: Record<string, string> = {
  pending_payment: 'En attente de paiement',
  paid_to_prepare: 'Payée — À préparer',
  preparing: 'En préparation',
  shipped: 'Expédiée',
  delivered: 'Livrée',
  cancellation_requested: 'Annulation demandée',
  cancelled: 'Annulée',
  retraction_requested: 'Rétractation demandée',
  return_in_progress: 'Retour en cours',
  return_received: 'Retour reçu',
  partially_refunded: 'Remboursée partiellement',
  refunded: 'Remboursée',
};

const PageShell: React.FC<SharedNavProps & { children: React.ReactNode }> = ({
  currentUserEmail,
  isSubscriber,
  onSwitchToHome,
  onSwitchToMailClub,
  onSwitchToPostOffice,
  onSwitchToGames,
  onSwitchToAdvent,
  onSwitchToContact,
  children,
}) => (
  <div className={`min-h-screen ${CHRISTMAS_PAGE_BG} font-postal-sans text-[#1E1B18] flex flex-col overflow-x-clip`}>
    <OfficialShopHeader
      currentUserEmail={currentUserEmail}
      isSubscriber={isSubscriber}
      onOpenHome={onSwitchToHome}
      onOpenMailClub={onSwitchToMailClub}
      onOpenPostOffice={onSwitchToPostOffice}
      onOpenGames={onSwitchToGames}
      onOpenAdvent={onSwitchToAdvent}
      onOpenContact={onSwitchToContact}
    />
    <FestivePineGarland />
    <main className="flex-1 w-full max-w-[1060px] mx-auto px-4 sm:px-8 py-8">{children}</main>
    <Footer />
    <ScrollToTopButton />
  </div>
);

/* ============================================================================
 * 1. LEGAL PAGES VIEWER (Mentions légales, CGV, Confidentialité, Cookies, Livraison)
 * ========================================================================== */
export const LegalPageView: React.FC<
  SharedNavProps & {
    slug: ShopLegalPageSlug;
    settings: ShopStoreSettings;
    onOpenRetraction: () => void;
  }
> = ({ slug, settings, onOpenRetraction, ...nav }) => {
  const company = getEffectiveCompanySettings(settings);
  const page = settings.legalPages?.[slug] || DEFAULT_LEGAL_PAGES[slug];
  const missingFields = getMissingLegalFields(company);
  const rawHtml =
    page.status === 'published' && page.publishedHtml
      ? page.publishedHtml
      : page.draftHtml || page.publishedHtml || '';
  const renderedHtml = sanitizeRichHtml(
    renderLegalPlaceholders(
      rawHtml,
      company,
      settings.shippingRules || [],
      settings.freeShippingGlobalThresholdCents
    )
  );

  return (
    <PageShell {...nav}>
      <div className="space-y-5">
        <button
          type="button"
          onClick={nav.onSwitchToShop}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#21463A] hover:text-[#B82E3D] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Retour à la boutique</span>
        </button>

        <article className="relative bg-white border border-[#D4E0DC] rounded-[24px] p-6 sm:p-10 shadow-sm space-y-5 overflow-hidden">
          <HollySprigCorner className="top-3 right-3 opacity-85" />
          <div className="border-b border-[#D4E0DC] pb-4 space-y-1.5 pr-16">
            <p className="text-xs font-bold uppercase tracking-wider text-[#B82E3D]">
              Informations légales · Sticky &amp; Kawaii
            </p>
            <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#21463A]">
              {page.title}
            </h1>
            <p className="text-xs text-[#6B7672]">
              Dernière mise à jour : {formatParisDateTime(page.updatedAt || Date.now())} · Version{' '}
              {page.version || 1}
            </p>
          </div>

          {page.status === 'draft' && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Page en cours de finalisation (brouillon)</p>
                <p className="text-[11px] leading-relaxed mt-0.5">
                  Certaines informations légales complémentaires ({missingFields.length} champ
                  {missingFields.length > 1 ? 's' : ''} à compléter depuis le Bureau de Vente) sont en attente de validation finale avant publication officielle.
                </p>
              </div>
            </div>
          )}

          <div
            className="text-sm text-[#352F2A] leading-relaxed space-y-3 prose prose-sm max-w-none [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-[#1E1B18] [&_h2]:mt-5 [&_h2]:mb-2 [&_h3]:text-base [&_h3]:font-bold [&_ul]:list-disc [&_ul]:pl-5 [&_a]:text-[#C83E4D] [&_a]:underline"
            dangerouslySetInnerHTML={{ __html: renderedHtml }}
          />

          <div className="pt-4 border-t border-[#E5DDD0] flex flex-wrap gap-2.5">
            {(slug === 'cgv' || slug === 'livraison-retours') && (
              <button
                type="button"
                onClick={onOpenRetraction}
                className="px-4 py-2.5 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-bold rounded-full cursor-pointer"
              >
                Exercer mon droit de rétractation
              </button>
            )}
            {slug === 'politique-cookies' && (
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event('sk-open-cookie-preferences'))}
                className="px-4 py-2.5 bg-[#1E1B18] hover:bg-[#352F2A] text-white text-xs font-bold rounded-full cursor-pointer"
              >
                Gérer mes préférences de cookies
              </button>
            )}
          </div>
        </article>
      </div>
    </PageShell>
  );
};

/* ============================================================================
 * 2. DEDICATED 2-STEP ONLINE RETRACTION PAGE (Art. D221-5, June 19 2026)
 * ========================================================================== */
export const RetractionPageView: React.FC<
  SharedNavProps & {
    orders: ShopOrder[];
    settings: ShopStoreSettings;
    onCreateReturnCase: (rc: ShopReturnCase) => Promise<void> | void;
    onUpdateOrder: (orderId: string, updates: Partial<ShopOrder>) => Promise<void> | void;
  }
> = ({ orders, settings, onCreateReturnCase, onUpdateOrder, ...nav }) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [orderNumber, setOrderNumber] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState(nav.currentUserEmail || '');
  const [retractionScope, setRetractionScope] = useState<'full' | 'partial'>('full');
  const [itemsDescription, setItemsDescription] = useState('');
  const [reasonNote, setReasonNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createdCase, setCreatedCase] = useState<ShopReturnCase | null>(null);

  const matchedOrder = useMemo(() => {
    const cleanNum = orderNumber.trim().toUpperCase();
    const cleanMail = customerEmail.trim().toLowerCase();
    if (!cleanNum || !cleanMail) return null;
    return (
      orders.find(
        (o) =>
          o.orderNumber.toUpperCase() === cleanNum &&
          o.customer.email.trim().toLowerCase() === cleanMail
      ) || null
    );
  }, [orders, orderNumber, customerEmail]);

  const handleStep1Next = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!orderNumber.trim()) return setError('Merci d’indiquer ton numéro de commande.');
    if (!customerName.trim()) return setError('Merci d’indiquer ton prénom et ton nom.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())) {
      return setError('Merci d’indiquer une adresse e-mail valide pour recevoir ton accusé de réception.');
    }
    if (retractionScope === 'partial' && !itemsDescription.trim()) {
      return setError('Précise quels articles sont concernés par ta rétractation partielle.');
    }
    setStep(2);
  };

  const handleConfirmRetraction = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const now = Date.now();
      const d = new Date(now);
      const ym = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;
      const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
      const caseRef = `RET-${ym}-${suffix}`;
      const deadlineAt = computeFrench14DayDeadline(matchedOrder?.deliveredAt || matchedOrder?.deliveryDate || now);
      const itemsText =
        retractionScope === 'full'
          ? matchedOrder
            ? matchedOrder.items.map((i) => `${i.name} × ${i.quantity}`).join(', ')
            : 'Commande complète'
          : itemsDescription.trim();

      const newCase: ShopReturnCase = {
        id: `ret_${now}_${suffix.toLowerCase()}`,
        reference: caseRef,
        caseType: 'retraction',
        status: 'retractation_notifiee',
        orderId: matchedOrder?.id,
        orderNumber: orderNumber.trim().toUpperCase(),
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim().toLowerCase(),
        selectedItems:
          retractionScope === 'full' && matchedOrder
            ? matchedOrder.items.map((i) => ({
                productId: i.productId,
                variantId: i.variantId,
                name: i.name,
                quantity: i.quantity,
                unitPriceCents: i.unitPriceCents,
              }))
            : undefined,
        legalRetractionDeadlineAt: deadlineAt,
        legalReturnDeadlineAt: computeFrench14DayDeadline(now),
        legalRefundDeadlineAt: computeFrench14DayDeadline(now),
        comment: [
          retractionScope === 'full' ? 'Portée : Commande complète' : `Portée : Partielle (${itemsText})`,
          reasonNote.trim() ? `Précision : ${reasonNote.trim()}` : '',
        ]
          .filter(Boolean)
          .join(' — '),
        acknowledgmentSentAt: now,
        history: [
          {
            status: 'retractation_notifiee',
            note: 'Notification de rétractation en ligne enregistrée (parcours légal 2 étapes).',
            at: now,
            by: 'Client',
          },
        ],
        createdAt: now,
        updatedAt: now,
      };

      await onCreateReturnCase(newCase);
      if (matchedOrder) {
        await onUpdateOrder(matchedOrder.id, { fulfillmentStatus: 'retraction_requested' });
      }

      const company = getEffectiveCompanySettings(settings);
      await sendShopTemplateEmail({
        settings,
        templateKey: 'retraction_acknowledgment',
        to: newCase.customerEmail,
        variables: {
          nom_client: newCase.customerName,
          numero_commande: newCase.orderNumber,
          reference: newCase.reference,
          reference_dossier: newCase.reference,
          date_heure: formatParisDateTime(now),
          adresse_retour: company.returnAddress || company.businessAddress || '[Adresse de retour à confirmer]',
        },
        isTest: Boolean(matchedOrder?.isTestOrder),
      });

      const adminEmail = (company.adminNotificationEmail || 'stickyandkawaii@gmail.com').trim();
      if (adminEmail) {
        void fetch('/api/shop/send-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: adminEmail,
            subject: `[Rétractation] ${newCase.reference} — Commande ${newCase.orderNumber}`,
            text: `Nouvelle demande de rétractation enregistrée le ${formatParisDateTime(now)}.\n\nDossier : ${newCase.reference}\nCommande : ${newCase.orderNumber}\nClient : ${newCase.customerName} (${newCase.customerEmail})\nPortée : ${retractionScope === 'full' ? 'Totale' : 'Partielle'}\nArticles : ${itemsText}\nPrécision : ${reasonNote.trim() || 'Aucune'}`,
          }),
        });
      }

      setCreatedCase(newCase);
      setStep(3);
    } catch (err: any) {
      setError(err?.message || 'Erreur lors de l’enregistrement de ta rétractation.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageShell {...nav}>
      <div className="max-w-2xl mx-auto space-y-5">
        <button
          type="button"
          onClick={nav.onSwitchToShop}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C83E4D] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Retour à la boutique</span>
        </button>

        <section className="relative bg-white border border-[#D4E0DC] rounded-[24px] p-6 sm:p-8 shadow-sm space-y-5 overflow-hidden">
          <HollySprigCorner className="top-3 right-3 opacity-85" />
          <div className="space-y-1.5 pr-16">
            <p className="text-xs font-bold uppercase tracking-wider text-[#B82E3D]">
              Procédure légale gratuite · Sans création de compte
            </p>
            <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#21463A]">
              Exercer mon droit de rétractation
            </h1>
            <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed">
              Conformément aux articles L221-18 et D221-5 du Code de la consommation, tu disposes d’un délai légal de 14 jours à compter de la réception de ta commande pour exercer ton droit de rétractation, sans avoir à justifier de motif.
            </p>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-[#C83E4D] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {step === 1 && (
            <form onSubmit={handleStep1Next} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-bold text-[#1E1B18]">Numéro de commande *</span>
                  <input
                    type="text"
                    required
                    value={orderNumber}
                    onChange={(e) => setOrderNumber(e.target.value)}
                    placeholder="Ex : SK-202612-AB12"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-bold text-[#1E1B18]">Adresse e-mail utilisée *</span>
                  <input
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="toi@exemple.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-bold text-[#1E1B18]">Prénom et Nom *</span>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Ton prénom et ton nom"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm"
                />
              </label>

              <div className="space-y-2">
                <span className="block text-xs font-bold text-[#1E1B18]">Ta rétractation concerne :</span>
                <div className="flex flex-wrap gap-3">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="radio"
                      checked={retractionScope === 'full'}
                      onChange={() => setRetractionScope('full')}
                      className="accent-[#C83E4D]"
                    />
                    <span>Toute la commande</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="radio"
                      checked={retractionScope === 'partial'}
                      onChange={() => setRetractionScope('partial')}
                      className="accent-[#C83E4D]"
                    />
                    <span>Seulement certains articles</span>
                  </label>
                </div>
              </div>

              {retractionScope === 'partial' && (
                <label className="block space-y-1">
                  <span className="text-xs font-bold text-[#1E1B18]">Articles concernés *</span>
                  <textarea
                    rows={3}
                    required
                    value={itemsDescription}
                    onChange={(e) => setItemsDescription(e.target.value)}
                    placeholder="Indique les noms et quantités des articles que tu souhaites retourner…"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm"
                  />
                </label>
              )}

              <label className="block space-y-1">
                <span className="text-xs font-bold text-[#1E1B18]">Précision éventuelle (facultatif)</span>
                <textarea
                  rows={2}
                  value={reasonNote}
                  onChange={(e) => setReasonNote(e.target.value)}
                  placeholder="Aucun motif n'est exigé par la loi."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm"
                />
              </label>

              <button
                type="submit"
                className="w-full py-3 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-sm font-bold rounded-full cursor-pointer"
              >
                Vérifier ma demande (étape 2/2) →
              </button>
            </form>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-2 text-xs">
                <p className="font-bold text-sm text-[#1E1B18]">Vérification avant confirmation</p>
                <p>
                  <strong>Commande :</strong> {orderNumber.toUpperCase()}
                </p>
                <p>
                  <strong>Client :</strong> {customerName} ({customerEmail})
                </p>
                <p>
                  <strong>Portée :</strong>{' '}
                  {retractionScope === 'full' ? 'Commande complète' : `Partielle — ${itemsDescription}`}
                </p>
                {reasonNote && (
                  <p>
                    <strong>Précision :</strong> {reasonNote}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-5 py-3 rounded-full border border-[#D6CEC2] bg-white text-xs font-bold text-[#1E1B18] cursor-pointer"
                >
                  ← Modifier
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleConfirmRetraction}
                  className="flex-1 py-3 px-5 rounded-full bg-[#C83E4D] hover:bg-[#A9313F] text-white text-sm font-bold cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  {submitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Enregistrement…</span>
                    </>
                  ) : (
                    <>
                      <RotateCcw className="w-4 h-4" />
                      <span>Confirmer ma rétractation</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {step === 3 && createdCase && (
            <div className="space-y-4">
              <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 space-y-2">
                <p className="font-bold text-base flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                  <span>Ta rétractation est bien enregistrée</span>
                </p>
                <p className="text-xs leading-relaxed">
                  Un accusé de réception sur support durable vient d’être envoyé à{' '}
                  <strong>{createdCase.customerEmail}</strong>. Conserve ta référence de dossier ci-dessous :
                </p>
                <div className="p-3 bg-white rounded-xl border border-emerald-200 text-xs space-y-1">
                  <p>
                    <strong>Référence dossier :</strong>{' '}
                    <span className="font-postal-mono font-bold select-all">{createdCase.reference}</span>
                  </p>
                  <p>
                    <strong>Horodatage :</strong> {formatParisDateTime(createdCase.createdAt)}
                  </p>
                  <p>
                    <strong>Commande :</strong> {createdCase.orderNumber}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={nav.onSwitchToShop}
                className="px-5 py-2.5 bg-[#1E1B18] text-white text-xs font-bold rounded-full cursor-pointer"
              >
                Retourner à la boutique
              </button>
            </div>
          )}
        </section>
      </div>
    </PageShell>
  );
};

/* ============================================================================
 * REUSABLE ORDER HISTORY LIST — DETAILS ONLY OPEN WHEN CLICKING ORDER NUMBER
 * ========================================================================== */
const OrderHistoryWithNumberClickOnly: React.FC<{
  orders: ShopOrder[];
  emptyMessage: string;
  onRequestCancellation?: (order: ShopOrder) => void;
  onOpenRetraction?: () => void;
}> = ({ orders, emptyMessage, onRequestCancellation, onOpenRetraction }) => {
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  if (orders.length === 0) {
    return (
      <p className="text-sm text-[#5C534A] p-6 bg-[#FAF7F2] rounded-2xl border border-[#E5DDD0] text-center">
        {emptyMessage}
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-[#7D746A]">
        Clique sur un <strong>numéro de commande</strong> pour afficher le détail complet de ta commande.
      </p>

      <div className="border border-[#E5DDD0] rounded-2xl overflow-hidden divide-y divide-[#E5DDD0] bg-white">
        {orders.map((order) => {
          const isOpen = selectedOrderId === order.id;
          const canCancel =
            order.fulfillmentStatus === 'paid_to_prepare' || order.fulfillmentStatus === 'preparing';

          return (
            <div key={order.id} className="p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  {/* ONLY clicking the order number opens/toggles order details */}
                  <button
                    type="button"
                    onClick={() => setSelectedOrderId(isOpen ? null : order.id)}
                    className="font-postal-mono text-sm font-black text-[#C83E4D] hover:underline cursor-pointer tabular-nums"
                    title="Cliquer sur le numéro de commande pour voir le détail"
                  >
                    {order.orderNumber}
                  </button>
                  {order.isTestOrder && (
                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-amber-100 text-amber-900">
                      TEST
                    </span>
                  )}
                  <span className="text-xs text-[#7D746A]">{formatParisDateTime(order.createdAt)}</span>
                </div>

                <div className="flex items-center gap-3 text-xs">
                  <span className="font-semibold px-2.5 py-1 rounded-lg bg-[#FAF7F2] border border-[#E5DDD0] text-[#1E1B18]">
                    {ORDER_STATUS_LABELS[order.fulfillmentStatus] || order.fulfillmentStatus}
                  </span>
                  <span className="font-editorial font-bold text-sm text-[#1E1B18] tabular-nums">
                    {formatPriceCents(order.totalCents, order.currency)}
                  </span>
                </div>
              </div>

              {isOpen && (
                <div className="pt-3 border-t border-[#E5DDD0] space-y-3 text-xs">
                  {/* Shipping & Tracking info */}
                  {(order.shippingCarrier || order.trackingNumber) && (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <p className="font-bold flex items-center gap-1.5">
                          <Truck className="w-3.5 h-3.5" />
                          <span>Suivi d’expédition · {order.shippingCarrier || 'Transporteur'}</span>
                        </p>
                        {order.trackingNumber && (
                          <p className="font-postal-mono select-all">N° de suivi : {order.trackingNumber}</p>
                        )}
                      </div>
                      {order.trackingUrl && (
                        <a
                          href={order.trackingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-bold text-emerald-900 underline"
                        >
                          <span>Suivre le colis</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  )}

                  {/* Ordered items */}
                  <div className="space-y-1.5">
                    {order.items.map((it, idx) => (
                      <div
                        key={`${it.productId}-${idx}`}
                        className="flex items-center justify-between gap-2 py-1 border-b border-[#F2ECE1] last:border-b-0"
                      >
                        <span className="text-[#1E1B18]">
                          {it.name}
                          {it.variantLabel ? ` (${it.variantLabel})` : ''} × {it.quantity}
                        </span>
                        <span className="font-bold tabular-nums">
                          {formatPriceCents(it.lineTotalCents, order.currency)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Address & totals */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0]">
                    <div>
                      <p className="font-bold text-[#1E1B18] mb-0.5">Adresse de livraison</p>
                      <p className="text-[#5C534A]">{order.customer.fullName}</p>
                      <p className="text-[#5C534A]">{order.customer.addressLine1}</p>
                      <p className="text-[#5C534A]">
                        {order.customer.postalCode} {order.customer.city} ({order.customer.countryCode})
                      </p>
                    </div>
                    <div className="space-y-1 sm:text-right">
                      <p>Sous-total : {formatPriceCents(order.subtotalCents, order.currency)}</p>
                      {order.discountCents > 0 && (
                        <p className="text-[#21463A]">
                          Remise : −{formatPriceCents(order.discountCents, order.currency)}
                        </p>
                      )}
                      <p>
                        Livraison ({order.shippingLabel}) :{' '}
                        {order.shippingCents === 0 ? 'Offerte' : formatPriceCents(order.shippingCents, order.currency)}
                      </p>
                      <p className="font-bold text-[#C83E4D] text-sm">
                        Total TTC : {formatPriceCents(order.totalCents, order.currency)}
                      </p>
                    </div>
                  </div>

                  {/* Customer actions */}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {canCancel && onRequestCancellation && (
                      <button
                        type="button"
                        onClick={() => onRequestCancellation(order)}
                        className="px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-950 font-bold hover:bg-amber-100 cursor-pointer"
                      >
                        Demander l’annulation avant expédition
                      </button>
                    )}
                    {onOpenRetraction &&
                      (order.fulfillmentStatus === 'shipped' || order.fulfillmentStatus === 'delivered') && (
                        <button
                          type="button"
                          onClick={onOpenRetraction}
                          className="px-3.5 py-2 rounded-xl border border-[#D6CEC2] bg-white text-[#1E1B18] font-bold hover:border-[#C83E4D] cursor-pointer"
                        >
                          Exercer mon droit de rétractation
                        </button>
                      )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ============================================================================
 * 3. ORDER TRACKING VIEW (#suivi-commande)
 * ========================================================================== */
export const OrderTrackingView: React.FC<
  SharedNavProps & {
    orders: ShopOrder[];
    onRequestCancellation: (order: ShopOrder) => Promise<void> | void;
    onOpenRetraction: () => void;
  }
> = ({ orders, onRequestCancellation, onOpenRetraction, ...nav }) => {
  const [searchOrderNum, setSearchOrderNum] = useState('');
  const [searchEmail, setSearchEmail] = useState(nav.currentUserEmail || '');
  const [hasSearched, setHasSearched] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const visibleOrders = useMemo(() => {
    const cleanNum = searchOrderNum.trim().toUpperCase();
    const cleanMail = searchEmail.trim().toLowerCase();
    if (cleanNum && cleanMail) {
      return orders.filter(
        (o) =>
          o.orderNumber.toUpperCase() === cleanNum &&
          o.customer.email.trim().toLowerCase() === cleanMail
      );
    }
    if (nav.currentUserEmail && !hasSearched) {
      return orders.filter(
        (o) => o.customer.email.trim().toLowerCase() === nav.currentUserEmail.trim().toLowerCase()
      );
    }
    return [];
  }, [orders, searchOrderNum, searchEmail, nav.currentUserEmail, hasSearched]);

  return (
    <PageShell {...nav}>
      <div className="space-y-6">
        <button
          type="button"
          onClick={nav.onSwitchToShop}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C83E4D] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Retour à la boutique</span>
        </button>

        <section className="relative bg-white border border-[#D4E0DC] rounded-[24px] p-6 sm:p-8 shadow-sm space-y-5 overflow-hidden">
          <HollySprigCorner className="top-3 right-3 opacity-85" />
          <div className="pr-16">
            <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#21463A]">
              Suivre ma commande
            </h1>
            <p className="text-xs sm:text-sm text-[#5C534A] mt-1">
              Saisis ton numéro de commande et l’adresse e-mail utilisée lors de l’achat.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setHasSearched(true);
            }}
            className="grid grid-cols-1 sm:grid-cols-3 gap-3"
          >
            <input
              type="text"
              value={searchOrderNum}
              onChange={(e) => setSearchOrderNum(e.target.value)}
              placeholder="N° de commande (ex : SK-202612-AB12)"
              className="px-3.5 py-2.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm"
            />
            <input
              type="email"
              value={searchEmail}
              onChange={(e) => setSearchEmail(e.target.value)}
              placeholder="Ton adresse e-mail"
              className="px-3.5 py-2.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm"
            />
            <button
              type="submit"
              className="px-5 py-2.5 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-sm font-bold rounded-xl cursor-pointer inline-flex items-center justify-center gap-2"
            >
              <Search className="w-4 h-4" />
              <span>Rechercher</span>
            </button>
          </form>

          {notice && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900">
              {notice}
            </div>
          )}

          <OrderHistoryWithNumberClickOnly
            orders={visibleOrders}
            emptyMessage={
              hasSearched
                ? 'Aucune commande trouvée avec ce numéro et cette adresse e-mail.'
                : 'Indique ton numéro de commande et ton e-mail ci-dessus pour consulter ton suivi.'
            }
            onRequestCancellation={async (ord) => {
              await onRequestCancellation(ord);
              setNotice(`Ta demande d’annulation pour la commande ${ord.orderNumber} a bien été transmise.`);
            }}
            onOpenRetraction={onOpenRetraction}
          />
        </section>
      </div>
    </PageShell>
  );
};

/* ============================================================================
 * 4. STANDALONE NEWSLETTER PAGE (#newsletter)
 * ========================================================================== */
export const NewsletterPageView: React.FC<
  SharedNavProps & {
    onSaveSubscriber: (sub: ShopNewsletterSubscriber) => Promise<void> | void;
    subscribers: ShopNewsletterSubscriber[];
  }
> = ({ onSaveSubscriber, subscribers, ...nav }) => {
  const [firstName, setFirstName] = useState('');
  const [email, setEmail] = useState(nav.currentUserEmail || '');
  const [consent, setConsent] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return setError('Merci d’indiquer une adresse e-mail valide.');
    }
    if (!consent) {
      return setError('Coche la case pour confirmer que tu souhaites recevoir la newsletter.');
    }
    const existing = subscribers.find((s) => s.email.toLowerCase() === cleanEmail);
    const now = Date.now();
    await onSaveSubscriber({
      id: existing?.id || `nl_${cleanEmail.replace(/[^a-z0-9]/g, '_')}`,
      email: cleanEmail,
      firstName: firstName.trim() || existing?.firstName,
      status: 'subscribed',
      source: 'newsletter_page',
      consentAt: now,
      consentProof: 'Case explicite non précochée cochée sur #newsletter',
      updatedAt: now,
    });
    setFeedback('C’est tout bon ! Tu es bien inscrit(e) à la newsletter Sticky & Kawaii.');
  };

  const handleUnsubscribe = async () => {
    setError(null);
    setFeedback(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return setError('Indique ton adresse e-mail pour te désinscrire.');
    }
    const existing = subscribers.find((s) => s.email.toLowerCase() === cleanEmail);
    const now = Date.now();
    await onSaveSubscriber({
      id: existing?.id || `nl_${cleanEmail.replace(/[^a-z0-9]/g, '_')}`,
      email: cleanEmail,
      firstName: existing?.firstName,
      status: 'unsubscribed',
      source: existing?.source || 'newsletter_page',
      consentAt: existing?.consentAt || now,
      unsubscribedAt: now,
      updatedAt: now,
    });
    setFeedback('Ta désinscription a bien été prise en compte.');
  };

  return (
    <PageShell {...nav}>
      <div className="relative max-w-xl mx-auto bg-white border border-[#D4E0DC] rounded-[24px] p-6 sm:p-8 shadow-sm space-y-5 overflow-hidden">
        <HollySprigCorner className="top-3 right-3 opacity-85" />
        <div className="space-y-1.5">
          <div className="w-11 h-11 rounded-2xl bg-[#EEF6F3] text-[#21463A] flex items-center justify-center">
            <Mail className="w-5 h-5" />
          </div>
          <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#21463A]">
            S’inscrire à la newsletter
          </h1>
          <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed">
            Reçois les coulisses de l’atelier, les nouvelles collections en avant-première et des surprises de papeterie. Aucun spam, désinscription en un clic.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-[#C83E4D]">
            {error}
          </div>
        )}
        {feedback && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900">
            {feedback}
          </div>
        )}

        <form onSubmit={handleSubscribe} className="space-y-4">
          <label className="block space-y-1">
            <span className="text-xs font-bold">Prénom (facultatif)</span>
            <input
              type="text"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="Ton prénom"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-bold">Adresse e-mail *</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="toi@exemple.com"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm"
            />
          </label>
          <label className="flex items-start gap-2.5 text-xs text-[#5C534A] cursor-pointer">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#C83E4D] shrink-0"
            />
            <span>
              J’accepte de recevoir la newsletter Sticky &amp; Kawaii par e-mail (désinscription possible à tout moment).
            </span>
          </label>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="submit"
              className="px-6 py-3 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-sm font-bold rounded-full cursor-pointer"
            >
              Je m’inscris
            </button>
            <button
              type="button"
              onClick={handleUnsubscribe}
              className="text-xs text-[#7D746A] hover:text-[#C83E4D] underline cursor-pointer"
            >
              Me désinscrire avec cet e-mail
            </button>
          </div>
        </form>
      </div>
    </PageShell>
  );
};

/* ============================================================================
 * 5. CUSTOMER ACCOUNT PORTAL (#mon-compte) — Firebase Auth + Profile + Orders
 * ========================================================================== */
export const CustomerAccountView: React.FC<
  SharedNavProps & {
    orders: ShopOrder[];
    customers: ShopCustomerProfile[];
    newsletterSubscribers: ShopNewsletterSubscriber[];
    onSaveCustomer: (customer: ShopCustomerProfile) => Promise<void> | void;
    onSaveNewsletterSubscriber: (sub: ShopNewsletterSubscriber) => Promise<void> | void;
    onRequestCancellation: (order: ShopOrder) => Promise<void> | void;
    onOpenRetraction: () => void;
  }
> = ({
  orders,
  customers,
  newsletterSubscribers,
  onSaveCustomer,
  onSaveNewsletterSubscriber,
  onRequestCancellation,
  onOpenRetraction,
  ...nav
}) => {
  const fbUser = auth.currentUser;
  const loggedEmail = (fbUser?.email || nav.currentUserEmail || '').trim().toLowerCase();

  const [authTab, setAuthTab] = useState<'login' | 'signup' | 'reset'>('login');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [fullNameInput, setFullNameInput] = useState('');
  const [signupNewsletter, setSignupNewsletter] = useState(false);
  const [authMsg, setAuthMsg] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const existingProfile = useMemo(
    () => customers.find((c) => c.email.toLowerCase() === loggedEmail) || null,
    [customers, loggedEmail]
  );

  const existingNewsletter = useMemo(
    () => newsletterSubscribers.find((s) => s.email.toLowerCase() === loggedEmail) || null,
    [newsletterSubscribers, loggedEmail]
  );

  const [profileName, setProfileName] = useState(existingProfile?.fullName || fbUser?.displayName || '');
  const [profilePhone, setProfilePhone] = useState(existingProfile?.phone || '');
  const [addr1, setAddr1] = useState(existingProfile?.shippingAddress?.addressLine1 || '');
  const [postalCode, setPostalCode] = useState(existingProfile?.shippingAddress?.postalCode || '');
  const [city, setCity] = useState(existingProfile?.shippingAddress?.city || '');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const myOrders = useMemo(
    () =>
      loggedEmail
        ? orders
            .filter((o) => o.customer.email.trim().toLowerCase() === loggedEmail)
            .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
        : [],
    [orders, loggedEmail]
  );

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthMsg(null);
    setBusy(true);
    try {
      await signInWithEmailAndPassword(auth, emailInput.trim(), passwordInput);
    } catch (err: any) {
      setAuthError(
        err?.code === 'auth/invalid-credential'
          ? 'E-mail ou mot de passe incorrect.'
          : err?.message || 'Connexion impossible.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthMsg(null);
    if (passwordInput.length < 6) {
      return setAuthError('Choisis un mot de passe d’au moins 6 caractères.');
    }
    setBusy(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, emailInput.trim(), passwordInput);
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // optional
      }
      const cleanEmail = emailInput.trim().toLowerCase();
      const now = Date.now();
      await onSaveCustomer({
        id: `cust_${cleanEmail.replace(/[^a-z0-9]/g, '_')}`,
        uid: cred.user.uid,
        email: cleanEmail,
        fullName: fullNameInput.trim() || cleanEmail.split('@')[0],
        newsletterOptIn: signupNewsletter,
        newsletterConsentAt: signupNewsletter ? now : undefined,
        createdAt: now,
        updatedAt: now,
      });
      if (signupNewsletter) {
        await onSaveNewsletterSubscriber({
          id: `nl_${cleanEmail.replace(/[^a-z0-9]/g, '_')}`,
          email: cleanEmail,
          firstName: fullNameInput.trim(),
          status: 'subscribed',
          source: 'account_signup',
          consentAt: now,
          consentProof: 'Case optionnelle cochée lors de la création de compte',
          updatedAt: now,
        });
      }
      setAuthMsg('Compte créé ! Un e-mail de vérification vient de t’être envoyé.');
    } catch (err: any) {
      setAuthError(
        err?.code === 'auth/email-already-in-use'
          ? 'Cette adresse e-mail possède déjà un compte.'
          : err?.message || 'Création de compte impossible.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthMsg(null);
    setBusy(true);
    try {
      await sendPasswordResetEmail(auth, emailInput.trim());
      setAuthMsg('Un lien de réinitialisation vient d’être envoyé à ton adresse e-mail.');
    } catch (err: any) {
      setAuthError(err?.message || 'Impossible d’envoyer le lien.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loggedEmail) return;
    const now = Date.now();
    await onSaveCustomer({
      ...(existingProfile || {
        id: `cust_${loggedEmail.replace(/[^a-z0-9]/g, '_')}`,
        email: loggedEmail,
        createdAt: now,
      }),
      uid: fbUser?.uid || existingProfile?.uid,
      fullName: profileName.trim() || existingProfile?.fullName || loggedEmail.split('@')[0],
      phone: profilePhone.trim() || undefined,
      shippingAddress: addr1.trim()
        ? {
            fullName: profileName.trim(),
            email: loggedEmail,
            phone: profilePhone.trim() || undefined,
            addressLine1: addr1.trim(),
            postalCode: postalCode.trim(),
            city: city.trim(),
            countryCode: 'FR',
          }
        : existingProfile?.shippingAddress,
      updatedAt: now,
    });
    setSavedNotice('Tes coordonnées ont bien été enregistrées.');
    setTimeout(() => setSavedNotice(null), 3000);
  };

  const handleToggleNewsletter = async (subscribed: boolean) => {
    if (!loggedEmail) return;
    const now = Date.now();
    await onSaveNewsletterSubscriber({
      id: existingNewsletter?.id || `nl_${loggedEmail.replace(/[^a-z0-9]/g, '_')}`,
      email: loggedEmail,
      firstName: profileName.trim() || existingProfile?.fullName,
      status: subscribed ? 'subscribed' : 'unsubscribed',
      source: 'account_settings',
      consentAt: subscribed ? now : existingNewsletter?.consentAt || now,
      unsubscribedAt: subscribed ? undefined : now,
      updatedAt: now,
    });
    setSavedNotice(subscribed ? 'Tu es inscrit(e) à la newsletter.' : 'Tu es désinscrit(e) de la newsletter.');
    setTimeout(() => setSavedNotice(null), 3000);
  };

  return (
    <PageShell {...nav}>
      {!loggedEmail ? (
        <div className="relative max-w-md mx-auto bg-white border border-[#D4E0DC] rounded-[24px] p-6 sm:p-8 shadow-sm space-y-5 overflow-hidden">
          <HollySprigCorner className="top-2.5 right-2.5 opacity-80" />
          <div className="text-center space-y-1">
            <div className="w-11 h-11 rounded-2xl bg-[#EEF6F3] text-[#21463A] flex items-center justify-center mx-auto">
              <User className="w-5 h-5" />
            </div>
            <h1 className="font-editorial text-2xl font-bold text-[#21463A]">Mon espace client</h1>
            <p className="text-xs text-[#5C534A]">
              Retrouve tes commandes, tes adresses et tes préférences newsletter.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 p-1 bg-[#FAF7F2] rounded-xl border border-[#E5DDD0] text-xs font-bold">
            <button
              type="button"
              onClick={() => setAuthTab('login')}
              className={`py-2 rounded-lg cursor-pointer ${
                authTab === 'login' ? 'bg-white text-[#C83E4D] shadow-2xs' : 'text-[#5C534A]'
              }`}
            >
              Connexion
            </button>
            <button
              type="button"
              onClick={() => setAuthTab('signup')}
              className={`py-2 rounded-lg cursor-pointer ${
                authTab === 'signup' ? 'bg-white text-[#C83E4D] shadow-2xs' : 'text-[#5C534A]'
              }`}
            >
              Créer un compte
            </button>
          </div>

          {authError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-[#C83E4D]">
              {authError}
            </div>
          )}
          {authMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900">
              {authMsg}
            </div>
          )}

          {authTab === 'login' && (
            <form onSubmit={handleLogin} className="space-y-3">
              <input
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="Adresse e-mail"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm"
              />
              <input
                type="password"
                required
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Mot de passe"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-sm font-bold rounded-full cursor-pointer"
              >
                Se connecter
              </button>
              <button
                type="button"
                onClick={() => setAuthTab('reset')}
                className="w-full text-xs text-[#7D746A] hover:text-[#C83E4D] underline cursor-pointer"
              >
                Mot de passe oublié ?
              </button>
            </form>
          )}

          {authTab === 'signup' && (
            <form onSubmit={handleSignup} className="space-y-3">
              <input
                type="text"
                required
                value={fullNameInput}
                onChange={(e) => setFullNameInput(e.target.value)}
                placeholder="Prénom et Nom"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm"
              />
              <input
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="Adresse e-mail"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm"
              />
              <input
                type="password"
                required
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Mot de passe (6 caractères min.)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm"
              />
              <label className="flex items-start gap-2 text-xs text-[#5C534A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={signupNewsletter}
                  onChange={(e) => setSignupNewsletter(e.target.checked)}
                  className="mt-0.5 accent-[#C83E4D]"
                />
                <span>Je souhaite aussi recevoir la newsletter Sticky &amp; Kawaii (optionnel).</span>
              </label>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-sm font-bold rounded-full cursor-pointer"
              >
                Créer mon compte
              </button>
            </form>
          )}

          {authTab === 'reset' && (
            <form onSubmit={handleResetPassword} className="space-y-3">
              <input
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="Ton adresse e-mail"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 bg-[#1E1B18] text-white text-sm font-bold rounded-full cursor-pointer"
              >
                Envoyer le lien de réinitialisation
              </button>
            </form>
          )}

          <div className="pt-3 border-t border-[#E5DDD0]">
            <button
              type="button"
              onClick={() => signInWithPopup(auth, googleProvider).catch((e) => setAuthError(e.message))}
              className="w-full py-2.5 px-4 rounded-xl border border-[#D6CEC2] bg-white hover:bg-[#FAF7F2] text-xs font-bold text-[#1E1B18] cursor-pointer"
            >
              Continuer avec Google
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="relative flex flex-wrap items-center justify-between gap-3 bg-white border border-[#D4E0DC] rounded-2xl p-5 overflow-hidden">
            <HollySprigCorner className="top-2 right-2 opacity-75" />
            <div>
              <p className="text-xs font-bold text-[#B82E3D]">Mon espace client</p>
              <h1 className="font-editorial text-2xl font-bold text-[#21463A]">
                Coucou {profileName || loggedEmail} !
              </h1>
              <p className="text-xs text-[#5C534A]">{loggedEmail}</p>
            </div>
            <button
              type="button"
              onClick={() => firebaseSignOut(auth)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] hover:bg-white text-xs font-bold text-[#1E1B18] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Déconnexion</span>
            </button>
          </div>

          {fbUser && !fbUser.emailVerified && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2">
              <span>Ton adresse e-mail n’est pas encore vérifiée.</span>
              <button
                type="button"
                onClick={() => sendEmailVerification(fbUser).then(() => setSavedNotice('E-mail de vérification renvoyé !'))}
                className="font-bold underline cursor-pointer"
              >
                Renvoyer l’e-mail de vérification
              </button>
            </div>
          )}

          {savedNotice && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900">
              {savedNotice}
            </div>
          )}

          {/* Order History — Click ONLY on order number to view full details */}
          <section className="bg-white border border-[#E5DDD0] rounded-[24px] p-6 space-y-4">
            <h2 className="font-editorial text-xl font-bold text-[#1E1B18] flex items-center gap-2">
              <Package className="w-5 h-5 text-[#C83E4D]" />
              <span>Mes commandes ({myOrders.length})</span>
            </h2>
            <OrderHistoryWithNumberClickOnly
              orders={myOrders}
              emptyMessage="Tu n’as pas encore passé de commande avec cette adresse e-mail."
              onRequestCancellation={async (ord) => {
                await onRequestCancellation(ord);
                setSavedNotice(`Demande d’annulation envoyée pour la commande ${ord.orderNumber}.`);
              }}
              onOpenRetraction={onOpenRetraction}
            />
          </section>

          {/* Profile & Addresses + Newsletter */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form
              onSubmit={handleSaveProfile}
              className="bg-white border border-[#E5DDD0] rounded-[24px] p-6 space-y-3"
            >
              <h2 className="font-editorial text-lg font-bold text-[#1E1B18] flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#C83E4D]" />
                <span>Mes coordonnées</span>
              </h2>
              <input
                type="text"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                placeholder="Prénom et Nom"
                className="w-full px-3.5 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm"
              />
              <input
                type="tel"
                value={profilePhone}
                onChange={(e) => setProfilePhone(e.target.value)}
                placeholder="Téléphone"
                className="w-full px-3.5 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm"
              />
              <input
                type="text"
                value={addr1}
                onChange={(e) => setAddr1(e.target.value)}
                placeholder="Adresse postale"
                className="w-full px-3.5 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="Code postal"
                  className="px-3.5 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm"
                />
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Ville"
                  className="px-3.5 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 bg-[#1E1B18] hover:bg-[#C83E4D] text-white text-xs font-bold rounded-full cursor-pointer"
              >
                Enregistrer mes coordonnées
              </button>
            </form>

            <section className="bg-white border border-[#E5DDD0] rounded-[24px] p-6 space-y-4">
              <h2 className="font-editorial text-lg font-bold text-[#1E1B18] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#21463A]" />
                <span>Préférences newsletter</span>
              </h2>
              <p className="text-xs text-[#5C534A] leading-relaxed">
                Statut actuel :{' '}
                <strong>
                  {existingNewsletter?.status === 'subscribed' ? 'Inscrit(e)' : 'Non inscrit(e)'}
                </strong>
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleToggleNewsletter(true)}
                  className="px-4 py-2 rounded-full bg-[#C83E4D] text-white text-xs font-bold cursor-pointer"
                >
                  S’inscrire à la newsletter
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleNewsletter(false)}
                  className="px-4 py-2 rounded-full border border-[#D6CEC2] bg-white text-xs font-bold text-[#5C534A] cursor-pointer"
                >
                  Me désinscrire
                </button>
              </div>
            </section>
          </div>
        </div>
      )}
    </PageShell>
  );
};
