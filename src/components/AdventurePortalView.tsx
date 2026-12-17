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
import { OfficialShopHeader } from './OfficialShopHeader';
import { Footer } from './Footer';
import {
  CHRISTMAS_PAGE_BG,
  ChaletAwningStrip,
  CandyCaneRibbonTrim,
  FestivePineGarland,
  HollySprigCorner,
} from './common/ChristmasThemeDecor';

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
}) => {
  const [showInventory, setShowInventory] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [passwordInputs, setPasswordInputs] = useState<Record<string, string>>({});
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});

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

  const gameById = useMemo(
    () => new Map(allGames.map((g) => [g.id, g])),
    [allGames]
  );

  const completedStepIds = new Set(progress?.completedStepIds || []);
  const totalSteps = adventure.steps.length;
  const completedCount = adventure.steps.filter((s) => completedStepIds.has(s.id)).length;
  const currentUnfinishedSave = useMemo(
    () => stepSaves.find((s) => !s.completed && s.stepId === progress?.currentStepId) || stepSaves.find((s) => !s.completed),
    [stepSaves, progress?.currentStepId]
  );
  const partialFraction = currentUnfinishedSave ? (currentUnfinishedSave.progressPercent || 0) / 100 : 0;
  const percent =
    totalSteps > 0
      ? Math.min(
          100,
          Math.round(((completedCount + (completedCount < totalSteps ? partialFraction : 0)) / totalSteps) * 100)
        )
      : 0;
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
      return {
        step,
        game: gameById.get(step.gameId) || null,
        completed: completedStepIds.has(step.id),
        unlock,
      };
    });
  }, [adventure, progress, currentUserEmail, isSubscriber, isAdmin, completedGameIds, gameById]);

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
        <section className="relative overflow-hidden bg-gradient-to-b from-[#FAF6EE] via-white to-[#F7F1E5] border-2 border-[#C99A3B]/55 rounded-[28px] shadow-[0_14px_34px_rgba(29,59,49,0.10)]">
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
                    className="h-full bg-gradient-to-r from-[#21463A] to-[#B82E3D] transition-all duration-500 rounded-full"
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
          <section className="relative overflow-hidden bg-gradient-to-br from-[#21463A] via-[#275445] to-[#1A382E] text-[#FAF6EE] border-2 border-[#C99A3B] rounded-[28px] p-6 sm:p-8 shadow-xl space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[#F3D27A] text-[#1D3B31] flex items-center justify-center shrink-0 shadow-md">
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

        {/* Steps Journey */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg sm:text-xl font-black text-[#1D3B31]">
              Les étapes de ton parcours
            </h2>
            <span className="text-xs font-bold text-[#5C534A]">
              {totalSteps} étape{totalSteps > 1 ? 's' : ''}
            </span>
          </div>

          <div className="space-y-3.5">
            {stepStatuses.map(({ step, game, completed, unlock }, idx) => {
              const hideTitle = Boolean(adventure.hideFutureStepTitles && !unlock.unlocked && !completed);
              const stepTitle = hideTitle
                ? `Étape mystère n°${idx + 1}`
                : step.titleOverride?.trim() || game?.title || `Étape ${idx + 1}`;

              return (
                <div
                  key={step.id}
                  className={`rounded-3xl border-2 p-5 transition-all ${
                    completed
                      ? 'bg-[#EEF6F3] border-emerald-300/80'
                      : unlock.unlocked
                      ? 'bg-white border-[#C99A3B]/60 shadow-sm'
                      : 'bg-[#F5EFE5]/80 border-stone-300/70 opacity-90'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-2xl flex items-center justify-center font-black text-sm shrink-0 border ${
                          completed
                            ? 'bg-emerald-600 text-white border-emerald-700'
                            : unlock.unlocked
                            ? 'bg-[#21463A] text-[#F3D27A] border-[#C99A3B]'
                            : 'bg-stone-200 text-stone-500 border-stone-300'
                        }`}
                      >
                        {completed ? (
                          <CheckCircle2 className="w-5 h-5" />
                        ) : unlock.unlocked ? (
                          idx + 1
                        ) : (
                          <Lock className="w-5 h-5" />
                        )}
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] font-black uppercase tracking-wider text-[#8C641D]">
                            Étape {idx + 1}
                          </span>
                          {completed && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black">
                              Terminée
                            </span>
                          )}
                          {step.branches && step.branches.length > 0 && !hideTitle && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-black">
                              <GitBranch className="w-3 h-3" />
                              <span>Choix narratif</span>
                            </span>
                          )}
                          {step.rewardItem && !hideTitle && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FAF6EE] border border-[#C99A3B]/45 text-[#8C641D] text-[10px] font-black">
                              <Sparkles className="w-3 h-3" />
                              <span>Objet : {step.rewardItem.name}</span>
                            </span>
                          )}
                        </div>

                        <h3 className="text-base sm:text-lg font-black text-[#1D3B31]">
                          {stepTitle}
                        </h3>

                        {!hideTitle && (step.introText || game?.description) && (
                          <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed">
                            {step.introText || game?.description}
                          </p>
                        )}

                        {!unlock.unlocked && unlock.reason && (
                          <p className="text-xs font-bold text-[#8C641D] pt-1">
                            {unlock.reason}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center gap-2">
                      {unlock.unlocked && game ? (
                        <button
                          type="button"
                          onClick={() => onPlayStep(adventure, step, game)}
                          className={`w-full sm:w-auto px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-black cursor-pointer transition-all active:scale-95 inline-flex items-center justify-center gap-2 ${
                            completed
                              ? 'bg-white hover:bg-[#FAF6EE] text-[#1D3B31] border border-[#21463A]/30'
                              : 'bg-[#B82E3D] hover:bg-[#9C2331] text-white shadow-sm'
                          }`}
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>{completed ? 'Rejouer cette étape' : 'Jouer cette étape'}</span>
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-stone-200/80 text-stone-600 text-xs font-black">
                          <Lock className="w-3.5 h-3.5" />
                          <span>Verrouillée</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Inline Password Unlock Form */}
                  {!unlock.unlocked && unlock.needsPassword && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const ok = onUnlockStepPassword(
                          adventure.id,
                          step.id,
                          passwordInputs[step.id] || ''
                        );
                        if (!ok) {
                          setPasswordErrors((prev) => ({
                            ...prev,
                            [step.id]: 'Ce code ne correspond pas encore. Vérifie ton inventaire et tes indices !',
                          }));
                        } else {
                          setPasswordErrors((prev) => {
                            const next = { ...prev };
                            delete next[step.id];
                            return next;
                          });
                          setPasswordInputs((prev) => ({ ...prev, [step.id]: '' }));
                        }
                      }}
                      className="mt-4 pt-4 border-t border-stone-300/60 flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center"
                    >
                      <div className="flex-1 space-y-1">
                        {unlock.passwordHint && (
                          <p className="text-[11px] font-semibold text-[#8C641D] italic">
                            Indice : {unlock.passwordHint}
                          </p>
                        )}
                        <div className="relative">
                          <KeyRound className="w-4 h-4 text-[#8C641D] absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={passwordInputs[step.id] || ''}
                            onChange={(e) =>
                              setPasswordInputs((prev) => ({
                                ...prev,
                                [step.id]: e.target.value,
                              }))
                            }
                            placeholder="Entre le mot de passe secret..."
                            className="w-full pl-9 pr-3 py-2.5 bg-white border border-[#C99A3B]/50 rounded-xl text-xs font-bold text-[#1D3B31]"
                          />
                        </div>
                        {passwordErrors[step.id] && (
                          <p className="text-xs font-bold text-[#B82E3D]">
                            {passwordErrors[step.id]}
                          </p>
                        )}
                      </div>
                      <button
                        type="submit"
                        className="px-5 py-2.5 rounded-xl bg-[#21463A] hover:bg-[#17332A] text-[#FAF6EE] text-xs font-black cursor-pointer shrink-0"
                      >
                        Débloquer l’étape
                      </button>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <Footer />

      {/* Inventory Modal */}
      {showInventory && (
        <AdventureInventoryModal
          adventureTitle={adventure.title}
          items={progress?.collectedItems || []}
          onClose={() => setShowInventory(false)}
        />
      )}

      {/* Reset Confirmation Modal */}
      {showResetConfirm && (
        <div
          className="fixed inset-0 z-[120] bg-[#142820]/70 backdrop-blur-sm flex items-center justify-center p-4"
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
