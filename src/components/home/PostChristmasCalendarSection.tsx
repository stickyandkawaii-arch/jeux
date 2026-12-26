import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Check,
  Edit3,
  ImagePlus,
  Lock,
  MailOpen,
  RotateCcw,
  Save,
  Settings,
  Sparkles,
  Stamp,
  Unlock,
  X,
} from 'lucide-react';
import {
  CachetsProgressState,
  PostChristmasCalendarConfig,
  PostChristmasDayItem,
  ShopProduct,
} from '../../types';
import {
  DEFAULT_POST_CHRISTMAS_CONFIG,
  formatUnlockTimeFr,
  getPostChristmasDayDateInfo,
  getPostChristmasNowDateKey,
  normalizePostChristmasConfig,
} from '../../data/defaultPostChristmasDays';
import { auth } from '../../firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { compressImageFileToDataUrl } from '../../utils/imageUpload';
import { triggerAdventSnowBurst, triggerMysteryWordConfetti } from '../../utils/confetti';
import { useSiteTheme } from '../../utils/siteTheme';
import { CandyCaneRibbonTrim, HollySprigCorner } from '../common/ChristmasThemeDecor';
import {
  getTreasureHuntAdminPreviewPreference,
  rememberTreasureHuntReturnPath,
  setTreasureHuntAdminPreviewFlag,
} from '../../utils/treasureHuntService';
import {
  CachetsProgressMode,
  clearLocalCachetsProgress,
  fetchServerCachetsProgress,
  loadLocalCachetsProgress,
  loadSessionOpenDay,
  mergeCachetsProgress,
  resetServerCachetsProgress,
  saveLocalCachetsProgress,
  saveServerCachetsProgress,
  saveSessionOpenDay,
} from '../../utils/cachetsChallengeUtils';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
const CachetsChallengePlayer = lazyWithRetry(() =>
  import('./CachetsChallengePlayer').then((m) => ({ default: m.CachetsChallengePlayer }))
);
const CachetsRegistryModal = lazyWithRetry(() =>
  import('./CachetsRegistryModal').then((m) => ({ default: m.CachetsRegistryModal }))
);
const TreasureHuntAdminModal = lazyWithRetry(() =>
  import('./TreasureHuntAdminModal').then((m) => ({ default: m.TreasureHuntAdminModal }))
);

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
  '✉️',
  '🔑',
  '❄️',
  '📖',
  '⚖️',
  '🕰️',
  '📅',
  '🔍',
  '🧭',
  '🧩',
  '🗄️',
  '🔢',
  '🗺️',
  '🔐',
  '🏛️',
  '✨',
];

export const PostChristmasCalendarSection: React.FC<
  PostChristmasCalendarSectionProps
> = ({
  config,
  isAdmin = false,
  compact = false,
  nowMs = Date.now(),
  catalogProducts = [],
  onSaveConfig,
  onNavigateInternal,
}) => {
  const siteTheme = useSiteTheme();
  const isNoel = siteTheme === 'noel';
  const isHiver = siteTheme === 'hiver';
  const resolvedConfig = useMemo(() => normalizePostChristmasConfig(config), [config]);

  const calendarId =
    resolvedConfig.id ||
    DEFAULT_POST_CHRISTMAS_CONFIG.id ||
    'valbrume-registre-hiver-2026-2027';
  const customVisitorStorageKey = resolvedConfig.rules?.progressStorageKey;
  const unlockAt =
    resolvedConfig.rules?.dailyUnlockAt || resolvedConfig.unlockAt || '00:00';
  const allowCatchUp = resolvedConfig.rules?.catchUp !== false;
  const closeDate = resolvedConfig.rules?.closeDate ?? null;
  const timeZone = resolvedConfig.timezone || 'Europe/Paris';

  // Admin toggle: Test (all envelopes unlocked) vs Visiteur (Paris midnight locking)
  const [adminUnlockAll, setAdminUnlockAll] = useState<boolean>(() => {
    if (!isAdmin) return false;
    const pref = getTreasureHuntAdminPreviewPreference();
    return pref !== null ? pref : true;
  });

  const activeMode: CachetsProgressMode =
    isAdmin && adminUnlockAll ? 'test' : 'visitor';

  useEffect(() => {
    if (isAdmin) {
      setTreasureHuntAdminPreviewFlag(adminUnlockAll);
    } else {
      setTreasureHuntAdminPreviewFlag(false);
    }
  }, [isAdmin, adminUnlockAll]);

  const [isSignedIn, setIsSignedIn] = useState<boolean>(() =>
    Boolean(auth.currentUser)
  );
  const [serverNowMs, setServerNowMs] = useState<number | null>(null);
  const effectiveNowMs = serverNowMs || nowMs;
  const todayParisDateKey = useMemo(
    () => getPostChristmasNowDateKey(effectiveNowMs, timeZone),
    [effectiveNowMs, timeZone]
  );

  // Separate Visitor vs Admin-Test progression state
  const [progress, setProgress] = useState<CachetsProgressState>(() =>
    loadLocalCachetsProgress(calendarId, activeMode, customVisitorStorageKey)
  );

  // Reload persistence for active open envelope
  const [activeDayModal, setActiveDayModal] =
    useState<PostChristmasDayItem | null>(() => {
      const savedDay = loadSessionOpenDay(calendarId, activeMode);
      if (!savedDay) return null;
      return resolvedConfig.days.find((d) => d.day === savedDay) || null;
    });

  const [shakingDay, setShakingDay] = useState<number | null>(null);
  const [patienceNote, setPatienceNote] = useState<string | null>(null);
  const [registryOpen, setRegistryOpen] = useState(false);

  // Visitor reset confirmation modal (never use window.confirm)
  const [confirmVisitorResetOpen, setConfirmVisitorResetOpen] = useState(false);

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

  // Load & merge local + server progress whenever mode / calendarId / auth changes
  const syncProgress = useCallback(
    async (mode: CachetsProgressMode) => {
      const local = loadLocalCachetsProgress(
        calendarId,
        mode,
        customVisitorStorageKey
      );
      setProgress(local);

      const { progress: serverProg, serverNowMs: srvNow } =
        await fetchServerCachetsProgress(calendarId, mode);
      if (srvNow) setServerNowMs(srvNow);
      if (serverProg) {
        const merged = mergeCachetsProgress(local, serverProg);
        saveLocalCachetsProgress(merged, mode, customVisitorStorageKey);
        setProgress(merged);
      }
    },
    [calendarId, customVisitorStorageKey]
  );

  useEffect(() => {
    void syncProgress(activeMode);
  }, [activeMode, syncProgress]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setIsSignedIn(Boolean(user));
      void syncProgress(activeMode);
    });
    return () => unsub();
  }, [activeMode, syncProgress]);

  // Restore session open day after switching mode (if allowed in current mode)
  useEffect(() => {
    const savedDay = loadSessionOpenDay(calendarId, activeMode);
    if (!savedDay) {
      setActiveDayModal(null);
      return;
    }
    const foundItem = resolvedConfig.days.find((d) => d.day === savedDay);
    if (!foundItem) {
      setActiveDayModal(null);
      return;
    }
    if (activeMode === 'test') {
      setActiveDayModal(foundItem);
      return;
    }
    const info = getPostChristmasDayDateInfo(foundItem.day, effectiveNowMs, {
      dateIso: foundItem.dateISO,
      customDateLabel: foundItem.date,
      unlockAt,
      timeZone,
      catchUp: allowCatchUp,
      closeDate,
    });
    setActiveDayModal(info.isUnlocked ? foundItem : null);
  }, [
    activeMode,
    calendarId,
    resolvedConfig.days,
    effectiveNowMs,
    unlockAt,
    timeZone,
    allowCatchUp,
    closeDate,
  ]);

  // Keep activeDayModal synced if config days update
  useEffect(() => {
    if (!activeDayModal) return;
    const latest = resolvedConfig.days.find((d) => d.day === activeDayModal.day);
    if (latest) setActiveDayModal(latest);
  }, [resolvedConfig.days, activeDayModal]);

  useEffect(() => {
    setHeaderDraft({
      kicker: resolvedConfig.kicker || '',
      title: resolvedConfig.title || '',
      subtitle: resolvedConfig.subtitle || '',
    });
  }, [resolvedConfig.kicker, resolvedConfig.title, resolvedConfig.subtitle]);

  useEffect(() => {
    setBrokenModalImage(false);
  }, [activeDayModal?.day, activeDayModal?.imageUrl]);

  const commitProgress = useCallback(
    (updater: (prev: CachetsProgressState) => CachetsProgressState) => {
      setProgress((prev) => {
        const next = updater(prev);
        saveLocalCachetsProgress(next, activeMode, customVisitorStorageKey);
        void saveServerCachetsProgress(next, activeMode);
        return next;
      });
    },
    [activeMode, customVisitorStorageKey]
  );

  const dayDateInfos = useMemo(() => {
    const map = new Map<number, ReturnType<typeof getPostChristmasDayDateInfo>>();
    resolvedConfig.days.forEach((item) => {
      map.set(
        item.day,
        getPostChristmasDayDateInfo(item.day, effectiveNowMs, {
          dateIso: item.dateISO,
          customDateLabel: item.date,
          unlockAt,
          timeZone,
          catchUp: allowCatchUp,
          closeDate,
        })
      );
    });
    return map;
  }, [
    resolvedConfig.days,
    effectiveNowMs,
    unlockAt,
    timeZone,
    allowCatchUp,
    closeDate,
  ]);

  const unlockedDaysSet = useMemo(() => {
    const set = new Set<number>();
    resolvedConfig.days.forEach((item) => {
      const info = dayDateInfos.get(item.day);
      if (activeMode === 'test' || info?.isUnlocked) {
        set.add(item.day);
      }
    });
    return set;
  }, [resolvedConfig.days, dayDateInfos, activeMode]);

  const totalDays = resolvedConfig.collection?.total || resolvedConfig.days.length || 15;
  const solvedCount = Object.keys(progress.solvedDays || {}).length;
  const progressPct = Math.min(
    100,
    Math.round((solvedCount / Math.max(1, totalDays)) * 100)
  );
  const milestones = resolvedConfig.collection?.milestones || [];

  const handleOpenDayModal = (item: PostChristmasDayItem) => {
    const dateInfo = dayDateInfos.get(item.day);
    const canOpen = activeMode === 'test' || Boolean(dateInfo?.isUnlocked);

    if (!canOpen) {
      setShakingDay(item.day);
      setPatienceNote(
        dateInfo?.isClosed
          ? 'Ce calendrier d’hiver est désormais clôturé.'
          : `Patience ! Le courrier n° ${item.day} s’ouvrira le ${
              dateInfo?.fullDateLabel || item.date
            } à ${formatUnlockTimeFr(unlockAt)}.`
      );
      window.setTimeout(() => setShakingDay(null), 520);
      return;
    }

    setPatienceNote(null);
    saveSessionOpenDay(calendarId, activeMode, item.day);

    // Opening changes "Disponible" -> "En cours", NEVER awards a stamp!
    if (!progress.openedDays.includes(item.day)) {
      commitProgress((prev) => ({
        ...prev,
        openedDays: Array.from(new Set([...prev.openedDays, item.day])).sort(
          (a, b) => a - b
        ),
        updatedAt: Date.now(),
      }));
      try {
        triggerAdventSnowBurst();
      } catch {
        // ignore animation error
      }
    }

    setActiveDayModal(item);
  };

  const handleCloseDayModal = () => {
    saveSessionOpenDay(calendarId, activeMode, null);
    setActiveDayModal(null);
  };

  const handleUseHint = (day: number) => {
    if (progress.hintsUsed.includes(day)) return;
    commitProgress((prev) => ({
      ...prev,
      hintsUsed: Array.from(new Set([...prev.hintsUsed, day])).sort((a, b) => a - b),
      updatedAt: Date.now(),
    }));
  };

  const handleDraftChange = (day: number, draft: unknown) => {
    commitProgress((prev) => ({
      ...prev,
      drafts: { ...(prev.drafts || {}), [String(day)]: draft },
      updatedAt: Date.now(),
    }));
  };

  const handleDaySolved = (day: number, stampId: string, finalAnswer: unknown) => {
    // Strictly idempotent: solving again never adds a second stamp
    const alreadySolved = Boolean(progress.solvedDays?.[String(day)]);
    if (!alreadySolved) {
      commitProgress((prev) => {
        if (prev.solvedDays?.[String(day)]) return prev;
        return {
          ...prev,
          openedDays: Array.from(new Set([...prev.openedDays, day])).sort(
            (a, b) => a - b
          ),
          solvedDays: {
            ...prev.solvedDays,
            [String(day)]: {
              day,
              stampId,
              solvedAt: Date.now(),
            },
          },
          drafts: { ...(prev.drafts || {}), [String(day)]: finalAnswer },
          updatedAt: Date.now(),
        };
      });
      try {
        triggerMysteryWordConfetti();
        triggerAdventSnowBurst();
      } catch {
        // ignore animation error
      }
    }
  };

  const handleMarkMilestoneRead = useCallback(
    (count: number) => {
      commitProgress((prev) => {
        if (prev.milestonesRead.includes(count)) return prev;
        return {
          ...prev,
          milestonesRead: Array.from(new Set([...prev.milestonesRead, count])).sort(
            (a, b) => a - b
          ),
          updatedAt: Date.now(),
        };
      });
    },
    [commitProgress]
  );

  const handleSolveFinale = () => {
    if (progress.finaleSolved) return;
    commitProgress((prev) => ({
      ...prev,
      finaleSolved: true,
      finaleSolvedAt: prev.finaleSolvedAt || Date.now(),
      updatedAt: Date.now(),
    }));
    try {
      triggerMysteryWordConfetti();
      triggerAdventSnowBurst();
    } catch {
      // ignore
    }
  };

  const handleResetMode = async (modeToReset: CachetsProgressMode) => {
    const empty = clearLocalCachetsProgress(
      calendarId,
      modeToReset,
      customVisitorStorageKey
    );
    await resetServerCachetsProgress(calendarId, modeToReset);
    if (modeToReset === activeMode) {
      setProgress(empty);
      setActiveDayModal(null);
      saveSessionOpenDay(calendarId, modeToReset, null);
    }
    setPatienceNote(
      modeToReset === 'test'
        ? 'Progression du mode Test réinitialisée à 0/15 (la progression Visiteur est intacte).'
        : 'Progression Visiteur réinitialisée à 0/15.'
    );
  };

  const handleCtaNavigate = (rawUrl: string) => {
    const trimmed = rawUrl.trim();
    if (!trimmed) return;
    if (trimmed.startsWith('/') && onNavigateInternal) {
      rememberTreasureHuntReturnPath();
      handleCloseDayModal();
      onNavigateInternal(trimmed);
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
              title: editingDay.title.trim() || `Défi n° ${editingDay.day}`,
              date: editingDay.date?.trim() || d.date,
              categoryLabel: editingDay.categoryLabel?.trim() || '',
              ctaLabel: editingDay.ctaLabel?.trim() || '',
              ctaUrl: editingDay.ctaUrl?.trim() || '',
              imageUrl: editingDay.imageUrl?.trim() || '',
              stampEmoji: editingDay.stampEmoji?.trim() || editingDay.stamp?.emoji || '✉️',
              stamp: editingDay.stamp
                ? {
                    ...editingDay.stamp,
                    emoji:
                      editingDay.stampEmoji?.trim() || editingDay.stamp.emoji || '✉️',
                  }
                : undefined,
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

  const activeDayDateInfo = activeDayModal
    ? dayDateInfos.get(activeDayModal.day) ||
      getPostChristmasDayDateInfo(activeDayModal.day, effectiveNowMs, {
        dateIso: activeDayModal.dateISO,
        customDateLabel: activeDayModal.date,
        unlockAt,
        timeZone,
        catchUp: allowCatchUp,
        closeDate,
      })
    : null;

  const headerParagraphs = useMemo(() => {
    const raw = (resolvedConfig.subtitle || '').trim();
    if (!raw) return [];
    return raw
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean);
  }, [resolvedConfig.subtitle]);

  return (
    <section
      aria-label={resolvedConfig.title || '15 jours de jeux à Valbrume'}
      className={`relative h-full rounded-[26px] shadow-sm overflow-hidden flex flex-col ${
        isNoel
          ? 'bg-gradient-to-b from-[#FFFDF9] via-[#FDF5E7] to-[#F8ECE1] border-2 border-[#C99A3B]/60'
          : isHiver
          ? 'bg-gradient-to-b from-[#FFFFFF] via-[#F2F9FD] to-[#E9F3FA] border border-[#BFD6E8]'
          : 'bg-gradient-to-b from-[#FFFFFF] via-[#FAF6FE] to-[#F2E9FB] border border-[#DACAEF]'
      }`}
    >
      <CandyCaneRibbonTrim className="shrink-0" />
      {isNoel && <HollySprigCorner className="top-3 right-2.5 opacity-85" />}

      <div
        className={`flex-1 flex flex-col justify-between ${
          compact ? 'p-4 sm:p-5 lg:p-6 space-y-4' : 'p-5 sm:p-8 lg:p-9 space-y-6'
        }`}
      >
        {/* Editorial Header */}
        <div
          className={`flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#D4E0DC]/70 ${
            compact ? 'pb-3.5' : 'pb-5'
          }`}
        >
          <div className="space-y-1.5 max-w-2xl min-w-0">
            <h2
              className={`font-editorial font-bold text-[#21463A] leading-tight text-balance ${
                compact ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'
              }`}
            >
              {resolvedConfig.title || DEFAULT_POST_CHRISTMAS_CONFIG.title}
            </h2>
            <p className="text-xs sm:text-[13px] font-semibold tracking-wide text-[#B82E3D]">
              {resolvedConfig.kicker || DEFAULT_POST_CHRISTMAS_CONFIG.kicker}
            </p>
            {headerParagraphs.length > 0 && (
              <div
                className={`pt-1 space-y-2 text-[#5C534A] leading-relaxed ${
                  compact ? 'text-xs sm:text-[13px]' : 'text-[13px] sm:text-sm'
                }`}
              >
                {headerParagraphs.map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col items-stretch sm:items-end gap-2 shrink-0">
            {/* Counter "Cachets retrouvés" + Button "Ma collection de cachets" */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className={compact ? 'w-36 sm:w-40 space-y-1' : 'w-44 sm:w-48 space-y-1.5'}>
                <div className="flex items-center justify-between text-[11px] sm:text-xs font-semibold text-[#37322D] tabular-nums">
                  <span>
                    {resolvedConfig.collection?.counterLabel || 'Cachets retrouvés'}
                  </span>
                  <span>
                    <strong className="text-[#21463A]">{solvedCount}</strong> / {totalDays}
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
                onClick={() => setRegistryOpen(true)}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#C99A3B]/75 bg-[#FFFDF7] hover:bg-[#FFF6DE] text-[#7A5208] text-[11px] sm:text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shadow-2xs transition-colors"
                title="Ouvrir ma collection de cachets"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#C99A3B]" />
                <span>{resolvedConfig.collection?.title || 'Ma collection de cachets'}</span>
                <span className="tabular-nums font-bold">
                  ({solvedCount}/{totalDays})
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
                    title="Ouvrir toutes les enveloppes sans modifier la progression Visiteur"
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
                    title="Afficher le verrouillage réel à minuit heure de Paris"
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
                      title="Modifier l’en-tête"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>En-tête</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setAdminModalOpen(true)}
                      className="px-2 py-1 rounded-lg border border-[#C99A3B]/60 bg-[#FFFDF6] hover:bg-[#FFF6DE] text-[#7A5208] text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                      title="Réglages du registre, des jours et Import / Export JSON"
                    >
                      <Settings className="w-3 h-3" />
                      <span>Registre & JSON</span>
                    </button>
                  </>
                )}

                {activeMode === 'test' ? (
                  <button
                    type="button"
                    onClick={() => void handleResetMode('test')}
                    className="px-2 py-1 rounded-lg border border-[#D4E0DC] bg-white hover:bg-[#FAF7F2] text-[#5C534A] text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                    title="Réinitialiser la progression Test uniquement"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset Test</span>
                  </button>
                ) : (
                  (solvedCount > 0 || progress.openedDays.length > 0) && (
                    <button
                      type="button"
                      onClick={() => setConfirmVisitorResetOpen(true)}
                      className="px-2 py-1 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                      title="Réinitialiser la progression Visiteur (avec confirmation)"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset Visiteur</span>
                    </button>
                  )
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

        {/* 15 Postal Envelopes Grid */}
        <div
          className={`grid my-auto ${
            compact
              ? 'grid-cols-3 sm:grid-cols-5 gap-1.5 sm:gap-2.5'
              : 'grid-cols-3 lg:grid-cols-5 gap-1.5 sm:gap-4'
          }`}
        >
          {resolvedConfig.days.map((item) => {
            const dateInfo = dayDateInfos.get(item.day)!;
            const isSolved = Boolean(progress.solvedDays?.[String(item.day)]);
            const isOpenedInProgress =
              !isSolved && progress.openedDays.includes(item.day);
            const isUnlocked = activeMode === 'test' || dateInfo.isUnlocked;
            const isToday = dateInfo.isToday;
            const isShaking = shakingDay === item.day;
            const dayLabel = String(item.day).padStart(2, '0');
            const displayEmoji = item.stamp?.emoji || item.stampEmoji || '✉️';

            return (
              <div
                key={item.day}
                className={`group relative rounded-xl sm:rounded-2xl border transition-all duration-150 ${
                  isSolved
                    ? 'bg-[#FFFDF4] border-[#C99A3B]/80 shadow-2xs'
                    : isOpenedInProgress
                    ? 'bg-[#EEF6F3]/75 border-[#21463A]/45'
                    : isToday && isUnlocked
                    ? 'bg-white border-[#21463A] shadow-sm'
                    : isUnlocked
                    ? 'bg-[#FAF6EE]/65 border-[#D4E0DC] hover:border-[#21463A]/60 hover:bg-white'
                    : 'bg-[#FAF8F5] border-[#E5DDD0] opacity-90'
                } ${isShaking ? 'animate-advent-shake' : ''} ${
                  isUnlocked ? 'hover:-translate-y-0.5' : ''
                }`}
              >
                {/* Admin Quick Edit Pencil */}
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
                    title={`Modifier le jour ${item.day} (${dateInfo.fullDateLabel})`}
                    aria-label={`Modifier le jour ${item.day}`}
                  >
                    <Edit3
                      className={`w-2.5 h-2.5 ${
                        compact ? 'sm:w-3 sm:h-3' : 'sm:w-3.5 sm:h-3.5'
                      }`}
                    />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleOpenDayModal(item)}
                  className={`w-full h-full text-left flex flex-col justify-between focus:outline-none focus-visible:ring-2 focus-visible:ring-[#21463A] rounded-xl sm:rounded-2xl overflow-hidden cursor-pointer min-h-[82px] ${
                    compact ? 'sm:min-h-[116px]' : 'sm:min-h-[148px]'
                  }`}
                >
                  {/* Envelope Triangular Flap SVG Header */}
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
                        d={
                          isSolved || isOpenedInProgress
                            ? 'M0 0 L200 0 L100 18 Z'
                            : 'M0 0 L200 0 L100 38 Z'
                        }
                        fill={
                          isSolved
                            ? '#FFF6DD'
                            : isOpenedInProgress
                            ? '#FFFFFF'
                            : '#EEF6F3'
                        }
                        opacity={0.92}
                      />
                      <path
                        d={
                          isSolved || isOpenedInProgress
                            ? 'M0 0 L100 18 L200 0'
                            : 'M0 0 L100 38 L200 0'
                        }
                        fill="none"
                        stroke={isSolved ? '#DFC27B' : '#D4E0DC'}
                        strokeWidth="1.5"
                      />
                    </svg>

                    {/* Centered Wax Seal Medallion */}
                    <span
                      className={`absolute left-1/2 -translate-x-1/2 z-10 aspect-square shrink-0 rounded-full flex items-center justify-center font-editorial font-bold leading-none tabular-nums shadow-[0_1px_2px_rgba(33,70,58,0.18)] transition-transform duration-150 group-hover:scale-105 top-1.5 w-6 h-6 min-w-[24px] min-h-[24px] text-[10px] ${
                        compact
                          ? 'sm:top-2.5 sm:w-7 sm:h-7 sm:min-w-[28px] sm:min-h-[28px] sm:text-[11px]'
                          : 'sm:top-3 sm:w-8 sm:h-8 sm:min-w-[32px] sm:min-h-[32px] sm:text-xs'
                      } ${
                        isSolved
                          ? 'bg-[#C99A3B] text-white'
                          : isOpenedInProgress
                          ? 'bg-[#B82E3D] text-white'
                          : isUnlocked
                          ? 'bg-[#21463A] text-white'
                          : 'bg-white text-[#6E655B] border border-[#D4E0DC]'
                      }`}
                    >
                      {isSolved ? (
                        <>
                          <span className="sm:hidden">{dayLabel}</span>
                          <Check
                            className={`hidden sm:block ${
                              compact ? 'w-3 h-3' : 'w-3.5 h-3.5'
                            }`}
                          />
                        </>
                      ) : isOpenedInProgress ? (
                        <>
                          <span className="sm:hidden">{dayLabel}</span>
                          <MailOpen
                            className={`hidden sm:block ${
                              compact ? 'w-3 h-3' : 'w-3.5 h-3.5'
                            }`}
                          />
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
                            <span className="mx-1" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-[#B82E3D]">{dateInfo.specialLabel}</span>
                          </span>
                        )}
                      </p>

                      {isSolved ? (
                        <p
                          className={`hidden sm:block font-editorial font-bold text-[#7A5208] leading-snug line-clamp-2 ${
                            compact ? 'text-[11px]' : 'text-xs sm:text-[13px]'
                          }`}
                        >
                          {displayEmoji} {item.stamp?.label || item.title}
                        </p>
                      ) : isOpenedInProgress ? (
                        <p
                          className={`hidden sm:block font-editorial font-bold text-[#21463A] leading-snug line-clamp-2 ${
                            compact ? 'text-[11px]' : 'text-xs sm:text-[13px]'
                          }`}
                        >
                          {item.title}
                        </p>
                      ) : (
                        <p
                          className={`hidden sm:block font-editorial font-bold text-[#1E1B18] leading-snug line-clamp-1 ${
                            compact ? 'text-xs' : 'text-sm'
                          }`}
                        >
                          {isUnlocked ? item.title : `Pli n° ${item.day}`}
                        </p>
                      )}
                    </div>

                    {/* Clear Status Footer: Patience / Disponible / En cours / Résolu */}
                    <div
                      className={`border-t border-[#D4E0DC]/60 flex items-center justify-center gap-1 font-semibold pt-1 text-[10px] ${
                        compact ? 'sm:pt-1 sm:text-[10px]' : 'sm:pt-1.5 sm:text-[11px]'
                      }`}
                    >
                      {isSolved ? (
                        <span className="text-[#9C6F16] inline-flex items-center gap-1">
                          <Stamp className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
                          <span>Résolu</span>
                        </span>
                      ) : isOpenedInProgress ? (
                        <span className="text-[#B82E3D] inline-flex items-center gap-1">
                          <MailOpen className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
                          <span>En cours</span>
                        </span>
                      ) : isUnlocked ? (
                        <span className="text-[#21463A] inline-flex items-center gap-1">
                          <Sparkles className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
                          <span>Disponible</span>
                        </span>
                      ) : (
                        <span className="text-[#7B7268] inline-flex items-center gap-1 tabular-nums">
                          <Lock className="w-2.5 h-2.5 shrink-0" />
                          <span>Patience</span>
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              </div>
            );
          })}
        </div>

        {/* Bottom Milestones Strip (Paliers 5, 10, 15 cachets) */}
        <div
          className={`pt-3 border-t border-[#D4E0DC]/70 grid grid-cols-1 sm:grid-cols-3 ${
            compact ? 'gap-2' : 'gap-2.5 sm:gap-3.5'
          }`}
        >
          {milestones.map((m) => {
            const isUnlocked = solvedCount >= m.count;
            const remaining = Math.max(0, m.count - solvedCount);
            return (
              <button
                key={m.count}
                type="button"
                onClick={() => setRegistryOpen(true)}
                className={`rounded-2xl border px-3 py-2 sm:px-3.5 sm:py-2.5 flex items-center justify-between sm:justify-start gap-2.5 text-left transition-all cursor-pointer ${
                  isUnlocked
                    ? 'bg-gradient-to-br from-[#FFF8E6] to-[#FDEEC8] border-[#C99A3B] shadow-2xs hover:-translate-y-0.5'
                    : 'bg-white/75 border-[#E5DDD0] hover:border-[#D4E0DC]'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                    isUnlocked
                      ? 'bg-[#21463A] text-white'
                      : 'bg-[#EEF6F3] text-[#6E655B]'
                  }`}
                >
                  {isUnlocked ? (
                    <Award className="w-4 h-4 text-[#FDEEC8]" />
                  ) : (
                    <Lock className="w-3.5 h-3.5" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] sm:text-xs font-bold text-[#1E1B18] tabular-nums leading-tight truncate">
                    {m.title}
                  </p>
                  <p
                    className={`text-[10px] sm:text-[11px] font-semibold ${
                      isUnlocked ? 'text-[#9C6F16]' : 'text-[#6E655B]'
                    }`}
                  >
                    {isUnlocked
                      ? m.count === totalDays && progress.finaleSolved
                        ? 'Courrier final résolu !'
                        : 'Feuillet accessible dans le registre'
                      : `Palier ${m.count} · Encore ${remaining}`}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ENVELOPE INTERACTIVE CHALLENGE MODAL */}
      {activeDayModal && activeDayDateInfo && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[70] bg-[#1E1B18]/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
          onClick={handleCloseDayModal}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white border border-[#D4E0DC] rounded-3xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
          >
            <div className="h-1.5 w-full bg-[#21463A] shrink-0" aria-hidden="true" />
            <div className="p-5 sm:p-7 space-y-5 overflow-y-auto">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#B82E3D] tabular-nums">
                    Jour {String(activeDayModal.day).padStart(2, '0')} / {totalDays}
                    <span className="mx-1.5" aria-hidden="true">
                      ·
                    </span>
                    <span>{activeDayDateInfo.fullDateLabel}</span>
                    {activeDayModal.categoryLabel && (
                      <>
                        <span className="mx-1.5" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-[#21463A]">
                          {activeDayModal.categoryLabel}
                        </span>
                      </>
                    )}
                  </p>
                  <h3 className="font-editorial text-xl sm:text-2xl font-bold text-[#21463A] leading-snug">
                    {activeDayModal.stamp?.emoji || activeDayModal.stampEmoji
                      ? `${activeDayModal.stamp?.emoji || activeDayModal.stampEmoji} `
                      : ''}
                    {activeDayModal.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={handleCloseDayModal}
                  className="min-w-[40px] min-h-[40px] rounded-xl text-[#6E655B] hover:text-[#1E1B18] hover:bg-[#FAF7F2] flex items-center justify-center cursor-pointer shrink-0"
                  aria-label="Fermer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {activeDayModal.imageUrl && !brokenModalImage && (
                <div className="rounded-2xl overflow-hidden border border-[#D4E0DC] bg-[#FAF7F2]">
                  <img
                    src={activeDayModal.imageUrl}
                    alt={activeDayModal.title}
                    referrerPolicy="no-referrer"
                    onError={() => setBrokenModalImage(true)}
                    className="w-full max-h-56 object-cover"
                  />
                </div>
              )}

              {/* Interactive Challenge Player */}
              <Suspense
                fallback={
                  <div className="py-8 flex items-center justify-center">
                    <div className="w-6 h-6 rounded-full border-2 border-[#D4E0DC] border-t-[#21463A] animate-spin" />
                  </div>
                }
              >
                <CachetsChallengePlayer
                  dayItem={activeDayModal}
                  isSolved={Boolean(progress.solvedDays?.[String(activeDayModal.day)])}
                  hintVisible={progress.hintsUsed.includes(activeDayModal.day)}
                  todayParisDateKey={todayParisDateKey}
                  initialDraft={progress.drafts?.[String(activeDayModal.day)]}
                  onUseHint={handleUseHint}
                  onDraftChange={handleDraftChange}
                  onSolved={handleDaySolved}
                  onNavigateCta={handleCtaNavigate}
                />
              </Suspense>

              {/* Footer Actions */}
              <div className="pt-3 border-t border-[#EFEAE1] flex flex-wrap items-center justify-between gap-2.5">
                {isAdmin && onSaveConfig ? (
                  <button
                    type="button"
                    onClick={() => setEditingDay({ ...activeDayModal })}
                    className="min-h-[40px] px-3 py-2 rounded-xl border border-[#D4E0DC] bg-white hover:bg-[#EEF6F3] text-[#21463A] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Modifier ce jour</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      handleCloseDayModal();
                      setRegistryOpen(true);
                    }}
                    className="min-h-[40px] px-3 py-2 rounded-xl border border-[#C99A3B]/70 bg-[#FFFDF4] hover:bg-[#FFF6DE] text-[#7A5208] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[#C99A3B]" />
                    <span>Ma collection ({solvedCount}/{totalDays})</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleCloseDayModal}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#19362C] text-white text-xs font-semibold cursor-pointer ml-auto"
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MA COLLECTION DE CACHETS MODAL */}
      {registryOpen && (
        <Suspense fallback={null}>
          <CachetsRegistryModal
            open={registryOpen}
            config={resolvedConfig}
            progress={progress}
            unlockedDays={unlockedDaysSet}
            isSignedIn={isSignedIn}
            isTestMode={activeMode === 'test'}
            onClose={() => setRegistryOpen(false)}
            onOpenDay={(d) => handleOpenDayModal(d)}
            onMarkMilestoneRead={handleMarkMilestoneRead}
            onSolveFinale={handleSolveFinale}
          />
        </Suspense>
      )}

      {/* VISITOR RESET IN-APP CONFIRMATION MODAL */}
      {confirmVisitorResetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[85] bg-[#1E1B18]/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setConfirmVisitorResetOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white border border-[#D4E0DC] rounded-2xl shadow-2xl p-5 sm:p-6 space-y-4"
          >
            <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">
              Réinitialiser la progression Visiteur ?
            </h3>
            <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed">
              Cette action effacera les cachets, les indices et la validation finale enregistrés en mode Visiteur sur cet appareil (et sur ton compte s’il est connecté).
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmVisitorResetOpen(false)}
                className="px-4 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs font-semibold text-[#37322D] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmVisitorResetOpen(false);
                  void handleResetMode('visitor');
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                Confirmer la réinitialisation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADMIN REGISTRY & JSON MODAL */}
      {isAdmin && onSaveConfig && adminModalOpen && (
        <Suspense fallback={null}>
          <TreasureHuntAdminModal
            open={adminModalOpen}
            publicConfig={resolvedConfig}
            catalogProducts={catalogProducts}
            onClose={() => setAdminModalOpen(false)}
            onSavePublicConfig={onSaveConfig}
            onResetTestProgress={() => void handleResetMode('test')}
            onRequestVisitorReset={() => {
              setAdminModalOpen(false);
              setConfirmVisitorResetOpen(true);
            }}
          />
        </Suspense>
      )}

      {/* ADMIN INLINE EDITOR MODAL: SINGLE ENVELOPE */}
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
                  Modifier le jour n° {editingDay.day} ·{' '}
                  {editingDay.date || dayDateInfos.get(editingDay.day)?.fullDateLabel}
                </h3>
                <p className="text-xs text-[#5C534A]">
                  Modifie l’enveloppe ou utilise « Registre & JSON » pour le schéma complet.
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
                    Titre de l’enveloppe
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
                      setEditingDay((p) =>
                        p ? { ...p, categoryLabel: e.target.value } : p
                      )
                    }
                    className="w-full px-3 py-2 text-sm border border-[#D6CEC2] rounded-xl bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#1E1B18]">
                  Émoji du cachet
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
                        (editingDay.stampEmoji || editingDay.stamp?.emoji) === em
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
                  Introduction narrative
                </label>
                <textarea
                  rows={3}
                  value={editingDay.message}
                  onChange={(e) =>
                    setEditingDay((p) => (p ? { ...p, message: e.target.value } : p))
                  }
                  className="w-full px-3 py-2 text-sm border border-[#D6CEC2] rounded-xl bg-white"
                />
              </div>

              {editingDay.challenge && (
                <>
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-[#1E1B18]">
                      Consigne du défi
                    </label>
                    <textarea
                      rows={2}
                      value={editingDay.challenge.prompt}
                      onChange={(e) =>
                        setEditingDay((p) =>
                          p && p.challenge
                            ? {
                                ...p,
                                challenge: { ...p.challenge, prompt: e.target.value },
                              }
                            : p
                        )
                      }
                      className="w-full px-3 py-2 text-sm border border-[#D6CEC2] rounded-xl bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-[#1E1B18]">
                      Indice (« Un indice »)
                    </label>
                    <input
                      type="text"
                      value={editingDay.challenge.hint}
                      onChange={(e) =>
                        setEditingDay((p) =>
                          p && p.challenge
                            ? { ...p, challenge: { ...p.challenge, hint: e.target.value } }
                            : p
                        )
                      }
                      className="w-full px-3 py-2 text-sm border border-[#D6CEC2] rounded-xl bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-[#1E1B18]">
                      Explication affichée après réussite
                    </label>
                    <textarea
                      rows={2}
                      value={editingDay.challenge.solutionExplanation}
                      onChange={(e) =>
                        setEditingDay((p) =>
                          p && p.challenge
                            ? {
                                ...p,
                                challenge: {
                                  ...p.challenge,
                                  solutionExplanation: e.target.value,
                                },
                              }
                            : p
                        )
                      }
                      className="w-full px-3 py-2 text-sm border border-[#D6CEC2] rounded-xl bg-white"
                    />
                  </div>
                </>
              )}

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#1E1B18]">
                  Message de réussite
                </label>
                <input
                  type="text"
                  value={editingDay.successMessage || ''}
                  onChange={(e) =>
                    setEditingDay((p) =>
                      p ? { ...p, successMessage: e.target.value } : p
                    )
                  }
                  className="w-full px-3 py-2 text-sm border border-[#D6CEC2] rounded-xl bg-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#1E1B18]">
                    Texte bouton facultatif (post-réussite)
                  </label>
                  <input
                    type="text"
                    value={editingDay.ctaLabel || ''}
                    onChange={(e) =>
                      setEditingDay((p) =>
                        p ? { ...p, ctaLabel: e.target.value } : p
                      )
                    }
                    className="w-full px-3 py-2 text-sm border border-[#D6CEC2] rounded-xl bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#1E1B18]">
                    Lien facultatif (post-réussite)
                  </label>
                  <input
                    type="text"
                    value={editingDay.ctaUrl || ''}
                    onChange={(e) =>
                      setEditingDay((p) => (p ? { ...p, ctaUrl: e.target.value } : p))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#D6CEC2] rounded-xl bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#1E1B18]">
                  Image d’en-tête (facultatif)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={editingDay.imageUrl || ''}
                    onChange={(e) =>
                      setEditingDay((p) =>
                        p ? { ...p, imageUrl: e.target.value } : p
                      )
                    }
                    placeholder="https://... ou importer une image"
                    className="flex-1 min-w-[200px] px-3 py-2 text-xs border border-[#D6CEC2] rounded-xl bg-white"
                  />
                  <label className="px-3 py-2 rounded-xl border border-[#D4E0DC] bg-[#EEF6F3] hover:bg-white text-[#21463A] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5">
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>{uploadingImg ? 'Import…' : 'Importer'}</span>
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
                  <span>{savingEdit ? 'Enregistrement…' : 'Enregistrer ce jour'}</span>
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
                Modifier l’en-tête du calendrier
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
                  onChange={(e) =>
                    setHeaderDraft((p) => ({ ...p, kicker: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm border border-[#D6CEC2] rounded-xl bg-white"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#1E1B18]">Titre</label>
                <input
                  type="text"
                  value={headerDraft.title}
                  onChange={(e) =>
                    setHeaderDraft((p) => ({ ...p, title: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm border border-[#D6CEC2] rounded-xl bg-white"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#1E1B18]">
                  Présentation
                </label>
                <textarea
                  rows={4}
                  value={headerDraft.subtitle}
                  onChange={(e) =>
                    setHeaderDraft((p) => ({ ...p, subtitle: e.target.value }))
                  }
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
                  <span>{savingEdit ? 'Enregistrement…' : 'Enregistrer'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
