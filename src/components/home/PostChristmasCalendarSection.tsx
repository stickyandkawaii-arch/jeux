import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  Gift,
  HelpCircle,
  ImagePlus,
  Loader2,
  Lock,
  MailOpen,
  RotateCcw,
  Save,
  Settings,
  Sparkles,
  Star,
  Unlock,
  X,
} from 'lucide-react';
import {
  PostChristmasCalendarConfig,
  PostChristmasDayItem,
  ShopProduct,
  TreasureHuntChestStatus,
  TreasureHuntDiscoveredItem,
  TreasureHuntPlayerState,
} from '../../types';
import {
  DEFAULT_POST_CHRISTMAS_CONFIG,
  formatUnlockTimeFr,
  getPostChristmasDayDateInfo,
  normalizePostChristmasConfig,
} from '../../data/defaultPostChristmasDays';
import { auth } from '../../firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { compressImageFileToDataUrl } from '../../utils/imageUpload';
import { triggerAdventSnowBurst, triggerMysteryWordConfetti } from '../../utils/confetti';
import { useSiteTheme } from '../../utils/siteTheme';
import { CandyCaneRibbonTrim, HollySprigCorner } from '../common/ChristmasThemeDecor';
import {
  fetchTreasureHuntState,
  getTreasureHuntAdminPreviewFlag,
  requestTreasureHuntHint,
  resetAdminTreasureHuntProgress,
  setTreasureHuntAdminPreviewFlag,
  TREASURE_HUNT_UPDATED_EVENT,
  unlockTreasureHuntChest,
} from '../../utils/treasureHuntService';
import {
  TreasureChestSvg,
  TreasureHuntChestModal,
  TreasureHuntCollectionModal,
} from './TreasureHuntModals';
import { TreasureHuntAdminModal } from './TreasureHuntAdminModal';

const READ_ENVELOPES_STORAGE_KEY = 'sk_treasure_hunt_read_envelopes_v1';

export interface PostChristmasCalendarSectionProps {
  config?: PostChristmasCalendarConfig | null;
  isAdmin?: boolean;
  compact?: boolean;
  nowMs?: number;
  catalogProducts?: ShopProduct[];
  onSaveConfig?: (next: PostChristmasCalendarConfig) => Promise<void> | void;
  onNavigateInternal?: (path: string) => void;
  onOpenProduct?: (slugOrId: string) => void;
}

const STAMP_EMOJI_PICKS = [
  '🧦',
  '🎵',
  '🎨',
  '🦖',
  '✂️',
  '🕰️',
  '⛄',
  '🚲',
  '🍪',
  '🍽️',
  '🛷',
  '🦊',
  '🪞',
  '🌱',
  '🐝',
  '✨',
];

export const PostChristmasCalendarSection: React.FC<PostChristmasCalendarSectionProps> = ({
  config,
  isAdmin = false,
  compact = false,
  nowMs = Date.now(),
  catalogProducts = [],
  onSaveConfig,
  onNavigateInternal,
  onOpenProduct,
}) => {
  const siteTheme = useSiteTheme();
  const isNoel = siteTheme === 'noel';
  const isHiver = siteTheme === 'hiver';
  const resolvedConfig = useMemo(() => normalizePostChristmasConfig(config), [config]);
  const huntId = resolvedConfig.huntId || DEFAULT_POST_CHRISTMAS_CONFIG.huntId || 'les-tresors-de-valbrume';

  // Locally tracked "envelope read/opened" state (strictly visual so opened flap works immediately;
  // true treasure discoveries, hints, and chests live server-side!)
  const [readEnvelopes, setReadEnvelopes] = useState<number[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(`${READ_ENVELOPES_STORAGE_KEY}_${huntId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.filter((n) => Number.isInteger(n) && n >= 1 && n <= 31);
        }
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  // Admin toggle between real 08:00 date locking ("Visiteur") and unlocked testing ("Test")
  const [adminUnlockAll, setAdminUnlockAll] = useState<boolean>(() =>
    isAdmin ? getTreasureHuntAdminPreviewFlag() || true : false
  );

  useEffect(() => {
    if (isAdmin) {
      setTreasureHuntAdminPreviewFlag(adminUnlockAll);
    } else {
      setTreasureHuntAdminPreviewFlag(false);
    }
  }, [isAdmin, adminUnlockAll]);

  // Server-backed treasure hunt progression state
  const [playerState, setPlayerState] = useState<TreasureHuntPlayerState | null>(null);
  const [activeDayModal, setActiveDayModal] = useState<PostChristmasDayItem | null>(null);
  const [shakingDay, setShakingDay] = useState<number | null>(null);
  const [patienceNote, setPatienceNote] = useState<string | null>(null);
  const [copiedPromo, setCopiedPromo] = useState(false);

  // On-demand hint loading state
  const [hintLoadingDay, setHintLoadingDay] = useState<number | null>(null);
  const [hintError, setHintError] = useState<string | null>(null);

  // Chests & Collection modals
  const [collectionOpen, setCollectionOpen] = useState(false);
  const [openingChestTier, setOpeningChestTier] = useState<number | null>(null);
  const [activeChestModal, setActiveChestModal] = useState<{
    chest: TreasureHuntChestStatus;
    newlyUnlocked: boolean;
  } | null>(null);

  // Admin inline editing states
  const [editingDay, setEditingDay] = useState<PostChristmasDayItem | null>(null);
  const [editingHeader, setEditingHeader] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [headerDraft, setHeaderDraft] = useState({
    kicker: resolvedConfig.kicker || '',
    title: resolvedConfig.title || '',
    subtitle: resolvedConfig.subtitle || '',
  });
  const [savingEdit, setSavingEdit] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [brokenModalImage, setBrokenModalImage] = useState(false);

  const loadPlayerState = useCallback(async () => {
    const state = await fetchTreasureHuntState({
      huntId,
      adminPreview: Boolean(isAdmin && adminUnlockAll),
    });
    if (state) {
      setPlayerState(state);
    }
  }, [huntId, isAdmin, adminUnlockAll]);

  useEffect(() => {
    void loadPlayerState();
  }, [loadPlayerState]);

  // Sync automatically when a golden star is claimed on a product page or when user signs in
  useEffect(() => {
    const handleUpdated = (ev: Event) => {
      const customEv = ev as CustomEvent<TreasureHuntPlayerState | null>;
      if (customEv.detail && customEv.detail.huntId === huntId) {
        setPlayerState(customEv.detail);
      } else {
        void loadPlayerState();
      }
    };
    window.addEventListener(TREASURE_HUNT_UPDATED_EVENT, handleUpdated);
    const unsubAuth = onAuthStateChanged(auth, () => {
      void loadPlayerState();
    });
    return () => {
      window.removeEventListener(TREASURE_HUNT_UPDATED_EVENT, handleUpdated);
      unsubAuth();
    };
  }, [huntId, loadPlayerState]);

  useEffect(() => {
    setHeaderDraft({
      kicker: resolvedConfig.kicker || '',
      title: resolvedConfig.title || '',
      subtitle: resolvedConfig.subtitle || '',
    });
  }, [resolvedConfig.kicker, resolvedConfig.title, resolvedConfig.subtitle]);

  useEffect(() => {
    setBrokenModalImage(false);
    setCopiedPromo(false);
    setHintError(null);
  }, [activeDayModal?.day, activeDayModal?.imageUrl]);

  const persistReadEnvelopes = (next: number[]) => {
    setReadEnvelopes(next);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(
          `${READ_ENVELOPES_STORAGE_KEY}_${huntId}`,
          JSON.stringify(next)
        );
      } catch {
        // ignore storage errors
      }
    }
  };

  const dayMetaMap = useMemo(() => {
    const map = new Map<number, TreasureHuntPlayerState['daysMeta'][number]>();
    (playerState?.daysMeta || []).forEach((m) => map.set(m.day, m));
    return map;
  }, [playerState]);

  const effectiveNowMs = playerState?.serverNowMs || nowMs;
  const unlockAt = playerState?.unlockAt || resolvedConfig.unlockAt || '08:00';
  const timeZone = playerState?.timeZone || 'Europe/Paris';
  const totalDays = playerState?.totalDays || resolvedConfig.days.length || 15;
  const foundCount = playerState?.foundCount || 0;
  const progressPct = Math.min(100, Math.round((foundCount / Math.max(1, totalDays)) * 100));

  const chests: TreasureHuntChestStatus[] = useMemo(() => {
    if (playerState?.chests && playerState.chests.length > 0) {
      return playerState.chests;
    }
    return [5, 10, 15].map((tier) => ({
      found: tier,
      status: foundCount >= tier ? 'ready' : 'locked',
      remainingToUnlock: Math.max(0, tier - foundCount),
    }));
  }, [playerState, foundCount]);

  const handleEnvelopeClick = (item: PostChristmasDayItem) => {
    const serverMeta = dayMetaMap.get(item.day);
    const dateInfo = getPostChristmasDayDateInfo(item.day, effectiveNowMs, {
      dateIso: serverMeta?.dateIso,
      customDateLabel: item.date,
      unlockAt,
      timeZone,
    });
    const canOpen =
      (serverMeta ? serverMeta.isUnlocked : dateInfo.isUnlocked) ||
      (isAdmin && adminUnlockAll);

    if (!canOpen) {
      setShakingDay(item.day);
      setPatienceNote(
        `Patience ! L’énigme n° ${item.day} sera accessible le ${dateInfo.fullDateLabel} à ${formatUnlockTimeFr(unlockAt)}.`
      );
      window.setTimeout(() => setShakingDay(null), 520);
      return;
    }

    setPatienceNote(null);
    if (!readEnvelopes.includes(item.day)) {
      persistReadEnvelopes([...readEnvelopes, item.day]);
      try {
        triggerAdventSnowBurst();
      } catch {
        // ignore animation errors
      }
    }
    setActiveDayModal(item);
  };

  const handleRevealHint = async (day: number) => {
    setHintLoadingDay(day);
    setHintError(null);
    try {
      const res = await requestTreasureHuntHint({
        day,
        huntId,
        adminPreview: Boolean(isAdmin && adminUnlockAll),
      });
      if ('error' in res) {
        setHintError(res.error);
        return;
      }
      if (res.state) {
        setPlayerState(res.state);
      }
    } finally {
      setHintLoadingDay(null);
    }
  };

  const handleChestClick = async (chest: TreasureHuntChestStatus) => {
    if (chest.status === 'locked') {
      setPatienceNote(
        `Encore ${chest.remainingToUnlock} trésor${chest.remainingToUnlock > 1 ? 's' : ''} à retrouver pour ouvrir le coffre des ${chest.found} découvertes.`
      );
      return;
    }
    if (chest.status === 'unlocked') {
      setActiveChestModal({ chest, newlyUnlocked: false });
      return;
    }

    setOpeningChestTier(chest.found);
    setPatienceNote(null);
    try {
      const res = await unlockTreasureHuntChest({
        foundThreshold: chest.found,
        huntId,
        adminPreview: Boolean(isAdmin && adminUnlockAll),
      });
      if (!res.success || 'error' in res) {
        setPatienceNote('error' in res ? res.error : 'Impossible d’ouvrir ce coffre.');
        return;
      }
      setPlayerState(res.state);
      try {
        triggerMysteryWordConfetti();
        triggerAdventSnowBurst();
      } catch {
        // ignore
      }
      setActiveChestModal({ chest: res.chest, newlyUnlocked: res.newlyUnlocked });
    } finally {
      setOpeningChestTier(null);
    }
  };

  const handleCtaClick = (e: React.MouseEvent, rawUrl: string) => {
    const trimmed = rawUrl.trim();
    if (!trimmed) return;
    if (trimmed.startsWith('/') && onNavigateInternal) {
      e.preventDefault();
      setActiveDayModal(null);
      onNavigateInternal(trimmed);
    }
  };

  const handleOpenDiscoveredProduct = (item: TreasureHuntDiscoveredItem) => {
    if (onOpenProduct) {
      setActiveDayModal(null);
      onOpenProduct(item.slug || item.productId);
    } else if (onNavigateInternal) {
      setActiveDayModal(null);
      onNavigateInternal(`/boutique/${item.slug || item.productId}`);
    }
  };

  const handleCopyPromo = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedPromo(true);
      window.setTimeout(() => setCopiedPromo(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSaveDayEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDay || !onSaveConfig) return;
    setSavingEdit(true);
    try {
      const nextDays = resolvedConfig.days.map((d) =>
        d.day === editingDay.day
          ? {
              ...editingDay,
              title: editingDay.title.trim() || `Énigme du jour ${editingDay.day}`,
              date: editingDay.date?.trim() || d.date,
              categoryLabel: editingDay.categoryLabel?.trim() || undefined,
              promoCode: editingDay.promoCode?.trim() || undefined,
              ctaLabel: editingDay.ctaLabel?.trim() || undefined,
              ctaUrl: editingDay.ctaUrl?.trim() || undefined,
              imageUrl: editingDay.imageUrl?.trim() || undefined,
              stampEmoji: editingDay.stampEmoji?.trim() || '✨',
            }
          : d
      );
      const nextConfig: PostChristmasCalendarConfig = {
        ...resolvedConfig,
        days: nextDays,
        updatedAt: Date.now(),
      };
      await onSaveConfig(nextConfig);
      if (activeDayModal?.day === editingDay.day) {
        const updatedItem = nextDays.find((d) => d.day === editingDay.day) || null;
        setActiveDayModal(updatedItem);
      }
      setEditingDay(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleSaveHeaderEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveConfig) return;
    setSavingEdit(true);
    try {
      const nextConfig: PostChristmasCalendarConfig = {
        ...resolvedConfig,
        kicker: headerDraft.kicker.trim() || DEFAULT_POST_CHRISTMAS_CONFIG.kicker,
        title: headerDraft.title.trim() || DEFAULT_POST_CHRISTMAS_CONFIG.title,
        subtitle: headerDraft.subtitle.trim(),
        updatedAt: Date.now(),
      };
      await onSaveConfig(nextConfig);
      setEditingHeader(false);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleImageFileUpload = async (file: File | null) => {
    if (!file || !editingDay) return;
    setUploadingImg(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 900, 0.82);
      setEditingDay((prev) => (prev ? { ...prev, imageUrl: dataUrl } : prev));
    } finally {
      setUploadingImg(false);
    }
  };

  const handleAdminResetLocalAndServer = async () => {
    persistReadEnvelopes([]);
    if (isAdmin) {
      const nextState = await resetAdminTreasureHuntProgress(huntId);
      if (nextState) setPlayerState(nextState);
    }
  };

  const activeDayServerMeta = activeDayModal ? dayMetaMap.get(activeDayModal.day) : undefined;
  const activeDayDateInfo = activeDayModal
    ? getPostChristmasDayDateInfo(activeDayModal.day, effectiveNowMs, {
        dateIso: activeDayServerMeta?.dateIso,
        customDateLabel: activeDayModal.date,
        unlockAt,
        timeZone,
      })
    : null;

  return (
    <section
      aria-label={resolvedConfig.title || 'Chasse aux trésors interactive'}
      className={`relative h-full rounded-[26px] shadow-sm overflow-hidden flex flex-col ${
        isNoel
          ? 'bg-gradient-to-b from-[#FFFDF9] via-[#FDF5E7] to-[#F8ECE1] border-2 border-[#C99A3B]/60'
          : isHiver
          ? 'bg-gradient-to-b from-[#FFFFFF] via-[#F2F9FD] to-[#E9F3FA] border border-[#BFD6E8]'
          : 'bg-gradient-to-b from-[#FFFFFF] via-[#FAF6FE] to-[#F2E9FB] border border-[#DACAEF]'
      }`}
    >
      {/* Matching top ribbon trim (preserved from existing envelopes calendar) */}
      <CandyCaneRibbonTrim className="shrink-0" />
      {isNoel && <HollySprigCorner className="top-3 right-2.5 opacity-85" />}

      <div
        className={`flex-1 flex flex-col justify-between ${
          compact ? 'p-4 sm:p-5 lg:p-6 space-y-4' : 'p-5 sm:p-8 lg:p-9 space-y-6'
        }`}
      >
        {/* Editorial Header */}
        <div
          className={`flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#D4E0DC]/70 ${
            compact ? 'pb-3.5' : 'pb-5'
          }`}
        >
          <div className="space-y-1 max-w-2xl min-w-0">
            <p className="text-[11px] sm:text-xs font-semibold tracking-wide text-[#B82E3D]">
              {resolvedConfig.kicker || DEFAULT_POST_CHRISTMAS_CONFIG.kicker}
            </p>
            <h2
              className={`font-editorial font-bold text-[#21463A] leading-tight text-balance ${
                compact ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'
              }`}
            >
              {resolvedConfig.title || DEFAULT_POST_CHRISTMAS_CONFIG.title}
            </h2>
            {resolvedConfig.subtitle && (
              <p
                className={`text-[#5C534A] leading-relaxed ${
                  compact ? 'text-xs sm:text-[13px]' : 'text-sm'
                }`}
              >
                {resolvedConfig.subtitle}
              </p>
            )}
          </div>

          <div className="flex flex-col items-stretch sm:items-end gap-2 shrink-0">
            {/* Clean Tabular Progress Meter + Virtual Collection Button */}
            <div className="flex items-center gap-2.5">
              <div className={compact ? 'w-36 sm:w-40 space-y-1' : 'w-44 sm:w-48 space-y-1.5'}>
                <div className="flex items-center justify-between text-[11px] sm:text-xs font-semibold text-[#37322D] tabular-nums">
                  <span>Trésors trouvés</span>
                  <span>
                    <strong className="text-[#21463A]">{foundCount}</strong> / {totalDays}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#EEF6F3] overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#21463A] to-[#C99A3B] rounded-full transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => setCollectionOpen(true)}
                className="px-2.5 py-1.5 rounded-xl border border-[#C99A3B]/70 bg-[#FFFDF7] hover:bg-[#FFF6DE] text-[#7A5208] text-[11px] sm:text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shadow-2xs transition-colors"
                title="Voir ma collection virtuelle d’illustrations retrouvées"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#C99A3B]" />
                <span>Collection</span>
                <span className="tabular-nums font-bold">
                  ({foundCount}/{totalDays})
                </span>
              </button>
            </div>

            {/* Admin Controls */}
            {isAdmin && (
              <div className="flex flex-wrap items-center sm:justify-end gap-1.5">
                <div className="inline-flex items-center p-0.5 rounded-lg bg-[#EEF6F3] border border-[#D4E0DC]">
                  <button
                    type="button"
                    onClick={() => setAdminUnlockAll(true)}
                    className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap ${
                      adminUnlockAll
                        ? 'bg-[#21463A] text-white shadow-2xs'
                        : 'text-[#4E463E] hover:text-[#1E1B18]'
                    }`}
                    title="Déverrouiller toutes les énigmes et étoiles dorées pour tester"
                  >
                    <Unlock className="w-3 h-3" />
                    <span>Test</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminUnlockAll(false)}
                    className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap ${
                      !adminUnlockAll
                        ? 'bg-[#21463A] text-white shadow-2xs'
                        : 'text-[#4E463E] hover:text-[#1E1B18]'
                    }`}
                    title="Voir le verrouillage quotidien à 8 h tel que le voient vos visiteurs"
                  >
                    <Lock className="w-3 h-3" />
                    <span>Visiteur</span>
                  </button>
                </div>

                {onSaveConfig && (
                  <>
                    <button
                      type="button"
                      onClick={() => setEditingHeader(true)}
                      className="px-2 py-1 rounded-lg border border-[#D4E0DC] bg-white hover:bg-[#EEF6F3] text-[#21463A] text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                      title="Modifier le titre et le sous-titre"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>En-tête</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setAdminModalOpen(true)}
                      className="px-2 py-1 rounded-lg border border-[#C99A3B]/60 bg-[#FFFDF6] hover:bg-[#FFF6DE] text-[#7A5208] text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                      title="Gérer les réponses secrètes, produits, récompenses, futures chasses et JSON"
                    >
                      <Settings className="w-3 h-3" />
                      <span>Chasse & JSON</span>
                    </button>
                  </>
                )}

                {(foundCount > 0 || readEnvelopes.length > 0) && (
                  <button
                    type="button"
                    onClick={() => void handleAdminResetLocalAndServer()}
                    className="px-2 py-1 rounded-lg border border-[#D4E0DC] bg-white hover:bg-[#FAF7F2] text-[#5C534A] text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                    title="Réinitialiser ma progression de test"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Gentle Patience / Info Message */}
        {patienceNote && (
          <div className="px-3.5 py-2 rounded-xl bg-[#EEF6F3] border border-[#D4E0DC] text-xs font-medium text-[#21463A] flex items-center justify-between gap-3">
            <span>{patienceNote}</span>
            <button
              type="button"
              onClick={() => setPatienceNote(null)}
              className="text-[#5C534A] hover:text-[#1E1B18] cursor-pointer p-0.5"
              aria-label="Fermer le message"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* 15 Crafted Postal Envelopes Grid — PRESERVED DESIGN */}
        <div
          className={`grid my-auto ${
            compact
              ? 'grid-cols-3 sm:grid-cols-5 gap-1.5 sm:gap-2.5'
              : 'grid-cols-3 lg:grid-cols-5 gap-1.5 sm:gap-4'
          }`}
        >
          {resolvedConfig.days.map((item) => {
            const serverMeta = dayMetaMap.get(item.day);
            const dateInfo = getPostChristmasDayDateInfo(item.day, effectiveNowMs, {
              dateIso: serverMeta?.dateIso,
              customDateLabel: item.date,
              unlockAt,
              timeZone,
            });
            const isFound = Boolean(serverMeta?.isFound);
            const isRead = isFound || readEnvelopes.includes(item.day);
            const isUnlocked =
              (serverMeta ? serverMeta.isUnlocked : dateInfo.isUnlocked) ||
              (isAdmin && adminUnlockAll);
            const isToday = serverMeta ? serverMeta.isToday : dateInfo.isToday;
            const isShaking = shakingDay === item.day;
            const dayLabel = String(item.day).padStart(2, '0');

            return (
              <div
                key={item.day}
                className={`group relative rounded-xl sm:rounded-2xl border transition-all duration-150 ${
                  isFound
                    ? 'bg-[#FFFDF4] border-[#C99A3B]/80 shadow-2xs'
                    : isRead
                    ? 'bg-[#EEF6F3]/65 border-[#D4E0DC]'
                    : isToday && isUnlocked
                    ? 'bg-white border-[#21463A] shadow-sm'
                    : isUnlocked
                    ? 'bg-[#FAF6EE]/65 border-[#D4E0DC] hover:border-[#21463A]/60 hover:bg-white'
                    : 'bg-[#FAF8F5] border-[#E5DDD0] opacity-90'
                } ${isShaking ? 'animate-advent-shake' : ''} ${
                  isUnlocked ? 'hover:-translate-y-0.5' : ''
                }`}
              >
                {/* Admin Quick Edit Pencil on Each Envelope */}
                {isAdmin && onSaveConfig && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingDay({ ...item });
                    }}
                    className={`absolute top-1 right-1 sm:top-1.5 sm:right-1.5 z-20 rounded-md sm:rounded-lg bg-white/95 hover:bg-[#21463A] text-[#5C534A] hover:text-white border border-[#D4E0DC] flex items-center justify-center transition-colors cursor-pointer shadow-2xs w-5 h-5 ${
                      compact ? 'sm:w-6 sm:h-6' : 'sm:w-7 sm:h-7'
                    }`}
                    title={`Modifier l’énigme du ${dateInfo.fullDateLabel} (Jour ${item.day})`}
                    aria-label={`Modifier le jour ${item.day}`}
                  >
                    <Edit3 className={`w-2.5 h-2.5 ${compact ? 'sm:w-3 sm:h-3' : 'sm:w-3.5 sm:h-3.5'}`} />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleEnvelopeClick(item)}
                  className={`w-full h-full text-left flex flex-col justify-between focus:outline-none focus-visible:ring-2 focus-visible:ring-[#21463A] rounded-xl sm:rounded-2xl overflow-hidden cursor-pointer min-h-[78px] ${
                    compact ? 'sm:min-h-[112px]' : 'sm:min-h-[146px]'
                  }`}
                >
                  {/* Envelope Triangular Flap SVG Header (preserved verbatim) */}
                  <div
                    className={`relative w-full shrink-0 h-8 ${
                      compact ? 'sm:h-10' : 'sm:h-12'
                    }`}
                  >
                    <svg
                      viewBox="0 0 200 48"
                      preserveAspectRatio="none"
                      className="w-full h-full block"
                      aria-hidden="true"
                    >
                      <path
                        d={isRead ? 'M0 0 L200 0 L100 18 Z' : 'M0 0 L200 0 L100 38 Z'}
                        fill={isFound ? '#FFF6DD' : isRead ? '#FFFFFF' : '#EEF6F3'}
                        opacity={isRead ? 0.9 : 0.9}
                      />
                      <path
                        d={isRead ? 'M0 0 L100 18 L200 0' : 'M0 0 L100 38 L200 0'}
                        fill="none"
                        stroke={isFound ? '#DFC27B' : '#D4E0DC'}
                        strokeWidth="1.5"
                      />
                    </svg>

                    {/* Centered Wax Seal Medallion — guaranteed crisp true circle */}
                    <span
                      className={`absolute left-1/2 -translate-x-1/2 z-10 aspect-square shrink-0 rounded-full flex items-center justify-center font-editorial font-bold leading-none tabular-nums shadow-[0_1px_2px_rgba(33,70,58,0.18)] transition-transform duration-150 group-hover:scale-105 top-1.5 w-6 h-6 min-w-[24px] min-h-[24px] text-[10px] ${
                        compact
                          ? 'sm:top-2.5 sm:w-7 sm:h-7 sm:min-w-[28px] sm:min-h-[28px] sm:text-[11px]'
                          : 'sm:top-3 sm:w-8 sm:h-8 sm:min-w-[32px] sm:min-h-[32px] sm:text-xs'
                      } ${
                        isFound
                          ? 'bg-[#C99A3B] text-white'
                          : isRead
                          ? 'bg-[#B82E3D] text-white'
                          : isUnlocked
                          ? 'bg-[#21463A] text-white'
                          : 'bg-white text-[#6E655B] border border-[#D4E0DC]'
                      }`}
                    >
                      {isFound ? (
                        <>
                          <span className="sm:hidden">{dayLabel}</span>
                          <Star
                            className={`hidden sm:block fill-white ${
                              compact ? 'w-3 h-3' : 'w-3.5 h-3.5'
                            }`}
                          />
                        </>
                      ) : isRead ? (
                        <>
                          <span className="sm:hidden">{dayLabel}</span>
                          <Check className={`hidden sm:block ${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'}`} />
                        </>
                      ) : (
                        <span>{dayLabel}</span>
                      )}
                    </span>
                  </div>

                  {/* Card Body */}
                  <div
                    className={`flex-1 flex flex-col justify-between text-center px-1.5 pt-1 pb-1.5 gap-1 ${
                      compact
                        ? 'sm:px-2 sm:pt-2 sm:pb-2 sm:gap-1.5'
                        : 'sm:px-3.5 sm:pt-2.5 sm:pb-3.5 sm:gap-2'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <p
                        className={`font-semibold text-[#6E655B] tabular-nums leading-tight text-[10px] ${
                          compact ? 'sm:text-[10px]' : 'sm:text-[11px]'
                        }`}
                      >
                        <span>{dateInfo.shortDateLabel}</span>
                        {!compact && dateInfo.specialLabel && (
                          <span className="hidden sm:inline">
                            <span className="mx-1" aria-hidden="true">·</span>
                            <span className="text-[#B82E3D]">{dateInfo.specialLabel}</span>
                          </span>
                        )}
                      </p>

                      {isFound && serverMeta?.discoveredItem ? (
                        <p
                          className={`hidden sm:block font-editorial font-bold text-[#7A5208] leading-snug line-clamp-2 ${
                            compact ? 'text-[11px]' : 'text-xs sm:text-[13px]'
                          }`}
                        >
                          {item.stampEmoji ? `${item.stampEmoji} ` : ''}
                          {serverMeta.discoveredItem.answer || item.title}
                        </p>
                      ) : isRead ? (
                        <p
                          className={`hidden sm:block font-editorial font-bold text-[#21463A] leading-snug line-clamp-2 ${
                            compact ? 'text-[11px]' : 'text-xs sm:text-[13px]'
                          }`}
                        >
                          {item.stampEmoji ? `${item.stampEmoji} ` : ''}
                          {item.title}
                        </p>
                      ) : (
                        <p
                          className={`hidden sm:block font-editorial font-bold text-[#1E1B18] leading-snug ${
                            compact ? 'text-xs' : 'text-sm'
                          }`}
                        >
                          {compact && dateInfo.specialLabel
                            ? dateInfo.specialLabel
                            : `Énigme ${item.day}`}
                        </p>
                      )}
                    </div>

                    {/* Clear Non-Color State Footer */}
                    <div
                      className={`border-t border-[#D4E0DC]/60 flex items-center justify-center gap-1 font-semibold pt-1 text-[10px] ${
                        compact ? 'sm:pt-1 sm:text-[10px]' : 'sm:pt-1.5 sm:text-[11px]'
                      }`}
                    >
                      {isFound ? (
                        <span className="text-[#9C6F16] inline-flex items-center gap-1">
                          <Star className="w-2.5 h-2.5 sm:w-3 sm:h-3 fill-[#E8B949] shrink-0" />
                          <span>Trouvé</span>
                        </span>
                      ) : isRead ? (
                        <span className="text-[#B82E3D] inline-flex items-center gap-1">
                          <MailOpen className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
                          <span>Relire</span>
                        </span>
                      ) : isToday && isUnlocked ? (
                        <span className="text-[#21463A] inline-flex items-center gap-1">
                          <Sparkles className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
                          <span className="sm:hidden">Ouvrir</span>
                          <span className="hidden sm:inline">
                            {compact ? 'Ouvrir' : 'Énigme du jour'}
                          </span>
                        </span>
                      ) : isUnlocked ? (
                        <span className="text-[#21463A] inline-flex items-center gap-1">
                          <Gift className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
                          <span>Ouvrir</span>
                        </span>
                      ) : (
                        <span className="text-[#7B7268] inline-flex items-center gap-1 tabular-nums">
                          <Lock className="w-2.5 h-2.5 shrink-0" />
                          <span>
                            {dateInfo.shortDateLabel}
                            <span className="hidden sm:inline"> · {dateInfo.unlockTimeLabel}</span>
                          </span>
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              </div>
            );
          })}
        </div>

        {/* 3 Reward Chests Bar (5, 10, 15 discoveries) */}
        <div
          className={`pt-3 border-t border-[#D4E0DC]/70 grid grid-cols-3 ${
            compact ? 'gap-2' : 'gap-2.5 sm:gap-4'
          }`}
        >
          {chests.map((chest) => {
            const isReady = chest.status === 'ready';
            const isUnlocked = chest.status === 'unlocked';
            const isOpening = openingChestTier === chest.found;

            return (
              <button
                key={chest.found}
                type="button"
                disabled={isOpening}
                onClick={() => void handleChestClick(chest)}
                className={`group rounded-2xl border px-2.5 py-2 sm:px-3.5 sm:py-2.5 flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-1.5 sm:gap-3 text-center sm:text-left transition-all cursor-pointer ${
                  isReady
                    ? 'bg-gradient-to-br from-[#FFF8E6] to-[#FDEEC8] border-[#C99A3B] shadow-sm hover:-translate-y-0.5'
                    : isUnlocked
                    ? 'bg-[#EEF6F3] border-[#21463A]/40 hover:bg-white'
                    : 'bg-white/75 border-[#E5DDD0] hover:border-[#D4E0DC]'
                }`}
              >
                <TreasureChestSvg
                  status={chest.status}
                  className={compact ? 'w-8 h-7 shrink-0' : 'w-10 h-9 shrink-0'}
                />
                <div className="min-w-0 space-y-0.5">
                  <p className="text-[11px] sm:text-xs font-bold text-[#1E1B18] tabular-nums leading-tight">
                    Coffre · {chest.found} trésors
                  </p>
                  {isOpening ? (
                    <p className="text-[10px] sm:text-[11px] font-semibold text-[#B82E3D] inline-flex items-center gap-1">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span>Ouverture…</span>
                    </p>
                  ) : isReady ? (
                    <p className="text-[10px] sm:text-[11px] font-bold text-[#B82E3D]">
                      Prêt ! Ouvrir le coffre
                    </p>
                  ) : isUnlocked ? (
                    <p className="text-[10px] sm:text-[11px] font-mono font-bold text-[#21463A] truncate">
                      {chest.promoCode} (−{chest.percentOff}%)
                    </p>
                  ) : (
                    <p className="text-[10px] sm:text-[11px] text-[#6E655B] tabular-nums">
                      Encore {chest.remainingToUnlock} à trouver
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ENIGMA REVEAL MODAL (UNFOLDED STATIONERY LETTER) */}
      {activeDayModal && activeDayDateInfo && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[70] bg-[#1E1B18]/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setActiveDayModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white border border-[#D4E0DC] rounded-3xl shadow-2xl overflow-hidden my-auto"
          >
            <div className="h-1.5 w-full bg-[#21463A]" aria-hidden="true" />
            <div className="p-6 sm:p-7 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#B82E3D] tabular-nums">
                    Jour {String(activeDayModal.day).padStart(2, '0')} / {totalDays}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{activeDayDateInfo.fullDateLabel}</span>
                    {activeDayModal.categoryLabel && (
                      <>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="text-[#21463A]">{activeDayModal.categoryLabel}</span>
                      </>
                    )}
                  </p>
                  <h3 className="font-editorial text-xl sm:text-2xl font-bold text-[#21463A] leading-snug">
                    {activeDayModal.stampEmoji ? `${activeDayModal.stampEmoji} ` : ''}
                    {activeDayModal.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveDayModal(null)}
                  className="p-1.5 rounded-lg text-[#6E655B] hover:text-[#1E1B18] hover:bg-[#FAF7F2] cursor-pointer"
                  aria-label="Fermer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {activeDayModal.imageUrl && !brokenModalImage && (
                <div className="rounded-2xl overflow-hidden border border-[#D4E0DC] bg-[#FAF7F2]">
                  <img
                    src={activeDayModal.imageUrl}
                    alt={activeDayModal.title}
                    referrerPolicy="no-referrer"
                    onError={() => setBrokenModalImage(true)}
                    className="w-full max-h-60 object-cover"
                  />
                </div>
              )}

              {/* Riddle text */}
              <div className="p-4 rounded-2xl bg-[#FAF6EE]/80 border border-[#E5DDD0]">
                <p className="text-sm sm:text-[15px] text-[#37322D] leading-relaxed whitespace-pre-line">
                  {activeDayModal.message}
                </p>
              </div>

              {/* Discovered Treasure Stamp Banner OR On-Demand Additional Hint */}
              {activeDayServerMeta?.isFound && activeDayServerMeta.discoveredItem ? (
                <div className="p-3.5 rounded-2xl bg-[#FFFDF4] border-2 border-[#C99A3B]/75 flex items-center gap-3.5">
                  <div className="w-14 h-14 rounded-xl overflow-hidden bg-[#FAF6EE] border border-[#E5DDD0] shrink-0 flex items-center justify-center">
                    {activeDayServerMeta.discoveredItem.imageUrl ? (
                      <img
                        src={activeDayServerMeta.discoveredItem.imageUrl}
                        alt={activeDayServerMeta.discoveredItem.productName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Star className="w-6 h-6 text-[#C99A3B] fill-[#F5C542]" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-[11px] font-bold text-[#9C6F16] inline-flex items-center gap-1">
                      <Star className="w-3 h-3 fill-[#F5C542]" />
                      <span>Trésor retrouvé dans la boutique !</span>
                    </p>
                    <p className="font-editorial text-sm font-bold text-[#21463A] truncate">
                      {activeDayServerMeta.discoveredItem.answer ||
                        activeDayServerMeta.discoveredItem.productName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleOpenDiscoveredProduct(activeDayServerMeta.discoveredItem!)
                    }
                    className="px-3 py-1.5 rounded-xl bg-[#21463A] hover:bg-[#19362C] text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Voir la fiche
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <p className="text-xs text-[#5C534A] leading-relaxed">
                    Retrouve la fiche produit correspondante dans la boutique et clique sur sa{' '}
                    <strong className="text-[#9C6F16]">petite étoile dorée</strong> dans la galerie d’images.
                  </p>

                  {activeDayServerMeta?.hintUnlocked && activeDayServerMeta.hint ? (
                    <div className="p-3.5 rounded-2xl bg-[#EEF6F3] border border-[#D4E0DC] space-y-1">
                      <p className="text-[11px] font-bold text-[#21463A] inline-flex items-center gap-1.5">
                        <HelpCircle className="w-3.5 h-3.5 text-[#C99A3B]" />
                        <span>Indice supplémentaire</span>
                      </p>
                      <p className="text-xs sm:text-sm text-[#37322D] leading-relaxed">
                        {activeDayServerMeta.hint}
                      </p>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={hintLoadingDay === activeDayModal.day}
                      onClick={() => void handleRevealHint(activeDayModal.day)}
                      className="px-3.5 py-2 rounded-xl border border-[#D4E0DC] bg-[#FAF6EE] hover:bg-[#EEF6F3] text-[#21463A] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 transition-colors"
                    >
                      {hintLoadingDay === activeDayModal.day ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <HelpCircle className="w-3.5 h-3.5 text-[#C99A3B]" />
                      )}
                      <span>Besoin d’un coup de pouce ? Révéler l’indice</span>
                    </button>
                  )}

                  {hintError && (
                    <p className="text-xs text-rose-700 font-medium">{hintError}</p>
                  )}
                </div>
              )}

              {activeDayModal.promoCode && (
                <div className="p-4 rounded-2xl bg-[#EEF6F3] border border-[#D4E0DC] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold text-[#5C534A]">
                      Code surprise du jour
                    </p>
                    <p className="font-mono text-base font-bold tracking-wider text-[#21463A]">
                      {activeDayModal.promoCode}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyPromo(activeDayModal.promoCode!)}
                    className="px-3.5 py-2 rounded-xl bg-[#21463A] hover:bg-[#19362C] text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    {copiedPromo ? (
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
                </div>
              )}

              <div className="pt-2 border-t border-[#EFEAE1] flex flex-wrap items-center justify-between gap-2.5">
                {isAdmin && onSaveConfig ? (
                  <button
                    type="button"
                    onClick={() => setEditingDay({ ...activeDayModal })}
                    className="px-3 py-2 rounded-xl border border-[#D4E0DC] bg-white hover:bg-[#EEF6F3] text-[#21463A] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Modifier cette énigme</span>
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2 ml-auto">
                  {activeDayModal.ctaUrl &&
                    /^(?:\/|https?:\/\/)/i.test(activeDayModal.ctaUrl.trim()) && (
                      <a
                        href={activeDayModal.ctaUrl.trim()}
                        target={activeDayModal.ctaUrl.trim().startsWith('http') ? '_blank' : undefined}
                        rel={
                          activeDayModal.ctaUrl.trim().startsWith('http')
                            ? 'noopener noreferrer'
                            : undefined
                        }
                        onClick={(e) => handleCtaClick(e, activeDayModal.ctaUrl!)}
                        className="px-4 py-2 rounded-xl bg-[#B82E3D] hover:bg-[#9C2331] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <span>{activeDayModal.ctaLabel || 'Explorer la boutique'}</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  <button
                    type="button"
                    onClick={() => setActiveDayModal(null)}
                    className="px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#19362C] text-white text-xs font-semibold cursor-pointer"
                  >
                    Fermer
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIRTUAL COLLECTION MODAL */}
      <TreasureHuntCollectionModal
        open={collectionOpen}
        huntTitle={resolvedConfig.title || DEFAULT_POST_CHRISTMAS_CONFIG.title || 'Chasse aux trésors'}
        days={resolvedConfig.days}
        playerState={playerState}
        onClose={() => setCollectionOpen(false)}
        onOpenProduct={handleOpenDiscoveredProduct}
        onOpenDay={(d) => handleEnvelopeClick(d)}
      />

      {/* CHEST REWARD CELEBRATION MODAL */}
      <TreasureHuntChestModal
        chest={activeChestModal?.chest || null}
        newlyUnlocked={Boolean(activeChestModal?.newlyUnlocked)}
        onClose={() => setActiveChestModal(null)}
        onGoToShop={() => onNavigateInternal?.('/boutique')}
      />

      {/* ADMIN FULL REUSABLE MANAGEMENT MODAL */}
      {isAdmin && onSaveConfig && (
        <TreasureHuntAdminModal
          open={adminModalOpen}
          publicConfig={resolvedConfig}
          catalogProducts={catalogProducts}
          onClose={() => setAdminModalOpen(false)}
          onSavePublicConfig={onSaveConfig}
          onAdminSaved={() => void loadPlayerState()}
        />
      )}

      {/* ADMIN INLINE EDITOR MODAL: SINGLE ENVELOPE TEXT */}
      {isAdmin && editingDay && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[75] bg-[#1E1B18]/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => {
            if (!savingEdit) setEditingDay(null);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-white border border-[#D4E0DC] rounded-2xl shadow-2xl overflow-hidden my-auto"
          >
            <div className="px-5 py-4 border-b border-[#EFEAE1] bg-[#FAF7F2] flex items-center justify-between gap-3">
              <div>
                <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">
                  Modifier l’énigme n° {editingDay.day} ·{' '}
                  {editingDay.date ||
                    getPostChristmasDayDateInfo(editingDay.day, effectiveNowMs, {
                      dateIso: dayMetaMap.get(editingDay.day)?.dateIso,
                      unlockAt,
                      timeZone,
                    }).fullDateLabel}
                </h3>
                <p className="text-xs text-[#5C534A]">
                  Pour modifier le produit cible secret ou l’indice serveur, utilise « Chasse & JSON ».
                </p>
              </div>
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => setEditingDay(null)}
                className="p-1.5 text-[#6E655B] hover:text-[#1E1B18] cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveDayEdit}
              className="p-5 space-y-4 max-h-[80vh] overflow-y-auto"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-xs font-bold text-[#1E1B18]">
                    Titre de l’énigme
                  </label>
                  <input
                    type="text"
                    value={editingDay.title}
                    onChange={(e) =>
                      setEditingDay((p) => (p ? { ...p, title: e.target.value } : p))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#D6CEC2] rounded-xl bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#1E1B18]">
                    Catégorie
                  </label>
                  <input
                    type="text"
                    value={editingDay.categoryLabel || ''}
                    onChange={(e) =>
                      setEditingDay((p) => (p ? { ...p, categoryLabel: e.target.value } : p))
                    }
                    placeholder="Énigme de Valbrume"
                    className="w-full px-3 py-2 text-sm border border-[#D6CEC2] rounded-xl bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#1E1B18]">
                  Tampon / icône de l’enveloppe
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {STAMP_EMOJI_PICKS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() =>
                        setEditingDay((p) => (p ? { ...p, stampEmoji: em } : p))
                      }
                      className={`w-8 h-8 rounded-lg border text-sm flex items-center justify-center cursor-pointer ${
                        editingDay.stampEmoji === em
                          ? 'border-[#21463A] bg-[#EEF6F3]'
                          : 'border-[#E5DDD0] bg-white hover:bg-[#FAF7F2]'
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#1E1B18]">
                  Texte de l’énigme
                </label>
                <textarea
                  rows={4}
                  value={editingDay.message}
                  onChange={(e) =>
                    setEditingDay((p) => (p ? { ...p, message: e.target.value } : p))
                  }
                  className="w-full px-3 py-2 text-sm border border-[#D6CEC2] rounded-xl bg-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#1E1B18]">
                    Texte du bouton
                  </label>
                  <input
                    type="text"
                    value={editingDay.ctaLabel || ''}
                    onChange={(e) =>
                      setEditingDay((p) => (p ? { ...p, ctaLabel: e.target.value } : p))
                    }
                    placeholder="Explorer la boutique"
                    className="w-full px-3 py-2 text-sm border border-[#D6CEC2] rounded-xl bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#1E1B18]">
                    Lien du bouton
                  </label>
                  <input
                    type="text"
                    value={editingDay.ctaUrl || ''}
                    onChange={(e) =>
                      setEditingDay((p) => (p ? { ...p, ctaUrl: e.target.value } : p))
                    }
                    placeholder="/boutique"
                    className="w-full px-3 py-2 text-sm border border-[#D6CEC2] rounded-xl bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#1E1B18]">
                  Photo / illustration (facultatif)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={editingDay.imageUrl || ''}
                    onChange={(e) =>
                      setEditingDay((p) => (p ? { ...p, imageUrl: e.target.value } : p))
                    }
                    placeholder="https://... ou importer une image"
                    className="flex-1 min-w-[200px] px-3 py-2 text-xs border border-[#D6CEC2] rounded-xl bg-white"
                  />
                  <label className="px-3 py-2 rounded-xl border border-[#D4E0DC] bg-[#EEF6F3] hover:bg-white text-[#21463A] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5">
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>{uploadingImg ? 'Import...' : 'Importer'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImageFileUpload(e.target.files?.[0] || null)}
                    />
                  </label>
                  {editingDay.imageUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditingDay((p) => (p ? { ...p, imageUrl: '' } : p))
                      }
                      className="px-2.5 py-2 rounded-xl border border-rose-200 text-rose-700 text-xs font-semibold cursor-pointer"
                    >
                      Retirer
                    </button>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-[#EFEAE1] flex justify-end gap-2">
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={() => setEditingDay(null)}
                  className="px-4 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs font-semibold text-[#37322D] cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#19362C] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingEdit ? 'Enregistrement...' : 'Enregistrer ce jour'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADMIN INLINE EDITOR MODAL: HEADER */}
      {isAdmin && editingHeader && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[75] bg-[#1E1B18]/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => {
            if (!savingEdit) setEditingHeader(false);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white border border-[#D4E0DC] rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#EFEAE1] bg-[#FAF7F2] flex items-center justify-between gap-3">
              <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">
                Modifier l’en-tête de la chasse aux trésors
              </h3>
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => setEditingHeader(false)}
                className="p-1.5 text-[#6E655B] hover:text-[#1E1B18] cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveHeaderEdit} className="p-5 space-y-4">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#1E1B18]">Surtitre</label>
                <input
                  type="text"
                  value={headerDraft.kicker}
                  onChange={(e) => setHeaderDraft((p) => ({ ...p, kicker: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEC2] rounded-xl bg-white"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#1E1B18]">Titre</label>
                <input
                  type="text"
                  value={headerDraft.title}
                  onChange={(e) => setHeaderDraft((p) => ({ ...p, title: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEC2] rounded-xl bg-white"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#1E1B18]">Présentation</label>
                <textarea
                  rows={4}
                  value={headerDraft.subtitle}
                  onChange={(e) => setHeaderDraft((p) => ({ ...p, subtitle: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEC2] rounded-xl bg-white"
                />
              </div>
              <div className="pt-3 border-t border-[#EFEAE1] flex justify-end gap-2">
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={() => setEditingHeader(false)}
                  className="px-4 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs font-semibold text-[#37322D] cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#19362C] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingEdit ? 'Enregistrement...' : 'Enregistrer'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
