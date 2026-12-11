import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Edit3, Mail, RotateCcw, Save, Send, ShieldCheck, X } from 'lucide-react';
import {
  ShopLegalPageSlug,
  ShopNewsletterBlockSettings,
  ShopNewsletterSubscriber,
  ShopStoreSettings,
} from '../../types';
import {
  CandyCaneRibbonTrim,
  FestivePineGarland,
  HollySprigCorner,
} from '../common/ChristmasThemeDecor';
import { useSiteTheme } from '../../utils/siteTheme';
import {
  DEFAULT_LEGAL_PAGES,
  renderLegalPlaceholders,
} from '../../data/defaultLegalContent';
import { sanitizeRichHtml } from '../../utils/htmlSanitizer';
import { getEffectiveCompanySettings } from '../../utils/shopDataService';

export const DEFAULT_NEWSLETTER_BLOCK_COPY: Required<ShopNewsletterBlockSettings> = {
  eyebrow: 'La gazette de l’atelier',
  title: 'Reçois les nouveautés et douceurs en avant-première',
  description:
    'Nouvelles collections illustrées, réassorts, ventes privées et petits mots de l’atelier directement dans ta boîte mail. Zéro spam, désinscription en un clic.',
  buttonLabel: 'Je m’inscris',
  consentLabel:
    'J’accepte de recevoir la newsletter Sticky & Kawaii par e-mail (désinscription possible à tout moment).',
};

export const NEWSLETTER_COPY_STORAGE_KEY = 'sk_newsletter_block_copy_v1';

export function resolveNewsletterBlockCopy(
  settings?: ShopStoreSettings
): Required<ShopNewsletterBlockSettings> {
  let cached: Partial<ShopNewsletterBlockSettings> | null = null;
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(NEWSLETTER_COPY_STORAGE_KEY);
      if (raw) cached = JSON.parse(raw);
    } catch {
      // ignore storage parse error
    }
  }
  const nb =
    settings?.newsletterBlock ||
    ((settings?.companySettings as any)?.newsletterBlock as ShopNewsletterBlockSettings | undefined) ||
    cached ||
    undefined;
  return {
    eyebrow: nb?.eyebrow?.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.eyebrow,
    title: nb?.title?.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.title,
    description: nb?.description?.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.description,
    buttonLabel: nb?.buttonLabel?.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.buttonLabel,
    consentLabel: nb?.consentLabel?.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.consentLabel,
  };
}

export function broadcastNewsletterCopyUpdate(nextBlock: ShopNewsletterBlockSettings) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(NEWSLETTER_COPY_STORAGE_KEY, JSON.stringify(nextBlock));
    window.dispatchEvent(new CustomEvent('sk-newsletter-copy-updated', { detail: nextBlock }));
  } catch {
    // ignore
  }
}

export interface ShopNewsletterBlockProps {
  subscribers?: ShopNewsletterSubscriber[];
  currentUserEmail?: string | null;
  settings?: ShopStoreSettings;
  isAdmin?: boolean;
  onSaveSubscriber?: (sub: ShopNewsletterSubscriber) => Promise<void> | void;
  onSaveSettings?: (next: ShopStoreSettings) => Promise<void> | void;
  onOpenLegalPage?: (slug: ShopLegalPageSlug) => void;
}

export const ShopNewsletterBlock: React.FC<ShopNewsletterBlockProps> = ({
  subscribers = [],
  currentUserEmail,
  settings,
  isAdmin = false,
  onSaveSubscriber,
  onSaveSettings,
  onOpenLegalPage,
}) => {
  const siteTheme = useSiteTheme();
  const isNoel = siteTheme === 'noel';
  const [copy, setCopy] = useState<Required<ShopNewsletterBlockSettings>>(() =>
    resolveNewsletterBlockCopy(settings)
  );

  const [firstName, setFirstName] = useState('');
  const [email, setEmail] = useState(currentUserEmail || '');
  const [consent, setConsent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Admin inline text editing state
  const [editingText, setEditingText] = useState(false);
  const [draft, setDraft] = useState<Required<ShopNewsletterBlockSettings>>(() =>
    resolveNewsletterBlockCopy(settings)
  );
  const [savingCopy, setSavingCopy] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);

  const privacyDoc = useMemo(() => {
    const page =
      settings?.legalPages?.['politique-confidentialite'] ||
      DEFAULT_LEGAL_PAGES['politique-confidentialite'];
    const company = getEffectiveCompanySettings(settings);
    const rawHtml =
      page.status === 'published' && page.publishedHtml
        ? page.publishedHtml
        : page.draftHtml || page.publishedHtml || '';
    const html = sanitizeRichHtml(
      renderLegalPlaceholders(
        rawHtml,
        company,
        settings?.shippingRules || [],
        settings?.freeShippingGlobalThresholdCents
      )
    );
    return {
      title: page.title || 'Politique de confidentialité',
      html,
    };
  }, [settings]);

  useEffect(() => {
    if (!showPrivacyModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowPrivacyModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showPrivacyModal]);

  useEffect(() => {
    const resolved = resolveNewsletterBlockCopy(settings);
    setCopy(resolved);
    if (!editingText) {
      setDraft(resolved);
    }
  }, [settings, editingText]);

  useEffect(() => {
    const onUpdated = () => {
      const resolved = resolveNewsletterBlockCopy(settings);
      setCopy(resolved);
      if (!editingText) setDraft(resolved);
    };
    window.addEventListener('sk-newsletter-copy-updated', onUpdated);
    return () => window.removeEventListener('sk-newsletter-copy-updated', onUpdated);
  }, [settings, editingText]);

  if (!onSaveSubscriber) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Merci d’indiquer une adresse e-mail valide.');
      return;
    }
    if (!consent) {
      setError('Coche la case pour confirmer ton inscription à la newsletter.');
      return;
    }

    setSaving(true);
    try {
      const existing = subscribers.find((s) => s.email.toLowerCase() === cleanEmail);
      const now = Date.now();
      await onSaveSubscriber({
        id: existing?.id || `nl_${cleanEmail.replace(/[^a-z0-9]/g, '_')}`,
        email: cleanEmail,
        firstName: firstName.trim() || existing?.firstName,
        status: 'subscribed',
        source: 'newsletter_page',
        consentedAt: now,
        consentText: 'Case explicite non précochée cochée sur le bloc newsletter boutique',
        updatedAt: now,
      });
      setSuccess('Merci ! Tu es bien inscrit(e) à la newsletter Sticky & Kawaii.');
      setFirstName('');
      setConsent(false);
    } catch {
      setError('Impossible d’enregistrer ton inscription pour le moment. Réessaie dans un instant.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCopy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings || !onSaveSettings) return;
    setSavingCopy(true);
    setCopyFeedback(null);
    try {
      const nextBlock: Required<ShopNewsletterBlockSettings> = {
        eyebrow: draft.eyebrow.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.eyebrow,
        title: draft.title.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.title,
        description: draft.description.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.description,
        buttonLabel: draft.buttonLabel.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.buttonLabel,
        consentLabel: draft.consentLabel.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.consentLabel,
      };
      broadcastNewsletterCopyUpdate(nextBlock);
      setCopy(nextBlock);
      await onSaveSettings({
        ...settings,
        newsletterBlock: nextBlock,
        companySettings: {
          ...(settings.companySettings || ({} as any)),
          newsletterBlock: nextBlock,
        } as any,
        updatedAt: Date.now(),
      });
      setEditingText(false);
      setCopyFeedback('Texte du bloc newsletter enregistré.');
      window.setTimeout(() => setCopyFeedback(null), 3500);
    } finally {
      setSavingCopy(false);
    }
  };

  return (
    <section
      aria-label="Inscription à la newsletter"
      className="w-full max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-10 pt-2 pb-10"
    >
      <div
        className={`relative overflow-hidden rounded-3xl shadow-md ${
          isNoel
            ? 'border-2 border-[#C99A3B]/65 bg-gradient-to-br from-[#FFFDF9] via-[#FDF5E7] to-[#F9ECE2]'
            : siteTheme === 'hiver'
              ? 'border border-[#BDD5E6] bg-gradient-to-br from-[#FFFFFF] via-[#F4FAFD] to-[#EAF3F9]'
              : 'border border-[#DDD1EE] bg-gradient-to-br from-[#FFFFFF] via-[#FAF7FE] to-[#F3ECFB]'
        }`}
      >
        {/* Festive top trim + crisp twinkling pine garland */}
        <CandyCaneRibbonTrim className="h-2.5" />
        {(isNoel || siteTheme === 'hiver') && (
          <div className="-mt-1.5 pointer-events-none select-none" aria-hidden="true">
            <FestivePineGarland className="h-10 sm:h-12" />
          </div>
        )}

        {/* Subtle Christmas snowflakes & golden stars motif tucked along outer margins */}
        {isNoel && (
          <svg
            aria-hidden="true"
            viewBox="0 0 1200 220"
            preserveAspectRatio="xMidYMid slice"
            className="absolute inset-0 w-full h-full pointer-events-none select-none opacity-65"
          >
            {/* Soft warm glow accents */}
            <defs>
              <radialGradient id="nlXmasGlowL" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#F5D37A" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#F5D37A" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="nlXmasGlowR" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#D62839" stopOpacity="0.11" />
                <stop offset="100%" stopColor="#D62839" stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle cx="80" cy="180" r="110" fill="url(#nlXmasGlowL)" />
            <circle cx="1130" cy="175" r="120" fill="url(#nlXmasGlowR)" />

            {/* Delicate golden snowflakes */}
            {[
              { x: 42, y: 156, s: 1.05 },
              { x: 565, y: 58, s: 0.8 },
              { x: 1152, y: 158, s: 1.1 },
              { x: 1095, y: 74, s: 0.72 },
            ].map((sf, idx) => (
              <g
                key={`sf-${idx}`}
                transform={`translate(${sf.x}, ${sf.y}) scale(${sf.s})`}
                stroke="#C99A3B"
                strokeWidth="1.4"
                strokeLinecap="round"
                opacity="0.45"
              >
                <line x1="0" y1="-12" x2="0" y2="12" />
                <line x1="-12" y1="0" x2="12" y2="0" />
                <line x1="-8.5" y1="-8.5" x2="8.5" y2="8.5" />
                <line x1="8.5" y1="-8.5" x2="-8.5" y2="8.5" />
                <circle cx="0" cy="0" r="2.2" fill="#FFF8E6" />
              </g>
            ))}

            {/* Four-point festive sparkle stars */}
            {[
              { x: 96, y: 82, s: 0.9, fill: '#D9A744' },
              { x: 520, y: 186, s: 0.75, fill: '#C83E4D' },
              { x: 618, y: 162, s: 0.85, fill: '#D9A744' },
              { x: 1122, y: 118, s: 0.75, fill: '#1F6B48' },
              { x: 160, y: 196, s: 0.7, fill: '#D9A744' },
            ].map((st, idx) => (
              <path
                key={`st-${idx}`}
                d="M0,-9 L2.2,-2.2 L9,0 L2.2,2.2 L0,9 L-2.2,2.2 L-9,0 L-2.2,-2.2 Z"
                transform={`translate(${st.x}, ${st.y}) scale(${st.s})`}
                fill={st.fill}
                opacity="0.4"
              />
            ))}
          </svg>
        )}

        {/* Symmetrical holly corner accents */}
        {isNoel && (
          <>
            <HollySprigCorner className="hidden sm:block bottom-2 left-2.5 opacity-90 -scale-x-100" />
            <HollySprigCorner className="top-12 sm:top-14 right-2.5 sm:right-3 opacity-90" />
          </>
        )}

        {copyFeedback && (
          <div className="relative z-10 mx-6 mt-4 px-3.5 py-2 rounded-xl bg-[#EEF6F3] border border-[#BBD6CB] text-xs font-semibold text-[#21463A] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{copyFeedback}</span>
          </div>
        )}

        {editingText && isAdmin && settings && onSaveSettings ? (
          <form onSubmit={handleSaveCopy} className="p-6 sm:p-8 space-y-4 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EFEAE2] pr-10">
              <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">
                Modifier le texte du bloc Newsletter
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDraft({ ...DEFAULT_NEWSLETTER_BLOCK_COPY })}
                  className="px-3 py-1.5 rounded-lg border border-[#E5DDD0] bg-white hover:bg-[#FAF7F2] text-xs font-semibold text-[#5C534A] inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Texte par défaut</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditingText(false)}
                  className="p-1.5 rounded-lg border border-[#E5DDD0] bg-white hover:bg-[#FAF7F2] text-[#5C534A] cursor-pointer"
                  aria-label="Fermer l’éditeur"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#21463A]">Sur-titre</span>
                <input
                  type="text"
                  value={draft.eyebrow}
                  onChange={(e) => setDraft((p) => ({ ...p, eyebrow: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#DDD4C6] bg-white text-xs sm:text-sm text-[#1E1B18] select-text"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#21463A]">Texte du bouton</span>
                <input
                  type="text"
                  value={draft.buttonLabel}
                  onChange={(e) => setDraft((p) => ({ ...p, buttonLabel: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#DDD4C6] bg-white text-xs sm:text-sm text-[#1E1B18] select-text"
                />
              </label>

              <label className="block space-y-1 md:col-span-2">
                <span className="text-xs font-semibold text-[#21463A]">Titre principal</span>
                <input
                  type="text"
                  value={draft.title}
                  onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#DDD4C6] bg-white text-sm font-semibold text-[#1E1B18] select-text"
                />
              </label>

              <label className="block space-y-1 md:col-span-2">
                <span className="text-xs font-semibold text-[#21463A]">Description</span>
                <textarea
                  rows={2}
                  value={draft.description}
                  onChange={(e) => setDraft((p) => ({ ...p, description: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#DDD4C6] bg-white text-xs sm:text-sm text-[#1E1B18] select-text"
                />
              </label>

              <label className="block space-y-1 md:col-span-2">
                <span className="text-xs font-semibold text-[#21463A]">Texte de la case RGPD</span>
                <input
                  type="text"
                  value={draft.consentLabel}
                  onChange={(e) => setDraft((p) => ({ ...p, consentLabel: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#DDD4C6] bg-white text-xs text-[#1E1B18] select-text"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingText(false)}
                className="px-4 py-2 rounded-xl border border-[#E5DDD0] bg-white hover:bg-[#FAF7F2] text-xs font-semibold text-[#5C534A] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={savingCopy}
                className="px-5 py-2 rounded-xl bg-[#21463A] hover:bg-[#18352C] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingCopy ? 'Enregistrement…' : 'Enregistrer le texte'}</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="relative z-10 px-5 sm:px-8 lg:px-10 pt-2.5 sm:pt-3.5 pb-6 sm:pb-7 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-center">
            {/* Left editorial column */}
            <div className="lg:col-span-6 space-y-2 pr-8 lg:pr-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className={`inline-flex items-center gap-2 text-[13px] font-bold ${
                    isNoel
                      ? 'text-[#B82E3D]'
                      : siteTheme === 'hiver'
                        ? 'text-[#1D5B8A]'
                        : 'text-[#6B3FA0]'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-lg inline-flex items-center justify-center shrink-0 border ${
                      isNoel
                        ? 'bg-[#FFF9EE] border-[#D8B25D]/70 text-[#B82E3D] shadow-2xs'
                        : siteTheme === 'hiver'
                          ? 'bg-[#EAF4FB] border-[#A7CCE6] text-[#1D5B8A]'
                          : 'bg-[#F3ECFB] border-[#CEB6EA] text-[#6B3FA0]'
                    }`}
                  >
                    <Mail className="w-3.5 h-3.5 shrink-0" />
                  </span>
                  <span>{copy.eyebrow}</span>
                </span>

                {isAdmin && settings && onSaveSettings && (
                  <button
                    type="button"
                    onClick={() => {
                      setDraft(resolveNewsletterBlockCopy(settings));
                      setEditingText(true);
                    }}
                    className="text-[11px] font-semibold text-[#5C534A] hover:text-[#21463A] underline underline-offset-2 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>Modifier</span>
                  </button>
                )}
              </div>

              <h2 className="font-editorial text-xl sm:text-2xl font-bold text-[#1D3B31] leading-snug">
                {copy.title}
              </h2>

              <p className="text-xs sm:text-[13px] text-[#574E45] leading-relaxed whitespace-pre-line">
                {copy.description}
              </p>
            </div>

            {/* Right crisp frosted-white chalet form card */}
            <div className="lg:col-span-6 lg:pr-4">
              <form
                onSubmit={handleSubmit}
                className={`space-y-3 rounded-2xl p-3.5 sm:p-4 ${
                  isNoel
                    ? 'bg-white/95 border border-[#E4CFA8] shadow-xs'
                    : 'bg-white/95 border border-[#E5DDD0] shadow-2xs'
                }`}
              >
                {error && (
                  <div className="px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-[#B82E3D]">
                    {error}
                  </div>
                )}

                {success && (
                  <div className="px-3.5 py-2 rounded-xl bg-[#EEF6F3] border border-[#BBD6CB] text-xs font-semibold text-[#21463A] flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-[#21463A]" />
                    <span>{success}</span>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row items-stretch gap-2">
                  <div className="sm:w-36 shrink-0">
                    <label className="sr-only" htmlFor="shop-nl-firstname">
                      Prénom (facultatif)
                    </label>
                    <input
                      id="shop-nl-firstname"
                      type="text"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Prénom (facultatif)"
                      className="w-full h-10 px-3 rounded-xl border border-[#DDD1BC] bg-white focus:border-[#B82E3D] focus:outline-none text-sm text-[#1E1B18] placeholder:text-[#968D83] transition-colors select-text"
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <label className="sr-only" htmlFor="shop-nl-email">
                      Adresse e-mail
                    </label>
                    <input
                      id="shop-nl-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Ton adresse e-mail *"
                      className="w-full h-10 px-3 rounded-xl border border-[#DDD1BC] bg-white focus:border-[#B82E3D] focus:outline-none text-sm text-[#1E1B18] placeholder:text-[#968D83] transition-colors select-text"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={saving}
                    className={`h-10 px-4 rounded-xl disabled:opacity-60 text-white text-sm font-bold shadow-sm transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 border ${
                      isNoel
                        ? 'bg-gradient-to-r from-[#B82E3D] to-[#981F2D] hover:from-[#9F2433] hover:to-[#7E1824] border-[#E6C26E]/75'
                        : siteTheme === 'hiver'
                          ? 'bg-[#1D5B8A] hover:bg-[#16486D] border-[#8CC0E3]/60'
                          : 'bg-[#6B3FA0] hover:bg-[#573184] border-[#C5A5EA]/60'
                    }`}
                  >
                    <Send className="w-3.5 h-3.5 shrink-0" />
                    <span>{saving ? 'Envoi…' : copy.buttonLabel}</span>
                  </button>
                </div>

                <label className="flex items-start gap-2 text-xs text-[#61584F] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5 w-3.5 h-3.5 rounded accent-[#B82E3D] shrink-0 cursor-pointer"
                  />
                  <span className="leading-snug">
                    {copy.consentLabel}{' '}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setShowPrivacyModal(true);
                      }}
                      className="underline text-[#21463A] hover:text-[#B82E3D] font-semibold cursor-pointer"
                    >
                      Politique de confidentialité
                    </button>
                  </span>
                </label>
              </form>
            </div>
          </div>
        )}

        {/* Bottom festive gold/pine/crimson accent line */}
        {isNoel && (
          <div
            aria-hidden="true"
            className="h-1 w-full bg-gradient-to-r from-[#21463A] via-[#C99A3B] to-[#B82E3D] opacity-85"
          />
        )}
      </div>

      {/* Privacy Policy Popup Modal */}
      {showPrivacyModal && (
        <div
          className="fixed inset-0 z-[85] bg-[#1E1B18]/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-labelledby="newsletter-privacy-modal-title"
          onClick={() => setShowPrivacyModal(false)}
        >
          <div
            className="w-full max-w-2xl bg-white border border-[#E5DDD0] rounded-[22px] shadow-2xl overflow-hidden max-h-[86dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={`px-4 sm:px-6 py-3 sm:py-3.5 flex items-center justify-between gap-3 text-white shrink-0 border-b-2 border-[#E6C067]/70 ${
                isNoel
                  ? 'bg-gradient-to-r from-[#B82E3D] via-[#C63646] to-[#A42231]'
                  : siteTheme === 'hiver'
                    ? 'bg-gradient-to-r from-[#1D5B8A] via-[#266D9E] to-[#17486D]'
                    : 'bg-gradient-to-r from-[#6B3FA0] via-[#7E52B5] to-[#573184]'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5 text-[#FBE4A4] shrink-0" />
                <h3
                  id="newsletter-privacy-modal-title"
                  className="font-editorial text-sm sm:text-base font-bold leading-snug truncate"
                >
                  {privacyDoc.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPrivacyModal(false)}
                aria-label="Fermer la politique de confidentialité"
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-6 py-3.5 sm:py-5 bg-white">
              <div
                className="max-w-none text-xs sm:text-[13px] text-[#3D3630] leading-relaxed [&_h2]:font-editorial [&_h2]:text-[13px] sm:[&_h2]:text-sm [&_h2]:font-bold [&_h2]:text-[#1D3B31] [&_h2]:mt-3.5 [&_h2]:mb-1.5 [&_h2:first-child]:mt-0 [&_h3]:font-editorial [&_h3]:text-xs sm:[&_h3]:text-[13px] [&_h3]:font-bold [&_h3]:text-[#1E1B18] [&_h3]:mt-3 [&_h3]:mb-1 [&_p]:text-xs sm:[&_p]:text-[13px] [&_p]:mb-2 [&_ul]:list-disc [&_ul]:pl-4 [&_ul]:mb-2.5 [&_ol]:list-decimal [&_ol]:pl-4 [&_ol]:mb-2.5 [&_li]:text-xs sm:[&_li]:text-[13px] [&_li]:mb-1 [&_a]:text-[#B82E3D] [&_a]:underline"
                dangerouslySetInnerHTML={{ __html: privacyDoc.html }}
              />
            </div>

            <div className="px-4 sm:px-6 py-3 bg-[#FAF8F5] border-t border-[#EFE8DC] flex flex-wrap items-center justify-between gap-2 shrink-0">
              {onOpenLegalPage ? (
                <button
                  type="button"
                  onClick={() => {
                    setShowPrivacyModal(false);
                    onOpenLegalPage('politique-confidentialite');
                  }}
                  className="text-[11px] sm:text-xs font-semibold text-[#5C534A] hover:text-[#B82E3D] underline underline-offset-2 cursor-pointer"
                >
                  Ouvrir en page complète
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => setShowPrivacyModal(false)}
                className="px-4 py-1.5 sm:py-2 rounded-xl bg-[#21463A] hover:bg-[#18352C] text-white text-xs font-semibold cursor-pointer transition-colors"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
