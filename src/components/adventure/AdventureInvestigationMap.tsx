import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Backpack,
  Check,
  GitBranch,
  KeyRound,
  Lock,
  Play,
  RotateCcw,
  ScrollText,
  Trophy,
  Unlock,
} from 'lucide-react';
import {
  AdventureItem,
  AdventureProgressEntry,
  AdventureStep,
  GameItem,
  GameType,
} from '../../types';
import { StepUnlockResult } from '../../utils/adventureEngine';
import { MazeAssetBadge } from '../../utils/mazeAssets';
import { getGameTypeLabel } from '../../utils/categoriesAndUrls';
import {
  AdventureMapNode,
  buildAdventureMapGraph,
  buildAdventureMapRows,
  buildMeasuredSvgEdgePaths,
  evaluateCubicBezierPoint,
  GeneratedSvgEdgePath,
  MeasuredNodePoint,
  resolveMapAppearance,
} from './adventureMapGraph';
import {
  ActiveMedallionBurstRays,
  MapHeaderOrnament,
  TinyPostalEnvelopeSvg,
  VintageDestinationItem,
  VintagePaperTextureOverlay,
} from './AdventureMapDecorations';

interface AdventureInvestigationMapProps {
  adventure: AdventureItem;
  stepStatuses: Array<{
    step: AdventureStep;
    game: GameItem | null;
    completed: boolean;
    unlock: StepUnlockResult;
  }>;
  progress?: AdventureProgressEntry | null;
  collectedItemsCount?: number;
  onPlayStep: (adventure: AdventureItem, step: AdventureStep, game: GameItem) => void;
  onUnlockStepPassword: (adventureId: string, stepId: string, password: string) => boolean;
  onOpenInventory: (itemId?: string) => void;
  currentStepId?: string;
  isAdventureCompleted?: boolean;
  isLoadingGames?: boolean;
  className?: string;
  /** Optional preview override for Admin live preview (forces desktop or mobile rendering & hides top bar/inspector) */
  previewMode?: 'desktop' | 'mobile';
  compactPreview?: boolean;
  /** Admin-only testing mode: lets admins inspect & launch any step directly without prerequisites */
  adminTestMode?: boolean;
  /** Optional merged hero header (badges, title, prologue) rendered inside the single unified top card */
  unifiedHeroHeader?: React.ReactNode;
  /** Optional footer slot (e.g. auto-save status bar) rendered at the bottom of the unified top card */
  unifiedHeroFooter?: React.ReactNode;
  /** Optional festive framing chrome for the unified top card */
  unifiedCardChrome?: {
    topTrim?: React.ReactNode;
    bottomTrim?: React.ReactNode;
    cardClassName?: string;
  };
  /** Optional callback to reset adventure progress (shown once started) */
  onRequestResetAdventure?: () => void;
}

/**
 * Bold, refined vintage-stationery SVG icons tailored to each mini-game type.
 * Designed to match the clean, recognizable proportions of the reference mockup. Zero emojis.
 */
export const StepGameTypeIcon: React.FC<{
  gameType?: GameType | string;
  size?: number;
  className?: string;
  color?: string;
}> = ({ gameType, size = 40, className = '', color = 'currentColor' }) => {
  switch (gameType) {
    case 'maze':
    case 'maze_quiz':
      // Bold classic rounded square labyrinth (matching Step 1 in reference)
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 36 36"
          fill="none"
          stroke={color}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <path d="M5 9.5C5 7 7 5 9.5 5H26.5C29 5 31 7 31 9.5V26.5C31 29 29 31 26.5 31H15" />
          <path d="M10 31H9.5C7 31 5 29 5 26.5V15" />
          <path d="M10.5 10.5H25.5V21" />
          <path d="M10.5 10.5V25.5H20.5" />
          <path d="M16 15.5H20.5V20.5H15.5V18" />
          <path d="M25.5 25.5H26" />
        </svg>
      );

    case 'wordsearch':
    case 'hidden_objects':
    case 'spot_difference':
    case 'odd_one_out':
    case 'strands':
      // Classic bold magnifying glass (matching Step 8 in reference)
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 36 36"
          fill="none"
          stroke={color}
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <circle cx="16.5" cy="15.5" r="8.5" />
          <path d="M22.8 22L29.5 29" strokeWidth="3.6" />
          <path d="M12.5 13.5C13.3 11.7 15 10.7 16.8 10.7" strokeWidth="1.9" strokeOpacity="0.55" />
        </svg>
      );

    case 'secret_code':
    case 'digital_lock':
      // Bold vintage padlock (matching Step 9 in reference)
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 36 36"
          fill="none"
          stroke={color}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <rect x="8" y="15.5" width="20" height="15" rx="3.2" />
          <path d="M12.5 15.5V11.5C12.5 8.2 15 5.5 18 5.5C21 5.5 23.5 8.2 23.5 11.5V15.5" />
          <circle cx="18" cy="21.8" r="2.2" fill={color} stroke="none" />
          <path d="M18 23.5V26.8" strokeWidth="2.6" />
        </svg>
      );

    case 'logigramme':
    case 'logicgrid':
    case 'sudoku':
    case 'takuzu':
    case 'kakuro':
    case 'futoshiki':
    case 'magic_square':
    case 'nonogram':
    case 'crossword':
    case 'battleship':
    case 'hitori':
    case 'hashi':
    case 'slitherlink':
      // Crisp 3x3 rounded solid logic grid (matching Step 7 in reference)
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 36 36"
          fill={color}
          className={className}
        >
          <rect x="6" y="6" width="6.8" height="6.8" rx="1.6" />
          <rect x="14.6" y="6" width="6.8" height="6.8" rx="1.6" />
          <rect x="23.2" y="6" width="6.8" height="6.8" rx="1.6" />
          <rect x="6" y="14.6" width="6.8" height="6.8" rx="1.6" />
          <rect x="14.6" y="14.6" width="6.8" height="6.8" rx="1.6" />
          <rect x="23.2" y="14.6" width="6.8" height="6.8" rx="1.6" />
          <rect x="6" y="23.2" width="6.8" height="6.8" rx="1.6" />
          <rect x="14.6" y="23.2" width="6.8" height="6.8" rx="1.6" />
          <rect x="23.2" y="23.2" width="6.8" height="6.8" rx="1.6" />
        </svg>
      );

    case 'association':
    case 'memory':
    case 'flashcards':
    case 'shadow_match':
    case 'sorting':
    case 'categorization':
      // Two overlapping vintage playing cards with club suit (matching Step 6 in reference)
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 36 36"
          fill="none"
          stroke={color}
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <rect
            x="6.5"
            y="7.5"
            width="13.5"
            height="19.5"
            rx="2.4"
            transform="rotate(-11 13.2 17.2)"
          />
          <rect
            x="15.5"
            y="8.5"
            width="14"
            height="20.5"
            rx="2.4"
            transform="rotate(8 22.5 18.7)"
            fill="currentColor"
            fillOpacity="0.06"
          />
          {/* Club emblem on front card */}
          <g fill={color} stroke="none" transform="rotate(8 22.5 18.7)">
            <circle cx="22.5" cy="16.2" r="2.2" />
            <circle cx="20.2" cy="19.2" r="2.1" />
            <circle cx="24.8" cy="19.2" r="2.1" />
            <path d="M22.5 19.5L21 23.2H24L22.5 19.5Z" />
          </g>
        </svg>
      );

    case 'true_false':
      // Balanced vintage scales of truth (matching Step 5 in reference)
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 36 36"
          fill="none"
          stroke={color}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <path d="M18 6V29" />
          <path d="M11.5 29.5H24.5" strokeWidth="3" />
          <path d="M8.5 11.5L18 9.5L27.5 11.5" />
          <path d="M8.5 11.5L5.5 20.5H11.5L8.5 11.5Z" strokeWidth="1.9" />
          <path d="M5 20.5C5 22.8 6.6 24.3 8.5 24.3C10.4 24.3 12 22.8 12 20.5H5Z" fill={color} />
          <path d="M27.5 11.5L24.5 20.5H30.5L27.5 11.5Z" strokeWidth="1.9" />
          <path d="M24 20.5C24 22.8 25.6 24.3 27.5 24.3C29.4 24.3 31 22.8 31 20.5H24Z" fill={color} />
        </svg>
      );

    case 'coded_phrase':
    case 'cryptogram':
    case 'phrase':
    case 'acrostic':
    case 'text_ajoure':
    case 'fenetres':
    case 'hangman':
    case 'scramble':
    case 'typing':
    case 'decomposer':
      // Vintage letter/document sheet with written lines (matching Step 4 in reference)
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 36 36"
          fill="none"
          stroke={color}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <path d="M9.5 6.5H21.5L27.5 12.5V29.5H9.5V6.5Z" />
          <path d="M21 6.5V13H27.5" />
          <path d="M13.5 16.5H23" />
          <path d="M13.5 20.8H23" />
          <path d="M13.5 25H19" />
        </svg>
      );

    case 'quiz':
      // Elegant vintage signpost / inquiry emblem
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 36 36"
          fill="none"
          stroke={color}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <rect x="6.5" y="6.5" width="23" height="23" rx="4.5" />
          <path d="M14.2 14.3C14.7 12.2 16.3 11 18.4 11C20.8 11 22.4 12.5 22.4 14.5C22.4 16.4 21 17.3 19.3 18.2C18.3 18.7 18 19.3 18 20.4" />
          <circle cx="18" cy="24.5" r="1.6" fill={color} stroke="none" />
        </svg>
      );

    case 'who_am_i':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 36 36"
          fill="none"
          stroke={color}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <circle cx="15.5" cy="12" r="4.8" />
          <path d="M7.5 28.5V26C7.5 22.5 10.3 19.8 13.8 19.8H17.2C20.7 19.8 23.5 22.5 23.5 26V28.5" />
          <circle cx="25.5" cy="13.5" r="4" />
          <path d="M28.5 16.6L31.5 19.6" strokeWidth="2.8" />
        </svg>
      );

    case 'slidingpuzzle':
    case 'jigsaw':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 36 36"
          fill="none"
          stroke={color}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <path d="M8 8H15V10.5C15 12 16.3 13 18 13C19.7 13 21 12 21 10.5V8H28V15H25.5C24 15 23 16.3 23 18C23 19.7 24 21 25.5 21H28V28H21V25.5C21 24 19.7 23 18 23C16.3 23 15 24 15 25.5V28H8V21H10.5C12 21 13 19.7 13 18C13 16.3 12 15 10.5 15H8V8Z" />
        </svg>
      );

    case 'branch_signpost':
      // Vintage wooden directional signpost (matching Step 3 in reference!)
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 36 36"
          fill={color}
          className={className}
        >
          <rect x="16.4" y="5.5" width="3.4" height="25" rx="1.4" />
          <path d="M9.5 9.2L5.2 12.6L9.5 16H26.2V9.2H9.5Z" />
          <path d="M26.5 17.5L30.8 20.9L26.5 24.3H10.8V17.5H26.5Z" />
        </svg>
      );

    case 'treasure_hunt':
    default:
      // Bold 8-point antique nautical compass rose (matching Step 2 in reference!)
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 36 36"
          fill="none"
          className={className}
        >
          <circle cx="18" cy="18" r="10.5" stroke={color} strokeWidth="2.1" />
          {/* Main 4 points */}
          <path d="M18 4L20.8 15.2L32 18L20.8 20.8L18 32L15.2 20.8L4 18L15.2 15.2Z" fill={color} />
          {/* Secondary diagonal 4 points */}
          <path
            d="M10.5 10.5L16.5 15.5M25.5 10.5L19.5 15.5M25.5 25.5L19.5 20.5M10.5 25.5L16.5 20.5"
            stroke={color}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="18" cy="18" r="2.2" fill="#FAF3E6" />
        </svg>
      );
  }
};

type ViewportCategory = 'mobile' | 'tablet' | 'desktop';

function getViewportCategory(width: number): ViewportCategory {
  if (width < 640) return 'mobile';
  if (width < 1024) return 'tablet';
  return 'desktop';
}

function getRomanNumeral(index: number): string {
  const romans = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
  return romans[index] || String(index + 1);
}

/**
 * Dynamically adapts the main map title size to its character length so short titles feel grand
 * and long titles stay balanced without overflowing.
 */
function getAdaptiveTitleSizeClass(title: string, isMobilePreview: boolean): string {
  const len = (title || '').trim().length;
  if (isMobilePreview) {
    if (len <= 24) return 'text-[22px] leading-tight';
    if (len <= 40) return 'text-[19px] leading-tight';
    return 'text-[17px] leading-snug';
  }
  if (len <= 24) return 'text-[24px] sm:text-[30px] md:text-[34px] leading-[1.08]';
  if (len <= 42) return 'text-[21px] sm:text-[26px] md:text-[30px] leading-[1.12]';
  return 'text-[18px] sm:text-[22px] md:text-[26px] leading-[1.16]';
}

export const AdventureInvestigationMap: React.FC<AdventureInvestigationMapProps> = ({
  adventure,
  stepStatuses,
  progress,
  collectedItemsCount,
  onPlayStep,
  onUnlockStepPassword,
  onOpenInventory,
  currentStepId,
  isAdventureCompleted = false,
  isLoadingGames = false,
  className = '',
  previewMode,
  compactPreview = false,
  adminTestMode = false,
  unifiedHeroHeader,
  unifiedHeroFooter,
  unifiedCardChrome,
  onRequestResetAdventure,
}) => {
  const steps = adventure.steps;

  // Responsive viewport detection (overridable by previewMode in Admin)
  const [windowViewport, setWindowViewport] = useState<ViewportCategory>(() =>
    typeof window !== 'undefined' ? getViewportCategory(window.innerWidth) : 'desktop'
  );

  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    const handleResize = () => {
      setWindowViewport(getViewportCategory(window.innerWidth));
    };
    window.addEventListener('resize', handleResize, { passive: true });

    let mq: MediaQueryList | null = null;
    const handleMotionChange = (e: MediaQueryListEvent) => {
      setPrefersReducedMotion(e.matches);
    };
    if (typeof window !== 'undefined' && window.matchMedia) {
      mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      setPrefersReducedMotion(mq.matches);
      mq.addEventListener?.('change', handleMotionChange);
    }

    return () => {
      window.removeEventListener('resize', handleResize);
      mq?.removeEventListener?.('change', handleMotionChange);
    };
  }, []);

  const viewport: ViewportCategory = previewMode || windowViewport;
  const isMobileView = viewport === 'mobile';

  // Resolve full customizable map appearance (defaulting to exact mockup styling)
  const appearance = useMemo(() => resolveMapAppearance(adventure), [adventure]);
  const animationsOn = appearance.animationsEnabled && !prefersReducedMotion;

  // Build real scenario graph + branch-aware progress metrics
  const graph = useMemo(
    () => buildAdventureMapGraph(adventure, stepStatuses, progress, currentStepId),
    [adventure, stepStatuses, progress, currentStepId]
  );

  const adventureFinished = Boolean(
    isAdventureCompleted || graph.metrics.isCompleted || progress?.completedAt || progress?.reachedEndingId
  );

  const mapRows = useMemo(
    () => buildAdventureMapRows(graph, viewport),
    [graph, viewport]
  );

  const activeStepEntry = useMemo(() => {
    if (adventureFinished) return null;
    if (graph.activeStepId) {
      const found = stepStatuses.find((s) => s.step.id === graph.activeStepId);
      if (found) return found;
    }
    const firstUnlockedUnfinished = stepStatuses.find((s) => s.unlock.unlocked && !s.completed);
    return firstUnlockedUnfinished || stepStatuses[0] || null;
  }, [adventureFinished, graph.activeStepId, stepStatuses]);

  // Selected node key (step.id or `ending:${ending.id}`) for the Inspector Dossier
  const [selectedNodeKey, setSelectedNodeKey] = useState<string>(
    () => activeStepEntry?.step.id || steps[0]?.id || ''
  );

  // Track newly completed edges & newly unlocked step for discrete celebrations
  const prevCompletedKeyRef = useRef<string>('');
  const prevActiveIdRef = useRef<string | null>(null);
  const [newlyDrawnEdgeIds, setNewlyDrawnEdgeIds] = useState<Set<string>>(new Set());
  const [newlyUnlockedStepId, setNewlyUnlockedStepId] = useState<string | null>(null);
  const [envelopeTriggerCount, setEnvelopeTriggerCount] = useState<number>(0);

  useEffect(() => {
    if (!graph.nodeMap.has(selectedNodeKey)) {
      setSelectedNodeKey(activeStepEntry?.step.id || steps[0]?.id || '');
    }
  }, [adventure.id, graph.nodeMap, selectedNodeKey, activeStepEntry?.step.id, steps]);

  useEffect(() => {
    if (!progress) {
      setSelectedNodeKey(activeStepEntry?.step.id || steps[0]?.id || '');
    }
  }, [progress, adventure.id, activeStepEntry?.step.id, steps]);

  useEffect(() => {
    const completedSignature = stepStatuses
      .filter((s) => s.completed)
      .map((s) => s.step.id)
      .sort()
      .join('|');

    if (prevCompletedKeyRef.current && prevCompletedKeyRef.current !== completedSignature) {
      const prevSet = new Set(prevCompletedKeyRef.current.split('|').filter(Boolean));
      const newlyCompletedIds = stepStatuses
        .filter((s) => s.completed && !prevSet.has(s.step.id))
        .map((s) => s.step.id);

      if (newlyCompletedIds.length > 0) {
        const edgeIds = new Set<string>();
        graph.edges.forEach((e) => {
          if (
            newlyCompletedIds.includes(e.fromKey) ||
            newlyCompletedIds.includes(e.toKey)
          ) {
            edgeIds.add(e.id);
          }
        });
        setNewlyDrawnEdgeIds(edgeIds);
        setEnvelopeTriggerCount((c) => c + 1);
      }
    }

    if (
      prevActiveIdRef.current &&
      graph.activeStepId &&
      prevActiveIdRef.current !== graph.activeStepId
    ) {
      setNewlyUnlockedStepId(graph.activeStepId);
      setSelectedNodeKey(graph.activeStepId);
      setEnvelopeTriggerCount((c) => c + 1);
    }

    prevCompletedKeyRef.current = completedSignature;
    prevActiveIdRef.current = graph.activeStepId;
  }, [stepStatuses, graph.activeStepId, graph.edges]);

  // Password form & tooltip state
  const [passwordInput, setPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [hoveredLockedKey, setHoveredLockedKey] = useState<string | null>(null);

  useEffect(() => {
    setPasswordInput('');
    setPasswordError(null);
  }, [selectedNodeKey]);

  // DOM Measurement Refs for Responsive 1:1 Pixel SVG Paths
  const stageRef = useRef<HTMLDivElement | null>(null);
  const nodeButtonRefs = useRef<Map<string, { el: HTMLButtonElement; kind: 'step' | 'ending' }>>(
    new Map()
  );
  const inspectorRef = useRef<HTMLDivElement | null>(null);
  const hasAutoCenteredRef = useRef<string | null>(null);

  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });
  const [measuredPoints, setMeasuredPoints] = useState<Map<string, MeasuredNodePoint>>(
    () => new Map()
  );

  const registerNodeRef = useCallback(
    (nodeKey: string, kind: 'step' | 'ending', el: HTMLButtonElement | null) => {
      if (el) {
        nodeButtonRefs.current.set(nodeKey, { el, kind });
      } else {
        nodeButtonRefs.current.delete(nodeKey);
      }
    },
    []
  );

  const measureGeometry = useCallback(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return;

    const stageRect = stageEl.getBoundingClientRect();
    if (stageRect.width <= 0 || stageRect.height <= 0) return;

    const nextPoints = new Map<string, MeasuredNodePoint>();
    nodeButtonRefs.current.forEach(({ el, kind }, key) => {
      if (!el || !el.isConnected) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      nextPoints.set(key, {
        cx: rect.left - stageRect.left + rect.width / 2,
        cy: rect.top - stageRect.top + rect.height / 2,
        radius: Math.min(rect.width, rect.height) / 2,
        topY: rect.top - stageRect.top,
        bottomY: rect.bottom - stageRect.top,
        kind,
      });
    });

    setStageSize((prev) =>
      Math.abs(prev.width - stageRect.width) < 0.5 &&
      Math.abs(prev.height - stageRect.height) < 0.5
        ? prev
        : { width: Math.round(stageRect.width), height: Math.round(stageRect.height) }
    );
    setMeasuredPoints(nextPoints);
  }, []);

  useLayoutEffect(() => {
    measureGeometry();
    const rafId = requestAnimationFrame(measureGeometry);
    const timeoutId = window.setTimeout(measureGeometry, 140);
    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(timeoutId);
    };
  }, [
    measureGeometry,
    mapRows,
    viewport,
    adventure.id,
    graph.nodes.length,
    appearance.medallionSize,
    appearance.verticalSpacing,
    appearance.headerIllustration,
    appearance.destinationStyle,
  ]);

  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return;

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => {
        measureGeometry();
      });
      ro.observe(stageEl);
    }

    const onResize = () => measureGeometry();
    window.addEventListener('resize', onResize, { passive: true });

    let cancelled = false;
    if (typeof document !== 'undefined' && (document as any).fonts?.ready) {
      (document as any).fonts.ready.then(() => {
        if (!cancelled) measureGeometry();
      });
    }

    return () => {
      cancelled = true;
      ro?.disconnect();
      window.removeEventListener('resize', onResize);
    };
  }, [measureGeometry]);

  // Auto-center active step on resume (never in compact admin preview)
  useEffect(() => {
    if (compactPreview) return;
    const targetId = graph.activeStepId;
    if (!targetId) return;
    const hasProgress = Boolean(progress && (progress.completedStepIds?.length || 0) > 0);
    const centerKey = `${adventure.id}::${targetId}`;
    if (!hasProgress || hasAutoCenteredRef.current === centerKey) return;

    const entry = nodeButtonRefs.current.get(targetId);
    if (!entry?.el) return;

    hasAutoCenteredRef.current = centerKey;
    const timer = window.setTimeout(() => {
      try {
        entry.el.scrollIntoView({
          behavior: animationsOn ? 'smooth' : 'auto',
          block: 'center',
          inline: 'nearest',
        });
      } catch {
        // Ignore older browsers
      }
    }, 180);

    return () => window.clearTimeout(timer);
  }, [adventure.id, graph.activeStepId, progress, animationsOn, stageSize.height, compactPreview]);

  // Compute exact pixel-space rim-trimmed SVG cubic Bézier paths
  const svgPaths: GeneratedSvgEdgePath[] = useMemo(() => {
    if (stageSize.width <= 0 || measuredPoints.size === 0) return [];
    return buildMeasuredSvgEdgePaths(graph.edges, measuredPoints, stageSize.width, viewport);
  }, [graph.edges, measuredPoints, stageSize.width, viewport]);

  // Animated gliding envelope along the active leading path
  const leadingActivePath = useMemo(() => {
    if (!graph.leadingActiveEdgeId) return null;
    return svgPaths.find((p) => p.edge.id === graph.leadingActiveEdgeId) || null;
  }, [svgPaths, graph.leadingActiveEdgeId]);

  const [envelopePose, setEnvelopePose] = useState<{
    x: number;
    y: number;
    angleDeg: number;
    opacity: number;
  } | null>(null);

  useEffect(() => {
    if (!leadingActivePath || !animationsOn || compactPreview) {
      setEnvelopePose(null);
      return;
    }

    let rafId = 0;
    const durationMs = 1550;
    const startTs = performance.now();

    const tick = (now: number) => {
      const rawT = Math.min(1, (now - startTs) / durationMs);
      const eased =
        rawT < 0.5 ? 4 * rawT * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 3) / 2;
      const curveT = 0.08 + eased * 0.84;
      const pose = evaluateCubicBezierPoint(leadingActivePath, curveT);
      const fadeIn = Math.min(1, rawT * 5);
      const fadeOut = rawT > 0.84 ? Math.max(0, 1 - (rawT - 0.84) / 0.16) : 1;

      setEnvelopePose({
        x: pose.x,
        y: pose.y,
        angleDeg: pose.angleDeg,
        opacity: Math.min(fadeIn, fadeOut),
      });

      if (rawT < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setEnvelopePose(null);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [leadingActivePath, animationsOn, envelopeTriggerCount, compactPreview]);

  // Medallion diameter & icon sizing based on appearance.medallionSize & viewport
  const medallionSizing = useMemo(() => {
    if (isMobileView) {
      if (appearance.medallionSize === 'compact') {
        return { outerClass: 'w-[50px] h-[50px]', iconSize: 21, badgeClass: 'w-[18px] h-[18px] text-[10px] -bottom-2', lockClass: 'w-[18px] h-[18px] -top-0.5 -right-0.5', lockIcon: 9 };
      }
      if (appearance.medallionSize === 'normal') {
        return { outerClass: 'w-[56px] h-[56px]', iconSize: 24, badgeClass: 'w-5 h-5 text-[10px] -bottom-2', lockClass: 'w-5 h-5 -top-0.5 -right-0.5', lockIcon: 10 };
      }
      return { outerClass: 'w-[62px] h-[62px]', iconSize: 26, badgeClass: 'w-[21px] h-[21px] text-[11px] -bottom-2.5', lockClass: 'w-[21px] h-[21px] -top-0.5 -right-0.5', lockIcon: 10 };
    }

    if (appearance.medallionSize === 'compact') {
      return {
        outerClass: 'w-[58px] h-[58px] sm:w-[64px] sm:h-[64px] lg:w-[68px] lg:h-[68px]',
        iconSize: 28,
        badgeClass: 'w-5 h-5 text-[11px] -bottom-2.5',
        lockClass: 'w-5 h-5 top-0 right-0',
        lockIcon: 10,
      };
    }
    if (appearance.medallionSize === 'normal') {
      return {
        outerClass: 'w-[64px] h-[64px] sm:w-[72px] sm:h-[72px] lg:w-[78px] lg:h-[78px]',
        iconSize: 32,
        badgeClass: 'w-[22px] h-[22px] text-[11px] -bottom-2.5',
        lockClass: 'w-[22px] h-[22px] top-0 right-0',
        lockIcon: 11,
      };
    }
    // Default 'large' — balanced sculptural proportions keeping total map height compact (~50% reduction)
    return {
      outerClass: 'w-[70px] h-[70px] sm:w-[80px] sm:h-[80px] lg:w-[86px] lg:h-[86px]',
      iconSize: 36,
      badgeClass: 'w-6 h-6 text-xs -bottom-2.5',
      lockClass: 'w-6 h-6 top-0 right-0',
      lockIcon: 12,
    };
  }, [appearance.medallionSize, isMobileView]);

  const verticalGapClass = useMemo(() => {
    if (appearance.verticalSpacing === 'compact') {
      return isMobileView ? 'gap-5' : 'gap-5 sm:gap-6 lg:gap-7';
    }
    if (appearance.verticalSpacing === 'spacious') {
      return isMobileView ? 'gap-8' : 'gap-8 sm:gap-10 lg:gap-12';
    }
    return isMobileView ? 'gap-6' : 'gap-6 sm:gap-8 lg:gap-9';
  }, [appearance.verticalSpacing, isMobileView]);

  // Active background image URL (uses mobile-specific background on mobile if configured)
  const effectiveBackgroundImageUrl =
    isMobileView && appearance.mobileBackgroundImageUrl
      ? appearance.mobileBackgroundImageUrl
      : appearance.backgroundImageUrl;

  // Selected node resolution for Inspector Dossier
  const selectedNode: AdventureMapNode | null = useMemo(() => {
    return (
      graph.nodeMap.get(selectedNodeKey) ||
      (activeStepEntry ? graph.nodeMap.get(activeStepEntry.step.id) : null) ||
      graph.nodes[0] ||
      null
    );
  }, [graph.nodeMap, graph.nodes, selectedNodeKey, activeStepEntry]);

  const selectedStatus = selectedNode?.kind === 'step' ? selectedNode.status || null : null;
  const effectiveSelectedGame = selectedStatus?.game || null;
  const isSelectedCompleted = Boolean(selectedStatus?.completed);
  const isSelectedPlayable = Boolean(selectedStatus?.unlock.unlocked);
  const isSelectedHiddenTitle = Boolean(
    selectedStatus &&
      adventure.hideFutureStepTitles &&
      !isSelectedCompleted &&
      !isSelectedPlayable &&
      !adminTestMode
  );

  const itemsCount =
    typeof collectedItemsCount === 'number'
      ? collectedItemsCount
      : progress?.collectedItems?.length || 0;

  const isSelectedRewardObtained = useMemo(() => {
    if (!selectedStatus?.step.rewardItem) return false;
    if (isSelectedCompleted) return true;
    const rewardId = selectedStatus.step.rewardItem.id;
    return Boolean(rewardId && progress?.collectedItems?.some((it) => it.id === rewardId));
  }, [selectedStatus?.step.rewardItem, isSelectedCompleted, progress?.collectedItems]);

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStatus) return;
    if (!passwordInput.trim()) {
      setPasswordError('Saisis le mot de passe pour débloquer cette étape.');
      return;
    }
    const ok = onUnlockStepPassword(adventure.id, selectedStatus.step.id, passwordInput);
    if (ok) {
      setPasswordInput('');
      setPasswordError(null);
    } else {
      setPasswordError('Mot de passe incorrect. Vérifie tes indices ou ton inventaire !');
    }
  };

  const handleMedallionClick = (node: AdventureMapNode) => {
    if (compactPreview) {
      setSelectedNodeKey(node.key);
      return;
    }
    if (adminTestMode && node.kind === 'step' && node.status?.game) {
      setSelectedNodeKey(node.key);
      onPlayStep(adventure, node.status.step, node.status.game);
      return;
    }
    if (
      node.kind === 'step' &&
      node.key === selectedNodeKey &&
      node.status?.unlock.unlocked &&
      node.status?.game
    ) {
      onPlayStep(adventure, node.status.step, node.status.game);
      return;
    }
    setSelectedNodeKey(node.key);
    setHoveredLockedKey(null);
  };

  const { metrics } = graph;
  const hasStarted = metrics.completedCount > 0 || Boolean(progress?.currentStepId);

  // Reusable illustrated map parchment card (used both on live page & admin preview!)
  const mapParchmentCard = (
    <div
      className={`relative mx-auto w-full rounded-[26px] p-[6px] shadow-[0_14px_38px_rgba(52,38,18,0.12)] overflow-hidden ${
        compactPreview
          ? isMobileView
            ? 'max-w-[390px]'
            : 'max-w-[740px]'
          : 'w-full'
      }`}
      style={{
        backgroundColor: appearance.paperColor,
        border: `2.2px solid ${appearance.borderColor}`,
      }}
    >
      {/* Inner parallel hairline golden frame (exact mockup double border!) */}
      <div
        className="relative rounded-[20px] overflow-hidden"
        style={{
          backgroundColor: appearance.paperColor,
          border: `1.5px solid ${appearance.borderColor}`,
        }}
      >
        {/* Subtle vintage paper fiber grain */}
        <VintagePaperTextureOverlay borderColor={appearance.borderColor} />

        {/* INDEPENDENT CUSTOM ILLUSTRATED BACKGROUND IMAGE LAYER */}
        {effectiveBackgroundImageUrl && (
          <div
            className="absolute inset-0 z-0 pointer-events-none overflow-hidden"
            aria-hidden="true"
          >
            <img
              src={effectiveBackgroundImageUrl}
              alt=""
              className="w-full h-full select-none"
              style={{
                opacity: appearance.backgroundOpacity / 100,
                objectFit: appearance.backgroundMode,
                objectPosition: `${appearance.backgroundPosX}% ${appearance.backgroundPosY}%`,
                transform: `scale(${appearance.backgroundScale / 100})`,
                transformOrigin: `${appearance.backgroundPosX}% ${appearance.backgroundPosY}%`,
              }}
            />
          </div>
        )}

        {/* MAP STAGE: auto-height container measured by ResizeObserver */}
        <div
          ref={stageRef}
          className={`relative z-10 ${
            isMobileView
              ? 'px-3 pt-4 pb-4'
              : compactPreview
                ? 'px-5 sm:px-8 pt-4 sm:pt-5 pb-5 sm:pb-6'
                : 'px-5 sm:px-10 md:px-14 lg:px-16 pt-4 sm:pt-5 lg:pt-6 pb-5 sm:pb-6 lg:pb-7'
          }`}
        >
          {/* ===============================================================
              MAP HEADER: Centered Serif Adventure Title + Vintage SVG Ornament
              =============================================================== */}
          <header
            className={`relative z-20 text-center space-y-1 ${
              compactPreview ? 'mb-3 sm:mb-4' : 'mb-3 sm:mb-4 lg:mb-5'
            }`}
          >
            <h2
              className={`font-map-serif font-extrabold tracking-tight px-2 ${getAdaptiveTitleSizeClass(
                adventure.title,
                isMobileView
              )}`}
              style={{
                color: appearance.primaryColor,
                textShadow: effectiveBackgroundImageUrl
                  ? `0 1px 12px ${appearance.paperColor}, 0 0 4px ${appearance.paperColor}`
                  : undefined,
              }}
            >
              {adventure.title || 'Nouvelle aventure'}
            </h2>

            <MapHeaderOrnament
              style={appearance.headerIllustration}
              stampText={appearance.headerStampText}
              primaryColor={appearance.primaryColor}
              secondaryColor={appearance.secondaryColor}
              borderColor={appearance.borderColor}
            />
          </header>

          {/* ===============================================================
              RESPONSIVE 1:1 PIXEL SVG GOLDEN DOTTED PATH LAYER
              Strictly behind medallions (z-[2]) and above background image (z-0)
              =============================================================== */}
          {stageSize.width > 0 && stageSize.height > 0 && (
            <svg
              width={stageSize.width}
              height={stageSize.height}
              viewBox={`0 0 ${stageSize.width} ${stageSize.height}`}
              className="absolute inset-0 w-full h-full pointer-events-none z-[2] overflow-visible"
              aria-hidden="true"
            >
              {svgPaths.map((seg) => {
                const { edge, d } = seg;
                const isNewlyDrawn = newlyDrawnEdgeIds.has(edge.id) && animationsOn;
                const isTaken = edge.state === 'taken';
                const isActive = edge.state === 'active';
                const isAlternative = edge.state === 'alternative';

                // Crisp circular golden dots scaled harmonically with the canvas width
                const isWideStage = stageSize.width >= 900;
                const dotSize = isMobileView ? 3.2 : isWideStage ? 4.4 : 4;
                const dotSpacing = isMobileView ? 9 : isWideStage ? 12.2 : 11;

                return (
                  <g key={edge.id}>
                    {/* Subtle paper halo when over custom background illustrations for guaranteed contrast */}
                    {effectiveBackgroundImageUrl && !isAlternative && (
                      <path
                        d={d}
                        fill="none"
                        stroke={appearance.paperColor}
                        strokeOpacity={0.72}
                        strokeWidth={dotSize + 3.8}
                        strokeLinecap="round"
                      />
                    )}

                    {/* Subtle warm highlight underlay for already traversed segments */}
                    {isTaken && (
                      <path
                        d={d}
                        fill="none"
                        stroke={appearance.primaryColor}
                        strokeOpacity={0.18}
                        strokeWidth={dotSize + 4.5}
                        strokeLinecap="round"
                      />
                    )}

                    {/* Primary dotted golden curve (solid stroke color — never disappears!) */}
                    <path
                      d={d}
                      fill="none"
                      stroke={isTaken ? appearance.primaryColor : appearance.pathColor}
                      strokeOpacity={
                        isAlternative ? 0.42 : isTaken ? 0.92 : isActive ? 1 : 0.94
                      }
                      strokeWidth={isAlternative ? dotSize * 0.78 : dotSize}
                      strokeDasharray={`0.1 ${isAlternative ? dotSpacing + 2 : dotSpacing}`}
                      strokeLinecap="round"
                      className={isNewlyDrawn ? 'sk-map-path-draw' : undefined}
                    />

                    {/* Golden shimmer center dot on traversed path so it stays harmonized with the gold trail */}
                    {isTaken && (
                      <path
                        d={d}
                        fill="none"
                        stroke={appearance.pathColor}
                        strokeWidth={dotSize * 0.56}
                        strokeDasharray={`0.1 ${dotSpacing}`}
                        strokeLinecap="round"
                      />
                    )}
                  </g>
                );
              })}
            </svg>
          )}

          {/* GLIDING VINTAGE ENVELOPE ANIMATION ALONG ACTIVE PATH */}
          {envelopePose && animationsOn && !compactPreview && (
            <div
              className="absolute z-20 pointer-events-none"
              style={{
                left: `${envelopePose.x}px`,
                top: `${envelopePose.y}px`,
                opacity: envelopePose.opacity,
                transform: `translate(-50%, -50%) rotate(${envelopePose.angleDeg}deg)`,
              }}
              aria-hidden="true"
            >
              <TinyPostalEnvelopeSvg
                size={28}
                borderColor={appearance.borderColor}
                secondaryColor={appearance.secondaryColor}
                className="drop-shadow-[0_3px_6px_rgba(35,66,50,0.28)]"
              />
            </div>
          )}

          {/* ===============================================================
              AUTOMATIC REAL-GRAPH STEP ROWS & DESTINATION ENVELOPES
              =============================================================== */}
          <div className={`relative z-10 flex flex-col ${verticalGapClass}`}>
            {mapRows.map((row) => {
              const nodeCount = row.nodes.length;

              // Row layout preserving exact mockup proportions:
              // - 1 node: centered (e.g. convergence step 6)
              // - 2 nodes: balanced slightly inset symmetric pair (e.g. branch steps 4 & 5)
              // - 3 nodes: evenly spread trio across the parchment (e.g. 1-2-3, 7-8-9, Destinations I-II-III)
              const rowLayoutClass = row.isEndingRow
                ? nodeCount === 1
                  ? 'flex justify-center pt-1'
                  : nodeCount === 2
                    ? `grid grid-cols-2 gap-3 sm:gap-10 ${compactPreview ? 'max-w-[440px]' : 'max-w-[460px] lg:max-w-[740px]'} mx-auto w-full pt-1`
                    : nodeCount === 3
                      ? 'grid grid-cols-3 gap-2 sm:gap-6 lg:gap-10 w-full pt-1'
                      : 'grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-5 lg:gap-8 w-full pt-1'
                : nodeCount === 1
                  ? 'flex justify-center'
                  : nodeCount === 2
                    ? `grid grid-cols-2 gap-6 sm:gap-16 ${compactPreview ? 'max-w-[520px]' : 'max-w-[560px] lg:max-w-[780px]'} mx-auto w-full`
                    : nodeCount === 3
                      ? 'grid grid-cols-3 gap-2 sm:gap-8 lg:gap-12 w-full'
                      : 'grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6 lg:gap-8 w-full';

              return (
                <div key={`row-${row.rowIndex}`} className={rowLayoutClass}>
                  {row.nodes.map((node) => {
                    const isSelected = selectedNode?.key === node.key;
                    const isEndingNode = node.kind === 'ending';

                    // FINAL DESTINATION ENVELOPE NODE
                    if (isEndingNode && node.ending) {
                      const isReached = progress?.reachedEndingId === node.ending.id;
                      const destLabel = isReached
                        ? node.ending.title
                        : `Destination ${getRomanNumeral(node.endingIndex || 0)}`;

                      return (
                        <VintageDestinationItem
                          key={node.key}
                          style={appearance.destinationStyle}
                          label={destLabel}
                          isReached={isReached}
                          isSelected={isSelected}
                          isAlternative={node.isAlternativePath}
                          animationsEnabled={animationsOn}
                          primaryColor={appearance.primaryColor}
                          secondaryColor={appearance.secondaryColor}
                          borderColor={appearance.borderColor}
                          paperColor={appearance.paperColor}
                          onClick={() => handleMedallionClick(node)}
                          buttonRef={(el) => registerNodeRef(node.key, 'ending', el)}
                        />
                      );
                    }

                    // REGULAR STEP MEDALLION NODE
                    const isCompleted = node.visualState === 'completed';
                    const isCurrent = node.visualState === 'current';
                    const isAvailable = node.visualState === 'available';
                    const isLocked = node.visualState === 'locked';
                    const isAlternative = node.isAlternativePath;
                    const isNewlyUnlocked =
                      newlyUnlockedStepId === node.key && animationsOn;

                    const stepNum = node.stepIndex + 1;
                    const realStepTitle =
                      node.step?.titleOverride ||
                      node.status?.game?.title ||
                      `Étape ${stepNum}`;
                    const lockReason =
                      node.status?.unlock.reason ||
                      'Termine l’étape précédente pour débloquer celle-ci.';

                    // Title visibility rules (Requirement 5):
                    // - Current, completed, available: display full step title cleanly
                    // - Locked with hideFutureStepTitles: NO repetitive "Étape mystère X" text!
                    //   The numbered bordeaux badge already identifies the step cleanly, like the mockup.
                    // - Locked without hideFutureStepTitles: show real title cleanly.
                    const shouldShowSubtitle =
                      isCurrent ||
                      isCompleted ||
                      isAvailable ||
                      adminTestMode ||
                      !adventure.hideFutureStepTitles;

                    // Pick game-type icon (use iconic directional signpost if branch step has no specific game icon)
                    const resolvedGameType =
                      node.status?.game?.gameType ||
                      (node.isBranchPoint ? 'branch_signpost' : undefined);

                    // Colors per exact mockup specification:
                    // - En cours: bordeaux fill + golden icon + golden burst rays
                    // - Terminée: vert sapin fill + golden icon + checkmark badge
                    // - Disponible / Verrouillée: shaded warm cream fill + vert sapin icon (never greyed out!)
                    const innerFillStyle: React.CSSProperties = isCurrent
                      ? {
                          background: `radial-gradient(circle at 38% 32%, ${appearance.secondaryColor} 0%, ${appearance.secondaryColor} 78%, #63161C 100%)`,
                        }
                      : isCompleted
                        ? {
                            background: `radial-gradient(circle at 38% 32%, ${appearance.primaryColor} 0%, ${appearance.primaryColor} 80%, #162B20 100%)`,
                          }
                        : {
                            background: `radial-gradient(circle at 36% 28%, #FFFDF7 0%, ${appearance.medallionColor} 68%, #E7DCBF 100%)`,
                          };

                    const centerIconColor =
                      isCurrent || isCompleted ? '#E8C56E' : appearance.primaryColor;

                    const showLockedTooltip =
                      isLocked && hoveredLockedKey === node.key && !compactPreview;

                    return (
                      <div
                        key={node.key}
                        className={`flex flex-col items-center relative ${
                          isAlternative ? 'opacity-70 hover:opacity-100 transition-opacity' : ''
                        }`}
                      >
                        {/* Medallion Wrapper */}
                        <div className="relative flex items-center justify-center">
                          {/* 3 Decorative Golden Burst Rays around top-left of active medallion (exact mockup!) */}
                          {isCurrent && (
                            <ActiveMedallionBurstRays
                              color={appearance.borderColor}
                              className="absolute -top-4 -left-5 sm:-top-5 sm:-left-6 w-8 h-8 sm:w-10 sm:h-10"
                            />
                          )}

                          {/* Very subtle pulsing aura around active medallion */}
                          {isCurrent && animationsOn && (
                            <span
                              className="absolute -inset-2 rounded-full border-2 pointer-events-none sk-map-medallion-pulse"
                              style={{
                                borderColor: appearance.borderColor,
                                backgroundColor: `${appearance.borderColor}1A`,
                              }}
                              aria-hidden="true"
                            />
                          )}

                          {/* Subtle selection ring */}
                          {isSelected && !compactPreview && (
                            <span
                              className="absolute -inset-2 rounded-full pointer-events-none"
                              style={{
                                boxShadow: `0 0 0 2.5px ${appearance.secondaryColor}`,
                              }}
                              aria-hidden="true"
                            />
                          )}

                          {/* OUTER CIRCULAR DOUBLE-BORDERED MEDALLION BUTTON */}
                          <button
                            ref={(el) => registerNodeRef(node.key, 'step', el)}
                            type="button"
                            onClick={() => handleMedallionClick(node)}
                            onMouseEnter={() => {
                              if (isLocked) setHoveredLockedKey(node.key);
                            }}
                            onMouseLeave={() => {
                              if (hoveredLockedKey === node.key) setHoveredLockedKey(null);
                            }}
                            onFocus={() => {
                              if (isLocked) setHoveredLockedKey(node.key);
                            }}
                            onBlur={() => {
                              if (hoveredLockedKey === node.key) setHoveredLockedKey(null);
                            }}
                            aria-label={`Étape ${stepNum}${
                              shouldShowSubtitle ? ` : ${realStepTitle}` : ''
                            }${
                              isCompleted
                                ? ' (terminée)'
                                : isCurrent
                                  ? ' (en cours)'
                                  : isAvailable
                                    ? ' (disponible)'
                                    : ` (verrouillée : ${lockReason})`
                            }`}
                            aria-pressed={isSelected}
                            className={`relative z-10 rounded-full p-[3.5px] sm:p-[4px] flex items-center justify-center cursor-pointer transition-transform duration-200 hover:scale-[1.05] active:scale-95 focus:outline-none ${medallionSizing.outerClass} ${
                              isNewlyUnlocked ? 'sk-map-step-unlock' : ''
                            }`}
                            style={{
                              border: `2.4px solid ${appearance.borderColor}`,
                              backgroundColor: appearance.paperColor,
                              boxShadow: isCurrent
                                ? '0 10px 24px rgba(105, 32, 38, 0.28)'
                                : isCompleted
                                  ? '0 8px 20px rgba(35, 66, 50, 0.24)'
                                  : '0 6px 16px rgba(84, 64, 34, 0.14)',
                            }}
                          >
                            {/* Inner golden ring + medallion surface */}
                            <span
                              className="w-full h-full rounded-full flex items-center justify-center overflow-hidden"
                              style={{
                                border: `1.8px solid ${appearance.borderColor}`,
                                ...innerFillStyle,
                              }}
                            >
                              <StepGameTypeIcon
                                gameType={resolvedGameType}
                                size={medallionSizing.iconSize}
                                color={centerIconColor}
                              />
                            </span>

                            {/* TOP-RIGHT BADGE: Padlock (locked) OR Validation Check (completed) */}
                            {isLocked && (
                              <span
                                className={`absolute z-20 rounded-full flex items-center justify-center shadow-xs ${medallionSizing.lockClass}`}
                                style={{
                                  backgroundColor: appearance.primaryColor,
                                  border: `2px solid ${appearance.paperColor}`,
                                  color: '#E8C56E',
                                }}
                                title={lockReason}
                              >
                                <Lock
                                  style={{
                                    width: medallionSizing.lockIcon,
                                    height: medallionSizing.lockIcon,
                                  }}
                                />
                              </span>
                            )}

                            {isCompleted && (
                              <span
                                className={`absolute z-20 rounded-full flex items-center justify-center shadow-xs ${medallionSizing.lockClass}`}
                                style={{
                                  backgroundColor: '#E8C56E',
                                  border: `2px solid ${appearance.primaryColor}`,
                                  color: appearance.primaryColor,
                                }}
                                title="Étape terminée"
                              >
                                <Check
                                  className="stroke-[3]"
                                  style={{
                                    width: medallionSizing.lockIcon,
                                    height: medallionSizing.lockIcon,
                                  }}
                                />
                              </span>
                            )}

                            {/* BOTTOM CENTERED BORDEAUX NUMBER BADGE (slightly overlapping medallion) */}
                            <span
                              className={`absolute left-1/2 -translate-x-1/2 z-20 rounded-full flex items-center justify-center font-map-serif font-bold text-white leading-none tabular-nums shadow-xs ${medallionSizing.badgeClass}`}
                              style={{
                                backgroundColor: appearance.secondaryColor,
                                border: `2px solid ${appearance.paperColor}`,
                              }}
                            >
                              {stepNum}
                            </span>
                          </button>

                          {/* Accessible Tooltip on Hover/Focus for Locked Steps */}
                          {showLockedTooltip && (
                            <div
                              role="tooltip"
                              className="absolute bottom-full mb-3 left-1/2 -translate-x-1/2 z-40 w-56 sm:w-64 px-3 py-2 rounded-xl text-[#FAF3E6] shadow-lg text-[11px] leading-snug text-center pointer-events-none"
                              style={{
                                backgroundColor: appearance.primaryColor,
                                border: `1.5px solid ${appearance.borderColor}`,
                              }}
                            >
                              <span className="font-bold block text-[#E8C56E] mb-0.5">
                                {adminTestMode
                                  ? `Mode test admin · Étape ${stepNum}`
                                  : `Étape ${stepNum} verrouillée`}
                              </span>
                              <span>
                                {adminTestMode
                                  ? `Cliquable pour tester librement (verrouillée pour les joueurs : ${lockReason})`
                                  : lockReason}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* STEP TITLE BELOW MEDALLION (multi-line serif, never truncated, omitted on hidden locked steps) */}
                        {shouldShowSubtitle && (
                          <div
                            className={`mt-3 text-center px-1.5 rounded-lg ${
                              nodeCount >= 3
                                ? compactPreview
                                  ? 'max-w-[112px] sm:max-w-[168px]'
                                  : 'max-w-[112px] sm:max-w-[180px] lg:max-w-[230px]'
                                : compactPreview
                                  ? 'max-w-[160px] sm:max-w-[210px]'
                                  : 'max-w-[160px] sm:max-w-[220px] lg:max-w-[260px]'
                            }`}
                          >
                            <p
                              className={`font-map-serif font-extrabold leading-[1.12] break-words ${
                                isCurrent
                                  ? 'text-[12px] sm:text-[14px] lg:text-[15px]'
                                  : 'text-[11px] sm:text-[13px] lg:text-[14px]'
                              }`}
                              style={{
                                color: appearance.primaryColor,
                                textShadow: effectiveBackgroundImageUrl
                                  ? `0 0 10px ${appearance.paperColor}, 0 0 4px ${appearance.paperColor}, 0 1px 2px ${appearance.paperColor}`
                                  : undefined,
                              }}
                            >
                              {realStepTitle}
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );

  // In Admin live preview mode, render ONLY the pure parchment map card cleanly!
  if (compactPreview) {
    return <div className={className}>{mapParchmentCard}</div>;
  }

  return (
    <div className={`space-y-5 sm:space-y-6 ${className}`}>
      {/* =====================================================================
          1. SINGLE UNIFIED ADVENTURE HERO + PROGRESS + SELECTED STEP CARD
             (Hidden once completed for players; kept accessible in Admin Test Mode)
          ===================================================================== */}
      {(!adventureFinished || adminTestMode) && (
        <div
          ref={inspectorRef}
          className={
            unifiedCardChrome?.cardClassName ||
            'w-full bg-[#FFFDF8] border-2 border-[#C49A45]/55 rounded-3xl shadow-xs overflow-hidden'
          }
        >
          {unifiedCardChrome?.topTrim}

          <div className={unifiedHeroHeader ? 'p-6 sm:p-8 space-y-5 text-left' : 'p-4 sm:p-6 space-y-4'}>
            {unifiedHeroHeader}

          {/* TOP STRIP: AVANCEMENT DU PARCOURS */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-[#234232]">
                <span>Avancement du parcours</span>
                {metrics.hasBranches && (
                  <span className="text-[11px] font-semibold text-[#6F6356] inline-flex items-center gap-1">
                    <GitBranch className="w-3 h-3 text-[#8B232B]" />
                    <span>Embranchements</span>
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm font-black text-[#234232] tabular-nums">
                {metrics.completedCount} / {metrics.totalSteps} étape
                {metrics.totalSteps > 1 ? 's' : ''}
                {metrics.hasBranches ? ' sur ta voie' : ''} ·{' '}
                <span className="text-[#8B232B]">{metrics.percent}%</span>
              </p>
            </div>

            <div
              className="w-full h-2.5 rounded-full bg-[#EDE4D2] overflow-hidden border border-[#C49A45]/35"
              role="progressbar"
              aria-valuenow={metrics.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Progression de l’aventure : ${metrics.percent}%`}
            >
              <div
                className="h-full rounded-full transition-all duration-500 ease-out"
                style={{
                  width: `${metrics.percent}%`,
                  backgroundImage: `linear-gradient(90deg, ${appearance.primaryColor} 0%, ${appearance.secondaryColor} 65%, ${appearance.pathColor} 100%)`,
                }}
              />
            </div>
          </div>

          {/* MERGED BODY: SELECTED STEP OR DESTINATION DETAILS + SINGLE ACTION BAR */}
          <div className="pt-4 border-t border-[#C49A45]/25 space-y-3">
            {selectedNode?.kind === 'ending' && selectedNode.ending ? (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border-2"
                      style={{
                        backgroundColor:
                          selectedNode.visualState === 'completed'
                            ? appearance.primaryColor
                            : appearance.paperColor,
                        borderColor: appearance.borderColor,
                        color:
                          selectedNode.visualState === 'completed'
                            ? '#E8C56E'
                            : appearance.secondaryColor,
                      }}
                    >
                      {selectedNode.visualState === 'completed' ? (
                        <Trophy className="w-5 h-5" />
                      ) : (
                        <TinyPostalEnvelopeSvg
                          size={26}
                          borderColor={appearance.borderColor}
                          secondaryColor={appearance.secondaryColor}
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-black uppercase tracking-wider text-[#8C641D]">
                        {selectedNode.visualState === 'completed'
                          ? 'Dénouement découvert'
                          : 'Destination scellée'}
                      </p>
                      <h3 className="text-base sm:text-lg font-map-serif font-extrabold text-[#234232] leading-snug">
                        {selectedNode.visualState === 'completed'
                          ? selectedNode.ending.title
                          : `Destination ${getRomanNumeral(selectedNode.endingIndex || 0)}`}
                      </h3>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {!unifiedHeroHeader && (
                      <button
                        type="button"
                        onClick={() => onOpenInventory()}
                        className="min-h-[42px] px-3.5 py-2 rounded-2xl bg-[#FAF3E6] hover:bg-[#F2E6D0] text-[#234232] border border-[#C49A45]/70 text-xs sm:text-sm font-black cursor-pointer transition-colors inline-flex items-center gap-2"
                        aria-label={`Ouvrir l’inventaire (${itemsCount} objet${itemsCount > 1 ? 's' : ''})`}
                      >
                        <Backpack className="w-4 h-4 text-[#8B232B]" />
                        <span>Inventaire</span>
                        <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-[#234232] text-[#E8C56E] text-[11px] font-black tabular-nums">
                          {itemsCount}
                        </span>
                      </button>
                    )}

                    {activeStepEntry && activeStepEntry.unlock.unlocked && activeStepEntry.game && (
                      <button
                        type="button"
                        onClick={() =>
                          onPlayStep(adventure, activeStepEntry.step, activeStepEntry.game!)
                        }
                        className="min-h-[42px] py-2.5 px-5 rounded-2xl bg-[#B82E3D] hover:bg-[#9C2331] text-white text-xs sm:text-sm font-black shadow-sm cursor-pointer transition-all active:scale-[0.98] inline-flex items-center justify-center gap-2"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>{hasStarted ? 'Reprendre l’aventure' : 'Commencer l’aventure'}</span>
                      </button>
                    )}

                    {hasStarted && onRequestResetAdventure && (
                      <button
                        type="button"
                        onClick={onRequestResetAdventure}
                        className="min-h-[42px] py-2 px-3.5 rounded-2xl bg-white hover:bg-rose-50 border border-[#E5DDD0] hover:border-rose-300 text-[#5C534A] hover:text-[#B82E3D] font-bold text-xs cursor-pointer transition-all inline-flex items-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Recommencer</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="bg-[#FAF3E6] border border-[#C49A45]/35 rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm text-[#5C534A] leading-relaxed">
                  Cette enveloppe reste cachetée pour préserver le secret de ce dénouement. Poursuis ton parcours et tes choix pour la desceller.
                </div>
              </>
            ) : selectedStatus ? (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div
                      className="w-11 h-11 rounded-full flex items-center justify-center shrink-0 border-2"
                      style={{
                        backgroundColor: isSelectedCompleted
                          ? appearance.primaryColor
                          : activeStepEntry?.step.id === selectedStatus.step.id
                            ? appearance.secondaryColor
                            : appearance.medallionColor,
                        borderColor: appearance.borderColor,
                        color:
                          isSelectedCompleted ||
                          activeStepEntry?.step.id === selectedStatus.step.id
                            ? '#E8C56E'
                            : appearance.primaryColor,
                      }}
                    >
                      {isSelectedPlayable || isSelectedCompleted ? (
                        <StepGameTypeIcon
                          gameType={effectiveSelectedGame?.gameType}
                          size={22}
                          color="currentColor"
                        />
                      ) : (
                        <Lock className="w-4 h-4" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-black uppercase tracking-wider">
                        <span className="text-[#8C641D]">
                          Étape {(selectedNode?.stepIndex ?? 0) + 1}
                        </span>
                        <span className="text-[#C49A45]">·</span>
                        <span
                          style={{
                            color: isSelectedCompleted
                              ? appearance.primaryColor
                              : activeStepEntry?.step.id === selectedStatus.step.id
                                ? appearance.secondaryColor
                                : '#7A7065',
                          }}
                        >
                          {isSelectedCompleted
                            ? 'Terminée'
                            : activeStepEntry?.step.id === selectedStatus.step.id
                              ? 'En cours'
                              : isSelectedPlayable
                                ? 'Disponible'
                                : 'Verrouillée'}
                        </span>
                        {effectiveSelectedGame?.gameType && !isSelectedHiddenTitle && (
                          <>
                            <span className="text-[#C49A45]">·</span>
                            <span className="normal-case font-semibold text-[#6F655B]">
                              {getGameTypeLabel(effectiveSelectedGame.gameType)}
                            </span>
                          </>
                        )}
                      </div>

                      <h3 className="mt-0.5 text-base sm:text-lg font-map-serif font-extrabold text-[#234232] leading-snug break-words">
                        {isSelectedHiddenTitle
                          ? `Étape ${(selectedNode?.stepIndex ?? 0) + 1}`
                          : selectedStatus.step.titleOverride ||
                            effectiveSelectedGame?.title ||
                            `Étape ${(selectedNode?.stepIndex ?? 0) + 1}`}
                      </h3>
                    </div>
                  </div>

                  {/* Single Clean Action Cluster (zero duplicate buttons) */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {!unifiedHeroHeader && (
                      <button
                        type="button"
                        onClick={() => onOpenInventory()}
                        className="min-h-[42px] px-3.5 py-2 rounded-2xl bg-[#FAF3E6] hover:bg-[#F2E6D0] text-[#234232] border border-[#C49A45]/70 text-xs sm:text-sm font-black cursor-pointer transition-colors inline-flex items-center gap-2"
                        aria-label={`Ouvrir l’inventaire (${itemsCount} objet${itemsCount > 1 ? 's' : ''})`}
                      >
                        <Backpack className="w-4 h-4 text-[#8B232B]" />
                        <span>Inventaire</span>
                        <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-[#234232] text-[#E8C56E] text-[11px] font-black tabular-nums">
                          {itemsCount}
                        </span>
                      </button>
                    )}

                    {!effectiveSelectedGame && (isSelectedCompleted || isSelectedPlayable || adminTestMode) ? (
                      <button
                        type="button"
                        disabled
                        className="min-h-[42px] py-2 px-3.5 rounded-2xl font-bold text-xs bg-amber-50 border border-amber-200 text-amber-900 cursor-not-allowed inline-flex items-center justify-center gap-1.5"
                      >
                        <span>
                          {isLoadingGames
                            ? 'Chargement…'
                            : `Jeu introuvable (${selectedStatus.step.gameId})`}
                        </span>
                      </button>
                    ) : isSelectedCompleted && effectiveSelectedGame ? (
                      <button
                        type="button"
                        onClick={() =>
                          onPlayStep(adventure, selectedStatus.step, effectiveSelectedGame)
                        }
                        className="min-h-[42px] py-2 px-4 rounded-2xl font-black text-xs sm:text-sm bg-[#FAF3E6] hover:bg-[#F2E6D0] text-[#234232] border-2 border-[#234232]/40 cursor-pointer transition-all active:scale-[0.98] inline-flex items-center justify-center gap-2"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-[#234232]" />
                        <span>{adminTestMode ? 'Tester / Rejouer' : 'Revoir / Rejouer'}</span>
                      </button>
                    ) : isSelectedPlayable && effectiveSelectedGame ? (
                      <button
                        type="button"
                        onClick={() =>
                          onPlayStep(adventure, selectedStatus.step, effectiveSelectedGame)
                        }
                        className="min-h-[44px] py-2.5 px-5 rounded-2xl font-black text-xs sm:text-sm bg-[#B82E3D] hover:bg-[#9C2331] text-white shadow-sm cursor-pointer transition-all active:scale-[0.98] inline-flex items-center justify-center gap-2"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>
                          {activeStepEntry?.step.id === selectedStatus.step.id
                            ? hasStarted
                              ? 'Reprendre mon aventure'
                              : 'Commencer l’aventure'
                            : 'Jouer cette étape'}
                        </span>
                      </button>
                    ) : adminTestMode && effectiveSelectedGame ? (
                      <button
                        type="button"
                        onClick={() =>
                          onPlayStep(adventure, selectedStatus.step, effectiveSelectedGame)
                        }
                        className="min-h-[42px] py-2 px-4 rounded-2xl font-black text-xs sm:text-sm bg-[#234232] hover:bg-[#183024] text-[#F3D27A] border border-[#C99A3B] shadow-sm cursor-pointer transition-all active:scale-[0.98] inline-flex items-center justify-center gap-2"
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        <span>Tester cette étape</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled
                        className="min-h-[42px] py-2 px-4 rounded-2xl font-bold text-xs bg-[#EDE6D8] text-[#756C61] cursor-not-allowed inline-flex items-center justify-center gap-1.5"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>Étape verrouillée</span>
                      </button>
                    )}

                    {hasStarted && onRequestResetAdventure && (
                      <button
                        type="button"
                        onClick={onRequestResetAdventure}
                        className="min-h-[42px] py-2 px-3.5 rounded-2xl bg-white hover:bg-rose-50 border border-[#E5DDD0] hover:border-rose-300 text-[#5C534A] hover:text-[#B82E3D] font-bold text-xs cursor-pointer transition-all inline-flex items-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Recommencer</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Narrative Intro / Description ("Carnet de route") */}
                {!isSelectedHiddenTitle &&
                  (selectedStatus.step.introText || selectedStatus.step.description) && (
                    <div className="bg-[#FAF3E6] border border-[#C49A45]/35 rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm text-[#352D26] leading-relaxed whitespace-pre-line">
                      <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-[#8C641D] mb-1">
                        <ScrollText className="w-3.5 h-3.5 text-[#8B232B]" />
                        <span>Carnet de route</span>
                      </div>
                      {selectedStatus.step.introText || selectedStatus.step.description}
                    </div>
                  )}

                {/* Contextual notices: Branching / Alternative / Reward / Unlock */}
                {(selectedNode?.isBranchPoint ||
                  (selectedNode?.isAlternativePath && !isSelectedCompleted) ||
                  (selectedStatus.step.rewardItem && isSelectedRewardObtained) ||
                  (!isSelectedPlayable && !isSelectedCompleted)) && (
                  <div className="space-y-2">
                    {selectedNode?.isBranchPoint && (
                      <div className="bg-[#FAF3E6] border border-[#C49A45]/45 rounded-2xl px-3 py-2 text-xs text-[#4A3F35] flex items-start gap-2">
                        <GitBranch className="w-4 h-4 text-[#8B232B] shrink-0 mt-0.5" />
                        <div>
                          <span className="font-black text-[#234232]">
                            Carrefour de l’aventure :{' '}
                          </span>
                          <span>
                            {isSelectedCompleted
                              ? 'cette étape ouvre plusieurs voies. Tu peux la rejouer pour explorer un autre choix.'
                              : 'un choix déterminant t’attendra à l’issue de cette étape.'}
                          </span>
                        </div>
                      </div>
                    )}

                    {selectedNode?.isAlternativePath && !isSelectedCompleted && (
                      <div className="bg-[#F6F1E6] border border-[#D4C7B2] rounded-2xl px-3 py-2 text-xs text-[#5F564D] leading-relaxed">
                        Cette étape correspond à une voie alternative : elle n’est pas nécessaire pour achever ton parcours actuel.
                      </div>
                    )}

                    {/* Obtained Reward Item (STRICTLY hidden until obtained!) */}
                    {selectedStatus.step.rewardItem && isSelectedRewardObtained && (
                      <button
                        type="button"
                        onClick={() => onOpenInventory(selectedStatus.step.rewardItem!.id)}
                        className="w-full group flex items-center gap-3 px-3 py-2 rounded-2xl bg-[#EEF6F3] hover:bg-[#E3F0EB] border border-[#234232]/25 transition-colors cursor-pointer text-left"
                      >
                        <div className="w-9 h-9 rounded-xl bg-white border border-[#C49A45]/50 flex items-center justify-center shrink-0 overflow-hidden">
                          {selectedStatus.step.rewardItem.imageUrl ? (
                            <img
                              src={selectedStatus.step.rewardItem.imageUrl}
                              alt={selectedStatus.step.rewardItem.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <MazeAssetBadge
                              asset={{
                                kind: 'svg',
                                svgId: (selectedStatus.step.rewardItem.iconSvgId as any) || 'key',
                              }}
                              size={22}
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[10px] font-black uppercase tracking-wider text-[#234232] flex items-center gap-1">
                            <Check className="w-3 h-3 stroke-[3]" />
                            <span>Objet obtenu · Examiner dans l’inventaire</span>
                          </p>
                          <p className="text-xs sm:text-sm font-black text-[#234232] group-hover:text-[#8B232B] transition-colors leading-snug">
                            {selectedStatus.step.rewardItem.name}
                          </p>
                        </div>
                      </button>
                    )}

                    {/* Locked Step Explanation & Password Form */}
                    {!isSelectedPlayable && !isSelectedCompleted && (
                      <div
                        className={`rounded-2xl px-3.5 py-2.5 space-y-2 text-left border ${
                          adminTestMode
                            ? 'bg-[#FFF8E6] border-[#C99A3B]/55'
                            : 'bg-[#FDF4F4] border-[#E5B8BD]'
                        }`}
                      >
                        <div
                          className={`flex flex-wrap items-center gap-2 text-xs ${
                            adminTestMode ? 'text-[#6A4A14]' : 'text-[#6B2D35]'
                          }`}
                        >
                          <span
                            className={`inline-flex items-center gap-1.5 font-black ${
                              adminTestMode ? 'text-[#7A4F0B]' : 'text-[#8B232B]'
                            }`}
                          >
                            {selectedStatus.unlock.needsPassword ? (
                              <KeyRound className="w-3.5 h-3.5 text-[#8B232B]" />
                            ) : (
                              <Lock className="w-3.5 h-3.5 text-[#8B232B]" />
                            )}
                            <span>
                              {adminTestMode
                                ? 'Mode test admin · Verrouillé pour les joueurs :'
                                : 'Conditions de déblocage :'}
                            </span>
                          </span>
                          <span className="font-medium">
                            {selectedStatus.unlock.reason ||
                              'Termine l’étape précédente de l’aventure pour débloquer celle-ci.'}
                          </span>
                        </div>

                        {selectedStatus.unlock.needsPassword && (
                          <form onSubmit={handlePasswordSubmit} className="space-y-1.5 pt-0.5">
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
                                placeholder="Entre le code secret..."
                                className="flex-1 min-h-[38px] px-3 py-1 bg-white border border-[#D4CBBF] rounded-xl text-xs font-bold text-[#234232]"
                              />
                              <button
                                type="submit"
                                className="min-h-[38px] px-4 py-1 bg-[#234232] hover:bg-[#193024] text-white rounded-xl text-xs font-black cursor-pointer transition-colors"
                              >
                                Valider
                              </button>
                            </div>
                            {passwordError && (
                              <p className="text-[11px] text-[#8B232B] font-bold">
                                {passwordError}
                              </p>
                            )}
                          </form>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : null}
          </div>

            {unifiedHeroFooter}
          </div>

          {unifiedCardChrome?.bottomTrim}
        </div>
      )}

      {/* =====================================================================
          2. FULL-WIDTH VINTAGE ILLUSTRATED MAP PARCHMENT
          ===================================================================== */}
      <div className="w-full">{mapParchmentCard}</div>
    </div>
  );
};
