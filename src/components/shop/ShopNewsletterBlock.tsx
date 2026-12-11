import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Edit3, Mail, RotateCcw, Save, Send, ShieldCheck, X } from 'lucide-react';
import {
  ShopLegalPageSlug,
  ShopNewsletterBlockSettings,
  ShopNewsletterSubscriber,
  ShopStoreSettings,
} from '../../types';
import { HollySprigCorner } from '../common/ChristmasThemeDecor';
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
      <div className="relative overflow-hidden rounded-3xl bg-white border border-[#E5DDD0] shadow-sm">
        {/* Crisp thin festive top trim */}
        <div
          className={`h-1.5 w-full ${
            isNoel
              ? 'bg-[#B82E3D]'
              : siteTheme === 'hiver'
                ? 'bg-[#2B6E9E]'
                : 'bg-[#6B3FA0]'
          }`}
          aria-hidden="true"
        />

        {isNoel && <HollySprigCorner className="top-3 right-3 opacity-85" />}

        {copyFeedback && (
          <div className="mx-6 mt-5 px-3.5 py-2 rounded-xl bg-[#EEF6F3] border border-[#BBD6CB] text-xs font-semibold text-[#21463A] flex items-center gap-2">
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
          <div className="px-5 sm:px-7 py-4 sm:py-5 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-center bg-white">
            {/* Left editorial column */}
            <div className="lg:col-span-6 space-y-1.5 pr-8 lg:pr-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#B82E3D]">
                  <Mail className="w-4 h-4 shrink-0" />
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

              <h2 className="font-editorial text-lg sm:text-xl lg:text-[22px] font-bold text-[#1D3B31] leading-snug">
                {copy.title}
              </h2>

              <p className="text-xs sm:text-[13px] text-[#5C534A] leading-relaxed whitespace-pre-line">
                {copy.description}
              </p>
            </div>

            {/* Right compact form column on pure white */}
            <div className="lg:col-span-6 lg:pr-5">
              <form onSubmit={handleSubmit} className="space-y-2.5">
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
                      className="w-full h-10 px-3 rounded-xl border border-[#DDD4C6] bg-[#FCFCFB] focus:bg-white focus:border-[#B82E3D] focus:outline-none text-sm text-[#1E1B18] placeholder:text-[#968D83] transition-colors select-text"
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
                      className="w-full h-10 px-3 rounded-xl border border-[#DDD4C6] bg-[#FCFCFB] focus:bg-white focus:border-[#B82E3D] focus:outline-none text-sm text-[#1E1B18] placeholder:text-[#968D83] transition-colors select-text"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={saving}
                    className="h-10 px-4 rounded-xl bg-[#B82E3D] hover:bg-[#992431] disabled:opacity-60 text-white text-sm font-semibold shadow-xs transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Send className="w-3.5 h-3.5 shrink-0" />
                    <span>{saving ? 'Envoi…' : copy.buttonLabel}</span>
                  </button>
                </div>

                <label className="flex items-start gap-2 text-xs text-[#6E655C] cursor-pointer select-none">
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
