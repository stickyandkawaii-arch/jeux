import React, { useState, useEffect } from 'react';
import { Mail, Send, CheckCircle2, Bell, Star } from 'lucide-react';
import { HollySprigCorner } from '../../components/common/ChristmasThemeDecor';

const NEWSLETTER_STORAGE_KEY = 'sticky_kawaii_newsletter_subscribed';

interface NewsletterSectionProps {
  onSubscribe?: (email: string) => boolean;
}

export const NewsletterSection: React.FC<NewsletterSectionProps> = ({ onSubscribe }) => {
  const [email, setEmail] = useState('');
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [savedEmail, setSavedEmail] = useState('');

  useEffect(() => {
    const stored = localStorage.getItem(NEWSLETTER_STORAGE_KEY);
    if (stored) {
      setIsSubscribed(true);
      setSavedEmail(stored);
    }
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!cleanEmail || !emailRegex.test(cleanEmail)) {
      setErrorMessage('Veuillez entrer une adresse email valide.');
      return;
    }

    setIsLoading(true);

    if (onSubscribe) {
      onSubscribe(cleanEmail);
    }

    setTimeout(() => {
      setIsLoading(false);
      setIsSubscribed(true);
      setSavedEmail(cleanEmail);
      localStorage.setItem(NEWSLETTER_STORAGE_KEY, cleanEmail);
      setEmail('');
    }, 500);
  };

  const handleReset = () => {
    localStorage.removeItem(NEWSLETTER_STORAGE_KEY);
    setIsSubscribed(false);
    setSavedEmail('');
  };

  return (
    <section id="newsletter-section" className="w-full pt-4 pb-8">
      <div className="relative overflow-hidden rounded-[24px] bg-white border border-[#D4E0DC] shadow-sm">
        <div className="h-1.5 w-full bg-gradient-to-r from-[#21463A] via-[#C99A3B] to-[#B82E3D]" />
        <HollySprigCorner className="top-3 right-3 opacity-85" />

        <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          {/* Left / Info Column */}
          <div className="md:col-span-6 space-y-3 text-left pr-8 md:pr-0">
            <div className="inline-flex items-center gap-2 text-[#21463A]">
              <span className="w-8 h-8 rounded-xl bg-[#EEF6F3] border border-[#D4E0DC] flex items-center justify-center shrink-0">
                <Mail className="w-4 h-4 text-[#21463A]" />
              </span>
              <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#B82E3D]">
                La gazette du blog
              </span>
            </div>

            <h2 className="text-xl sm:text-2xl lg:text-3xl font-bold text-[#21463A] font-editorial leading-tight">
              Ne manque aucune <span className="text-[#B82E3D]">nouveauté de l’atelier</span> !
            </h2>

            <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed">
              Reçois l’actualité de l’atelier, les nouveaux drops de stickers, les tutoriels DIY créatifs et les petites attentions de saison.
            </p>

            <div className="flex flex-wrap gap-2 pt-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#21463A] bg-[#FAF6EE] px-3 py-1.5 rounded-xl border border-[#D4E0DC]">
                <Bell className="w-3.5 h-3.5 text-[#B82E3D] shrink-0" />
                <span>1 mail par semaine</span>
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
                  <div className="space-y-1">
                    <label
                      htmlFor="newsletter-email-input"
                      className="block text-xs font-bold text-[#21463A] uppercase tracking-wider"
                    >
                      Votre adresse email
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
                        <span>Recevoir les e-mails</span>
                        <Send className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                      </>
                    )}
                  </button>

                  <p className="text-[11px] text-[#6B7672] text-center leading-normal">
                    Vos données restent confidentielles. Désabonnement possible à tout moment en 1 clic.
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
      </div>
    </section>
  );
};
