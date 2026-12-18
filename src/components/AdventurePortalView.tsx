import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Backpack,
  BookOpen,
  CheckCircle2,
  Clock,
  Compass,
  GitBranch,
  KeyRound,
  Lock,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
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
} from '../utils/adventureEngine';
import {
  loadAllLocalSavesForOwner,
  normalizeOwnerKey,
  subscribeSaveStorageStatus,
  syncCloudSavesForUser,
} from '../utils/universalSaveEngine';
import {
  ResumeGamePromptCard,
  SaveStatusBadgeAndWarning,
} from './SaveStatusAndResumeModals';
import { AdventureInventoryModal } from './AdventureInventoryModal';
import { AdventureInvestigationMap } from './adventure/AdventureInvestigationMap';
import { AdventureSatchelModal } from './adventure/AdventureSatchelModal';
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
  onResetAdventure: (adventureId: string) => void;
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
  const [showResetConfirm, setShowResetConfirm] = useState(false);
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
    [ownerKey, adventure.id, progress?.updatedAt]
  );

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
    completedGameIds.forEach(addVariants);
    (progress?.completedGameIds || []).forEach(addVariants);
    stepSaves.forEach((s) => {
      if (s.completed && s.gameId) addVariants(s.gameId);
    });
    return set;
  }, [completedGameIds, progress?.completedGameIds, stepSaves]);

  const isStepCompleted = (step: AdventureStep) => {
    if (completedStepIds.has(step.id)) return true;
    if (!step.gameId) return false;
    const lower = step.gameId.trim().toLowerCase();
    return completedGameSet.has(lower) || completedGameSet.has(lower.replace(/^game-/, ''));
  };

  const totalSteps = adventure.steps.length;
  const completedCount = adventure.steps.filter(isStepCompleted).length;

  const percent =
    totalSteps > 0 ? Math.min(100, Math.round((completedCount / totalSteps) * 100)) : 0;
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
        progress.collectedItems.length > 0 ||
        progress.currentStepId ||
        (progress.effectivePlaySeconds || 0) > 0)) ||
      stepSaves.some((s) => s.progressPercent > 0 || s.effectivePlaySeconds > 0)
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
    if (progress?.completedAt) {
      return {
        id: '__default__',
        title: 'Aventure accomplie !',
        epilogue:
          adventure.epilogue ||
          'Bravo, tu es arrivé au bout de cette aventure ! Merci d’avoir relevé tous les défis.',
        imageUrl: adventure.endingImageUrl,
        rewardTitle: adventure.virtualRewardTitle,
        rewardDescription: adventure.virtualRewardDescription,
        rewardImageUrl: adventure.virtualRewardImageUrl,
      };
    }
    return null;
  }, [progress?.reachedEndingId, progress?.completedAt, adventure]);

  return (
    <div className={`min-h-screen ${CHRISTMAS_PAGE_BG} text-[#1E1B18] flex flex-col font-sans`}>
      <OfficialShopHeader currentUserEmail={currentUserEmail} isSubscriber={isSubscriber} />
      <FestivePineGarland />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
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

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowInventory(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#21463A] hover:bg-[#17332A] text-[#FAF6EE] border border-[#C99A3B]/60 text-xs font-black shadow-xs cursor-pointer transition-all"
            >
              <Backpack className="w-4 h-4 text-[#F3D27A]" />
              <span>Mon inventaire ({progress?.collectedItems?.length || 0})</span>
            </button>

            {hasStarted && (
              <button
                type="button"
                onClick={() => setShowResetConfirm(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white hover:bg-rose-50 border border-rose-200 text-[#B82E3D] text-xs font-black cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Recommencer</span>
              </button>
            )}
          </div>
        </div>

        <SaveStatusBadgeAndWarning
          isLoggedIn={Boolean(currentUserEmail)}
          status={saveStatus}
          onRetrySync={ownerKey !== 'guest' ? () => void syncCloudSavesForUser(ownerKey) : undefined}
        />

        {hasStarted && !progress?.completedAt && resumeEntry?.game && (
          <ResumeGamePromptCard
            adventureTitle={adventure.title}
            currentStepName={resumeEntry.step.titleOverride?.trim() || resumeEntry.game.title}
            completedStepsCount={completedCount}
            totalStepsCount={totalSteps}
            progressPercent={percent}
            savedAt={lastSavedAt || undefined}
            effectivePlaySeconds={totalEffectiveSeconds}
            isGuest={!currentUserEmail}
            onResume={() => onPlayStep(adventure, resumeEntry.step, resumeEntry.game!)}
            onRestartConfirmed={() => onResetAdventure(adventure.id)}
          />
        )}

        {/* Adventure Hero Card */}
        <section className={`relative overflow-hidden bg-gradient-to-b ${heroGrad} border-2 border-[#C99A3B]/55 rounded-[28px] shadow-[0_14px_34px_rgba(29,59,49,0.10)]`}>
          <ChaletAwningStrip />
          <HollySprigCorner className="top-11 right-4 opacity-85" />

          <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-5 gap-6 items-center">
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

            <div className={`${adventure.coverImageUrl ? 'md:col-span-3' : 'md:col-span-5'} space-y-4 text-left`}>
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
              </div>

              <h1 className="text-2xl sm:text-3xl font-black text-[#1D3B31] leading-tight">
                {adventure.title}
              </h1>

              {adventure.description && (
                <p className="text-sm sm:text-base text-[#5C534A] font-medium leading-relaxed whitespace-pre-line">
                  {adventure.description}
                </p>
              )}

              {/* Progress bar */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-xs font-black text-[#1D3B31]">
                  <span>Ta progression</span>
                  <span>
                    {completedCount} / {totalSteps} étape{totalSteps > 1 ? 's' : ''} ({percent}%)
                  </span>
                </div>
                <div className="w-full h-3 rounded-full bg-[#E8DFD0] overflow-hidden border border-[#C99A3B]/35">
                  <div
                    className={`h-full bg-gradient-to-r ${progressGrad} transition-all duration-500 rounded-full`}
                    style={{ width: `${percent}%` }}
                  />
                </div>
              </div>

              {/* Primary CTA */}
              {resumeEntry && resumeEntry.game && (
                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onPlayStep(adventure, resumeEntry.step, resumeEntry.game!)}
                    className="px-6 py-3.5 rounded-2xl bg-[#B82E3D] hover:bg-[#9C2331] text-white font-black text-sm shadow-md cursor-pointer transition-all active:scale-95 inline-flex items-center gap-2"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>{hasStarted ? 'Reprendre mon aventure' : 'Commencer l’aventure'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
          <CandyCaneRibbonTrim />
        </section>

        {/* Prologue */}
        {adventure.prologue && (
          <section className="bg-[#FAF6EE] border-2 border-[#C99A3B]/45 rounded-3xl p-6 sm:p-7 space-y-2.5 shadow-xs">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#8C641D]">
              <BookOpen className="w-4 h-4 text-[#B82E3D]" />
              <span>Prologue</span>
            </div>
            <p className="text-sm sm:text-base text-[#2C241E] font-medium leading-relaxed whitespace-pre-line">
              {adventure.prologue}
            </p>
          </section>
        )}

        {/* Reached Ending / Epilogue Celebration Card */}
        {reachedEnding && (
          <section className={`relative overflow-hidden bg-gradient-to-br ${endingGrad} text-[#FAF6EE] border-2 border-[#C99A3B] rounded-[28px] p-6 sm:p-8 shadow-xl space-y-5`}>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl text-[#1D3B31] flex items-center justify-center shrink-0 shadow-md" style={{ backgroundColor: tokens.highlightHex }}>
                <Trophy className="w-6 h-6" />
              </div>
              <div>
                <p className="text-[11px] font-black uppercase tracking-widest text-[#F3D27A]">
                  Épilogue débloqué
                </p>
                <h2 className="text-xl sm:text-2xl font-black">{reachedEnding.title}</h2>
              </div>
            </div>

            {reachedEnding.imageUrl && (
              <div className="rounded-2xl overflow-hidden border-2 border-[#F3D27A]/50 max-w-lg">
                <img
                  src={reachedEnding.imageUrl}
                  alt={reachedEnding.title}
                  className="w-full max-h-72 object-cover"
                />
              </div>
            )}

            <p className="text-sm sm:text-base text-[#FAF6EE]/95 leading-relaxed whitespace-pre-line">
              {reachedEnding.epilogue}
            </p>

            {(reachedEnding.rewardTitle || reachedEnding.rewardDescription || reachedEnding.rewardCode) && (
              <div className="bg-[#FAF6EE]/12 border border-[#F3D27A]/45 rounded-2xl p-4 sm:p-5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#F3D27A]">
                  <Sparkles className="w-4 h-4" />
                  <span>Ta récompense finale</span>
                </div>
                {reachedEnding.rewardTitle && (
                  <h3 className="text-base font-black text-white">{reachedEnding.rewardTitle}</h3>
                )}
                {reachedEnding.rewardDescription && (
                  <p className="text-xs sm:text-sm text-[#FAF6EE]/85 whitespace-pre-line">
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
          </section>
        )}

        {/* CARTE D'ENQUÊTE IMMERSIVE & CHEMIN SINUEUX EN POINTILLÉS */}
        <section className="space-y-4">
          <AdventureInvestigationMap
            adventure={adventure}
            stepStatuses={stepStatuses}
            progress={progress}
            onPlayStep={onPlayStep}
            onUnlockStepPassword={onUnlockStepPassword}
            onOpenInventory={() => setShowInventory(true)}
            currentStepId={progress?.currentStepId || resumeEntry?.step.id}
            isLoadingGames={isLoadingMissingGames}
          />
        </section>
      </main>

      <Footer />

      {/* SATCHEL INVENTORY MODAL (BESACE D'ENQUÊTEUR) */}
      {showInventory && (
        <AdventureSatchelModal
          adventureTitle={adventure.title}
          items={progress?.collectedItems || []}
          onClose={() => setShowInventory(false)}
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
                onClick={() => {
                  onResetAdventure(adventure.id);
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
