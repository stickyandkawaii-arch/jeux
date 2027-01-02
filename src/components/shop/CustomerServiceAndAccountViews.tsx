import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  ExternalLink,
  FileText,
  Gift,
  History,
  Home,
  LogOut,
  Mail,
  MapPin,
  Package,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Truck,
  User,
  X,
  XCircle,
} from 'lucide-react';
import {
  MailClubMonthlyExclusive,
  MemberArchiveReward,
  PostInteractionLog,
  ShopCustomerAddress,
  ShopCustomerProfile,
  ShopLegalPageSlug,
  ShopNewsletterSubscriber,
  ShopOrder,
  ShopReturnCase,
  ShopStoreSettings,
  ShopSubscription,
} from '../../types';
import { ValbrumeArchiveRewardCard } from '../common/ValbrumeArchiveRewardCard';
import { StampPassportSection } from '../account/StampPassportSection';
import { MyMailClubEditionsSection } from '../account/MyMailClubEditionsSection';
import { AccountPreviewMode, fetchMyStampBooklet } from '../../utils/passportStampsClient';
import { fetchMyMailClubEditions } from '../../utils/mailClubEditionsClient';
import { fetchMyArchiveRewards } from '../../utils/archiveRewardsClient';
import { OfficialShopHeader } from '../OfficialShopHeader';
import { Footer } from '../Footer';
import { ScrollToTopButton } from '../ScrollToTopButton';
import { navigateToPath } from '../../utils/appRouter';
import {
  CHRISTMAS_PAGE_BG,
  FestivePineGarland,
  HollySprigCorner,
} from '../common/ChristmasThemeDecor';
import { AdminBvButton } from '../common/DirectEditPrimitives';
import {
  DEFAULT_LEGAL_PAGES,
  getMissingLegalFields,
  renderLegalPlaceholders,
} from '../../data/defaultLegalContent';
import { sanitizeRichHtml } from '../../utils/htmlSanitizer';
import { isAdminEmail } from '../../utils/categoriesAndUrls';
import { DEFAULT_SHOP_SETTINGS, formatPriceCents } from '../../data/defaultShopSettings';
import { computeFrench14DayDeadline, formatParisDateTime } from '../../utils/shopPricingEngine';
import {
  buildSubscriptionEmailVariables,
  getEffectiveCompanySettings,
  sendShopTemplateEmail,
} from '../../utils/shopDataService';
import {
  getSubscriptionPlanBadgeLabel,
  replaceVisiteurWithVoyageur,
} from '../../utils/mailClubEdition';
import {
  ShopInvoiceData,
  buildOrderInvoiceData,
  buildSubscriptionInvoiceData,
  getSubscriptionPaidInvoices,
} from '../../utils/shopInvoiceGenerator';
import { ShopInvoiceModal } from './ShopInvoiceModal';
import { MailClubExclusiveModal } from './MailClubExclusiveModal';
import {
  buildExclusiveArticleSummary,
  filterExclusiveItemsForMember,
  formatExclusiveLifecycleDates,
  loadCurrentMailClubExclusive,
  resolveCustomerMailClubAccess,
  stripExclusiveMarkdown,
} from '../../utils/mailClubExclusivesService';
import { ShopRichTextEditor } from './ShopRichTextEditor';
import {
  DirectEditToggleButton,
  DirectPageToolbar,
  DirectText,
} from '../common/DirectEditPrimitives';
import {
  broadcastNewsletterCopyUpdate,
  DEFAULT_NEWSLETTER_BLOCK_COPY,
  resolveNewsletterBlockCopy,
} from './ShopNewsletterBlock';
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
  paid_to_prepare: 'Validée',
  preparing: 'En cours de préparation',
  shipped: 'Expédiée',
  delivered: 'Terminée',
  cancellation_requested: 'Annulation demandée',
  cancelled: 'Annulée',
  retraction_requested: 'Rétractation demandée',
  return_in_progress: 'Retour en cours',
  return_received: 'Retour reçu',
  partially_refunded: 'Remboursée partiellement',
  refunded: 'Remboursée',
};

const PageShell: React.FC<
  SharedNavProps & {
    children: React.ReactNode;
    pageTitle?: string;
    headerExtra?: React.ReactNode;
    toolbar?: React.ReactNode;
  }
> = ({
  currentUserEmail,
  isSubscriber,
  onSwitchToHome,
  onSwitchToMailClub,
  onSwitchToPostOffice,
  onSwitchToGames,
  onSwitchToAdvent,
  onSwitchToContact,
  onSwitchToShop,
  children,
  pageTitle,
  headerExtra,
  toolbar,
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
      onOpenShop={(tab) => onSwitchToShop()}
    />
    {/* SOUS-MENU ÉDITORIAL UNIFIÉ (NOM DE LA PAGE, RETOUR JEUX / BOUTIQUE & BV) */}
    <div className="w-full bg-white/95 border-b border-[#D4E0DC] font-postal-sans z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-3 lg:py-3.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-x-3 gap-y-2.5 lg:gap-8">
        <span className="font-editorial text-base sm:text-lg font-semibold text-[#21463A] truncate min-w-0 flex-1 lg:flex-initial lg:shrink-0">
          {pageTitle || 'Espace Client'}
        </span>

        <div className="shrink-0 order-2 lg:order-3 flex items-center gap-2">
          {headerExtra}
          {isAdminEmail(currentUserEmail) && <AdminBvButton />}
        </div>

        <nav className="order-3 lg:order-2 w-full lg:w-auto lg:flex-1 lg:min-w-0 flex flex-wrap lg:flex-nowrap items-center justify-start lg:justify-center gap-x-4 gap-y-1.5 sm:gap-x-6 pt-2 lg:pt-0 border-t border-[#D4E0DC]/70 lg:border-t-0 text-xs sm:text-sm font-medium text-[#5C534A]">
          <button
            type="button"
            onClick={onSwitchToGames}
            className="whitespace-nowrap shrink-0 cursor-pointer py-0.5 hover:text-[#21463A] font-semibold transition-colors"
          >
            Mes Jeux
          </button>
          <button
            type="button"
            onClick={onSwitchToShop}
            className="whitespace-nowrap shrink-0 cursor-pointer py-0.5 hover:text-[#21463A] transition-colors"
          >
            Boutique
          </button>
          <button
            type="button"
            onClick={onSwitchToPostOffice}
            className="whitespace-nowrap shrink-0 cursor-pointer py-0.5 hover:text-[#21463A] inline-flex items-center gap-1.5 transition-colors"
          >
            <Mail className="w-3.5 h-3.5 shrink-0" />
            <span>Bureau de Poste</span>
          </button>
        </nav>
      </div>
    </div>
    {toolbar}
    <FestivePineGarland />
    <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-5 sm:py-8">{children}</main>
    <Footer />
    <ScrollToTopButton />
  </div>
);

/* ============================================================================
 * 1. LEGAL PAGES VIEWER & INLINE ADMIN EDITOR
 *    (Mentions légales, CGV, Confidentialité, Cookies, Livraison)
 * ========================================================================== */
const LEGAL_PAGE_TABS: Array<{ slug: ShopLegalPageSlug; label: string }> = [
  { slug: 'mentions-legales', label: 'Mentions légales' },
  { slug: 'cgv', label: 'CGV' },
  { slug: 'politique-confidentialite', label: 'Confidentialité' },
  { slug: 'politique-cookies', label: 'Cookies' },
  { slug: 'livraison-retours', label: 'Livraison & retours' },
  { slug: 'paiement-securite', label: 'Paiement & sécurité' },
];

export const LegalPageView: React.FC<
  SharedNavProps & {
    slug: ShopLegalPageSlug;
    settings: ShopStoreSettings;
    onOpenRetraction: () => void;
    onSaveSettings?: (next: ShopStoreSettings) => Promise<void> | void;
    onSelectLegalSlug?: (slug: ShopLegalPageSlug) => void;
    onOpenShopBV?: () => void;
  }
> = ({
  slug,
  settings,
  onOpenRetraction,
  onSaveSettings,
  onSelectLegalSlug,
  onOpenShopBV,
  ...nav
}) => {
  const company = getEffectiveCompanySettings(settings);
  const page = settings.legalPages?.[slug] || DEFAULT_LEGAL_PAGES[slug];
  const missingFields = getMissingLegalFields(company);

  const isAdminUser = useMemo(() => {
    const email = (nav.currentUserEmail || auth.currentUser?.email || '').trim().toLowerCase();
    return email === 'gruyere59@gmail.com' || email === 'stickyandkawaii@gmail.com';
  }, [nav.currentUserEmail]);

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

  const [isEditing, setIsEditing] = useState(false);
  const [showCompanyFields, setShowCompanyFields] = useState(false);
  const [editTitle, setEditTitle] = useState(page.title);
  const [editHtml, setEditHtml] = useState(rawHtml);
  const [editCompany, setEditCompany] = useState(company);
  const [isSaving, setIsSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  React.useEffect(() => {
    const nextPage = settings.legalPages?.[slug] || DEFAULT_LEGAL_PAGES[slug];
    const nextRaw =
      nextPage.status === 'published' && nextPage.publishedHtml
        ? nextPage.publishedHtml
        : nextPage.draftHtml || nextPage.publishedHtml || '';
    setEditTitle(nextPage.title);
    setEditHtml(nextRaw);
    setEditCompany(getEffectiveCompanySettings(settings));
    setSaveFeedback(null);
  }, [slug, settings]);

  const handleSelectTab = (targetSlug: ShopLegalPageSlug) => {
    if (onSelectLegalSlug) {
      onSelectLegalSlug(targetSlug);
    } else if ((window as any).__onOpenLegalPage) {
      (window as any).__onOpenLegalPage(targetSlug);
    } else {
      navigateToPath(`/${targetSlug}`);
    }
  };

  const handleBakePlaceholdersIntoText = () => {
    const baked = renderLegalPlaceholders(
      editHtml,
      editCompany,
      settings.shippingRules || [],
      settings.freeShippingGlobalThresholdCents
    );
    setEditHtml(baked);
  };

  const handleResetDefaultTemplate = () => {
    const def = DEFAULT_LEGAL_PAGES[slug];
    if (!def) return;
    setEditTitle(def.title);
    setEditHtml(def.draftHtml);
  };

  const handleSaveAndPublish = async () => {
    if (!onSaveSettings) return;
    setIsSaving(true);
    setSaveFeedback(null);
    try {
      const now = Date.now();
      const cleanedHtml = sanitizeRichHtml(editHtml);
      const nextLegalPages = {
        ...DEFAULT_LEGAL_PAGES,
        ...(settings.legalPages || {}),
        [slug]: {
          ...page,
          slug,
          title: editTitle.trim() || page.title,
          draftHtml: cleanedHtml,
          publishedHtml: cleanedHtml,
          status: 'published' as const,
          version: (page.version || 1) + 1,
          updatedAt: now,
          publishedAt: now,
        },
      };

      const nextSettings: ShopStoreSettings = {
        ...settings,
        companySettings: {
          ...(settings.companySettings || company),
          ...editCompany,
        },
        legalPages: nextLegalPages,
        updatedAt: now,
      };

      await onSaveSettings(nextSettings);
      setSaveFeedback('Page enregistrée et publiée avec succès !');
      setIsEditing(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelDirectEdit = () => {
    setEditTitle(page.title);
    setEditHtml(rawHtml);
    setEditCompany(getEffectiveCompanySettings(settings));
    setShowCompanyFields(false);
    setIsEditing(false);
  };

  return (
    <PageShell
      {...nav}
      pageTitle="Informations Légales & CGV"
      headerExtra={
        isAdminUser && onSaveSettings ? (
          <DirectEditToggleButton
            editing={isEditing}
            onClick={() => (isEditing ? handleCancelDirectEdit() : setIsEditing(true))}
          />
        ) : undefined
      }
      toolbar={
        isAdminUser && isEditing ? (
          <DirectPageToolbar
            pageLabel={`Page légale · ${page.title}`}
            isSaving={isSaving}
            saveLabel="Enregistrer et publier"
            onSave={handleSaveAndPublish}
            onCancel={handleCancelDirectEdit}
            extraActions={
              <>
                <button
                  type="button"
                  onClick={() => setShowCompanyFields((s) => !s)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                    showCompanyFields
                      ? 'bg-[#C99A3B] text-[#1E1B18] border-[#C99A3B]'
                      : 'bg-white/10 hover:bg-white/20 text-[#FAF6EE] border-white/20'
                  }`}
                >
                  {showCompanyFields ? 'Masquer infos légales' : 'Infos légales'}
                </button>
                <button
                  type="button"
                  onClick={handleBakePlaceholdersIntoText}
                  className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#FAF6EE] border border-white/20 text-xs font-semibold cursor-pointer"
                  title="Remplacer les balises {{...}} par tes informations actuelles"
                >
                  Convertir {'{{...}}'}
                </button>
                <button
                  type="button"
                  onClick={handleResetDefaultTemplate}
                  className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#FAF6EE] border border-white/20 text-xs font-semibold cursor-pointer"
                >
                  Modèle par défaut
                </button>
                {onOpenShopBV && (
                  <button
                    type="button"
                    onClick={onOpenShopBV}
                    className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#F3D27A] border border-white/20 text-xs font-semibold cursor-pointer"
                  >
                    Bureau de Vente (BV)
                  </button>
                )}
              </>
            }
          />
        ) : undefined
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={nav.onSwitchToShop}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#21463A] hover:text-[#B82E3D] hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Retour à la boutique</span>
          </button>

          {/* Navigation rapide entre toutes les pages du footer */}
          <div className="flex flex-wrap items-center gap-1.5">
            {LEGAL_PAGE_TABS.map((t) => (
              <button
                key={t.slug}
                type="button"
                onClick={() => handleSelectTab(t.slug)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  t.slug === slug
                    ? 'bg-[#21463A] text-[#FAF6EE] border border-[#C99A3B]/50 shadow-2xs'
                    : 'bg-white hover:bg-[#FAF6EE] text-[#1D3B31] border border-[#D4E0DC]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {saveFeedback && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{saveFeedback}</span>
          </div>
        )}

        {/* Raccourci coordonnées légales de l'entreprise */}
        {isAdminUser && isEditing && showCompanyFields && (
          <div className="p-4 sm:p-5 rounded-2xl bg-[#FFFDF9] border-2 border-[#C99A3B]/60 shadow-sm space-y-3">
            <p className="text-xs font-extrabold text-[#1D3B31] uppercase tracking-wider">
              Coordonnées légales utilisées sur toutes tes pages (Mentions légales, CGV, Livraison…)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <label className="block space-y-1">
                <span className="font-bold text-[#1D3B31]">Nom / Raison sociale</span>
                <input
                  type="text"
                  value={editCompany.legalTradeName || ''}
                  onChange={(e) => setEditCompany({ ...editCompany, legalTradeName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-bold text-[#1D3B31]">Statut juridique</span>
                <input
                  type="text"
                  value={editCompany.legalForm || ''}
                  onChange={(e) => setEditCompany({ ...editCompany, legalForm: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-bold text-[#1D3B31]">Numéro SIRET</span>
                <input
                  type="text"
                  value={editCompany.siret || ''}
                  onChange={(e) => setEditCompany({ ...editCompany, siret: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-bold text-[#1D3B31]">Adresse du siège</span>
                <input
                  type="text"
                  value={editCompany.businessAddress || ''}
                  onChange={(e) => setEditCompany({ ...editCompany, businessAddress: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-bold text-[#1D3B31]">E-mail de contact</span>
                <input
                  type="email"
                  value={editCompany.contactEmail || ''}
                  onChange={(e) => setEditCompany({ ...editCompany, contactEmail: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-bold text-[#1D3B31]">Téléphone</span>
                <input
                  type="text"
                  value={editCompany.contactPhone || ''}
                  onChange={(e) => setEditCompany({ ...editCompany, contactPhone: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-bold text-[#1D3B31]">Adresse de retour (SAV / Rétractation)</span>
                <input
                  type="text"
                  value={editCompany.returnAddress || ''}
                  onChange={(e) => setEditCompany({ ...editCompany, returnAddress: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-bold text-[#1D3B31]">Médiateur de la consommation</span>
                <input
                  type="text"
                  value={editCompany.mediatorName || ''}
                  onChange={(e) => setEditCompany({ ...editCompany, mediatorName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-bold text-[#1D3B31]">Site web du médiateur</span>
                <input
                  type="text"
                  value={editCompany.mediatorWebsite || ''}
                  onChange={(e) => setEditCompany({ ...editCompany, mediatorWebsite: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white"
                />
              </label>
            </div>
          </div>
        )}

        <article className={`relative bg-white rounded-[24px] p-6 sm:p-10 shadow-sm space-y-5 overflow-hidden ${isEditing ? 'border-2 border-[#C83E4D]/55' : 'border border-[#D4E0DC]'}`}>
          <HollySprigCorner className="top-3 right-3 opacity-85" />
          <div className="border-b border-[#D4E0DC] pb-4 space-y-1.5 pr-16">
            <p className="text-xs font-bold uppercase tracking-wider text-[#B82E3D]">
              Informations légales · Sticky &amp; Kawaii
            </p>
            <DirectText
              as="h1"
              editing={isEditing}
              value={isEditing ? editTitle : page.title}
              onChange={setEditTitle}
              placeholder="Titre de la page"
              className="font-editorial text-2xl sm:text-3xl font-bold text-[#21463A]"
            />
            <p className="text-xs text-[#6B7672]">
              Dernière mise à jour : {formatParisDateTime(page.updatedAt || Date.now())} · Version{' '}
              {page.version || 1}
            </p>
          </div>

          {page.status === 'draft' && isAdminUser && !isEditing && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start justify-between gap-2.5">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Page actuellement en statut brouillon ({missingFields.length} info{missingFields.length > 1 ? 's' : ''} société par défaut)</p>
                  <p className="text-[11px] leading-relaxed mt-0.5">
                    Clique sur « ✏️ Modifier cette page » puis sur « 💾 Enregistrer et publier » pour valider et retirer ce bandeau.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="px-3 py-1.5 rounded-lg bg-amber-800 text-white text-[11px] font-bold shrink-0 cursor-pointer"
              >
                Modifier ici
              </button>
            </div>
          )}

          {slug === 'paiement-securite' && (
            <div className="p-4 sm:p-5 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#21463A] inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#B82E3D]" />
                  <span>Moyens de paiement acceptés &amp; 100 % sécurisés</span>
                </p>
                <span className="text-[11px] font-semibold text-[#5C534A]">
                  SSL 256-bit · PCI-DSS · 3D Secure
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-white border border-[#E5DDD0] flex items-start gap-3">
                  <span className="px-2 py-1 rounded-lg bg-[#EEF6F3] text-[#21463A] font-black text-[11px] shrink-0">
                    CB / Visa
                  </span>
                  <div className="text-xs space-y-0.5">
                    <p className="font-bold text-[#1E1B18]">Carte bancaire via SumUp</p>
                    <p className="text-[#5C534A] leading-snug">
                      CB, Visa &amp; Mastercard avec authentification forte 3D Secure.
                    </p>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-white border border-[#E5DDD0] flex items-start gap-3">
                  <span className="px-2 py-1 rounded-lg bg-[#0070BA] text-white font-black text-[11px] shrink-0">
                    PayPal
                  </span>
                  <div className="text-xs space-y-0.5">
                    <p className="font-bold text-[#1E1B18]">PayPal</p>
                    <p className="text-[#5C534A] leading-snug">
                      Règlement depuis ton compte PayPal, par carte ou en 4× selon éligibilité.
                    </p>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-white border border-[#E5DDD0] flex items-start gap-3">
                  <span className="px-2.5 py-1 rounded-lg bg-[#1A73E8] text-white font-black text-[11px] shrink-0">
                    G Pay
                  </span>
                  <div className="text-xs space-y-0.5">
                    <p className="font-bold text-[#1E1B18]">Google Pay</p>
                    <p className="text-[#5C534A] leading-snug">
                      Paiement express en 1 clic sur Android ou navigateur compatible, protégé par tokenisation bancaire.
                    </p>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-white border border-[#E5DDD0] flex items-start gap-3">
                  <span className="px-2.5 py-1 rounded-lg bg-[#111111] text-white font-black text-[11px] shrink-0">
                     Pay
                  </span>
                  <div className="text-xs space-y-0.5">
                    <p className="font-bold text-[#1E1B18]">Apple Pay</p>
                    <p className="text-[#5C534A] leading-snug">
                      Règlement rapide avec Face ID ou Touch ID sur iPhone, iPad et Mac (Safari) sans partager ta carte.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {isEditing ? (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#5C534A]">
                Contenu de la page (éditeur visuel direct : titres, gras, listes, liens…)
              </p>
              <ShopRichTextEditor
                value={editHtml}
                onChange={setEditHtml}
                placeholder="Rédige ou modifie le contenu de cette page légale…"
              />
            </div>
          ) : (
            <div
              className="text-sm text-[#352F2A] leading-relaxed space-y-3 prose prose-sm max-w-none [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-[#1E1B18] [&_h2]:mt-5 [&_h2]:mb-2 [&_h3]:text-base [&_h3]:font-bold [&_ul]:list-disc [&_ul]:pl-5 [&_a]:text-[#C83E4D] [&_a]:underline"
              onClick={(e) => {
                const target = (e.target as HTMLElement | null)?.closest('a');
                if (!target) return;
                const href = target.getAttribute('href') || '';
                if (href.startsWith('/') || href.startsWith('#')) {
                  e.preventDefault();
                  navigateToPath(href);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
              dangerouslySetInnerHTML={{ __html: renderedHtml }}
            />
          )}

          <div className="pt-4 border-t border-[#E5DDD0] flex flex-wrap gap-2.5">
            {(slug === 'cgv' || slug === 'livraison-retours' || slug === 'paiement-securite') && (
              <button
                type="button"
                onClick={onOpenRetraction}
                className="px-4 py-2.5 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-bold rounded-full cursor-pointer"
              >
                Exercer mon droit de rétractation
              </button>
            )}
            {(slug === 'paiement-securite' || slug === 'politique-confidentialite') && (
              <button
                type="button"
                onClick={nav.onSwitchToContact}
                className="px-4 py-2.5 bg-[#21463A] hover:bg-[#19362C] text-white text-xs font-bold rounded-full cursor-pointer"
              >
                Formulaire de contact (données / suppression de compte)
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
    onSaveSettings?: (next: ShopStoreSettings) => Promise<void> | void;
    onCreateReturnCase: (rc: ShopReturnCase) => Promise<void> | void;
    onUpdateOrder: (orderId: string, updates: Partial<ShopOrder>) => Promise<void> | void;
  }
> = ({ orders, settings, onSaveSettings, onCreateReturnCase, onUpdateOrder, ...nav }) => {
  const isAdmin = isAdminEmail(nav.currentUserEmail || auth.currentUser?.email || '');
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

  const defaultRetractionCopy = useMemo(
    () => ({
      retractionEyebrow:
        settings.servicePagesCopy?.retractionEyebrow ||
        'Procédure légale gratuite · Sans création de compte',
      retractionTitle:
        settings.servicePagesCopy?.retractionTitle || 'Exercer mon droit de rétractation',
      retractionSubtitle:
        settings.servicePagesCopy?.retractionSubtitle ||
        'Conformément aux articles L221-18 et D221-5 du Code de la consommation, tu disposes d’un délai légal de 14 jours à compter de la réception de ta commande pour exercer ton droit de rétractation, sans avoir à justifier de motif.',
      retractionButtonLabel:
        settings.servicePagesCopy?.retractionButtonLabel || 'Vérifier ma demande (étape 2/2) →',
    }),
    [settings.servicePagesCopy]
  );

  const [isDirectEditing, setIsDirectEditing] = useState(false);
  const [isSavingCopy, setIsSavingCopy] = useState(false);
  const [retractionDraft, setRetractionDraft] = useState(defaultRetractionCopy);

  useEffect(() => {
    if (!isDirectEditing) {
      setRetractionDraft(defaultRetractionCopy);
    }
  }, [defaultRetractionCopy, isDirectEditing]);

  const activeRetractionCopy = isDirectEditing ? retractionDraft : defaultRetractionCopy;

  const handleSaveRetractionCopy = async () => {
    if (!onSaveSettings) return;
    setIsSavingCopy(true);
    try {
      await onSaveSettings({
        ...settings,
        servicePagesCopy: {
          ...(settings.servicePagesCopy || {}),
          ...retractionDraft,
        },
        updatedAt: Date.now(),
      });
      setIsDirectEditing(false);
    } finally {
      setIsSavingCopy(false);
    }
  };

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
    <PageShell
      {...nav}
      pageTitle="Droit de Rétractation"
      headerExtra={
        isAdmin && onSaveSettings ? (
          <DirectEditToggleButton
            editing={isDirectEditing}
            onClick={() => {
              if (isDirectEditing) {
                setRetractionDraft(defaultRetractionCopy);
                setIsDirectEditing(false);
              } else {
                setRetractionDraft(defaultRetractionCopy);
                setIsDirectEditing(true);
              }
            }}
          />
        ) : undefined
      }
      toolbar={
        isAdmin && isDirectEditing ? (
          <DirectPageToolbar
            pageLabel="Droit de Rétractation"
            isSaving={isSavingCopy}
            onSave={handleSaveRetractionCopy}
            onCancel={() => {
              setRetractionDraft(defaultRetractionCopy);
              setIsDirectEditing(false);
            }}
          />
        ) : undefined
      }
    >
      <div className="max-w-2xl mx-auto space-y-5">
        <button
          type="button"
          onClick={nav.onSwitchToShop}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C83E4D] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Retour à la boutique</span>
        </button>

        <section className={`relative bg-white rounded-[24px] p-6 sm:p-8 shadow-sm space-y-5 overflow-hidden ${isDirectEditing ? 'border-2 border-[#C83E4D]/55' : 'border border-[#D4E0DC]'}`}>
          <HollySprigCorner className="top-3 right-3 opacity-85" />
          <div className="space-y-1.5 pr-16">
            <DirectText
              as="p"
              editing={isDirectEditing}
              value={activeRetractionCopy.retractionEyebrow}
              onChange={(val) => setRetractionDraft((d) => ({ ...d, retractionEyebrow: val }))}
              className="text-xs font-bold uppercase tracking-wider text-[#B82E3D]"
            />
            <DirectText
              as="h1"
              editing={isDirectEditing}
              value={activeRetractionCopy.retractionTitle}
              onChange={(val) => setRetractionDraft((d) => ({ ...d, retractionTitle: val }))}
              className="font-editorial text-2xl sm:text-3xl font-bold text-[#21463A]"
            />
            <DirectText
              as="p"
              multiline
              editing={isDirectEditing}
              value={activeRetractionCopy.retractionSubtitle}
              onChange={(val) => setRetractionDraft((d) => ({ ...d, retractionSubtitle: val }))}
              className="text-xs sm:text-sm text-[#5C534A] leading-relaxed"
            />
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

              {isDirectEditing ? (
                <div className="w-full py-2.5 px-4 bg-[#C83E4D] text-white text-sm font-bold rounded-full text-center">
                  <DirectText
                    as="span"
                    editing={true}
                    value={activeRetractionCopy.retractionButtonLabel}
                    onChange={(val) => setRetractionDraft((d) => ({ ...d, retractionButtonLabel: val }))}
                    className="text-center font-bold"
                    inputClassName="!text-[#1E1B18] !bg-white/95 text-center"
                  />
                </div>
              ) : (
                <button
                  type="submit"
                  className="w-full py-3 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-sm font-bold rounded-full cursor-pointer"
                >
                  {activeRetractionCopy.retractionButtonLabel}
                </button>
              )}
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
  settings?: ShopStoreSettings;
  emptyMessage: string;
  onRequestCancellation?: (order: ShopOrder) => void;
  onOpenRetraction?: () => void;
}> = ({ orders, settings, emptyMessage, onRequestCancellation, onOpenRetraction }) => {
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [activeInvoice, setActiveInvoice] = useState<ShopInvoiceData | null>(null);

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
                        key={`${it.productId}-${it.cartLineId || idx}`}
                        className="py-1.5 border-b border-[#F2ECE1] last:border-b-0 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#1E1B18]">
                            {it.name}
                            {it.variantLabel ? ` — ${it.variantLabel}` : ''}
                            {it.sku && !it.isCustomizableBox ? ` · Réf. ${it.sku}` : ''} × {it.quantity}
                          </span>
                          <span className="font-bold tabular-nums shrink-0">
                            {formatPriceCents(it.lineTotalCents, order.currency)}
                          </span>
                        </div>
                        {it.boxMode === 'surprise' && (
                          <p className="text-[11px] text-[#5C534A] italic pl-2">
                            🎲 Mode Surprends-moi ! — Contenu mystère gardé secret ✨
                          </p>
                        )}
                        {it.boxMode === 'custom' && Array.isArray(it.boxItems) && it.boxItems.length > 0 && (
                          <ul className="text-[11px] text-[#5C534A] space-y-0.5 pl-3 border-l-2 border-[#E5DDD0]">
                            {it.boxItems.map((bi, bIdx) => (
                              <li key={`${bi.productId}-${bi.variantId || bIdx}`}>
                                • {bi.illustrationName || bi.variantLabel}
                                {bi.formatLabel ? ` — ${bi.formatLabel}` : ''}
                              </li>
                            ))}
                          </ul>
                        )}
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
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setActiveInvoice(
                            buildOrderInvoiceData(order, settings || DEFAULT_SHOP_SETTINGS)
                          )
                        }
                        className="px-3.5 py-2 rounded-xl border border-[#C6DAD2] bg-[#EEF6F3] hover:bg-[#DFECE8] text-[#21463A] font-bold cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Voir / Imprimer ma facture</span>
                      </button>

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

                    <span className="text-[11px] text-[#5C534A]">
                      Règlement :{' '}
                      <strong>{order.paymentProvider === 'paypal' ? 'PayPal' : 'SumUp (Carte)'}</strong>
                    </span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <ShopInvoiceModal invoice={activeInvoice} onClose={() => setActiveInvoice(null)} />
    </div>
  );
};

/* ============================================================================
 * 3. ORDER TRACKING VIEW (#suivi-commande)
 * ========================================================================== */
export const OrderTrackingView: React.FC<
  SharedNavProps & {
    orders: ShopOrder[];
    settings?: ShopStoreSettings;
    onSaveSettings?: (next: ShopStoreSettings) => Promise<void> | void;
    onRequestCancellation: (order: ShopOrder) => Promise<void> | void;
    onOpenRetraction: () => void;
  }
> = ({ orders, settings, onSaveSettings, onRequestCancellation, onOpenRetraction, ...nav }) => {
  const isAdmin = isAdminEmail(nav.currentUserEmail || auth.currentUser?.email || '');
  const [searchOrderNum, setSearchOrderNum] = useState('');
  const [searchEmail, setSearchEmail] = useState(nav.currentUserEmail || '');
  const [hasSearched, setHasSearched] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const defaultTrackingCopy = useMemo(
    () => ({
      trackingTitle: settings?.servicePagesCopy?.trackingTitle || 'Suivre ma commande',
      trackingSubtitle:
        settings?.servicePagesCopy?.trackingSubtitle ||
        'Saisis ton numéro de commande et l’adresse e-mail utilisée lors de l’achat.',
      trackingButtonLabel: settings?.servicePagesCopy?.trackingButtonLabel || 'Rechercher',
    }),
    [settings?.servicePagesCopy]
  );

  const [isDirectEditing, setIsDirectEditing] = useState(false);
  const [isSavingCopy, setIsSavingCopy] = useState(false);
  const [trackingDraft, setTrackingDraft] = useState(defaultTrackingCopy);

  useEffect(() => {
    if (!isDirectEditing) {
      setTrackingDraft(defaultTrackingCopy);
    }
  }, [defaultTrackingCopy, isDirectEditing]);

  const activeTrackingCopy = isDirectEditing ? trackingDraft : defaultTrackingCopy;

  const handleSaveTrackingCopy = async () => {
    if (!onSaveSettings || !settings) return;
    setIsSavingCopy(true);
    try {
      await onSaveSettings({
        ...settings,
        servicePagesCopy: {
          ...(settings.servicePagesCopy || {}),
          ...trackingDraft,
        },
        updatedAt: Date.now(),
      });
      setIsDirectEditing(false);
    } finally {
      setIsSavingCopy(false);
    }
  };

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
    <PageShell
      {...nav}
      pageTitle="Suivi de Commande"
      headerExtra={
        isAdmin && onSaveSettings && settings ? (
          <DirectEditToggleButton
            editing={isDirectEditing}
            onClick={() => {
              if (isDirectEditing) {
                setTrackingDraft(defaultTrackingCopy);
                setIsDirectEditing(false);
              } else {
                setTrackingDraft(defaultTrackingCopy);
                setIsDirectEditing(true);
              }
            }}
          />
        ) : undefined
      }
      toolbar={
        isAdmin && isDirectEditing ? (
          <DirectPageToolbar
            pageLabel="Suivi de Commande"
            isSaving={isSavingCopy}
            onSave={handleSaveTrackingCopy}
            onCancel={() => {
              setTrackingDraft(defaultTrackingCopy);
              setIsDirectEditing(false);
            }}
          />
        ) : undefined
      }
    >
      <div className="space-y-6">
        <button
          type="button"
          onClick={nav.onSwitchToShop}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C83E4D] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Retour à la boutique</span>
        </button>

        <section className={`relative bg-white rounded-[24px] p-6 sm:p-8 shadow-sm space-y-5 overflow-hidden ${isDirectEditing ? 'border-2 border-[#C83E4D]/55' : 'border border-[#D4E0DC]'}`}>
          <HollySprigCorner className="top-3 right-3 opacity-85" />
          <div className="pr-16 space-y-1">
            <DirectText
              as="h1"
              editing={isDirectEditing}
              value={activeTrackingCopy.trackingTitle}
              onChange={(val) => setTrackingDraft((d) => ({ ...d, trackingTitle: val }))}
              className="font-editorial text-2xl sm:text-3xl font-bold text-[#21463A]"
            />
            <DirectText
              as="p"
              multiline
              editing={isDirectEditing}
              value={activeTrackingCopy.trackingSubtitle}
              onChange={(val) => setTrackingDraft((d) => ({ ...d, trackingSubtitle: val }))}
              className="text-xs sm:text-sm text-[#5C534A] mt-1"
            />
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
            {isDirectEditing ? (
              <div className="px-4 py-2 bg-[#C83E4D] text-white text-sm font-bold rounded-xl inline-flex items-center justify-center gap-2">
                <Search className="w-4 h-4 shrink-0" />
                <DirectText
                  as="span"
                  editing={true}
                  value={activeTrackingCopy.trackingButtonLabel}
                  onChange={(val) => setTrackingDraft((d) => ({ ...d, trackingButtonLabel: val }))}
                  inputClassName="!text-[#1E1B18] !bg-white/95"
                />
              </div>
            ) : (
              <button
                type="submit"
                className="px-5 py-2.5 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-sm font-bold rounded-xl cursor-pointer inline-flex items-center justify-center gap-2"
              >
                <Search className="w-4 h-4" />
                <span>{activeTrackingCopy.trackingButtonLabel}</span>
              </button>
            )}
          </form>

          {notice && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900">
              {notice}
            </div>
          )}

          <OrderHistoryWithNumberClickOnly
            orders={visibleOrders}
            settings={settings}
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
    settings?: ShopStoreSettings;
    onSaveSettings?: (next: ShopStoreSettings) => Promise<void> | void;
  }
> = ({ onSaveSubscriber, subscribers, settings, onSaveSettings, ...nav }) => {
  const isAdmin = isAdminEmail(nav.currentUserEmail || auth.currentUser?.email || '');
  const [firstName, setFirstName] = useState('');
  const [email, setEmail] = useState(nav.currentUserEmail || '');
  const [consent, setConsent] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copy, setCopy] = useState(() => resolveNewsletterBlockCopy(settings));
  const [isDirectEditing, setIsDirectEditing] = useState(false);
  const [isSavingCopy, setIsSavingCopy] = useState(false);
  const [copyDraft, setCopyDraft] = useState(() => resolveNewsletterBlockCopy(settings));

  useEffect(() => {
    const resolved = resolveNewsletterBlockCopy(settings);
    setCopy(resolved);
    if (!isDirectEditing) {
      setCopyDraft(resolved);
    }
  }, [settings, isDirectEditing]);

  React.useEffect(() => {
    const onUpdated = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (detail) setCopy((prev: any) => ({ ...prev, ...detail }));
    };
    window.addEventListener('sk-newsletter-copy-updated', onUpdated);
    return () => window.removeEventListener('sk-newsletter-copy-updated', onUpdated);
  }, []);

  const activeCopy = isDirectEditing ? copyDraft : copy;

  const handleSaveCopyDirect = async () => {
    setIsSavingCopy(true);
    try {
      const nextBlock = {
        eyebrow: copyDraft.eyebrow.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.eyebrow,
        title: copyDraft.title.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.title,
        description: copyDraft.description.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.description,
        buttonLabel: copyDraft.buttonLabel.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.buttonLabel,
        consentLabel: copyDraft.consentLabel.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.consentLabel,
      };
      broadcastNewsletterCopyUpdate(nextBlock);
      setCopy(nextBlock);
      if (onSaveSettings && settings) {
        await onSaveSettings({
          ...settings,
          newsletterBlock: nextBlock,
          companySettings: {
            ...(settings.companySettings || ({} as any)),
            newsletterBlock: nextBlock,
          } as any,
          updatedAt: Date.now(),
        });
      }
      setIsDirectEditing(false);
    } finally {
      setIsSavingCopy(false);
    }
  };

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
      consentedAt: now,
      consentText: copy.consentLabel || 'Case explicite non précochée cochée sur #newsletter',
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
      consentedAt: existing?.consentedAt || now,
      consentText: existing?.consentText || 'Désinscription sur #newsletter',
      unsubscribedAt: now,
      updatedAt: now,
    });
    setFeedback('Ta désinscription a bien été prise en compte.');
  };

  return (
    <PageShell
      {...nav}
      pageTitle="La Newsletter de l’Atelier"
      headerExtra={
        isAdmin ? (
          <DirectEditToggleButton
            editing={isDirectEditing}
            onClick={() => {
              if (isDirectEditing) {
                setCopyDraft(copy);
                setIsDirectEditing(false);
              } else {
                setCopyDraft(copy);
                setIsDirectEditing(true);
              }
            }}
          />
        ) : undefined
      }
      toolbar={
        isAdmin && isDirectEditing ? (
          <DirectPageToolbar
            pageLabel="Page Newsletter"
            isSaving={isSavingCopy}
            onSave={handleSaveCopyDirect}
            onCancel={() => {
              setCopyDraft(copy);
              setIsDirectEditing(false);
            }}
          />
        ) : undefined
      }
    >
      <div className={`relative max-w-xl mx-auto bg-white rounded-[24px] p-6 sm:p-8 shadow-sm space-y-5 overflow-hidden ${isDirectEditing ? 'border-2 border-[#C83E4D]/55' : 'border border-[#D4E0DC]'}`}>
        <HollySprigCorner className="top-3 right-3 opacity-85" />
        <div className="space-y-1.5 pr-12">
          <div className="inline-flex items-center gap-2 w-full">
            <div className="w-11 h-11 rounded-2xl bg-[#EEF6F3] text-[#21463A] flex items-center justify-center shrink-0">
              <Mail className="w-5 h-5" />
            </div>
            {(activeCopy.eyebrow || isDirectEditing) && (
              <DirectText
                as="span"
                editing={isDirectEditing}
                value={activeCopy.eyebrow}
                onChange={(val) => setCopyDraft((d) => ({ ...d, eyebrow: val }))}
                placeholder="Sur-titre newsletter"
                className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#B82E3D]"
              />
            )}
          </div>
          <DirectText
            as="h1"
            editing={isDirectEditing}
            value={activeCopy.title || 'S’inscrire à la newsletter'}
            onChange={(val) => setCopyDraft((d) => ({ ...d, title: val }))}
            className="font-editorial text-2xl sm:text-3xl font-bold text-[#21463A]"
          />
          <DirectText
            as="p"
            multiline
            editing={isDirectEditing}
            value={activeCopy.description}
            onChange={(val) => setCopyDraft((d) => ({ ...d, description: val }))}
            className="text-xs sm:text-sm text-[#5C534A] leading-relaxed whitespace-pre-line"
          />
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
            <span className="flex-1 min-w-0">
              <DirectText
                as="span"
                multiline
                editing={isDirectEditing}
                value={activeCopy.consentLabel}
                onChange={(val) => setCopyDraft((d) => ({ ...d, consentLabel: val }))}
              />
            </span>
          </label>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {isDirectEditing ? (
              <div className="px-5 py-2.5 bg-[#C83E4D] text-white text-sm font-bold rounded-full">
                <DirectText
                  as="span"
                  editing={true}
                  value={activeCopy.buttonLabel || 'Je m’inscris'}
                  onChange={(val) => setCopyDraft((d) => ({ ...d, buttonLabel: val }))}
                  inputClassName="!text-[#1E1B18] !bg-white/95"
                />
              </div>
            ) : (
              <button
                type="submit"
                className="px-6 py-3 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-sm font-bold rounded-full cursor-pointer"
              >
                {activeCopy.buttonLabel || 'Je m’inscris'}
              </button>
            )}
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
    subscriptions?: ShopSubscription[];
    shopSettings?: ShopStoreSettings;
    customers: ShopCustomerProfile[];
    newsletterSubscribers: ShopNewsletterSubscriber[];
    completedPostLogs?: PostInteractionLog[];
    onSaveCustomer: (customer: ShopCustomerProfile) => Promise<void> | void;
    onSaveSubscription?: (sub: ShopSubscription) => Promise<void> | void;
    onSaveNewsletterSubscriber: (sub: ShopNewsletterSubscriber) => Promise<void> | void;
    onRequestCancellation: (order: ShopOrder) => Promise<void> | void;
    onOpenRetraction: () => void;
  }
> = ({
  orders,
  subscriptions = [],
  shopSettings,
  customers,
  newsletterSubscribers,
  completedPostLogs = [],
  onSaveCustomer,
  onSaveSubscription,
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
  const [firstNameInput, setFirstNameInput] = useState('');
  const [lastNameInput, setLastNameInput] = useState('');
  const [signupBirthDate, setSignupBirthDate] = useState('');
  const [signupNewsletter, setSignupNewsletter] = useState(false);
  const [authMsg, setAuthMsg] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [editingSubAddressId, setEditingSubAddressId] = useState<string | null>(null);
  const [subAddrDraft, setSubAddrDraft] = useState<{
    addressLine1: string;
    postalCode: string;
    city: string;
    countryCode: ShopCustomerAddress['countryCode'];
  }>({ addressLine1: '', postalCode: '', city: '', countryCode: 'FR' });
  const [confirmCancelSub, setConfirmCancelSub] = useState<{
    subId: string;
    mode: 'period_end' | 'immediate';
  } | null>(null);
  const [subActionBusyId, setSubActionBusyId] = useState<string | null>(null);
  const [expandedSubHistoryId, setExpandedSubHistoryId] = useState<string | null>(null);
  const [activeSubInvoice, setActiveSubInvoice] = useState<ShopInvoiceData | null>(null);
  const [updatingPaymentSubId, setUpdatingPaymentSubId] = useState<string | null>(null);
  const [archiveRewards, setArchiveRewards] = useState<MemberArchiveReward[]>([]);
  const [archiveRewardsLoaded, setArchiveRewardsLoaded] = useState<boolean>(false);
  const [activeArchiveModalReward, setActiveArchiveModalReward] = useState<MemberArchiveReward | null>(null);

  const isAdminAccount = isAdminEmail(loggedEmail);
  const [accountPreviewMode, setAccountPreviewMode] = useState<AccountPreviewMode>('actual');
  const [accountTab, setAccountTab] = useState<'orders' | 'mailclub' | 'profile'>('orders');
  const [previewSubOverrides, setPreviewSubOverrides] = useState<Record<string, Partial<ShopSubscription>>>({});
  const [formulaPanelSubId, setFormulaPanelSubId] = useState<string | null>(null);
  const [selectedTargetFormulaId, setSelectedTargetFormulaId] = useState<string>('');
  const [formulaChangeAcknowledged, setFormulaChangeAcknowledged] = useState<boolean>(false);
  const [pausePanelSubId, setPausePanelSubId] = useState<string | null>(null);
  const [selectedPauseMonths, setSelectedPauseMonths] = useState<number>(1);
  const [manageSubId, setManageSubId] = useState<string | null>(null);
  const [mailClubFormulas, setMailClubFormulas] = useState<
    { id: string; name: string; baseAmountCents: number; priceLabel: string }[]
  >([
    { id: 'formule-lettre', name: 'Voyageur', baseAmountCents: 1200, priceLabel: '12 € / mois' },
    { id: 'formule-mousquetaires', name: 'Résident', baseAmountCents: 1600, priceLabel: '16 € / mois' },
  ]);

  useEffect(() => {
    let active = true;
    const parseFormulas = (raw: any[]) =>
      raw
        .map((f: any) => {
          const id = String(f?.id || '').trim();
          const name = String(f?.name || '').trim();
          const priceLabel = String(f?.priceLabel || '').trim();
          const m = /(\d+(?:[.,]\d{1,2})?)/.exec(priceLabel);
          const euros = m ? Number(m[1].replace(',', '.')) : 0;
          const baseAmountCents = Number.isFinite(euros) && euros > 0 ? Math.round(euros * 100) : 0;
          if (!id || !name || baseAmountCents <= 0) return null;
          return { id, name, baseAmountCents, priceLabel };
        })
        .filter(Boolean) as { id: string; name: string; baseAmountCents: number; priceLabel: string }[];

    fetch('/api/mail-club-settings')
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        const raw = Array.isArray(d?.settings?.formulas) ? d.settings.formulas : [];
        const parsed = parseFormulas(raw);
        if (parsed.length > 0) setMailClubFormulas(parsed);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!loggedEmail || !auth.currentUser) {
      setArchiveRewards([]);
      setArchiveRewardsLoaded(true);
      return;
    }
    let active = true;
    setArchiveRewardsLoaded(false);
    fetchMyArchiveRewards(isAdminAccount ? accountPreviewMode : 'actual')
      .then((list) => {
        if (active) setArchiveRewards(list);
      })
      .catch(() => {
        if (active) setArchiveRewards([]);
      })
      .finally(() => {
        if (active) setArchiveRewardsLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [loggedEmail, completedPostLogs.length, isAdminAccount, accountPreviewMode]);

  const mailClubSeenStorageKey = useMemo(() => {
    const id = String(fbUser?.uid || loggedEmail || '').trim().toLowerCase();
    return id ? `sk_mailclub_seen_items_${id}` : '';
  }, [fbUser?.uid, loggedEmail]);
  const [mailClubItemKeys, setMailClubItemKeys] = useState<string[]>([]);
  const [seenMailClubKeys, setSeenMailClubKeys] = useState<string[]>([]);
  const [seenMailClubReady, setSeenMailClubReady] = useState<boolean>(false);

  useEffect(() => {
    if (!mailClubSeenStorageKey) {
      setSeenMailClubKeys([]);
      setSeenMailClubReady(false);
      return;
    }
    try {
      const raw = localStorage.getItem(mailClubSeenStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      setSeenMailClubKeys(Array.isArray(parsed) ? parsed.filter((v) => typeof v === 'string') : []);
    } catch {
      setSeenMailClubKeys([]);
    }
    setSeenMailClubReady(true);
  }, [mailClubSeenStorageKey]);

  useEffect(() => {
    const effectiveMode: AccountPreviewMode = isAdminAccount ? accountPreviewMode : 'actual';
    if (!loggedEmail || !auth.currentUser || effectiveMode !== 'actual') {
      setMailClubItemKeys([]);
      return;
    }
    let active = true;
    Promise.all([
      fetchMyStampBooklet('actual').catch(() => null),
      fetchMyMailClubEditions('actual').catch(() => null),
    ]).then(([booklet, editionsRes]) => {
      if (!active) return;
      const keys = new Set<string>();
      for (const s of booklet?.stamps || []) {
        if (s?.unlocked && s?.id) {
          keys.add(`stamp:${s.id}`);
        }
      }
      for (const r of archiveRewards) {
        if (r?.id) {
          keys.add(`archive:${r.id}`);
        }
      }
      for (const ed of editionsRes?.editions || []) {
        for (const p of ed?.perks || []) {
          if (p?.id) {
            keys.add(`perk:${p.id}`);
          }
        }
        if (ed?.hasNewPerk && ed?.monthKey) {
          keys.add(`edition_new:${ed.monthKey}`);
        }
      }
      setMailClubItemKeys(Array.from(keys));
    });
    return () => {
      active = false;
    };
  }, [loggedEmail, completedPostLogs.length, subscriptions.length, archiveRewards, isAdminAccount, accountPreviewMode]);

  const mailClubUnreadCount = useMemo(() => {
    if (!seenMailClubReady) return 0;
    const effectiveMode: AccountPreviewMode = isAdminAccount ? accountPreviewMode : 'actual';
    if (effectiveMode !== 'actual') return 0;
    const seenSet = new Set(seenMailClubKeys);
    return mailClubItemKeys.filter((k) => !seenSet.has(k)).length;
  }, [seenMailClubReady, seenMailClubKeys, mailClubItemKeys, isAdminAccount, accountPreviewMode]);

  const markMailClubItemsSeen = () => {
    if (!mailClubSeenStorageKey || mailClubItemKeys.length === 0) return;
    const merged = Array.from(new Set([...seenMailClubKeys, ...mailClubItemKeys]));
    setSeenMailClubKeys(merged);
    try {
      localStorage.setItem(mailClubSeenStorageKey, JSON.stringify(merged));
    } catch {
      // Ignore storage quota errors
    }
  };
  const [paymentUpdateSession, setPaymentUpdateSession] = useState<{
    subId: string;
    checkoutId: string;
    sumupCustomerId: string;
    mode: string;
    testMode: boolean;
  } | null>(null);
  const [paymentUpdateError, setPaymentUpdateError] = useState<string | null>(null);
  const [paymentUpdateBusy, setPaymentUpdateBusy] = useState(false);

  const existingProfile = useMemo(
    () => customers.find((c) => c.email.toLowerCase() === loggedEmail) || null,
    [customers, loggedEmail]
  );

  const existingNewsletter = useMemo(
    () => newsletterSubscribers.find((s) => s.email.toLowerCase() === loggedEmail) || null,
    [newsletterSubscribers, loggedEmail]
  );

  const fallbackInitialNameParts = (existingProfile?.fullName || fbUser?.displayName || '').trim().split(/\s+/).filter(Boolean);
  const [profileFirstName, setProfileFirstName] = useState(
    existingProfile?.firstName || fallbackInitialNameParts[0] || ''
  );
  const [profileLastName, setProfileLastName] = useState(
    existingProfile?.lastName || fallbackInitialNameParts.slice(1).join(' ') || ''
  );
  const profileFullName = `${profileFirstName.trim()} ${profileLastName.trim()}`.trim();
  const [profilePhone, setProfilePhone] = useState(existingProfile?.phone || '');
  const [profileBirthDate, setProfileBirthDate] = useState(existingProfile?.birthDate || '');
  const [addr1, setAddr1] = useState(
    existingProfile?.shippingAddress?.addressLine1 ||
      existingProfile?.savedAddresses?.[0]?.addressLine1 ||
      ''
  );
  const [postalCode, setPostalCode] = useState(
    existingProfile?.shippingAddress?.postalCode ||
      existingProfile?.savedAddresses?.[0]?.postalCode ||
      ''
  );
  const [city, setCity] = useState(
    existingProfile?.shippingAddress?.city ||
      existingProfile?.savedAddresses?.[0]?.city ||
      ''
  );
  const lastSyncedProfileIdRef = React.useRef<string>('');

  useEffect(() => {
    if (!existingProfile) return;
    const primaryAddr = existingProfile.shippingAddress || existingProfile.savedAddresses?.[0];
    const sig = `${existingProfile.id}|${existingProfile.updatedAt || 0}|${primaryAddr?.addressLine1 || ''}`;
    if (lastSyncedProfileIdRef.current === sig) return;
    const parts = (existingProfile.fullName || fbUser?.displayName || '').trim().split(/\s+/).filter(Boolean);
    setProfileFirstName((prev) => prev || existingProfile.firstName || parts[0] || '');
    setProfileLastName((prev) => prev || existingProfile.lastName || parts.slice(1).join(' ') || '');
    setProfilePhone((prev) => prev || existingProfile.phone || primaryAddr?.phone || '');
    setProfileBirthDate((prev) => prev || existingProfile.birthDate || '');
    setAddr1((prev) => prev || primaryAddr?.addressLine1 || '');
    setPostalCode((prev) => prev || primaryAddr?.postalCode || '');
    setCity((prev) => prev || primaryAddr?.city || '');
    lastSyncedProfileIdRef.current = sig;
  }, [existingProfile, fbUser?.displayName]);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [showDeletionForm, setShowDeletionForm] = useState(false);
  const [deletionReason, setDeletionReason] = useState('');
  const [deletionConfirmChecked, setDeletionConfirmChecked] = useState(false);
  const [deletionSubmitting, setDeletionSubmitting] = useState(false);
  const [deletionError, setDeletionError] = useState<string | null>(null);

  const myOrders = useMemo(
    () =>
      loggedEmail
        ? orders
            .filter((o) => o.customer.email.trim().toLowerCase() === loggedEmail)
            .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
        : [],
    [orders, loggedEmail]
  );

  const mySubscriptions = useMemo(
    () =>
      loggedEmail
        ? subscriptions
            .filter(
              (s) => (s.customerEmail || s.customer?.email || '').trim().toLowerCase() === loggedEmail
            )
            .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
        : [],
    [subscriptions, loggedEmail]
  );

  const mailClubAccess = useMemo(
    () => resolveCustomerMailClubAccess(mySubscriptions),
    [mySubscriptions]
  );

  const effectiveMailClubAccess = useMemo(() => {
    if (!isAdminAccount || accountPreviewMode === 'actual') return mailClubAccess;
    if (accountPreviewMode === 'non_subscriber') {
      return {
        ...mailClubAccess,
        hasAccess: false,
        allowedAudiences: [] as ('all' | 'voyageur' | 'resident')[],
      };
    }
    if (accountPreviewMode === 'voyageur') {
      return {
        ...mailClubAccess,
        hasAccess: true,
        allowedAudiences: ['all', 'voyageur'] as ('all' | 'voyageur' | 'resident')[],
      };
    }
    return {
      ...mailClubAccess,
      hasAccess: true,
      allowedAudiences: ['all', 'voyageur', 'resident'] as ('all' | 'voyageur' | 'resident')[],
    };
  }, [isAdminAccount, accountPreviewMode, mailClubAccess]);

  const displayedSubscriptions = useMemo<ShopSubscription[]>(() => {
    if (!isAdminAccount || accountPreviewMode === 'actual') return mySubscriptions;
    if (accountPreviewMode === 'non_subscriber') return [];

    const isResident = accountPreviewMode === 'resident';
    const previewKey = isResident ? 'resident' : 'voyageur';
    const baseFormula =
      mailClubFormulas.find((f) =>
        isResident
          ? f.id === 'formule-mousquetaires' || f.name.toLowerCase().includes('résident')
          : f.id === 'formule-lettre' || f.name.toLowerCase().includes('voyageur')
      ) ||
      mailClubFormulas[isResident ? 1 : 0] ||
      mailClubFormulas[0];

    const now = Date.now();
    const nextMonth = new Date(now);
    nextMonth.setMonth(nextMonth.getMonth() + 1);
    nextMonth.setDate(1);
    nextMonth.setHours(10, 0, 0, 0);

    const baseSub: ShopSubscription = {
      id: isResident ? 'preview-sub-resident' : 'preview-sub-voyageur',
      subscriptionNumber: isResident ? 'MC-APERCU-RES' : 'MC-APERCU-VOY',
      formulaId: baseFormula?.id || (isResident ? 'formule-mousquetaires' : 'formule-lettre'),
      formulaName: baseFormula?.name || (isResident ? 'Résident' : 'Voyageur'),
      amountCents: baseFormula?.baseAmountCents || (isResident ? 1600 : 1200),
      baseAmountCents: baseFormula?.baseAmountCents || (isResident ? 1600 : 1200),
      currency: 'EUR',
      interval: 'month',
      planType: 'recurring_monthly',
      startMonthLabel: 'Janvier 2027',
      status: 'active',
      customerEmail: loggedEmail || 'apercu@clubsticky.fr',
      customer: {
        fullName: isResident ? 'Membre Résident (test)' : 'Membre Voyageur (test)',
        email: loggedEmail || 'apercu@clubsticky.fr',
        addressLine1: '12 rue du Moulin',
        postalCode: '59000',
        city: 'Valbrume',
        countryCode: 'FR',
      },
      cardBrand: 'VISA',
      cardLast4: '4242',
      isTest: true,
      mandateAcceptedAt: now,
      startedAt: now,
      currentPeriodStartAt: now,
      nextBillingAt: nextMonth.getTime(),
      billingHistory: [],
      createdAt: now,
      updatedAt: now,
    };

    const override = previewSubOverrides[previewKey];
    return [override ? { ...baseSub, ...override } : baseSub];
  }, [isAdminAccount, accountPreviewMode, mySubscriptions, loggedEmail, mailClubFormulas, previewSubOverrides]);

  const [currentExclusive, setCurrentExclusive] = useState<MailClubMonthlyExclusive | null>(null);
  const [showExclusiveModal, setShowExclusiveModal] = useState(false);
  const [selectedExclusiveItemId, setSelectedExclusiveItemId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!fbUser || !effectiveMailClubAccess.hasAccess) {
      setCurrentExclusive(null);
      return;
    }
    void loadCurrentMailClubExclusive()
      .then((docData) => {
        if (!cancelled) setCurrentExclusive(docData);
      })
      .catch(() => {
        if (!cancelled) setCurrentExclusive(null);
      });
    return () => {
      cancelled = true;
    };
  }, [fbUser?.uid, effectiveMailClubAccess.hasAccess]);

  const visibleExclusiveItems = useMemo(
    () =>
      currentExclusive
        ? filterExclusiveItemsForMember(
            currentExclusive.items,
            effectiveMailClubAccess.allowedAudiences
          )
        : [],
    [currentExclusive, effectiveMailClubAccess.allowedAudiences]
  );

  const exclusiveEditionDates = useMemo(
    () => (currentExclusive ? formatExclusiveLifecycleDates(currentExclusive) : null),
    [currentExclusive]
  );

  const showTimedNotice = (msg: string, ms = 4500) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(null), ms);
  };

  const applyPreviewSubscriptionPatch = (sub: ShopSubscription, patch: Partial<ShopSubscription>) => {
    const key = sub.id.includes('resident') ? 'resident' : 'voyageur';
    setPreviewSubOverrides((prev) => ({
      ...prev,
      [key]: { ...(prev[key] || {}), ...patch, updatedAt: Date.now() },
    }));
  };

  const callSubscriptionSelfService = async (
    sub: ShopSubscription,
    payload: Record<string, any>
  ): Promise<{ subscription: ShopSubscription; message: string } | null> => {
    const token = await auth.currentUser?.getIdToken().catch(() => null);
    if (!token) throw new Error('Reconnecte-toi pour modifier ton abonnement.');
    const res = await fetch('/api/sumup/subscription/self-service', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ subscriptionId: sub.id, ...payload }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      throw new Error(data?.error || 'Impossible de mettre à jour ton abonnement.');
    }
    const updatedSub = data.subscription as ShopSubscription;
    if (onSaveSubscription && updatedSub) {
      await onSaveSubscription(updatedSub);
    }
    return { subscription: updatedSub, message: String(data.message || 'Abonnement mis à jour.') };
  };

  const addMonthsClient = (baseMs: number, months: number): number => {
    const d = new Date(baseMs);
    const day = d.getDate();
    d.setMonth(d.getMonth() + months);
    if (d.getDate() < day) d.setDate(0);
    return d.getTime();
  };

  const handlePauseWithDuration = async (sub: ShopSubscription, months: number) => {
    setSubActionBusyId(sub.id);
    try {
      const now = Date.now();
      if (sub.id.startsWith('preview-sub-')) {
        const baseStart = sub.nextBillingAt && sub.nextBillingAt > now ? sub.nextBillingAt : now;
        const pausedUntil = months > 0 ? addMonthsClient(baseStart, months) : undefined;
        applyPreviewSubscriptionPatch(sub, {
          status: 'paused',
          pausedAt: now,
          pauseMonths: months > 0 ? months : undefined,
          pausedUntil,
        });
        setPausePanelSubId(null);
        showTimedNotice(
          months > 0 && pausedUntil
            ? `(Aperçu) Abonnement mis en pause ${months} mois — reprise prévue le ${new Date(pausedUntil).toLocaleDateString('fr-FR')}.`
            : '(Aperçu) Abonnement mis en pause (reprise manuelle uniquement).'
        );
        return;
      }
      const result = await callSubscriptionSelfService(sub, { action: 'set_pause', months });
      setPausePanelSubId(null);
      if (result) showTimedNotice(result.message);
    } catch (err: any) {
      showTimedNotice(err?.message || 'Erreur lors de la mise en pause.');
    } finally {
      setSubActionBusyId(null);
    }
  };

  const handleResumeSubscription = async (sub: ShopSubscription) => {
    setSubActionBusyId(sub.id);
    try {
      const now = Date.now();
      if (sub.id.startsWith('preview-sub-')) {
        applyPreviewSubscriptionPatch(sub, {
          status: 'active',
          pausedAt: undefined,
          pauseMonths: undefined,
          pausedUntil: undefined,
        });
        setPausePanelSubId(null);
        showTimedNotice('(Aperçu) Abonnement repris avec succès !');
        return;
      }
      const result = await callSubscriptionSelfService(sub, { action: 'resume' });
      setPausePanelSubId(null);
      if (result) showTimedNotice(result.message);
    } catch (err: any) {
      showTimedNotice(err?.message || 'Erreur lors de la reprise.');
    } finally {
      setSubActionBusyId(null);
    }
  };

  const handleConfirmFormulaChange = async (sub: ShopSubscription) => {
    if (!selectedTargetFormulaId || !formulaChangeAcknowledged) return;
    const targetFormula = mailClubFormulas.find((f) => f.id === selectedTargetFormulaId);
    if (!targetFormula) return;
    setSubActionBusyId(sub.id);
    try {
      const now = Date.now();
      const effectiveAt =
        sub.nextBillingAt && sub.nextBillingAt > now
          ? sub.nextBillingAt
          : addMonthsClient(new Date(new Date(now).setDate(1)).getTime(), 1);
      if (sub.id.startsWith('preview-sub-')) {
        const shippingCents = Number(sub.shippingCents || 0);
        applyPreviewSubscriptionPatch(sub, {
          pendingFormulaId: targetFormula.id,
          pendingFormulaName: targetFormula.name,
          pendingBaseAmountCents: targetFormula.baseAmountCents,
          pendingAmountCents: targetFormula.baseAmountCents + shippingCents,
          pendingFormulaEffectiveAt: effectiveAt,
          pendingFormulaRequestedAt: now,
        });
        setFormulaPanelSubId(null);
        setFormulaChangeAcknowledged(false);
        showTimedNotice(
          `(Aperçu) Changement vers ${targetFormula.name} programmé pour le ${new Date(effectiveAt).toLocaleDateString('fr-FR')}.`
        );
        return;
      }
      const result = await callSubscriptionSelfService(sub, {
        action: 'change_formula',
        targetFormulaId: targetFormula.id,
      });
      setFormulaPanelSubId(null);
      setFormulaChangeAcknowledged(false);
      if (result) showTimedNotice(result.message);
    } catch (err: any) {
      showTimedNotice(err?.message || 'Erreur lors du changement de formule.');
    } finally {
      setSubActionBusyId(null);
    }
  };

  const handleCancelPendingFormulaChange = async (sub: ShopSubscription) => {
    setSubActionBusyId(sub.id);
    try {
      if (sub.id.startsWith('preview-sub-')) {
        applyPreviewSubscriptionPatch(sub, {
          pendingFormulaId: undefined,
          pendingFormulaName: undefined,
          pendingBaseAmountCents: undefined,
          pendingAmountCents: undefined,
          pendingFormulaEffectiveAt: undefined,
          pendingFormulaRequestedAt: undefined,
        });
        showTimedNotice('(Aperçu) Changement de formule annulé.');
        return;
      }
      const result = await callSubscriptionSelfService(sub, { action: 'cancel_formula_change' });
      if (result) showTimedNotice(result.message);
    } catch (err: any) {
      showTimedNotice(err?.message || 'Impossible d’annuler le changement de formule.');
    } finally {
      setSubActionBusyId(null);
    }
  };

  const handleSaveSubscriptionAddress = async (e: React.FormEvent, sub: ShopSubscription) => {
    e.preventDefault();
    setSubActionBusyId(sub.id);
    try {
      const nextAddr = {
        addressLine1: subAddrDraft.addressLine1.trim(),
        postalCode: subAddrDraft.postalCode.trim(),
        city: subAddrDraft.city.trim(),
        countryCode: subAddrDraft.countryCode,
      };
      if (sub.id.startsWith('preview-sub-')) {
        applyPreviewSubscriptionPatch(sub, {
          customer: { ...sub.customer, ...nextAddr },
        });
        setEditingSubAddressId(null);
        showTimedNotice('(Aperçu) Adresse de livraison mise à jour.');
        return;
      }
      const result = await callSubscriptionSelfService(sub, {
        action: 'update_address',
        ...nextAddr,
      });
      setEditingSubAddressId(null);
      if (result) showTimedNotice(result.message);
    } catch (err: any) {
      showTimedNotice(err?.message || 'Erreur lors de la mise à jour de l’adresse.');
    } finally {
      setSubActionBusyId(null);
    }
  };

  const handleConfirmCancelSubscription = async (
    sub: ShopSubscription,
    cancelMode: 'period_end' | 'immediate'
  ) => {
    setSubActionBusyId(sub.id);
    try {
      if (sub.id.startsWith('preview-sub-')) {
        const now = Date.now();
        applyPreviewSubscriptionPatch(sub, {
          status: cancelMode === 'immediate' ? 'cancelled' : sub.status,
          cancelAtPeriodEnd: cancelMode === 'period_end',
          cancelledAt: cancelMode === 'immediate' ? now : undefined,
        });
        setConfirmCancelSub(null);
        showTimedNotice(
          cancelMode === 'immediate'
            ? '(Aperçu) Abonnement résilié immédiatement.'
            : '(Aperçu) Résiliation programmée à la fin du mois en cours.'
        );
        return;
      }
      const res = await fetch('/api/sumup/subscription/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subscriptionId: sub.id,
          subscription: sub,
          sumupCustomerId: sub.sumupCustomerId,
          sumupPaymentToken: sub.sumupPaymentToken,
          isTest: sub.isTest,
          cancelMode,
          cancelReason: 'Résiliation en 1 clic depuis Mon espace client',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Impossible de finaliser la résiliation.');
      }

      const now = Date.now();
      const updatedSub: ShopSubscription = data.subscription
        ? data.subscription
        : {
            ...sub,
            status: cancelMode === 'immediate' ? 'cancelled' : sub.status,
            cancelAtPeriodEnd: cancelMode === 'period_end',
            cancelledAt: cancelMode === 'immediate' ? now : sub.cancelledAt,
            cancelReason: 'Résiliation en 1 clic depuis Mon espace client',
            updatedAt: now,
          };

      await onSaveSubscription?.(updatedSub);

      if (!data.subscription) {
        await sendShopTemplateEmail({
          settings: shopSettings,
          templateKey: 'subscription_cancelled',
          to: updatedSub.customerEmail,
          variables: buildSubscriptionEmailVariables(updatedSub),
          isTest: Boolean(updatedSub.isTest),
        });
      }

      setConfirmCancelSub(null);
      showTimedNotice(
        cancelMode === 'immediate'
          ? `Ton abonnement ${sub.subscriptionNumber} est résilié immédiatement.`
          : `Résiliation confirmée : aucun prochain prélèvement ne sera effectué après la fin du mois en cours.`
      );
    } catch (err: any) {
      setSavedNotice(err?.message || 'Erreur lors de la résiliation.');
    } finally {
      setSubActionBusyId(null);
    }
  };

  const handleOpenUpdatePaymentMethod = async (sub: ShopSubscription) => {
    if (updatingPaymentSubId === sub.id) {
      setUpdatingPaymentSubId(null);
      setPaymentUpdateSession(null);
      setPaymentUpdateError(null);
      return;
    }
    setUpdatingPaymentSubId(sub.id);
    setPaymentUpdateSession(null);
    setPaymentUpdateError(null);
    setPaymentUpdateBusy(true);
    try {
      const res = await fetch('/api/sumup/subscription/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subscriptionNumber: `${sub.subscriptionNumber}-CARD`,
          sumupCustomerId: sub.sumupCustomerId,
          formulaName: sub.formulaName,
          amountCents: sub.amountCents,
          currency: sub.currency || 'EUR',
          description: `Mise à jour carte Mail Club ${sub.formulaName} (${sub.subscriptionNumber})`,
          customer: sub.customer,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success || !data?.checkoutId) {
        throw new Error(data?.error || 'Impossible d’initialiser le module de mise à jour de carte.');
      }
      setPaymentUpdateSession({
        subId: sub.id,
        checkoutId: data.checkoutId,
        sumupCustomerId: data.sumupCustomerId || sub.sumupCustomerId || '',
        mode: data.mode || 'live',
        testMode: Boolean(data.testMode),
      });

      if (data.mode !== 'sandbox_simulator') {
        const ensureSdk = () =>
          new Promise<void>((resolve, reject) => {
            if ((window as any).SumUpCard) return resolve();
            const s = document.createElement('script');
            s.src = 'https://gateway.sumup.com/gateway/ecom/card/v2/sdk.js';
            s.async = true;
            s.onload = () => resolve();
            s.onerror = () => reject(new Error('Impossible de charger le module sécurisé SumUp.'));
            document.head.appendChild(s);
          });
        await ensureSdk();
        setTimeout(() => {
          const mountId = `sumup-update-card-${sub.id}`;
          if ((window as any).SumUpCard && document.getElementById(mountId)) {
            (window as any).SumUpCard.mount({
              id: mountId,
              checkoutId: data.checkoutId,
              locale: 'fr-FR',
              showFooter: false,
              amount: (sub.amountCents / 100).toFixed(2),
              currency: sub.currency || 'EUR',
              onResponse: (type: string) => {
                if (type === 'success' || type === 'sent') {
                  void handleVerifyUpdatedPaymentMethod(
                    sub,
                    data.checkoutId,
                    data.sumupCustomerId || sub.sumupCustomerId || '',
                    'PAID'
                  );
                } else if (type === 'error' || type === 'fail') {
                  setPaymentUpdateError('La carte a été refusée ou l’authentification 3D Secure a échoué.');
                }
              },
            });
          }
        }, 120);
      }
    } catch (err: any) {
      setPaymentUpdateError(err?.message || 'Erreur lors de l’ouverture du module de carte.');
    } finally {
      setPaymentUpdateBusy(false);
    }
  };

  const handleVerifyUpdatedPaymentMethod = async (
    sub: ShopSubscription,
    checkoutId: string,
    sumupCustomerId: string,
    simulatedOutcome: 'PAID' | 'FAILED' = 'PAID'
  ) => {
    setPaymentUpdateBusy(true);
    setPaymentUpdateError(null);
    try {
      const res = await fetch('/api/sumup/subscription/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          checkoutId,
          sumupCustomerId,
          simulatedOutcome,
          updateExistingSubId: sub.id,
          subscription: sub,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Impossible de vérifier la nouvelle carte.');
      }
      if (!data.paid) {
        setPaymentUpdateError(data?.message || 'La validation de la nouvelle carte n’a pas abouti.');
        return;
      }
      const nextSub: ShopSubscription = data.confirmedSubscription || {
        ...sub,
        paymentProvider: 'sumup',
        status: 'active',
        sumupCustomerId: data.sumupCustomerId || sumupCustomerId || sub.sumupCustomerId,
        sumupPaymentToken: data.sumupPaymentToken || sub.sumupPaymentToken,
        cardBrand: data.cardBrand || 'CARTE',
        cardLast4: data.cardLast4 || sub.cardLast4,
        failedAttempts: 0,
        lastError: undefined,
        updatedAt: Date.now(),
      };
      await onSaveSubscription?.(nextSub);
      setUpdatingPaymentSubId(null);
      setPaymentUpdateSession(null);
      setSavedNotice(
        `Ton nouveau moyen de paiement (${nextSub.cardBrand || 'Carte'} •••• ${
          nextSub.cardLast4 || '4242'
        }) est enregistré et ton abonnement est actif !`
      );
      setTimeout(() => setSavedNotice(null), 4500);
    } catch (err: any) {
      setPaymentUpdateError(err?.message || 'Erreur lors de la sauvegarde du nouveau moyen de paiement.');
    } finally {
      setPaymentUpdateBusy(false);
    }
  };

  const formatAuthError = (err: any, context: 'login' | 'signup' | 'reset' | 'google'): string => {
    const code: string = err?.code || '';
    if (code === 'auth/operation-not-allowed') {
      if (context === 'google') {
        return 'La connexion Google n’est pas encore activée dans la console Firebase Authentication.';
      }
      return 'La connexion par e-mail et mot de passe n’est pas encore activée dans Firebase. En attendant, utilise « Continuer avec Google » ci-dessous.';
    }
    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found'
    ) {
      return 'Adresse e-mail ou mot de passe incorrect.';
    }
    if (code === 'auth/email-already-in-use') {
      return 'Cette adresse e-mail possède déjà un compte. Passe sur l’onglet « Connexion ».';
    }
    if (code === 'auth/invalid-email') {
      return 'Adresse e-mail invalide.';
    }
    if (code === 'auth/weak-password') {
      return 'Choisis un mot de passe d’au moins 6 caractères.';
    }
    if (code === 'auth/too-many-requests') {
      return 'Trop de tentatives. Patiente quelques minutes avant de réessayer.';
    }
    if (code === 'auth/popup-closed-by-user') {
      return 'Fenêtre de connexion Google fermée avant la fin.';
    }
    if (code === 'auth/popup-blocked') {
      return 'La fenêtre Google a été bloquée par ton navigateur. Autorise les fenêtres pop-up pour ce site.';
    }
    if (code === 'auth/unauthorized-domain') {
      return 'Ce nom de domaine n’est pas encore autorisé dans Firebase Authentication.';
    }
    if (context === 'login') return err?.message || 'Connexion impossible.';
    if (context === 'signup') return err?.message || 'Création de compte impossible.';
    if (context === 'reset') return err?.message || 'Impossible d’envoyer le lien.';
    return err?.message || 'Connexion Google impossible.';
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthMsg(null);
    setBusy(true);
    try {
      await signInWithEmailAndPassword(auth, emailInput.trim(), passwordInput);
    } catch (err: any) {
      setAuthError(formatAuthError(err, 'login'));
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
      const cleanFirst = firstNameInput.trim();
      const cleanLast = lastNameInput.trim();
      const cleanFullName = `${cleanFirst} ${cleanLast}`.trim() || cleanEmail.split('@')[0];
      await onSaveCustomer({
        id: `cust_${cleanEmail.replace(/[^a-z0-9]/g, '_')}`,
        uid: cred.user.uid,
        firstName: cleanFirst || cleanEmail.split('@')[0],
        lastName: cleanLast,
        email: cleanEmail,
        fullName: cleanFullName,
        ...(signupBirthDate.trim() ? { birthDate: signupBirthDate.trim() } : {}),
        newsletterSubscribed: signupNewsletter,
        newsletterOptIn: signupNewsletter,
        ...(signupNewsletter ? { newsletterConsentAt: now } : {}),
        createdAt: now,
        updatedAt: now,
      });
      if (signupNewsletter) {
        await onSaveNewsletterSubscriber({
          id: `nl_${cleanEmail.replace(/[^a-z0-9]/g, '_')}`,
          email: cleanEmail,
          firstName: cleanFirst || undefined,
          status: 'subscribed',
          source: 'account_signup',
          consentAt: now,
          consentProof: 'Case optionnelle cochée lors de la création de compte',
          updatedAt: now,
        });
      }
      setAuthMsg('Compte créé ! Un e-mail de vérification vient de t’être envoyé.');
    } catch (err: any) {
      setAuthError(formatAuthError(err, 'signup'));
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
      setAuthError(formatAuthError(err, 'reset'));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loggedEmail) return;
    const now = Date.now();
    const cleanFirst = profileFirstName.trim();
    const cleanLast = profileLastName.trim();
    const resolvedFullName =
      `${cleanFirst} ${cleanLast}`.trim() || existingProfile?.fullName || loggedEmail.split('@')[0];
    await onSaveCustomer({
      ...(existingProfile || {
        id: `cust_${loggedEmail.replace(/[^a-z0-9]/g, '_')}`,
        email: loggedEmail,
        newsletterSubscribed: Boolean(existingNewsletter?.status === 'subscribed'),
        createdAt: now,
      }),
      uid: fbUser?.uid || existingProfile?.uid,
      firstName: cleanFirst || existingProfile?.firstName || resolvedFullName,
      lastName: cleanLast,
      fullName: resolvedFullName,
      phone: profilePhone.trim() || undefined,
      birthDate: profileBirthDate.trim(),
      newsletterSubscribed: Boolean(
        existingProfile?.newsletterSubscribed ?? existingNewsletter?.status === 'subscribed'
      ),
      shippingAddress: addr1.trim()
        ? {
            fullName: resolvedFullName,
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

  const handleRequestAccountDeletion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loggedEmail) return;
    if (!deletionConfirmChecked) {
      setDeletionError('Merci de cocher la case de confirmation avant d’envoyer ta demande.');
      return;
    }
    setDeletionSubmitting(true);
    setDeletionError(null);
    try {
      const now = Date.now();
      const displayName =
        profileFullName ||
        existingProfile?.fullName ||
        `${existingProfile?.firstName || ''} ${existingProfile?.lastName || ''}`.trim() ||
        loggedEmail.split('@')[0];
      const nameParts = displayName.split(/\s+/);

      const updatedProfile: ShopCustomerProfile = {
        id: existingProfile?.id || `cust_${loggedEmail.replace(/[^a-z0-9]/g, '_')}`,
        ...(fbUser?.uid || existingProfile?.uid ? { uid: fbUser?.uid || existingProfile?.uid } : {}),
        firstName: profileFirstName.trim() || existingProfile?.firstName || nameParts[0] || displayName,
        lastName: profileLastName.trim() || existingProfile?.lastName || nameParts.slice(1).join(' ') || '',
        fullName: displayName,
        email: loggedEmail,
        ...(existingProfile?.phone || profilePhone.trim()
          ? { phone: profilePhone.trim() || existingProfile?.phone }
          : {}),
        ...(existingProfile?.birthDate ? { birthDate: existingProfile.birthDate } : {}),
        ...(existingProfile?.shippingAddress ? { shippingAddress: existingProfile.shippingAddress } : {}),
        ...(existingProfile?.billingAddress ? { billingAddress: existingProfile.billingAddress } : {}),
        newsletterSubscribed: Boolean(
          existingProfile?.newsletterSubscribed || existingNewsletter?.status === 'subscribed'
        ),
        deletionRequested: true,
        deletionRequestedAt: now,
        ...(deletionReason.trim() ? { deletionReason: deletionReason.trim().slice(0, 500) } : {}),
        createdAt: existingProfile?.createdAt || now,
        updatedAt: now,
      };

      await onSaveCustomer(updatedProfile);

      const company = getEffectiveCompanySettings(shopSettings);
      const adminTarget = (company.adminNotificationEmail || 'stickyandkawaii@gmail.com').trim();
      if (adminTarget) {
        await sendShopTemplateEmail({
          settings: shopSettings,
          templateKey: 'account_deletion_request_admin',
          to: adminTarget,
          variables: {
            nom: displayName,
            email: loggedEmail,
            date_demande: formatParisDateTime(now),
            motif: deletionReason.trim() || 'Aucun motif précisé',
          },
          replyTo: loggedEmail,
        });
      }

      setShowDeletionForm(false);
      setDeletionConfirmChecked(false);
      setDeletionReason('');
      setSavedNotice(
        'Ta demande de suppression de compte et de données a bien été transmise à l’atelier. Tu recevras un e-mail de confirmation dès qu’elle sera effectuée.'
      );
      setTimeout(() => setSavedNotice(null), 6500);
    } catch (err: any) {
      setDeletionError(err?.message || 'Impossible d’enregistrer ta demande pour le moment.');
    } finally {
      setDeletionSubmitting(false);
    }
  };

  const handleToggleNewsletter = async (subscribed: boolean) => {
    if (!loggedEmail) return;
    const now = Date.now();
    await onSaveNewsletterSubscriber({
      id: existingNewsletter?.id || `nl_${loggedEmail.replace(/[^a-z0-9]/g, '_')}`,
      email: loggedEmail,
      firstName: profileFirstName.trim() || existingProfile?.firstName || undefined,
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
    <PageShell {...nav} pageTitle="Mon Espace Client">
      {!loggedEmail ? (
        <div className="relative max-w-md mx-auto bg-white border border-[#D4E0DC] rounded-[24px] p-6 sm:p-8 shadow-sm space-y-5 overflow-hidden">
          <HollySprigCorner className="top-2.5 right-2.5 opacity-80" />
          <div className="text-center space-y-1 px-9">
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
              onClick={() => {
                setAuthTab('login');
                setAuthError(null);
                setAuthMsg(null);
              }}
              className={`py-2 rounded-lg cursor-pointer ${
                authTab === 'login' ? 'bg-white text-[#C83E4D] shadow-2xs' : 'text-[#5C534A]'
              }`}
            >
              Connexion
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab('signup');
                setAuthError(null);
                setAuthMsg(null);
              }}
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1E1B18]">Prénom *</span>
                  <input
                    type="text"
                    required
                    autoComplete="given-name"
                    value={firstNameInput}
                    onChange={(e) => setFirstNameInput(e.target.value)}
                    placeholder="Ex : Camille"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1E1B18]">Nom *</span>
                  <input
                    type="text"
                    required
                    autoComplete="family-name"
                    value={lastNameInput}
                    onChange={(e) => setLastNameInput(e.target.value)}
                    placeholder="Ex : Martin"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm"
                  />
                </label>
              </div>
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
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">
                  Date d’anniversaire{' '}
                  <span className="font-normal text-[#7D746A]">(facultatif · pour recevoir un code promo cadeau ce jour-là)</span>
                </span>
                <input
                  type="date"
                  value={signupBirthDate}
                  max={new Date().toISOString().slice(0, 10)}
                  onChange={(e) => setSignupBirthDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm tabular-nums"
                />
              </label>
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
              onClick={() => {
                setAuthError(null);
                setAuthMsg(null);
                signInWithPopup(auth, googleProvider).catch((e) =>
                  setAuthError(formatAuthError(e, 'google'))
                );
              }}
              className="w-full py-2.5 px-4 rounded-xl border border-[#D4E0DC] bg-white hover:bg-[#EEF6F3] text-sm font-bold text-[#1E1B18] cursor-pointer transition-colors"
            >
              Continuer avec Google
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-5 sm:space-y-6 min-w-0 max-w-full">
          <div className="relative bg-white border border-[#D4E0DC] rounded-2xl p-3.5 sm:p-5 sm:pr-14 overflow-hidden">
            <HollySprigCorner className="hidden sm:block top-2 right-2 opacity-75" />
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4">
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-[#B82E3D] truncate">
                    Mon espace client
                  </p>
                  <div className="flex sm:hidden items-center gap-1.5 shrink-0">
                    {isAdminEmail(loggedEmail) && <AdminBvButton className="!rounded-lg !h-8 !w-8 !p-0" />}
                    <button
                      type="button"
                      onClick={async () => {
                        try { await firebaseSignOut(auth); } catch (e) {}
                        try { localStorage.removeItem('gazette_user_email'); } catch (e) {}
                        window.location.reload();
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D4E0DC] bg-[#F3F8F6] hover:bg-white text-xs font-bold text-[#1E1B18] cursor-pointer whitespace-nowrap"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Déconnexion</span>
                    </button>
                  </div>
                </div>
                <h1 className="font-editorial text-lg sm:text-2xl font-bold text-[#21463A] leading-tight [overflow-wrap:anywhere]">
                  Coucou {profileFirstName.trim() || profileFullName || loggedEmail}{'\u00A0'}!
                </h1>
                <p className="text-sm text-[#5C534A] [overflow-wrap:anywhere]">
                  {loggedEmail}
                </p>
              </div>
              <div className="hidden sm:flex flex-wrap items-center gap-2 shrink-0">
                {isAdminEmail(loggedEmail) && <AdminBvButton className="!rounded-xl" />}
                <button
                  type="button"
                  onClick={async () => {
                    try { await firebaseSignOut(auth); } catch (e) {}
                    try { localStorage.removeItem('gazette_user_email'); } catch (e) {}
                    window.location.reload();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#D4E0DC] bg-[#F3F8F6] hover:bg-white text-sm font-bold text-[#1E1B18] cursor-pointer transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Déconnexion</span>
                </button>
              </div>
            </div>
          </div>

          {/* Navigation par sous-onglets (mobile & desktop) */}
          <div
            role="tablist"
            aria-label="Sections de mon espace client"
            className="grid grid-cols-3 gap-2 sm:gap-3"
          >
            {(
              [
                {
                  id: 'orders' as const,
                  label: 'Commandes',
                  sub: `${myOrders.length}`,
                  icon: Package,
                  accent: 'text-[#C83E4D]',
                },
                {
                  id: 'mailclub' as const,
                  label: 'Mail Club',
                  sub: `${displayedSubscriptions.length}`,
                  icon: Sparkles,
                  accent: 'text-[#B82E3D]',
                },
                {
                  id: 'profile' as const,
                  label: 'Mes infos',
                  sub: addr1 ? 'Complètes' : 'À compléter',
                  icon: User,
                  accent: 'text-[#21463A]',
                },
              ]
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = accountTab === tab.id;
              const isMailClubTab = tab.id === 'mailclub';
              const showBadge = isMailClubTab && mailClubUnreadCount > 0;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={isActive}
                  aria-label={
                    showBadge
                      ? `${tab.label} — ${mailClubUnreadCount} nouveauté${mailClubUnreadCount > 1 ? 's' : ''}`
                      : tab.label
                  }
                  onClick={() => {
                    setAccountTab(tab.id);
                    if (isMailClubTab) {
                      markMailClubItemsSeen();
                    }
                  }}
                  className={`relative rounded-xl p-3.5 text-left transition-all cursor-pointer border min-w-0 ${
                    isActive
                      ? 'bg-[#21463A] border-[#21463A] text-white shadow-xs'
                      : 'bg-white hover:bg-[#EEF6F3] border-[#D4E0DC] text-[#21463A]'
                  }`}
                >
                  {showBadge && (
                    <span
                      title={`${mailClubUnreadCount} nouveauté${mailClubUnreadCount > 1 ? 's' : ''} dans ton espace Mail Club`}
                      className={`absolute top-2.5 right-2.5 min-w-[22px] h-[22px] px-1.5 rounded-full text-xs font-bold inline-flex items-center justify-center tabular-nums shadow-xs ${
                        isActive
                          ? 'bg-white text-[#21463A]'
                          : 'bg-[#B82E3D] text-white'
                      }`}
                    >
                      {mailClubUnreadCount > 9 ? '9+' : mailClubUnreadCount}
                    </span>
                  )}
                  <div
                    className={`flex items-center gap-1.5 text-sm font-semibold ${
                      showBadge ? 'pr-7' : ''
                    } ${isActive ? 'text-white' : 'text-[#5C534A]'}`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-white' : tab.accent
                      }`}
                    />
                    <span className="truncate">{tab.label}</span>
                  </div>
                  <div
                    className={`mt-1 truncate ${
                      tab.id === 'orders' || tab.id === 'mailclub'
                        ? 'text-lg sm:text-xl font-bold tabular-nums'
                        : 'text-sm font-semibold mt-1.5'
                    } ${isActive ? 'text-white' : 'text-[#21463A]'}`}
                  >
                    {tab.sub}
                  </div>
                </button>
              );
            })}
          </div>

          {isAdminAccount && accountTab === 'mailclub' && (
            <div className="rounded-2xl bg-[#FAF6EE] border border-[#D4E0DC] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-semibold text-[#21463A]">
                Aperçu admin du compte :
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'actual', label: 'Mon profil' },
                    { id: 'non_subscriber', label: 'Non abonné' },
                    { id: 'voyageur', label: 'Abonné Voyageur' },
                    { id: 'resident', label: 'Abonné Résident' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAccountPreviewMode(opt.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer border ${
                      accountPreviewMode === opt.id
                        ? 'bg-[#21463A] text-white border-[#21463A]'
                        : 'bg-white text-[#21463A] border-[#D4E0DC] hover:bg-[#EEF6F3]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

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

          {/* Onglet : Mes commandes */}
          {accountTab === 'orders' && (
          <section id="compte-commandes" className="bg-white border border-[#D4E0DC] rounded-[24px] p-4 sm:p-6 space-y-4">
            <h2 className="font-editorial text-xl font-bold text-[#1E1B18] flex items-center gap-2">
              <Package className="w-5 h-5 text-[#C83E4D] shrink-0" />
              <span>Mes commandes ({myOrders.length})</span>
            </h2>
            <OrderHistoryWithNumberClickOnly
              orders={myOrders}
              settings={shopSettings}
              emptyMessage="Tu n’as pas encore passé de commande avec cette adresse e-mail."
              onRequestCancellation={async (ord) => {
                await onRequestCancellation(ord);
                setSavedNotice(`Demande d’annulation envoyée pour la commande ${ord.orderNumber}.`);
              }}
              onOpenRetraction={onOpenRetraction}
            />
          </section>
          )}

          {/* Onglet : Mon abonnement Mail Club + Carnet de tampons */}
          {accountTab === 'mailclub' && (
          <div className="space-y-5 min-w-0 max-w-full">
          <section id="compte-mailclub" className="relative bg-white border border-[#D4E0DC] rounded-[24px] p-4 sm:p-6 space-y-5 overflow-hidden min-w-0 max-w-full">
            <HollySprigCorner className="top-2.5 right-2.5 opacity-70" />
            <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 pr-11">
              <h2 className="font-editorial text-xl font-bold text-[#21463A] flex items-center gap-2 min-w-0">
                <Sparkles className="w-5 h-5 text-[#B82E3D] shrink-0" />
                <span className="[overflow-wrap:anywhere]">Mon abonnement Mail Club ({displayedSubscriptions.length})</span>
              </h2>
              <button
                type="button"
                onClick={nav.onSwitchToMailClub}
                className="text-xs font-bold text-[#B82E3D] hover:underline cursor-pointer shrink-0"
              >
                Découvrir les formules →
              </button>
            </div>

            {isAdminAccount && accountPreviewMode === 'non_subscriber' && (
              <div className="rounded-xl border border-dashed border-[#D4E0DC] bg-[#FAF6EE] px-4 py-3 text-sm text-[#5C534A]">
                Aperçu <strong>Non abonné</strong> : la gazette du Mail Club est masquée, et le carnet de tampons ci-dessous affiche la version découverte.
              </div>
            )}

            {effectiveMailClubAccess.hasAccess && currentExclusive && visibleExclusiveItems.length > 0 && exclusiveEditionDates && (
              <div className="rounded-2xl bg-[#FAF6EE] border border-[#E5DDD0] p-4 sm:p-5 space-y-4 min-w-0 max-w-full overflow-hidden">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3.5 border-b border-[#E5DDD0] min-w-0">
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-xs font-semibold text-[#B82E3D] tracking-wide">
                      Gazette du Mail Club · {currentExclusive.monthLabel} · {visibleExclusiveItems.length}{' '}
                      article{visibleExclusiveItems.length > 1 ? 's' : ''}
                    </p>
                    <h3 className="font-editorial text-lg sm:text-xl font-bold text-[#21463A] leading-snug [overflow-wrap:anywhere] [text-wrap:balance]">
                      {currentExclusive.title}
                    </h3>
                    <p className="text-[11px] sm:text-xs text-[#6E655B] leading-relaxed [overflow-wrap:anywhere]">
                      {exclusiveEditionDates.publishedDateLabel ? (
                        <>Publié le {exclusiveEditionDates.publishedDateLabel} · </>
                      ) : null}
                      Disparaît le {exclusiveEditionDates.disappearanceDateLabel} (visible jusqu’au{' '}
                      {exclusiveEditionDates.lastVisibleDateLabel})
                    </p>
                    {currentExclusive.introText && (
                      <p className="text-xs sm:text-[13px] text-[#4A423A] leading-relaxed [overflow-wrap:anywhere] pt-1">
                        {buildExclusiveArticleSummary(
                          { description: currentExclusive.introText, kind: 'info' },
                          190
                        )}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedExclusiveItemId(null);
                      setShowExclusiveModal(true);
                    }}
                    className="self-start px-3.5 py-2 rounded-xl bg-[#21463A] hover:bg-[#17352B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 whitespace-nowrap"
                  >
                    <span>Tout lire ({visibleExclusiveItems.length})</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 min-w-0 max-w-full">
                  {visibleExclusiveItems.map((item, idx) => {
                    const itemDates = formatExclusiveLifecycleDates(currentExclusive, item);
                    const summaryText = buildExclusiveArticleSummary(item, 130);
                    const hasImage = Boolean(item.imageUrl?.trim());
                    const kindLabel =
                      item.kind === 'visual'
                        ? 'Visuel exclusif'
                        : item.kind === 'bonus'
                          ? 'Bonus'
                          : 'Info & coulisses';
                    const kindColor =
                      item.kind === 'visual'
                        ? 'text-[#B82E3D]'
                        : item.kind === 'bonus'
                          ? 'text-[#9A5B13]'
                          : 'text-[#21463A]';
                    const indexNumber = String(idx + 1).padStart(2, '0');

                    return (
                      <article
                        key={item.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          setSelectedExclusiveItemId(item.id);
                          setShowExclusiveModal(true);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedExclusiveItemId(item.id);
                            setShowExclusiveModal(true);
                          }
                        }}
                        className="w-full min-w-0 overflow-hidden bg-white border border-[#E5DDD0] hover:border-[#21463A]/50 hover:-translate-y-0.5 hover:shadow-sm rounded-2xl p-4 flex flex-col justify-between gap-3 transition-all cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#21463A]"
                      >
                        <div className={hasImage ? 'flex gap-3.5 items-start min-w-0' : 'min-w-0 space-y-2'}>
                          {hasImage && (
                            <div className="w-20 h-20 rounded-xl overflow-hidden bg-[#FAF6EE] border border-[#D4E0DC] shrink-0">
                              <img
                                src={item.imageUrl}
                                alt={item.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                              />
                            </div>
                          )}

                          <div className="flex-1 min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className="font-mono text-[#9A8F82] tabular-nums">
                                {indexNumber}
                              </span>
                              <span className="text-[#D1C7B8]" aria-hidden="true">·</span>
                              <span className={`font-semibold ${kindColor}`}>
                                {kindLabel}
                              </span>
                            </div>

                            <h4 className="font-editorial text-base sm:text-[17px] font-bold text-[#1E1B18] group-hover:text-[#B82E3D] transition-colors leading-snug [overflow-wrap:anywhere]">
                              {item.title}
                            </h4>

                            <p className="text-[11px] text-[#7D746A] [overflow-wrap:anywhere]">
                              {itemDates.publishedDateLabel
                                ? `Publié le ${itemDates.publishedDateLabel} · `
                                : ''}
                              Disparaît le {itemDates.disappearanceDateLabel}
                            </p>
                          </div>
                        </div>

                        <p className="text-xs sm:text-[13px] text-[#524940] leading-relaxed [overflow-wrap:anywhere]">
                          {summaryText}
                        </p>

                        <div className="pt-2 border-t border-[#F2ECE2] flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#21463A] group-hover:text-[#B82E3D] transition-colors">
                            <span>Découvrir l’article</span>
                            <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                          </span>
                          {item.linkUrl?.trim() && (
                            <span className="text-[11px] text-[#7D746A]">Bonus inclus</span>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            {displayedSubscriptions.length > 0 && !effectiveMailClubAccess.hasAccess && !(isAdminAccount && accountPreviewMode === 'non_subscriber') && (
              <div className="p-4 rounded-2xl bg-[#FAF6EE] border border-[#D4E0DC] text-sm text-[#5C534A] leading-relaxed">
                L’espace exclusif du mois à venir est réservé aux membres ayant réglé et conservant un abonnement ou pack actif pour l’édition suivante.
              </div>
            )}

            {displayedSubscriptions.length === 0 ? (
              <div className="p-4 sm:p-5 rounded-2xl bg-[#FAF6EE] border border-[#D4E0DC] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-sm sm:text-[15px] text-[#5C534A] leading-relaxed">
                  Tu n’as pas encore d’abonnement actif au Mail Club Sticky. Reçois chaque mois mes créations papeterie et débloque tous les jeux et l’Avent !
                </p>
                <button
                  type="button"
                  onClick={nav.onSwitchToMailClub}
                  className="px-5 py-2.5 rounded-full bg-[#B82E3D] hover:bg-[#9C2331] text-white text-sm font-bold cursor-pointer shrink-0 transition-colors"
                >
                  Rejoindre le Mail Club
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {displayedSubscriptions.map((sub) => {
                  const isPreviewSub = sub.id.startsWith('preview-sub-');
                  const statusLabel =
                    sub.status === 'active'
                      ? 'Actif'
                      : sub.status === 'paused'
                      ? 'En pause'
                      : sub.status === 'past_due'
                      ? 'Paiement à vérifier'
                      : sub.status === 'cancelled'
                      ? 'Résilié'
                      : 'En cours';
                  const statusTextColor =
                    sub.status === 'active'
                      ? 'text-[#21463A]'
                      : sub.status === 'paused'
                      ? 'text-[#9A5B13]'
                      : sub.status === 'past_due'
                      ? 'text-[#B82E3D]'
                      : 'text-[#7D746A]';
                  const isEditingAddr = editingSubAddressId === sub.id;
                  const isHistoryOpen = expandedSubHistoryId === sub.id;
                  const isBusySub = subActionBusyId === sub.id;
                  const isConfirmingCancel = confirmCancelSub?.subId === sub.id;
                  const isOneTimePack =
                    sub.interval === 'one_time' ||
                    sub.planType === 'fixed_1_month' ||
                    sub.planType === 'fixed_3_months' ||
                    sub.planType === 'custom_duration';
                  const isGiftedSub = Boolean(sub.isGifted || sub.paymentProvider === 'gift');
                  const isCashSub = sub.paymentProvider === 'cash';
                  const isManualNoCard = isGiftedSub || isCashSub;
                  const resolvedSettings = shopSettings || DEFAULT_SHOP_SETTINGS;
                  const subInvoices = getSubscriptionPaidInvoices(sub, resolvedSettings);
                  const latestSubInvoice = subInvoices[0]?.invoice || null;
                  const isManageOpen = manageSubId === sub.id;
                  const paymentSummary = isGiftedSub
                    ? 'Offert par l’atelier'
                    : isCashSub
                    ? 'Règlement en espèces'
                    : sub.paymentProvider === 'paypal'
                    ? `PayPal${sub.paypalPayerEmail ? ` (${sub.paypalPayerEmail})` : ''}`
                    : sub.cardLast4
                    ? `Carte •••• ${sub.cardLast4}`
                    : 'Carte sécurisée SumUp';
                  const scheduleSummary = isGiftedSub
                    ? isOneTimePack && sub.endMonthLabel
                      ? `Offert jusqu’à fin ${sub.endMonthLabel}`
                      : 'Offert · Sans prélèvement'
                    : isCashSub
                    ? isOneTimePack && sub.endMonthLabel
                      ? `Valable jusqu’à fin ${sub.endMonthLabel}`
                      : 'Suivi en espèces'
                    : isOneTimePack
                    ? 'Achat ponctuel'
                    : sub.status === 'cancelled'
                    ? `Résilié le ${
                        sub.cancelledAt ? new Date(sub.cancelledAt).toLocaleDateString('fr-FR') : '—'
                      }`
                    : sub.status === 'paused'
                    ? sub.pausedUntil
                      ? `En pause jusqu’au ${new Date(sub.pausedUntil).toLocaleDateString('fr-FR')}`
                      : 'En pause (reprise manuelle)'
                    : sub.nextBillingAt
                    ? new Date(sub.nextBillingAt).toLocaleDateString('fr-FR')
                    : '—';

                  return (
                    <div
                      key={sub.id}
                      className="rounded-2xl bg-[#F3F8F6] border border-[#D4E0DC] p-4 sm:p-5 space-y-3.5"
                    >
                      {/* En-tête épuré sans empilement de pastilles */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-sm text-[#5C534A]">
                          <p className="min-w-0 truncate">
                            <span className="font-postal-mono font-semibold text-[#21463A]">
                              {sub.subscriptionNumber}
                            </span>
                            {sub.startMonthLabel && (
                              <>
                                {' · '}
                                {(sub.durationMonths || 1) > 1 && sub.endMonthLabel
                                  ? `${sub.startMonthLabel} → ${sub.endMonthLabel}`
                                  : `1er envoi : ${sub.startMonthLabel}`}
                              </>
                            )}
                            {isPreviewSub && ' · Aperçu test'}
                          </p>
                          <span className={`shrink-0 font-bold whitespace-nowrap ${statusTextColor}`}>
                            {statusLabel}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                          <h3 className="font-editorial text-xl sm:text-2xl font-bold text-[#21463A] leading-snug">
                            {replaceVisiteurWithVoyageur(sub.formulaName)}
                          </h3>
                          <span className="text-base font-bold text-[#B82E3D] tabular-nums whitespace-nowrap">
                            {isGiftedSub
                              ? 'Offert'
                              : `${formatPriceCents(sub.amountCents, sub.currency || 'EUR')}${
                                  isOneTimePack ? '' : ' / mois'
                                }`}
                          </span>
                        </div>

                        {sub.cancelAtPeriodEnd && sub.status !== 'cancelled' && (
                          <p className="text-sm font-semibold text-[#9A5B13]">
                            Résiliation programmée à la fin de la période en cours
                          </p>
                        )}
                      </div>

                      {/* Infos essentielles en lignes légères */}
                      <dl className="pt-3.5 border-t border-[#D4E0DC] space-y-2 text-sm">
                        <div className="flex items-baseline justify-between gap-4">
                          <dt className="text-[#5C534A] shrink-0">
                            {sub.status === 'paused' || sub.status === 'cancelled' || isOneTimePack
                              ? 'Échéance'
                              : 'Prochain prélèvement'}
                          </dt>
                          <dd className="text-[#1E1B18] font-medium text-right tabular-nums">
                            {scheduleSummary}
                          </dd>
                        </div>
                        <div className="flex items-baseline justify-between gap-4">
                          <dt className="text-[#5C534A] shrink-0">Paiement</dt>
                          <dd className="text-[#1E1B18] font-medium text-right truncate">
                            {paymentSummary}
                          </dd>
                        </div>
                        <div className="flex items-baseline justify-between gap-4">
                          <dt className="text-[#5C534A] shrink-0">Livraison</dt>
                          <dd className="text-[#1E1B18] font-medium text-right [overflow-wrap:anywhere]">
                            {sub.customer.addressLine1}, {sub.customer.postalCode} {sub.customer.city} ({sub.customer.countryCode})
                          </dd>
                        </div>
                        {sub.valbrumeAddress && (
                          <div className="flex items-baseline justify-between gap-4 pt-1">
                            <dt className="text-[#21463A] font-semibold shrink-0">Adresse Valbrume</dt>
                            <dd className="text-right flex items-center justify-end gap-2 flex-wrap">
                              <span className="text-[#21463A] font-semibold">{sub.valbrumeAddress}</span>
                              <button
                                type="button"
                                onClick={() => navigateToPath('/valbrume?maison=1')}
                                className="text-[#B82E3D] font-bold hover:underline cursor-pointer whitespace-nowrap"
                              >
                                Voir sur le plan →
                              </button>
                            </dd>
                          </div>
                        )}
                      </dl>

                      {/* Pied de carte sobre : factures/historique à gauche, action principale à droite */}
                      <div className="pt-3.5 border-t border-[#D4E0DC] flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex items-center gap-3 text-sm">
                          <button
                            type="button"
                            onClick={() => setExpandedSubHistoryId(isHistoryOpen ? null : sub.id)}
                            className="text-[#5C534A] hover:text-[#21463A] font-semibold cursor-pointer underline-offset-4 hover:underline whitespace-nowrap"
                          >
                            Prélèvements ({(sub.billingHistory || []).length})
                          </button>
                          {latestSubInvoice && (
                            <>
                              <span className="text-[#D4E0DC]" aria-hidden="true">·</span>
                              <button
                                type="button"
                                onClick={() => setActiveSubInvoice(latestSubInvoice)}
                                className="text-[#21463A] hover:text-[#B82E3D] font-bold cursor-pointer underline-offset-4 hover:underline whitespace-nowrap"
                              >
                                Ma facture
                              </button>
                            </>
                          )}
                        </div>

                        {sub.status !== 'cancelled' && (
                          <div className="flex flex-wrap items-center gap-2">
                            {sub.status === 'paused' && !isOneTimePack && !isManualNoCard && (
                              <button
                                type="button"
                                disabled={isBusySub}
                                onClick={() => handleResumeSubscription(sub)}
                                className="px-4 py-2.5 rounded-xl bg-[#21463A] hover:bg-[#19362C] text-white text-sm font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                              >
                                <PlayCircle className="w-4 h-4" />
                                <span>Reprendre</span>
                              </button>
                            )}
                            {sub.status === 'past_due' && !isOneTimePack && !isManualNoCard && (
                              <button
                                type="button"
                                disabled={isBusySub}
                                onClick={() => {
                                  setFormulaPanelSubId(null);
                                  setPausePanelSubId(null);
                                  setEditingSubAddressId(null);
                                  setConfirmCancelSub(null);
                                  if (isPreviewSub) {
                                    showTimedNotice('(Aperçu) Le module sécurisé SumUp s’ouvre ici pour changer la carte bancaire.');
                                  } else {
                                    handleOpenUpdatePaymentMethod(sub);
                                  }
                                }}
                                className="px-4 py-2.5 rounded-xl bg-[#B82E3D] hover:bg-[#9C2331] text-white text-sm font-bold cursor-pointer whitespace-nowrap"
                              >
                                Mettre à jour la carte
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                if (isManageOpen) {
                                  setManageSubId(null);
                                  setEditingSubAddressId(null);
                                  setFormulaPanelSubId(null);
                                  setPausePanelSubId(null);
                                  setConfirmCancelSub(null);
                                  setUpdatingPaymentSubId(null);
                                } else {
                                  setManageSubId(sub.id);
                                }
                              }}
                              className={`px-4 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                                isManageOpen
                                  ? 'bg-[#21463A] text-white border-[#21463A]'
                                  : 'bg-white hover:bg-[#EEF6F3] text-[#21463A] border-[#D4E0DC]'
                              }`}
                            >
                              <span>{isManageOpen ? 'Fermer la gestion' : 'Gérer l’abonnement'}</span>
                              <ChevronRight
                                className={`w-4 h-4 transition-transform ${
                                  isManageOpen ? 'rotate-90' : ''
                                }`}
                              />
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Menu de gestion regroupé et aéré (s'ouvre uniquement à la demande) */}
                      {isManageOpen && sub.status !== 'cancelled' && (
                        <div className="rounded-xl bg-white border border-[#E5DDD0] divide-y divide-[#F0E9DC] text-xs">
                          <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="font-semibold text-[#1E1B18]">Adresse postale</p>
                              <p className="text-[11px] text-[#7D746A] truncate">
                                {sub.customer.addressLine1}, {sub.customer.postalCode} {sub.customer.city}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setFormulaPanelSubId(null);
                                setPausePanelSubId(null);
                                setConfirmCancelSub(null);
                                setUpdatingPaymentSubId(null);
                                if (isEditingAddr) {
                                  setEditingSubAddressId(null);
                                } else {
                                  setSubAddrDraft({
                                    addressLine1: sub.customer.addressLine1 || '',
                                    postalCode: sub.customer.postalCode || '',
                                    city: sub.customer.city || '',
                                    countryCode: sub.customer.countryCode || 'FR',
                                  });
                                  setEditingSubAddressId(sub.id);
                                }
                              }}
                              className="font-bold text-[#21463A] hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                            >
                              {isEditingAddr ? 'Fermer' : 'Modifier'}
                            </button>
                          </div>

                          {!isOneTimePack && !isManualNoCard && (
                            <>
                              <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="font-semibold text-[#1E1B18]">Mode de paiement</p>
                                  <p className="text-[11px] text-[#7D746A] truncate">{paymentSummary}</p>
                                </div>
                                <button
                                  type="button"
                                  disabled={isBusySub}
                                  onClick={() => {
                                    setFormulaPanelSubId(null);
                                    setPausePanelSubId(null);
                                    setEditingSubAddressId(null);
                                    setConfirmCancelSub(null);
                                    if (updatingPaymentSubId === sub.id) {
                                      setUpdatingPaymentSubId(null);
                                    } else if (isPreviewSub) {
                                      showTimedNotice(
                                        '(Aperçu) Le module sécurisé SumUp s’ouvre ici pour changer la carte bancaire.'
                                      );
                                    } else {
                                      handleOpenUpdatePaymentMethod(sub);
                                    }
                                  }}
                                  className="font-bold text-[#21463A] hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                                >
                                  {updatingPaymentSubId === sub.id ? 'Fermer' : 'Modifier'}
                                </button>
                              </div>

                              <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="font-semibold text-[#1E1B18]">Formule</p>
                                  <p className="text-[11px] text-[#7D746A] truncate">
                                    {replaceVisiteurWithVoyageur(sub.formulaName)} · effet au mois suivant si modifié
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  disabled={isBusySub}
                                  onClick={() => {
                                    setEditingSubAddressId(null);
                                    setPausePanelSubId(null);
                                    setConfirmCancelSub(null);
                                    setUpdatingPaymentSubId(null);
                                    if (formulaPanelSubId === sub.id) {
                                      setFormulaPanelSubId(null);
                                    } else {
                                      const alt = mailClubFormulas.find(
                                        (f) =>
                                          f.id !== sub.formulaId &&
                                          f.name.toLowerCase() !== String(sub.formulaName || '').toLowerCase()
                                      );
                                      setSelectedTargetFormulaId(sub.pendingFormulaId || alt?.id || '');
                                      setFormulaChangeAcknowledged(false);
                                      setFormulaPanelSubId(sub.id);
                                    }
                                  }}
                                  className="font-bold text-[#21463A] hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                                >
                                  {formulaPanelSubId === sub.id ? 'Fermer' : 'Changer'}
                                </button>
                              </div>

                              <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="font-semibold text-[#1E1B18]">Pause temporaire</p>
                                  <p className="text-[11px] text-[#7D746A] truncate">
                                    {sub.status === 'paused'
                                      ? 'Actuellement en pause'
                                      : '1 à 6 mois ou reprise manuelle'}
                                  </p>
                                </div>
                                {sub.status === 'paused' ? (
                                  <button
                                    type="button"
                                    disabled={isBusySub}
                                    onClick={() => handleResumeSubscription(sub)}
                                    className="font-bold text-[#21463A] hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                                  >
                                    Reprendre
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isBusySub}
                                    onClick={() => {
                                      setEditingSubAddressId(null);
                                      setFormulaPanelSubId(null);
                                      setConfirmCancelSub(null);
                                      setUpdatingPaymentSubId(null);
                                      setSelectedPauseMonths(1);
                                      setPausePanelSubId(pausePanelSubId === sub.id ? null : sub.id);
                                    }}
                                    className="font-bold text-[#21463A] hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                                  >
                                    {pausePanelSubId === sub.id ? 'Fermer' : 'Mettre en pause'}
                                  </button>
                                )}
                              </div>

                              {!sub.cancelAtPeriodEnd && (
                                <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                                  <div className="min-w-0">
                                    <p className="font-semibold text-[#1E1B18]">Résiliation</p>
                                    <p className="text-[11px] text-[#7D746A] truncate">
                                      Arrêter à la fin du mois ou immédiatement
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    disabled={isBusySub}
                                    onClick={() => {
                                      setEditingSubAddressId(null);
                                      setFormulaPanelSubId(null);
                                      setPausePanelSubId(null);
                                      setUpdatingPaymentSubId(null);
                                      setConfirmCancelSub(
                                        isConfirmingCancel ? null : { subId: sub.id, mode: 'period_end' }
                                      );
                                    }}
                                    className="font-bold text-[#C83E4D] hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                                  >
                                    {isConfirmingCancel ? 'Fermer' : 'Résilier'}
                                  </button>
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      )}

                      {/* Bandeaux d'état (changement prévu / pause) */}
                      {sub.pendingFormulaId && sub.pendingFormulaName && (
                        <div className="p-3 rounded-xl bg-[#F3F8F6] border border-[#D4E0DC] flex flex-wrap items-center justify-between gap-2 text-xs text-[#21463A]">
                          <span>
                            <strong>Changement de formule programmé :</strong> tu passeras sur la formule{' '}
                            <strong>{sub.pendingFormulaName}</strong>{' '}
                            {sub.pendingAmountCents
                              ? `(${formatPriceCents(sub.pendingAmountCents, sub.currency || 'EUR')} / mois)`
                              : ''}{' '}
                            à partir du{' '}
                            <strong>
                              {sub.pendingFormulaEffectiveAt
                                ? new Date(sub.pendingFormulaEffectiveAt).toLocaleDateString('fr-FR')
                                : 'mois prochain'}
                            </strong>
                            .
                          </span>
                          <button
                            type="button"
                            disabled={isBusySub}
                            onClick={() => handleCancelPendingFormulaChange(sub)}
                            className="font-bold text-[#B82E3D] hover:underline cursor-pointer shrink-0"
                          >
                            Annuler ce changement
                          </button>
                        </div>
                      )}

                      {sub.status === 'paused' && (
                        <div className="p-3 rounded-xl bg-[#FAF6EE] border border-[#D4E0DC] text-xs text-[#21463A]">
                          <strong>Abonnement en pause</strong>
                          {sub.pausedUntil ? (
                            <>
                              {' '}
                              ({sub.pauseMonths ? `${sub.pauseMonths} mois · ` : ''}reprise automatique prévue le{' '}
                              <strong>{new Date(sub.pausedUntil).toLocaleDateString('fr-FR')}</strong>).
                            </>
                          ) : (
                            <> (sans reprise automatique — tu pourras le reprendre manuellement quand tu veux).</>
                          )}{' '}
                          Tes tampons et documents d’archives déjà obtenus sont conservés.
                        </div>
                      )}

                      {/* Panneau : Changer de formule (effet le mois suivant) */}
                      {formulaPanelSubId === sub.id && (
                        <div className="p-4 rounded-xl bg-white border border-[#D4E0DC] space-y-3 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-editorial text-sm font-bold text-[#21463A]">
                                Changer de formule Mail Club
                              </p>
                              <p className="text-[#5C534A]">
                                Ta formule actuelle : <strong>{replaceVisiteurWithVoyageur(sub.formulaName)}</strong>
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setFormulaPanelSubId(null)}
                              className="text-[#6E655B] hover:text-[#21463A] cursor-pointer font-semibold"
                            >
                              Fermer
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {mailClubFormulas.map((f) => {
                              const isCurrent =
                                f.id === sub.formulaId ||
                                f.name.toLowerCase() === String(sub.formulaName || '').toLowerCase();
                              const isSelected = selectedTargetFormulaId === f.id;
                              return (
                                <button
                                  key={f.id}
                                  type="button"
                                  disabled={isCurrent}
                                  onClick={() => setSelectedTargetFormulaId(f.id)}
                                  className={`p-3 rounded-xl border text-left transition-colors ${
                                    isCurrent
                                      ? 'bg-[#FAF6EE]/60 border-dashed border-[#D4E0DC] opacity-70 cursor-not-allowed'
                                      : isSelected
                                      ? 'bg-[#F3F8F6] border-[#21463A] ring-1 ring-[#21463A] cursor-pointer'
                                      : 'bg-white border-[#D4E0DC] hover:bg-[#FAF6EE] cursor-pointer'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-editorial text-sm font-bold text-[#21463A]">
                                      {f.name}
                                    </span>
                                    <span className="font-bold text-[#B82E3D] tabular-nums">
                                      {f.priceLabel || formatPriceCents(f.baseAmountCents, 'EUR')}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-[#5C534A] mt-0.5">
                                    {isCurrent
                                      ? 'Formule actuelle'
                                      : 'Effet à partir du mois suivant'}
                                  </p>
                                </button>
                              );
                            })}
                          </div>

                          <div className="p-3 rounded-xl bg-[#FAF6EE] border border-[#D4E0DC] text-[#21463A] leading-relaxed">
                            <strong>Important :</strong> le changement de formule ne prendra effet que{' '}
                            <strong>
                              le mois suivant (à partir du{' '}
                              {sub.nextBillingAt
                                ? new Date(sub.nextBillingAt).toLocaleDateString('fr-FR')
                                : '1er du mois prochain'}
                              )
                            </strong>
                            . Ta formule actuelle reste active jusqu’à la fin du mois en cours et aucun montant supplémentaire n’est prélevé aujourd’hui.
                          </div>

                          <label className="flex items-start gap-2 cursor-pointer text-[#21463A]">
                            <input
                              type="checkbox"
                              checked={formulaChangeAcknowledged}
                              onChange={(e) => setFormulaChangeAcknowledged(e.target.checked)}
                              className="mt-0.5 rounded"
                            />
                            <span>
                              J’ai compris que mon changement de formule prendra effet le mois suivant.
                            </span>
                          </label>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={!selectedTargetFormulaId || !formulaChangeAcknowledged || isBusySub}
                              onClick={() => handleConfirmFormulaChange(sub)}
                              className="px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#19362C] disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold cursor-pointer"
                            >
                              Confirmer pour le mois suivant
                            </button>
                            <button
                              type="button"
                              onClick={() => setFormulaPanelSubId(null)}
                              className="px-3 py-2 text-[#5C534A] underline cursor-pointer"
                            >
                              Annuler
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Panneau : Mettre en pause (X mois ou reprise manuelle) */}
                      {pausePanelSubId === sub.id && (
                        <div className="p-4 rounded-xl bg-white border border-[#D4E0DC] space-y-3 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-editorial text-sm font-bold text-[#21463A]">
                                Mettre mon abonnement en pause
                              </p>
                              <p className="text-[#5C534A]">
                                Aucun prélèvement pendant la pause. Tes tampons et documents d’archives obtenus restent enregistrés dans ton compte.
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setPausePanelSubId(null)}
                              className="text-[#6E655B] hover:text-[#21463A] cursor-pointer font-semibold"
                            >
                              Fermer
                            </button>
                          </div>

                          <div className="space-y-2">
                            <p className="font-semibold text-[#21463A]">
                              Choisis comment ton abonnement reprendra :
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {[
                                { value: 1, label: '1 mois' },
                                { value: 2, label: '2 mois' },
                                { value: 3, label: '3 mois' },
                                { value: 6, label: '6 mois' },
                                { value: 0, label: 'Reprise manuelle' },
                              ].map((opt) => (
                                <button
                                  key={opt.value}
                                  type="button"
                                  onClick={() => setSelectedPauseMonths(opt.value)}
                                  className={`px-3 py-1.5 rounded-xl border font-semibold cursor-pointer transition-colors ${
                                    selectedPauseMonths === opt.value
                                      ? 'bg-[#21463A] text-white border-[#21463A]'
                                      : 'bg-white text-[#21463A] border-[#D4E0DC] hover:bg-[#EEF6F3]'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>

                            {selectedPauseMonths > 0 ? (
                              <p className="text-[11px] text-[#5C534A]">
                                Reprise automatique prévue le{' '}
                                <strong>
                                  {new Date(
                                    addMonthsClient(
                                      sub.nextBillingAt && sub.nextBillingAt > Date.now()
                                        ? sub.nextBillingAt
                                        : Date.now(),
                                      selectedPauseMonths
                                    )
                                  ).toLocaleDateString('fr-FR')}
                                </strong>
                                . Tu pourras aussi reprendre manuellement plus tôt à tout moment.
                              </p>
                            ) : (
                              <p className="text-[11px] text-[#5C534A]">
                                Aucune reprise ni prélèvement automatique : ton abonnement reste en pause tant que tu ne cliques pas sur{' '}
                                <strong>« Reprendre mon abonnement »</strong>.
                              </p>
                            )}

                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <button
                                type="button"
                                disabled={isBusySub}
                                onClick={() => handlePauseWithDuration(sub, selectedPauseMonths)}
                                className="px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#19362C] text-white font-bold cursor-pointer"
                              >
                                {selectedPauseMonths > 0
                                  ? `Mettre en pause ${selectedPauseMonths} mois`
                                  : 'Mettre en pause (reprise manuelle)'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setPausePanelSubId(null)}
                                className="px-3 py-2 text-[#5C534A] underline cursor-pointer"
                              >
                                Annuler
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      {isEditingAddr && (
                        <form
                          onSubmit={(e) => handleSaveSubscriptionAddress(e, sub)}
                          className="p-4 rounded-xl bg-white border border-[#D4E0DC] space-y-2"
                        >
                          <p className="text-xs font-bold text-[#21463A]">
                            Nouvelle adresse d’expédition mensuelle
                          </p>
                          <input
                            type="text"
                            required
                            value={subAddrDraft.addressLine1}
                            onChange={(e) =>
                              setSubAddrDraft((p) => ({ ...p, addressLine1: e.target.value }))
                            }
                            placeholder="Adresse postale complète"
                            className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-xs"
                          />
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <input
                              type="text"
                              required
                              value={subAddrDraft.postalCode}
                              onChange={(e) =>
                                setSubAddrDraft((p) => ({ ...p, postalCode: e.target.value }))
                              }
                              placeholder="Code postal"
                              className="px-3 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-xs"
                            />
                            <input
                              type="text"
                              required
                              value={subAddrDraft.city}
                              onChange={(e) =>
                                setSubAddrDraft((p) => ({ ...p, city: e.target.value }))
                              }
                              placeholder="Ville"
                              className="px-3 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-xs"
                            />
                            <select
                              value={subAddrDraft.countryCode}
                              onChange={(e) =>
                                setSubAddrDraft((p) => ({
                                  ...p,
                                  countryCode: e.target.value as ShopCustomerAddress['countryCode'],
                                }))
                              }
                              className="px-3 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-xs"
                            >
                              <option value="FR">France</option>
                              <option value="BE">Belgique</option>
                              <option value="LU">Luxembourg</option>
                              <option value="CH">Suisse</option>
                              <option value="EU">Union Européenne</option>
                              <option value="WORLD">International</option>
                            </select>
                          </div>
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="submit"
                              disabled={isBusySub}
                              className="px-4 py-1.5 rounded-full bg-[#21463A] text-white text-xs font-bold cursor-pointer"
                            >
                              Enregistrer l’adresse
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingSubAddressId(null)}
                              className="px-3 py-1.5 rounded-full border border-[#D6CEC2] text-xs font-semibold text-[#5C534A] cursor-pointer"
                            >
                              Annuler
                            </button>
                          </div>
                        </form>
                      )}

                      {updatingPaymentSubId === sub.id && (
                        <div className="p-4 rounded-xl bg-white border-2 border-[#C6DAD2] space-y-3 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-bold text-[#21463A] text-sm">
                                💳 Mettre à jour mon moyen de paiement ({sub.subscriptionNumber})
                              </p>
                              <p className="text-[11px] text-[#5C534A] mt-0.5">
                                Saisis ta nouvelle carte bancaire via le module sécurisé 3D Secure SumUp. Tes données bancaires restent 100 % confidentielles.
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setUpdatingPaymentSubId(null);
                                setPaymentUpdateSession(null);
                                setPaymentUpdateError(null);
                              }}
                              className="px-2.5 py-1 rounded-lg border border-[#D6CEC2] text-[#5C534A] font-semibold cursor-pointer"
                            >
                              Fermer
                            </button>
                          </div>

                          {paymentUpdateBusy && !paymentUpdateSession && (
                            <p className="text-xs font-semibold text-[#21463A]">
                              Initialisation sécurisée SumUp en cours…
                            </p>
                          )}

                          {paymentUpdateSession && paymentUpdateSession.subId === sub.id && (
                            paymentUpdateSession.mode === 'sandbox_simulator' ? (
                              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-2.5">
                                <p className="font-bold text-amber-950">
                                  🧪 Mode Test Sandbox : simulation de mise à jour de carte bancaire
                                </p>
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    disabled={paymentUpdateBusy}
                                    onClick={() =>
                                      handleVerifyUpdatedPaymentMethod(
                                        sub,
                                        paymentUpdateSession.checkoutId,
                                        paymentUpdateSession.sumupCustomerId,
                                        'PAID'
                                      )
                                    }
                                    className="px-4 py-2 rounded-full bg-[#21463A] hover:bg-[#19362C] text-white font-bold cursor-pointer"
                                  >
                                    {paymentUpdateBusy
                                      ? 'Validation…'
                                      : 'Valider ma nouvelle carte (Visa •••• 4242)'}
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0]">
                                <div id={`sumup-update-card-${sub.id}`} className="min-h-[180px]" />
                              </div>
                            )
                          )}

                          {paymentUpdateError && (
                            <p className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-[#B82E3D] font-semibold">
                              {paymentUpdateError}
                            </p>
                          )}
                        </div>
                      )}

                      {isConfirmingCancel && (
                        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-2.5 text-xs">
                          <p className="font-bold text-[#9C2331]">
                            Confirmes-tu la résiliation de ton abonnement {sub.subscriptionNumber} ?
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={isBusySub}
                              onClick={() => handleConfirmCancelSubscription(sub, 'period_end')}
                              className="px-4 py-2 rounded-full bg-[#B82E3D] text-white font-bold cursor-pointer"
                            >
                              Arrêter à la fin du mois en cours
                            </button>
                            <button
                              type="button"
                              disabled={isBusySub}
                              onClick={() => handleConfirmCancelSubscription(sub, 'immediate')}
                              className="px-4 py-2 rounded-full bg-white border border-rose-300 text-[#9C2331] font-bold cursor-pointer"
                            >
                              Résilier immédiatement (arrêter tout de suite)
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmCancelSub(null)}
                              className="px-3 py-2 text-[#5C534A] underline cursor-pointer"
                            >
                              Finalement garder mon abonnement
                            </button>
                          </div>
                        </div>
                      )}

                      {isHistoryOpen && (
                        <div className="p-3 rounded-xl bg-white border border-[#E5DDD0] space-y-2 text-xs">
                          {(sub.billingHistory || []).length === 0 ? (
                            <p className="text-[#7D746A]">Aucun prélèvement enregistré.</p>
                          ) : (
                            (sub.billingHistory || []).map((evt, evtIdx) => (
                              <div
                                key={evt.id}
                                className="flex flex-wrap items-center justify-between gap-2 py-1.5 border-b last:border-b-0 border-[#EFEAE1]"
                              >
                                <span>
                                  {evt.type === 'initial'
                                    ? isOneTimePack
                                      ? 'Règlement ponctuel'
                                      : 'Souscription initiale'
                                    : 'Renouvellement mensuel'}{' '}
                                  · <strong>{evt.status}</strong>
                                </span>
                                <div className="flex items-center gap-2.5 tabular-nums text-[#5C534A]">
                                  <span>
                                    {formatPriceCents(evt.amountCents, sub.currency || 'EUR')} ·{' '}
                                    {new Date(evt.at).toLocaleDateString('fr-FR')}
                                  </span>
                                  {evt.status === 'PAID' && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setActiveSubInvoice(
                                          buildSubscriptionInvoiceData(
                                            sub,
                                            evt,
                                            Math.max(1, (sub.billingHistory || []).length - evtIdx),
                                            resolvedSettings
                                          )
                                        )
                                      }
                                      className="px-2.5 py-1 rounded-lg bg-[#EEF6F3] hover:bg-[#FAF6EE] border border-[#D4E0DC] text-[11px] font-bold text-[#21463A] cursor-pointer inline-flex items-center gap-1"
                                    >
                                      <FileText className="w-3 h-3" />
                                      <span>Facture</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Espace unifié Mail Club : Tampons, Éditions & Archives (tout en un, sans onglets) */}
          <section
            id="compte-tampons"
            className="relative rounded-[24px] bg-white border border-[#D4E0DC] overflow-hidden min-w-0 max-w-full"
          >
            <HollySprigCorner className="top-2.5 right-2.5 opacity-60 pointer-events-none" />
            {/* Header blanc épuré, aligné sur Mon abonnement Mail Club */}
            <div className="px-5 sm:px-6 py-4 bg-white border-b border-[#D4E0DC] flex flex-wrap items-center justify-between gap-3 pr-16 sm:pr-20">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-white border border-[#D4E0DC] flex items-center justify-center shrink-0">
                  <Mail className="w-5 h-5 text-[#B82E3D]" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-editorial text-xl font-bold text-[#21463A] leading-tight">
                    Mon espace Mail Club
                  </h3>
                  <p className="text-sm text-[#5C534A]">
                    Tampons, éditions & archives de Valbrume
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={nav.onSwitchToPostOffice}
                className="px-4 py-2 rounded-full bg-white hover:bg-[#21463A] border border-[#D4E0DC] text-[#21463A] hover:text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
              >
                <span>Bureau de Poste</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-5 bg-white">
              {/* 1. Carnet de tampons (album visuel pleine largeur) */}
              <StampPassportSection
                userKey={`${fbUser?.uid || loggedEmail}:${mySubscriptions.map((s) => `${s.id}-${s.status}`).join(',')}`}
                isAdminHint={isAdminAccount}
                previewMode={isAdminAccount ? accountPreviewMode : 'actual'}
                embedded
                onOpenPostOffice={nav.onSwitchToPostOffice}
                onOpenMailClub={nav.onSwitchToMailClub}
                onOpenActivity={(code) => navigateToPath(`/poste/${encodeURIComponent(code)}`)}
              />

              {/* 2. Mes éditions & Archives côte à côte */}
              {(() => {
                const showArchivesPanel =
                  effectiveMailClubAccess.hasAccess ||
                  (isAdminAccount && accountPreviewMode !== 'non_subscriber') ||
                  archiveRewards.length > 0;
                return (
                  <div
                    className={`grid grid-cols-1 ${
                      showArchivesPanel ? 'lg:grid-cols-2' : ''
                    } gap-5 items-start`}
                  >
                    {/* Mes éditions */}
                    <div className="rounded-2xl bg-[#F3F8F6] border border-[#D4E0DC] p-4 sm:p-5 space-y-3.5 min-w-0">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-white border border-[#D4E0DC] flex items-center justify-center shrink-0">
                          <Mail className="w-3.5 h-3.5 text-[#21463A]" />
                        </div>
                        <h4 className="font-editorial text-base font-bold text-[#21463A]">
                          Mes éditions
                        </h4>
                      </div>
                      <MyMailClubEditionsSection
                        userKey={`${fbUser?.uid || loggedEmail}:${mySubscriptions.map((s) => `${s.id}-${s.status}`).join(',')}`}
                        previewMode={isAdminAccount ? accountPreviewMode : 'actual'}
                        embedded
                        onNavigateInternal={(path) => navigateToPath(path)}
                        onScrollToStamps={() =>
                          document
                            .getElementById('compte-tampons')
                            ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                        }
                        onOpenArchives={() =>
                          document
                            .getElementById('compte-archives-valbrume')
                            ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                        }
                        onOpenArchiveReward={(rewardId) => {
                          const found = archiveRewards.find((r) => r.id === rewardId);
                          if (found) {
                            setActiveArchiveModalReward(found);
                          }
                        }}
                      />
                      {activeArchiveModalReward &&
                        typeof document !== 'undefined' &&
                        createPortal(
                          <div
                            className="fixed inset-0 z-[9990] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
                            onClick={() => setActiveArchiveModalReward(null)}
                          >
                            <div
                              className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-[24px] bg-white border border-[#D4E0DC] shadow-2xl"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="sticky top-0 z-10 px-5 py-4 bg-white border-b border-[#D4E0DC] flex items-center justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="font-postal-mono text-xs uppercase tracking-[0.12em] text-[#B82E3D] font-semibold">
                                    {activeArchiveModalReward.editionLabel}
                                  </p>
                                  <h3 className="font-editorial text-lg sm:text-xl font-bold text-[#21463A] truncate">
                                    {activeArchiveModalReward.title}
                                  </h3>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setActiveArchiveModalReward(null)}
                                  aria-label="Fermer"
                                  className="p-2 rounded-xl bg-white hover:bg-[#EEF6F3] border border-[#D4E0DC] text-[#21463A] cursor-pointer shrink-0"
                                >
                                  <X className="w-5 h-5" />
                                </button>
                              </div>
                              <div className="p-4 sm:p-5">
                                <ValbrumeArchiveRewardCard
                                  reward={activeArchiveModalReward}
                                  compact
                                />
                              </div>
                            </div>
                          </div>,
                          document.body
                        )}
                    </div>

                    {/* Archives de Valbrume */}
                    {showArchivesPanel && (
                      <div
                        id="compte-archives-valbrume"
                        className="rounded-2xl bg-[#F3F8F6] border border-[#D4E0DC] p-4 sm:p-5 space-y-3.5 min-w-0"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-7 h-7 rounded-lg bg-white border border-[#D4E0DC] flex items-center justify-center shrink-0">
                              <FileText className="w-3.5 h-3.5 text-[#B82E3D]" />
                            </div>
                            <h4 className="font-editorial text-base font-bold text-[#21463A]">
                              Archives de Valbrume
                            </h4>
                          </div>
                          {archiveRewards.length > 0 && (
                            <span className="text-sm font-bold text-[#21463A] bg-white border border-[#D4E0DC] rounded-full px-3 py-0.5 tabular-nums shrink-0">
                              {archiveRewards.length} doc{archiveRewards.length > 1 ? 's' : ''}
                            </span>
                          )}
                        </div>
                        {!archiveRewardsLoaded ? (
                          <p className="text-[15px] text-[#5C534A]">Chargement…</p>
                        ) : archiveRewards.length === 0 ? (
                          <div className="rounded-xl border border-dashed border-[#D4E0DC] bg-white px-4 py-7 text-center text-[15px] text-[#5C534A]">
                            Aucun document d’archive débloqué pour le moment.
                          </div>
                        ) : (
                          <div className="space-y-3.5">
                            {archiveRewards.map((reward) => (
                              <ValbrumeArchiveRewardCard
                                key={reward.id}
                                reward={reward}
                                compact
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </section>
          </div>
          )}

          {/* Onglet : Mes informations personnelles & RGPD */}
          {accountTab === 'profile' && (
          <div id="compte-coordonnees" className="grid grid-cols-1 lg:grid-cols-2 items-start gap-6">
            <form
              onSubmit={handleSaveProfile}
              className="bg-white border border-[#E5DDD0] rounded-[24px] p-4 sm:p-6 space-y-3"
            >
              <h2 className="font-editorial text-lg font-bold text-[#1E1B18] flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#C83E4D]" />
                <span>Mes coordonnées</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1E1B18]">Prénom</span>
                  <input
                    type="text"
                    autoComplete="given-name"
                    value={profileFirstName}
                    onChange={(e) => setProfileFirstName(e.target.value)}
                    placeholder="Prénom"
                    className="w-full px-3.5 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1E1B18]">Nom</span>
                  <input
                    type="text"
                    autoComplete="family-name"
                    value={profileLastName}
                    onChange={(e) => setProfileLastName(e.target.value)}
                    placeholder="Nom"
                    className="w-full px-3.5 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm"
                  />
                </label>
              </div>
              <input
                type="tel"
                value={profilePhone}
                onChange={(e) => setProfilePhone(e.target.value)}
                placeholder="Téléphone"
                className="w-full px-3.5 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm"
              />
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">
                  Date d’anniversaire{' '}
                  <span className="font-normal text-[#7D746A]">(pour recevoir ton cadeau promo le jour J)</span>
                </span>
                <input
                  type="date"
                  value={profileBirthDate}
                  max={new Date().toISOString().slice(0, 10)}
                  onChange={(e) => setProfileBirthDate(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-sm tabular-nums"
                />
              </label>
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

            <div className="space-y-6">
              <section className="bg-white border border-[#E5DDD0] rounded-2xl sm:rounded-[24px] p-4 sm:p-6 flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-editorial text-base sm:text-lg font-bold text-[#1E1B18] flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#21463A] shrink-0" />
                    <span>Préférences newsletter</span>
                  </h2>
                  <p className="text-xs text-[#5C534A] whitespace-nowrap">
                    <span>Statut actuel : </span>
                    <strong
                      className={
                        existingNewsletter?.status === 'subscribed'
                          ? 'text-[#21463A]'
                          : 'text-[#5C534A]'
                      }
                    >
                      {existingNewsletter?.status === 'subscribed' ? 'Inscrit(e)' : 'Non inscrit(e)'}
                    </strong>
                  </p>
                </div>
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2.5 w-full">
                  <button
                    type="button"
                    onClick={() => handleToggleNewsletter(true)}
                    className="px-3 sm:px-4 py-2.5 rounded-full bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-bold cursor-pointer transition-colors whitespace-nowrap text-center"
                  >
                    <span className="sm:hidden">S’inscrire</span>
                    <span className="hidden sm:inline">S’inscrire à la newsletter</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleNewsletter(false)}
                    className="px-3 sm:px-4 py-2.5 rounded-full border border-[#D4E0DC] bg-white hover:bg-[#EEF6F3] text-sm font-bold text-[#5C534A] cursor-pointer transition-colors whitespace-nowrap text-center"
                  >
                    Me désinscrire
                  </button>
                </div>
              </section>

            {/* RGPD ACCOUNT & DATA DELETION SECTION */}
            <section className="bg-white border border-rose-200 rounded-[24px] p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="font-editorial text-lg font-bold text-[#1E1B18] flex items-center gap-2">
                    <Trash2 className="w-4 h-4 text-[#C83E4D]" />
                    <span>Supprimer mon compte &amp; mes données (RGPD)</span>
                  </h2>
                  <p className="text-xs text-[#5C534A] leading-relaxed">
                    Conformément au RGPD, tu peux demander à tout moment l’effacement définitif de ton compte client, de tes adresses, de tes préférences newsletter et de ton compte fidélité.
                  </p>
                </div>
              </div>

              {existingProfile?.deletionRequested ? (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-xs text-amber-950 space-y-1.5">
                  <p className="font-bold flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>
                      Demande de suppression enregistrée
                      {existingProfile.deletionRequestedAt
                        ? ` le ${formatParisDateTime(existingProfile.deletionRequestedAt)}`
                        : ''}
                    </span>
                  </p>
                  <p className="leading-relaxed text-amber-900">
                    Ton dossier a bien été transmis à l’atelier Sticky &amp; Kawaii. Tu recevras automatiquement un e-mail de confirmation sur{' '}
                    <strong>{loggedEmail}</strong> dès que la suppression aura été validée.
                  </p>
                </div>
              ) : !showDeletionForm ? (
                <button
                  type="button"
                  onClick={() => {
                    setShowDeletionForm(true);
                    setDeletionError(null);
                  }}
                  className="px-4 py-2.5 rounded-full border border-rose-300 bg-rose-50 hover:bg-rose-100 text-[#B82E3D] text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Demander la suppression de mon compte</span>
                </button>
              ) : (
                <form
                  onSubmit={handleRequestAccountDeletion}
                  className="p-4 rounded-2xl bg-rose-50/70 border border-rose-200 space-y-3"
                >
                  <p className="text-xs font-bold text-rose-950">
                    Confirmer ma demande de suppression définitive
                  </p>
                  <p className="text-[11px] text-rose-900 leading-relaxed">
                    L’atelier sera immédiatement averti par e-mail pour procéder à l’effacement de ton compte et de tes données personnelles. Seules les factures liées à d’éventuelles commandes passées sont conservées de manière archivée selon nos obligations légales comptables.
                  </p>
                  <textarea
                    rows={2}
                    value={deletionReason}
                    onChange={(e) => setDeletionReason(e.target.value)}
                    placeholder="Motif ou précision (facultatif)"
                    className="w-full px-3 py-2 rounded-xl border border-rose-200 bg-white text-xs text-[#1E1B18] select-text"
                  />
                  <label className="flex items-start gap-2 text-xs text-rose-950 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={deletionConfirmChecked}
                      onChange={(e) => setDeletionConfirmChecked(e.target.checked)}
                      className="mt-0.5 rounded text-[#C83E4D]"
                    />
                    <span>
                      Je confirme vouloir demander la suppression définitive de mon compte client ({loggedEmail}) et de mes données personnelles associées.
                    </span>
                  </label>
                  {deletionError && (
                    <p className="text-xs font-semibold text-rose-700">{deletionError}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="submit"
                      disabled={deletionSubmitting}
                      className="px-4 py-2 rounded-full bg-[#B82E3D] hover:bg-[#992230] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>
                        {deletionSubmitting ? 'Envoi de la demande…' : 'Envoyer ma demande de suppression'}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={deletionSubmitting}
                      onClick={() => {
                        setShowDeletionForm(false);
                        setDeletionError(null);
                      }}
                      className="px-4 py-2 rounded-full border border-[#D6CEC2] bg-white text-xs font-semibold text-[#5C534A] cursor-pointer"
                    >
                      Annuler
                    </button>
                  </div>
                </form>
              )}
            </section>
            </div>
          </div>
          )}
        </div>
      )}
      <ShopInvoiceModal invoice={activeSubInvoice} onClose={() => setActiveSubInvoice(null)} />
      {showExclusiveModal && currentExclusive && (
        <MailClubExclusiveModal
          exclusive={currentExclusive}
          visibleItems={visibleExclusiveItems}
          initialItemId={selectedExclusiveItemId}
          onClose={() => {
            setShowExclusiveModal(false);
            setSelectedExclusiveItemId(null);
          }}
        />
      )}
    </PageShell>
  );
};
