import React, { useState, useEffect } from 'react';
import { Mail, Send, CheckCircle2, Bell, Star, Edit3, RotateCcw, Save, X } from 'lucide-react';
import { CandyCaneRibbonTrim, HollySprigCorner } from '../../components/common/ChristmasThemeDecor';
import { useSiteTheme } from '../../utils/siteTheme';
import {
  DEFAULT_NEWSLETTER_BLOCK_COPY,
  broadcastNewsletterCopyUpdate,
  resolveNewsletterBlockCopy,
} from '../../components/shop/ShopNewsletterBlock';
import { saveShopNewsletterSubscriber } from '../../utils/shopDataService';
import { auth, db, doc, setDoc } from '../../firebase';
import { isAdminEmail } from '../../utils/categoriesAndUrls';

const NEWSLETTER_STORAGE_KEY = 'sticky_kawaii_newsletter_subscribed';

interface NewsletterSectionProps {
  onSubscribe?: (email: string) => boolean;
}

export const NewsletterSection: React.FC<NewsletterSectionProps> = ({ onSubscribe }) => {
  const siteTheme = useSiteTheme();
  const isNoel = siteTheme === 'noel';
  const [firstName, setFirstName] = useState('');
  const [email, setEmail] = useState('');
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [savedEmail, setSavedEmail] = useState('');

  const [copy, setCopy] = useState(() => resolveNewsletterBlockCopy());
  const [editingCopy, setEditingCopy] = useState(false);
  const [copyDraft, setCopyDraft] = useState(() => resolveNewsletterBlockCopy());
  const [savingCopy, setSavingCopy] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);

  const isAdmin = isAdminEmail(auth.currentUser?.email || '');

  useEffect(() => {
    const stored = localStorage.getItem(NEWSLETTER_STORAGE_KEY);
    if (stored) {
      setIsSubscribed(true);
      setSavedEmail(stored);
    }
  }, []);

  useEffect(() => {
    const onCopyUpdated = () => {
      const next = resolveNewsletterBlockCopy();
      setCopy(next);
      if (!editingCopy) setCopyDraft(next);
    };
    window.addEventListener('sk-newsletter-copy-updated', onCopyUpdated);
    return () => window.removeEventListener('sk-newsletter-copy-updated', onCopyUpdated);
  }, [editingCopy]);

  const handleSaveCopy = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCopy(true);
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
      await setDoc(
        doc(db, 'shop_settings', 'default'),
        {
          newsletterBlock: nextBlock,
          companySettings: { newsletterBlock: nextBlock },
          updatedAt: Date.now(),
        },
        { merge: true }
      ).catch(() => {});
      setEditingCopy(false);
      setCopyFeedback('Texte du bloc newsletter enregistré.');
      window.setTimeout(() => setCopyFeedback(null), 3500);
    } finally {
      setSavingCopy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!cleanEmail || !emailRegex.test(cleanEmail)) {
      setErrorMessage('Veuillez entrer une adresse email valide.');
      return;
    }

    setIsLoading(true);
    try {
      if (onSubscribe) {
        onSubscribe(cleanEmail);
      }
      const now = Date.now();
      await saveShopNewsletterSubscriber({
        id: `nl_${cleanEmail.replace(/[^a-z0-9]/g, '_')}`,
        email: cleanEmail,
        firstName: firstName.trim() || undefined,
        status: 'subscribed',
        source: 'footer',
        consentedAt: now,
        consentText: copy.consentLabel,
        updatedAt: now,
      });

      setIsSubscribed(true);
      setSavedEmail(cleanEmail);
      localStorage.setItem(NEWSLETTER_STORAGE_KEY, cleanEmail);
      setEmail('');
      setFirstName('');
    } catch {
      setErrorMessage('Impossible de valider votre inscription pour le moment.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    localStorage.removeItem(NEWSLETTER_STORAGE_KEY);
    setIsSubscribed(false);
    setSavedEmail('');
  };

  return (
    <section id="newsletter-section" className="w-full pt-4 pb-8">
      <div
        className={`relative overflow-hidden rounded-[24px] shadow-sm ${
          isNoel
            ? 'bg-[#FFFDFB] border-2 border-[#EAC8CB]'
            : siteTheme === 'hiver'
            ? 'bg-white border-2 border-[#C7DCEB]'
            : 'bg-white border border-[#D4E0DC]'
        }`}
      >
        {siteTheme !== 'classique' ? (
          <CandyCaneRibbonTrim />
        ) : (
          <div className="h-1.5 w-full bg-gradient-to-r from-[#8A5EB0] via-[#B896D8] to-[#5D3B82]" />
        )}
        <HollySprigCorner className="top-3 right-3 opacity-85" />

        {copyFeedback && (
          <div className="mx-6 mt-4 px-3.5 py-2 rounded-xl bg-[#EEF6F3] border border-[#BBD6CB] text-xs font-semibold text-[#21463A] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{copyFeedback}</span>
          </div>
        )}

        {editingCopy && isAdmin ? (
          <form onSubmit={handleSaveCopy} className="p-6 sm:p-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#D4E0DC] pr-10">
              <h3 className="font-editorial text-lg font-bold text-[#21463A]">
                Modifier le texte du bloc Newsletter
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCopyDraft({ ...DEFAULT_NEWSLETTER_BLOCK_COPY })}
                  className="px-3 py-1.5 rounded-lg border border-[#D4E0DC] bg-[#FAF6EE] hover:bg-white text-xs font-semibold text-[#5C534A] inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Réinitialiser</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditingCopy(false)}
                  className="p-1.5 rounded-lg border border-[#D4E0DC] bg-white hover:bg-[#FAF6EE] text-[#5C534A] cursor-pointer"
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
                  value={copyDraft.eyebrow}
                  onChange={(e) => setCopyDraft((p) => ({ ...p, eyebrow: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0DC] bg-[#FAF6EE]/70 text-xs sm:text-sm text-[#1E1B18] select-text"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-bold text-[#21463A]">Texte du bouton</span>
                <input
                  type="text"
                  value={copyDraft.buttonLabel}
                  onChange={(e) => setCopyDraft((p) => ({ ...p, buttonLabel: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0DC] bg-[#FAF6EE]/70 text-xs sm:text-sm text-[#1E1B18] select-text"
                />
              </label>

              <label className="block space-y-1 md:col-span-2">
                <span className="text-xs font-bold text-[#21463A]">Titre principal</span>
                <input
                  type="text"
                  value={copyDraft.title}
                  onChange={(e) => setCopyDraft((p) => ({ ...p, title: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0DC] bg-[#FAF6EE]/70 text-sm font-semibold text-[#1E1B18] select-text"
                />
              </label>

              <label className="block space-y-1 md:col-span-2">
                <span className="text-xs font-bold text-[#21463A]">Description</span>
                <textarea
                  rows={2}
                  value={copyDraft.description}
                  onChange={(e) => setCopyDraft((p) => ({ ...p, description: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0DC] bg-[#FAF6EE]/70 text-xs sm:text-sm text-[#1E1B18] select-text"
                />
              </label>

              <label className="block space-y-1 md:col-span-2">
                <span className="text-xs font-bold text-[#21463A]">Texte de confidentialité / RGPD</span>
                <input
                  type="text"
                  value={copyDraft.consentLabel}
                  onChange={(e) => setCopyDraft((p) => ({ ...p, consentLabel: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4E0DC] bg-[#FAF6EE]/70 text-xs text-[#1E1B18] select-text"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingCopy(false)}
                className="px-4 py-2 rounded-xl border border-[#D4E0DC] bg-white text-xs font-semibold text-[#5C534A] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={savingCopy}
                className="px-5 py-2 rounded-xl bg-[#21463A] hover:bg-[#18352C] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingCopy ? 'Enregistrement…' : 'Enregistrer le texte'}</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            {/* Left / Info Column */}
            <div className="md:col-span-6 space-y-3 text-left pr-8 md:pr-0">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-2 text-[#21463A]">
                  <span className="w-8 h-8 rounded-xl bg-[#EEF6F3] border border-[#D4E0DC] flex items-center justify-center shrink-0">
                    <Mail className="w-4 h-4 text-[#21463A]" />
                  </span>
                  <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#B82E3D]">
                    {copy.eyebrow}
                  </span>
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setCopyDraft(resolveNewsletterBlockCopy());
                      setEditingCopy(true);
                    }}
                    className="px-2.5 py-1 rounded-lg border border-[#D4E0DC] bg-[#FAF6EE] hover:bg-[#EEF6F3] text-[11px] font-bold text-[#21463A] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>Modifier le texte</span>
                  </button>
                )}
              </div>

              <h2 className="text-xl sm:text-2xl lg:text-3xl font-bold text-[#21463A] font-editorial leading-tight">
                {copy.title}
              </h2>

              <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed whitespace-pre-line">
                {copy.description}
              </p>

              <div className="flex flex-wrap gap-2 pt-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#21463A] bg-[#FAF6EE] px-3 py-1.5 rounded-xl border border-[#D4E0DC]">
                  <Bell className="w-3.5 h-3.5 text-[#B82E3D] shrink-0" />
                  <span>Nouveautés de l’atelier</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#21463A] bg-[#FAF6EE] px-3 py-1.5 rounded-xl border border-[#D4E0DC]">
                  <Star className="w-3.5 h-3.5 text-[#C99A3B] fill-[#C99A3B] shrink-0" />
                  <span>100% gratuit &amp; sans spam</span>
                </div>
              </div>
            </div>

            {/* Right / Form Column */}
            <div className="md:col-span-6 md:pr-6">
              <div className="bg-[#FAF6EE]/75 rounded-2xl p-5 border border-[#D4E0DC]">
                {!isSubscribed ? (
                  <form onSubmit={handleSubmit} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                      <div className="sm:col-span-5 space-y-1">
                        <label
                          htmlFor="newsletter-firstname-input"
                          className="block text-xs font-bold text-[#21463A] uppercase tracking-wider"
                        >
                          Prénom (facultatif)
                        </label>
                        <input
                          id="newsletter-firstname-input"
                          type="text"
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                          placeholder="Ton prénom"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#D4E0DC] text-sm text-[#1E1B18] placeholder:text-[#8E8478] focus:outline-hidden focus:border-[#21463A] transition-all select-text"
                        />
                      </div>

                      <div className="sm:col-span-7 space-y-1">
                        <label
                          htmlFor="newsletter-email-input"
                          className="block text-xs font-bold text-[#21463A] uppercase tracking-wider"
                        >
                          Votre adresse email *
                        </label>
                        <div className="relative">
                          <input
                            id="newsletter-email-input"
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="bonjour@exemple.com"
                            className="w-full pl-4 pr-10 py-2.5 rounded-xl bg-white border border-[#D4E0DC] text-sm text-[#1E1B18] placeholder:text-[#8E8478] focus:outline-hidden focus:border-[#21463A] transition-all select-text"
                          />
                          <Mail className="w-4 h-4 text-[#6B7672] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                      </div>
                    </div>

                    {errorMessage && (
                      <p className="text-xs font-semibold text-[#B82E3D] bg-rose-50 px-3 py-2 rounded-xl border border-rose-200">
                        {errorMessage}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={isLoading}
                      className="w-full py-2.5 px-5 rounded-xl bg-[#B82E3D] hover:bg-[#992431] text-white font-bold text-sm shadow-xs hover:shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 group disabled:opacity-70"
                    >
                      {isLoading ? (
                        <span className="inline-block animate-pulse">Inscription en cours...</span>
                      ) : (
                        <>
                          <span>{copy.buttonLabel}</span>
                          <Send className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                        </>
                      )}
                    </button>

                    <p className="text-[11px] text-[#6B7672] text-center leading-normal">
                      {copy.consentLabel}
                    </p>
                  </form>
                ) : (
                  <div className="text-center py-3 space-y-3">
                    <div className="w-12 h-12 rounded-full bg-[#EEF6F3] text-[#21463A] flex items-center justify-center mx-auto border border-[#D4E0DC]">
                      <CheckCircle2 className="w-6 h-6" />
                    </div>

                    <div>
                      <h3 className="text-base font-bold text-[#21463A] font-editorial">
                        Merci pour votre inscription !
                      </h3>
                      <p className="text-xs text-[#5C534A] mt-1">
                        Vous recevrez très bientôt notre prochaine gazette à l’adresse :
                      </p>
                      <span className="inline-block mt-2 px-3 py-1 bg-white text-[#21463A] font-mono text-xs font-bold rounded-lg border border-[#D4E0DC]">
                        {savedEmail}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={handleReset}
                      className="text-xs text-[#6B7672] hover:text-[#B82E3D] underline transition-colors cursor-pointer"
                    >
                      Modifier mon adresse email
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
