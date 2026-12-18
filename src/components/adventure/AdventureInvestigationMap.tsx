import React, { useEffect, useMemo, useState } from 'react';
import {
  Backpack,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  GitBranch,
  HelpCircle,
  KeyRound,
  Lock,
  Play,
  RotateCcw,
  ScrollText,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  AdventureBranchChoice,
  AdventureItem,
  AdventureProgressEntry,
  AdventureStep,
  AdventureVirtualItem,
  GameItem,
  GameType,
} from '../../types';
import { StepUnlockResult } from '../../utils/adventureEngine';
import { MazeAssetBadge } from '../../utils/mazeAssets';
import { getGameTypeLabel } from '../../utils/categoriesAndUrls';

interface AdventureInvestigationMapProps {
  adventure: AdventureItem;
  stepStatuses: Array<{
    step: AdventureStep;
    game: GameItem | null;
    completed: boolean;
    unlock: StepUnlockResult;
  }>;
  progress?: AdventureProgressEntry | null;
  onPlayStep: (adventure: AdventureItem, step: AdventureStep, game: GameItem) => void;
  onUnlockStepPassword: (adventureId: string, stepId: string, password: string) => boolean;
  onOpenInventory: () => void;
  currentStepId?: string;
  isLoadingGames?: boolean;
  className?: string;
}

/**
 * Illustrated SVG Icons representing each game model in the investigation universe.
 */
export const StepGameTypeIcon: React.FC<{
  gameType?: GameType | string;
  size?: number;
  className?: string;
  color?: string;
}> = ({ gameType, size = 24, className = '', color = 'currentColor' }) => {
  switch (gameType) {
    case 'maze':
    case 'maze_quiz':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <rect x="3" y="3" width="18" height="18" rx="3" strokeWidth="2" />
          <path d="M7 3v6h4v4h-4v4" />
          <path d="M17 21v-6h-4v-4h4V7" />
          <circle cx="7" cy="17" r="1.2" fill={color} />
          <path d="M17 7l2-2" strokeWidth="2.5" />
        </svg>
      );
    case 'wordsearch':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <rect x="3" y="3" width="18" height="18" rx="3" strokeWidth="2" />
          <path d="M7 8h10" />
          <path d="M7 12h10" />
          <path d="M7 16h6" />
          <circle cx="16" cy="16" r="2.5" strokeWidth="1.8" fill="rgba(201,154,59,0.2)" />
        </svg>
      );
    case 'quiz':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <path d="M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2z" />
          <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
          <circle cx="12" cy="17" r="1" fill={color} />
        </svg>
      );
    case 'logigramme':
    case 'logicgrid':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <path d="M3 9h18" />
          <path d="M3 15h18" />
          <path d="M9 3v18" />
          <path d="M15 3v18" />
          <path d="M5.5 6l1.5 1.5 3-3" strokeWidth="2" />
          <path d="M11 11.5l2 2" />
          <path d="M13 11.5l-2 2" />
        </svg>
      );
    case 'coded_phrase':
    case 'cryptogram':
    case 'phrase':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <circle cx="12" cy="12" r="9" strokeWidth="2" />
          <path d="M12 7v5l3 3" />
          <circle cx="12" cy="12" r="2" fill={color} />
          <path d="M7 12h2" />
          <path d="M15 12h2" />
          <path d="M12 15v2" />
        </svg>
      );
    case 'secret_code':
    case 'digital_lock':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <rect x="5" y="11" width="14" height="10" rx="3" strokeWidth="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
          <circle cx="12" cy="16" r="1.5" fill={color} />
          <path d="M12 17.5v1.5" strokeWidth="2" />
        </svg>
      );
    case 'who_am_i':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <path d="M12 3a4 4 0 0 0-4 4c0 1.5.8 2.8 2 3.5V13h4v-2.5c1.2-.7 2-2 2-3.5a4 4 0 0 0-4-4z" />
          <path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2" />
          <circle cx="16.5" cy="8.5" r="3.5" strokeWidth="2" fill="rgba(243,210,122,0.2)" />
          <path d="M19 11l2 2" strokeWidth="2.5" />
        </svg>
      );
    case 'association':
    case 'memory':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <rect x="3" y="5" width="8" height="11" rx="2" />
          <rect x="13" y="8" width="8" height="11" rx="2" />
          <path d="M7 10h.01" strokeWidth="3" />
          <path d="M17 13h.01" strokeWidth="3" />
          <path d="M11 10.5c1 0 1.5 3 2 3" strokeDasharray="2 2" />
        </svg>
      );
    case 'hidden_objects':
    case 'spot_difference':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <circle cx="11" cy="11" r="7" strokeWidth="2" />
          <path d="M21 21l-4.35-4.35" strokeWidth="2.5" />
          <path d="M11 8v2m0 2v.01" strokeWidth="2" />
        </svg>
      );
    case 'slidingpuzzle':
    case 'jigsaw':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <path d="M19.439 7.85c0-1.57-.96-2.85-2.439-2.85v-2H5v18h12v-2c1.479 0 2.439-1.28 2.439-2.85 0-1.42-.77-2.58-1.939-2.8 1.169-.22 1.939-1.38 1.939-2.8 0-1.42-.77-2.58-1.939-2.8 1.169-.22 1.939-1.38 1.939-2.8z" />
          <circle cx="9" cy="9" r="1.5" fill={color} />
        </svg>
      );
    case 'true_false':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <path d="M12 3v18" />
          <path d="M5 7l7-2 7 2" />
          <path d="M5 7v4a3 3 0 0 0 6 0V7" />
          <path d="M13 7v4a3 3 0 0 0 6 0V7" />
        </svg>
      );
    case 'nonogram':
    case 'crossword':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <path d="M9 3v18" />
          <path d="M15 3v18" />
          <path d="M3 9h18" />
          <path d="M3 15h18" />
          <rect x="9" y="9" width="6" height="6" fill={color} />
        </svg>
      );
    default:
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <circle cx="12" cy="12" r="9" />
          <polygon points="12 8 8 16 12 14 16 16 12 8" fill={color} />
        </svg>
      );
  }
};

/**
 * Validation ink stamp for completed investigation steps.
 */
const InvestigationValidationStamp: React.FC<{
  label?: string;
  angle?: number;
  color?: 'burgundy' | 'emerald' | 'gold';
}> = ({ label = 'RÉSOLU', angle = -12, color = 'burgundy' }) => {
  const colorClasses = {
    burgundy: 'text-[#B82E3D] border-[#B82E3D]',
    emerald: 'text-[#1D5E46] border-[#1D5E46]',
    gold: 'text-[#8C641D] border-[#8C641D]',
  }[color];

  return (
    <div
      className={`absolute -top-2.5 -right-2.5 z-20 pointer-events-none select-none transition-transform duration-300 transform ${colorClasses}`}
      style={{ transform: `rotate(${angle}deg)` }}
      aria-label="Tampon de validation"
    >
      <div className="px-1.5 py-0.5 rounded border border-dashed text-[9px] font-black tracking-widest uppercase bg-white/95 shadow-2xs backdrop-blur-[1px] flex items-center gap-0.5">
        <Check className="w-2.5 h-2.5 stroke-[3]" />
        <span>{label}</span>
      </div>
    </div>
  );
};

interface NodeCoordinate {
  stepId: string;
  idx: number;
  xPercent: number; // 0..100
  yPx: number; // px from top
  row: number;
  col: number;
}

export const AdventureInvestigationMap: React.FC<AdventureInvestigationMapProps> = ({
  adventure,
  stepStatuses,
  progress,
  onPlayStep,
  onUnlockStepPassword,
  onOpenInventory,
  currentStepId,
  isLoadingGames = false,
  className = '',
}) => {
  const steps = adventure.steps;

  // Responsive state for Desktop vs Mobile layout
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  useEffect(() => {
    const handleResize = () => {
      setIsDesktop(window.innerWidth >= 1024);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Determine active step (current unfinished or selected)
  const activeStep = useMemo(() => {
    if (currentStepId) {
      const match = stepStatuses.find((s) => s.step.id === currentStepId);
      if (match) return match;
    }
    const firstUnlockedUnfinished = stepStatuses.find(
      (s) => s.unlock.unlocked && !s.completed
    );
    if (firstUnlockedUnfinished) return firstUnlockedUnfinished;
    return stepStatuses[0] || null;
  }, [currentStepId, stepStatuses]);

  // Selected step for detailed inspector dossier
  const [selectedStepId, setSelectedStepId] = useState<string>(() => {
    return activeStep?.step.id || steps[0]?.id || '';
  });

  // Reset selected step whenever switching to a different adventure or if selected step no longer exists
  useEffect(() => {
    if (!steps.some((s) => s.id === selectedStepId)) {
      setSelectedStepId(activeStep?.step.id || steps[0]?.id || '');
    }
  }, [adventure.id, steps, selectedStepId, activeStep?.step.id]);

  // Password submission state for locked steps
  const [passwordInput, setPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const selectedStatus = useMemo(() => {
    return stepStatuses.find((s) => s.step.id === selectedStepId) || activeStep;
  }, [stepStatuses, selectedStepId, activeStep]);

  // Map theme colors and background
  const theme = adventure.mapTheme || {};
  const mapBgColor = theme.backgroundColor || adventure.mapBackgroundColor || '#FAF6EE';
  const primaryColor = theme.primaryColor || '#1D3B31';
  const accentColor = theme.accentColor || '#C99A3B';
  const customBgUrl = theme.mapBackgroundImageUrl || adventure.mapBackgroundImageUrl;

  // COMPUTE LAYOUT COORDINATES FOR NODES
  // Desktop: Multi-row horizontal serpentine (fits on screen without zoom/scroll)
  // Mobile: Single vertical winding column
  const { nodes, totalHeight, connections } = useMemo(() => {
    const layoutNodes: NodeCoordinate[] = [];
    const layoutConnections: Array<{
      fromId: string;
      toId: string;
      fromPos: { x: number; y: number };
      toPos: { x: number; y: number };
      isCompleted: boolean;
      customPath?: string;
    }> = [];

    const nodePositions = new Map<string, { x: number; y: number }>();
    const completedSet = new Set(
      stepStatuses.filter((s) => s.completed).map((s) => s.step.id)
    );

    if (isDesktop) {
      // DESKTOP HORIZONTAL SERPENTINE ON MULTIPLE ROWS
      const n = steps.length;
      const colsPerRow = n <= 4 ? Math.max(2, n) : n <= 6 ? 3 : 4;
      const totalRows = Math.ceil(n / colsPerRow);

      // Heights: compact so it always fits without scrolling
      const rowGap = totalRows === 1 ? 0 : 170;
      const startY = totalRows === 1 ? 120 : 85;
      const calculatedHeight = totalRows === 1 ? 240 : startY + (totalRows - 1) * rowGap + 90;

      for (let i = 0; i < n; i++) {
        const row = Math.floor(i / colsPerRow);
        const colInRow = i % colsPerRow;
        const isReversed = row % 2 === 1; // Odd rows go Right-to-Left!

        const effectiveCol = isReversed ? colsPerRow - 1 - colInRow : colInRow;

        // Spread columns evenly across 15% to 85% width
        const leftPadding = 16;
        const rightPadding = 84;
        const xPercent =
          colsPerRow === 1
            ? 50
            : leftPadding + (effectiveCol / (colsPerRow - 1)) * (rightPadding - leftPadding);

        const yPx = startY + row * rowGap;

        const pos = { x: xPercent, y: yPx };
        nodePositions.set(steps[i].id, pos);

        layoutNodes.push({
          stepId: steps[i].id,
          idx: i,
          xPercent,
          yPx,
          row,
          col: effectiveCol,
        });
      }

      // Generate desktop connections (horizontal links + graceful outer U-turns)
      for (let i = 0; i < n - 1; i++) {
        const fromSt = steps[i];
        const toSt = steps[i + 1];
        const fromPos = nodePositions.get(fromSt.id);
        const toPos = nodePositions.get(toSt.id);
        if (!fromPos || !toPos) continue;

        const fromRow = Math.floor(i / colsPerRow);
        const toRow = Math.floor((i + 1) / colsPerRow);
        const isFromDone = completedSet.has(fromSt.id);

        if (fromRow === toRow) {
          // Horizontal straight line between adjacent nodes in the same row
          const customPath = `M ${fromPos.x} ${fromPos.y} L ${toPos.x} ${toPos.y}`;
          layoutConnections.push({
            fromId: fromSt.id,
            toId: toSt.id,
            fromPos,
            toPos,
            isCompleted: isFromDone,
            customPath,
          });
        } else {
          // Row transition: Smooth U-turn around the outside of the row
          // If moving from even row to odd row, U-turn is on the right side
          // If moving from odd row to even row, U-turn is on the left side
          const isRightUTurn = fromRow % 2 === 0;
          const outerX = isRightUTurn ? 95 : 5;
          const midY = (fromPos.y + toPos.y) / 2;

          const customPath = `M ${fromPos.x} ${fromPos.y} C ${outerX} ${fromPos.y}, ${outerX} ${toPos.y}, ${toPos.x} ${toPos.y}`;
          layoutConnections.push({
            fromId: fromSt.id,
            toId: toSt.id,
            fromPos,
            toPos,
            isCompleted: isFromDone,
            customPath,
          });
        }
      }

      return {
        nodes: layoutNodes,
        totalHeight: calculatedHeight,
        connections: layoutConnections,
      };
    } else {
      // MOBILE VERTICAL SERPENTINE
      const startY = 55;
      const verticalGap = 125;
      let curY = startY;

      for (let i = 0; i < steps.length; i++) {
        const cycle = i % 4;
        let xPercent = 50;
        if (cycle === 1) xPercent = 32;
        else if (cycle === 3) xPercent = 68;

        const pos = { x: xPercent, y: curY };
        nodePositions.set(steps[i].id, pos);

        layoutNodes.push({
          stepId: steps[i].id,
          idx: i,
          xPercent,
          yPx: curY,
          row: i,
          col: 0,
        });

        curY += verticalGap;
      }

      for (let i = 0; i < steps.length - 1; i++) {
        const fromSt = steps[i];
        const toSt = steps[i + 1];
        const fromPos = nodePositions.get(fromSt.id);
        const toPos = nodePositions.get(toSt.id);
        if (!fromPos || !toPos) continue;

        const isFromDone = completedSet.has(fromSt.id);
        const midY = fromPos.y + (toPos.y - fromPos.y) * 0.5;
        const customPath = `M ${fromPos.x} ${fromPos.y} C ${fromPos.x} ${midY}, ${toPos.x} ${midY}, ${toPos.x} ${toPos.y}`;

        layoutConnections.push({
          fromId: fromSt.id,
          toId: toSt.id,
          fromPos,
          toPos,
          isCompleted: isFromDone,
          customPath,
        });
      }

      return {
        nodes: layoutNodes,
        totalHeight: curY + 20,
        connections: layoutConnections,
      };
    }
  }, [steps, isDesktop, stepStatuses]);

  // General branch-adjusted progress
  const branchAdjustedProgress = useMemo(() => {
    const totalSteps = steps.length;
    if (totalSteps === 0) return { percent: 0, completedCount: 0, pathCount: 0 };

    const completedSet = new Set(
      stepStatuses.filter((s) => s.completed).map((s) => s.step.id)
    );

    // Find all reachable steps along chosen branches
    const reachableStepIds = new Set<string>();
    let currentCheckId: string | undefined = adventure.startStepId || steps[0]?.id;
    const visited = new Set<string>();

    while (currentCheckId && !visited.has(currentCheckId)) {
      visited.add(currentCheckId);
      reachableStepIds.add(currentCheckId);

      const st = steps.find((s) => s.id === currentCheckId);
      if (!st) break;

      if (st.branches && st.branches.length > 0) {
        const chosenId = progress?.chosenBranches?.[st.id];
        const chosenChoice = st.branches.find((b) => b.id === chosenId) || st.branches[0];
        currentCheckId = chosenChoice.targetStepId;
      } else if (st.nextStepId) {
        currentCheckId = st.nextStepId;
      } else {
        const curIdx = steps.findIndex((s) => s.id === currentCheckId);
        currentCheckId = steps[curIdx + 1]?.id;
      }
    }

    const pathSteps = steps.filter((s) => reachableStepIds.has(s.id));
    const effectiveTotal = Math.max(1, pathSteps.length);
    const completedOnPath = pathSteps.filter((s) => completedSet.has(s.id)).length;
    const pct = Math.min(100, Math.round((completedOnPath / effectiveTotal) * 100));

    return {
      percent: pct,
      completedCount: completedOnPath,
      pathCount: effectiveTotal,
    };
  }, [steps, adventure.startStepId, progress?.chosenBranches, stepStatuses]);

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStatus) return;
    const trimmed = passwordInput.trim();
    if (!trimmed) {
      setPasswordError('Veuillez saisir un mot de passe.');
      return;
    }
    const success = onUnlockStepPassword(adventure.id, selectedStatus.step.id, trimmed);
    if (success) {
      setPasswordError(null);
      setPasswordInput('');
    } else {
      setPasswordError('Mot de passe incorrect. Vérifie les indices dans ton carnet !');
    }
  };

  // Strict game resolver for selected step — NEVER fabricate an empty maze or demo game
  const effectiveSelectedGame = useMemo<GameItem | null>(() => {
    if (selectedStatus?.game) return selectedStatus.game;
    const embedded = (adventure as any).games || (adventure as any).embeddedGames;
    if (Array.isArray(embedded) && selectedStatus?.step.gameId) {
      const target = selectedStatus.step.gameId.trim().toLowerCase();
      const targetBare = target.replace(/^game-/, '');
      const found = embedded.find((g: any) => {
        if (!g?.id) return false;
        const gId = String(g.id).trim().toLowerCase();
        const gShort = String(g.shortCode || '').trim().toLowerCase();
        return gId === target || gShort === target || gId.replace(/^game-/, '') === targetBare;
      });
      if (found) return found as GameItem;
    }
    return null;
  }, [selectedStatus, adventure]);

  // Exact 3-state resolution for consistency
  const isSelectedCompleted = Boolean(selectedStatus?.completed);
  const isSelectedPlayable = Boolean(selectedStatus?.unlock.unlocked);

  return (
    <div className={`space-y-4 ${className}`}>
      {/* 1. TOP CARNET HEADER & GLOBAL BRANCH PROGRESS */}
      <div className="bg-gradient-to-r from-[#FAF6EE] via-white to-[#F5EFE2] border-2 border-[#C99A3B]/55 rounded-3xl p-3.5 sm:p-4.5 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0 w-full md:w-auto">
          <div className="w-11 h-11 rounded-2xl bg-[#21463A] text-[#F3D27A] border border-[#C99A3B]/60 flex items-center justify-center shrink-0 shadow-sm">
            <Compass className="w-5 h-5 animate-spin-slow" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-[#8C641D]">
                Carte d’enquête · Carnet de route
              </span>
              {adventure.hideFutureStepTitles && (
                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-[#5C534A]">
                  <EyeOff className="w-3 h-3 text-[#C99A3B]" />
                  <span>Indices masqués</span>
                </span>
              )}
            </div>
            <h2 className="text-sm sm:text-base font-black text-[#1D3B31] truncate">
              {adventure.title}
            </h2>
          </div>
        </div>

        {/* Global Progress Gauge */}
        <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end border-t md:border-t-0 pt-2.5 md:pt-0 border-[#E6DEC8]">
          <div className="text-left md:text-right">
            <div className="text-xs font-black text-[#1D3B31]">
              Progression :{' '}
              <span className="text-[#B82E3D] font-extrabold tabular-nums">
                {branchAdjustedProgress.percent}%
              </span>
            </div>
            <div className="text-[11px] font-bold text-[#5C534A]">
              {branchAdjustedProgress.completedCount} / {branchAdjustedProgress.pathCount} étape
              {branchAdjustedProgress.pathCount > 1 ? 's' : ''} résolue
              {branchAdjustedProgress.completedCount > 1 ? 's' : ''}
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenInventory}
            className="px-3.5 py-2 rounded-xl bg-[#21463A] hover:bg-[#18362C] text-[#FAF6EE] border border-[#C99A3B]/60 text-xs font-black shadow-xs cursor-pointer transition-all flex items-center gap-1.5 active:scale-95 shrink-0"
          >
            <Backpack className="w-4 h-4 text-[#F3D27A]" />
            <span>Besace ({progress?.collectedItems?.length || 0})</span>
          </button>
        </div>
      </div>

      {/* 2. MAIN INVESTIGATION BOARD SPLIT: MAP (LEFT) & COMPACT DOSSIER ENCART (RIGHT) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* MAP CONTAINER (7 COLS ON DESKTOP, FULL WIDTH ON MOBILE) */}
        <div className="lg:col-span-7 w-full">
          <div
            className="relative rounded-[28px] border-2 border-[#C99A3B]/55 overflow-hidden shadow-[0_10px_30px_rgba(29,59,49,0.06)] select-none"
            style={{
              backgroundColor: mapBgColor,
              backgroundImage: customBgUrl ? `url(${customBgUrl})` : undefined,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
          >
            {/* Background Parchment Grid Overlay */}
            <div
              className="absolute inset-0 opacity-20 pointer-events-none"
              style={{
                backgroundImage:
                  'radial-gradient(#C99A3B 0.75px, transparent 0.75px), radial-gradient(#1D3B31 0.75px, transparent 0.75px)',
                backgroundSize: '24px 24px',
                backgroundPosition: '0 0, 12px 12px',
              }}
            />

            {/* Carnet Ribbon Tabs */}
            <div className="absolute top-0 left-6 w-3 h-8 bg-[#B82E3D] rounded-b-md shadow-xs opacity-90 z-20 pointer-events-none" />
            <div className="absolute top-0 left-10 w-2.5 h-6 bg-[#C99A3B] rounded-b-md shadow-2xs opacity-80 z-20 pointer-events-none" />

            {/* MAP STAGE CANVAS */}
            <div
              className="relative w-full mx-auto"
              style={{ height: `${totalHeight}px` }}
            >
              {/* SVG PATHS - RENDERED STRICTLY UNDERNEATH NODES (Z-0) */}
              <svg
                className="absolute inset-0 w-full h-full pointer-events-none z-0"
                viewBox={`0 0 100 ${totalHeight}`}
                preserveAspectRatio="none"
              >
                <defs>
                  <linearGradient id="trailGold" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#C99A3B" stopOpacity="0.85" />
                    <stop offset="100%" stopColor="#B82E3D" stopOpacity="0.9" />
                  </linearGradient>
                  <linearGradient id="trailEmerald" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#1E5E45" />
                    <stop offset="100%" stopColor="#2E7D32" />
                  </linearGradient>
                </defs>

                {connections.map((conn, idx) => {
                  const d =
                    conn.customPath ||
                    `M ${conn.fromPos.x} ${conn.fromPos.y} L ${conn.toPos.x} ${conn.toPos.y}`;

                  return (
                    <g key={`trail-${conn.fromId}-${conn.toId}-${idx}`}>
                      {/* Opaque under-glow mask to prevent harsh visual cuts */}
                      <path
                        d={d}
                        fill="none"
                        stroke="#FAF6EE"
                        strokeWidth="7"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      {/* Trail dashed line */}
                      <path
                        d={d}
                        fill="none"
                        stroke={conn.isCompleted ? 'url(#trailEmerald)' : 'url(#trailGold)'}
                        strokeWidth={conn.isCompleted ? '3.5' : '3'}
                        strokeDasharray={conn.isCompleted ? 'none' : '6 6'}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </g>
                  );
                })}
              </svg>

              {/* STEP MEDALLIONS AND LABELS (Z-10 WITH SOLID SHIELDING) */}
              {nodes.map((node) => {
                const status = stepStatuses.find((s) => s.step.id === node.stepId);
                if (!status) return null;

                const { step, game, completed, unlock } = status;
                const isSelected = selectedStepId === step.id;
                const isCurrent = activeStep?.step.id === step.id;

                // Hide title ONLY if future, locked, AND anti-spoiler hideFutureStepTitles is enabled
                const shouldHideTitle = Boolean(
                  adventure.hideFutureStepTitles && !unlock.unlocked && !completed
                );

                const displayTitle = shouldHideTitle
                  ? `Étape ${node.idx + 1}`
                  : step.titleOverride?.trim() || game?.title || `Étape ${node.idx + 1}`;

                return (
                  <div
                    key={`medallion-${step.id}`}
                    className="absolute z-10 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                    style={{
                      left: `${node.xPercent}%`,
                      top: `${node.yPx}px`,
                    }}
                  >
                    {/* MEDALLION BUTTON */}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedStepId(step.id);
                        setPasswordError(null);
                        setPasswordInput('');
                      }}
                      className={`relative group cursor-pointer rounded-full transition-all duration-300 flex items-center justify-center ${
                        isCurrent
                          ? 'w-15 h-15 sm:w-16 sm:h-16 scale-110 shadow-[0_0_20px_rgba(201,154,59,0.55)] ring-4 ring-[#F3D27A]'
                          : isSelected
                          ? 'w-13 h-13 sm:w-14 sm:h-14 ring-3 ring-[#1D3B31]/50 shadow-md scale-105'
                          : 'w-12 h-12 sm:w-13 sm:h-13 hover:scale-105 shadow-sm'
                      } ${
                        completed
                          ? 'bg-[#EEF6F3] border-3 border-emerald-600 text-[#1D3B31]'
                          : unlock.unlocked
                          ? 'bg-gradient-to-br from-white to-[#FAF6EE] border-3 border-[#C99A3B] text-[#1D3B31]'
                          : 'bg-[#EAE4D7] border-2 border-stone-300 text-stone-500 opacity-80'
                      }`}
                      aria-label={`Étape ${node.idx + 1} : ${displayTitle}`}
                    >
                      {/* Step Number Tag Pill */}
                      <span
                        className={`absolute -top-2 left-1/2 -translate-x-1/2 px-1.5 py-0.2 rounded-full text-[9px] font-black tracking-tight border shadow-2xs z-20 ${
                          completed
                            ? 'bg-emerald-700 text-white border-emerald-800'
                            : isCurrent
                            ? 'bg-[#B82E3D] text-white border-[#96212E] animate-pulse'
                            : 'bg-white text-[#1D3B31] border-[#C99A3B]/60'
                        }`}
                      >
                        {node.idx + 1}
                      </span>

                      {/* Icon inside Medallion */}
                      {completed ? (
                        <div className="flex flex-col items-center justify-center">
                          <StepGameTypeIcon
                            gameType={game?.gameType}
                            size={isCurrent ? 24 : 20}
                            color="#1E5E45"
                          />
                        </div>
                      ) : unlock.unlocked ? (
                        <div className="flex flex-col items-center justify-center">
                          <StepGameTypeIcon
                            gameType={game?.gameType}
                            size={isCurrent ? 26 : 22}
                            color={isCurrent ? '#B82E3D' : primaryColor}
                          />
                        </div>
                      ) : (
                        <Lock className="w-4 h-4 text-stone-500" />
                      )}

                      {/* VALIDATION STAMP FOR COMPLETED STEPS */}
                      {completed && (
                        <InvestigationValidationStamp
                          angle={node.idx % 2 === 0 ? -12 : 9}
                          color={node.idx % 2 === 0 ? 'emerald' : 'burgundy'}
                        />
                      )}

                      {/* BRANCH BADGE */}
                      {step.branches && step.branches.length > 0 && !completed && (
                        <span className="absolute -bottom-1 -right-1 w-4.5 h-4.5 rounded-full bg-amber-500 text-white flex items-center justify-center shadow-xs">
                          <GitBranch className="w-2.5 h-2.5" />
                        </span>
                      )}
                    </button>

                    {/* MEDALLION LABEL WITH SOLID OPAQUE SHIELDING (PREVENTS PATH OVERLAP) */}
                    <div className="mt-1 px-2 py-0.5 rounded-full bg-white/95 border border-[#C99A3B]/40 shadow-2xs backdrop-blur-xs z-10 max-w-[110px] sm:max-w-[130px] text-center">
                      <p
                        className={`text-[10px] sm:text-[11px] font-bold leading-tight truncate ${
                          isSelected
                            ? 'text-[#1D3B31] font-black'
                            : 'text-[#443C35]'
                        }`}
                      >
                        {displayTitle}
                      </p>
                    </div>

                    {/* QUICK ACTION BUTTON UNDER CURRENT ACTIVE STEP MEDALLION */}
                    {isCurrent && unlock.unlocked && game && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onPlayStep(adventure, step, game);
                        }}
                        className="mt-1 px-2.5 py-0.5 rounded-full bg-[#B82E3D] hover:bg-[#96212E] text-white text-[9px] font-black shadow-xs cursor-pointer transition-all active:scale-95 flex items-center gap-1 z-20 whitespace-nowrap"
                      >
                        <Play className="w-2.5 h-2.5 fill-current" />
                        <span>{completed ? 'Rejouer' : 'Continuer'}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* DEDICATED STEP INSPECTOR ENCART (RIGHT SIDE ON DESKTOP, STICKY) */}
        <div className="lg:col-span-5 w-full lg:sticky lg:top-4">
          {selectedStatus ? (
            <div className="relative bg-gradient-to-b from-[#FFFDF9] via-[#FAF6EE] to-[#F5EFE2] border-2 border-[#C99A3B]/60 rounded-[28px] p-4 sm:p-5 shadow-sm space-y-3.5">
              {/* Paper Trim & Header */}
              <div className="flex items-center justify-between border-b border-[#E6DEC8] pb-2.5">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-[#21463A] text-[#F3D27A] flex items-center justify-center font-black text-xs">
                    {steps.findIndex((s) => s.id === selectedStatus.step.id) + 1}
                  </div>
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-wider text-[#8C641D]">
                      Dossier d’étape · Carnet d'enquête
                    </p>
                    <span className="text-[11px] font-bold text-[#5C534A]">
                      Type de défi :{' '}
                      <span className="font-extrabold text-[#1D3B31]">
                        {selectedStatus.completed || isSelectedPlayable
                          ? effectiveSelectedGame?.gameType
                            ? getGameTypeLabel(effectiveSelectedGame.gameType)
                            : isLoadingGames
                            ? 'Chargement…'
                            : 'Jeu introuvable'
                          : 'Défi mystère'}
                      </span>
                    </span>
                  </div>
                </div>

                {/* EXACT 3-STATE BADGES */}
                {isSelectedCompleted ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-black">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Résolu</span>
                  </span>
                ) : isSelectedPlayable ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-[11px] font-black">
                    <Compass className="w-3.5 h-3.5" />
                    <span>Accessible</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-stone-200 text-stone-700 text-[11px] font-black">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Verrouillé</span>
                  </span>
                )}
              </div>

              {/* Title & Narrative Description */}
              {(() => {
                const shouldHide = Boolean(
                  adventure.hideFutureStepTitles &&
                    !selectedStatus.unlock.unlocked &&
                    !selectedStatus.completed
                );
                const stepIdx = steps.findIndex((s) => s.id === selectedStatus.step.id);
                const titleText = shouldHide
                  ? `Étape mystère n°${stepIdx + 1}`
                  : selectedStatus.step.titleOverride?.trim() ||
                    selectedStatus.game?.title ||
                    `Étape ${stepIdx + 1}`;
                const descText = shouldHide
                  ? 'Cet indice reste scellé tant que tu n’as pas franchi l’étape précédente. Résous les défis antérieurs pour percer ce mystère !'
                  : selectedStatus.step.introText?.trim() ||
                    selectedStatus.step.description?.trim() ||
                    selectedStatus.game?.description ||
                    'Rejoins cette étape pour découvrir les indices de l’enquête.';

                return (
                  <div className="space-y-1.5 text-left">
                    <h3 className="text-base sm:text-lg font-black text-[#1D3B31] leading-snug">
                      {titleText}
                    </h3>
                    <p className="text-xs text-[#443C35] leading-relaxed whitespace-pre-line bg-white/80 p-3 rounded-2xl border border-[#C99A3B]/25">
                      {descText}
                    </p>
                  </div>
                );
              })()}

              {/* Branch Choices Preview (if any) */}
              {selectedStatus.step.branches &&
                selectedStatus.step.branches.length > 0 &&
                !selectedStatus.completed && (
                  <div className="bg-[#FAF6EE] border border-amber-300/70 rounded-2xl p-3 space-y-1.5 text-left">
                    <div className="flex items-center gap-1.5 text-xs font-black text-amber-900 uppercase tracking-wide">
                      <GitBranch className="w-3.5 h-3.5 text-amber-700" />
                      <span>Embranchement narratif</span>
                    </div>
                    {selectedStatus.step.branchPrompt && (
                      <p className="text-[11px] text-[#5C534A] italic">
                        {selectedStatus.step.branchPrompt}
                      </p>
                    )}
                    <div className="space-y-1 pt-0.5">
                      {selectedStatus.step.branches.map((b) => (
                        <div
                          key={b.id}
                          className="text-[11px] font-bold text-[#1D3B31] bg-white px-2.5 py-1 rounded-xl border border-stone-200 flex items-center justify-between"
                        >
                          <span>{b.label}</span>
                          <span className="text-[10px] text-amber-800 font-semibold">Sentier</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              {/* Virtual Reward Section: "Récompense obtenue" vs "Récompense à remporter" vs "Récompense secrète" */}
              {selectedStatus.step.rewardItem && (
                <div className="bg-[#FAF6EE] border border-[#C99A3B]/45 rounded-2xl p-3 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white border border-[#C99A3B]/40 flex items-center justify-center shrink-0">
                    <MazeAssetBadge
                      asset={{
                        kind: 'svg',
                        svgId: (selectedStatus.step.rewardItem.iconSvgId as any) || 'key',
                      }}
                      size={26}
                    />
                  </div>
                  <div className="min-w-0 flex-1 text-left">
                    <p className="text-[10px] font-black uppercase text-[#8C641D] flex items-center gap-1">
                      {isSelectedCompleted ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600 stroke-[3]" />
                          <span className="text-emerald-800">Récompense obtenue</span>
                        </>
                      ) : isSelectedPlayable ? (
                        <span>Récompense à remporter</span>
                      ) : (
                        <span>Récompense secrète</span>
                      )}
                    </p>
                    <p className="text-xs font-black text-[#1D3B31] truncate">
                      {adventure.hideFutureStepTitles &&
                      !selectedStatus.unlock.unlocked &&
                      !selectedStatus.completed
                        ? 'Indice scellé'
                        : selectedStatus.step.rewardItem.name}
                    </p>
                  </div>
                </div>
              )}

              {/* Unlock Condition Guard & Password Form for Locked Steps */}
              {!isSelectedPlayable && !isSelectedCompleted && (
                <div className="bg-rose-50/80 border border-rose-200 rounded-2xl p-3 space-y-2 text-left">
                  <div className="flex items-center gap-2 text-xs font-black text-rose-900">
                    <Lock className="w-3.5 h-3.5 text-rose-700" />
                    <span>Conditions de déblocage</span>
                  </div>
                  <p className="text-xs text-rose-800 leading-relaxed font-medium">
                    {selectedStatus.unlock.reason ||
                      'Termine l’étape précédente de l’aventure pour débloquer celle-ci.'}
                  </p>

                  {/* Password unlock input */}
                  {selectedStatus.unlock.needsPassword && (
                    <form onSubmit={handlePasswordSubmit} className="space-y-1.5 pt-1">
                      {selectedStatus.unlock.passwordHint && (
                        <p className="text-[11px] text-[#5C534A] italic">
                          Indice : {selectedStatus.unlock.passwordHint}
                        </p>
                      )}
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={passwordInput}
                          onChange={(e) => setPasswordInput(e.target.value)}
                          placeholder="Saisis le mot de passe..."
                          className="flex-1 px-3 py-1.5 bg-white border border-stone-300 rounded-xl text-xs font-bold"
                        />
                        <button
                          type="submit"
                          className="px-3.5 py-1.5 bg-[#21463A] hover:bg-[#18362C] text-white rounded-xl text-xs font-black cursor-pointer"
                        >
                          Valider
                        </button>
                      </div>
                      {passwordError && (
                        <p className="text-[11px] text-rose-700 font-bold">{passwordError}</p>
                      )}
                    </form>
                  )}
                </div>
              )}

              {/* EXACT 3-STATE BUTTON: "Rejouer cette étape", "Jouer cette étape", or Disabled Locked */}
              <div className="pt-1">
                {!effectiveSelectedGame && (isSelectedCompleted || isSelectedPlayable) ? (
                  <button
                    type="button"
                    disabled
                    className="w-full py-2.5 px-3 rounded-2xl font-bold text-xs bg-amber-50 border border-amber-200 text-amber-900 cursor-not-allowed flex items-center justify-center gap-1.5"
                  >
                    <span>
                      {isLoadingGames
                        ? 'Chargement du jeu de cette étape…'
                        : `Jeu introuvable (${selectedStatus.step.gameId}). Réimporte l’aventure pour le restaurer.`}
                    </span>
                  </button>
                ) : isSelectedCompleted && effectiveSelectedGame ? (
                  <button
                    type="button"
                    onClick={() =>
                      onPlayStep(adventure, selectedStatus.step, effectiveSelectedGame)
                    }
                    className="w-full py-3 rounded-2xl font-black text-xs sm:text-sm bg-white hover:bg-[#FAF6EE] text-[#1D3B31] border-2 border-[#21463A]/40 shadow-xs cursor-pointer transition-all active:scale-95 flex items-center justify-center gap-2"
                  >
                    <Play className="w-3.5 h-3.5 fill-current text-[#21463A]" />
                    <span>Rejouer cette étape</span>
                  </button>
                ) : isSelectedPlayable && effectiveSelectedGame ? (
                  <button
                    type="button"
                    onClick={() =>
                      onPlayStep(adventure, selectedStatus.step, effectiveSelectedGame)
                    }
                    className="w-full py-3 rounded-2xl font-black text-xs sm:text-sm bg-[#B82E3D] hover:bg-[#96212E] text-white shadow-sm cursor-pointer transition-all active:scale-95 flex items-center justify-center gap-2"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>
                      {activeStep?.step.id === selectedStatus.step.id
                        ? 'Continuer l’aventure'
                        : 'Jouer cette étape'}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="w-full py-2.5 rounded-2xl font-bold text-xs bg-stone-200 text-stone-500 cursor-not-allowed flex items-center justify-center gap-1.5"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>{selectedStatus.unlock.reason || 'Étape verrouillée'}</span>
                  </button>
                )}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
