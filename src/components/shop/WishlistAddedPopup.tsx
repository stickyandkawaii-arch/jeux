import React, { useEffect } from 'react';
import {
  Gift,
  Heart,
  Mail,
  Package,
  Plus,
  User,
  X,
} from 'lucide-react';
import { ShopProduct } from '../../types';
import { useSiteTheme } from '../../utils/siteTheme';

export interface WishlistAddedPromptData {
  product?: ShopProduct;
  variantLabel?: string;
  imageUrl?: string;
  addedCount: number;
}

export interface WishlistAddedPopupProps {
  promptData: WishlistAddedPromptData | null;
  totalWishlistCount: number;
  onClose: () => void;
  onSendToSanta: () => void;
  onSendToSelf: () => void;
}

export const WishlistAddedPopup: React.FC<WishlistAddedPopupProps> = ({
  promptData,
  totalWishlistCount,
  onClose,
  onSendToSanta,
  onSendToSelf,
}) => {
  const siteTheme = useSiteTheme();
  const isNoel = siteTheme === 'noel';

  useEffect(() => {
    if (!promptData) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [promptData, onClose]);

  if (!promptData) return null;

  const isMultiple = promptData.addedCount > 1;

  return (
    <div
      className="fixed inset-0 z-[75] bg-[#1E1B18]/55 backdrop-blur-[3px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wishlist-added-popup-title"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-[460px] rounded-[28px] bg-[#FDFBF7] shadow-2xl overflow-hidden border-2 animate-vault-result ${
          isNoel ? 'border-[#C99A3B]/80' : 'border-[#D8C8EC]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Festive Christmas Banner Header */}
        <div
          className={`relative px-6 pt-5 pb-6 text-white overflow-hidden ${
            isNoel
              ? 'bg-gradient-to-br from-[#A82433] via-[#C13242] to-[#911C2A]'
              : 'bg-gradient-to-r from-[#5D3B82] to-[#8A5EB0]'
          }`}
        >
          {/* Decorative Christmas Pine, Holly & Stars SVG backdrop */}
          {isNoel && (
            <svg
              aria-hidden="true"
              viewBox="0 0 460 110"
              className="absolute inset-0 w-full h-full pointer-events-none opacity-90"
              preserveAspectRatio="none"
            >
              {/* Soft snow stars */}
              <g fill="#FFFDF7" opacity="0.45">
                <circle cx="28" cy="24" r="2" />
                <circle cx="78" cy="14" r="1.5" />
                <circle cx="154" cy="20" r="1.8" />
                <circle cx="310" cy="18" r="1.6" />
                <circle cx="388" cy="28" r="2.2" />
                <circle cx="430" cy="14" r="1.4" />
              </g>
              {/* Top-left holly sprig */}
              <g transform="translate(12, 8)">
                <ellipse cx="14" cy="12" rx="12" ry="5" transform="rotate(-22 14 12)" fill="#18382D" />
                <ellipse cx="26" cy="18" rx="11" ry="4.5" transform="rotate(20 26 18)" fill="#1E4B3B" />
                <circle cx="19" cy="14" r="3.4" fill="#E63946" />
                <circle cx="24" cy="10" r="2.8" fill="#D62828" />
                <circle cx="16" cy="19" r="2.6" fill="#F25C66" />
              </g>
              {/* Bottom gold dotted ribbon trim */}
              <line
                x1="0"
                y1="106"
                x2="460"
                y2="106"
                stroke="#F3D27A"
                strokeWidth="3"
                strokeDasharray="8 6"
                opacity="0.7"
              />
            </svg>
          )}

          <div className="relative flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border ${
                  isNoel
                    ? 'bg-white/15 border-[#F3D27A]/60 text-[#F8DF8C]'
                    : 'bg-white/15 border-white/30 text-white'
                }`}
              >
                <Heart className="w-5 h-5 fill-current" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#F8E7B9]">
                  {isNoel ? 'Liste au Père Noël' : 'Ma Liste de Souhaits'} · {totalWishlistCount}{' '}
                  article{totalWishlistCount > 1 ? 's' : ''}
                </p>
                <h2
                  id="wishlist-added-popup-title"
                  className="font-editorial text-lg sm:text-xl font-bold leading-snug text-white"
                >
                  {isMultiple
                    ? `${promptData.addedCount} créations ajoutées !`
                    : 'Ajouté à ta liste de souhaits !'}
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer la fenêtre"
              className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-5">
          {/* Added Item Preview */}
          {promptData.product && (
            <div className="p-3 rounded-2xl bg-white border border-[#E5DDD0] flex items-center gap-3">
              <div className="w-14 h-14 rounded-xl overflow-hidden bg-[#F8F5EE] border border-[#E5DDD0] shrink-0">
                {promptData.imageUrl || promptData.product.imageUrl ? (
                  <img
                    src={promptData.imageUrl || promptData.product.imageUrl}
                    alt={promptData.product.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[#8E8478]">
                    <Package className="w-5 h-5" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-[#1E1B18] truncate">
                  {promptData.product.name}
                </p>
                {promptData.variantLabel && (
                  <p className="text-xs text-[#5C534A] truncate">
                    {promptData.variantLabel}
                  </p>
                )}
                {isMultiple && (
                  <p className="text-[11px] font-semibold text-[#21463A] mt-0.5">
                    + {promptData.addedCount - 1} autre{promptData.addedCount - 1 > 1 ? 's' : ''} article
                    {promptData.addedCount - 1 > 1 ? 's' : ''} de ton panier
                  </p>
                )}
              </div>
            </div>
          )}

          <p className="text-sm text-[#4A423A] text-center leading-relaxed">
            {isNoel
              ? 'Que souhaites-tu faire maintenant avec ta lettre de Noël ?'
              : 'Que souhaites-tu faire maintenant avec ta liste de souhaits ?'}
          </p>

          {/* 3 Direct Actions */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={onSendToSanta}
              className={`w-full py-3.5 px-5 rounded-full text-white text-sm font-bold shadow-[0_3px_0_#8B2235] transition-all cursor-pointer flex items-center justify-center gap-2 ${
                isNoel
                  ? 'bg-[#C83E4D] hover:bg-[#A9313F]'
                  : 'bg-[#5D3B82] hover:bg-[#4B2D6B]'
              }`}
            >
              <Gift className="w-4 h-4 shrink-0" />
              <span>
                {isNoel
                  ? 'Envoyer ma liste au Père Noël (à un proche)'
                  : 'Envoyer ma liste à un proche'}
              </span>
            </button>

            <button
              type="button"
              onClick={onSendToSelf}
              className="w-full py-3 px-5 rounded-full bg-[#21463A] hover:bg-[#19362C] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <User className="w-4 h-4 shrink-0" />
              <span>M’envoyer ma liste par e-mail (à moi-même)</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-full py-3 px-5 rounded-full bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] text-[#1E1B18] text-xs sm:text-sm font-bold transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4 shrink-0 text-[#21463A]" />
              <span>Continuer de remplir ma liste</span>
            </button>
          </div>

          {isNoel && (
            <p className="text-[11px] text-[#7A7067] text-center inline-flex items-center justify-center gap-1.5 w-full">
              <Mail className="w-3.5 h-3.5 text-[#C99A3B] shrink-0" />
              <span>Tu pourras glisser ta lettre dans la boîte du Père Noël à tout moment.</span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
