import React, { useEffect, useState } from 'react';
import { Check, Copy, Gift, Sparkles, Star, X } from 'lucide-react';
import type {
  ShopProduct,
  TreasureHuntChestStatus,
  TreasureHuntDiscoveredItem,
  TreasureHuntProductStarInfo,
} from '../../types';
import {
  checkProductTreasureStar,
  claimProductTreasureStar,
  formatIsoExpiryFr,
  getTreasureHuntAdminPreviewFlag,
  unlockTreasureHuntChest,
} from '../../utils/treasureHuntService';
import { triggerAdventSnowBurst, triggerMysteryWordConfetti } from '../../utils/confetti';

interface TreasureHuntProductStarProps {
  product: ShopProduct;
  variantProduct?: ShopProduct;
  isAdmin?: boolean;
  onReturnToHunt?: () => void;
}

export const TreasureHuntProductStar: React.FC<TreasureHuntProductStarProps> = ({
  product,
  variantProduct,
  isAdmin = false,
  onReturnToHunt,
}) => {
  const [starInfo, setStarInfo] = useState<TreasureHuntProductStarInfo>({ showStar: false });
  const [claiming, setClaiming] = useState(false);
  const [discoveryModal, setDiscoveryModal] = useState<{
    discovery: TreasureHuntDiscoveredItem;
    alreadyFound: boolean;
    foundCount: number;
    totalDays: number;
    newlyReadyChests: number[];
  } | null>(null);
  const [openingChestTier, setOpeningChestTier] = useState<number | null>(null);
  const [unlockedChestModal, setUnlockedChestModal] = useState<TreasureHuntChestStatus | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const altProductId =
    variantProduct && variantProduct.id !== product.id ? variantProduct.id : undefined;
  const altSlug =
    variantProduct && variantProduct.slug !== product.slug ? variantProduct.slug : undefined;

  useEffect(() => {
    let cancelled = false;
    setStarInfo({ showStar: false });
    setErrorMsg(null);

    const adminPreview = Boolean(isAdmin && getTreasureHuntAdminPreviewFlag());
    void checkProductTreasureStar({
      productId: product.id,
      slug: product.slug,
      altProductId,
      altSlug,
      adminPreview,
    }).then((info) => {
      if (!cancelled) {
        setStarInfo(info);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [product.id, product.slug, altProductId, altSlug, isAdmin]);

  if (!starInfo.showStar) return null;

  const handleClickStar = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (claiming) return;

    setClaiming(true);
    setErrorMsg(null);
    const adminPreview = Boolean(isAdmin && getTreasureHuntAdminPreviewFlag());

    try {
      const res = await claimProductTreasureStar({
        productId: product.id,
        slug: product.slug,
        altProductId,
        altSlug,
        huntId: starInfo.huntId,
        adminPreview,
      });

      if (!res.success || 'error' in res) {
        setErrorMsg('error' in res ? res.error : 'Impossible de valider ce trésor.');
        return;
      }

      setStarInfo({
        showStar: true,
        huntId: res.state.huntId,
        alreadyFound: true,
        day: res.discovery.day,
        answer: res.discovery.answer,
        foundCount: res.state.foundCount,
        totalDays: res.state.totalDays,
      });

      if (!res.alreadyFound) {
        try {
          triggerMysteryWordConfetti();
          triggerAdventSnowBurst();
        } catch {
          // ignore confetti errors
        }
      }

      setDiscoveryModal({
        discovery: res.discovery,
        alreadyFound: res.alreadyFound,
        foundCount: res.state.foundCount,
        totalDays: res.state.totalDays,
        newlyReadyChests: res.newlyReadyChests,
      });
    } finally {
      setClaiming(false);
    }
  };

  const handleOpenReadyChest = async (tierFound: number) => {
    setOpeningChestTier(tierFound);
    setErrorMsg(null);
    const adminPreview = Boolean(isAdmin && getTreasureHuntAdminPreviewFlag());
    try {
      const res = await unlockTreasureHuntChest({
        foundThreshold: tierFound,
        huntId: starInfo.huntId,
        adminPreview,
      });
      if (!res.success || 'error' in res) {
        setErrorMsg('error' in res ? res.error : 'Impossible d’ouvrir ce coffre.');
        return;
      }
      try {
        triggerMysteryWordConfetti();
      } catch {
        // ignore
      }
      setDiscoveryModal(null);
      setUnlockedChestModal(res.chest);
      setCopiedCode(false);
    } finally {
      setOpeningChestTier(null);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2400);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <>
      {/* Discreet twinkling golden star nested inside the product gallery frame */}
      <button
        type="button"
        onClick={handleClickStar}
        disabled={claiming}
        aria-label={
          starInfo.alreadyFound
            ? `Trésor du jour ${starInfo.day || ''} déjà trouvé`
            : 'Étoile dorée de la chasse aux trésors'
        }
        title={
          starInfo.alreadyFound
            ? `Trésor déjà trouvé (Jour ${starInfo.day || ''})`
            : 'Tu as trouvé une étoile dorée ! Clique pour valider ce trésor'
        }
        className={`absolute bottom-3 left-3 z-20 flex items-center justify-center rounded-full transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C99A3B] ${
          starInfo.alreadyFound
            ? 'h-9 px-2.5 gap-1 bg-[#FFF9E8]/95 border border-[#C99A3B] text-[#8F6510] shadow-md hover:scale-105'
            : 'w-10 h-10 bg-gradient-to-br from-[#FFF6D6] via-[#F7D774] to-[#D99B26] border-2 border-white text-[#7A5208] shadow-[0_3px_14px_rgba(201,154,59,0.55)] hover:scale-115 sk-treasure-star-twinkle'
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          className={starInfo.alreadyFound ? 'w-4 h-4 shrink-0' : 'w-5 h-5 shrink-0'}
          aria-hidden="true"
        >
          <path
            d="M12 2.4l2.75 5.58 6.16.9-4.46 4.34 1.05 6.14L12 16.46l-5.5 2.9 1.05-6.14-4.46-4.34 6.16-.9L12 2.4z"
            fill={starInfo.alreadyFound ? '#D99B26' : '#FFFDF5'}
            stroke="#8F6510"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
        </svg>
        {starInfo.alreadyFound && (
          <span className="text-[11px] font-bold tracking-tight whitespace-nowrap">
            Trouvé
          </span>
        )}
      </button>

      {/* Discovery Celebration Modal */}
      {discoveryModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            e.stopPropagation();
            setDiscoveryModal(null);
          }}
          className="fixed inset-0 z-[95] bg-[#1E1B18]/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="sk-treasure-discover-pop w-full max-w-md bg-[#FFFDF8] border-2 border-[#C99A3B]/70 rounded-3xl shadow-2xl overflow-hidden my-auto"
          >
            <div className="h-1.5 w-full bg-gradient-to-r from-[#21463A] via-[#C99A3B] to-[#B82E3D]" />
            <div className="p-6 space-y-5 text-center">
              <div className="flex justify-end -mt-1 -mr-1">
                <button
                  type="button"
                  onClick={() => setDiscoveryModal(null)}
                  className="p-1.5 rounded-lg text-[#6E655B] hover:text-[#1E1B18] hover:bg-[#FAF5EB] cursor-pointer"
                  aria-label="Fermer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Animated Golden Starburst Medallion */}
              <div className="relative mx-auto w-24 h-24 -mt-4 flex items-center justify-center">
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
                <div className="relative w-18 h-18 rounded-2xl overflow-hidden border-2 border-[#C99A3B] bg-[#FFF8E7] shadow-md flex items-center justify-center">
                  {discoveryModal.discovery.imageUrl ? (
                    <img
                      src={discoveryModal.discovery.imageUrl}
                      alt={discoveryModal.discovery.productName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Star className="w-8 h-8 text-[#C99A3B] fill-[#F5C542]" />
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#9C6F16] tabular-nums">
                  Trésor n° {String(discoveryModal.discovery.day).padStart(2, '0')} /{' '}
                  {discoveryModal.totalDays}
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span>
                    {discoveryModal.alreadyFound
                      ? 'Déjà dans ta collection'
                      : 'Nouveau timbre retrouvé !'}
                  </span>
                </p>
                <h3 className="font-editorial text-2xl font-bold text-[#21463A] leading-tight">
                  {discoveryModal.discovery.answer || discoveryModal.discovery.productName}
                </h3>
                <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed">
                  {discoveryModal.alreadyFound
                    ? 'Cette illustration fait déjà partie de ta collection virtuelle.'
                    : 'Bravo ! Ce timbre a rejoint ta collection virtuelle de la chasse aux trésors.'}
                </p>
              </div>

              {/* Progression meter */}
              <div className="px-4 py-3 rounded-2xl bg-[#EEF6F3] border border-[#D4E0DC] space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-[#21463A] tabular-nums">
                  <span>Ta progression</span>
                  <span>
                    {discoveryModal.foundCount} / {discoveryModal.totalDays} trésors
                  </span>
                </div>
                <div className="h-2 rounded-full bg-white overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#21463A] to-[#C99A3B] transition-all duration-500"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          (discoveryModal.foundCount / Math.max(1, discoveryModal.totalDays)) * 100
                        )
                      )}%`,
                    }}
                  />
                </div>
              </div>

              {/* Newly ready chest banner */}
              {discoveryModal.newlyReadyChests.length > 0 && (
                <div className="p-4 rounded-2xl bg-gradient-to-br from-[#FFF8E6] to-[#FDEEC8] border border-[#C99A3B] space-y-2.5">
                  <div className="flex items-center justify-center gap-2 text-sm font-bold text-[#7A5208]">
                    <Gift className="w-4 h-4 text-[#B82E3D]" />
                    <span>
                      Palier des {discoveryModal.newlyReadyChests[0]} trésors atteint !
                    </span>
                  </div>
                  <p className="text-xs text-[#6B4E16]">
                    Un coffre récompense est prêt à s’ouvrir pour te révéler ton code promo personnel.
                  </p>
                  <button
                    type="button"
                    disabled={openingChestTier !== null}
                    onClick={() => handleOpenReadyChest(discoveryModal.newlyReadyChests[0])}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#B82E3D] hover:bg-[#9C2331] text-white text-xs font-bold shadow-sm cursor-pointer inline-flex items-center justify-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {openingChestTier !== null
                        ? 'Ouverture du coffre…'
                        : 'Ouvrir mon coffre maintenant'}
                    </span>
                  </button>
                </div>
              )}

              {errorMsg && (
                <p className="text-xs text-rose-700 font-medium">{errorMsg}</p>
              )}

              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {onReturnToHunt && (
                  <button
                    type="button"
                    onClick={() => {
                      setDiscoveryModal(null);
                      onReturnToHunt();
                    }}
                    className="px-4 py-2.5 rounded-xl border border-[#D4E0DC] bg-white hover:bg-[#EEF6F3] text-[#21463A] text-xs font-semibold cursor-pointer"
                  >
                    Voir mes enveloppes & coffres
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDiscoveryModal(null)}
                  className="px-4 py-2.5 rounded-xl bg-[#21463A] hover:bg-[#19362C] text-white text-xs font-semibold cursor-pointer"
                >
                  Continuer la visite
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Instant Chest Unlock Celebration Modal (when reaching 5/10/15 from product page) */}
      {unlockedChestModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            e.stopPropagation();
            setUnlockedChestModal(null);
          }}
          className="fixed inset-0 z-[96] bg-[#1E1B18]/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="sk-treasure-discover-pop w-full max-w-md bg-[#FFFDF8] border-2 border-[#C99A3B] rounded-3xl shadow-2xl overflow-hidden my-auto"
          >
            <div className="h-1.5 w-full bg-gradient-to-r from-[#C99A3B] via-[#B82E3D] to-[#21463A]" />
            <div className="p-6 space-y-5 text-center">
              <div className="flex justify-end -mt-1 -mr-1">
                <button
                  type="button"
                  onClick={() => setUnlockedChestModal(null)}
                  className="p-1.5 rounded-lg text-[#6E655B] hover:text-[#1E1B18] cursor-pointer"
                  aria-label="Fermer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="mx-auto w-20 h-20 -mt-3 flex items-center justify-center">
                <svg viewBox="0 0 88 80" className="w-20 h-20" aria-hidden="true">
                  <g className="sk-chest-lid-open">
                    <path
                      d="M12 34 C12 18, 76 18, 76 34 L76 42 L12 42 Z"
                      fill="#B82E3D"
                      stroke="#6E1B24"
                      strokeWidth="2.5"
                    />
                    <rect x="38" y="21" width="12" height="21" fill="#E8B949" />
                  </g>
                  <rect
                    x="14"
                    y="40"
                    width="60"
                    height="30"
                    rx="6"
                    fill="#9C2331"
                    stroke="#6E1B24"
                    strokeWidth="2.5"
                  />
                  <rect x="38" y="40" width="12" height="30" fill="#E8B949" />
                  <circle cx="44" cy="46" r="5" fill="#FFF7D6" stroke="#8F6510" strokeWidth="2" />
                </svg>
              </div>

              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#B82E3D]">
                  Coffre des {unlockedChestModal.found} trésors débloqué !
                </p>
                <h3 className="font-editorial text-2xl font-bold text-[#21463A]">
                  −{unlockedChestModal.percentOff}% sur ta commande
                </h3>
                <p className="text-xs text-[#5C534A]">
                  Voici ton code promotionnel personnel, généré rien que pour toi :
                </p>
              </div>

              {unlockedChestModal.promoCode && (
                <div className="p-4 rounded-2xl bg-[#EEF6F3] border border-[#D4E0DC] space-y-2.5">
                  <p className="font-mono text-xl font-bold tracking-widest text-[#21463A]">
                    {unlockedChestModal.promoCode}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(unlockedChestModal.promoCode!)}
                    className="px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#19362C] text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Code copié !</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copier mon code</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              <div className="text-[11px] text-[#6E655B] space-y-0.5 leading-relaxed">
                {Boolean(unlockedChestModal.eligibleSubtotalMinCents) && (
                  <p>
                    Minimum d’achat éligible :{' '}
                    <strong className="text-[#1E1B18]">
                      {(unlockedChestModal.eligibleSubtotalMinCents! / 100).toFixed(0)} €
                    </strong>
                  </p>
                )}
                {unlockedChestModal.excluded && unlockedChestModal.excluded.length > 0 && (
                  <p>Hors {unlockedChestModal.excluded.join(' et ')}.</p>
                )}
                <p>
                  Usage unique
                  {!unlockedChestModal.stackable ? ' · Non cumulable' : ''}
                  {unlockedChestModal.expiresExclusive
                    ? ` · Valable jusqu’au ${formatIsoExpiryFr(unlockedChestModal.expiresExclusive)}`
                    : ''}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setUnlockedChestModal(null)}
                className="w-full px-4 py-2.5 rounded-xl bg-[#21463A] hover:bg-[#19362C] text-white text-xs font-semibold cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
