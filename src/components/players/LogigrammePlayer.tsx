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
  SlidersHorizontal,
  X,
  Feather,
  AlertCircle,
  EyeOff,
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
      (userScope === 'guest' ? window.localStorage.getItem(`sk_logigramme_v2_${gameId}_${diff}`) : null);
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
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className} style={style}>
    <path d="M12 1.5L14.3 9.7L22.5 12L14.3 14.3L12 22.5L9.7 14.3L1.5 12L9.7 9.7L12 1.5Z" />
  </svg>
);

export const LogigrammePlayer: React.FC<LogigrammePlayerProps> = ({
  gameId = 'default',
  gameData,
  title,
  description,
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

  const hydratedFromInitialRef = useRef(false);

  // Determine initial screen: difficulty selector unless previewing a specific difficulty, resuming universal save, or legacy single-level game
  const [selectedDifficulty, setSelectedDifficulty] = useState<LogigrammeDifficulty | null>(
    () => {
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
    }
  );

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
  const [viewMode, setViewMode] = useState<'triangle' | 'single'>('triangle');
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

  const printableRef = useRef<HTMLDivElement>(null);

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
      const hasAnyAction = filledCount > 0 || cluesChecked > 0 || notes.trim().length > 0 || moves > 0 || seconds >= 2;
      if (hasAnyAction) {
        const totalExpectedO = C >= 2 ? ((C * (C - 1)) / 2) * Math.max(1, N) : 6;
        const confirmedO = Object.values(gridValues).filter((v) => v === 'O').length;
        const progressPercent = isCompleted
          ? 100
          : Math.min(
              95,
              Math.max(
                5,
                Math.round((confirmedO / Math.max(1, totalExpectedO)) * 75 + Math.min(20, filledCount * 1.5))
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

  const activeMeta = selectedDifficulty
    ? LOGIGRAMME_DIFFICULTY_META[selectedDifficulty]
    : null;
  const activeDiffConfig = selectedDifficulty
    ? data.difficulties[selectedDifficulty]
    : null;
  const activeClues = activeDiffConfig?.clues || [];
  const activeHints = activeMeta?.allowHints ? activeDiffConfig?.hints || [] : [];

  // Toggle cell (Empty -> X -> O -> Empty) with undo stack + optional auto-exclusion
  const handleToggleCell = useCallback(
    (catV: number, itemV: number, catH: number, itemH: number) => {
      if (isCompleted || !selectedDifficulty) return;
      const key = makeGridCellKey(catV, itemV, catH, itemH);
      const current = gridValues[key];
      const nextVal: 'X' | 'O' | undefined =
        !current ? 'X' : current === 'X' ? 'O' : undefined;

      setHistoryPast((past) => [...past.slice(-60), gridValues]);
      setHistoryFuture([]);

      const nextGrid: Record<string, 'O' | 'X'> = { ...gridValues };
      if (nextVal) {
        nextGrid[key] = nextVal;
      } else {
        delete nextGrid[key];
      }

      // Auto-exclude same row & column inside this sub-table when placing 'O' (never in Expert!)
      const allowAuto =
        LOGIGRAMME_DIFFICULTY_META[selectedDifficulty].allowAutoAssist && autoExclude;
      if (nextVal === 'O' && allowAuto) {
        for (let k = 0; k < N; k++) {
          if (k !== itemH) {
            const rKey = makeGridCellKey(catV, itemV, catH, k);
            if (!nextGrid[rKey]) nextGrid[rKey] = 'X';
          }
          if (k !== itemV) {
            const cKey = makeGridCellKey(catV, k, catH, itemH);
            if (!nextGrid[cKey]) nextGrid[cKey] = 'X';
          }
        }
      }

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
            {(data.storyIntro.trim() || description?.trim()) && (
              <p className="text-sm sm:text-[15px] text-[#395248] leading-relaxed max-w-2xl mx-auto whitespace-pre-line">
                {data.storyIntro.trim() || description}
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

                    <div className="pt-3 border-t border-[#EEF6F3] flex items-center justify-between gap-2 text-xs">
                      <span className="text-[#5B7269] font-medium">
                        {cfg.clues.length} {cfg.clues.length > 1 ? 'indices' : 'indice'}
                        {saved?.solved ? ' · Résolu' : hasProgress ? ' · En cours' : ''}
                      </span>
                      <span className="font-bold text-[#21463A] group-hover:translate-x-0.5 transition-transform">
                        {hasProgress ? 'Reprendre →' : 'Commencer →'}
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
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-[#4B6158] hover:text-[#1D3B31] hover:bg-white transition-colors cursor-pointer"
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
  // RENDER HELPER: TRIANGULAR STAIRCASE GRID (ALSO USED IN PNG EXPORT)
  // =========================================================================
  const renderTriangularGrid = (interactive: boolean) => {
    const cellSizeClass = interactive ? 'w-9 h-9 sm:w-10 sm:h-10' : 'w-7 h-7';
    const labelWidthClass = interactive ? 'w-28 sm:w-36' : 'w-24';

    return (
      <div className="inline-block border border-[#B9CBC4] rounded-xl overflow-hidden bg-white">
        {/* TOP HEADER ROW: Horizontal Categories (C_1 .. C_{C-1}) */}
        <div className="flex">
          <div
            className={`${labelWidthClass} shrink-0 bg-[#FAF6EE] border-r-2 border-b-2 border-[#21463A]/35 p-2 flex flex-col justify-end`}
          >
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#5B7269]">
              {categories[0]?.name}
            </span>
          </div>

          {horizontalCatIndices.map((hCatIdx, hPos) => {
            const catH = categories[hCatIdx];
            return (
              <div
                key={`top-h-${hCatIdx}`}
                className={`border-b-2 border-[#21463A]/35 ${
                  hPos < horizontalCatIndices.length - 1
                    ? 'border-r-2 border-[#21463A]/35'
                    : ''
                }`}
              >
                <div className="bg-[#EEF6F3] text-[#1D3B31] font-bold text-[11px] py-1.5 px-2 text-center border-b border-[#D4E0DC] truncate">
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
                        className={`${
                          interactive ? 'w-9 sm:w-10 h-24 sm:h-28' : 'w-7 h-20'
                        } border-r border-[#D4E0DC] last:border-r-0 flex items-end justify-center pb-2 px-0.5 transition-colors ${
                          isColHighlighted ? 'bg-[#FAF6EE]' : 'bg-white'
                        }`}
                      >
                        <span className="text-[11px] font-semibold text-[#1D3B31] [writing-mode:vertical-rl] rotate-180 leading-none truncate max-h-24">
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

          return (
            <div
              key={`row-grp-${vCatIdx}`}
              className={
                rowGroupPos < verticalCatIndices.length - 1
                  ? 'border-b-2 border-[#21463A]/35'
                  : ''
              }
            >
              {/* Category band header for secondary row groups (vCatIdx !== 0) */}
              {rowGroupPos > 0 && (
                <div className="flex">
                  <div
                    className={`${labelWidthClass} shrink-0 bg-[#EEF6F3] border-r-2 border-b border-[#D4E0DC] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#21463A]`}
                  >
                    {catV.name}
                  </div>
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
                    className="flex items-stretch border-b border-[#E3ECE8] last:border-b-0"
                  >
                    {/* Left Item Label */}
                    <div
                      className={`${labelWidthClass} shrink-0 border-r-2 border-[#21463A]/35 px-2.5 flex items-center text-left text-xs font-semibold text-[#1D3B31] transition-colors ${
                        isRowHighlighted ? 'bg-[#FAF6EE]' : 'bg-white'
                      }`}
                    >
                      <span className="truncate" title={itemV}>
                        {itemV}
                      </span>
                    </div>

                    {/* Sub-table blocks for this row */}
                    {visibleHorizontal.map((hCatIdx, colPos) => {
                      const catH = categories[hCatIdx];
                      return (
                        <div
                          key={`blk-${vCatIdx}-${hCatIdx}`}
                          className={`flex ${
                            colPos < visibleHorizontal.length - 1
                              ? 'border-r-2 border-[#21463A]/35'
                              : 'border-r border-[#D4E0DC]'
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
                                  className={`${cellSizeClass} border-r border-[#E3ECE8] last:border-r-0 bg-white`}
                                />
                              );
                            }

                            return (
                              <button
                                key={`cell-${itemHIdx}`}
                                type="button"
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
                                className={`${cellSizeClass} border-r border-[#E3ECE8] last:border-r-0 flex items-center justify-center transition-colors cursor-pointer select-none ${
                                  val === 'O'
                                    ? 'bg-[#EEF6F3]'
                                    : val === 'X'
                                    ? 'bg-rose-50/70'
                                    : isHighlighted
                                    ? 'bg-[#FAF6EE]'
                                    : 'bg-white hover:bg-[#FAF6EE]'
                                }`}
                              >
                                {val === 'O' ? (
                                  <span className="w-5 h-5 rounded-full bg-[#21463A] text-white flex items-center justify-center">
                                    <Check className="w-3 h-3 stroke-[3]" />
                                  </span>
                                ) : val === 'X' ? (
                                  <X className="w-4 h-4 text-[#B82E3D] stroke-[2.5]" />
                                ) : null}
                              </button>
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
        })}
      </div>
    );
  };

  // =========================================================================
  // RENDER HELPER: SINGLE FOCUSED SUB-TABLE (MOBILE / TABLET FRIENDLY)
  // =========================================================================
  const renderSingleSubTable = () => {
    const pair = allSubTables[Math.min(focusedTableIdx, allSubTables.length - 1)];
    if (!pair) return null;
    const catV = categories[pair.catA];
    const catH = categories[pair.catB];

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

        <div className="overflow-x-auto pb-1">
          <table className="w-full border-collapse border border-[#D4E0DC] rounded-xl overflow-hidden bg-white">
            <thead>
              <tr className="bg-[#EEF6F3]">
                <th className="p-2.5 text-left text-xs font-bold text-[#1D3B31] border-b border-r border-[#D4E0DC] min-w-[110px]">
                  {catV.name} \ {catH.name}
                </th>
                {catH.items.map((itemH, iH) => (
                  <th
                    key={iH}
                    className="p-2 text-center text-xs font-bold text-[#1D3B31] border-b border-r border-[#D4E0DC] last:border-r-0 min-w-[68px]"
                  >
                    {itemH}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {catV.items.map((itemV, iV) => (
                <tr key={iV} className="border-b border-[#E3ECE8] last:border-b-0">
                  <td className="p-2.5 text-left text-xs font-semibold text-[#1D3B31] border-r border-[#D4E0DC] bg-[#FAF6EE]/50">
                    {itemV}
                  </td>
                  {catH.items.map((itemH, iH) => {
                    const key = makeGridCellKey(pair.catA, iV, pair.catB, iH);
                    const val = gridValues[key];
                    return (
                      <td
                        key={iH}
                        className="p-1 border-r border-[#E3ECE8] last:border-r-0 text-center"
                      >
                        <button
                          type="button"
                          onClick={() => handleToggleCell(pair.catA, iV, pair.catB, iH)}
                          className={`w-full h-11 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                            val === 'O'
                              ? 'bg-[#EEF6F3]'
                              : val === 'X'
                              ? 'bg-rose-50/75'
                              : 'hover:bg-[#FAF6EE]'
                          }`}
                        >
                          {val === 'O' ? (
                            <span className="w-6 h-6 rounded-full bg-[#21463A] text-white flex items-center justify-center">
                              <Check className="w-3.5 h-3.5 stroke-[3]" />
                            </span>
                          ) : val === 'X' ? (
                            <X className="w-4 h-4 text-[#B82E3D] stroke-[2.5]" />
                          ) : null}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  // =========================================================================
  // SCREEN 2: ACTIVE INVESTIGATION & VICTORY VIEW
  // =========================================================================
  return (
    <div className="w-full max-w-6xl mx-auto space-y-5 text-left">
      {/* TOP HEADER BAR */}
      <div className="bg-[#FAF6EE] border border-[#D4E0DC] rounded-[24px] p-4 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#5B7269]">
              <span className="text-[#21463A] font-bold">
                Niveau {activeMeta?.label}
              </span>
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
            {(data.storyIntro.trim() || description?.trim()) && (
              <p className="text-xs sm:text-sm text-[#4B6158] leading-relaxed">
                {data.storyIntro.trim() || description}
              </p>
            )}
          </div>

          {/* CONTROLS CLUSTER */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Timer + Toggle */}
            <button
              type="button"
              onClick={() => setTimerEnabled((v) => !v)}
              title={
                timerEnabled
                  ? 'Désactiver le chronomètre'
                  : 'Activer le chronomètre'
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#EEF6F3] border border-[#D4E0DC] text-xs font-semibold text-[#1D3B31] cursor-pointer tabular-nums"
            >
              {timerEnabled ? (
                <>
                  <Clock className="w-3.5 h-3.5 text-[#21463A]" />
                  <span>
                    {Math.floor(seconds / 60)}:
                    {String(seconds % 60).padStart(2, '0')}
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
                    exportFormat === 'a4'
                      ? 'bg-[#21463A] text-white'
                      : 'text-[#4B6158]'
                  }`}
                >
                  A4
                </button>
                <button
                  type="button"
                  onClick={() => setExportFormat('a5')}
                  className={`px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                    exportFormat === 'a5'
                      ? 'bg-[#21463A] text-white'
                      : 'text-[#4B6158]'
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

      {/* VICTORY PANEL (NO PERCENTAGE SCORE!) */}
      {isCompleted && (
        <div className="relative overflow-hidden bg-[#FAF6EE] border border-[#D4E0DC] rounded-[28px] p-6 sm:p-8 shadow-sm space-y-6 text-center">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-3 rounded-[20px] border border-[#C99A3B]/40"
          />

          <div className="relative z-10 space-y-2.5 pt-1">
            <div className="relative inline-flex items-center justify-center w-24 h-20 mx-auto">
              <FourPointStar
                className="whoami-star-bloom whoami-star-twinkle w-5 h-5 text-[#C99A3B] absolute -top-1 left-2"
                style={{ animationDelay: '0.05s' }}
              />
              <FourPointStar
                className="whoami-star-bloom whoami-star-twinkle w-3.5 h-3.5 text-[#F3D27A] absolute top-2 right-1"
                style={{ animationDelay: '0.25s' }}
              />
              <FourPointStar
                className="whoami-star-bloom whoami-star-twinkle w-4 h-4 text-[#C99A3B] absolute bottom-1 right-3"
                style={{ animationDelay: '0.42s' }}
              />
              <div className="whoami-star-bloom w-14 h-14 rounded-2xl bg-[#21463A] text-[#F3D27A] flex items-center justify-center border border-[#C99A3B]/45">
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

          {/* Optional Reveal Illustration */}
          {data.revealImageUrl.trim() && !imageLoadFailed && (
            <div className="relative z-10 max-w-lg mx-auto rounded-2xl overflow-hidden border border-[#D4E0DC] bg-white">
              <img
                src={data.revealImageUrl}
                alt={`Illustration : ${title}`}
                referrerPolicy="no-referrer"
                onError={() => setImageLoadFailed(true)}
                className="w-full max-h-72 object-cover block"
              />
            </div>
          )}

          {/* Narrative Conclusion */}
          {data.conclusion.trim() && (
            <div className="relative z-10 max-w-2xl mx-auto bg-[#EEF6F3] border border-[#D4E0DC] rounded-2xl p-5 text-left space-y-1.5">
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

          {/* Summary Solution Table */}
          {!data.isLegacy && data.solution.length > 0 && (
            <div className="relative z-10 max-w-3xl mx-auto bg-white border border-[#D4E0DC] rounded-2xl overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-[#EEF6F3] border-b border-[#D4E0DC]">
                    {categories.map((cat, idx) => (
                      <th
                        key={idx}
                        className="px-3.5 py-2.5 font-bold text-[#1D3B31] whitespace-nowrap"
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
                      className="border-b border-[#EEF6F3] last:border-b-0"
                    >
                      {categories.map((cat, cIdx) => (
                        <td
                          key={cIdx}
                          className={`px-3.5 py-2.5 whitespace-nowrap ${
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
          )}

          {/* End Action Buttons */}
          <div className="relative z-10 flex flex-wrap items-center justify-center gap-3 pt-1">
            {enabledDifficulties.length > 1 && (
              <button
                type="button"
                onClick={() => setSelectedDifficulty(null)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#21463A] hover:bg-[#1D3B31] text-white text-xs sm:text-sm font-semibold cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>Essayer une autre difficulté</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleConfirmReset}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-white hover:bg-[#EEF6F3] text-[#1D3B31] border border-[#D4E0DC] text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Rejouer ce niveau</span>
            </button>
            {onBackToPortal && (
              <button
                type="button"
                onClick={onBackToPortal}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-white hover:bg-[#EEF6F3] text-[#1D3B31] border border-[#D4E0DC] text-xs sm:text-sm font-semibold cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Retour au Salon de jeux</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* MAIN TWO-ZONE WORKSPACE: CLUES & NOTES + INTERACTIVE TRIANGULAR GRID */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: CLUES, HINTS & PERSONAL NOTES */}
        <div className="xl:col-span-5 space-y-4">
          {/* CLUES LIST */}
          <div className="bg-white border border-[#D4E0DC] rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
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
                    className={`w-full text-left p-3 rounded-xl border text-xs sm:text-[13px] flex items-start gap-2.5 transition-colors cursor-pointer ${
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
                  <span>Aides ({revealedHintsCount}/{activeHints.length})</span>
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
                    <li
                      key={hIdx}
                      className="p-2.5 rounded-xl bg-white border border-[#D4E0DC]"
                    >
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

        {/* RIGHT COLUMN: TRIANGULAR GRID + TOOLBAR */}
        <div className="xl:col-span-7 bg-white border border-[#D4E0DC] rounded-2xl p-4 sm:p-5 space-y-4">
          {/* GRID TOOLBAR */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-[#EEF6F3]">
            <div className="flex flex-wrap items-center gap-1.5">
              {/* View mode toggle: Full Triangle vs Single Sub-Table */}
              <div className="inline-flex rounded-xl bg-[#FAF6EE] p-0.5 border border-[#D4E0DC]">
                <button
                  type="button"
                  onClick={() => setViewMode('triangle')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    viewMode === 'triangle'
                      ? 'bg-[#21463A] text-white'
                      : 'text-[#395248]'
                  }`}
                >
                  <Grid3X3 className="w-3.5 h-3.5" />
                  <span>Grille complète</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('single')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    viewMode === 'single'
                      ? 'bg-[#21463A] text-white'
                      : 'text-[#395248]'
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
                    onClick={() => setZoom((z) => Math.max(0.7, +(z - 0.1).toFixed(2)))}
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

            {/* Undo / Redo / Reset */}
            <div className="flex items-center gap-1.5">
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
            <div className="flex items-center gap-3">
              <span>Case vide : indéterminé</span>
              <span className="text-[#B82E3D] font-semibold">✕ Impossible</span>
              <span className="text-[#21463A] font-semibold">● Confirmé</span>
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

          {/* Active Hovered Pair Readout */}
          {hoveredCell && viewMode === 'triangle' && (
            <div className="text-xs font-semibold text-[#21463A] bg-[#EEF6F3] px-3 py-1.5 rounded-lg inline-block">
              {categories[hoveredCell.catV]?.items[hoveredCell.itemV]} ×{' '}
              {categories[hoveredCell.catH]?.items[hoveredCell.itemH]}
            </div>
          )}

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

          {/* THE DEDUCTION GRID */}
          {viewMode === 'triangle' ? (
            <div className="overflow-auto max-h-[68vh] pb-2">
              <div
                style={{
                  transform: `scale(${zoom})`,
                  transformOrigin: 'top left',
                  width: 'fit-content',
                }}
              >
                {renderTriangularGrid(true)}
              </div>
            </div>
          ) : (
            renderSingleSubTable()
          )}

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
      </div>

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
                Sticky & Kawaii · Logigramme · Niveau {activeMeta?.label} ({exportFormat.toUpperCase()})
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
