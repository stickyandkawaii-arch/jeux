import React, { useState } from 'react';
import { Gift, ShoppingBag, X } from 'lucide-react';
import {
  GIFT_CARD_AMOUNTS_CENTS,
  GIFT_CARD_PRODUCT_ID,
  getGiftCardVariantIdForAmount,
} from '../../data/giftCardProduct';
import { formatPriceCents } from '../../data/defaultShopSettings';
import { useSiteTheme } from '../../utils/siteTheme';
import { ThemeBrandLogo } from '../ThemeBrandLogo';

export interface GiftCardModalProps {
  isOpen: boolean;
  currency?: string;
  onClose: () => void;
  onAddGiftCardToCart: (variantId: string, quantity: number, goToCheckout?: boolean) => void;
}

export const GiftCardModal: React.FC<GiftCardModalProps> = ({
  isOpen,
  currency = 'EUR',
  onClose,
  onAddGiftCardToCart,
}) => {
  const siteTheme = useSiteTheme();
  const isNoel = siteTheme === 'noel';
  const isHiver = siteTheme === 'hiver';
  const [selectedAmountCents, setSelectedAmountCents] = useState<number>(2000);
  const [quantity, setQuantity] = useState<number>(1);

  if (!isOpen) return null;

  const variantId = getGiftCardVariantIdForAmount(selectedAmountCents);

  const headerBg = isNoel
    ? 'bg-gradient-to-r from-[#B82E3D] via-[#C63646] to-[#A42231]'
    : isHiver
      ? 'bg-gradient-to-r from-[#1D5B8A] via-[#266D9E] to-[#17486D]'
      : 'bg-gradient-to-r from-[#6B3FA0] via-[#7E52B5] to-[#573184]';

  const cardSurface = isNoel
    ? 'bg-gradient-to-br from-[#C63344] via-[#B42737] to-[#911A27] border-[#E6C067]/80'
    : isHiver
      ? 'bg-gradient-to-br from-[#2B6E9E] via-[#1F5885] to-[#163F61] border-[#B9DCFA]/60'
      : 'bg-gradient-to-br from-[#7E50B5] via-[#693D9E] to-[#4E2A7A] border-[#E2CCF8]/60';

  const ribbonColor = isNoel ? '#F3D27A' : isHiver ? '#D6ECFA' : '#F4D89C';
  const ribbonShade = isNoel ? '#D8A944' : isHiver ? '#9EC8E6' : '#D9B15F';

  const accentBg = isNoel
    ? 'bg-[#B82E3D] hover:bg-[#9B2330]'
    : isHiver
      ? 'bg-[#1D5B8A] hover:bg-[#16476D]'
      : 'bg-[#6B3FA0] hover:bg-[#573184]';

  const accentBorder = isNoel
    ? 'border-[#B82E3D]'
    : isHiver
      ? 'border-[#1D5B8A]'
      : 'border-[#6B3FA0]';

  const handleAdd = (goToCheckout: boolean) => {
    onAddGiftCardToCart(variantId, Math.max(1, quantity), goToCheckout);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-[#1E1B18]/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Offrir une carte cadeau Sticky & Kawaii"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md sm:max-w-lg max-h-[92dvh] bg-white border border-[#E5DDD0] rounded-3xl shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Compact Festive Header */}
        <div
          className={`px-4 sm:px-6 py-3 sm:py-3.5 flex items-center justify-between gap-3 text-white border-b-2 border-[#E6C067]/70 shrink-0 ${headerBg}`}
        >
          <div className="min-w-0">
            <h2 className="font-editorial text-base sm:text-lg font-bold leading-snug">
              Offrir une carte cadeau
            </h2>
            <p className="text-[11px] sm:text-xs text-white/85">
              Envoi par e-mail · Valable 1 an sur toute la boutique
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content Area (fits comfortably on screen without clipping) */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-4 bg-white">
          {/* Well-Proportioned Landscape Gift Card Preview */}
          <div
            className={`relative rounded-2xl border-2 ${cardSurface} text-white px-4 py-4 sm:px-5 sm:py-5 shadow-md overflow-hidden`}
          >
            {/* Inner delicate gold frame (CSS border, zero distortion) */}
            <div
              aria-hidden="true"
              className="absolute inset-2 rounded-xl border border-[#F3D27A]/35 pointer-events-none"
            />
            {/* Vertical subtle satin ribbon band */}
            <div
              aria-hidden="true"
              className="absolute top-0 bottom-0 right-[26%] sm:right-[28%] w-3.5 bg-[#F3D27A]/15 border-x border-[#F3D27A]/30 pointer-events-none"
            />
            {/* Crisp non-stretched snow dots */}
            <span aria-hidden="true" className="absolute top-3.5 left-5 w-1.5 h-1.5 rounded-full bg-white/30 pointer-events-none" />
            <span aria-hidden="true" className="absolute top-5 right-7 w-1.5 h-1.5 rounded-full bg-white/25 pointer-events-none" />
            <span aria-hidden="true" className="absolute bottom-4 right-5 w-1 h-1 rounded-full bg-white/30 pointer-events-none" />

            {/* Golden Gift Bow aligned cleanly on the ribbon */}
            <svg
              aria-hidden="true"
              viewBox="0 0 64 44"
              className="absolute top-1.5 right-[calc(26%-16px)] sm:right-[calc(28%-17px)] w-11 h-7 pointer-events-none select-none opacity-95 drop-shadow-xs"
            >
              <path d="M30 22 C18 6, 4 10, 8 21 C11 29, 23 27, 30 23 Z" fill={ribbonColor} />
              <path d="M34 22 C46 6, 60 10, 56 21 C53 29, 41 27, 34 23 Z" fill={ribbonColor} />
              <path d="M30 23 L22 40 L29 36 L32 24 Z" fill={ribbonShade} />
              <path d="M34 23 L42 40 L35 36 L32 24 Z" fill={ribbonShade} />
              <circle cx="32" cy="22" r="4.5" fill={ribbonShade} stroke={ribbonColor} strokeWidth="1.5" />
            </svg>

            {/* Main horizontal row — roomy, zero wrapping */}
            <div className="relative flex items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-white p-1 shadow-sm flex items-center justify-center shrink-0 overflow-hidden">
                  <ThemeBrandLogo className="w-full h-full object-contain" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] sm:text-[11px] font-semibold tracking-wider uppercase text-[#FBE4A4] whitespace-nowrap">
                    Sticky &amp; Kawaii
                  </p>
                  <p className="font-editorial text-xl sm:text-2xl font-bold text-white leading-tight whitespace-nowrap">
                    Carte Cadeau
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className="font-editorial text-2xl sm:text-3xl font-bold text-[#FBE4A4] tabular-nums leading-none whitespace-nowrap">
                  {selectedAmountCents / 100}&nbsp;€
                </span>
                <span className="block text-[10px] sm:text-[11px] text-white/85 font-medium mt-0.5 whitespace-nowrap">
                  Valable 1 an
                </span>
              </div>
            </div>

            {/* Compact clean footer inside card */}
            <div className="relative mt-4 pt-2.5 border-t border-white/20 flex items-center justify-between gap-2 text-[11px] text-white/90">
              <span className="truncate">Toute la boutique</span>
              <span className="font-semibold text-[#FBE4A4] whitespace-nowrap shrink-0">
                Code envoyé par e-mail
              </span>
            </div>
          </div>

          {/* Balanced 5-amount row */}
          <div className="space-y-2">
            <label className="block text-xs sm:text-sm font-semibold text-[#1E1B18]">
              Choisis le montant
            </label>
            <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
              {GIFT_CARD_AMOUNTS_CENTS.map((cents) => {
                const selected = selectedAmountCents === cents;
                return (
                  <button
                    key={cents}
                    type="button"
                    onClick={() => setSelectedAmountCents(cents)}
                    aria-pressed={selected}
                    className={`min-h-[42px] py-2 px-1 rounded-xl border text-center font-editorial font-bold text-sm sm:text-base transition-all cursor-pointer tabular-nums whitespace-nowrap ${
                      selected
                        ? `${accentBg} ${accentBorder} text-white shadow-xs`
                        : 'bg-white text-[#1E1B18] border-[#E0D8CC] hover:border-[#B82E3D]/60 hover:bg-[#FFF9F9]'
                    }`}
                  >
                    {cents / 100}&nbsp;€
                  </button>
                );
              })}
            </div>
          </div>

          {/* Concise, clean explanation */}
          <div
            className="text-xs text-[#5C534A] leading-relaxed bg-[#FAF8F5] border border-[#EFEAE2] rounded-xl px-3.5 py-2.5"
            data-product-id={GIFT_CARD_PRODUCT_ID}
          >
            <strong className="text-[#1E1B18]">Sans frais de port</strong> si commandée seule : à la validation, indique simplement <strong className="text-[#1E1B18]">l’e-mail du destinataire</strong> (et un petit mot) pour qu’il reçoive automatiquement son code nominatif de <strong className="text-[#1E1B18]">{formatPriceCents(selectedAmountCents, currency)}</strong> valable 1 an.
          </div>

          {/* Quantity row */}
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs sm:text-sm font-semibold text-[#5C534A]">Quantité</span>
            <div className="inline-flex items-center border border-[#E0D8CC] rounded-xl bg-white p-0.5">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="w-8 h-8 rounded-lg hover:bg-[#F7F4EF] font-semibold text-[#1E1B18] cursor-pointer transition-colors"
                aria-label="Diminuer la quantité"
              >
                −
              </button>
              <span className="w-8 text-center text-sm font-bold text-[#1E1B18] tabular-nums">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                className="w-8 h-8 rounded-lg hover:bg-[#F7F4EF] font-semibold text-[#1E1B18] cursor-pointer transition-colors"
                aria-label="Augmenter la quantité"
              >
                +
              </button>
            </div>
          </div>
        </div>

        {/* Always-Visible Sticky Footer Action Bar */}
        <div className="px-4 sm:px-6 py-3 bg-[#FCFBF9] border-t border-[#EFEAE2] grid grid-cols-2 gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => handleAdd(false)}
            className="min-h-[44px] px-3 py-2 rounded-xl border border-[#1E1B18]/20 bg-white hover:bg-[#F7F4EF] text-[#1E1B18] text-xs sm:text-sm font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            <span>Ajouter au panier</span>
          </button>

          <button
            type="button"
            onClick={() => handleAdd(true)}
            className={`min-h-[44px] px-3 py-2 rounded-xl ${accentBg} text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap tabular-nums`}
          >
            <Gift className="w-4 h-4 shrink-0" />
            <span>
              Offrir · {formatPriceCents(selectedAmountCents * quantity, currency)}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
