import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Check,
  Dices,
  Loader2,
  Package,
  RotateCcw,
  Search,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import {
  HomeInteractiveAdventureTexts,
  ShopCartItem,
  ShopProduct,
} from '../../types';
import { formatPriceCents } from '../../data/defaultShopSettings';
import {
  getOptimizedProductImageUrl,
  handleOptimizedImageError,
} from '../../utils/fastBootstrapAndPreload';
import { resolveProductPricing } from '../../utils/shopPricingEngine';
import { dealStepBoxProposals } from '../../utils/customBoxEngine';
import { normalizeLookupText } from '../../utils/illustrationVariants';
import { useSiteTheme } from '../../utils/siteTheme';
import {
  AdventureAmbientDecor,
  AdventureBackdropPresetKey,
  AdventureCardBackStyleKey,
  AdventureCardBackVisual,
  AdventureCompletedStepStyleKey,
  AdventureDecorStyleKey,
  AdventureGiftPaletteKey,
  AdventureStepAnimationStyleKey,
  AdventureStepTokenStyleKey,
  AdventureStepVisual,
  ResolvedStageTheme,
  interpolateAdventureText,
  resolveAdventureStageTheme,
  resolveAdventureTexts,
} from '../home/AdventureStageVisuals';

export interface PublicBoxCandidateItem {
  variantKey: string;
  productId: string;
  variantId?: string;
  variantLabel: string;
  illustrationName: string;
  artworkKey?: string;
  formatLabel: string;
  formatKey: string;
  imageUrl?: string;
  weightGrams: number;
  collectionName?: string;
  category?: string;
}

export interface BoxConfiguratorStateData {
  success: boolean;
  available: boolean;
  publicReason?: string;
  requiredCount: number;
  minDistinctFormats: number;
  maxPerFormat?: number;
  allowDuplicateDesigns: boolean;
  allowSurpriseMode: boolean;
  allowCustomMode: boolean;
  packagingWeightGrams: number;
  totalWeightGrams: number;
  candidates: PublicBoxCandidateItem[];
  compatibleVariantKeys: string[];
  isSelectionCompleteAndValid: boolean;
  canContinueSelection: boolean;
  selectedItemsValidated: PublicBoxCandidateItem[];
}

export const MAX_BOX_REROLLS = 3;
const PROPOSALS_PER_STEP = 10;

interface CustomBoxGameModalProps {
  isOpen: boolean;
  product: ShopProduct;
  currency: string;
  isNoelTheme: boolean;
  pricing: ReturnType<typeof resolveProductPricing>;
  stateData: BoxConfiguratorStateData | null;
  loadingState: boolean;
  stateError: string | null;
  requiredCount: number;
  minDistinctFormats: number;
  quantity: number;
  maxOrderableQty: number;
  submitting: boolean;
  submitError: string | null;
  initialEditingCartItem?: ShopCartItem | null;
  rerollsLeft: number;
  maxRerolls?: number;
  /** Optional per-adventure visual & copy customization */
  stageBackdropPreset?: AdventureBackdropPresetKey;
  stageDecorStyle?: AdventureDecorStyleKey;
  stageGiftPalette?: AdventureGiftPaletteKey;
  stageStepTokenStyle?: AdventureStepTokenStyleKey;
  stageStepTokenImageUrl?: string;
  stageCompletedStepStyle?: AdventureCompletedStepStyleKey;
  stageCompletedStepImageUrl?: string;
  stageCardBackStyle?: AdventureCardBackStyleKey;
  stageCardBackImageUrl?: string;
  stageStepAnimationStyle?: AdventureStepAnimationStyleKey;
  adventureTexts?: HomeInteractiveAdventureTexts;
  seenArtworkKeysRef: React.MutableRefObject<Set<string>>;
  prevVariantByArtworkRef: React.MutableRefObject<Map<string, string>>;
  onConsumeReroll: () => void;
  onSelectCandidate: (candidate: PublicBoxCandidateItem) => void;
  onStepBack: () => void;
  onRemoveSelectedAt: (index: number) => void;
  onResetAll: () => void;
  onChangeQuantity: (qty: number) => void;
  onValidateAndAddToCart: () => Promise<boolean>;
  onClose: () => void;
}

interface FlyingCardState {
  left: number;
  top: number;
  width: number;
  height: number;
  dx: number;
  dy: number;
  imageUrl?: string;
  illustrationName: string;
}

interface StarBurstOrigin {
  id: number;
  cx: number;
  cy: number;
}

const STAR_BURST_VECTORS = [
  { sx: '-34px', sy: '-26px', srot: '-35deg', size: 15, delay: '0ms' },
  { sx: '0px', sy: '-42px', srot: '20deg', size: 18, delay: '35ms' },
  { sx: '36px', sy: '-24px', srot: '45deg', size: 14, delay: '20ms' },
  { sx: '-28px', sy: '18px', srot: '-55deg', size: 12, delay: '50ms' },
  { sx: '30px', sy: '16px', srot: '60deg', size: 13, delay: '65ms' },
  { sx: '12px', sy: '-32px', srot: '-20deg', size: 11, delay: '80ms' },
];

function getCandidateArtworkId(
  c: Pick<PublicBoxCandidateItem, 'artworkKey' | 'illustrationName'>
): string {
  return (c.artworkKey || '').trim() || `name:${normalizeLookupText(c.illustrationName)}`;
}

function resolveDefaultGiftPalette(stageTheme: ResolvedStageTheme): AdventureGiftPaletteKey {
  if (stageTheme.key === 'polar_frost') return 'frost';
  if (stageTheme.key === 'sakura_blush') return 'blossom';
  if (stageTheme.key === 'spring_meadow') return 'pastel';
  if (stageTheme.key === 'autumn_amber' || stageTheme.key === 'crimson_gala') return 'festive';
  if (stageTheme.key === 'starry_night' || stageTheme.key === 'winter_forest') return 'pastel';
  return 'frost';
}

const FourPointStarSvg: React.FC<{
  filled?: boolean;
  fillColor?: string;
  strokeColor?: string;
  className?: string;
}> = ({
  filled = true,
  fillColor = '#E2AF4C',
  strokeColor = '#C7922E',
  className = 'w-3.5 h-3.5',
}) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      d="M12 2.2 L14.4 9.2 L21.8 12 L14.4 14.8 L12 21.8 L9.6 14.8 L2.2 12 L9.6 9.2 Z"
      fill={filled ? fillColor : 'none'}
      stroke={strokeColor}
      strokeWidth={filled ? '1.2' : '1.7'}
      strokeLinejoin="round"
    />
  </svg>
);

export const CustomBoxGameModal: React.FC<CustomBoxGameModalProps> = ({
  isOpen,
  product,
  currency,
  isNoelTheme,
  pricing,
  stateData,
  loadingState,
  stateError,
  requiredCount,
  quantity,
  maxOrderableQty,
  submitting,
  submitError,
  initialEditingCartItem,
  rerollsLeft,
  maxRerolls = MAX_BOX_REROLLS,
  stageBackdropPreset,
  stageDecorStyle,
  stageGiftPalette,
  stageStepTokenStyle = 'star_medallion',
  stageStepTokenImageUrl,
  stageCompletedStepStyle = 'check_badge',
  stageCompletedStepImageUrl,
  stageCardBackStyle = 'stars',
  stageCardBackImageUrl,
  stageStepAnimationStyle = 'float',
  adventureTexts,
  seenArtworkKeysRef,
  prevVariantByArtworkRef,
  onConsumeReroll,
  onSelectCandidate,
  onStepBack,
  onRemoveSelectedAt,
  onResetAll,
  onChangeQuantity,
  onValidateAndAddToCart,
  onClose,
}) => {
  const siteTheme = useSiteTheme();

  const stageTheme = useMemo(
    () => resolveAdventureStageTheme(stageBackdropPreset || 'polar_frost', siteTheme),
    [stageBackdropPreset, siteTheme]
  );
  const effectiveDecorStyle: AdventureDecorStyleKey = stageDecorStyle || 'stars';
  const effectiveGiftPalette: AdventureGiftPaletteKey =
    stageGiftPalette || resolveDefaultGiftPalette(stageTheme);
  const resolvedTexts = useMemo(() => resolveAdventureTexts(adventureTexts), [adventureTexts]);

  const effectiveMaxRerolls = Math.max(
    0,
    Math.min(20, Math.round(Number(maxRerolls ?? MAX_BOX_REROLLS)))
  );

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [dealtProposals, setDealtProposals] = useState<PublicBoxCandidateItem[]>([]);
  const [deckKey, setDeckKey] = useState<number>(0);
  const [deckRevealed, setDeckRevealed] = useState<boolean>(false);
  const [diceRolling, setDiceRolling] = useState<boolean>(false);
  const [pickingKey, setPickingKey] = useState<string | null>(null);
  const [justFilledIndex, setJustFilledIndex] = useState<number | null>(null);
  const [flyingCard, setFlyingCard] = useState<FlyingCardState | null>(null);
  const [starBurst, setStarBurst] = useState<StarBurstOrigin | null>(null);

  const mobileScrollRef = useRef<HTMLDivElement | null>(null);
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);
  const stepSlotRefs = useRef<Array<HTMLButtonElement | HTMLDivElement | null>>([]);
  const lastStepDealKeyRef = useRef<string>('');
  const prevFilledCountRef = useRef<number>(0);
  const pickTimeoutRef = useRef<number | null>(null);
  const burstTimeoutRef = useRef<number | null>(null);
  const revealTimeoutRef = useRef<number | null>(null);
  const diceTimeoutRef = useRef<number | null>(null);

  const selectedItems = stateData?.selectedItemsValidated || [];
  const isComplete = Boolean(stateData && selectedItems.length >= requiredCount);
  const currentStepIndex = Math.min(requiredCount - 1, selectedItems.length);
  const currentStepNumber = Math.min(requiredCount, selectedItems.length + 1);
  const remainingCount = Math.max(0, requiredCount - selectedItems.length);

  useEffect(() => {
    return () => {
      if (pickTimeoutRef.current) window.clearTimeout(pickTimeoutRef.current);
      if (burstTimeoutRef.current) window.clearTimeout(burstTimeoutRef.current);
      if (revealTimeoutRef.current) window.clearTimeout(revealTimeoutRef.current);
      if (diceTimeoutRef.current) window.clearTimeout(diceTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, submitting, onClose]);

  useEffect(() => {
    if (isOpen) {
      setSearchQuery('');
      setPickingKey(null);
      setFlyingCard(null);
      setStarBurst(null);
      setDeckRevealed(false);
      lastStepDealKeyRef.current = '';
      prevFilledCountRef.current = selectedItems.length;
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    if (selectedItems.length > prevFilledCountRef.current) {
      const idx = selectedItems.length - 1;
      setJustFilledIndex(idx);
      const t = window.setTimeout(() => setJustFilledIndex(null), 550);
      prevFilledCountRef.current = selectedItems.length;
      return () => window.clearTimeout(t);
    }
    prevFilledCountRef.current = selectedItems.length;
  }, [selectedItems.length, isOpen]);

  const compatibleKeySet = useMemo(
    () => new Set(stateData?.compatibleVariantKeys || []),
    [stateData?.compatibleVariantKeys]
  );

  const compatiblePool = useMemo<PublicBoxCandidateItem[]>(() => {
    if (!stateData?.candidates?.length) return [];
    return stateData.candidates.filter((c) => compatibleKeySet.has(c.variantKey));
  }, [stateData?.candidates, compatibleKeySet]);

  const stepDealKey = useMemo(() => {
    if (!isOpen || !stateData || loadingState || isComplete) return '';
    return `${product.id}|step:${selectedItems.length}|sel:${selectedItems
      .map((s) => s.variantKey)
      .join(',')}|pool:${compatiblePool.length}`;
  }, [isOpen, stateData, loadingState, isComplete, product.id, selectedItems, compatiblePool.length]);

  const recordDealtArtworkHistory = (cards: PublicBoxCandidateItem[]) => {
    for (const card of cards) {
      const artId = getCandidateArtworkId(card);
      seenArtworkKeysRef.current.add(artId);
      prevVariantByArtworkRef.current.set(artId, card.variantKey);
    }
  };

  const triggerBoosterFlipReveal = () => {
    if (revealTimeoutRef.current) {
      window.clearTimeout(revealTimeoutRef.current);
      revealTimeoutRef.current = null;
    }
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setDeckRevealed(true);
      return;
    }
    setDeckRevealed(false);
    revealTimeoutRef.current = window.setTimeout(() => {
      setDeckRevealed(true);
    }, 170);
  };

  useEffect(() => {
    if (!stepDealKey || stepDealKey === lastStepDealKeyRef.current) return;
    lastStepDealKeyRef.current = stepDealKey;

    if (compatiblePool.length === 0) {
      setDealtProposals([]);
      setDeckRevealed(true);
      return;
    }

    const dealt = dealStepBoxProposals<PublicBoxCandidateItem>(compatiblePool, {
      maxCount: PROPOSALS_PER_STEP,
      seenArtworkKeys: seenArtworkKeysRef.current,
      previousVariantByArtwork: prevVariantByArtworkRef.current,
      preferUnseen: true,
    });
    recordDealtArtworkHistory(dealt);
    setDealtProposals(dealt);
    setDeckKey((k) => k + 1);
    setPickingKey(null);
    triggerBoosterFlipReveal();

    if (mobileScrollRef.current) {
      mobileScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [stepDealKey, compatiblePool]);

  const handleReroll = () => {
    if (rerollsLeft <= 0 || loadingState || isComplete || compatiblePool.length === 0 || pickingKey) {
      return;
    }
    setSearchQuery('');
    const currentArtworkIds = new Set<string>(
      dealtProposals.map((p) => getCandidateArtworkId(p))
    );
    const dealt = dealStepBoxProposals<PublicBoxCandidateItem>(compatiblePool, {
      maxCount: PROPOSALS_PER_STEP,
      seenArtworkKeys: seenArtworkKeysRef.current,
      avoidArtworkKeys: currentArtworkIds,
      previousVariantByArtwork: prevVariantByArtworkRef.current,
      preferUnseen: true,
    });
    recordDealtArtworkHistory(dealt);
    setDealtProposals(dealt);
    setDeckKey((k) => k + 1);
    onConsumeReroll();
    triggerBoosterFlipReveal();

    setDiceRolling(false);
    window.requestAnimationFrame(() => {
      setDiceRolling(true);
      if (diceTimeoutRef.current) window.clearTimeout(diceTimeoutRef.current);
      diceTimeoutRef.current = window.setTimeout(() => setDiceRolling(false), 520);
    });
  };

  const isSearching = searchQuery.trim().length > 0;
  const searchMatches = useMemo(() => {
    if (!isSearching) return [];
    const q = normalizeLookupText(searchQuery);
    return compatiblePool.filter((c) => {
      const haystack = normalizeLookupText(
        `${c.illustrationName} ${c.formatLabel} ${c.collectionName || ''} ${c.variantLabel}`
      );
      return haystack.includes(q);
    });
  }, [isSearching, searchQuery, compatiblePool]);

  const displayedCards = isSearching ? searchMatches : dealtProposals;

  const handlePickCard = (
    cand: PublicBoxCandidateItem,
    e: React.MouseEvent<HTMLButtonElement>
  ) => {
    if (pickingKey || loadingState || isComplete) return;
    setPickingKey(cand.variantKey);

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setSearchQuery('');
      onSelectCandidate(cand);
      setPickingKey(null);
      return;
    }

    const cardRect = e.currentTarget.getBoundingClientRect();
    const targetSlotEl = stepSlotRefs.current[currentStepIndex];
    const targetRect = targetSlotEl?.getBoundingClientRect();

    if (cardRect && targetRect) {
      const cardCenterX = cardRect.left + cardRect.width / 2;
      const cardCenterY = cardRect.top + cardRect.height / 2;
      const targetCenterX = targetRect.left + targetRect.width / 2;
      const targetCenterY = Math.max(48, targetRect.top + targetRect.height / 2);

      setFlyingCard({
        left: cardRect.left,
        top: cardRect.top,
        width: cardRect.width,
        height: cardRect.height,
        dx: targetCenterX - cardCenterX,
        dy: targetCenterY - cardCenterY,
        imageUrl: cand.imageUrl,
        illustrationName: cand.illustrationName,
      });

      if (burstTimeoutRef.current) window.clearTimeout(burstTimeoutRef.current);
      burstTimeoutRef.current = window.setTimeout(() => {
        setStarBurst({
          id: Date.now(),
          cx: targetCenterX,
          cy: targetCenterY,
        });
        setJustFilledIndex(currentStepIndex);
      }, 210);
    }

    if (pickTimeoutRef.current) window.clearTimeout(pickTimeoutRef.current);
    pickTimeoutRef.current = window.setTimeout(() => {
      setSearchQuery('');
      setFlyingCard(null);
      onSelectCandidate(cand);
      setPickingKey(null);
      window.setTimeout(() => setStarBurst(null), 500);
    }, 440);
  };

  const handleConfirmAdd = async () => {
    const ok = await onValidateAndAddToCart();
    if (ok) {
      onClose();
    }
  };

  if (!isOpen || typeof document === 'undefined') return null;

  const isDark = stageTheme.isDark;
  const totalPriceFormatted = formatPriceCents(pricing.finalPriceCents * quantity, currency);
  const unitPriceFormatted = formatPriceCents(pricing.finalPriceCents, currency);

  const textVars = {
    nombre: requiredCount,
    etape: currentStepNumber,
    restant: remainingCount,
    prix: totalPriceFormatted,
  };

  const activeHeading = isComplete
    ? interpolateAdventureText(resolvedTexts.finalCongratsTitle, textVars)
    : currentStepIndex === 0
    ? interpolateAdventureText(resolvedTexts.firstStepHeading, textVars)
    : requiredCount > 1 && currentStepIndex === requiredCount - 1
    ? interpolateAdventureText(resolvedTexts.lastStepHeading, textVars)
    : interpolateAdventureText(resolvedTexts.stepHeadingTemplate, textVars);

  const activeSubtitle = isComplete
    ? interpolateAdventureText(resolvedTexts.finalCongratsSubtitle, textVars)
    : interpolateAdventureText(resolvedTexts.stepInstruction, textVars);

  const progressCounterText = interpolateAdventureText(
    resolvedTexts.stepProgressTemplate,
    textVars
  );
  const optionalProgressNote = resolvedTexts.stepProgressMessage
    ? interpolateAdventureText(resolvedTexts.stepProgressMessage, textVars)
    : '';

  const rerollBtnLabel = interpolateAdventureText(
    rerollsLeft > 0 ? resolvedTexts.rerollButtonLabel : resolvedTexts.rerollExhaustedLabel,
    textVars
  );
  const searchPlaceholderText = interpolateAdventureText(
    resolvedTexts.searchPlaceholder,
    textVars
  );
  const previousStepText = interpolateAdventureText(resolvedTexts.previousStepLabel, textVars);
  const changeSelectionText = interpolateAdventureText(
    resolvedTexts.changeSelectionLabel,
    textVars
  );
  const restartBtnText = interpolateAdventureText(resolvedTexts.restartButtonLabel, textVars);
  const customAddCtaBase =
    adventureTexts?.finalAddToCartLabel?.trim()
      ? interpolateAdventureText(resolvedTexts.finalAddToCartLabel, textVars)
      : isNoelTheme
      ? 'Ajouter à ma hotte'
      : resolvedTexts.finalAddToCartLabel;

  const modalSurfaceClass = `${stageTheme.bgClass} ${stageTheme.borderClass}`;
  const closeBtnClass = isDark
    ? 'text-white/80 hover:text-white hover:bg-white/12'
    : 'text-[#4A6B82] hover:text-[#152B3D] hover:bg-white/70';
  const footerSurfaceClass = isDark
    ? 'bg-[#12192E]/75 backdrop-blur-md border-white/12'
    : 'bg-white/65 backdrop-blur-md border-[#C2DDEF]/80';

  const rerollBtnClass = isDark
    ? 'bg-white/12 hover:bg-white/20 text-[#FFFDF8] border-white/20 disabled:opacity-45'
    : 'bg-white/90 hover:bg-white text-[#183850] border-[#B6D5EA] hover:border-[#7BB1D6] shadow-[0_6px_18px_-8px_rgba(34,92,134,0.28)] disabled:opacity-55';

  const searchBoxClass = isDark
    ? 'bg-white/10 focus-within:bg-white/18 border-white/18 text-white placeholder:text-white/55'
    : 'bg-white/55 hover:bg-white/75 focus-within:bg-white/95 border-[#C4DFEF]/85 focus-within:border-[#6EA7CE] text-[#152B3D]';

  const cardFrontSurfaceClass = isDark
    ? 'bg-[#FFFDFB] border-white/25 hover:border-[#F3D28A] shadow-[0_10px_24px_-12px_rgba(0,0,0,0.5)]'
    : 'bg-white/95 border-[#CBE2F1] hover:border-[#5D99C4] shadow-[0_10px_24px_-14px_rgba(24,70,103,0.25)] hover:shadow-[0_16px_30px_-14px_rgba(24,70,103,0.34)]';

  const checkBadgeClass = isDark
    ? 'bg-[#F3D28A] text-[#1A1F33] ring-2 ring-[#1E2A4A]'
    : stageTheme.key === 'sakura_blush'
    ? 'bg-[#B53D58] text-white ring-2 ring-white'
    : stageTheme.key === 'spring_meadow'
    ? 'bg-[#2D6E4E] text-white ring-2 ring-white'
    : stageTheme.key === 'autumn_amber'
    ? 'bg-[#B84D1A] text-white ring-2 ring-white'
    : stageTheme.key === 'atelier_cream'
    ? 'bg-[#21463A] text-white ring-2 ring-white'
    : 'bg-[#225C86] text-white ring-2 ring-white';

  const activeStepAnimClass =
    stageStepAnimationStyle === 'none'
      ? ''
      : stageStepAnimationStyle === 'sway'
      ? 'sk-adv-step-sway'
      : stageStepAnimationStyle === 'pulse'
      ? 'sk-adv-step-pulse'
      : stageStepAnimationStyle === 'gift_peek'
      ? 'sk-gift-active-bob sk-adv-gift-card'
      : 'sk-adv-gift-float';

  const renderCompletedStepVisual = (
    chosen: PublicBoxCandidateItem,
    idx: number,
    sizeClass: string
  ) => {
    const cleanCompletedImg = (stageCompletedStepImageUrl || '').trim();
    if (stageCompletedStepStyle === 'custom_image' && cleanCompletedImg) {
      return (
        <div className="relative">
          <img
            src={getOptimizedProductImageUrl(cleanCompletedImg)}
            onError={(e) => handleOptimizedImageError(e, cleanCompletedImg)}
            alt=""
            referrerPolicy="no-referrer"
            className={`${sizeClass} object-contain drop-shadow-[0_6px_12px_rgba(20,40,60,0.18)]`}
          />
          <span
            className={`absolute -top-0.5 -right-0.5 w-4 h-4 sm:w-5 sm:h-5 rounded-full flex items-center justify-center shadow-sm ${checkBadgeClass}`}
          >
            <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3 stroke-[3]" />
          </span>
        </div>
      );
    }

    if (stageCompletedStepStyle === 'chosen_preview' && chosen.imageUrl) {
      return (
        <div className="relative">
          <div
            className={`${sizeClass} rounded-xl sm:rounded-2xl overflow-hidden border-2 border-white shadow-md bg-white`}
          >
            <img
              src={getOptimizedProductImageUrl(chosen.imageUrl)}
              onError={(e) => handleOptimizedImageError(e, chosen.imageUrl || '')}
              alt={chosen.illustrationName}
              className="w-full h-full object-cover"
            />
          </div>
          <span
            className={`absolute -top-1 -right-1 w-4 h-4 sm:w-5 sm:h-5 rounded-full flex items-center justify-center shadow-sm ${checkBadgeClass}`}
          >
            <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3 stroke-[3]" />
          </span>
        </div>
      );
    }

    if (stageCompletedStepStyle === 'glow_star') {
      return (
        <div className="relative">
          <span
            className="pointer-events-none absolute inset-0 rounded-full blur-md opacity-70"
            style={{ background: 'rgba(232, 179, 66, 0.35)' }}
            aria-hidden="true"
          />
          <AdventureStepVisual
            index={idx}
            tokenStyle={stageStepTokenStyle}
            paletteKey={effectiveGiftPalette}
            customImageUrl={stageStepTokenImageUrl}
            sizeClass={sizeClass}
          />
          <span className="absolute -top-1 -right-1 w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-[#F2C357] text-[#3A280A] ring-2 ring-white flex items-center justify-center shadow-sm">
            <FourPointStarSvg
              filled
              fillColor="#FFFDF8"
              strokeColor="#FFFDF8"
              className="w-2.5 h-2.5 sm:w-3 sm:h-3"
            />
          </span>
        </div>
      );
    }

    // Default: check_badge
    return (
      <div className="relative">
        <AdventureStepVisual
          index={idx}
          tokenStyle={stageStepTokenStyle}
          paletteKey={effectiveGiftPalette}
          customImageUrl={stageStepTokenImageUrl}
          sizeClass={sizeClass}
        />
        <span
          className={`absolute -top-0.5 -right-0.5 w-4 h-4 sm:w-5 sm:h-5 rounded-full flex items-center justify-center shadow-sm transition-transform duration-200 group-hover:scale-110 ${checkBadgeClass}`}
        >
          <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3 stroke-[3]" />
        </span>
      </div>
    );
  };

  const renderRerollStars = () => {
    if (effectiveMaxRerolls <= 0) return null;
    if (effectiveMaxRerolls <= 5) {
      return (
        <span className="inline-flex items-center gap-0.5 ml-0.5 sm:ml-1" aria-hidden="true">
          {Array.from({ length: effectiveMaxRerolls }).map((_, idx) => {
            const isAvailable = idx < rerollsLeft;
            return (
              <FourPointStarSvg
                key={idx}
                filled={isAvailable}
                fillColor={isDark ? '#F5D281' : '#E6AE3F'}
                strokeColor={
                  isAvailable
                    ? isDark
                      ? '#F5D281'
                      : '#C98E24'
                    : isDark
                    ? 'rgba(255,255,255,0.38)'
                    : 'rgba(63,92,115,0.35)'
                }
                className={`w-3 h-3 sm:w-3.5 sm:h-3.5 transition-transform duration-200 ${
                  isAvailable ? 'scale-100' : 'scale-90 opacity-65'
                }`}
              />
            );
          })}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 ml-1 text-xs font-bold tabular-nums">
        <FourPointStarSvg
          filled={rerollsLeft > 0}
          fillColor={isDark ? '#F5D281' : '#E6AE3F'}
          strokeColor={isDark ? '#F5D281' : '#C98E24'}
          className="w-3.5 h-3.5"
        />
        <span>
          {rerollsLeft}/{effectiveMaxRerolls}
        </span>
      </span>
    );
  };

  return createPortal(
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Composer ${product.name}`}
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 md:p-6 bg-[#0F2030]/60 backdrop-blur-[5px]"
        onClick={() => {
          if (!submitting) onClose();
        }}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className={`sk-box-modal-enter relative w-full max-w-[1120px] h-[95dvh] sm:h-auto sm:max-h-[92dvh] flex flex-col overflow-hidden rounded-t-[28px] sm:rounded-[30px] border shadow-[0_32px_70px_-18px_rgba(15,32,48,0.48)] ${modalSurfaceClass}`}
        >
          {/* Atmospheric glow & matching decorative motifs */}
          <div
            className="pointer-events-none absolute inset-0"
            style={stageTheme.haloStyle}
            aria-hidden="true"
          />
          <AdventureAmbientDecor
            decorStyle={effectiveDecorStyle}
            color={stageTheme.motifColor}
            secondaryColor={stageTheme.motifSecondaryColor}
          />
          {effectiveDecorStyle !== 'none' && (
            <div className="pointer-events-none absolute inset-0 overflow-hidden sm:hidden" aria-hidden="true">
              <FourPointStarSvg
                filled
                fillColor={stageTheme.motifColor}
                strokeColor="transparent"
                className="sk-adv-star-twinkle absolute top-4 left-4 w-4 h-4 opacity-70"
              />
              <FourPointStarSvg
                filled
                fillColor={stageTheme.motifSecondaryColor}
                strokeColor="transparent"
                className="sk-adv-star-twinkle absolute top-14 right-12 w-3 h-3 opacity-65"
              />
            </div>
          )}

          {/* Mobile Compact Sticky Top Bar (< 640px) */}
          <div
            className={`sm:hidden relative z-20 shrink-0 px-4 py-2 border-b flex items-center justify-between gap-2 ${
              isDark ? 'border-white/12 bg-[#12192E]/40' : 'border-[#C2DDEF]/65 bg-white/45'
            } backdrop-blur-sm`}
          >
            <div className="min-w-0 flex items-center gap-1.5 text-xs font-semibold tracking-wide">
              <span className={`${stageTheme.eyebrowClass} truncate`}>{product.name}</span>
              {!isComplete && progressCounterText && (
                <>
                  <span className={`shrink-0 opacity-45 ${stageTheme.descClass}`} aria-hidden="true">
                    ·
                  </span>
                  <span className={`shrink-0 tabular-nums ${stageTheme.priceMutedClass}`}>
                    {progressCounterText}
                  </span>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                if (!submitting) onClose();
              }}
              disabled={submitting}
              className={`shrink-0 -mr-1.5 min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-full transition-colors cursor-pointer disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 ${closeBtnClass}`}
              aria-label="Fermer la fenêtre du jeu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Desktop Floating Close Button (>= 640px) */}
          <button
            type="button"
            onClick={() => {
              if (!submitting) onClose();
            }}
            disabled={submitting}
            className={`hidden sm:inline-flex items-center justify-center absolute top-4 right-4 z-30 p-2 rounded-full transition-colors cursor-pointer disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 ${closeBtnClass}`}
            aria-label="Fermer la fenêtre du jeu"
          >
            <X className="w-5 h-5" />
          </button>

          {/* MOBILE SCROLLABLE STAGE + DESKTOP FIXED HEADER / SCROLLABLE BODY */}
          <div
            ref={mobileScrollRef}
            className="relative z-10 flex-1 min-h-0 overflow-y-auto sm:overflow-hidden flex flex-col"
          >
            {/* CENTERED HEADER + THEME-ADAPTED STEP PROGRESS RIBBON */}
            <header className="relative z-10 shrink-0 px-3.5 sm:px-8 pt-2.5 sm:pt-6 pb-2 sm:pb-3 text-center">
              <div className="hidden sm:flex items-center justify-center gap-2 text-xs font-semibold tracking-wide">
                <span className={`${stageTheme.eyebrowClass} truncate max-w-xs`}>
                  {product.name}
                </span>
                {!isComplete && progressCounterText && (
                  <>
                    <span className={`opacity-45 ${stageTheme.descClass}`} aria-hidden="true">
                      ·
                    </span>
                    <span className={`tabular-nums ${stageTheme.priceMutedClass}`}>
                      {progressCounterText}
                    </span>
                  </>
                )}
              </div>

              <h2
                className={`font-editorial text-[17px] sm:text-[1.75rem] font-extrabold leading-tight tracking-[-0.02em] sm:mt-1.5 [text-wrap:balance] ${stageTheme.titleClass}`}
              >
                {activeHeading}
              </h2>
              {activeSubtitle && (
                <p className={`text-[11px] sm:text-sm mt-0.5 sm:mt-1 leading-snug ${stageTheme.descClass}`}>
                  {activeSubtitle}
                </p>
              )}
              {!isComplete && optionalProgressNote && (
                <p className={`text-[10px] sm:text-[11px] font-semibold mt-0.5 opacity-85 ${stageTheme.eyebrowClass}`}>
                  {optionalProgressNote}
                </p>
              )}

              {/* Theme-Adapted Progress Visuals — single horizontal row on mobile */}
              {!isComplete && (
                <div
                  className="mt-2 sm:mt-4 w-full overflow-x-auto sm:overflow-visible py-0.5"
                  role="list"
                  aria-label="Progression de ta sélection"
                >
                  <div className="flex items-center justify-center gap-1 sm:gap-3.5 sm:flex-wrap mx-auto w-max sm:w-auto px-1">
                    {Array.from({ length: requiredCount }).map((_, idx) => {
                      const chosen = selectedItems[idx];
                      const isFilled = Boolean(chosen);
                      const isActive = idx === currentStepIndex;
                      const isJustFilled = justFilledIndex === idx;

                      if (isFilled && chosen) {
                        return (
                          <button
                            key={`step-slot-${idx}`}
                            ref={(el) => {
                              stepSlotRefs.current[idx] = el;
                            }}
                            type="button"
                            role="listitem"
                            onClick={() => onRemoveSelectedAt(idx)}
                            title={`Étape ${idx + 1} : ${chosen.illustrationName} — cliquer pour changer`}
                            className={`group relative flex flex-col items-center p-0.5 sm:p-1 rounded-xl sm:rounded-2xl transition-transform duration-200 hover:-translate-y-0.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 ${
                              isJustFilled ? 'sk-box-gift-fill' : ''
                            }`}
                          >
                            {renderCompletedStepVisual(chosen, idx, 'w-8 h-8 sm:w-13 sm:h-13')}
                          </button>
                        );
                      }

                      return (
                        <div
                          key={`step-slot-${idx}`}
                          ref={(el) => {
                            stepSlotRefs.current[idx] = el;
                          }}
                          role="listitem"
                          aria-current={isActive ? 'step' : undefined}
                          className={`relative flex flex-col items-center p-0.5 sm:p-1 rounded-xl sm:rounded-2xl transition-all duration-300 ${
                            isActive ? `${activeStepAnimClass} z-10 scale-105` : 'opacity-45 scale-90'
                          }`}
                        >
                          {isActive && (
                            <span
                              className="pointer-events-none absolute inset-0 rounded-full blur-md"
                              style={{
                                background: isDark
                                  ? 'rgba(243, 210, 138, 0.32)'
                                  : 'rgba(105, 163, 204, 0.34)',
                              }}
                              aria-hidden="true"
                            />
                          )}
                          <div className="relative">
                            <AdventureStepVisual
                              index={idx}
                              tokenStyle={stageStepTokenStyle}
                              paletteKey={effectiveGiftPalette}
                              customImageUrl={stageStepTokenImageUrl}
                              sizeClass={
                                isActive
                                  ? 'w-9 h-9 sm:w-14 sm:h-14'
                                  : 'w-7 h-7 sm:w-12 sm:h-12'
                              }
                            />
                          </div>
                          {isActive && (
                            <FourPointStarSvg
                              filled
                              fillColor={isDark ? '#F5D281' : '#E2AF4C'}
                              strokeColor="transparent"
                              className="w-2.5 h-2.5 sm:w-3 sm:h-3 -mt-0.5"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* PLAYFUL REROLL (DICE + STARS) & DISCREET SEARCH TOOLBAR */}
              {!isComplete && stateData?.available && (
                <div className="mt-2 sm:mt-3.5 flex flex-nowrap sm:flex-wrap items-center justify-center gap-2 sm:gap-3 max-w-xl mx-auto">
                  {effectiveMaxRerolls > 0 && (
                    <button
                      type="button"
                      onClick={handleReroll}
                      disabled={
                        rerollsLeft <= 0 ||
                        loadingState ||
                        compatiblePool.length === 0 ||
                        Boolean(pickingKey)
                      }
                      className={`shrink-0 min-h-[38px] sm:min-h-0 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full border text-xs sm:text-[13px] font-bold inline-flex items-center gap-1.5 sm:gap-2 transition-all duration-200 cursor-pointer disabled:cursor-not-allowed active:scale-[0.98] ${rerollBtnClass}`}
                      title={
                        rerollsLeft > 0
                          ? `${rerollBtnLabel} (${rerollsLeft} restante${rerollsLeft > 1 ? 's' : ''})`
                          : rerollBtnLabel
                      }
                    >
                      <Dices
                        className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${
                          isDark ? 'text-[#F5D281]' : stageTheme.eyebrowClass
                        } ${diceRolling ? 'sk-dice-tumble' : ''}`}
                      />
                      <span className="whitespace-nowrap max-w-[40vw] sm:max-w-none truncate">
                        {rerollBtnLabel}
                      </span>
                      {renderRerollStars()}
                    </button>
                  )}

                  <label
                    className={`relative inline-flex items-center rounded-full border px-2.5 sm:px-3 min-h-[38px] sm:min-h-0 py-1.5 transition-all duration-200 flex-1 min-w-0 sm:flex-initial sm:w-56 sm:focus-within:w-64 ${searchBoxClass}`}
                  >
                    <Search
                      className={`w-3.5 h-3.5 shrink-0 mr-1.5 sm:mr-2 ${
                        isDark ? 'text-white/60' : 'text-[#5A7D96]'
                      }`}
                    />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={searchPlaceholderText}
                      aria-label={searchPlaceholderText}
                      className={`w-full min-w-0 bg-transparent text-xs font-medium outline-none ${
                        isDark
                          ? 'text-white placeholder:text-white/55'
                          : 'text-[#152B3D] placeholder:text-[#66859C]'
                      }`}
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className={`ml-1 p-1 rounded-full cursor-pointer transition-colors ${
                          isDark
                            ? 'text-white/70 hover:text-white hover:bg-white/15'
                            : 'text-[#5A7D96] hover:text-[#152B3D] hover:bg-[#E1F0FA]'
                        }`}
                        aria-label="Effacer la recherche"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </label>
                </div>
              )}
            </header>

            {/* SCROLLABLE MAIN GAME STAGE */}
            <div
              ref={scrollBodyRef}
              className="relative z-10 sm:flex-1 sm:overflow-y-auto px-3.5 sm:px-7 md:px-8 pt-1.5 sm:pt-2 pb-5 sm:pb-6"
            >
            {stateError ? (
              <div
                className={`max-w-md mx-auto my-8 p-6 rounded-2xl border text-center space-y-2 ${
                  isDark
                    ? 'bg-rose-950/40 border-rose-400/30 text-rose-100'
                    : 'bg-white/90 border-rose-200 text-rose-900'
                }`}
              >
                <p className="text-sm font-bold">{stateError}</p>
                <p className="text-xs opacity-80">
                  Ferme puis relance l’aventure dans un instant.
                </p>
              </div>
            ) : !loadingState && stateData && !stateData.available ? (
              <div
                className={`max-w-md mx-auto my-8 p-7 rounded-2xl border text-center space-y-3 ${
                  isDark
                    ? 'bg-white/10 border-white/15 text-white'
                    : 'bg-white/85 border-[#C6DFEE] text-[#152B3D]'
                }`}
              >
                <Package className={`w-8 h-8 mx-auto opacity-75 ${stageTheme.eyebrowClass}`} />
                <p className="font-editorial text-base font-bold">
                  {stateData.publicReason || 'Cette aventure est momentanément indisponible.'}
                </p>
              </div>
            ) : isComplete ? (
              /* FESTIVE FINAL RECAP SCREEN */
              <div className="max-w-4xl mx-auto pt-1 pb-2 space-y-4 sm:space-y-6">
                <div className="relative flex flex-col items-center py-1 sm:py-2">
                  <div className="relative inline-flex items-center justify-center gap-1.5 sm:gap-3.5 flex-wrap px-2 sm:px-6">
                    <FourPointStarSvg
                      filled
                      fillColor={isDark ? '#F5D281' : '#E2AF4C'}
                      strokeColor="transparent"
                      className="sk-adv-star-twinkle hidden sm:block absolute left-0 top-1 w-4 h-4"
                    />
                    <FourPointStarSvg
                      filled
                      fillColor={stageTheme.motifSecondaryColor}
                      strokeColor="transparent"
                      className="sk-adv-star-twinkle hidden sm:block absolute right-0 bottom-1 w-4 h-4"
                    />
                    {selectedItems.map((item, idx) => (
                      <div
                        key={`festive-step-${item.variantKey}-${idx}`}
                        className="sk-festive-gift-pop relative flex flex-col items-center"
                        style={{ animationDelay: `${idx * 75}ms` }}
                      >
                        {renderCompletedStepVisual(item, idx, 'w-10 h-10 sm:w-16 sm:h-16')}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Chosen Creations Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 sm:gap-3.5">
                  {selectedItems.map((item, idx) => (
                    <div
                      key={`${item.variantKey}-recap-${idx}`}
                      className={`group rounded-2xl border p-2.5 flex flex-col justify-between transition-all duration-200 ${cardFrontSurfaceClass}`}
                    >
                      <div>
                        <div className="relative aspect-square rounded-xl overflow-hidden bg-[#F1F7FB]">
                          {item.imageUrl ? (
                            <img
                              src={getOptimizedProductImageUrl(item.imageUrl)}
                              onError={(e) => handleOptimizedImageError(e, item.imageUrl || '')}
                              alt={item.illustrationName}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[#7FA6C2]">
                              <Sparkles className="w-7 h-7" />
                            </div>
                          )}
                          <span
                            className={`absolute top-1.5 left-1.5 w-5 h-5 rounded-full text-[10px] font-extrabold flex items-center justify-center shadow-xs ${checkBadgeClass}`}
                          >
                            {idx + 1}
                          </span>
                        </div>
                        <div className="pt-2 px-0.5 text-center">
                          <p className="text-xs font-bold text-[#152B3D] line-clamp-2 leading-snug">
                            {item.illustrationName}
                          </p>
                          <p className="text-[11px] text-[#56748B] mt-0.5 truncate">
                            {item.formatLabel}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemoveSelectedAt(idx)}
                        className="mt-2 w-full py-1.5 rounded-xl bg-[#EDF5FA] hover:bg-[#DCECF7] text-[11px] font-bold text-[#225C86] transition-colors cursor-pointer"
                      >
                        {changeSelectionText}
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={onResetAll}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      isDark
                        ? 'text-white/75 hover:text-white hover:bg-white/10'
                        : 'text-[#496A82] hover:text-[#152B3D] hover:bg-white/65'
                    }`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{restartBtnText}</span>
                  </button>
                </div>

                {submitError && (
                  <p className="max-w-lg mx-auto text-center text-xs font-bold text-rose-700 bg-rose-50/95 border border-rose-200 rounded-xl px-4 py-2.5">
                    {submitError}
                  </p>
                )}
              </div>
            ) : loadingState ? (
              /* SEAMLESS FACE-DOWN TABLE WHILE DEALING */
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 sm:gap-3.5">
                {Array.from({ length: PROPOSALS_PER_STEP }).map((_, idx) => (
                  <div key={`dealing-back-${idx}`} className="aspect-[3/4] sm:aspect-[10/13]">
                    <AdventureCardBackVisual
                      stageTheme={stageTheme}
                      cardBackStyle={stageCardBackStyle}
                      customImageUrl={stageCardBackImageUrl}
                      subtlePulse
                    />
                  </div>
                ))}
              </div>
            ) : displayedCards.length === 0 ? (
              <div
                className={`max-w-md mx-auto my-10 p-7 rounded-2xl border text-center space-y-3 ${
                  isDark
                    ? 'bg-white/10 border-white/15 text-white'
                    : 'bg-white/85 border-[#C6DFEE] text-[#152B3D]'
                }`}
              >
                <p className="text-sm font-bold">
                  {isSearching
                    ? 'Aucune illustration ne correspond à ta recherche.'
                    : 'Plus aucune autre création disponible pour cette étape.'}
                </p>
                {isSearching ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className={`px-4 py-2 rounded-full text-xs font-bold cursor-pointer ${stageTheme.ctaClass}`}
                  >
                    Revenir aux 10 cartes
                  </button>
                ) : selectedItems.length > 0 ? (
                  <button
                    type="button"
                    onClick={onStepBack}
                    className={`px-4 py-2 rounded-full text-xs font-bold cursor-pointer ${stageTheme.ctaClass}`}
                  >
                    {previousStepText}
                  </button>
                ) : null}
              </div>
            ) : (
              /* 10 ILLUSTRATED CARDS WITH AUTOMATIC FACE-DOWN -> FACE-UP BOOSTER FLIP */
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 sm:gap-3.5">
                {displayedCards.map((cand, idx) => {
                  const isPicked = pickingKey === cand.variantKey;
                  const cardRevealed = isSearching || deckRevealed;
                  const staggerMs = !isSearching && cardRevealed ? idx * 58 : 0;

                  return (
                    <button
                      key={`${deckKey}-${cand.variantKey}`}
                      type="button"
                      disabled={Boolean(pickingKey) || !cardRevealed}
                      onClick={(e) => {
                        if (!cardRevealed) return;
                        handlePickCard(cand, e);
                      }}
                      className={`sk-booster-scene group text-left cursor-pointer disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#225C86] rounded-2xl transition-transform duration-200 ${
                        isPicked
                          ? 'scale-95 opacity-45'
                          : cardRevealed
                          ? 'hover:-translate-y-1 active:scale-[0.98]'
                          : ''
                      }`}
                    >
                      <div
                        className="sk-booster-flip-inner"
                        data-revealed={cardRevealed ? 'true' : 'false'}
                        style={{
                          transitionDelay: `${staggerMs}ms`,
                        }}
                      >
                        {/* CARD FRONT */}
                        <div
                          className={`sk-booster-face rounded-2xl border p-2 sm:p-2.5 flex flex-col h-full transition-shadow duration-200 ${cardFrontSurfaceClass}`}
                        >
                          <div className="relative aspect-square rounded-xl overflow-hidden bg-[#F1F7FB]">
                            {cand.imageUrl ? (
                              <img
                                src={getOptimizedProductImageUrl(cand.imageUrl)}
                                onError={(e) =>
                                  handleOptimizedImageError(e, cand.imageUrl || '')
                                }
                                alt={cand.illustrationName}
                                loading="lazy"
                                className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.05]"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[#7FA6C2]">
                                <Sparkles className="w-8 h-8" />
                              </div>
                            )}
                          </div>

                          <div className="pt-2 pb-0.5 px-0.5 text-center flex-1 flex flex-col justify-between">
                            <p className="text-[12px] sm:text-[13px] font-bold text-[#152B3D] line-clamp-2 leading-snug">
                              {cand.illustrationName}
                            </p>
                            <p className="text-[11px] font-medium text-[#57758C] mt-1 truncate">
                              {cand.formatLabel}
                            </p>
                          </div>
                        </div>

                        {/* CARD BACK */}
                        <div className="sk-booster-face sk-booster-face-back">
                          <AdventureCardBackVisual
                            stageTheme={stageTheme}
                            cardBackStyle={stageCardBackStyle}
                            customImageUrl={stageCardBackImageUrl}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
            </div>
          </div>

          {/* MATCHING FROSTED FOOTER BAR */}
          <footer
            className={`relative z-10 shrink-0 px-3.5 sm:px-7 py-2.5 sm:py-3.5 border-t flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 ${footerSurfaceClass}`}
          >
            <div className="flex items-center gap-2.5">
              {selectedItems.length > 0 && (
                <button
                  type="button"
                  onClick={onStepBack}
                  disabled={loadingState || submitting || Boolean(pickingKey)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer disabled:opacity-45 ${
                    isDark
                      ? 'bg-white/12 hover:bg-white/20 text-white'
                      : 'bg-white/90 hover:bg-white text-[#1E4460] border border-[#C2DDEF]'
                  }`}
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{previousStepText}</span>
                </button>
              )}
            </div>

            {isComplete ? (
              <div className="flex flex-wrap items-center gap-3 ml-auto">
                <div
                  className={`inline-flex items-center rounded-full border overflow-hidden ${
                    isDark
                      ? 'bg-white/12 border-white/20 text-white'
                      : 'bg-white border-[#C2DDEF] text-[#152B3D]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onChangeQuantity(Math.max(1, quantity - 1))}
                    disabled={quantity <= 1 || submitting}
                    className="px-3 py-1.5 text-sm font-bold hover:opacity-75 disabled:opacity-35 cursor-pointer"
                    aria-label="Diminuer la quantité"
                  >
                    −
                  </button>
                  <span className="px-2.5 py-1.5 text-xs font-extrabold tabular-nums min-w-[2rem] text-center">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => onChangeQuantity(Math.min(maxOrderableQty, quantity + 1))}
                    disabled={quantity >= maxOrderableQty || submitting}
                    className="px-3 py-1.5 text-sm font-bold hover:opacity-75 disabled:opacity-35 cursor-pointer"
                    aria-label="Augmenter la quantité"
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  disabled={submitting || !stateData?.isSelectionCompleteAndValid}
                  onClick={() => void handleConfirmAdd()}
                  className={`px-5 sm:px-6 py-2.5 rounded-full text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 transition-all duration-200 cursor-pointer disabled:opacity-50 active:scale-[0.98] ${stageTheme.ctaClass}`}
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ShoppingBag className="w-4 h-4" />
                  )}
                  <span>
                    {initialEditingCartItem
                      ? `Mettre à jour · ${totalPriceFormatted}`
                      : `${customAddCtaBase} · ${totalPriceFormatted}`}
                  </span>
                </button>
              </div>
            ) : (
              <div className={`ml-auto text-xs font-semibold tabular-nums ${stageTheme.priceMutedClass}`}>
                <span>{unitPriceFormatted}</span>
              </div>
            )}
          </footer>
        </div>
      </div>

      {/* FLYING SELECTED CARD OVERLAY */}
      {flyingCard && (
        <div
          className="sk-card-fly-to-gift fixed z-[70] pointer-events-none rounded-2xl overflow-hidden bg-white border-2 border-[#E2AF4C] shadow-[0_18px_36px_-10px_rgba(34,92,134,0.45)] p-2 flex flex-col"
          style={{
            left: `${flyingCard.left}px`,
            top: `${flyingCard.top}px`,
            width: `${flyingCard.width}px`,
            height: `${flyingCard.height}px`,
            ['--fly-dx' as string]: `${flyingCard.dx}px`,
            ['--fly-dy' as string]: `${flyingCard.dy}px`,
          }}
          aria-hidden="true"
        >
          <div className="aspect-square rounded-xl overflow-hidden bg-[#F1F7FB]">
            {flyingCard.imageUrl ? (
              <img
                src={getOptimizedProductImageUrl(flyingCard.imageUrl)}
                alt=""
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[#7FA6C2]">
                <Sparkles className="w-7 h-7" />
              </div>
            )}
          </div>
          <p className="mt-1.5 text-[11px] font-bold text-[#152B3D] text-center truncate">
            {flyingCard.illustrationName}
          </p>
        </div>
      )}

      {/* TWINKLING STARS BURST AROUND TARGET STEP VISUAL */}
      {starBurst && (
        <div
          key={starBurst.id}
          className="fixed z-[75] pointer-events-none"
          style={{
            left: `${starBurst.cx}px`,
            top: `${starBurst.cy}px`,
          }}
          aria-hidden="true"
        >
          {STAR_BURST_VECTORS.map((v, idx) => (
            <svg
              key={idx}
              viewBox="0 0 24 24"
              width={v.size}
              height={v.size}
              className="sk-gift-star-burst absolute -translate-x-1/2 -translate-y-1/2"
              style={{
                ['--sx' as string]: v.sx,
                ['--sy' as string]: v.sy,
                ['--srot' as string]: v.srot,
                animationDelay: v.delay,
              }}
            >
              <path
                d="M12 1.8 L14.5 9.2 L22.2 12 L14.5 14.8 L12 22.2 L9.5 14.8 L1.8 12 L9.5 9.2 Z"
                fill={idx % 2 === 0 ? '#E8B342' : stageTheme.motifColor}
              />
            </svg>
          ))}
        </div>
      )}
    </>,
    document.body
  );
};
