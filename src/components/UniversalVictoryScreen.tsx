import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Backpack,
  Clock,
  Compass,
  GitBranch,
  Home,
  Lock,
  RotateCcw,
  Sparkles,
  Trophy,
  BookOpen,
} from 'lucide-react';
import {
  AdventureBranchChoice,
  AdventureItem,
  AdventureStep,
  GameItem,
  GameVictoryAnimation,
} from '../types';
import { triggerMysteryWordConfetti } from '../utils/confetti';
import { formatFrenchDateTime, normalizeRewardItem } from '../utils/adventureEngine';
import { MazeAssetBadge } from '../utils/mazeAssets';
import { ReadableDocumentCard } from './AdventureInventoryModal';
import {
  ChaletAwningStrip,
  HollySprigCorner,
  CandyCaneRibbonTrim,
} from './common/ChristmasThemeDecor';

interface VictoryStatsSummary {
  score: number;
  maxScore: number;
  timeSpent: number;
  moves?: number;
  isTimeBasedGame: boolean;
  isMoveBasedGame: boolean;
  isWordSearch: boolean;
  isCodedPhrase: boolean;
  gameType: GameItem['gameType'];
  bestScoreOfAllTime: number;
  bestMovesOfAllTime?: number;
  bestTimeOfAllTime?: number;
  previousBestScore: number;
  previousBestMoves?: number;
  previousBestTime?: number;
  isNewRecord?: boolean;
  isTiedRecord?: boolean;
  isWorseThanBest?: boolean;
  isNewTimeRecord?: boolean;
  isTiedTimeRecord?: boolean;
  isSlowerThanBest?: boolean;
}

interface UniversalVictoryScreenProps {
  game: GameItem;
  playerName: string;
  userFirstName?: string;
  currentUserEmail?: string;
  stats: VictoryStatsSummary;
  /** Optional model-specific visual reveal (Nonogram art, SlidingPuzzle image, WordSearch list, CodedPhrase quote, WhoAmI answer) */
  gameRevealContent?: React.ReactNode;
  /** Resolved next game (from active adventure step, game.sequel, or game.victory.nextGameId) */
  nextGame?: GameItem | null;
  nextGameLabel?: string;
  nextGameTransitionText?: string;
  nextGameTransitionImageUrl?: string;
  nextGameScheduledAt?: string;
  /** Active adventure context (if playing inside an adventure) */
  activeAdventure?: AdventureItem | null;
  activeAdventureStep?: AdventureStep | null;
  collectedItemsCount?: number;
  onOpenInventory?: (itemId?: string) => void;
  onSelectBranchChoice?: (choice: AdventureBranchChoice) => void;
  onGoToNextGame?: (nextGame: GameItem) => void;
  onOpenAdventure?: (adventureId: string) => void;
  onReplay: () => void;
  onBackToPortal?: () => void;
  onOpenMemberDashboard?: () => void;
  onOpenSaveProgress?: () => void;
}

const formatDuration = (sec: number): string => {
  if (!sec || sec <= 0) return '0s';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m === 0) return `${s}s`;
  if (s === 0) return `${m} min`;
  return `${m} min ${s}s`;
};

export const UniversalVictoryScreen: React.FC<UniversalVictoryScreenProps> = ({
  game,
  playerName,
  userFirstName,
  currentUserEmail,
  stats,
  gameRevealContent,
  nextGame,
  nextGameLabel,
  nextGameTransitionText,
  nextGameTransitionImageUrl,
  nextGameScheduledAt,
  activeAdventure,
  activeAdventureStep,
  collectedItemsCount = 0,
  onOpenInventory,
  onSelectBranchChoice,
  onGoToNextGame,
  onOpenAdventure,
  onReplay,
  onBackToPortal,
  onOpenMemberDashboard,
  onOpenSaveProgress,
}) => {
  const victory = game.victory || {};
  const animation: GameVictoryAnimation = victory.animation || 'sparkles';

  useEffect(() => {
    if (animation === 'confetti') {
      const timer = setTimeout(() => {
        triggerMysteryWordConfetti();
      }, 280);
      return () => clearTimeout(timer);
    }
  }, [animation]);

  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);

  const hasBranches = Boolean(
    activeAdventure &&
      activeAdventureStep &&
      activeAdventureStep.branches &&
      activeAdventureStep.branches.length > 0
  );

  const isScheduledFuture = Boolean(
    nextGameScheduledAt && !Number.isNaN(Date.parse(nextGameScheduledAt)) && Date.now() < Date.parse(nextGameScheduledAt)
  );

  // Tutoiement fallback titles & messages
  const displayTitle =
    victory.title?.trim() ||
    (game.gameType === 'who_am_i' && game.data?.successTitle?.trim()) ||
    'Bravo, tu as réussi !';

  const displayMessage =
    victory.message?.trim() ||
    `Super travail ${playerName}, tu as terminé « ${game.title} » avec brio !`;

  const displayStory =
    victory.story?.trim() ||
    (game.gameType === 'who_am_i' && game.data?.successMessage?.trim()) ||
    (game.gameType === 'maze' && game.data?.victoryText?.trim()) ||
    (game.gameType === 'logigramme' && game.data?.conclusion?.trim()) ||
    '';

  const displayImageUrl =
    victory.imageUrl?.trim() ||
    (game.gameType === 'who_am_i' && game.data?.revealImageUrl?.trim()) ||
    (game.gameType === 'logigramme' && game.data?.revealImageUrl?.trim()) ||
    '';

  const hideStats =
    Boolean(victory.hideStats) ||
    Boolean(activeAdventure) ||
    game.gameType === 'who_am_i' ||
    game.gameType === 'logigramme';
  const replayLabel = victory.replayLabel?.trim() || 'Rejouer une partie';
  const returnLabel =
    victory.returnLabel?.trim() ||
    (activeAdventure ? 'Retour à l’aventure' : 'Retour au Salon de jeux');

  const resolvedNextLabel =
    nextGameLabel?.trim() ||
    activeAdventureStep?.continueButtonLabel?.trim() ||
    game.sequel?.buttonLabel?.trim() ||
    victory.nextGameLabel?.trim() ||
    (nextGame ? `Poursuivre vers « ${nextGame.title} »` : 'Poursuivre l’aventure');

  const resolvedTransitionText =
    nextGameTransitionText?.trim() ||
    activeAdventureStep?.transitionText?.trim() ||
    game.sequel?.transitionText?.trim() ||
    '';

  // Deduplication rules:
  // 1. Always preserve the transition text inside « La suite de l’histoire » when it exists.
  // 2. If victory message and transition text are identical, prioritize transition text in the story box and hide duplicate header message.
  // 3. Avoid duplicating story text when identical to transition text or shown header message.
  const normText = (t: string) => t.replace(/\s+/g, ' ').trim().toLowerCase();
  const finalTransitionText = resolvedTransitionText;
  const isMessageDuplicateOfTransition = Boolean(
    finalTransitionText &&
      displayMessage &&
      normText(displayMessage) === normText(finalTransitionText)
  );
  const headerMessage = isMessageDuplicateOfTransition ? '' : displayMessage;
  const dedupedStory =
    displayStory &&
    (!finalTransitionText || normText(displayStory) !== normText(finalTransitionText)) &&
    (!headerMessage || normText(displayStory) !== normText(headerMessage))
      ? displayStory
      : '';

  const resolvedTransitionImageUrl =
    nextGameTransitionImageUrl?.trim() ||
    activeAdventureStep?.transitionImageUrl?.trim() ||
    game.sequel?.transitionImageUrl?.trim() ||
    '';

  const hasNarrativeBoxContent = Boolean(
    dedupedStory || finalTransitionText || resolvedTransitionImageUrl
  );

  const rewardItem = activeAdventureStep
    ? normalizeRewardItem(activeAdventureStep.rewardItem, activeAdventureStep.id)
    : undefined;
  const isFinalAdventureStep = Boolean(activeAdventure && !hasBranches && !nextGame && onOpenAdventure);
  const hasContinuationBlock = Boolean(
    hasBranches ||
    nextGame ||
    finalTransitionText ||
    resolvedTransitionImageUrl ||
    isFinalAdventureStep
  );
  const hasLeftColumnContent = Boolean(
    dedupedStory || hasContinuationBlock || displayImageUrl || gameRevealContent
  );
  const hasRightColumnContent = Boolean(
    rewardItem || !hideStats || (!currentUserEmail && onOpenSaveProgress)
  );
  const useTwoColumnDesktop = hasLeftColumnContent && hasRightColumnContent;

  const renderNextStepCta = () => {
    if (hasBranches || !nextGame || !onGoToNextGame) return null;
    if (isScheduledFuture) {
      return (
        <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs sm:text-sm font-black">
          <Clock className="w-4 h-4 text-amber-700 shrink-0" />
          <span>
            La suite « {nextGame.title} » se débloquera le{' '}
            {formatFrenchDateTime(nextGameScheduledAt!)}
          </span>
        </div>
      );
    }
    return (
      <button
        type="button"
        onClick={() => onGoToNextGame(nextGame)}
        className="w-full sm:w-auto px-7 py-3.5 bg-[#21463A] hover:bg-[#17332A] text-[#FAF6EE] border-2 border-[#C99A3B]/70 font-black rounded-2xl text-sm shadow-md cursor-pointer transition-all active:scale-95 inline-flex items-center justify-center gap-2"
      >
        <span>{resolvedNextLabel}</span>
        <ArrowRight className="w-4 h-4 text-[#F3D27A]" />
      </button>
    );
  };

  return (
    <div className="relative w-full max-w-5xl mx-auto overflow-hidden bg-gradient-to-b from-[#FAF6EE] via-white to-[#F7F1E5] border-2 border-[#C99A3B]/55 rounded-[28px] shadow-[0_14px_34px_rgba(29,59,49,0.10)] animate-fade-in">
      <ChaletAwningStrip />
      <HollySprigCorner className="top-11 right-4 opacity-85" />

      <div className="relative z-10 p-5 sm:p-7 lg:p-8 space-y-5 lg:space-y-6">
        {/* 1. COMPACT PERSONALIZED VICTORY HEADER (FULL-WIDTH ON DESKTOP) */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 border-b border-[#C99A3B]/25 text-center sm:text-left">
          <div className="w-14 h-14 sm:w-16 sm:h-16 bg-[#21463A] text-[#F3D27A] border-2 border-[#C99A3B]/65 rounded-2xl flex items-center justify-center mx-auto sm:mx-0 shrink-0 shadow-inner">
            <Trophy className="w-7 h-7 sm:w-8 sm:h-8 text-[#F3D27A]" />
          </div>

          <div className="flex-1 min-w-0 space-y-1.5 pr-6">
            {activeAdventure && (
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#21463A]">
                <Compass className="w-3.5 h-3.5 text-[#B82E3D]" />
                <span>Aventure · {activeAdventure.title}</span>
              </div>
            )}
            <h2 className="text-xl sm:text-2xl lg:text-3xl font-black text-[#1D3B31] leading-tight">
              {displayTitle}
            </h2>
            {headerMessage && (
              <p className="text-sm text-[#5C534A] font-semibold leading-relaxed text-pretty whitespace-pre-line">
                {headerMessage}
              </p>
            )}
          </div>
        </div>

        {/* 2. MAIN CONTENT GRID (BALANCED 2-COLUMN LAYOUT ON PC, STACKED ON MOBILE) */}
        <div
          className={
            useTwoColumnDesktop
              ? 'grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch'
              : 'max-w-2xl mx-auto space-y-5'
          }
        >
          {/* LEFT COLUMN: STORY, REVEAL & NEXT STEP / BRANCH CHOICES */}
          {hasLeftColumnContent && (
            <div className={useTwoColumnDesktop ? 'lg:col-span-7 space-y-4 text-left' : 'space-y-4 text-left'}>
              {/* OPTIONAL VICTORY ILLUSTRATION */}
              {displayImageUrl && (
                <div className="rounded-3xl overflow-hidden border-2 border-[#C99A3B]/45 bg-white shadow-sm">
                  <img
                    src={displayImageUrl}
                    alt={displayTitle}
                    className="w-full max-h-72 object-contain mx-auto bg-[#FAF6EE]"
                  />
                </div>
              )}

              {/* MODEL-SPECIFIC VISUAL REVEAL */}
              {gameRevealContent}

              {/* NARRATIVE STORY + CONTINUATION CTA (NEVER RENDER EMPTY STORY CARD) */}
              {hasNarrativeBoxContent ? (
                <div className="bg-gradient-to-br from-[#FAF6EE] via-[#FDFBF7] to-[#EEF6F3] border-2 border-[#C99A3B]/45 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
                  <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-wider text-[#8C641D]">
                    <BookOpen className="w-4 h-4 text-[#B82E3D]" />
                    <span>La suite de l’histoire</span>
                  </div>

                  {dedupedStory && (
                    <p className="text-sm sm:text-base text-[#2C241E] font-medium leading-relaxed whitespace-pre-line">
                      {dedupedStory}
                    </p>
                  )}

                  {resolvedTransitionImageUrl && (
                    <div className="rounded-2xl overflow-hidden border border-[#C99A3B]/40 bg-white">
                      <img
                        src={resolvedTransitionImageUrl}
                        alt="Transition vers la suite"
                        className="w-full max-h-56 object-cover"
                      />
                    </div>
                  )}

                  {finalTransitionText && (
                    <p
                      className={`text-sm sm:text-base text-[#1D3B31] font-medium leading-relaxed whitespace-pre-line ${
                        dedupedStory ? 'pt-3 border-t border-[#C99A3B]/25' : ''
                      }`}
                    >
                      {finalTransitionText}
                    </p>
                  )}

                  {!hasBranches && nextGame && onGoToNextGame && (
                    <div className="pt-2">{renderNextStepCta()}</div>
                  )}
                </div>
              ) : (
                !hasBranches && nextGame && onGoToNextGame && (
                  <div className="pt-1">{renderNextStepCta()}</div>
                )
              )}

              {/* BRANCHING CHOICES */}
              {hasBranches && activeAdventureStep?.branches && onSelectBranchChoice && (
                <div className="text-left bg-[#EEF6F3] border-2 border-[#21463A]/25 rounded-3xl p-5 sm:p-6 space-y-4">
                  <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#21463A]">
                    <GitBranch className="w-4 h-4 text-[#B82E3D]" />
                    <span>À toi de choisir la suite</span>
                  </div>
                  {activeAdventureStep.branchPrompt && (
                    <p className="text-sm sm:text-base font-bold text-[#1D3B31] whitespace-pre-line leading-relaxed">
                      {activeAdventureStep.branchPrompt}
                    </p>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {activeAdventureStep.branches.map((choice) => {
                      const isSelected = selectedBranchId === choice.id;
                      return (
                        <button
                          key={choice.id}
                          type="button"
                          onClick={() => {
                            setSelectedBranchId(choice.id);
                            onSelectBranchChoice(choice);
                          }}
                          className={`text-left p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between gap-2 active:scale-[0.98] ${
                            isSelected
                              ? 'bg-[#21463A] text-[#FAF6EE] border-[#C99A3B] shadow-md'
                              : 'bg-white hover:bg-[#FAF6EE] text-[#1D3B31] border-[#21463A]/20 hover:border-[#B82E3D]'
                          }`}
                        >
                          <div className="space-y-1.5">
                            {choice.transitionImageUrl && (
                              <img
                                src={choice.transitionImageUrl}
                                alt={choice.label}
                                className="w-full h-28 object-cover rounded-xl mb-2"
                              />
                            )}
                            <div className="font-black text-sm flex items-center justify-between gap-2">
                              <span>{choice.label}</span>
                              <ArrowRight className="w-4 h-4 shrink-0 text-[#B82E3D]" />
                            </div>
                            {choice.description && (
                              <p
                                className={`text-xs leading-relaxed ${
                                  isSelected ? 'text-[#FAF6EE]/85' : 'text-[#5C534A]'
                                }`}
                              >
                                {choice.description}
                              </p>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* FINAL ADVENTURE STEP -> EPILOGUE CTA */}
              {isFinalAdventureStep && activeAdventure && onOpenAdventure && (
                <div className="bg-gradient-to-r from-[#21463A] to-[#2C5B4B] text-[#FAF6EE] border-2 border-[#C99A3B] rounded-3xl p-5 sm:p-6 space-y-3 shadow-md">
                  <p className="text-xs font-black uppercase tracking-widest text-[#F3D27A]">
                    Étape finale accomplie !
                  </p>
                  <p className="text-sm font-semibold">
                    Tu as terminé cette aventure ! Découvre maintenant l’épilogue et ta récompense finale.
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenAdventure(activeAdventure.id)}
                    className="px-6 py-3 rounded-2xl bg-[#F3D27A] hover:bg-[#E7C261] text-[#1D3B31] font-black text-sm cursor-pointer transition-all active:scale-95 inline-flex items-center gap-2"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Découvrir l’épilogue de l’aventure</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* RIGHT COLUMN: EARNED REWARD ITEM + STATS + GUEST SAVE */}
          {hasRightColumnContent && (
            <div className={useTwoColumnDesktop ? 'lg:col-span-5 space-y-4 text-left' : 'space-y-4 text-center'}>
              {/* EARNED VIRTUAL ITEM / CLUE IN ADVENTURE */}
              {rewardItem && (
                <div className="text-left bg-gradient-to-br from-[#FFFDF7] to-[#F7EEDB] border-2 border-[#C99A3B] rounded-3xl p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#8C641D]">
                      <Sparkles className="w-4 h-4 text-[#B82E3D]" />
                      <span>Nouvel objet d’inventaire</span>
                    </span>
                    {onOpenInventory && (
                      <button
                        type="button"
                        onClick={() => onOpenInventory(rewardItem.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#21463A] hover:bg-[#17332A] text-[#FAF6EE] text-[11px] font-black cursor-pointer transition-colors"
                      >
                        <Backpack className="w-3.5 h-3.5 text-[#F3D27A]" />
                        <span>Examiner · Inventaire ({collectedItemsCount})</span>
                      </button>
                    )}
                  </div>
                  <div className="flex items-start gap-3.5">
                    <div className="w-14 h-14 rounded-2xl bg-white border border-[#C99A3B]/50 flex items-center justify-center shrink-0 overflow-hidden shadow-xs">
                      {rewardItem.imageUrl ? (
                        <img
                          src={rewardItem.imageUrl}
                          alt={rewardItem.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <MazeAssetBadge
                          asset={{
                            kind: 'svg',
                            svgId: (rewardItem.iconSvgId as any) || 'key',
                          }}
                          size={38}
                        />
                      )}
                    </div>
                    <div className="space-y-1 flex-1 min-w-0">
                      <h3 className="text-base font-black text-[#1D3B31]">{rewardItem.name}</h3>
                      {rewardItem.description && (
                        <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed">
                          {rewardItem.description}
                        </p>
                      )}
                      {rewardItem.secretValue && (
                        <p className="text-xs font-mono font-black text-[#1D3B31] bg-[#EEF6F3] border border-[#21463A]/20 rounded-xl px-3 py-1.5 mt-2 inline-block">
                          Code / Indice : {rewardItem.secretValue}
                        </p>
                      )}
                    </div>
                  </div>
                  {rewardItem.readableContent && (
                    <ReadableDocumentCard
                      readableContent={rewardItem.readableContent}
                      itemId={rewardItem.id}
                      compact
                    />
                  )}
                </div>
              )}

              {/* GAME STATS CARD */}
              {!hideStats && (
                <div className="bg-white/95 border border-[#C99A3B]/35 rounded-3xl p-4 sm:p-5 space-y-3 shadow-2xs text-center">
                  <p className="text-[10px] font-black uppercase tracking-widest text-[#7A6F63]">
                    Tes statistiques de partie
                  </p>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <div className="bg-[#FDFBF7] border border-[#C99A3B]/30 px-3 py-2.5 rounded-2xl">
                      <div className="text-[10px] uppercase tracking-wider font-extrabold text-[#7A6F63]">
                        Temps
                      </div>
                      <div className="text-base font-black text-[#1D3B31] font-mono">
                        {formatDuration(stats.timeSpent)}
                      </div>
                    </div>

                    {!stats.isMoveBasedGame && (!stats.isTimeBasedGame || stats.isWordSearch) && (
                      <div className="bg-[#FDFBF7] border border-[#C99A3B]/30 px-3 py-2.5 rounded-2xl">
                        <div className="text-[10px] uppercase tracking-wider font-extrabold text-[#7A6F63]">
                          {stats.isWordSearch ? 'Mots' : 'Score'}
                        </div>
                        <div className="text-base font-black text-[#B82E3D]">
                          {stats.score} / {stats.maxScore}
                        </div>
                      </div>
                    )}

                    {stats.moves !== undefined && (
                      <div className="bg-[#FDFBF7] border border-[#C99A3B]/30 px-3 py-2.5 rounded-2xl">
                        <div className="text-[10px] uppercase tracking-wider font-extrabold text-[#7A6F63]">
                          {stats.gameType === 'secret_code' ? 'Essais' : 'Coups'}
                        </div>
                        <div className="text-base font-black text-[#B82E3D]">
                          {stats.moves}
                        </div>
                      </div>
                    )}

                    <div className="bg-[#FAF6EE] border border-[#C99A3B]/40 px-3 py-2.5 rounded-2xl">
                      <div className="text-[10px] uppercase tracking-wider font-extrabold text-[#8C641D]">
                        Ton record
                      </div>
                      <div className="text-sm sm:text-base font-black text-[#1D3B31]">
                        {stats.isTimeBasedGame
                          ? formatDuration(stats.bestTimeOfAllTime || stats.timeSpent)
                          : stats.isMoveBasedGame
                          ? `${stats.bestMovesOfAllTime ?? stats.moves ?? 1} ${stats.gameType === 'secret_code' ? 'essais' : 'coups'}`
                          : `${stats.bestScoreOfAllTime} / ${stats.maxScore}`}
                      </div>
                    </div>
                  </div>

                  {(stats.isNewTimeRecord || stats.isNewRecord) && (
                    <p className="text-xs font-bold text-emerald-700">
                      Nouveau record personnel{userFirstName ? `, bravo ${userFirstName}` : ''} !
                    </p>
                  )}
                </div>
              )}

              {/* GUEST SAVE BANNER */}
              {!currentUserEmail && onOpenSaveProgress && (
                <div className="bg-[#FFF0F3] border border-[#FECDD3] rounded-2xl p-4 text-center space-y-2.5">
                  <div className="flex items-center justify-center gap-2 text-xs font-black text-[#B82E3D] uppercase tracking-wider">
                    <Sparkles className="w-4 h-4" />
                    <span>Sauvegarde ta progression</span>
                  </div>
                  <p className="text-xs text-[#5C534A] font-medium leading-relaxed">
                    Connecte-toi ou crée ton compte gratuit pour garder tes scores et reprendre tes aventures sur tous tes appareils.
                  </p>
                  <button
                    type="button"
                    onClick={onOpenSaveProgress}
                    className="px-5 py-2.5 bg-[#B82E3D] hover:bg-[#9C2331] text-white font-black rounded-2xl text-xs shadow-sm cursor-pointer transition-all active:scale-95 inline-flex items-center gap-1.5"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Sauvegarder ma progression</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 3. SECONDARY ACTION FOOTER BAR */}
        <div className="pt-4 border-t border-[#C99A3B]/25 flex flex-wrap items-center justify-center sm:justify-between gap-3">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={onReplay}
              className="w-full sm:w-auto px-5 py-2.5 bg-[#B82E3D] hover:bg-[#9C2331] text-white font-black rounded-2xl text-xs sm:text-sm shadow-sm cursor-pointer transition-all active:scale-95 flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{replayLabel}</span>
            </button>

            {activeAdventure && onOpenAdventure ? (
              <button
                type="button"
                onClick={() => onOpenAdventure(activeAdventure.id)}
                className="w-full sm:w-auto px-5 py-2.5 bg-white hover:bg-[#EEF6F3] border border-[#C99A3B]/45 text-[#1D3B31] font-black rounded-2xl text-xs sm:text-sm shadow-2xs cursor-pointer transition-all active:scale-95 flex items-center justify-center gap-2"
              >
                <Compass className="w-4 h-4 text-[#B82E3D]" />
                <span>{returnLabel}</span>
              </button>
            ) : (
              onBackToPortal && (
                <button
                  type="button"
                  onClick={onBackToPortal}
                  className="w-full sm:w-auto px-5 py-2.5 bg-white hover:bg-[#EEF6F3] border border-[#C99A3B]/45 text-[#1D3B31] font-black rounded-2xl text-xs sm:text-sm shadow-2xs cursor-pointer transition-all active:scale-95 flex items-center justify-center gap-2"
                >
                  <Home className="w-4 h-4 text-[#B82E3D]" />
                  <span>{returnLabel}</span>
                </button>
              )
            )}
          </div>

          {currentUserEmail && onOpenMemberDashboard && !activeAdventure && (
            <button
              type="button"
              onClick={onOpenMemberDashboard}
              className="w-full sm:w-auto px-5 py-2.5 bg-[#21463A] hover:bg-[#19362C] text-[#FAF6EE] border border-[#C99A3B]/45 font-black rounded-2xl text-xs sm:text-sm cursor-pointer transition-colors"
            >
              <span>Accéder à mes jeux</span>
            </button>
          )}
        </div>
      </div>
      <CandyCaneRibbonTrim />
    </div>
  );
};
