import React, { useEffect, useState } from 'react';
import { Backpack, BookOpen, ChevronDown, ChevronUp, Clock, Compass, FileText, Play, X } from 'lucide-react';
import { AdventureItem, AdventureStep, GameItem } from '../../types';

export interface ResolvedAdventureGameTexts {
  /** Narrative step introduction (step.introText or step.description) when inside an adventure. */
  narrativeIntro: string;
  /** Original mini-game instructions/description (game.description, or fallback game.data.introText/storyIntro). */
  investigationInfo: string;
  /** True when both texts are present and identical after normalization. */
  areIdentical: boolean;
  /** True when the dedicated "Informations pour ton enquête" box should be rendered alongside the game. */
  showInvestigationInfoBox: boolean;
  /** Description prop passed down to the mini-game player component (never duplicating the box). */
  playerDescription: string;
}

/**
 * Normalizes text purely for deduplication comparison (preserves original formatting for display).
 */
export const normalizeBriefingTextForComparison = (text: string): string =>
  text
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim()
    .toLowerCase();

/**
 * Resolves the narrative intro and original mini-game description cleanly for any adventure step
 * or standalone game, guaranteeing game.description is NEVER replaced or lost and avoiding duplicates.
 */
export const resolveAdventureGameTexts = (
  game: Pick<GameItem, 'description' | 'data'>,
  activeAdventure?: Pick<AdventureItem, 'id' | 'title'> | null,
  activeAdventureStep?: Pick<AdventureStep, 'introText' | 'description'> | null
): ResolvedAdventureGameTexts => {
  const rawGameDesc = typeof game.description === 'string' ? game.description.trim() : '';
  const dataObj = (game.data && typeof game.data === 'object' ? game.data : {}) as Record<string, any>;
  const dataIntroText = typeof dataObj.introText === 'string' ? dataObj.introText.trim() : '';
  const dataStoryIntro = typeof dataObj.storyIntro === 'string' ? dataObj.storyIntro.trim() : '';
  const investigationInfo = rawGameDesc || dataIntroText || dataStoryIntro;

  if (!activeAdventure) {
    return {
      narrativeIntro: '',
      investigationInfo,
      areIdentical: false,
      showInvestigationInfoBox: false,
      playerDescription: investigationInfo,
    };
  }

  const narrativeIntro =
    (typeof activeAdventureStep?.introText === 'string' ? activeAdventureStep.introText.trim() : '') ||
    (typeof activeAdventureStep?.description === 'string' ? activeAdventureStep.description.trim() : '');

  const areIdentical =
    Boolean(narrativeIntro) &&
    Boolean(investigationInfo) &&
    normalizeBriefingTextForComparison(narrativeIntro) ===
      normalizeBriefingTextForComparison(investigationInfo);

  // When both are identical, display once in the usual narrative presentation without duplicating the box.
  if (areIdentical) {
    return {
      narrativeIntro,
      investigationInfo,
      areIdentical: true,
      showInvestigationInfoBox: false,
      playerDescription: narrativeIntro,
    };
  }

  // When investigationInfo exists and differs from narrativeIntro (or narrativeIntro is empty),
  // show narrativeIntro in the usual presentation and investigationInfo in the dedicated box.
  const showInvestigationInfoBox = Boolean(investigationInfo);
  const playerDescription = narrativeIntro;

  return {
    narrativeIntro,
    investigationInfo,
    areIdentical: false,
    showInvestigationInfoBox,
    playerDescription,
  };
};

interface InvestigationInfoPanelProps {
  content: string;
  compact?: boolean;
  collapsible?: boolean;
  className?: string;
}

/**
 * Dedicated vintage stationery card displaying the mini-game's original instructions/clues
 * ("Informations pour ton enquête") throughout the entire game, across question changes and fullscreen.
 */
export const InvestigationInfoPanel: React.FC<InvestigationInfoPanelProps> = ({
  content,
  compact = false,
  collapsible = true,
  className = '',
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);

  if (!content.trim()) return null;

  return (
    <section
      aria-label="Informations pour ton enquête"
      className={`w-full rounded-2xl border-2 border-[#C99A3B]/65 bg-gradient-to-br from-[#FBF6EA] via-[#FAF3E3] to-[#F4EAD2] shadow-[0_6px_18px_rgba(29,59,49,0.08)] overflow-hidden text-left ${className}`}
    >
      <div
        className={`flex items-center justify-between gap-2 border-b border-[#C99A3B]/30 bg-[#21463A]/[0.05] ${
          compact ? 'px-3.5 py-2' : 'px-4 py-2.5'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center justify-center w-7 h-7 rounded-xl bg-[#21463A] text-[#F3D27A] border border-[#C99A3B]/60 shadow-2xs shrink-0">
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
          <h2 className="text-xs sm:text-[13px] font-black uppercase tracking-wider text-[#1D3B31] leading-tight">
            Informations pour ton enquête
          </h2>
        </div>

        {collapsible && (
          <button
            type="button"
            onClick={() => setIsCollapsed((prev) => !prev)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold text-[#21463A] hover:bg-[#21463A]/10 transition-colors cursor-pointer shrink-0"
            aria-expanded={!isCollapsed}
          >
            <span>{isCollapsed ? 'Afficher' : 'Réduire'}</span>
            {isCollapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          </button>
        )}
      </div>

      {!isCollapsed && (
        <div className={compact ? 'px-3.5 py-3' : 'px-4 py-3.5 sm:px-5 sm:py-4'}>
          <p className="text-[#2B241D] text-xs sm:text-sm font-medium leading-relaxed whitespace-pre-line break-words select-text">
            {content}
          </p>
        </div>
      )}
    </section>
  );
};

interface AdventureStepReadingCardProps {
  adventureTitle: string;
  stepTitle: string;
  gameTypeLabel: string;
  stepIndex?: number;
  totalSteps?: number;
  narrativeIntro: string;
  investigationInfo: string;
  inventoryCount: number;
  onStartStep: () => void;
  onOpenInventory: () => void;
}

/**
 * Preliminary reading screen for adventure steps with puzzle clues/instructions.
 * Keeps the timer paused at 00:00 while the player reads the narrative and clues.
 */
export const AdventureStepReadingCard: React.FC<AdventureStepReadingCardProps> = ({
  adventureTitle,
  stepTitle,
  gameTypeLabel,
  stepIndex,
  totalSteps,
  narrativeIntro,
  investigationInfo,
  inventoryCount,
  onStartStep,
  onOpenInventory,
}) => {
  return (
    <div className="w-full max-w-2xl mx-auto py-3 sm:py-5 px-1 sm:px-2 animate-fade-in">
      <div className="bg-white/95 border-2 border-[#C99A3B]/55 rounded-3xl p-5 sm:p-7 shadow-[0_12px_30px_rgba(29,59,49,0.09)] space-y-5 text-left">
        {/* Step header */}
        <div className="space-y-2 text-center sm:text-left">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EEF6F3] border border-[#21463A]/20 text-[11px] font-black uppercase tracking-wider text-[#21463A]">
            <Compass className="w-3.5 h-3.5 text-[#8C641D]" />
            <span>
              {adventureTitle}
              {typeof stepIndex === 'number' && typeof totalSteps === 'number' && stepIndex >= 0
                ? ` · Étape ${stepIndex + 1}/${totalSteps}`
                : ''}
              {` · ${gameTypeLabel}`}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-[#1D3B31] leading-snug">{stepTitle}</h1>
        </div>

        {/* Narrative step introduction in usual presentation */}
        {narrativeIntro && (
          <div className="rounded-2xl bg-[#FAF6EE] border border-[#D8CBB4] p-4 sm:p-4.5 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#7A5922]">
              <BookOpen className="w-3.5 h-3.5" />
              <span>Carnet de route</span>
            </div>
            <p className="text-[#4A4138] text-sm leading-relaxed font-medium whitespace-pre-line break-words">
              {narrativeIntro}
            </p>
          </div>
        )}

        {/* Original mini-game instructions */}
        {investigationInfo && (
          <InvestigationInfoPanel content={investigationInfo} collapsible={false} />
        )}

        {/* Action buttons + timer reassurance */}
        <div className="pt-1 space-y-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <button
              type="button"
              onClick={onStartStep}
              className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-[#B82E3D] hover:bg-[#9C2331] text-[#FAF6EE] border border-[#F3D27A]/50 font-black text-sm shadow-md transition-all active:scale-[0.98] cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current text-[#F3D27A]" />
              <span>Commencer l’épreuve</span>
            </button>

            <button
              type="button"
              onClick={onOpenInventory}
              className="inline-flex items-center justify-center gap-2 px-4 py-3.5 rounded-2xl bg-[#21463A] hover:bg-[#17332A] text-[#FAF6EE] border border-[#C99A3B]/70 font-extrabold text-xs sm:text-sm shadow-xs transition-all active:scale-[0.98] cursor-pointer"
            >
              <Backpack className="w-4 h-4 text-[#F3D27A]" />
              <span>Inventaire</span>
              <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-[#F3D27A] text-[#1D3B31] text-[11px] font-black tabular-nums">
                {inventoryCount}
              </span>
            </button>
          </div>

          <p className="flex items-center justify-center sm:justify-start gap-1.5 text-[11px] text-[#6E6357] font-semibold">
            <Clock className="w-3.5 h-3.5 text-[#8C641D] shrink-0" />
            <span>
              Le chronomètre ne démarre qu’au lancement. Ces informations resteront consultables pendant toute l’épreuve.
            </span>
          </p>
        </div>
      </div>
    </div>
  );
};

interface InvestigationBriefingModalProps {
  title: string;
  narrativeIntro: string;
  investigationInfo: string;
  areIdentical: boolean;
  onClose: () => void;
}

/**
 * Non-destructive overlay modal allowing the player to re-read both the narrative intro and
 * "Informations pour ton enquête" at any moment (including fullscreen and Maze local fullscreen)
 * without resetting progress or losing timer seconds.
 */
export const InvestigationBriefingModal: React.FC<InvestigationBriefingModalProps> = ({
  title,
  narrativeIntro,
  investigationInfo,
  areIdentical,
  onClose,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const showSeparateInfo = Boolean(investigationInfo) && !areIdentical;

  return (
    <div
      className="fixed inset-0 z-[150] bg-[#162C24]/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Informations pour ton enquête"
    >
      <div
        className="w-full max-w-xl max-h-[88vh] flex flex-col bg-[#FAF6EE] border-2 border-[#C99A3B] rounded-3xl shadow-[0_24px_60px_rgba(16,32,26,0.45)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 bg-[#21463A] text-[#FAF6EE] border-b border-[#C99A3B]/60">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-[#FAF6EE]/10 border border-[#F3D27A]/50 text-[#F3D27A] shrink-0">
              <FileText className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-widest text-[#F3D27A]">
                Rappel de l’étape
              </p>
              <h2 className="text-sm sm:text-base font-black truncate">{title}</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-[#FAF6EE]/10 hover:bg-[#B82E3D] text-[#FAF6EE] transition-colors cursor-pointer shrink-0"
            aria-label="Fermer les informations"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 text-left">
          {narrativeIntro && (
            <div className="rounded-2xl bg-white border border-[#D8CBB4] p-4 space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#7A5922]">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Introduction de l’étape</span>
              </div>
              <p className="text-[#4A4138] text-sm leading-relaxed font-medium whitespace-pre-line break-words select-text">
                {narrativeIntro}
              </p>
            </div>
          )}

          {showSeparateInfo && (
            <InvestigationInfoPanel content={investigationInfo} collapsible={false} />
          )}

          {!narrativeIntro && !showSeparateInfo && investigationInfo && (
            <InvestigationInfoPanel content={investigationInfo} collapsible={false} />
          )}
        </div>

        <div className="px-5 py-3.5 bg-[#F2EBD9] border-t border-[#C99A3B]/35 flex items-center justify-between gap-3">
          <span className="text-[11px] font-semibold text-[#5C534A]">
            Le chronomètre est mis en pause pendant la lecture.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#17332A] text-[#FAF6EE] text-xs font-black border border-[#C99A3B]/60 transition-colors cursor-pointer shrink-0"
          >
            Reprendre la partie
          </button>
        </div>
      </div>
    </div>
  );
};
