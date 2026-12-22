import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Lock,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import type {
  PostChristmasDayItem,
  TreasureHuntChestStatus,
  TreasureHuntDiscoveredItem,
  TreasureHuntPlayerState,
} from '../../types';
import { formatIsoExpiryFr } from '../../utils/treasureHuntService';
import { formatIsoDateLabelsFr } from '../../data/defaultPostChristmasDays';

interface TreasureChestSvgProps {
  status: 'locked' | 'ready' | 'unlocked';
  className?: string;
  animateOpen?: boolean;
}

export const TreasureChestSvg: React.FC<TreasureChestSvgProps> = ({
  status,
  className = 'w-10 h-9',
  animateOpen = false,
}) => {
  const isLocked = status === 'locked';
  const isReady = status === 'ready';
  const isUnlocked = status === 'unlocked';

  const bodyFill = isLocked ? '#CFC6B8' : isReady ? '#B82E3D' : '#21463A';
  const lidFill = isLocked ? '#DBD3C7' : isReady ? '#CC3B4B' : '#2D5E4E';
  const stroke = isLocked ? '#8E8478' : isReady ? '#6E1B24' : '#142C24';
  const trimFill = isLocked ? '#EAE3D7' : '#E8B949';

  return (
    <svg
      viewBox="0 0 88 76"
      className={`${className} ${isReady ? 'sk-treasure-chest-ready' : ''}`}
      aria-hidden="true"
    >
      {/* Subtle golden aura for ready/unlocked chests */}
      {!isLocked && (
        <ellipse
          cx="44"
          cy="44"
          rx="36"
          ry="24"
          fill={isReady ? '#F5C542' : '#E8B949'}
          opacity={isReady ? '0.22' : '0.16'}
        />
      )}

      {/* Chest lid */}
      <g className={animateOpen || isUnlocked ? 'sk-chest-lid-open' : ''}>
        <path
          d="M14 33 C14 17, 74 17, 74 33 L74 40 L14 40 Z"
          fill={lidFill}
          stroke={stroke}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <rect x="38" y="20" width="12" height="20" fill={trimFill} />
        <path
          d="M14 33 L74 33"
          stroke={stroke}
          strokeWidth="1.6"
          opacity="0.45"
        />
      </g>

      {/* Chest base */}
      <rect
        x="15"
        y="38"
        width="58"
        height="29"
        rx="6"
        fill={bodyFill}
        stroke={stroke}
        strokeWidth="2.4"
      />
      <rect x="38" y="38" width="12" height="29" fill={trimFill} />

      {/* Center clasp */}
      <circle
        cx="44"
        cy="43"
        r="5.5"
        fill={isLocked ? '#F4F0E8' : '#FFF8DC'}
        stroke={isLocked ? '#8E8478' : '#8F6510'}
        strokeWidth="2"
      />
      {!isLocked && (
        <circle cx="44" cy="43" r="1.8" fill={isReady ? '#B82E3D' : '#21463A'} />
      )}

      {/* Twinkling star above ready or unlocked chest */}
      {!isLocked && (
        <path
          d="M68 12 L70 17 L75 19 L70 21 L68 26 L66 21 L61 19 L66 17 Z"
          fill="#F5C542"
          stroke="#9C6F16"
          strokeWidth="0.9"
        />
      )}
    </svg>
  );
};

interface TreasureHuntChestModalProps {
  chest: TreasureHuntChestStatus | null;
  newlyUnlocked?: boolean;
  onClose: () => void;
  onGoToShop?: () => void;
}

export const TreasureHuntChestModal: React.FC<TreasureHuntChestModalProps> = ({
  chest,
  newlyUnlocked = false,
  onClose,
  onGoToShop,
}) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [chest?.promoCode, chest?.found]);

  if (!chest) return null;

  const handleCopy = async () => {
    if (!chest.promoCode) return;
    try {
      await navigator.clipboard.writeText(chest.promoCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      // ignore clipboard errors
    }
  };

  const expiryLabel = formatIsoExpiryFr(chest.expiresExclusive);

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[85] bg-[#1E1B18]/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="sk-treasure-discover-pop w-full max-w-md bg-[#FFFDF8] border-2 border-[#C99A3B] rounded-3xl shadow-2xl overflow-hidden my-auto"
      >
        <div className="h-1.5 w-full bg-gradient-to-r from-[#21463A] via-[#C99A3B] to-[#B82E3D]" />
        <div className="p-6 space-y-5 text-center">
          <div className="flex justify-end -mt-1 -mr-1">
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#6E655B] hover:text-[#1E1B18] hover:bg-[#FAF5EB] cursor-pointer"
              aria-label="Fermer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Animated Chest Hero */}
          <div className="relative mx-auto w-28 h-24 -mt-4 flex items-center justify-center">
            <svg
              viewBox="0 0 120 120"
              className="absolute inset-0 w-full h-full sk-treasure-rays-spin"
              aria-hidden="true"
            >
              <g fill="#E9C265" opacity="0.45">
                {Array.from({ length: 12 }).map((_, i) => (
                  <polygon
                    key={i}
                    points="60,4 64,28 56,28"
                    transform={`rotate(${i * 30} 60 60)`}
                  />
                ))}
              </g>
            </svg>
            <TreasureChestSvg status="unlocked" animateOpen className="relative w-24 h-20" />
          </div>

          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#B82E3D] tabular-nums">
              Coffre des {chest.found} trésors
              {newlyUnlocked ? ' · Nouveau palier atteint !' : ' · Récompense débloquée'}
            </p>
            <h3 className="font-editorial text-2xl font-bold text-[#21463A]">
              −{chest.percentOff}% sur la boutique
            </h3>
            <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed">
              Bravo pour tes {chest.found} découvertes ! Voici ton code promotionnel personnel :
            </p>
          </div>

          {chest.promoCode && (
            <div className="p-4 rounded-2xl bg-[#EEF6F3] border border-[#D4E0DC] space-y-3">
              <p className="font-mono text-xl font-bold tracking-widest text-[#21463A] select-all">
                {chest.promoCode}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#19362C] text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Copié !</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copier le code</span>
                    </>
                  )}
                </button>
                {onGoToShop && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onGoToShop();
                    }}
                    className="px-4 py-2 rounded-xl bg-[#B82E3D] hover:bg-[#9C2331] text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <span>Utiliser en boutique</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {Boolean(chest.usedCount && chest.usedCount >= (chest.usesPerPlayerPerTier || 1)) && (
                <p className="text-[11px] font-semibold text-[#9C6F16]">
                  Ce code personnel a déjà été utilisé lors d’une commande.
                </p>
              )}
            </div>
          )}

          {/* Rules recap */}
          <div className="text-[11px] text-[#5C534A] bg-[#FAF6EE] border border-[#E5DDD0] rounded-2xl p-3 space-y-1 text-left">
            {Boolean(chest.eligibleSubtotalMinCents && chest.eligibleSubtotalMinCents > 0) && (
              <p>
                • Minimum d’achat éligible :{' '}
                <strong className="text-[#1E1B18]">
                  {(chest.eligibleSubtotalMinCents! / 100).toFixed(0)} €
                </strong>
              </p>
            )}
            {chest.excluded && chest.excluded.length > 0 && (
              <p>• Hors {chest.excluded.join(' et ')}.</p>
            )}
            <p>
              • Code personnel ({chest.usesPerPlayerPerTier || 1} utilisation
              {(chest.usesPerPlayerPerTier || 1) > 1 ? 's' : ''} max)
              {!chest.stackable ? ' · Non cumulable' : ''}.
            </p>
            {expiryLabel && (
              <p>
                • Valable jusqu’au <strong className="text-[#1E1B18]">{expiryLabel}</strong> inclus.
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full px-4 py-2.5 rounded-xl border border-[#D4E0DC] bg-white hover:bg-[#EEF6F3] text-[#21463A] text-xs font-semibold cursor-pointer"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
};

interface TreasureHuntCollectionModalProps {
  open: boolean;
  huntTitle: string;
  days: PostChristmasDayItem[];
  playerState: TreasureHuntPlayerState | null;
  onClose: () => void;
  onOpenProduct?: (item: TreasureHuntDiscoveredItem) => void;
  onOpenDay?: (dayItem: PostChristmasDayItem) => void;
}

export const TreasureHuntCollectionModal: React.FC<TreasureHuntCollectionModalProps> = ({
  open,
  huntTitle,
  days,
  playerState,
  onClose,
  onOpenProduct,
  onOpenDay,
}) => {
  if (!open) return null;

  const foundByDay = new Map<number, TreasureHuntDiscoveredItem>();
  (playerState?.collection || []).forEach((item) => foundByDay.set(item.day, item));
  const metaByDay = new Map<number, TreasureHuntPlayerState['daysMeta'][number]>();
  (playerState?.daysMeta || []).forEach((m) => metaByDay.set(m.day, m));
  const foundCount = playerState?.foundCount || 0;
  const totalDays = playerState?.totalDays || days.length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[80] bg-[#1E1B18]/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl bg-[#FFFDF8] border border-[#D4E0DC] rounded-3xl shadow-2xl overflow-hidden my-auto"
      >
        <div className="h-1.5 w-full bg-gradient-to-r from-[#21463A] via-[#C99A3B] to-[#B82E3D]" />

        {/* Header */}
        <div className="px-5 sm:px-7 py-4 border-b border-[#EFEAE1] flex items-center justify-between gap-4 bg-[#FAF6EE]/70">
          <div className="space-y-0.5 min-w-0">
            <p className="text-xs font-semibold text-[#B82E3D] tabular-nums">
              Carnet de timbres · {foundCount} / {totalDays} retrouvés
            </p>
            <h3 className="font-editorial text-xl sm:text-2xl font-bold text-[#21463A] truncate">
              Ma collection · {huntTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-[#6E655B] hover:text-[#1E1B18] hover:bg-white cursor-pointer shrink-0"
            aria-label="Fermer la collection"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Stamp Album Grid */}
        <div className="p-5 sm:p-7 max-h-[75vh] overflow-y-auto space-y-5">
          {foundCount === 0 && (
            <div className="p-4 rounded-2xl bg-[#EEF6F3] border border-[#D4E0DC] text-xs sm:text-sm text-[#21463A] flex items-center gap-3">
              <Sparkles className="w-4 h-4 text-[#C99A3B] shrink-0" />
              <span>
                Ouvre une enveloppe, retrouve l’illustration dans la boutique et clique sur sa petite étoile dorée pour remplir ton album !
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 sm:gap-4">
            {days.map((dayItem) => {
              const found = foundByDay.get(dayItem.day);
              const meta = metaByDay.get(dayItem.day);
              const isoLabels = meta?.dateIso ? formatIsoDateLabelsFr(meta.dateIso) : null;
              const dateText = dayItem.date || isoLabels?.shortDateLabel || `Jour ${dayItem.day}`;
              const isUnlocked = meta ? meta.isUnlocked : false;

              if (found) {
                return (
                  <button
                    key={dayItem.day}
                    type="button"
                    onClick={() => {
                      if (onOpenProduct) {
                        onClose();
                        onOpenProduct(found);
                      }
                    }}
                    className="group text-left rounded-2xl bg-white border-2 border-[#C99A3B]/75 p-2 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col"
                    title={`Voir la fiche « ${found.productName} »`}
                  >
                    <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-[#FAF6EE] border border-[#EFEAE1]">
                      {found.imageUrl ? (
                        <img
                          src={found.imageUrl}
                          alt={found.productName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-2xl">
                          {dayItem.stampEmoji || '⭐'}
                        </div>
                      )}
                      <span className="absolute top-1.5 left-1.5 w-6 h-6 rounded-full bg-[#C99A3B] text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow-xs">
                        {String(dayItem.day).padStart(2, '0')}
                      </span>
                      <span className="absolute bottom-1.5 right-1.5 w-6 h-6 rounded-full bg-white/95 text-[#C99A3B] flex items-center justify-center shadow-xs">
                        <Star className="w-3.5 h-3.5 fill-[#F5C542]" />
                      </span>
                    </div>
                    <div className="pt-2 px-0.5 space-y-0.5 flex-1 flex flex-col justify-between">
                      <p className="font-editorial text-xs font-bold text-[#21463A] leading-snug line-clamp-2">
                        {found.answer || found.productName}
                      </p>
                      <p className="text-[10px] text-[#6E655B] tabular-nums">{dateText}</p>
                    </div>
                  </button>
                );
              }

              return (
                <button
                  key={dayItem.day}
                  type="button"
                  disabled={!isUnlocked || !onOpenDay}
                  onClick={() => {
                    if (isUnlocked && onOpenDay) {
                      onClose();
                      onOpenDay(dayItem);
                    }
                  }}
                  className={`rounded-2xl border border-dashed p-2.5 flex flex-col items-center justify-between text-center min-h-[156px] transition-colors ${
                    isUnlocked
                      ? 'bg-[#FAF6EE]/70 border-[#C99A3B]/60 hover:bg-white cursor-pointer'
                      : 'bg-[#FAF8F5] border-[#DDD4C7] opacity-75 cursor-default'
                  }`}
                >
                  <span className="text-[10px] font-bold text-[#6E655B] tabular-nums">
                    Jour {String(dayItem.day).padStart(2, '0')} · {dateText}
                  </span>
                  <div className="my-2 w-11 h-11 rounded-full bg-white border border-[#E5DDD0] flex items-center justify-center text-[#8E8478]">
                    {isUnlocked ? (
                      <span className="text-lg" aria-hidden="true">
                        {dayItem.stampEmoji || '✉️'}
                      </span>
                    ) : (
                      <Lock className="w-4 h-4" />
                    )}
                  </div>
                  <span className="text-[11px] font-semibold text-[#5C534A] leading-tight line-clamp-2">
                    {isUnlocked ? dayItem.title : 'À venir'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
