import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Backpack,
  BookOpen,
  CheckCircle2,
  Clock,
  Compass,
  Eye,
  GitBranch,
  KeyRound,
  Lock,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Unlock,
} from 'lucide-react';
import {
  AdventureEnding,
  AdventureItem,
  AdventureProgressEntry,
  AdventureStep,
  GameItem,
  SaveStorageStatus,
} from '../types';
import {
  evaluateStepUnlock,
  getAdventureStartStepId,
  getResolvedCollectedItems,
} from '../utils/adventureEngine';
import {
  formatPlayDurationFrench,
  formatSavedDateTimeFrench,
  loadAllLocalSavesForOwner,
  normalizeOwnerKey,
  subscribeSaveStorageStatus,
  syncCloudSavesForUser,
} from '../utils/universalSaveEngine';
import { SaveStatusBadgeAndWarning } from './SaveStatusAndResumeModals';
import { AdventureInventoryModal } from './AdventureInventoryModal';
import { AdventureInvestigationMap } from './adventure/AdventureInvestigationMap';
import { computeAdventureProgressMetrics } from './adventure/adventureMapGraph';
import { OfficialShopHeader } from './OfficialShopHeader';
import { Footer } from './Footer';
import {
  CHRISTMAS_PAGE_BG,
  ChaletAwningStrip,
  CandyCaneRibbonTrim,
  FestivePineGarland,
  HollySprigCorner,
} from './common/ChristmasThemeDecor';
import { getThemeUiTokens, useSiteTheme } from '../utils/siteTheme';
import {
  db,
  doc,
  getDoc,
  collection,
  query,
  where,
  getDocs,
  deserializeFromFirestore,
} from '../firebase';

interface AdventurePortalViewProps {
  adventure: AdventureItem;
  allGames: GameItem[];
  progress?: AdventureProgressEntry | null;
  currentUserEmail: string;
  isSubscriber: boolean;
  isAdmin?: boolean;
  completedGameIds: string[];
  onBack: () => void;
  onPlayStep: (adventure: AdventureItem, step: AdventureStep, game: GameItem) => void;
  onUnlockStepPassword: (adventureId: string, stepId: string, password: string) => boolean;
  onResetAdventure: (adventureId: string) => void | Promise<void>;
  onRecoveredGames?: (recovered: GameItem[]) => void;
}

const DIFFICULTY_LABEL: Record<string, string> = {
  facile: 'Facile',
  intermediaire: 'Intermédiaire',
  difficile: 'Difficile',
  expert: 'Expert',
};

export const AdventurePortalView: React.FC<AdventurePortalViewProps> = ({
  adventure,
  allGames,
  progress,
  currentUserEmail,
  isSubscriber,
  isAdmin = false,
  completedGameIds,
  onBack,
  onPlayStep,
  onUnlockStepPassword,
  onResetAdventure,
  onRecoveredGames,
}) => {
  const [showInventory, setShowInventory] = useState(false);
  const [inventoryFocusItemId, setInventoryFocusItemId] = useState<string | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [resetNonce, setResetNonce] = useState(0);
  const [fetchedStepGames, setFetchedStepGames] = useState<Record<string, GameItem>>({});
  const [isLoadingMissingGames, setIsLoadingMissingGames] = useState(false);
  const siteTheme = useSiteTheme();
  const tokens = getThemeUiTokens(siteTheme);

  const heroGrad =
    siteTheme === 'hiver'
      ? 'from-[#F0F7FC] via-white to-[#E6F1F9]'
      : siteTheme === 'classique'
      ? 'from-[#F7F2FC] via-white to-[#EFE7F8]'
      : 'from-[#FAF6EE] via-white to-[#F7F1E5]';
  const progressGrad =
    siteTheme === 'hiver'
      ? 'from-[#2B5B7A] to-[#4E82A6]'
      : siteTheme === 'classique'
      ? 'from-[#5D3B82] to-[#8A5EB0]'
      : 'from-[#21463A] to-[#B82E3D]';
  const endingGrad =
    siteTheme === 'hiver'
      ? 'from-[#2B5B7A] via-[#346A8E] to-[#1D435C]'
      : siteTheme === 'classique'
      ? 'from-[#5D3B82] via-[#734998] to-[#472A66]'
      : 'from-[#21463A] via-[#275445] to-[#1A382E]';
  const resetOverlayBg =
    siteTheme === 'hiver'
      ? 'bg-[#17354A]/70'
      : siteTheme === 'classique'
      ? 'bg-[#36204E]/70'
      : 'bg-[#142820]/70';

  const [adminTestMode, setAdminTestMode] = useState<boolean>(Boolean(isAdmin));
  const [showCompletedMapForAdmin, setShowCompletedMapForAdmin] = useState<boolean>(false);
  useEffect(() => {
    setAdminTestMode(Boolean(isAdmin));
    if (!isAdmin) setShowCompletedMapForAdmin(false);
  }, [isAdmin]);
  const effectiveAdminTestMode = Boolean(isAdmin && adminTestMode);

  const ownerKey = useMemo(() => normalizeOwnerKey(currentUserEmail), [currentUserEmail]);
  const [saveStatus, setSaveStatus] = useState<SaveStorageStatus>({
    localError: null,
    cloudError: null,
    lastSavedAt: null,
    lastCloudSyncAt: null,
    pendingSyncCount: 0,
  });
  useEffect(() => subscribeSaveStorageStatus(setSaveStatus), []);

  const stepSaves = useMemo(
    () => loadAllLocalSavesForOwner(ownerKey).filter((s) => s.adventureId === adventure.id),
    [ownerKey, adventure.id, progress?.updatedAt, resetNonce]
  );

  const resolvedCollectedItems = useMemo(
    () => getResolvedCollectedItems(adventure, progress),
    [adventure, progress]
  );

  const handleOpenInventory = (itemId?: string) => {
    setInventoryFocusItemId(itemId || null);
    setShowInventory(true);
  };

  const handlePerformReset = async () => {
    await Promise.resolve(onResetAdventure(adventure.id));
    setResetNonce((n) => n + 1);
  };

  // Build normalized lookup across allGames, adventure embedded games, and on-demand fetched step games
  const resolveGameForStepId = useMemo(() => {
    const exactMap = new Map<string, GameItem>();
    const normalizedMap = new Map<string, GameItem>();

    const register = (g: GameItem | undefined | null) => {
      if (!g || !g.id) return;
      if (!exactMap.has(g.id)) exactMap.set(g.id, g);
      const idLower = String(g.id).trim().toLowerCase();
      const idNoPrefix = idLower.replace(/^game-/, '');
      if (!normalizedMap.has(idLower)) normalizedMap.set(idLower, g);
      if (idNoPrefix && !normalizedMap.has(idNoPrefix)) normalizedMap.set(idNoPrefix, g);
      if (idNoPrefix && !normalizedMap.has(`game-${idNoPrefix}`)) normalizedMap.set(`game-${idNoPrefix}`, g);
      if (g.shortCode) {
        const scLower = String(g.shortCode).trim().toLowerCase();
        if (scLower && !normalizedMap.has(scLower)) normalizedMap.set(scLower, g);
      }
    };

    allGames.forEach(register);
    Object.values(fetchedStepGames).forEach(register);
    const embedded = (adventure as any).games || (adventure as any).embeddedGames;
    if (Array.isArray(embedded)) {
      embedded.forEach(register);
    }

    return (rawGameId?: string): GameItem | null => {
      if (!rawGameId) return null;
      const direct = exactMap.get(rawGameId);
      if (direct) return direct;
      const clean = String(rawGameId).trim().toLowerCase();
      const stripped = clean.replace(/^game-/, '');
      return (
        normalizedMap.get(clean) ||
        normalizedMap.get(stripped) ||
        normalizedMap.get(`game-${stripped}`) ||
        null
      );
    };
  }, [allGames, fetchedStepGames, adventure]);

  // On-demand recovery from Firestore & /api/games for any step.gameId missing from allGames (e.g. after refresh)
  const missingGameIdsKey = useMemo(() => {
    const missing: string[] = [];
    for (const step of adventure.steps) {
      if (step.gameId && !resolveGameForStepId(step.gameId)) {
        missing.push(step.gameId);
      }
    }
    return missing.sort().join('|');
  }, [adventure.steps, resolveGameForStepId]);

  useEffect(() => {
    if (!missingGameIdsKey) {
      setIsLoadingMissingGames(false);
      return;
    }
    let cancelled = false;
    const missingIds = missingGameIdsKey.split('|').filter(Boolean);
    setIsLoadingMissingGames(true);

    (async () => {
      const recovered: GameItem[] = [];
      for (const rawId of missingIds) {
        if (cancelled) return;
        let found: GameItem | null = null;
        const cleanId = rawId.trim();
        const prefixedId = cleanId.startsWith('game-') ? cleanId : `game-${cleanId}`;
        const bareId = cleanId.replace(/^game-/, '');

        // 1. Try Firestore exact doc ID
        try {
          const snap = await getDoc(doc(db, 'games', cleanId));
          if (snap.exists()) {
            found = { id: snap.id, ...deserializeFromFirestore(snap.data()) } as GameItem;
          }
        } catch {}

        // 2. Try Firestore with game- prefix
        if (!found && prefixedId !== cleanId) {
          try {
            const snap = await getDoc(doc(db, 'games', prefixedId));
            if (snap.exists()) {
              found = { id: snap.id, ...deserializeFromFirestore(snap.data()) } as GameItem;
            }
          } catch {}
        }

        // 3. Try Firestore by shortCode
        if (!found) {
          try {
            const q = query(collection(db, 'games'), where('shortCode', '==', bareId));
            const qs = await getDocs(q);
            if (!qs.empty) {
              const d = qs.docs[0];
              found = { id: d.id, ...deserializeFromFirestore(d.data()) } as GameItem;
            }
          } catch {}
        }

        // 4. Fallback to server API /api/games/:id
        if (!found) {
          try {
            const res = await fetch(`/api/games/${encodeURIComponent(cleanId)}`);
            if (res.ok) {
              const json = await res.json();
              if (json?.success && json.game) {
                found = json.game as GameItem;
              }
            }
          } catch {}
        }

        if (found) {
          recovered.push(found);
        }
      }

      if (!cancelled) {
        if (recovered.length > 0) {
          setFetchedStepGames((prev) => {
            const next = { ...prev };
            recovered.forEach((g) => {
              next[g.id] = g;
            });
            return next;
          });
          onRecoveredGames?.(recovered);
        }
        setIsLoadingMissingGames(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [missingGameIdsKey, onRecoveredGames]);

  const completedStepIds = useMemo(() => {
    const set = new Set(progress?.completedStepIds || []);
    // Include completed step IDs from step saves
    for (const save of stepSaves) {
      if (save.completed && save.stepId) {
        set.add(save.stepId);
      }
    }
    return set;
  }, [progress?.completedStepIds, stepSaves]);

  // Strictly scope completed games to THIS adventure's progress & active stepSaves
  // so resetting an adventure never inherits old global scores from previous runs.
  const completedGameSet = useMemo(() => {
    const set = new Set<string>();
    const addVariants = (id?: string) => {
      if (!id) return;
      const lower = String(id).trim().toLowerCase();
      if (!lower) return;
      set.add(lower);
      const stripped = lower.replace(/^game-/, '');
      if (stripped) {
        set.add(stripped);
        set.add(`game-${stripped}`);
      }
    };
    (progress?.completedGameIds || []).forEach(addVariants);
    stepSaves.forEach((s) => {
      if (s.completed && s.gameId) addVariants(s.gameId);
    });
    return set;
  }, [progress?.completedGameIds, stepSaves]);

  const isStepCompleted = (step: AdventureStep) => {
    if (completedStepIds.has(step.id)) return true;
    if (!step.gameId) return false;
    const lower = step.gameId.trim().toLowerCase();
    return completedGameSet.has(lower) || completedGameSet.has(lower.replace(/^game-/, ''));
  };

  const resolvedCompletedStepIdSet = useMemo(() => {
    const set = new Set<string>();
    adventure.steps.forEach((step) => {
      if (isStepCompleted(step)) set.add(step.id);
    });
    return set;
  }, [adventure.steps, completedStepIds, completedGameSet]);

  const progressMetrics = useMemo(
    () => computeAdventureProgressMetrics(adventure, resolvedCompletedStepIdSet, progress),
    [adventure, resolvedCompletedStepIdSet, progress]
  );

  const totalSteps = progressMetrics.totalSteps;
  const completedCount = progressMetrics.completedCount;
  const percent = progressMetrics.percent;
  const totalEffectiveSeconds = Math.max(
    progress?.effectivePlaySeconds || 0,
    stepSaves.reduce((acc, s) => acc + (s.effectivePlaySeconds || 0), 0)
  );
  const lastSavedAt = Math.max(
    progress?.lastSavedAt || progress?.updatedAt || 0,
    ...stepSaves.map((s) => s.savedAt || 0)
  );
  const hasStarted = Boolean(
    (progress &&
      (progress.completedStepIds.length > 0 ||
        resolvedCollectedItems.length > 0 ||
        progress.currentStepId ||
        (progress.effectivePlaySeconds || 0) > 0)) ||
      stepSaves.some((s) => s.progressPercent > 0 || s.effectivePlaySeconds > 0 || s.completed)
  );

  const stepStatuses = useMemo(() => {
    return adventure.steps.map((step) => {
      const unlock = evaluateStepUnlock(step, adventure, progress, {
        isLoggedIn: Boolean(currentUserEmail),
        isSubscriber,
        isAdmin,
        completedGameIds,
      });

      const isCompleted = isStepCompleted(step);
      // Strict resolution — NEVER fabricate an empty maze or demo game when a step's game is missing
      const foundGame = resolveGameForStepId(step.gameId);

      return {
        step,
        game: foundGame,
        completed: isCompleted,
        unlock,
      };
    });
  }, [adventure, progress, currentUserEmail, isSubscriber, isAdmin, completedGameIds, resolveGameForStepId, completedStepIds, completedGameSet]);

  // Determine the best step to launch on "Commencer" / "Reprendre"
  const resumeEntry = useMemo(() => {
    if (progress?.currentStepId) {
      const match = stepStatuses.find(
        (e) => e.step.id === progress.currentStepId && e.unlock.unlocked && e.game
      );
      if (match) return match;
    }
    const firstUnlockedUnfinished = stepStatuses.find(
      (e) => e.unlock.unlocked && !e.completed && e.game
    );
    if (firstUnlockedUnfinished) return firstUnlockedUnfinished;
    const startId = getAdventureStartStepId(adventure);
    return (
      stepStatuses.find((e) => e.step.id === startId && e.game) ||
      stepStatuses.find((e) => e.unlock.unlocked && e.game) ||
      null
    );
  }, [progress?.currentStepId, stepStatuses, adventure]);

  // Reached ending (either explicit multi-ending or default epilogue on completion)
  const reachedEnding: AdventureEnding | null = useMemo(() => {
    if (progress?.reachedEndingId && adventure.endings) {
      const found = adventure.endings.find((e) => e.id === progress.reachedEndingId);
      if (found) return found;
    }
    if (progress?.completedAt || progressMetrics.isCompleted) {
      return {
        id: '__default__',
        title: 'Enquête résolue avec succès !',
        epilogue:
          adventure.epilogue ||
          'Bravo, tu as résolu cette enquête et mené l’aventure jusqu’à son dénouement !',
        imageUrl: adventure.endingImageUrl,
        rewardTitle: adventure.virtualRewardTitle,
        rewardDescription: adventure.virtualRewardDescription,
        rewardImageUrl: adventure.virtualRewardImageUrl,
      };
    }
    return null;
  }, [progress?.reachedEndingId, progress?.completedAt, progressMetrics.isCompleted, adventure]);

  const isAdventureCompleted = Boolean(
    reachedEnding || progress?.completedAt || progress?.reachedEndingId || progressMetrics.isCompleted
  );
  const canExploreOtherEndings = Boolean(
    progressMetrics.hasMultipleEndings || progressMetrics.hasBranches
  );

  return (
    <div className={`min-h-screen ${CHRISTMAS_PAGE_BG} text-[#1E1B18] flex flex-col font-sans`}>
      <OfficialShopHeader currentUserEmail={currentUserEmail} isSubscriber={isSubscriber} />
      <FestivePineGarland />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white hover:bg-[#EEF6F3] border border-[#C99A3B]/45 text-[#1D3B31] text-xs font-black shadow-2xs cursor-pointer transition-all"
          >
            <ArrowLeft className="w-4 h-4 text-[#B82E3D]" />
            <span>Retour au Salon de jeux</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && isAdventureCompleted && reachedEnding && (
              <button
                type="button"
                onClick={() => setShowCompletedMapForAdmin((prev) => !prev)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border text-xs font-black shadow-2xs cursor-pointer transition-all ${
                  showCompletedMapForAdmin
                    ? 'bg-[#FFF5D6] hover:bg-[#FDEBC0] border-[#C99A3B] text-[#7A4F0B]'
                    : 'bg-white hover:bg-[#FAF6EE] border-[#C99A3B]/45 text-[#5C534A]'
                }`}
                title="Afficher ou masquer la carte des étapes pour tester les mini-jeux en tant qu’administrateur"
              >
                <Unlock className="w-3.5 h-3.5 text-[#8B232B]" />
                <span>
                  {showCompletedMapForAdmin
                    ? 'Masquer la carte (test)'
                    : 'Mode test admin · Étapes libres'}
                </span>
              </button>
            )}

            {isAdmin && !(isAdventureCompleted && reachedEnding) && (
              <button
                type="button"
                onClick={() => setAdminTestMode((prev) => !prev)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border text-xs font-black shadow-2xs cursor-pointer transition-all ${
                  effectiveAdminTestMode
                    ? 'bg-[#FFF5D6] hover:bg-[#FDEBC0] border-[#C99A3B] text-[#7A4F0B]'
                    : 'bg-white hover:bg-[#FAF6EE] border-[#C99A3B]/45 text-[#5C534A]'
                }`}
                title={
                  effectiveAdminTestMode
                    ? 'Mode test admin actif : toutes les étapes sont testables sans prérequis. Clique pour voir le comportement joueur.'
                    : 'Vue joueur active : les verrous réels s’appliquent. Clique pour activer le mode test admin.'
                }
              >
                {effectiveAdminTestMode ? (
                  <>
                    <Unlock className="w-3.5 h-3.5 text-[#8B232B]" />
                    <span>Mode test admin · Étapes libres</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5 text-[#21463A]" />
                    <span>Vue joueur · Activer mode test</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => handleOpenInventory()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#21463A] hover:bg-[#17332A] text-[#FAF6EE] border border-[#C99A3B]/60 text-xs font-black shadow-xs cursor-pointer transition-all"
            >
              <Backpack className="w-4 h-4 text-[#F3D27A]" />
              <span>Inventaire ({resolvedCollectedItems.length})</span>
            </button>
          </div>
        </div>

        {/* =====================================================================
            STATE 1: ADVENTURE COMPLETED — CRYSTAL-CLEAR VICTORY & EPILOGUE HERO
            (No Prologue, no 'Reprendre', no clutter, direct replay for other endings)
            ===================================================================== */}
        {isAdventureCompleted && reachedEnding ? (
          <section
            className={`relative overflow-hidden bg-gradient-to-br ${endingGrad} text-[#FAF6EE] border-2 border-[#C99A3B] rounded-[28px] shadow-[0_18px_44px_rgba(20,40,32,0.22)]`}
          >
            <ChaletAwningStrip />
            <HollySprigCorner className="top-11 right-4 opacity-90" />

            <div className="relative z-10 p-6 sm:p-8 lg:p-10 space-y-6 text-left">
              {/* Unmistakable Victory Celebration Header */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 border-b border-[#F3D27A]/25">
                <div
                  className="w-16 h-16 rounded-2xl text-[#1D3B31] flex items-center justify-center shrink-0 shadow-lg border-2 border-[#FAF6EE]/40"
                  style={{ backgroundColor: tokens.highlightHex }}
                >
                  <Trophy className="w-8 h-8" />
                </div>
                <div className="space-y-1.5 min-w-0 flex-1 pr-6">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F3D27A] text-[#1D3B31] text-[11px] font-black uppercase tracking-wider">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Enquête résolue !</span>
                    </span>
                    <span className="text-xs font-bold text-[#F3D27A]/90">
                      {adventure.title}
                    </span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-black text-white leading-tight">
                    {reachedEnding.title}
                  </h1>
                  <p className="text-xs sm:text-sm text-[#FAF6EE]/80 font-medium">
                    Bravo ! Tu as mené ton enquête jusqu’au bout et débloqué ce dénouement.
                  </p>
                </div>
              </div>

              {/* Epilogue Narrative + Optional Ending Illustration */}
              <div
                className={
                  reachedEnding.imageUrl
                    ? 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'
                    : 'space-y-4'
                }
              >
                {reachedEnding.imageUrl && (
                  <div className="lg:col-span-5 rounded-2xl overflow-hidden border-2 border-[#F3D27A]/50 bg-black/15 shadow-md">
                    <img
                      src={reachedEnding.imageUrl}
                      alt={reachedEnding.title}
                      className="w-full max-h-72 object-cover block"
                    />
                  </div>
                )}

                <div className={reachedEnding.imageUrl ? 'lg:col-span-7 space-y-4' : 'space-y-4'}>
                  <div className="bg-[#FAF6EE]/10 border border-[#F3D27A]/35 rounded-2xl p-5 sm:p-6 space-y-2.5">
                    <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-[#F3D27A]">
                      <BookOpen className="w-4 h-4" />
                      <span>Épilogue de ton enquête</span>
                    </div>
                    <p className="text-sm sm:text-base text-[#FAF6EE] leading-relaxed whitespace-pre-line">
                      {reachedEnding.epilogue}
                    </p>
                  </div>

                  {/* Final Reward Box (if any) */}
                  {(reachedEnding.rewardTitle ||
                    reachedEnding.rewardDescription ||
                    reachedEnding.rewardCode ||
                    reachedEnding.rewardImageUrl) && (
                    <div className="bg-[#FAF6EE]/14 border border-[#F3D27A]/55 rounded-2xl p-4 sm:p-5 space-y-2">
                      <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#F3D27A]">
                        <Sparkles className="w-4 h-4" />
                        <span>Ta récompense finale</span>
                      </div>
                      {reachedEnding.rewardTitle && (
                        <h3 className="text-base font-black text-white">
                          {reachedEnding.rewardTitle}
                        </h3>
                      )}
                      {reachedEnding.rewardDescription && (
                        <p className="text-xs sm:text-sm text-[#FAF6EE]/90 whitespace-pre-line">
                          {reachedEnding.rewardDescription}
                        </p>
                      )}
                      {reachedEnding.rewardCode && (
                        <div className="inline-block mt-1 px-4 py-2 rounded-xl bg-[#F3D27A] text-[#1D3B31] font-mono font-black text-sm">
                          {reachedEnding.rewardCode}
                        </div>
                      )}
                      {reachedEnding.rewardImageUrl && (
                        <img
                          src={reachedEnding.rewardImageUrl}
                          alt={reachedEnding.rewardTitle || 'Récompense'}
                          className="mt-2 max-h-48 rounded-xl border border-[#F3D27A]/40"
                        />
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Compact Run Summary + Replay for Another Ending CTA */}
              <div className="pt-4 border-t border-[#F3D27A]/25 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-[#FAF6EE]/85 font-semibold">
                  {totalEffectiveSeconds > 0 && (
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-[#F3D27A]" />
                      <span>Temps d’enquête : {formatPlayDurationFrench(totalEffectiveSeconds)}</span>
                    </span>
                  )}
                  {resolvedCollectedItems.length > 0 && (
                    <span className="inline-flex items-center gap-1.5">
                      <Backpack className="w-4 h-4 text-[#F3D27A]" />
                      <span>
                        {resolvedCollectedItems.length} indice
                        {resolvedCollectedItems.length > 1 ? 's' : ''} collecté
                        {resolvedCollectedItems.length > 1 ? 's' : ''}
                      </span>
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowResetConfirm(true)}
                    className="px-6 py-3 rounded-2xl bg-[#F3D27A] hover:bg-[#EAC25E] text-[#1D3B31] font-black text-xs sm:text-sm shadow-md cursor-pointer transition-all active:scale-95 inline-flex items-center gap-2"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>
                      {canExploreOtherEndings
                        ? 'Recommencer pour essayer une autre fin'
                        : 'Refaire l’aventure depuis le début'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onBack}
                    className="px-5 py-3 rounded-2xl bg-white/12 hover:bg-white/20 border border-[#FAF6EE]/35 text-[#FAF6EE] font-bold text-xs sm:text-sm cursor-pointer transition-all inline-flex items-center gap-2"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Salon de jeux</span>
                  </button>
                </div>
              </div>
            </div>
            <CandyCaneRibbonTrim />
          </section>
        ) : null}

        {/* CARTE D'ENQUÊTE IMMERSIVE + EN-TÊTE FUSIONNÉ EN UN SEUL BLOC (masquée une fois l'enquête terminée ; affichable à la demande en test admin) */}
        {(!(isAdventureCompleted && reachedEnding) || (isAdmin && showCompletedMapForAdmin)) && (
          <section className="space-y-4">
            <AdventureInvestigationMap
              adventure={adventure}
              stepStatuses={stepStatuses}
              progress={progress}
              collectedItemsCount={resolvedCollectedItems.length}
              onPlayStep={onPlayStep}
              onUnlockStepPassword={onUnlockStepPassword}
              onOpenInventory={handleOpenInventory}
              currentStepId={isAdventureCompleted ? undefined : progress?.currentStepId || resumeEntry?.step.id}
              isAdventureCompleted={isAdventureCompleted}
              isLoadingGames={isLoadingMissingGames}
              adminTestMode={
                isAdventureCompleted && reachedEnding
                  ? Boolean(isAdmin && showCompletedMapForAdmin)
                  : effectiveAdminTestMode
              }
              onRequestResetAdventure={
                !(isAdventureCompleted && reachedEnding) ? () => setShowResetConfirm(true) : undefined
              }
              unifiedCardChrome={
                !(isAdventureCompleted && reachedEnding)
                  ? {
                      cardClassName: `relative overflow-hidden bg-gradient-to-b ${heroGrad} border-2 border-[#C99A3B]/55 rounded-[28px] shadow-[0_14px_34px_rgba(29,59,49,0.10)]`,
                      topTrim: (
                        <>
                          <ChaletAwningStrip />
                          <HollySprigCorner className="top-11 right-4 opacity-85" />
                        </>
                      ),
                      bottomTrim: <CandyCaneRibbonTrim />,
                    }
                  : undefined
              }
              unifiedHeroHeader={
                !(isAdventureCompleted && reachedEnding) ? (
                  <div className="space-y-4 pb-4 border-b border-[#C49A45]/30">
                    <div className="grid grid-cols-1 md:grid-cols-5 gap-6 items-center">
                      {adventure.coverImageUrl && (
                        <div className="md:col-span-2">
                          <div className="rounded-3xl overflow-hidden border-2 border-[#C99A3B]/50 shadow-md bg-white aspect-[4/3]">
                            <img
                              src={adventure.coverImageUrl}
                              alt={adventure.title}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        </div>
                      )}

                      <div className={`${adventure.coverImageUrl ? 'md:col-span-3' : 'md:col-span-5'} space-y-3 text-left`}>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#21463A] text-[#F3D27A] text-[11px] font-black uppercase tracking-wider">
                            <Compass className="w-3.5 h-3.5" />
                            <span>Aventure interactive</span>
                          </span>
                          {adventure.difficulty && (
                            <span className="px-3 py-1 rounded-full bg-[#FAF6EE] border border-[#C99A3B]/45 text-[#1D3B31] text-[11px] font-black">
                              Difficulté : {DIFFICULTY_LABEL[adventure.difficulty] || adventure.difficulty}
                            </span>
                          )}
                          {adventure.estimatedDuration && (
                            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#EEF6F3] text-[#1D3B31] text-[11px] font-bold">
                              <Clock className="w-3.5 h-3.5 text-[#21463A]" />
                              <span>{adventure.estimatedDuration}</span>
                            </span>
                          )}
                          {hasStarted && (
                            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#B82E3D]/10 border border-[#B82E3D]/25 text-[#B82E3D] text-[11px] font-black">
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>Partie sauvegardée retrouvée</span>
                            </span>
                          )}
                        </div>

                        <h1 className="text-2xl sm:text-3xl font-black text-[#1D3B31] leading-tight">
                          {adventure.title}
                        </h1>
                      </div>
                    </div>

                    {adventure.prologue && (
                      <div className="bg-[#FAF6EE]/90 border border-[#C99A3B]/40 rounded-2xl p-4 sm:p-5 space-y-2">
                        <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#8C641D]">
                          <BookOpen className="w-4 h-4 text-[#B82E3D]" />
                          <span>Prologue</span>
                        </div>
                        <p className="text-sm sm:text-base text-[#2C241E] font-medium leading-relaxed whitespace-pre-line">
                          {adventure.prologue}
                        </p>
                      </div>
                    )}
                  </div>
                ) : undefined
              }
              unifiedHeroFooter={
                !(isAdventureCompleted && reachedEnding) ? (
                  <div className="pt-1">
                    <SaveStatusBadgeAndWarning
                      isLoggedIn={Boolean(currentUserEmail)}
                      status={saveStatus}
                      onRetrySync={ownerKey !== 'guest' ? () => void syncCloudSavesForUser(ownerKey) : undefined}
                    />
                  </div>
                ) : undefined
              }
            />
          </section>
        )}
      </main>

      <Footer />

      {/* PERMANENT FLOATING INVENTORY BUTTON (MOBILE & DESKTOP, hidden on clean completed victory screen) */}
      {!showInventory && !(isAdventureCompleted && reachedEnding) && (
        <button
          type="button"
          onClick={() => handleOpenInventory()}
          className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-[130] inline-flex items-center gap-2 px-4 py-3 rounded-full bg-[#21463A] hover:bg-[#17332A] text-[#FAF6EE] border-2 border-[#C99A3B] text-xs sm:text-sm font-black shadow-[0_10px_28px_rgba(20,40,32,0.35)] cursor-pointer transition-all active:scale-95"
          aria-label={`Ouvrir l’inventaire (${resolvedCollectedItems.length} objets)`}
        >
          <Backpack className="w-4 h-4 sm:w-5 sm:h-5 text-[#F3D27A]" />
          <span>Inventaire</span>
          <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-[#F3D27A] text-[#1D3B31] text-[11px] font-black tabular-nums">
            {resolvedCollectedItems.length}
          </span>
        </button>
      )}

      {/* UNIFIED INVENTORY MODAL */}
      {showInventory && (
        <AdventureInventoryModal
          adventureTitle={adventure.title}
          items={resolvedCollectedItems}
          initialSelectedItemId={inventoryFocusItemId}
          onClose={() => {
            setShowInventory(false);
            setInventoryFocusItemId(null);
          }}
        />
      )}

      {/* Reset Confirmation Modal */}
      {showResetConfirm && (
        <div
          className={`fixed inset-0 z-[120] ${resetOverlayBg} backdrop-blur-sm flex items-center justify-center p-4`}
          onClick={() => setShowResetConfirm(false)}
        >
          <div
            className="bg-[#FAF6EE] border-2 border-[#C99A3B] rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-black text-[#1D3B31]">
              Recommencer cette aventure depuis le début ?
            </h3>
            <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed">
              Ta progression, tes choix et ton inventaire pour « {adventure.title} » seront réinitialisés afin de pouvoir la revivre ou explorer un autre embranchement.
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="px-5 py-2.5 rounded-xl bg-white border border-stone-300 text-[#1D3B31] text-xs font-black cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={async () => {
                  await handlePerformReset();
                  setShowResetConfirm(false);
                }}
                className="px-5 py-2.5 rounded-xl bg-[#B82E3D] hover:bg-[#9C2331] text-white text-xs font-black cursor-pointer"
              >
                Oui, recommencer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
