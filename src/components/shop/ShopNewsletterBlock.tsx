import React, { useEffect, useState } from 'react';
import { CheckCircle2, Edit3, Mail, RotateCcw, Save, Sparkles, X } from 'lucide-react';
import {
  ShopLegalPageSlug,
  ShopNewsletterBlockSettings,
  ShopNewsletterSubscriber,
  ShopStoreSettings,
} from '../../types';
import { HollySprigCorner } from '../common/ChristmasThemeDecor';

export const DEFAULT_NEWSLETTER_BLOCK_COPY: Required<ShopNewsletterBlockSettings> = {
  eyebrow: 'La gazette de l’atelier',
  title: 'Reçois les nouveautés et douceurs en avant-première',
  description:
    'Nouvelles collections illustrées, réassorts, ventes privées et petits mots de l’atelier directement dans ta boîte mail. Zéro spam, désinscription en un clic.',
  buttonLabel: 'Je m’inscris',
  consentLabel:
    'J’accepte de recevoir la newsletter Sticky & Kawaii par e-mail (désinscription possible à tout moment).',
};

export function resolveNewsletterBlockCopy(
  settings?: ShopStoreSettings
): Required<ShopNewsletterBlockSettings> {
  const nb =
    settings?.newsletterBlock ||
    ((settings?.companySettings as any)?.newsletterBlock as ShopNewsletterBlockSettings | undefined);
  return {
    eyebrow: nb?.eyebrow?.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.eyebrow,
    title: nb?.title?.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.title,
    description: nb?.description?.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.description,
    buttonLabel: nb?.buttonLabel?.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.buttonLabel,
    consentLabel: nb?.consentLabel?.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.consentLabel,
  };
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
  const copy = resolveNewsletterBlockCopy(settings);

  const [firstName, setFirstName] = useState('');
  const [email, setEmail] = useState(currentUserEmail || '');
  const [consent, setConsent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Admin inline text editing state
  const [editingText, setEditingText] = useState(false);
  const [draft, setDraft] = useState<Required<ShopNewsletterBlockSettings>>(copy);
  const [savingCopy, setSavingCopy] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!editingText) {
      setDraft(resolveNewsletterBlockCopy(settings));
    }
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
        consentAt: now,
        consentProof: 'Case explicite non précochée cochée sur le bloc newsletter boutique',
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
      const nextBlock: ShopNewsletterBlockSettings = {
        eyebrow: draft.eyebrow.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.eyebrow,
        title: draft.title.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.title,
        description: draft.description.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.description,
        buttonLabel: draft.buttonLabel.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.buttonLabel,
        consentLabel: draft.consentLabel.trim() || DEFAULT_NEWSLETTER_BLOCK_COPY.consentLabel,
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
      className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-2 pb-8"
    >
      <div className="relative overflow-hidden rounded-[22px] bg-white border border-[#D4E0DC] shadow-sm">
        <div className="h-1 w-full bg-gradient-to-r from-[#21463A] via-[#C99A3B] to-[#B82E3D]" />
        <HollySprigCorner className="top-2.5 right-2.5 opacity-80" />

        {copyFeedback && (
          <div className="mx-5 sm:mx-6 mt-4 px-3.5 py-2 rounded-xl bg-[#EEF6F3] border border-[#BBD6CB] text-xs font-semibold text-[#21463A] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{copyFeedback}</span>
          </div>
        )}

        {editingText && isAdmin && settings && onSaveSettings ? (
          <form onSubmit={handleSaveCopy} className="p-5 sm:p-6 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#D4E0DC] pr-12">
              <h3 className="font-editorial text-lg font-bold text-[#21463A]">
                Modifier le texte du bloc Newsletter
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDraft({ ...DEFAULT_NEWSLETTER_BLOCK_COPY })}
                  className="px-3 py-1.5 rounded-lg border border-[#D4E0DC] bg-[#FAF6EE] hover:bg-white text-xs font-semibold text-[#5C534A] inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Texte par défaut</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditingText(false)}
                  className="p-1.5 rounded-lg border border-[#D4E0DC] bg-white hover:bg-[#FAF6EE] text-[#5C534A] cursor-pointer"
                  aria-label="Fermer l’éditeur"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-bold text-[#21463A]">Sur-titre</span>
                <input
                  type="text"
                  value={draft.eyebrow}
                  onChange={(e) => setDraft((p) => ({ ...p, eyebrow: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0DC] bg-[#FAF6EE]/70 text-xs sm:text-sm text-[#1E1B18] select-text"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-bold text-[#21463A]">Texte du bouton</span>
                <input
                  type="text"
                  value={draft.buttonLabel}
                  onChange={(e) => setDraft((p) => ({ ...p, buttonLabel: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0DC] bg-[#FAF6EE]/70 text-xs sm:text-sm text-[#1E1B18] select-text"
                />
              </label>

              <label className="block space-y-1 md:col-span-2">
                <span className="text-xs font-bold text-[#21463A]">Titre principal</span>
                <input
                  type="text"
                  value={draft.title}
                  onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0DC] bg-[#FAF6EE]/70 text-sm font-semibold text-[#1E1B18] select-text"
                />
              </label>

              <label className="block space-y-1 md:col-span-2">
                <span className="text-xs font-bold text-[#21463A]">Description</span>
                <textarea
                  rows={2}
                  value={draft.description}
                  onChange={(e) => setDraft((p) => ({ ...p, description: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0DC] bg-[#FAF6EE]/70 text-xs sm:text-sm text-[#1E1B18] select-text"
                />
              </label>

              <label className="block space-y-1 md:col-span-2">
                <span className="text-xs font-bold text-[#21463A]">Texte de la case RGPD</span>
                <input
                  type="text"
                  value={draft.consentLabel}
                  onChange={(e) => setDraft((p) => ({ ...p, consentLabel: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0DC] bg-[#FAF6EE]/70 text-xs text-[#1E1B18] select-text"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingText(false)}
                className="px-4 py-2 rounded-xl border border-[#D4E0DC] bg-white hover:bg-[#FAF6EE] text-xs font-semibold text-[#5C534A] cursor-pointer"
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
          <div className="px-5 sm:px-6 lg:px-8 py-4 sm:py-5 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-6 items-center">
            {/* Left editorial message */}
            <div className="md:col-span-5 space-y-1.5 pr-8 md:pr-0">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1.5 text-[#21463A]">
                  <span className="w-7 h-7 rounded-lg bg-[#EEF6F3] border border-[#D4E0DC] flex items-center justify-center shrink-0">
                    <Mail className="w-3.5 h-3.5 text-[#21463A]" />
                  </span>
                  <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#B82E3D]">
                    {copy.eyebrow}
                  </span>
                </div>

                {isAdmin && settings && onSaveSettings && (
                  <button
                    type="button"
                    onClick={() => {
                      setDraft(resolveNewsletterBlockCopy(settings));
                      setEditingText(true);
                    }}
                    className="px-2 py-0.5 rounded-lg border border-[#D4E0DC] bg-[#FAF6EE] hover:bg-[#EEF6F3] text-[11px] font-bold text-[#21463A] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>Modifier le texte</span>
                  </button>
                )}
              </div>

              <h2 className="font-editorial text-lg sm:text-xl lg:text-2xl font-bold text-[#21463A] leading-snug">
                {copy.title}
              </h2>

              <p className="text-xs text-[#5C534A] leading-relaxed whitespace-pre-line">
                {copy.description}
              </p>
            </div>

            {/* Right signup form */}
            <div className="md:col-span-7 md:pr-8">
              <form onSubmit={handleSubmit} className="space-y-2.5">
                {error && (
                  <div className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-[#B82E3D]">
                    {error}
                  </div>
                )}

                {success && (
                  <div className="px-3 py-2 rounded-xl bg-[#EEF6F3] border border-[#BBD6CB] text-xs font-semibold text-[#21463A] flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-[#21463A]" />
                    <span>{success}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <div className="sm:col-span-4">
                    <label className="sr-only" htmlFor="shop-nl-firstname">
                      Prénom (facultatif)
                    </label>
                    <input
                      id="shop-nl-firstname"
                      type="text"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Prénom (facultatif)"
                      className="w-full px-3 py-2 rounded-xl border border-[#D4E0DC] bg-[#FAF6EE]/70 focus:bg-white focus:border-[#21463A] focus:outline-none text-xs sm:text-sm text-[#1E1B18] transition-colors select-text"
                    />
                  </div>

                  <div className="sm:col-span-5">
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
                      className="w-full px-3 py-2 rounded-xl border border-[#D4E0DC] bg-[#FAF6EE]/70 focus:bg-white focus:border-[#21463A] focus:outline-none text-xs sm:text-sm text-[#1E1B18] transition-colors select-text"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <button
                      type="submit"
                      disabled={saving}
                      className="w-full h-full min-h-[38px] px-3.5 py-2 rounded-xl bg-[#B82E3D] hover:bg-[#992431] disabled:opacity-60 text-white text-xs sm:text-sm font-bold shadow-xs transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span>{saving ? 'Envoi…' : copy.buttonLabel}</span>
                    </button>
                  </div>
                </div>

                <label className="flex items-start gap-2 text-[11px] sm:text-xs text-[#5C534A] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5 w-3.5 h-3.5 rounded accent-[#21463A] shrink-0 cursor-pointer"
                  />
                  <span className="leading-snug">
                    {copy.consentLabel}{' '}
                    {onOpenLegalPage && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          onOpenLegalPage('politique-confidentialite');
                        }}
                        className="underline text-[#21463A] hover:text-[#B82E3D] font-semibold cursor-pointer"
                      >
                        Politique de confidentialité
                      </button>
                    )}
                  </span>
                </label>
              </form>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
