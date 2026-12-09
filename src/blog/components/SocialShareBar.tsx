import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Share2,
  Link2,
  Check,
  Sparkles,
  X,
  Pin,
} from 'lucide-react';
import { Article } from '../types';

interface SocialShareBarProps {
  article: Article;
  floatingOnly?: boolean;
}

export const SocialShareBar: React.FC<SocialShareBarProps> = ({ article }) => {
  const [copied, setCopied] = useState(false);
  const [showFloatingBar, setShowFloatingBar] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}#blog/${encodeURIComponent(article.slug || article.id)}`
      : `https://stickyandkawaii.eu/#blog/${encodeURIComponent(article.slug || article.id)}`;

  const shareTitle = `${article.title} • Blog Sticky & Kawaii ✨`;
  const shareSummary =
    article.summary ||
    'Découvrez cet article créatif et mignon sur le blog officiel de Sticky & Kawaii !';

  const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareTitle)}&url=${encodeURIComponent(shareUrl)}&hashtags=stickyandkawaii,stickers,stationery`;
  const pinterestUrl = `https://pinterest.com/pin/create/button/?url=${encodeURIComponent(shareUrl)}&media=${encodeURIComponent(article.coverImage)}&description=${encodeURIComponent(`${shareTitle} - ${shareSummary}`)}`;
  const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;

  const handleCopyLink = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = shareUrl;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (err) {
      console.error('Failed to copy link', err);
    }
  };

  useEffect(() => {
    const handleScroll = () => {
      const scrollY = window.scrollY || window.pageYOffset;
      setShowFloatingBar(scrollY > 300);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToReactions = () => {
    const el = document.getElementById('kawaii-reactions-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <>
      {/* 1. IN-PAGE SHARING SECTION */}
      <div className="mt-8 p-5 sm:p-7 rounded-3xl bg-gradient-to-br from-[#FAF6EE] via-white to-[#EEF6F3] border border-[#D4E0DC] shadow-xs">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EEF6F3] border border-[#D4E0DC] text-[#21463A] text-xs font-bold mb-2">
              <Sparkles className="w-3.5 h-3.5 text-[#C99A3B]" />
              <span>Partager la douceur</span>
            </div>
            <h3 className="font-editorial text-base sm:text-lg font-extrabold text-[#21463A]">
              Vous avez aimé cet article ? Diffusez-le ! ✨
            </h3>
            <p className="text-xs text-[#5C534A] mt-1 max-w-md">
              Partagez cette inspiration avec vos ami(e)s créatifs sur vos réseaux préférés ou enregistrez l&apos;idée.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap w-full md:w-auto">
            <a
              href={twitterUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-[#1E293B] hover:bg-black text-white text-xs font-bold transition-all transform hover:-translate-y-0.5 shadow-xs"
              title="Partager sur X (Twitter)"
            >
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
              <span>X (Twitter)</span>
            </a>

            <a
              href={pinterestUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-[#B82E3D] hover:bg-[#9A2330] text-white text-xs font-bold transition-all transform hover:-translate-y-0.5 shadow-xs"
              title="Épingler sur Pinterest"
            >
              <Pin className="w-3.5 h-3.5 fill-current" />
              <span>Pinterest</span>
            </a>

            <a
              href={facebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-[#1877F2] hover:bg-[#145dbf] text-white text-xs font-bold transition-all transform hover:-translate-y-0.5 shadow-xs"
              title="Partager sur Facebook"
            >
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
              <span>Facebook</span>
            </a>

            <button
              type="button"
              onClick={handleCopyLink}
              className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl border text-xs font-bold transition-all shadow-xs cursor-pointer ${
                copied
                  ? 'bg-[#EEF6F3] border-[#21463A] text-[#21463A]'
                  : 'bg-white border-[#D4E0DC] text-[#21463A] hover:bg-[#EEF6F3] hover:border-[#21463A]/40'
              }`}
              title="Copier l'adresse de l'article"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#21463A]" />
                  <span>Copié !</span>
                </>
              ) : (
                <>
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Copier lien</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* 2. FLOATING SHARING BAR */}
      <AnimatePresence>
        {showFloatingBar && !isDismissed && (
          <motion.aside
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.9 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 max-w-[95vw] sm:max-w-max"
            aria-label="Barre flottante de partage social"
          >
            <div className="bg-white/95 backdrop-blur-md px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-full border border-[#D4E0DC] shadow-xl flex items-center gap-2 sm:gap-3 text-[#21463A]">
              <div className="flex items-center gap-1.5 pl-1.5 pr-1 border-r border-[#D4E0DC]">
                <Share2 className="w-3.5 h-3.5 text-[#B82E3D]" />
                <span className="text-xs font-bold text-[#21463A] hidden sm:inline">Partager</span>
              </div>

              <div className="flex items-center gap-1.5">
                <a
                  href={twitterUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-8 h-8 rounded-full bg-[#1E293B] hover:bg-black text-white flex items-center justify-center transition-transform hover:scale-110 shadow-2xs"
                  title="Partager sur X (Twitter)"
                >
                  <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                  </svg>
                </a>

                <a
                  href={pinterestUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-8 h-8 rounded-full bg-[#B82E3D] hover:bg-[#9A2330] text-white flex items-center justify-center transition-transform hover:scale-110 shadow-2xs"
                  title="Épingler sur Pinterest"
                >
                  <Pin className="w-3.5 h-3.5 fill-current" />
                </a>

                <a
                  href={facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-8 h-8 rounded-full bg-[#1877F2] hover:bg-[#145dbf] text-white flex items-center justify-center transition-transform hover:scale-110 shadow-2xs"
                  title="Partager sur Facebook"
                >
                  <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                  </svg>
                </a>

                <button
                  type="button"
                  onClick={handleCopyLink}
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-all hover:scale-110 border cursor-pointer ${
                    copied
                      ? 'bg-[#21463A] border-[#21463A] text-white'
                      : 'bg-[#FAF6EE] border-[#D4E0DC] text-[#21463A] hover:bg-[#EEF6F3]'
                  }`}
                  title={copied ? 'Lien copié !' : 'Copier le lien'}
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                </button>

                <button
                  type="button"
                  onClick={scrollToReactions}
                  className="hidden sm:flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FDF1F2] hover:bg-[#FCE2E5] text-[#B82E3D] border border-[#F1C6CB] text-[11px] font-bold transition-all hover:scale-105 cursor-pointer ml-1"
                  title="Réagir avec un emoji kawaii"
                >
                  <span>💖</span>
                  <span>Réagir</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsDismissed(true)}
                className="p-1 rounded-full text-[#7A6F65] hover:text-[#21463A] hover:bg-[#EEF6F3] transition-colors ml-1 cursor-pointer"
                title="Masquer la barre de partage"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  );
};
