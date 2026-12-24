import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  RotateCcw,
  Clock,
  Check,
  Sparkles,
  CheckCircle2,
  Download,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Grid3X3,
  Layers,
  StickyNote,
  Lightbulb,
  ArrowLeft,
  ArrowRight,
  SlidersHorizontal,
  X,
  Feather,
  AlertCircle,
  EyeOff,
  Maximize2,
  Minimize2,
  ListChecks,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { toPng } from 'html-to-image';
import {
  LogigrammeData,
  LogigrammeDifficulty,
  LOGIGRAMME_DIFFICULTIES,
  LOGIGRAMME_DIFFICULTY_META,
  normalizeLogigrammeData,
  makeGridCellKey,
  validatePlayerLogigrammeGrid,
} from '../../utils/logigrammeSolver';

import { PlayerSaveSnapshot } from '../../types';

interface LogigrammePlayerProps {
  gameId?: string;
  gameData?: any;
  title: string;
  description: string;
  /** Optional text already shown outside the player (e.g. 'Informations pour ton enquête') to prevent duplicating data.storyIntro */
  suppressDuplicateText?: string;
  /** True when played inside an adventure or sequel chain so victory routes smoothly to the next step */
  isInAdventure?: boolean;
  onComplete?: (
    score: number,
    maxScore: number,
    timeSpent: number,
    extraStats?: { moves?: number }
  ) => void;
  onBackToPortal?: () => void;
  isPaused?: boolean;
  allowPngDownload?: boolean;
  initialDifficulty?: LogigrammeDifficulty;
  isPreview?: boolean;
  initialSavedState?: Record<string, any> | null;
  onSaveStateChange?: (snapshot: PlayerSaveSnapshot) => void;
  userScope?: string;
}

interface SavedDifficultyProgress {
  gridValues: Record<string, 'O' | 'X'>;
  checkedClues: Record<string, boolean>;
  notes: string;
  seconds: number;
  timerEnabled: boolean;
  solved: boolean;
  moves: number;
}

export interface LogigrammeGridDimensions {
  cellSize: number;
  labelWidth: number;
  headerHeight: number;
  totalGridWidth: number;
  fitsWithoutScroll: boolean;
}

/**
 * Dynamically computes strictly square cell dimensions & adaptive label width
 * so the triangular grid fits cleanly inside the available container width without overflow.
 */
export function computeLogigrammeDimensions(params: {
  availableWidth: number;
  categoriesCount: number;
  itemsPerCategory: number;
  maxRowLabelChars: number;
  maxColLabelChars: number;
  zoom?: number;
}): LogigrammeGridDimensions {
  const {
    availableWidth,
    categoriesCount,
    itemsPerCategory,
    maxRowLabelChars,
    maxColLabelChars,
    zoom = 1,
  } = params;

  const totalCols = Math.max(1, (categoriesCount - 1) * itemsPerCategory);
  // Outer border (4px) + 2px dividers between left labels and each horizontal category block
  const borderPx = 4 + categoriesCount * 2;
  const safeWidth = Math.max(260, Math.floor(availableWidth));

  // Ideal label width based on longest row label, capped cleanly
  const idealLabel = Math.min(136, Math.max(90, Math.round(maxRowLabelChars * 7.2 + 24)));
  // Minimum readable label width when space is tight
  const minLabel = Math.min(
    idealLabel,
    Math.max(76, Math.min(104, Math.floor(safeWidth * 0.23)))
  );

  // Compute optimal base square cell size at 100% zoom
  let baseLabelWidth = idealLabel;
  let rawCell = Math.floor((safeWidth - baseLabelWidth - borderPx) / totalCols);

  if (rawCell < 30 && baseLabelWidth > minLabel) {
    const neededExtra = (30 - rawCell) * totalCols;
    baseLabelWidth = Math.round(Math.max(minLabel, idealLabel - neededExtra));
    rawCell = Math.floor((safeWidth - baseLabelWidth - borderPx) / totalCols);
  }

  // Keep square cells comfortably sized (24px min for readability, 44px max for balance)
  const baseCell = Math.min(44, Math.max(24, rawCell));

  // Apply user zoom directly to layout dimensions (no CSS transform ghost overflow)
  const cellSize = Math.max(22, Math.min(56, Math.round(baseCell * zoom)));
  const labelZoomFactor = Math.min(1.15, Math.max(0.88, zoom));
  const labelWidth = Math.max(74, Math.min(156, Math.round(baseLabelWidth * labelZoomFactor)));

  // Adaptive vertical header height so column labels stay crisp & readable
  const headerHeight = Math.min(
    132,
    Math.max(88, Math.round(maxColLabelChars * 6.8 + 26))
  );

  const totalGridWidth = labelWidth + totalCols * cellSize + borderPx;
  const fitsWithoutScroll = totalGridWidth <= safeWidth + 2;

  return {
    cellSize,
    labelWidth,
    headerHeight,
    totalGridWidth,
    fitsWithoutScroll,
  };
}

/**
 * Applies a cell toggle ('empty' -> 'X' -> 'O' -> 'empty') and, when placing 'O' with auto-exclude active,
 * fills BOTH the entire row and the entire column of that sub-table simultaneously with 'X'.
 */
export function applyLogigrammeCellToggle(params: {
  gridValues: Record<string, 'O' | 'X'>;
  catV: number;
  itemV: number;
  catH: number;
  itemH: number;
  itemsPerCategory: number;
  allowAutoExclude: boolean;
}): Record<string, 'O' | 'X'> {
  const { gridValues, catV, itemV, catH, itemH, itemsPerCategory, allowAutoExclude } = params;
  const key = makeGridCellKey(catV, itemV, catH, itemH);
  const current = gridValues[key];
  const nextVal: 'X' | 'O' | undefined = !current ? 'X' : current === 'X' ? 'O' : undefined;

  const nextGrid: Record<string, 'O' | 'X'> = { ...gridValues };
  if (nextVal) {
    nextGrid[key] = nextVal;
  } else {
    delete nextGrid[key];
  }

  if (nextVal === 'O' && allowAutoExclude) {
    for (let k = 0; k < itemsPerCategory; k++) {
      // Fill entire row in this sub-table
      if (k !== itemH) {
        const rKey = makeGridCellKey(catV, itemV, catH, k);
        if (nextGrid[rKey] !== 'X') {
          nextGrid[rKey] = 'X';
        }
      }
      // Fill entire column in this sub-table simultaneously
      if (k !== itemV) {
        const cKey = makeGridCellKey(catV, k, catH, itemH);
        if (nextGrid[cKey] !== 'X') {
          nextGrid[cKey] = 'X';
        }
      }
    }
  }

  return nextGrid;
}

function normCompareText(value: string): string {
  return value.replace(/\s+/g, ' ').trim().toLowerCase();
}

function getStorageKey(gameId: string, diff: LogigrammeDifficulty, userScope = 'guest'): string {
  const cleanScope = (userScope || 'guest').trim().toLowerCase() || 'guest';
  return `sk_logigramme_v2_${cleanScope}_${gameId}_${diff}`;
}

function loadSavedProgress(
  gameId: string,
  diff: LogigrammeDifficulty,
  isPreview: boolean,
  userScope = 'guest'
): SavedDifficultyProgress | null {
  if (isPreview || typeof window === 'undefined') return null;
  try {
    const raw =
      window.localStorage.getItem(getStorageKey(gameId, diff, userScope)) ||
      (userScope === 'guest'
        ? window.localStorage.getItem(`sk_logigramme_v2_${gameId}_${diff}`)
        : null);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      gridValues: parsed.gridValues || {},
      checkedClues: parsed.checkedClues || {},
      notes: typeof parsed.notes === 'string' ? parsed.notes : '',
      seconds: typeof parsed.seconds === 'number' ? parsed.seconds : 0,
      timerEnabled: typeof parsed.timerEnabled === 'boolean' ? parsed.timerEnabled : true,
      solved: Boolean(parsed.solved),
      moves: typeof parsed.moves === 'number' ? parsed.moves : 0,
    };
  } catch {
    return null;
  }
}

function saveProgress(
  gameId: string,
  diff: LogigrammeDifficulty,
  progress: SavedDifficultyProgress,
  isPreview: boolean,
  userScope = 'guest'
) {
  if (isPreview || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getStorageKey(gameId, diff, userScope), JSON.stringify(progress));
  } catch {
    // Ignore quota errors cleanly
  }
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m} min ${String(s).padStart(2, '0')} s`;
}

const FourPointStar: React.FC<{ className?: string; style?: React.CSSProperties }> = ({
  className = '',
  style,
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={className}
    style={style}
  >
    <path d="M12 1.5L14.3 9.7L22.5 12L14.3 14.3L12 22.5L9.7 14.3L1.5 12L9.7 9.7L12 1.5Z" />
  </svg>
);

export const LogigrammePlayer: React.FC<LogigrammePlayerProps> = ({
  gameId = 'default',
  gameData,
  title,
  description,
  suppressDuplicateText = '',
  isInAdventure = false,
  onComplete,
  onBackToPortal,
  isPaused = false,
  allowPngDownload = true,
  initialDifficulty,
  isPreview = false,
  initialSavedState = null,
  onSaveStateChange,
  userScope = 'guest',
}) => {
  const data: LogigrammeData = useMemo(() => normalizeLogigrammeData(gameData), [gameData]);
  const categories = data.categories;
  const C = categories.length;
  const N = categories[0]?.items.length || 0;

  const enabledDifficulties = useMemo(
    () => LOGIGRAMME_DIFFICULTIES.filter((d) => data.difficulties[d]?.enabled),
    [data]
  );

  // Never let storyIntro hide complementary instructions, and never duplicate identical text
  const primaryIntroText = (description || '').trim();
  const extraStoryIntroText = useMemo(() => {
    const rawStory = (data.storyIntro || '').trim();
    if (!rawStory) return '';
    const normStory = normCompareText(rawStory);
    if (primaryIntroText && normStory === normCompareText(primaryIntroText)) return '';
    if (suppressDuplicateText && normStory === normCompareText(suppressDuplicateText)) return '';
    return rawStory;
  }, [data.storyIntro, primaryIntroText, suppressDuplicateText]);

  const hydratedFromInitialRef = useRef(false);

  // Determine initial screen: difficulty selector unless previewing a specific difficulty, resuming universal save, or single-level game
  const [selectedDifficulty, setSelectedDifficulty] = useState<LogigrammeDifficulty | null>(() => {
    if (
      !isPreview &&
      initialSavedState?.selectedDifficulty &&
      data.difficulties[initialSavedState.selectedDifficulty as LogigrammeDifficulty]?.enabled
    ) {
      return initialSavedState.selectedDifficulty as LogigrammeDifficulty;
    }
    if (initialDifficulty && data.difficulties[initialDifficulty]?.enabled) {
      return initialDifficulty;
    }
    if (data.isLegacy && enabledDifficulties.length === 1) {
      return enabledDifficulties[0];
    }
    return null;
  });

  // Sync if initialDifficulty prop changes (admin preview tab switch)
  useEffect(() => {
    if (initialDifficulty && data.difficulties[initialDifficulty]?.enabled) {
      setSelectedDifficulty(initialDifficulty);
    }
  }, [initialDifficulty, data]);

  // Active gameplay state
  const [gridValues, setGridValues] = useState<Record<string, 'O' | 'X'>>({});
  const [historyPast, setHistoryPast] = useState<Record<string, 'O' | 'X'>[]>([]);
  const [historyFuture, setHistoryFuture] = useState<Record<string, 'O' | 'X'>[]>([]);
  const [checkedClues, setCheckedClues] = useState<Record<string, boolean>>({});
  const [notes, setNotes] = useState<string>('');
  const [seconds, setSeconds] = useState<number>(0);
  const [timerEnabled, setTimerEnabled] = useState<boolean>(true);
  const [moves, setMoves] = useState<number>(0);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);
  const [autoExclude, setAutoExclude] = useState<boolean>(false);
  const [revealedHintsCount, setRevealedHintsCount] = useState<number>(0);

  // UI controls
  const [zoom, setZoom] = useState<number>(1);
  const [viewMode, setViewMode] = useState<'triangle' | 'single'>(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 640 && (C - 1) * N > 6) {
      return 'single';
    }
    return 'triangle';
  });
  const [focusedTableIdx, setFocusedTableIdx] = useState<number>(0);
  const [hoveredCell, setHoveredCell] = useState<{
    catV: number;
    itemV: number;
    catH: number;
    itemH: number;
  } | null>(null);
  const [showNotesPanel, setShowNotesPanel] = useState<boolean>(false);
  const [showResetConfirm, setShowResetConfirm] = useState<boolean>(false);
  const [showSwitchConfirm, setShowSwitchConfirm] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'info' | 'error'; message: string } | null>(
    null
  );
  const [exportFormat, setExportFormat] = useState<'a4' | 'a5'>('a4');
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [imageLoadFailed, setImageLoadFailed] = useState<boolean>(false);
  const [isFullScreenGrid, setIsFullScreenGrid] = useState<boolean>(false);
  const [showMobileCluesDrawer, setShowMobileCluesDrawer] = useState<boolean>(false);

  // Dynamic container width measurement for strictly square, zero-overflow sizing
  const [gridSlotNode, setGridSlotNode] = useState<HTMLDivElement | null>(null);
  const [gridContainerWidth, setGridContainerWidth] = useState<number>(720);

  const printableRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!gridSlotNode) return;
    const measure = () => {
      const nextWidth = Math.floor(gridSlotNode.clientWidth);
      if (nextWidth > 0) {
        setGridContainerWidth(nextWidth);
      }
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(measure);
      observer.observe(gridSlotNode);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [gridSlotNode, isFullScreenGrid, viewMode, selectedDifficulty]);

  // Escape key exits fullscreen & lock background scroll while fullscreen is open
  useEffect(() => {
    if (!isFullScreenGrid) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullScreenGrid(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullScreenGrid]);

  // All unique unordered pairs (catA < catB) for single-table focus mode & mobile navigation
  const allSubTables = useMemo(() => {
    const pairs: { catA: number; catB: number; label: string }[] = [];
    for (let a = 0; a < C; a++) {
      for (let b = a + 1; b < C; b++) {
        pairs.push({
          catA: a,
          catB: b,
          label: `${categories[a].name} × ${categories[b].name}`,
        });
      }
    }
    return pairs;
  }, [categories, C]);

  // Classic staircase triangular row/column structure:
  // Top columns: 1, 2, ..., C-1
  // Left rows: 0, C-1, C-2, ..., 2 (rowGroupIdx r shows top columns 0 .. C-2-r)
  const horizontalCatIndices = useMemo(
    () => Array.from({ length: Math.max(0, C - 1) }, (_, idx) => idx + 1),
    [C]
  );

  const verticalCatIndices = useMemo(() => {
    if (C < 2) return [];
    const list = [0];
    for (let c = C - 1; c >= 2; c--) {
      list.push(c);
    }
    return list;
  }, [C]);

  // Longest label character counts for adaptive sizing
  const { maxRowLabelChars, maxColLabelChars } = useMemo(() => {
    let maxRow = 6;
    let maxCol = 6;
    verticalCatIndices.forEach((vIdx) => {
      const cat = categories[vIdx];
      if (!cat) return;
      maxRow = Math.max(maxRow, cat.name.length);
      cat.items.forEach((it) => {
        maxRow = Math.max(maxRow, it.length);
      });
    });
    horizontalCatIndices.forEach((hIdx) => {
      const cat = categories[hIdx];
      if (!cat) return;
      cat.items.forEach((it) => {
        maxCol = Math.max(maxCol, it.length);
      });
    });
    return { maxRowLabelChars: maxRow, maxColLabelChars: maxCol };
  }, [categories, verticalCatIndices, horizontalCatIndices]);

  const gridDims = useMemo(
    () =>
      computeLogigrammeDimensions({
        availableWidth: gridContainerWidth,
        categoriesCount: C,
        itemsPerCategory: N,
        maxRowLabelChars,
        maxColLabelChars,
        zoom,
      }),
    [gridContainerWidth, C, N, maxRowLabelChars, maxColLabelChars, zoom]
  );

  // Load saved progress whenever selectedDifficulty changes
  useEffect(() => {
    if (!selectedDifficulty) return;
    const meta = LOGIGRAMME_DIFFICULTY_META[selectedDifficulty];

    if (
      !hydratedFromInitialRef.current &&
      !isPreview &&
      initialSavedState &&
      initialSavedState.selectedDifficulty === selectedDifficulty
    ) {
      hydratedFromInitialRef.current = true;
      setGridValues(initialSavedState.gridValues || {});
      setCheckedClues(initialSavedState.checkedClues || {});
      setNotes(typeof initialSavedState.notes === 'string' ? initialSavedState.notes : '');
      setSeconds(typeof initialSavedState.seconds === 'number' ? initialSavedState.seconds : 0);
      setTimerEnabled(
        typeof initialSavedState.timerEnabled === 'boolean' ? initialSavedState.timerEnabled : true
      );
      setMoves(typeof initialSavedState.moves === 'number' ? initialSavedState.moves : 0);
      setIsCompleted(Boolean(initialSavedState.isCompleted));
      setAutoExclude(
        typeof initialSavedState.autoExclude === 'boolean'
          ? initialSavedState.autoExclude
          : meta.autoExcludeDefault
      );
      setRevealedHintsCount(
        typeof initialSavedState.revealedHintsCount === 'number'
          ? initialSavedState.revealedHintsCount
          : 0
      );
      setHistoryPast(
        Array.isArray(initialSavedState.historyPast) ? initialSavedState.historyPast : []
      );
      setHistoryFuture(
        Array.isArray(initialSavedState.historyFuture) ? initialSavedState.historyFuture : []
      );
      setFeedback(null);
      setShowResetConfirm(false);
      setShowSwitchConfirm(false);
      setImageLoadFailed(false);
      return;
    }

    const saved = loadSavedProgress(gameId, selectedDifficulty, isPreview, userScope);

    if (saved) {
      setGridValues(saved.gridValues);
      setCheckedClues(saved.checkedClues);
      setNotes(saved.notes);
      setSeconds(saved.seconds);
      setTimerEnabled(saved.timerEnabled);
      setMoves(saved.moves);
      setIsCompleted(saved.solved);
    } else {
      setGridValues({});
      setCheckedClues({});
      setNotes('');
      setSeconds(0);
      setTimerEnabled(true);
      setMoves(0);
      setIsCompleted(false);
    }

    setHistoryPast([]);
    setHistoryFuture([]);
    setAutoExclude(meta.autoExcludeDefault);
    setRevealedHintsCount(0);
    setFeedback(null);
    setShowResetConfirm(false);
    setShowSwitchConfirm(false);
    setImageLoadFailed(false);
  }, [selectedDifficulty, gameId, isPreview, userScope, initialSavedState]);

  // Auto-save per difficulty + emit universal snapshot
  useEffect(() => {
    if (!selectedDifficulty) return;
    saveProgress(
      gameId,
      selectedDifficulty,
      {
        gridValues,
        checkedClues,
        notes,
        seconds,
        timerEnabled,
        solved: isCompleted,
        moves,
      },
      isPreview,
      userScope
    );

    if (onSaveStateChange && !isPreview) {
      const filledCount = Object.keys(gridValues).length;
      const cluesChecked = Object.values(checkedClues).filter(Boolean).length;
      const hasAnyAction =
        filledCount > 0 || cluesChecked > 0 || notes.trim().length > 0 || moves > 0 || seconds >= 2;
      if (hasAnyAction) {
        const totalExpectedO = C >= 2 ? ((C * (C - 1)) / 2) * Math.max(1, N) : 6;
        const confirmedO = Object.values(gridValues).filter((v) => v === 'O').length;
        const progressPercent = isCompleted
          ? 100
          : Math.min(
              95,
              Math.max(
                5,
                Math.round(
                  (confirmedO / Math.max(1, totalExpectedO)) * 75 +
                    Math.min(20, filledCount * 1.5)
                )
              )
            );
        const usedHintTexts = (
          LOGIGRAMME_DIFFICULTY_META[selectedDifficulty]?.allowHints
            ? data.difficulties[selectedDifficulty]?.hints || []
            : []
        ).slice(0, revealedHintsCount);

        onSaveStateChange({
          progressPercent,
          selectedDifficulty,
          enteredResponses: gridValues,
          discoveredHints: usedHintTexts,
          usedHints: revealedHintsCount,
          gameState: {
            selectedDifficulty,
            gridValues,
            historyPast: historyPast.slice(-20),
            historyFuture: historyFuture.slice(0, 10),
            checkedClues,
            notes,
            seconds,
            timerEnabled,
            moves,
            isCompleted,
            autoExclude,
            revealedHintsCount,
          },
        });
      }
    }
  }, [
    selectedDifficulty,
    gameId,
    gridValues,
    checkedClues,
    notes,
    seconds,
    timerEnabled,
    isCompleted,
    moves,
    autoExclude,
    revealedHintsCount,
    historyPast,
    historyFuture,
    isPreview,
    userScope,
    C,
    N,
    data,
    onSaveStateChange,
  ]);

  // Timer
  useEffect(() => {
    if (!selectedDifficulty || isCompleted || isPaused || !timerEnabled) return;
    const interval = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(interval);
  }, [selectedDifficulty, isCompleted, isPaused, timerEnabled]);

  const activeMeta = selectedDifficulty ? LOGIGRAMME_DIFFICULTY_META[selectedDifficulty] : null;
  const activeDiffConfig = selectedDifficulty ? data.difficulties[selectedDifficulty] : null;
  const activeClues = activeDiffConfig?.clues || [];
  const activeHints = activeMeta?.allowHints ? activeDiffConfig?.hints || [] : [];

  // Toggle cell (Empty -> X -> O -> Empty) with undo stack + simultaneous row & column auto-exclusion
  const handleToggleCell = useCallback(
    (catV: number, itemV: number, catH: number, itemH: number) => {
      if (isCompleted || !selectedDifficulty) return;
      const allowAuto =
        LOGIGRAMME_DIFFICULTY_META[selectedDifficulty].allowAutoAssist && autoExclude;

      setHistoryPast((past) => [...past.slice(-60), gridValues]);
      setHistoryFuture([]);

      const nextGrid = applyLogigrammeCellToggle({
        gridValues,
        catV,
        itemV,
        catH,
        itemH,
        itemsPerCategory: N,
        allowAutoExclude: allowAuto,
      });

      setGridValues(nextGrid);
      setMoves((m) => m + 1);
      setFeedback(null);
    },
    [gridValues, isCompleted, selectedDifficulty, autoExclude, N]
  );

  const handleUndo = () => {
    if (historyPast.length === 0 || isCompleted) return;
    const previous = historyPast[historyPast.length - 1];
    setHistoryFuture((f) => [gridValues, ...f.slice(0, 60)]);
    setHistoryPast((p) => p.slice(0, -1));
    setGridValues(previous);
  };

  const handleRedo = () => {
    if (historyFuture.length === 0 || isCompleted) return;
    const next = historyFuture[0];
    setHistoryPast((p) => [...p.slice(-60), gridValues]);
    setHistoryFuture((f) => f.slice(1));
    setGridValues(next);
  };

  const handleConfirmReset = () => {
    setHistoryPast((p) => [...p.slice(-60), gridValues]);
    setHistoryFuture([]);
    setGridValues({});
    setMoves(0);
    setSeconds(0);
    setIsCompleted(false);
    setFeedback(null);
    setShowResetConfirm(false);
  };

  const handleValidateGrid = () => {
    const res = validatePlayerLogigrammeGrid(gridValues, data);
    if (res.isSolved) {
      setIsCompleted(true);
      setIsFullScreenGrid(false);
      setFeedback(null);
      if (onComplete) {
        onComplete(0, 0, timerEnabled ? seconds : 0, { moves });
      }
      return;
    }

    if (res.hasErrors) {
      setFeedback({
        type: 'error',
        message:
          'Certaines associations confirmées (ronds verts) ne concordent pas encore avec les indices. Vérifie tes croisements sans te décourager !',
      });
    } else {
      setFeedback({
        type: 'info',
        message: `Ta logique est sur la bonne voie ! Il reste encore ${res.missingConfirmedPairs} association${
          res.missingConfirmedPairs > 1 ? 's' : ''
        } principale${res.missingConfirmedPairs > 1 ? 's' : ''} à confirmer avec un rond vert.`,
      });
    }
  };

  const handleExportPNG = async (selectedFormat: 'a4' | 'a5' = exportFormat) => {
    if (!printableRef.current) return;
    setIsExporting(true);
    try {
      await new Promise((r) => setTimeout(r, 220));
      const dataUrl = await toPng(printableRef.current, {
        backgroundColor: '#ffffff',
        pixelRatio: selectedFormat === 'a5' ? 2.5 : 2,
      });
      const link = document.createElement('a');
      const safeTitle = (title || 'logigramme').toLowerCase().replace(/[^a-z0-9]/g, '_');
      const diffSuffix = selectedDifficulty || 'enquete';
      link.download = `logigramme_${safeTitle}_${diffSuffix}_${selectedFormat.toUpperCase()}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('Erreur export PNG logigramme:', err);
    } finally {
      setIsExporting(false);
    }
  };

  // =========================================================================
  // SCREEN 1: DIFFICULTY SELECTION CARDS
  // =========================================================================
  if (!selectedDifficulty) {
    return (
      <div className="w-full max-w-4xl mx-auto">
        <div className="bg-[#FAF6EE] border border-[#D4E0DC] rounded-[28px] p-5 sm:p-8 shadow-sm space-y-6 text-left">
          <header className="text-center space-y-2.5 pb-5 border-b border-[#D4E0DC]">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#5B7269]">
              Enquête logique · {C} catégories · {(C * (C - 1)) / 2} tableaux croisés
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#1D3B31] tracking-tight">
              {title || 'Logigramme'}
            </h2>
            {primaryIntroText && (
              <p className="text-sm sm:text-[15px] text-[#395248] leading-relaxed max-w-2xl mx-auto whitespace-pre-line">
                {primaryIntroText}
              </p>
            )}
            {extraStoryIntroText && (
              <p className="text-xs sm:text-sm text-[#4B6158] leading-relaxed max-w-2xl mx-auto whitespace-pre-line bg-white/80 border border-[#D4E0DC] rounded-xl px-4 py-3 text-left">
                {extraStoryIntroText}
              </p>
            )}
          </header>

          {/* Categories overview */}
          <div className="bg-white border border-[#D4E0DC] rounded-2xl p-4 sm:p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-[#21463A]">
              Éléments de l’enquête
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {categories.map((cat, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-[#FAF6EE]/80 border border-[#D4E0DC] space-y-1"
                >
                  <p className="text-xs font-bold text-[#1D3B31]">{cat.name}</p>
                  <p className="text-xs text-[#4B6158] leading-relaxed">
                    {cat.items.join(' · ')}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Difficulty Selection Cards */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-[#21463A]">
                Choisis ton niveau de difficulté
              </h3>
              <span className="text-xs text-[#5B7269]">
                Même enquête, même solution finale — seuls les indices et aides changent.
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {enabledDifficulties.map((diffId) => {
                const meta = LOGIGRAMME_DIFFICULTY_META[diffId];
                const cfg = data.difficulties[diffId];
                const saved = loadSavedProgress(gameId, diffId, isPreview, userScope);
                const hasProgress =
                  saved &&
                  !saved.solved &&
                  (Object.keys(saved.gridValues).length > 0 || saved.notes.trim().length > 0);

                return (
                  <button
                    key={diffId}
                    type="button"
                    onClick={() => setSelectedDifficulty(diffId)}
                    className="group p-5 rounded-2xl bg-white hover:bg-[#EEF6F3] border border-[#D4E0DC] hover:border-[#21463A] text-left transition-colors cursor-pointer flex flex-col justify-between gap-3.5 shadow-2xs"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-serif text-lg font-bold text-[#1D3B31] group-hover:text-[#21463A]">
                          {meta.label}
                        </span>
                        <span className="text-xs font-semibold text-[#5B7269] tabular-nums">
                          {meta.timeEstimate}
                        </span>
                      </div>
                      <p className="text-xs sm:text-[13px] text-[#4B6158] leading-relaxed">
                        {meta.description}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EEF6F3] text-xs font-semibold">
                      <span className="text-[#5B7269]">
                        {cfg.clues.length} indice{cfg.clues.length > 1 ? 's' : ''}
                        {!meta.allowHints ? ' · Sans aide' : ''}
                      </span>
                      <span className="text-[#21463A] group-hover:underline">
                        {saved?.solved
                          ? 'Résolu · Revoir →'
                          : hasProgress
                          ? 'Reprendre →'
                          : 'Commencer →'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {onBackToPortal && (
            <div className="pt-2 text-center">
              <button
                type="button"
                onClick={onBackToPortal}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4B6158] hover:text-[#1D3B31] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Retour au Salon de jeux</span>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // RENDER HELPER: TRIANGULAR STAIRCASE GRID (RESPONSIVE SQUARE + PNG EXPORT)
  // =========================================================================
  const renderTriangularGrid = (interactive: boolean) => {
    const cellPx = interactive ? gridDims.cellSize : 28;
    const labelPx = interactive ? gridDims.labelWidth : 96;
    const headerPx = interactive ? gridDims.headerHeight : 84;
    const compactIcons = cellPx < 32;
    const compactLabels = labelPx < 100;

    return (
      <div className="inline-block border-2 border-[#21463A]/65 rounded-xl overflow-hidden bg-white shadow-2xs">
        {/* TOP HEADER ROW: Horizontal Categories (C_1 .. C_{C-1}) */}
        <div className="flex">
          <div
            style={{ width: labelPx }}
            className="shrink-0 bg-[#FAF6EE] border-r-2 border-b-2 border-[#21463A]/65 px-2.5 py-2 flex flex-col justify-end"
          >
            <span className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-[#21463A] leading-tight break-words">
              {categories[0]?.name}
            </span>
          </div>

          {horizontalCatIndices.map((hCatIdx, hPos) => {
            const catH = categories[hCatIdx];
            const blockWidth = catH.items.length * cellPx;
            return (
              <div
                key={`top-h-${hCatIdx}`}
                style={{ width: blockWidth }}
                className={`shrink-0 border-b-2 border-[#21463A]/65 ${
                  hPos < horizontalCatIndices.length - 1
                    ? 'border-r-2 border-[#21463A]/65'
                    : ''
                }`}
              >
                <div className="bg-[#E7F1ED] text-[#1D3B31] font-extrabold text-[11px] sm:text-xs py-1.5 px-1.5 text-center border-b border-[#B9CBC4] truncate">
                  {catH.name}
                </div>
                <div className="flex">
                  {catH.items.map((itemH, itemHIdx) => {
                    const isColHighlighted =
                      interactive &&
                      hoveredCell &&
                      hoveredCell.catH === hCatIdx &&
                      hoveredCell.itemH === itemHIdx;
                    return (
                      <div
                        key={`th-${hCatIdx}-${itemHIdx}`}
                        style={{ width: cellPx, height: headerPx }}
                        title={itemH}
                        className={`shrink-0 border-r border-[#DCE6E1] last:border-r-0 flex items-end justify-center pb-2 px-0.5 transition-colors ${
                          isColHighlighted ? 'bg-[#F7EFE0]' : 'bg-white'
                        }`}
                      >
                        <span
                          style={{ maxHeight: headerPx - 12 }}
                          className={`font-semibold [writing-mode:vertical-rl] rotate-180 leading-tight truncate ${
                            cellPx < 29 ? 'text-[10px]' : 'text-[11px] sm:text-xs'
                          } ${isColHighlighted ? 'text-[#21463A] font-bold' : 'text-[#1D3B31]'}`}
                        >
                          {itemH}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* ROW GROUPS (Staircase: Row 0 has C-1 blocks, Row 1 has C-2 blocks, ..., last row has 1 block) */}
        {verticalCatIndices.map((vCatIdx, rowGroupPos) => {
          const catV = categories[vCatIdx];
          const visibleColCount = horizontalCatIndices.length - rowGroupPos;
          const visibleHorizontal = horizontalCatIndices.slice(0, visibleColCount);
          const hiddenHorizontal = horizontalCatIndices.slice(visibleColCount);
          const hasHiddenBlocks = hiddenHorizontal.length > 0;

          return (
            <div
              key={`row-grp-${vCatIdx}`}
              className={
                rowGroupPos < verticalCatIndices.length - 1
                  ? 'border-b-2 border-[#21463A]/65'
                  : ''
              }
            >
              {/* Category band header for secondary row groups (vCatIdx !== 0) */}
              {rowGroupPos > 0 && (
                <div className="flex border-b border-[#B9CBC4]">
                  <div
                    style={{ width: labelPx }}
                    className="shrink-0 bg-[#E7F1ED] border-r-2 border-[#21463A]/65 px-2.5 py-1.5 text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-[#21463A] truncate"
                    title={catV.name}
                  >
                    {catV.name}
                  </div>
                  {visibleHorizontal.map((hCatIdx, colPos) => {
                    const catH = categories[hCatIdx];
                    const isLastVisible = colPos === visibleHorizontal.length - 1;
                    return (
                      <div
                        key={`band-v-${vCatIdx}-${hCatIdx}`}
                        style={{ width: catH.items.length * cellPx }}
                        aria-hidden="true"
                        className={`shrink-0 bg-[#F4F8F6] ${
                          !isLastVisible || hasHiddenBlocks
                            ? 'border-r-2 border-[#21463A]/65'
                            : ''
                        }`}
                      />
                    );
                  })}
                  {hiddenHorizontal.map((hCatIdx, hIdx) => {
                    const catH = categories[hCatIdx];
                    return (
                      <div
                        key={`band-np-${vCatIdx}-${hCatIdx}`}
                        style={{ width: catH.items.length * cellPx }}
                        aria-hidden="true"
                        className={`shrink-0 bg-[#F5EFE4] ${
                          hIdx < hiddenHorizontal.length - 1
                            ? 'border-r border-[#E6DCCB]/70'
                            : ''
                        }`}
                      />
                    );
                  })}
                </div>
              )}

              {catV.items.map((itemV, itemVIdx) => {
                const isRowHighlighted =
                  interactive &&
                  hoveredCell &&
                  hoveredCell.catV === vCatIdx &&
                  hoveredCell.itemV === itemVIdx;

                return (
                  <div
                    key={`r-${vCatIdx}-${itemVIdx}`}
                    className="flex items-stretch border-b border-[#DCE6E1] last:border-b-0"
                  >
                    {/* Left Item Label */}
                    <div
                      style={{ width: labelPx, minHeight: cellPx }}
                      className={`shrink-0 border-r-2 border-[#21463A]/65 px-2 sm:px-2.5 flex items-center text-left font-semibold leading-tight transition-colors ${
                        compactLabels ? 'text-[11px]' : 'text-xs'
                      } ${
                        isRowHighlighted
                          ? 'bg-[#F7EFE0] text-[#21463A]'
                          : 'bg-white text-[#1D3B31]'
                      }`}
                    >
                      <span className="line-clamp-2 break-words" title={itemV}>
                        {itemV}
                      </span>
                    </div>

                    {/* Playable Sub-table blocks for this row */}
                    {visibleHorizontal.map((hCatIdx, colPos) => {
                      const catH = categories[hCatIdx];
                      const isLastVisible = colPos === visibleHorizontal.length - 1;
                      return (
                        <div
                          key={`blk-${vCatIdx}-${hCatIdx}`}
                          className={`flex shrink-0 ${
                            !isLastVisible || hasHiddenBlocks
                              ? 'border-r-2 border-[#21463A]/65'
                              : ''
                          }`}
                        >
                          {catH.items.map((itemH, itemHIdx) => {
                            const key = makeGridCellKey(vCatIdx, itemVIdx, hCatIdx, itemHIdx);
                            const val = interactive ? gridValues[key] : undefined;
                            const isHighlighted =
                              interactive &&
                              hoveredCell &&
                              ((hoveredCell.catV === vCatIdx &&
                                hoveredCell.itemV === itemVIdx &&
                                hoveredCell.catH === hCatIdx) ||
                                (hoveredCell.catH === hCatIdx &&
                                  hoveredCell.itemH === itemHIdx &&
                                  hoveredCell.catV === vCatIdx));

                            if (!interactive) {
                              return (
                                <div
                                  key={`pcell-${itemHIdx}`}
                                  style={{ width: cellPx, height: cellPx }}
                                  className="shrink-0 border-r border-[#DCE6E1] last:border-r-0 bg-white"
                                />
                              );
                            }

                            return (
                              <button
                                key={`cell-${itemHIdx}`}
                                type="button"
                                style={{ width: cellPx, height: cellPx }}
                                onMouseEnter={() =>
                                  setHoveredCell({
                                    catV: vCatIdx,
                                    itemV: itemVIdx,
                                    catH: hCatIdx,
                                    itemH: itemHIdx,
                                  })
                                }
                                onMouseLeave={() => setHoveredCell(null)}
                                onFocus={() =>
                                  setHoveredCell({
                                    catV: vCatIdx,
                                    itemV: itemVIdx,
                                    catH: hCatIdx,
                                    itemH: itemHIdx,
                                  })
                                }
                                onClick={() =>
                                  handleToggleCell(vCatIdx, itemVIdx, hCatIdx, itemHIdx)
                                }
                                aria-label={`${itemV} avec ${itemH} : ${
                                  val === 'O'
                                    ? 'confirmé'
                                    : val === 'X'
                                    ? 'impossible'
                                    : 'indéterminé'
                                }`}
                                className={`shrink-0 border-r border-[#DCE6E1] last:border-r-0 flex items-center justify-center transition-colors cursor-pointer select-none ${
                                  val === 'O'
                                    ? 'bg-[#E7F4EE]'
                                    : val === 'X'
                                    ? 'bg-rose-50/75'
                                    : isHighlighted
                                    ? 'bg-[#F7EFE0]'
                                    : 'bg-white hover:bg-[#FAF6EE]'
                                }`}
                              >
                                {val === 'O' ? (
                                  <span
                                    className={`${
                                      compactIcons ? 'w-4 h-4' : 'w-5 h-5'
                                    } rounded-full bg-[#21463A] text-white flex items-center justify-center shadow-2xs`}
                                  >
                                    <Check
                                      className={
                                        compactIcons
                                          ? 'w-2.5 h-2.5 stroke-[3]'
                                          : 'w-3 h-3 stroke-[3]'
                                      }
                                    />
                                  </span>
                                ) : val === 'X' ? (
                                  <X
                                    className={`${
                                      compactIcons ? 'w-3.5 h-3.5' : 'w-4 h-4'
                                    } text-[#B82E3D] stroke-[2.5]`}
                                  />
                                ) : null}
                              </button>
                            );
                          })}
                        </div>
                      );
                    })}

                    {/* Non-playable staircase zone: visually differentiated very light beige */}
                    {hiddenHorizontal.map((hCatIdx, hIdx) => {
                      const catH = categories[hCatIdx];
                      return (
                        <div
                          key={`np-${vCatIdx}-${itemVIdx}-${hCatIdx}`}
                          style={{ width: catH.items.length * cellPx, height: cellPx }}
                          aria-hidden="true"
                          className={`shrink-0 bg-[#F5EFE4] ${
                            hIdx < hiddenHorizontal.length - 1
                              ? 'border-r border-[#E6DCCB]/70'
                              : ''
                          }`}
                        />
                      );
                    })}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    );
  };

  // =========================================================================
  // RENDER HELPER: SINGLE FOCUSED SUB-TABLE (SMALL SCREENS & FOCUSED MODE)
  // =========================================================================
  const renderSingleSubTable = () => {
    const pair = allSubTables[Math.min(focusedTableIdx, allSubTables.length - 1)];
    if (!pair) return null;
    const catV = categories[pair.catA];
    const catH = categories[pair.catB];

    // Compute clean square cells for this focused sub-table based on container width
    const subLabelPx = Math.min(126, Math.max(82, Math.floor(gridContainerWidth * 0.28)));
    const subCellPx = Math.min(
      52,
      Math.max(36, Math.floor((gridContainerWidth - subLabelPx - 12) / Math.max(1, N)))
    );
    const subFits = subLabelPx + subCellPx * N + 8 <= gridContainerWidth + 2;

    return (
      <div className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {allSubTables.map((t, idx) => (
            <button
              key={t.label}
              type="button"
              onClick={() => setFocusedTableIdx(idx)}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer border ${
                idx === focusedTableIdx
                  ? 'bg-[#21463A] text-white border-[#21463A]'
                  : 'bg-white text-[#395248] border-[#D4E0DC] hover:bg-[#EEF6F3]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className={subFits ? 'overflow-x-hidden flex justify-center' : 'overflow-x-auto pb-1'}>
          <div className="inline-block border-2 border-[#21463A]/65 rounded-xl overflow-hidden bg-white shadow-2xs">
            {/* Header row */}
            <div className="flex border-b-2 border-[#21463A]/65 bg-[#E7F1ED]">
              <div
                style={{ width: subLabelPx }}
                className="shrink-0 px-2.5 py-2 text-left text-[11px] font-extrabold text-[#1D3B31] border-r-2 border-[#21463A]/65 flex items-center"
              >
                <span className="truncate">
                  {catV.name} \ {catH.name}
                </span>
              </div>
              {catH.items.map((itemH, iH) => (
                <div
                  key={iH}
                  style={{ width: subCellPx }}
                  title={itemH}
                  className="shrink-0 px-1 py-2 text-center text-[11px] font-bold text-[#1D3B31] border-r border-[#B9CBC4] last:border-r-0 flex items-center justify-center"
                >
                  <span className="line-clamp-2 break-words leading-tight">{itemH}</span>
                </div>
              ))}
            </div>

            {/* Body rows */}
            {catV.items.map((itemV, iV) => (
              <div
                key={iV}
                className="flex border-b border-[#DCE6E1] last:border-b-0 items-stretch"
              >
                <div
                  style={{ width: subLabelPx, minHeight: subCellPx }}
                  className="shrink-0 px-2.5 py-1.5 text-left text-xs font-semibold text-[#1D3B31] border-r-2 border-[#21463A]/65 bg-[#FAF6EE]/65 flex items-center"
                >
                  <span className="line-clamp-2 break-words leading-tight" title={itemV}>
                    {itemV}
                  </span>
                </div>
                {catH.items.map((itemH, iH) => {
                  const key = makeGridCellKey(pair.catA, iV, pair.catB, iH);
                  const val = gridValues[key];
                  return (
                    <button
                      key={iH}
                      type="button"
                      style={{ width: subCellPx, height: subCellPx }}
                      onClick={() => handleToggleCell(pair.catA, iV, pair.catB, iH)}
                      aria-label={`${itemV} avec ${itemH} : ${
                        val === 'O' ? 'confirmé' : val === 'X' ? 'impossible' : 'indéterminé'
                      }`}
                      className={`shrink-0 border-r border-[#DCE6E1] last:border-r-0 flex items-center justify-center transition-colors cursor-pointer select-none ${
                        val === 'O'
                          ? 'bg-[#E7F4EE]'
                          : val === 'X'
                          ? 'bg-rose-50/75'
                          : 'bg-white hover:bg-[#FAF6EE]'
                      }`}
                    >
                      {val === 'O' ? (
                        <span className="w-6 h-6 rounded-full bg-[#21463A] text-white flex items-center justify-center shadow-2xs">
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </span>
                      ) : val === 'X' ? (
                        <X className="w-4 h-4 text-[#B82E3D] stroke-[2.5]" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  // =========================================================================
  // RENDER HELPER: CLUES, HINTS & PERSONAL NOTES PANEL
  // =========================================================================
  const renderCluesSidebarContent = () => (
    <div className="space-y-4">
      {/* CLUES LIST */}
      <div className="bg-white border border-[#D4E0DC] rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-[#21463A]">
            Indices ({activeClues.length})
          </h3>
          <span className="text-[11px] text-[#5B7269]">
            Clique pour cocher un indice exploité
          </span>
        </div>

        <div className="space-y-2">
          {activeClues.map((clue, idx) => {
            const isChecked = Boolean(checkedClues[clue.id || String(idx)]);
            return (
              <button
                key={clue.id || idx}
                type="button"
                onClick={() =>
                  setCheckedClues((prev) => ({
                    ...prev,
                    [clue.id || String(idx)]: !isChecked,
                  }))
                }
                className={`w-full text-left p-2.5 sm:p-3 rounded-xl border text-xs sm:text-[13px] flex items-start gap-2.5 transition-colors cursor-pointer ${
                  isChecked
                    ? 'bg-[#FAF6EE]/60 border-[#E3ECE8] text-[#8A9D95] line-through'
                    : 'bg-[#FAF6EE]/40 hover:bg-[#EEF6F3]/70 border-[#D4E0DC] text-[#1D3B31]'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 text-[11px] font-bold mt-0.5 ${
                    isChecked
                      ? 'bg-[#21463A] text-white'
                      : 'bg-[#EEF6F3] text-[#21463A]'
                  }`}
                >
                  {isChecked ? <Check className="w-3 h-3" /> : idx + 1}
                </span>
                <span className="flex-1 leading-relaxed">{clue.text}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* LEVEL HINTS (Unavailable in Expert mode!) */}
      {activeHints.length > 0 && (
        <div className="bg-[#FAF6EE] border border-[#D4E0DC] rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#21463A] flex items-center gap-1.5">
              <Lightbulb className="w-3.5 h-3.5 text-[#C99A3B]" />
              <span>
                Aides ({revealedHintsCount}/{activeHints.length})
              </span>
            </span>
            {revealedHintsCount < activeHints.length && (
              <button
                type="button"
                onClick={() => setRevealedHintsCount((c) => c + 1)}
                className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#EEF6F3] border border-[#D4E0DC] text-[11px] font-semibold text-[#1D3B31] cursor-pointer"
              >
                Révéler une aide
              </button>
            )}
          </div>

          {revealedHintsCount > 0 && (
            <ul className="space-y-1.5 text-xs text-[#395248] leading-relaxed">
              {activeHints.slice(0, revealedHintsCount).map((hint, hIdx) => (
                <li key={hIdx} className="p-2.5 rounded-xl bg-white border border-[#D4E0DC]">
                  {hint}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* PERSONAL NOTES SCRATCHPAD */}
      <div className="bg-white border border-[#D4E0DC] rounded-2xl p-4 space-y-2.5">
        <button
          type="button"
          onClick={() => setShowNotesPanel((v) => !v)}
          className="w-full flex items-center justify-between text-xs font-bold uppercase tracking-[0.14em] text-[#21463A] cursor-pointer"
        >
          <span className="flex items-center gap-1.5">
            <StickyNote className="w-3.5 h-3.5 text-[#C99A3B]" />
            <span>Notes personnelles</span>
          </span>
          <span className="text-[11px] font-medium normal-case text-[#5B7269]">
            {showNotesPanel ? 'Masquer' : notes.trim() ? 'Afficher (remplies)' : 'Ouvrir'}
          </span>
        </button>
        {showNotesPanel && (
          <textarea
            rows={4}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Note ici tes hypothèses, chaînes de déduction ou pistes d’élimination…"
            className="w-full px-3 py-2.5 rounded-xl bg-[#FAF6EE]/60 border border-[#D4E0DC] focus:border-[#21463A] focus:bg-white focus:outline-none text-xs sm:text-sm text-[#1D3B31] leading-relaxed"
          />
        )}
      </div>
    </div>
  );

  // =========================================================================
  // RENDER HELPER: GRID WORKSPACE PANEL (SHARED BY NORMAL & FULLSCREEN MODES)
  // =========================================================================
  const renderGridWorkspace = () => (
    <div className="space-y-4">
      {/* GRID TOOLBAR */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-[#EEF6F3]">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* View mode toggle: Full Triangle vs Single Sub-Table */}
          <div className="inline-flex rounded-xl bg-[#FAF6EE] p-0.5 border border-[#D4E0DC]">
            <button
              type="button"
              onClick={() => setViewMode('triangle')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                viewMode === 'triangle' ? 'bg-[#21463A] text-white' : 'text-[#395248]'
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5" />
              <span>Grille complète</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('single')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                viewMode === 'single' ? 'bg-[#21463A] text-white' : 'text-[#395248]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Par tableau</span>
            </button>
          </div>

          {/* Zoom Controls (Triangle View) */}
          {viewMode === 'triangle' && (
            <div className="inline-flex items-center gap-1 bg-[#FAF6EE] px-1.5 py-1 rounded-xl border border-[#D4E0DC]">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.8, +(z - 0.1).toFixed(2)))}
                aria-label="Dézoomer"
                className="p-1 rounded-lg hover:bg-white text-[#1D3B31] cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-semibold text-[#395248] tabular-nums w-9 text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.3, +(z + 0.1).toFixed(2)))}
                aria-label="Zoomer"
                className="p-1 rounded-lg hover:bg-white text-[#1D3B31] cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Fullscreen + Mobile Clues + Undo / Redo / Reset */}
        <div className="flex items-center gap-1.5">
          {!isFullScreenGrid && (
            <button
              type="button"
              onClick={() => setShowMobileCluesDrawer((v) => !v)}
              className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#EEF6F3] hover:bg-[#DCECE5] border border-[#B9CBC4] text-xs font-semibold text-[#1D3B31] cursor-pointer"
            >
              <ListChecks className="w-3.5 h-3.5 text-[#21463A]" />
              <span>Indices ({activeClues.length})</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsFullScreenGrid((v) => !v)}
            title={isFullScreenGrid ? 'Quitter le plein écran' : 'Ouvrir en plein écran'}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#FAF6EE] hover:bg-[#EEF6F3] border border-[#D4E0DC] text-xs font-semibold text-[#1D3B31] cursor-pointer"
          >
            {isFullScreenGrid ? (
              <>
                <Minimize2 className="w-3.5 h-3.5 text-[#21463A]" />
                <span className="hidden sm:inline">Réduire</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5 text-[#21463A]" />
                <span className="hidden sm:inline">Plein écran</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleUndo}
            disabled={historyPast.length === 0 || isCompleted}
            title="Annuler la dernière action"
            className="p-2 rounded-xl bg-[#FAF6EE] hover:bg-[#EEF6F3] border border-[#D4E0DC] text-[#1D3B31] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={historyFuture.length === 0 || isCompleted}
            title="Rétablir"
            className="p-2 rounded-xl bg-[#FAF6EE] hover:bg-[#EEF6F3] border border-[#D4E0DC] text-[#1D3B31] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowResetConfirm(true)}
            title="Réinitialiser la grille"
            className="p-2 rounded-xl bg-[#FAF6EE] hover:bg-rose-50 border border-[#D4E0DC] text-[#4B6158] hover:text-[#B82E3D] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Quick Mobile/Tablet Inline Clues Peek (Normal Mode) */}
      {!isFullScreenGrid && showMobileCluesDrawer && (
        <div className="lg:hidden max-h-60 overflow-y-auto rounded-xl border border-[#C99A3B]/45 bg-[#FAF6EE] p-3">
          {renderCluesSidebarContent()}
        </div>
      )}

      {/* Inline Reset Confirmation */}
      {showResetConfirm && (
        <div className="whoami-clue-enter p-3.5 bg-[#FAF6EE] border border-[#C99A3B]/50 rounded-xl flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#1D3B31]">
            Effacer toutes les marques de cette grille ?
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowResetConfirm(false)}
              className="px-3 py-1 rounded-lg bg-white border border-[#D4E0DC] text-xs font-semibold text-[#1D3B31] cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={handleConfirmReset}
              className="px-3 py-1 rounded-lg bg-[#B82E3D] text-white text-xs font-semibold cursor-pointer"
            >
              Réinitialiser
            </button>
          </div>
        </div>
      )}

      {/* Legend & Auto-Exclusion Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5B7269]">
        <div className="flex flex-wrap items-center gap-3">
          <span>Case vide : indéterminé</span>
          <span className="text-[#B82E3D] font-semibold">✕ Impossible</span>
          <span className="text-[#21463A] font-semibold">● Confirmé</span>
          <span className="inline-flex items-center gap-1.5 text-[#7B6E5C]">
            <span
              aria-hidden="true"
              className="w-3 h-3 rounded-xs bg-[#F5EFE4] border border-[#DDD2BF] inline-block"
            />
            <span>Zone inactive</span>
          </span>
        </div>

        {activeMeta?.allowAutoAssist ? (
          <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#1D3B31] font-medium">
            <input
              type="checkbox"
              checked={autoExclude}
              onChange={(e) => setAutoExclude(e.target.checked)}
              className="accent-[#21463A] rounded"
            />
            <span>Auto-exclusions sur rond vert</span>
          </label>
        ) : (
          <span className="text-[#7A8F86] italic">
            Mode Expert : aucune assistance automatique
          </span>
        )}
      </div>

      {/* Active Hovered Pair Readout (reserved height avoids jumping) */}
      <div className="min-h-[26px] flex items-center justify-between gap-2">
        {hoveredCell && viewMode === 'triangle' ? (
          <div className="text-xs font-semibold text-[#21463A] bg-[#EEF6F3] px-3 py-1 rounded-lg inline-block">
            {categories[hoveredCell.catV]?.items[hoveredCell.itemV]} ×{' '}
            {categories[hoveredCell.catH]?.items[hoveredCell.itemH]}
          </div>
        ) : (
          <span className="text-[11px] text-[#7A8F86]">
            1 clic : impossible (✕) · 2 clics : confirmé (●) · 3 clics : effacer
          </span>
        )}
      </div>

      {/* FEEDBACK BANNER */}
      {feedback && (
        <div
          role="status"
          className={`p-3 rounded-xl border text-xs sm:text-sm flex items-start gap-2 ${
            feedback.type === 'error'
              ? 'bg-rose-50/70 border-[#B82E3D]/35 text-[#7A202B]'
              : 'bg-[#EEF6F3] border-[#D4E0DC] text-[#1D3B31]'
          }`}
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{feedback.message}</span>
        </div>
      )}

      {/* THE DEDUCTION GRID (DYNAMICALLY MEASURED CONTAINER) */}
      <div ref={setGridSlotNode} className="w-full">
        {viewMode === 'triangle' ? (
          <div
            className={
              gridDims.fitsWithoutScroll
                ? 'w-full overflow-x-hidden flex justify-center'
                : 'w-full overflow-x-auto pb-2'
            }
          >
            {renderTriangularGrid(true)}
          </div>
        ) : (
          renderSingleSubTable()
        )}
      </div>

      {/* VALIDATE BUTTON */}
      {!isCompleted && (
        <div className="pt-2 flex items-center justify-end">
          <button
            type="button"
            onClick={handleValidateGrid}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#21463A] hover:bg-[#1D3B31] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer active:scale-[0.98]"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Valider ma grille</span>
          </button>
        </div>
      )}
    </div>
  );

  // =========================================================================
  // SCREEN 2: ACTIVE INVESTIGATION & VICTORY VIEW
  // =========================================================================
  return (
    <div className="w-full mx-auto space-y-5 text-left">
      {/* TOP HEADER BAR */}
      <div className="bg-[#FAF6EE] border border-[#D4E0DC] rounded-[24px] p-4 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#5B7269]">
              <span className="text-[#21463A] font-bold">Niveau {activeMeta?.label}</span>
              <span aria-hidden="true">·</span>
              <span>{activeMeta?.timeEstimate}</span>
              <span aria-hidden="true">·</span>
              <span>
                {C} catégories ({(C * (C - 1)) / 2} tableaux)
              </span>
            </div>
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#1D3B31] tracking-tight">
              {title || 'Logigramme'}
            </h2>
            {primaryIntroText && (
              <p className="text-xs sm:text-sm text-[#4B6158] leading-relaxed whitespace-pre-line">
                {primaryIntroText}
              </p>
            )}
            {extraStoryIntroText && (
              <p className="text-xs sm:text-sm text-[#395248] leading-relaxed whitespace-pre-line bg-white/80 border border-[#D4E0DC] rounded-xl px-3.5 py-2.5 mt-1">
                {extraStoryIntroText}
              </p>
            )}
          </div>

          {/* CONTROLS CLUSTER */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Timer + Toggle */}
            <button
              type="button"
              onClick={() => setTimerEnabled((v) => !v)}
              title={timerEnabled ? 'Désactiver le chronomètre' : 'Activer le chronomètre'}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#EEF6F3] border border-[#D4E0DC] text-xs font-semibold text-[#1D3B31] cursor-pointer tabular-nums"
            >
              {timerEnabled ? (
                <>
                  <Clock className="w-3.5 h-3.5 text-[#21463A]" />
                  <span>
                    {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
                  </span>
                </>
              ) : (
                <>
                  <EyeOff className="w-3.5 h-3.5 text-[#7A8F86]" />
                  <span className="text-[#6B8077]">Chrono masqué</span>
                </>
              )}
            </button>

            {enabledDifficulties.length > 1 && (
              <button
                type="button"
                onClick={() => setShowSwitchConfirm(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#EEF6F3] border border-[#D4E0DC] text-xs font-semibold text-[#1D3B31] cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#21463A]" />
                <span>Changer de niveau</span>
              </button>
            )}

            {allowPngDownload && (
              <div className="inline-flex items-center gap-1 bg-white p-1 rounded-xl border border-[#D4E0DC]">
                <button
                  type="button"
                  onClick={() => setExportFormat('a4')}
                  className={`px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                    exportFormat === 'a4' ? 'bg-[#21463A] text-white' : 'text-[#4B6158]'
                  }`}
                >
                  A4
                </button>
                <button
                  type="button"
                  onClick={() => setExportFormat('a5')}
                  className={`px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                    exportFormat === 'a5' ? 'bg-[#21463A] text-white' : 'text-[#4B6158]'
                  }`}
                >
                  A5
                </button>
                <button
                  type="button"
                  onClick={() => handleExportPNG(exportFormat)}
                  disabled={isExporting}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EEF6F3] hover:bg-[#D4E0DC]/70 text-[#1D3B31] text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5 text-[#B82E3D]" />
                  <span>{isExporting ? '…' : 'PNG'}</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Inline Switch Difficulty Confirmation */}
        {showSwitchConfirm && (
          <div className="whoami-clue-enter p-4 bg-white border border-[#C99A3B]/50 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-[#1D3B31]">
              Changer de niveau de difficulté ? Ta progression pour le niveau{' '}
              <strong>{activeMeta?.label}</strong> reste sauvegardée automatiquement.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowSwitchConfirm(false)}
                className="px-3.5 py-1.5 rounded-xl bg-[#EEF6F3] text-[#1D3B31] text-xs font-semibold cursor-pointer"
              >
                Rester ici
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSwitchConfirm(false);
                  setSelectedDifficulty(null);
                }}
                className="px-3.5 py-1.5 rounded-xl bg-[#21463A] text-white text-xs font-semibold cursor-pointer"
              >
                Voir les difficultés
              </button>
            </div>
          </div>
        )}
      </div>

      {/* VICTORY PANEL (CLEAN FRAMING — ZERO BORDER OVERFLOW, ALIGNED LAYOUT) */}
      {isCompleted && (
        <div className="relative overflow-hidden bg-[#FAF6EE] border border-[#D4E0DC] rounded-[28px] shadow-sm">
          {/* Decorative inner gold frame isolated from flex/space margins */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-3 sm:inset-4 rounded-[20px] border border-[#C99A3B]/45"
          />

          <div className="relative z-10 px-6 py-7 sm:px-10 sm:py-9 space-y-6 text-center">
            {/* Celebration Header */}
            <div className="space-y-2.5">
              <div className="relative inline-flex items-center justify-center w-24 h-16 mx-auto">
                <FourPointStar
                  className="whoami-star-bloom whoami-star-twinkle w-5 h-5 text-[#C99A3B] absolute -top-1 left-2"
                  style={{ animationDelay: '0.05s' }}
                />
                <FourPointStar
                  className="whoami-star-bloom whoami-star-twinkle w-3.5 h-3.5 text-[#F3D27A] absolute top-1 right-1"
                  style={{ animationDelay: '0.25s' }}
                />
                <FourPointStar
                  className="whoami-star-bloom whoami-star-twinkle w-4 h-4 text-[#C99A3B] absolute bottom-0 right-3"
                  style={{ animationDelay: '0.42s' }}
                />
                <div className="whoami-star-bloom w-14 h-14 rounded-2xl bg-[#21463A] text-[#F3D27A] flex items-center justify-center border border-[#C99A3B]/50 shadow-inner">
                  <Sparkles className="w-7 h-7" />
                </div>
              </div>

              <h3 className="font-serif text-2xl sm:text-3xl font-bold text-[#1D3B31]">
                Enquête résolue !
              </h3>
              <p className="text-xs sm:text-sm font-medium text-[#4B6158]">
                Niveau <strong className="text-[#21463A]">{activeMeta?.label}</strong> terminé
                {timerEnabled ? ` en ${formatDuration(seconds)}` : ''}.
              </p>
            </div>

            {/* Aligned Content Column (Illustration + Conclusion + Recap Table) */}
            <div className="max-w-3xl mx-auto space-y-4 text-left">
              {data.revealImageUrl.trim() && !imageLoadFailed ? (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
                  <div className="md:col-span-5 rounded-2xl overflow-hidden border border-[#D4E0DC] bg-white">
                    <img
                      src={data.revealImageUrl}
                      alt={`Illustration : ${title}`}
                      referrerPolicy="no-referrer"
                      onError={() => setImageLoadFailed(true)}
                      className="w-full h-full max-h-60 object-cover block"
                    />
                  </div>
                  {data.conclusion.trim() && (
                    <div className="md:col-span-7 bg-[#EEF6F3] border border-[#D4E0DC] rounded-2xl p-5 flex flex-col justify-center space-y-2">
                      <div className="flex items-center gap-2 text-[#21463A]">
                        <Feather className="w-4 h-4 shrink-0" />
                        <span className="text-xs font-bold uppercase tracking-[0.14em]">
                          Conclusion de l’enquête
                        </span>
                      </div>
                      <p className="text-sm text-[#1D3B31] leading-relaxed whitespace-pre-line">
                        {data.conclusion}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                data.conclusion.trim() && (
                  <div className="bg-[#EEF6F3] border border-[#D4E0DC] rounded-2xl p-5 space-y-1.5">
                    <div className="flex items-center gap-2 text-[#21463A]">
                      <Feather className="w-4 h-4 shrink-0" />
                      <span className="text-xs font-bold uppercase tracking-[0.14em]">
                        Conclusion de l’enquête
                      </span>
                    </div>
                    <p className="text-sm text-[#1D3B31] leading-relaxed whitespace-pre-line">
                      {data.conclusion}
                    </p>
                  </div>
                )
              )}

              {/* Summary Solution Table */}
              {!data.isLegacy && data.solution.length > 0 && (
                <div className="bg-white border border-[#D4E0DC] rounded-2xl overflow-hidden shadow-2xs">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr className="bg-[#EEF6F3] border-b border-[#D4E0DC]">
                          {categories.map((cat, idx) => (
                            <th
                              key={idx}
                              className="px-4 py-3 font-bold text-[#1D3B31] whitespace-nowrap"
                            >
                              {cat.name}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {data.solution.map((row, rIdx) => (
                          <tr
                            key={rIdx}
                            className="border-b border-[#EEF6F3] last:border-b-0 odd:bg-white even:bg-[#FAF6EE]/35"
                          >
                            {categories.map((cat, cIdx) => (
                              <td
                                key={cIdx}
                                className={`px-4 py-3 whitespace-nowrap ${
                                  cIdx === 0
                                    ? 'font-bold text-[#21463A]'
                                    : 'text-[#395248]'
                                }`}
                              >
                                {row[cat.name]}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* End Action Buttons — cleanly inside the gold frame with generous padding */}
            <div className="max-w-3xl mx-auto pt-4 border-t border-[#C99A3B]/25 flex flex-wrap items-center justify-center gap-3">
              {isInAdventure && onComplete && (
                <button
                  type="button"
                  onClick={() => onComplete(0, 0, timerEnabled ? seconds : 0, { moves })}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-2xl bg-[#21463A] hover:bg-[#17332A] text-[#FAF6EE] border border-[#C99A3B]/70 text-xs sm:text-sm font-bold shadow-sm cursor-pointer transition-all active:scale-95"
                >
                  <span>Poursuivre l’enquête</span>
                  <ArrowRight className="w-4 h-4 text-[#F3D27A]" />
                </button>
              )}
              {!isInAdventure && enabledDifficulties.length > 1 && (
                <button
                  type="button"
                  onClick={() => setSelectedDifficulty(null)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#21463A] hover:bg-[#1D3B31] text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  <span>Essayer une autre difficulté</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleConfirmReset}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-white hover:bg-[#EEF6F3] text-[#1D3B31] border border-[#D4E0DC] text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Rejouer ce niveau</span>
              </button>
              {!isInAdventure && onBackToPortal && (
                <button
                  type="button"
                  onClick={onBackToPortal}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-white hover:bg-[#EEF6F3] text-[#1D3B31] border border-[#D4E0DC] text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Retour au Salon de jeux</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MAIN TWO-ZONE WORKSPACE (BALANCED 4/8 ON DESKTOP FOR ZERO-OVERFLOW GRID) */}
      {!isFullScreenGrid && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT COLUMN: STICKY CLUES, HINTS & PERSONAL NOTES */}
          <div className="lg:col-span-4 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto lg:pr-1">
            {renderCluesSidebarContent()}
          </div>

          {/* RIGHT COLUMN: TRIANGULAR GRID + TOOLBAR */}
          <div className="lg:col-span-8 bg-white border border-[#D4E0DC] rounded-2xl p-4 sm:p-5">
            {renderGridWorkspace()}
          </div>
        </div>
      )}

      {/* FULLSCREEN OVERLAY WORKSPACE (BELOW SingleGamePortal z-[130] FLOATING BUTTONS) */}
      {isFullScreenGrid && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Logigramme en plein écran : ${title || 'Logigramme'}`}
          className="fixed inset-0 z-[120] bg-[#FAF6EE] flex flex-col overflow-hidden"
        >
          {/* Fullscreen Top Bar */}
          <div className="shrink-0 bg-white border-b border-[#D4E0DC] px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="font-serif font-bold text-sm sm:text-base text-[#1D3B31] truncate">
                {title || 'Logigramme'}
              </span>
              <span className="hidden sm:inline-block text-xs font-semibold text-[#5B7269]">
                · Niveau {activeMeta?.label}
              </span>
              {timerEnabled && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FAF6EE] border border-[#D4E0DC] text-[11px] font-semibold text-[#1D3B31] tabular-nums">
                  <Clock className="w-3 h-3 text-[#21463A]" />
                  {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {/* Mobile/Tablet Clues Drawer Toggle inside Fullscreen */}
              <button
                type="button"
                onClick={() => setShowMobileCluesDrawer((v) => !v)}
                className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EEF6F3] hover:bg-[#DCECE5] border border-[#B9CBC4] text-xs font-bold text-[#1D3B31] cursor-pointer"
              >
                <ListChecks className="w-3.5 h-3.5 text-[#21463A]" />
                <span>Indices ({activeClues.length})</span>
                {showMobileCluesDrawer ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setIsFullScreenGrid(false)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#21463A] hover:bg-[#17332A] text-white text-xs font-semibold cursor-pointer"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Quitter</span>
              </button>
            </div>
          </div>

          {/* Mobile/Tablet Collapsible Clues Drawer inside Fullscreen */}
          {showMobileCluesDrawer && (
            <div className="lg:hidden shrink-0 max-h-[42vh] overflow-y-auto bg-[#FAF6EE] border-b-2 border-[#C99A3B]/40 p-3">
              {renderCluesSidebarContent()}
            </div>
          )}

          {/* Fullscreen Body: Side-by-side on Desktop, Grid-focused on Mobile */}
          <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
            <aside className="hidden lg:block lg:w-[340px] xl:w-[370px] shrink-0 border-r border-[#D4E0DC] bg-[#FAF6EE]/80 overflow-y-auto p-4">
              {renderCluesSidebarContent()}
            </aside>
            <main className="flex-1 min-w-0 overflow-y-auto bg-white p-3 sm:p-5">
              {renderGridWorkspace()}
            </main>
          </div>
        </div>
      )}

      {/* OFFSCREEN PRINTABLE / PNG EXPORT CONTAINER */}
      <div className="overflow-hidden h-0 w-0 opacity-0 pointer-events-none">
        <div
          ref={printableRef}
          className={`${
            exportFormat === 'a5'
              ? 'w-[620px] p-5 space-y-4 bg-white text-[#1D3B31] border border-[#D4E0DC]'
              : 'w-[860px] p-8 space-y-5 bg-white text-[#1D3B31] border border-[#D4E0DC]'
          }`}
          style={{ fontFamily: 'system-ui, -apple-system, sans-serif' }}
        >
          <div className="flex items-center justify-between border-b-2 border-[#21463A] pb-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#5B7269]">
                Sticky & Kawaii · Logigramme · Niveau {activeMeta?.label} (
                {exportFormat.toUpperCase()})
              </div>
              <h1 className="text-xl font-bold text-[#1D3B31] mt-0.5">
                {title || 'Logigramme'}
              </h1>
            </div>
            <span className="text-xs font-semibold text-[#5B7269]">
              {activeMeta?.timeEstimate}
            </span>
          </div>

          {data.storyIntro.trim() && (
            <p className="text-xs text-[#395248] leading-relaxed bg-[#FAF6EE] p-3 rounded-xl border border-[#D4E0DC]">
              {data.storyIntro}
            </p>
          )}

          <div className="flex justify-center overflow-hidden">
            {renderTriangularGrid(false)}
          </div>

          <div className="p-3.5 bg-[#FAF6EE] rounded-xl border border-[#D4E0DC] space-y-1.5 text-xs">
            <span className="font-bold uppercase tracking-wider text-[#21463A] block">
              Indices ({activeClues.length})
            </span>
            {activeClues.map((clue, idx) => (
              <div key={clue.id || idx} className="flex items-start gap-2">
                <span className="w-3.5 h-3.5 mt-0.5 border border-[#5B7269] rounded-xs shrink-0 inline-block" />
                <span className="text-[#1D3B31]">{clue.text}</span>
              </div>
            ))}
          </div>

          <div className="text-center pt-2 border-t border-[#D4E0DC] text-[10px] text-[#5B7269]">
            Sticky & Kawaii · Salon de jeux · Niveau {activeMeta?.label}
          </div>
        </div>
      </div>
    </div>
  );
};
