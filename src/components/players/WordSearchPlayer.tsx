import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Trophy, CheckCircle, Clock, Sparkles, Key, HelpCircle, RefreshCw, 
  Star, Check, Printer, Download, Lightbulb, ChevronRight, Eye,
  Image as ImageIcon, Volume2, Play, Pause, X, ZoomIn
} from 'lucide-react';
import { toPng } from 'html-to-image';
import { 
  generateWordSearchGrid, 
  WordSearchDirection, 
  WordSearchShape, 
  GeneratedGridResult,
  HIGHLIGHT_COLORS,
  EmptyCellsMode,
  EmptyCellColor,
  EMPTY_CELL_STYLES,
  normalizeWord
} from '../../utils/wordSearchGenerator';
import { triggerMysteryWordConfetti } from '../../utils/confetti';

import { PlayerSaveSnapshot } from '../../types';
import { getThemeUiTokens, useSiteTheme } from '../../utils/siteTheme';

interface WordSearchPlayerProps {
  gameData: {
    words: string[];
    wordMedia?: Record<string, { definition?: string; hint?: string; type?: string; text?: string; imageUrl?: string; audioUrl?: string; audioName?: string }>;
    clueMode?: 'words' | 'definitions';
    hiddenWord?: string;
    hiddenWordClue?: string;
    minGridSize?: number;
    allowedDirections?: WordSearchDirection[];
    shape?: WordSearchShape;
    definitionsPosition?: 'right' | 'bottom' | 'left' | 'hidden';
    showFirstLetterClue?: boolean;
    letterCase?: 'upper' | 'lower';
    removeAccents?: boolean;
    highlightTheme?: string;
    emptyCellsMode?: EmptyCellsMode;
    emptyCellColor?: EmptyCellColor;
    regenerateOnEachVisit?: boolean;
    savedGrid?: GeneratedGridResult;
  } | any;
  onComplete: (score: number, maxScore: number, timeSpent: number) => void;
  title: string;
  description: string;
  allowPngDownload?: boolean;
  isPaused?: boolean;
  isFullScreen?: boolean;
  initialSavedState?: Record<string, any> | null;
  onSaveStateChange?: (snapshot: PlayerSaveSnapshot) => void;
}

export const WordSearchPlayer: React.FC<WordSearchPlayerProps> = ({
  gameData,
  onComplete,
  title,
  description,
  allowPngDownload = true,
  isPaused = false,
  isFullScreen = false,
  initialSavedState = null,
  onSaveStateChange,
}) => {
  const siteTheme = useSiteTheme();
  const themeTokens = getThemeUiTokens(siteTheme);
  // Extract configuration
  const words = useMemo(() => {
    const dataWords = gameData?.words || (Array.isArray(gameData) ? gameData : ["CHAT", "CHIEN", "OISEAU", "LAPIN", "SOURIS"]);
    return dataWords
      .map((w: string) => w.trim())
      .filter((w: string) => w.length > 0);
  }, [gameData]);

  const wordMedia = gameData?.wordMedia || {};
  const clueMode: 'words' | 'definitions' = gameData?.clueMode || 'words';
  const configuredHiddenWord = useMemo(() => {
    return (
      gameData?.hiddenWord ||
      gameData?.mysteryWord ||
      gameData?.secretWord ||
      ''
    ).toUpperCase().trim();
  }, [gameData]);

  const hiddenWordClue = gameData?.hiddenWordClue || gameData?.mysteryWordClue || gameData?.clue || '';
  const minGridSize = gameData?.minGridSize || 12;
  const allowedDirections = gameData?.allowedDirections;
  const shape = gameData?.shape || 'square';
  const definitionsPosition = gameData?.definitionsPosition || 'right';
  const showFirstLetterClueEnabled = !!gameData?.showFirstLetterClue;
  const letterCase = gameData?.letterCase || 'upper';
  const removeAccents = gameData?.removeAccents !== false;
  const emptyCellsMode: EmptyCellsMode = gameData?.emptyCellsMode || 'colored_empty';
  const emptyCellColor: EmptyCellColor = gameData?.emptyCellColor || 'amber';

  // Audio player and Zoom image states
  const [playingAudioKey, setPlayingAudioKey] = useState<string | null>(null);
  const playerAudioRef = useRef<HTMLAudioElement | null>(null);
  const [zoomedImage, setZoomedImage] = useState<string | null>(null);

  const togglePlayerAudio = (key: string, url: string) => {
    if (playingAudioKey === key) {
      if (playerAudioRef.current) {
        playerAudioRef.current.pause();
        playerAudioRef.current = null;
      }
      setPlayingAudioKey(null);
    } else {
      if (playerAudioRef.current) {
        playerAudioRef.current.pause();
      }
      try {
        const audio = new Audio(url);
        playerAudioRef.current = audio;
        setPlayingAudioKey(key);
        audio.play().catch(e => console.error("Audio error:", e));
        audio.onended = () => {
          setPlayingAudioKey(null);
          playerAudioRef.current = null;
        };
      } catch (err) {
        console.error("Audio playback error:", err);
      }
    }
  };

  const hasRestorableGrid = Boolean(
    initialSavedState?.gridData &&
      Array.isArray(initialSavedState.gridData.grid) &&
      Array.isArray(initialSavedState.gridData.placedWords)
  );
  const skipInitialGridGenRef = useRef<boolean>(hasRestorableGrid);

  // Generated grid state - restores saved layout verbatim if resuming
  const [gridData, setGridData] = useState<GeneratedGridResult | null>(() =>
    hasRestorableGrid ? (initialSavedState!.gridData as GeneratedGridResult) : null
  );
  const hiddenWord = useMemo(() => {
    return (configuredHiddenWord || gridData?.hiddenWord || '').toUpperCase().trim();
  }, [configuredHiddenWord, gridData?.hiddenWord]);
  const [foundWords, setFoundWords] = useState<string[]>(() =>
    hasRestorableGrid && Array.isArray(initialSavedState?.foundWords)
      ? initialSavedState!.foundWords
      : []
  );
  const [foundWordDetails, setFoundWordDetails] = useState<{ word: string; cells: { r: number; c: number }[]; color: any }[]>(() =>
    hasRestorableGrid && Array.isArray(initialSavedState?.foundWordDetails)
      ? initialSavedState!.foundWordDetails
      : []
  );
  const [selectedCells, setSelectedCells] = useState<{ r: number; c: number }[]>([]);
  const [invalidCells, setInvalidCells] = useState<{ r: number; c: number }[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ r: number; c: number } | null>(null);
  const hasMovedRef = useRef<boolean>(false);
  const invalidTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  
  // Clue & Hint single-word state
  const [activeWordClue, setActiveWordClue] = useState<{ word: string; text: string } | null>(() =>
    hasRestorableGrid ? initialSavedState?.activeWordClue || null : null
  );
  const [highlightedClueCell, setHighlightedClueCell] = useState<{ r: number; c: number } | null>(null);
  const [hintedWordInfo, setHintedWordInfo] = useState<{
    word: string;
    start: { r: number; c: number };
    direction: string;
    letter: string;
  } | null>(() => (hasRestorableGrid ? initialSavedState?.hintedWordInfo || null : null));

  // Hidden word state
  const [hiddenWordGuess, setHiddenWordGuess] = useState(() =>
    hasRestorableGrid && typeof initialSavedState?.hiddenWordGuess === 'string'
      ? initialSavedState.hiddenWordGuess
      : ''
  );
  const [isWordFoundState, setIsWordFoundState] = useState(() =>
    hasRestorableGrid ? Boolean(initialSavedState?.isWordFoundState) : false
  );
  const [revealHiddenWord, setRevealHiddenWord] = useState(() =>
    hasRestorableGrid ? Boolean(initialSavedState?.revealHiddenWord) : false
  );
  const [hiddenWordError, setHiddenWordError] = useState<string | null>(null);
  const finishTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const hiddenWordBannerRef = useRef<HTMLDivElement>(null);
  
  // Timer & completion
  const [startTime, setStartTime] = useState(Date.now());
  const [elapsedSeconds, setElapsedSeconds] = useState(() =>
    hasRestorableGrid && typeof initialSavedState?.elapsedSeconds === 'number'
      ? initialSavedState.elapsedSeconds
      : 0
  );
  const [isFinished, setIsFinished] = useState(() =>
    hasRestorableGrid ? Boolean(initialSavedState?.isFinished) : false
  );
  const [versionCounter, setVersionCounter] = useState(1);
  const [isExporting, setIsExporting] = useState(false);
  const [exportFormat, setExportFormat] = useState<'a4' | 'a5'>('a4');

  const gridContainerRef = useRef<HTMLDivElement>(null);
  const exportContainerRef = useRef<HTMLDivElement>(null);
  const offscreenExportRef = useRef<HTMLDivElement>(null);

  // Initialize grid: regenerate on each visit if requested, or load savedGrid
  const initGrid = () => {
    const shouldRegenerate = gameData?.regenerateOnEachVisit !== false;
    let generated: GeneratedGridResult;

    if (!shouldRegenerate && gameData?.savedGrid) {
      generated = gameData.savedGrid;
    } else {
      generated = generateWordSearchGrid(words, {
        minGridSize,
        allowedDirections,
        shape,
        hiddenWord,
        removeAccents,
        emptyCellsMode,
        emptyCellColor
      });
    }

    setGridData(generated);
    setFoundWords([]);
    setFoundWordDetails([]);
    setSelectedCells([]);
    setInvalidCells([]);
    setIsDragging(false);
    dragStartRef.current = null;
    hasMovedRef.current = false;
    if (invalidTimeoutRef.current) clearTimeout(invalidTimeoutRef.current);
    if (finishTimeoutRef.current) clearTimeout(finishTimeoutRef.current);
    setIsWordFoundState(false);
    setRevealHiddenWord(false);
    setHiddenWordGuess('');
    setHiddenWordError(null);
    setIsFinished(false);
    setElapsedSeconds(0);
    setStartTime(Date.now());
    setActiveWordClue(null);
    setHighlightedClueCell(null);
    setHintedWordInfo(null);
    setVersionCounter(prev => prev + 1);
  };

  // Run on mount or when words/rules change (skip first run if hydrated from saved state!)
  useEffect(() => {
    if (skipInitialGridGenRef.current) {
      skipInitialGridGenRef.current = false;
      return;
    }
    initGrid();
  }, [words, hiddenWord, minGridSize, allowedDirections, shape, removeAccents]);

  // Cleanup timeouts on unmount
  useEffect(() => {
    return () => {
      if (finishTimeoutRef.current) clearTimeout(finishTimeoutRef.current);
      if (invalidTimeoutRef.current) clearTimeout(invalidTimeoutRef.current);
    };
  }, []);

  // Timer interval
  useEffect(() => {
    if (isFinished || isPaused) return;
    const interval = setInterval(() => {
      setElapsedSeconds(prev => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isFinished, isPaused]);

  // Emit exact state snapshots to universal save system
  useEffect(() => {
    if (!onSaveStateChange || !gridData) return;
    if (foundWords.length === 0 && !hiddenWordGuess && elapsedSeconds < 1 && !hintedWordInfo) return;
    const placedLen = Math.max(1, gridData.placedWords.length);
    const hasSecret = Boolean(hiddenWord);
    const wordShare = hasSecret ? 85 : 95;
    const progressPercent = isFinished
      ? 100
      : Math.min(
          95,
          Math.max(
            foundWords.length > 0 ? 5 : 2,
            Math.round((foundWords.length / placedLen) * wordShare)
          )
        );
    onSaveStateChange({
      progressPercent,
      enteredResponses: { foundWords, hiddenWordGuess },
      usedHints: hintedWordInfo ? 1 : 0,
      gameState: {
        gridData,
        foundWords,
        foundWordDetails,
        activeWordClue,
        hintedWordInfo,
        hiddenWordGuess,
        isWordFoundState,
        revealHiddenWord,
        elapsedSeconds,
        isFinished,
      },
    });
  }, [
    gridData,
    foundWords,
    foundWordDetails,
    activeWordClue,
    hintedWordInfo,
    hiddenWordGuess,
    isWordFoundState,
    revealHiddenWord,
    elapsedSeconds,
    isFinished,
    hiddenWord,
    onSaveStateChange,
  ]);

  // Check if all list words are found
  const allListWordsFound = useMemo(() => {
    if (!gridData) return false;
    const placedCount = gridData.placedWords.length;
    if (placedCount === 0) return false;
    return gridData.placedWords.every(p => {
      const pNorm = normalizeWord(p.originalWord || p.word, true).toUpperCase();
      return foundWords.some(fw => normalizeWord(fw, true).toUpperCase() === pNorm);
    });
  }, [gridData, foundWords]);

  // Scroll to mystery word banner when all words found
  useEffect(() => {
    if (allListWordsFound && hiddenWord && hiddenWordBannerRef.current) {
      hiddenWordBannerRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [allListWordsFound, hiddenWord]);

  // When all list words are found and there is NO hidden word:
  // DO NOT automatically redirect to the victory screen! Keep the player on the board.
  useEffect(() => {
    if (allListWordsFound && !hiddenWord && !isFinished) {
      setIsFinished(true);
    }
  }, [allListWordsFound, hiddenWord, isFinished]);

  // Complete game with mystery word result (solved or revealed)
  const handleFinishWithMysteryWord = (solved: boolean) => {
    if (!gridData) return;
    if (finishTimeoutRef.current) clearTimeout(finishTimeoutRef.current);
    setIsFinished(true);
    const timeSpent = Math.max(1, elapsedSeconds);
    const bonus = solved ? 5 : 0;
    const maxScore = gridData.placedWords.length + 5;
    const score = gridData.placedWords.length + bonus;
    onComplete(score, maxScore, timeSpent);
  };

  // Guess the hidden word directly
  const handleGuessHiddenWord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hiddenWord || isFinished) return;
    const cleanGuess = normalizeWord(hiddenWordGuess, true).toUpperCase().trim();
    const cleanTarget = normalizeWord(hiddenWord, true).toUpperCase().trim();
    if (cleanGuess === cleanTarget) {
      setHiddenWordError(null);
      setIsWordFoundState(true);
      setRevealHiddenWord(true);
      setIsFinished(true);
      if (finishTimeoutRef.current) clearTimeout(finishTimeoutRef.current);
      // Trigger festive confetti animation!
      triggerMysteryWordConfetti();
    } else {
      setHiddenWordError("Ce n'est pas le bon mot mystère. Observe bien les lettres restantes non colorées dans la grille !");
    }
  };

  // Give up on hidden word and reveal
  const handleGiveUpHiddenWord = () => {
    if (!hiddenWord || isFinished) return;
    setRevealHiddenWord(true);
    setHiddenWordError(null);
    setIsFinished(true);
    if (finishTimeoutRef.current) clearTimeout(finishTimeoutRef.current);
    // NO setTimeout! The user can stay on the board and click "Voir mes résultats" when ready!
  };

  // Straight line calculation between two points
  const getLineCells = (
    start: { r: number; c: number },
    end: { r: number; c: number }
  ): { r: number; c: number }[] | null => {
    if (!gridData) return null;
    const dr = end.r - start.r;
    const dc = end.c - start.c;
    const absDr = Math.abs(dr);
    const absDc = Math.abs(dc);

    const isHorizontal = dr === 0 && dc !== 0;
    const isVertical = dc === 0 && dr !== 0;
    const isDiagonal = absDr === absDc && absDr !== 0;

    if (!isHorizontal && !isVertical && !isDiagonal) {
      return null;
    }

    const steps = Math.max(absDr, absDc);
    const stepR = Math.sign(dr);
    const stepC = Math.sign(dc);

    const cells: { r: number; c: number }[] = [];
    for (let i = 0; i <= steps; i++) {
      const r = start.r + stepR * i;
      const c = start.c + stepC * i;
      if (r < 0 || r >= gridData.size || c < 0 || c >= gridData.size) return null;
      const val = gridData.grid[r][c];
      if (val === null || val === '') {
        return null; // Passes through outside-shape or decorative empty cell
      }
      cells.push({ r, c });
    }
    return cells;
  };

  // Trigger brief invalid flash and AUTO-CLEAR so cells are NEVER permanently stuck
  const triggerInvalidFeedback = (cells: { r: number; c: number }[]) => {
    if (invalidTimeoutRef.current) {
      clearTimeout(invalidTimeoutRef.current);
    }
    setInvalidCells(cells);
    setSelectedCells([]);
    invalidTimeoutRef.current = setTimeout(() => {
      setInvalidCells([]);
    }, 450);
  };

  // Helper to check if a sequence of cells matches an unfound word
  const checkSelectionMatch = (cells: { r: number; c: number }[]): boolean => {
    if (!gridData || cells.length === 0) return false;

    const clickedLetters = cells.map(cell => gridData.grid[cell.r]?.[cell.c] || '').join('');
    const clickedLettersRev = [...cells].reverse().map(cell => gridData.grid[cell.r]?.[cell.c] || '').join('');

    const clickedNorm = normalizeWord(clickedLetters, true).toUpperCase();
    const clickedNormRev = normalizeWord(clickedLettersRev, true).toUpperCase();

    const cellCoordKeys = cells.map(c => `${c.r},${c.c}`);
    const cellCoordKeysRev = [...cellCoordKeys].reverse();

    // Check against placed words that have NOT been found yet
    const matching = gridData.placedWords.find(p => {
      const pNorm = normalizeWord(p.originalWord || p.word, true).toUpperCase();
      // Has this word already been found?
      if (foundWords.some(fw => normalizeWord(fw, true).toUpperCase() === pNorm)) return false;

      // Word must match in length to prevent accidental substring / partial false positives
      if (cells.length !== p.cells.length) return false;

      // 1. Coordinate match (forward or reverse)
      const pKeys = p.cells.map(c => `${c.r},${c.c}`);
      const matchCoordsFwd = pKeys.every((k, idx) => k === cellCoordKeys[idx]);
      const matchCoordsRev = pKeys.every((k, idx) => k === cellCoordKeysRev[idx]);
      if (matchCoordsFwd || matchCoordsRev) return true;

      // 2. Letter match: ONLY if cells form a straight continuous line and spell the word
      if (pNorm === clickedNorm || pNorm === clickedNormRev) {
        const dr = cells[cells.length - 1].r - cells[0].r;
        const dc = cells[cells.length - 1].c - cells[0].c;
        const absDr = Math.abs(dr);
        const absDc = Math.abs(dc);
        const isStraight = (dr === 0 && dc !== 0) || (dc === 0 && dr !== 0) || (absDr === absDc && absDr !== 0);
        if (isStraight) return true;
      }

      return false;
    });

    if (matching) {
      const canonicalWord = normalizeWord(matching.originalWord || matching.word, true).toUpperCase();
      setFoundWords(prev => {
        if (prev.some(w => normalizeWord(w, true).toUpperCase() === canonicalWord)) return prev;
        const next = [...prev, canonicalWord];
        // Enforce strict upper bound: can never exceed total placed words!
        return next.slice(0, gridData.placedWords.length);
      });
      const actualCells = cells.length === matching.cells.length ? cells : matching.cells;
      setFoundWordDetails(prev => {
        if (prev.some(d => normalizeWord(d.word, true).toUpperCase() === canonicalWord)) return prev;
        return [
          ...prev,
          {
            word: matching.word,
            cells: actualCells,
            color: matching.color
          }
        ];
      });
      setSelectedCells([]);
      setInvalidCells([]);
      setHighlightedClueCell(null);
      setHintedWordInfo(prev => {
        if (!prev) return null;
        const prevNorm = normalizeWord(prev.word, true).toUpperCase();
        return prevNorm === canonicalWord ? null : prev;
      });
      dragStartRef.current = null;
      setIsDragging(false);
      return true;
    }

    return false;
  };

  // Pointer Down on a cell: Supports letter-by-letter clicking, 2-click (start+end), and drag!
  const handleCellPointerDown = (r: number, c: number) => {
    if (isFinished || !gridData) return;
    const letter = gridData.grid[r]?.[c];
    if (letter === null || letter === '') return;

    const clicked = { r, c };
    hasMovedRef.current = false;

    // Case 1: No cells currently selected -> start new word with this first letter
    if (selectedCells.length === 0) {
      setSelectedCells([clicked]);
      dragStartRef.current = clicked;
      setIsDragging(true);
      setInvalidCells([]);
      return;
    }

    // Case 2: Clicked on a cell that is ALREADY part of selectedCells
    const existingIndex = selectedCells.findIndex(cell => cell.r === r && cell.c === c);
    if (existingIndex !== -1) {
      if (selectedCells.length === 1) {
        // If it's the only selected cell, keep it active (do not cancel/flicker)
        dragStartRef.current = clicked;
        setIsDragging(true);
        return;
      }

      if (existingIndex === selectedCells.length - 1) {
        // Clicked the very last cell of a multi-cell selection: undo this last letter!
        const updated = selectedCells.slice(0, -1);
        setSelectedCells(updated);
        dragStartRef.current = updated.length > 0 ? updated[0] : null;
      } else {
        // Clicked an earlier cell: truncate selection up to that cell
        const updated = selectedCells.slice(0, existingIndex + 1);
        setSelectedCells(updated);
        dragStartRef.current = updated[0];
      }
      return;
    }

    // Case 3: Exactly 1 cell was selected from a previous single click
    if (selectedCells.length === 1) {
      const first = selectedCells[0];
      const dr = r - first.r;
      const dc = c - first.c;
      const isNeighbor = Math.abs(dr) <= 1 && Math.abs(dc) <= 1 && (dr !== 0 || dc !== 0);

      if (isNeighbor) {
        // Immediate adjacent neighbor: letter-by-letter click!
        const nextSelection = [first, clicked];
        setSelectedCells(nextSelection);
        dragStartRef.current = first;
        setIsDragging(true);

        // Check if this 2-letter word is already a match
        const matched = checkSelectionMatch(nextSelection);
        if (matched) {
          dragStartRef.current = null;
          setIsDragging(false);
        }
        return;
      }

      // Not immediate neighbor: try 2-click straight line (click start, click end of word)
      const line = getLineCells(first, clicked);
      if (line) {
        const matched = checkSelectionMatch(line);
        if (matched) {
          dragStartRef.current = null;
          setIsDragging(false);
          return;
        }
      }

      // If the line did NOT match a word, the user simply clicked another letter to start from!
      // Do NOT trigger invalid flash or cancel their click: switch selection to this new letter!
      setSelectedCells([clicked]);
      dragStartRef.current = clicked;
      setIsDragging(true);
      setInvalidCells([]);
      return;
    }

    // Case 4: 2 or more cells were already selected (letter-by-letter continuation)
    const first = selectedCells[0];
    const last = selectedCells[selectedCells.length - 1];
    const prev = selectedCells[selectedCells.length - 2];
    const stepR = last.r - prev.r;
    const stepC = last.c - prev.c;

    // Check if clicked cell is the EXACT next step in this direction:
    if (clicked.r === last.r + stepR && clicked.c === last.c + stepC) {
      const nextSelection = [...selectedCells, clicked];
      setSelectedCells(nextSelection);
      dragStartRef.current = first;
      setIsDragging(true);

      // Check if adding this letter completes the word!
      const matched = checkSelectionMatch(nextSelection);
      if (matched) {
        dragStartRef.current = null;
        setIsDragging(false);
      }
      return;
    }

    // What if the user clicked further ahead in that same straight line?
    const line = getLineCells(first, clicked);
    const lineStepR = Math.sign(clicked.r - first.r);
    const lineStepC = Math.sign(clicked.c - first.c);
    if (line && lineStepR === stepR && lineStepC === stepC && line.length > selectedCells.length) {
      setSelectedCells(line);
      dragStartRef.current = first;
      setIsDragging(true);
      const matched = checkSelectionMatch(line);
      if (matched) {
        dragStartRef.current = null;
        setIsDragging(false);
      }
      return;
    }

    // Otherwise, the user clicked outside the current line: start fresh word selection
    setSelectedCells([clicked]);
    dragStartRef.current = clicked;
    setIsDragging(true);
    setInvalidCells([]);
  };

  // Pointer Enter (for Mouse Dragging):
  const handleCellPointerEnter = (r: number, c: number) => {
    if (!isDragging || !dragStartRef.current || !gridData) return;
    if (dragStartRef.current.r === r && dragStartRef.current.c === c) return;

    hasMovedRef.current = true;
    const letter = gridData.grid[r]?.[c];
    if (letter === null || letter === '') return;

    const line = getLineCells(dragStartRef.current, { r, c });
    if (line) {
      setSelectedCells(line);
    }
  };

  // Pointer Up: Release of Drag or Click
  const handlePointerUp = () => {
    if (!isDragging) return;
    setIsDragging(false);

    // Only validate or flash invalid IF THE USER WAS ACTUALLY DRAGGING (moved across cells)
    if (hasMovedRef.current) {
      dragStartRef.current = null;
      if (selectedCells.length > 1) {
        const matched = checkSelectionMatch(selectedCells);
        if (!matched) {
          triggerInvalidFeedback(selectedCells);
        }
      }
    }
    // If it was a CLICK (no movement across cells):
    // DO NOT clear selectedCells! The user is clicking letter by letter!
  };

  // Global window pointerup so drag release outside a cell is never lost
  useEffect(() => {
    const onGlobalPointerUp = () => {
      if (isDragging) {
        handlePointerUp();
      }
    };
    window.addEventListener('pointerup', onGlobalPointerUp);
    return () => window.removeEventListener('pointerup', onGlobalPointerUp);
  }, [isDragging, selectedCells]);

  // Touch Move handler for mobile / tablet drag swipe
  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging || !dragStartRef.current || !gridData) return;
    const touch = e.touches[0];
    const elem = document.elementFromPoint(touch.clientX, touch.clientY);
    const cellBtn = elem?.closest('[data-cell]');
    if (!cellBtn) return;
    const cellCoord = cellBtn.getAttribute('data-cell');
    if (!cellCoord) return;
    const [rStr, cStr] = cellCoord.split(',');
    const r = parseInt(rStr, 10);
    const c = parseInt(cStr, 10);
    if (isNaN(r) || isNaN(c)) return;

    if (dragStartRef.current.r === r && dragStartRef.current.c === c) return;

    hasMovedRef.current = true;
    const line = getLineCells(dragStartRef.current, { r, c });
    if (line) {
      setSelectedCells(line);
    }
  };

  // Direction labels in French
  const DIRECTION_LABELS: Record<string, string> = {
    horizontal: 'vers la droite ➔',
    horizontal_back: 'vers la gauche ⬅',
    vertical: 'vers le bas ⬇',
    vertical_up: 'vers le haut ⬆',
    diagonal_down: 'en diagonale bas-droite ↘',
    diagonal_up: 'en diagonale haut-droite ↗',
    diagonal_down_back: 'en diagonale bas-gauche ↙',
    diagonal_up_back: 'en diagonale haut-gauche ↖'
  };

  // Dedicated single-word hint helper
  const handleShowWordClue = (specificWordOriginal?: string) => {
    if (!gridData) return;
    const unfound = gridData.placedWords.filter(p => {
      const pNorm = normalizeWord(p.originalWord || p.word, true).toUpperCase();
      return !foundWords.some(fw => normalizeWord(fw, true).toUpperCase() === pNorm);
    });
    if (unfound.length === 0) return;

    let pick = unfound[0];
    if (specificWordOriginal) {
      const targetNorm = normalizeWord(specificWordOriginal, true).toUpperCase();
      const match = unfound.find(p => {
        const pNorm = normalizeWord(p.originalWord || p.word, true).toUpperCase();
        return pNorm === targetNorm;
      });
      if (match) pick = match;
      else pick = unfound[Math.floor(Math.random() * unfound.length)];
    } else {
      pick = unfound[Math.floor(Math.random() * unfound.length)];
    }

    setHighlightedClueCell(pick.start);
    setHintedWordInfo({
      word: pick.originalWord,
      start: pick.start,
      direction: pick.direction,
      letter: pick.originalWord[0]
    });

    setTimeout(() => {
      setHighlightedClueCell(null);
    }, 8000);
  };

  // Export grid to PNG (Supporte formats A4 et A5 avec container haute définition)
  const handleExportPNG = async (selectedFormat: 'a4' | 'a5' = exportFormat) => {
    const targetEl = offscreenExportRef.current || exportContainerRef.current || gridContainerRef.current;
    if (!targetEl) return;
    setIsExporting(true);
    try {
      await new Promise(r => setTimeout(r, 200));
      const dataUrl = await toPng(targetEl, {
        backgroundColor: '#ffffff',
        pixelRatio: selectedFormat === 'a5' ? 3 : 2.5
      });
      const link = document.createElement('a');
      const safeTitle = (title || 'mots_meles').toLowerCase().replace(/[^a-z0-9]/g, '_');
      link.download = `${safeTitle}_fiche_${selectedFormat.toUpperCase()}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('Export PNG failed:', err);
    } finally {
      setIsExporting(false);
    }
  };

  // Print grid
  const handlePrint = () => {
    window.print();
  };

  if (!gridData) {
    return (
      <div className="p-12 text-center text-slate-500 font-bold space-y-3">
        <RefreshCw className="w-8 h-8 mx-auto text-emerald-600 animate-spin" />
        <p>Génération de ta grille unique de mots mêlés...</p>
      </div>
    );
  }

  const { grid, size, placedWords, hiddenWordCells } = gridData;

  // Set of coordinates for quick lookup
  const foundCellColorMap = new Map<string, string>();
  foundWordDetails.forEach(f => {
    f.cells.forEach(c => {
      foundCellColorMap.set(`${c.r},${c.c}`, f.color?.bg || 'rgba(16, 185, 129, 0.45)');
    });
  });

  const selectedSet = new Set(selectedCells.map(c => `${c.r},${c.c}`));
  const invalidSet = new Set(invalidCells.map(c => `${c.r},${c.c}`));
  const hiddenWordCellSet = new Set(hiddenWordCells.map(c => `${c.r},${c.c}`));

  // Word list JSX component
  const renderWordList = (
    <div className="bg-[#FAF7F2] p-5 rounded-3xl border border-amber-200/70 shadow-sm space-y-3.5">
      <div className="flex items-center justify-between border-b border-amber-200/60 pb-2.5">
        <h3 className="font-mono font-bold text-xs uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
          {clueMode === 'definitions' ? (
            <>
              <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
              <span>DÉFINITIONS & ÉNIGMES</span>
            </>
          ) : (
            <span>MOTS À TROUVER</span>
          )}
          <span className="text-[10px] px-2 py-0.5 bg-amber-100 rounded-full text-amber-900 font-black">
            {placedWords.length}
          </span>
        </h3>
        <span className="text-xs font-mono font-black text-emerald-700">
          {Math.min(foundWords.length, placedWords.length)} / {placedWords.length}
        </span>
      </div>

      {clueMode === 'definitions' ? (
        // MODE DÉFINITION: Display rich clue cards (Text, Image, Audio)
        <div className="space-y-2.5 pr-1">
          <p className="text-[11px] text-slate-500 italic pb-1">
            Trouve les mots associés à chaque indice dans la grille :
          </p>
          {placedWords.map((p, idx) => {
            const pNorm = normalizeWord(p.originalWord || p.word, true).toUpperCase();
            const found = foundWords.some(fw => normalizeWord(fw, true).toUpperCase() === pNorm);
            const m = wordMedia[p.originalWord] || {};
            const mediaType = m.type || (m.imageUrl ? 'image' : m.audioUrl ? 'audio' : 'text');
            const audioKey = `player_audio_${idx}`;
            const isPlaying = playingAudioKey === audioKey;

            return (
              <div
                key={idx}
                className={`p-3 rounded-2xl border transition-all text-xs select-none ${
                  found
                    ? 'bg-emerald-50/90 border-emerald-300 shadow-2xs'
                    : 'bg-white border-slate-200 shadow-2xs hover:border-amber-300 hover:shadow-xs'
                }`}
              >
                {/* HEADER ROW OF CARD */}
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1.5">
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${
                      found ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'
                    }`}>
                      {found ? '✓' : idx + 1}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {mediaType === 'image' ? 'Image énigme' : mediaType === 'audio' ? 'Indice audio' : 'Définition'}
                    </span>
                  </div>

                  {found ? (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-extrabold text-[10px] flex items-center gap-1">
                      <CheckCircle className="w-3 h-3 text-emerald-600" />
                      <span>Trouvé !</span>
                    </span>
                  ) : (
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 bg-slate-100 rounded text-slate-600">
                      {p.originalWord.length} lettres
                    </span>
                  )}
                </div>

                {/* CONTENT ROW ACCORDING TO TYPE */}
                {/* 1. IMAGE */}
                {mediaType === 'image' && m.imageUrl && (
                  <div className="my-1.5">
                    <div 
                      onClick={() => setZoomedImage(m.imageUrl!)}
                      className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50 cursor-pointer group max-h-32 flex items-center justify-center"
                      title="Cliquer pour agrandir l'image"
                    >
                      <img
                        src={m.imageUrl}
                        alt="Indice visuel"
                        className="w-full h-28 object-cover group-hover:scale-105 transition-transform"
                        referrerPolicy="no-referrer"
                      />
                      <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-[11px] font-bold gap-1 transition-opacity">
                        <ZoomIn className="w-3.5 h-3.5" />
                        <span>Agrandir</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* 2. AUDIO */}
                {mediaType === 'audio' && m.audioUrl && (
                  <div className="my-1.5">
                    <button
                      type="button"
                      onClick={() => togglePlayerAudio(audioKey, m.audioUrl!)}
                      className={`w-full py-2 px-3 rounded-xl border flex items-center justify-center gap-2 font-bold text-xs cursor-pointer shadow-2xs transition-colors ${
                        isPlaying
                          ? 'bg-purple-600 border-purple-700 text-white animate-pulse'
                          : 'bg-purple-50 border-purple-200 text-purple-800 hover:bg-purple-100'
                      }`}
                    >
                      {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{isPlaying ? "Arrêter l'écoute" : "Écouter l'indice sonore"}</span>
                    </button>
                  </div>
                )}

                {/* 3. TEXT OR CAPTION */}
                <div className={`text-slate-800 leading-snug font-medium ${found ? 'text-slate-500 text-[11px]' : 'text-xs'}`}>
                  {m.text || m.definition || m.hint || (mediaType === 'image' ? "Identifie ce que représente cette image" : mediaType === 'audio' ? "Identifie ce que tu entends" : "Définition mystère")}
                </div>

                {/* REVEALED WORD WHEN FOUND */}
                {found && (
                  <div className="mt-2 pt-1.5 border-t border-emerald-200/60 flex items-center justify-between">
                    <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider">Réponse :</span>
                    <span className="font-mono font-black text-xs text-emerald-950 tracking-wider">
                      {p.originalWord}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        // MODE CLASSIQUE: WORD TAGS
        <>
          <ul className={`grid gap-1.5 sm:gap-2 pr-1 ${definitionsPosition === 'bottom' ? 'grid-cols-2 xs:grid-cols-3 sm:grid-cols-4 md:grid-cols-5' : 'grid-cols-2 sm:grid-cols-2 lg:grid-cols-1'}`}>
            {placedWords.map((p, idx) => {
              const pNorm = normalizeWord(p.originalWord || p.word, true).toUpperCase();
              const found = foundWords.some(fw => normalizeWord(fw, true).toUpperCase() === pNorm);
              const m = wordMedia[p.originalWord];
              const hasClue = m?.definition || m?.hint || m?.imageUrl || m?.audioUrl || m?.text;

              return (
                <li
                  key={idx}
                  onClick={() => {
                    if (hasClue) {
                      setActiveWordClue({
                        word: p.originalWord,
                        text: (m?.text || m?.definition || m?.hint || (m?.imageUrl ? "Image disponible" : "Audio disponible"))!
                      });
                    }
                  }}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center justify-between transition-all cursor-pointer select-none ${
                    found
                      ? 'bg-emerald-100/90 text-emerald-950 line-through opacity-70 border border-emerald-300'
                      : 'bg-white text-slate-800 border border-slate-200 shadow-2xs hover:border-emerald-300 hover:shadow-xs'
                  }`}
                >
                  <div
                    onClick={() => {
                      if (!found) {
                        handleShowWordClue(p.originalWord);
                      }
                    }}
                    title={found ? 'Mot trouvé !' : 'Cliquer pour obtenir un indice sur ce mot'}
                    className="flex items-center gap-1.5 truncate flex-1 cursor-pointer"
                  >
                    <span className={`tracking-wide text-xs truncate ${letterCase === 'lower' ? 'lowercase' : 'uppercase'}`}>
                      {p.originalWord}
                    </span>
                    {!found && (
                      <span className="text-[9px] text-amber-600 font-bold bg-amber-50 hover:bg-amber-100 px-1 py-0.5 rounded border border-amber-200 ml-auto mr-1 flex items-center gap-0.5 shrink-0" title="Indice pour ce mot">
                        <Lightbulb className="w-2.5 h-2.5 text-amber-600" />
                        <span className="hidden sm:inline">Indice</span>
                      </span>
                    )}
                  </div>
                  {found && <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0 ml-1" />}
                </li>
              );
            })}
          </ul>

          {/* ACTIVE CLUE CALLOUT IF CLICKED */}
          {activeWordClue && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-1 animate-fade-in">
              <div className="flex items-center justify-between font-extrabold text-[11px] uppercase tracking-wider text-amber-950">
                <span>Indice : {activeWordClue.word}</span>
                <button
                  type="button"
                  onClick={() => setActiveWordClue(null)}
                  className="text-amber-600 hover:text-amber-900 cursor-pointer"
                >
                  ×
                </button>
              </div>
              <p className="text-xs font-medium">{activeWordClue.text}</p>
            </div>
          )}
        </>
      )}
    </div>
  );

  return (
    <div className="max-w-7xl w-full mx-auto p-2 xs:p-3 sm:p-6 md:p-8 bg-white rounded-2xl sm:rounded-3xl shadow-sm sm:shadow-xl border border-slate-200 space-y-4 sm:space-y-6">
      
      {/* TOP HEADER WITH TITLE, STATS, TIMER & ACTIONS */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 border-b border-slate-100 pb-3">
        <div className="min-w-0">
          <h2 className="text-base sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-snug truncate">{title}</h2>
          {description?.trim() && <p className="text-[11px] sm:text-sm text-slate-500 mt-0.5 font-medium leading-relaxed whitespace-pre-line">{description}</p>}
        </div>

        {/* CONTROLS: COMPTEUR FULL-WIDTH SUR MOBILE, BOUTON AMPOULE, REJOUER & ACTIONS SUR LA MÊME LIGNE */}
        <div className="flex items-center gap-1.5 sm:gap-2 w-full sm:w-auto flex-nowrap">
          {/* COMPTEUR (CHRONOMÈTRE & MOTS TROUVÉS) UTILISANT TOUTE LA LARGEUR RESTANTE SUR MOBILE */}
          <div className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 bg-[#FAF7F2] px-2.5 sm:px-3.5 py-1.5 rounded-full border border-amber-200/80 text-xs font-mono font-bold text-slate-800 shadow-2xs min-w-0">
            <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>{Math.floor(elapsedSeconds / 60)}m {elapsedSeconds % 60}s</span>
            <span className="text-amber-300 font-normal shrink-0">•</span>
            <span className="text-emerald-700 font-black shrink-0">{Math.min(foundWords.length, gridData.placedWords.length)}/{gridData.placedWords.length}</span>
          </div>

          {/* INDICE : JUSTE UN BOUTON AMPOULE */}
          {!isFinished && gridData.placedWords.some(p => {
            const pNorm = normalizeWord(p.originalWord || p.word, true).toUpperCase();
            return !foundWords.some(fw => normalizeWord(fw, true).toUpperCase() === pNorm);
          }) && (
            <button
              type="button"
              onClick={() => handleShowWordClue()}
              title="Indice : révéler la 1ère lettre d'un mot"
              className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold cursor-pointer transition-all shadow-2xs active:scale-95 shrink-0 flex items-center justify-center gap-1"
            >
              <Lightbulb className="w-4 h-4 text-amber-600 animate-bounce" />
              <span className="hidden md:inline">Indice</span>
            </button>
          )}

          {/* REJOUER (RENOMMÉ DEPUIS 'NOUVELLE VERSION' POUR ÊTRE PLUS COURT) */}
          <button
            type="button"
            onClick={initGrid}
            title="Générer une nouvelle grille"
            className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer transition-colors shadow-2xs shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>Rejouer</span>
          </button>

          {/* EXPORT BUTTON AVEC CHOIX FORMAT A4 / A5 */}
          {allowPngDownload !== false && (
            <div className="flex items-center gap-1 bg-stone-100 p-0.5 rounded-full border border-stone-200">
              <div className="flex items-center text-[10px] font-black">
                <button
                  type="button"
                  onClick={() => setExportFormat('a4')}
                  className={`px-2 py-0.5 rounded-full transition-all cursor-pointer ${
                    exportFormat === 'a4'
                      ? 'bg-white text-slate-900 shadow-2xs font-black'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                  title="Format A4 (Standard 210×297 mm)"
                >
                  A4
                </button>
                <button
                  type="button"
                  onClick={() => setExportFormat('a5')}
                  className={`px-2 py-0.5 rounded-full transition-all cursor-pointer ${
                    exportFormat === 'a5'
                      ? 'bg-sky-600 text-white shadow-2xs font-black'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                  title="Format A5 (Carnet / Demi-page 148×210 mm)"
                >
                  A5
                </button>
              </div>
              <button
                type="button"
                onClick={() => handleExportPNG(exportFormat)}
                disabled={isExporting}
                title={`Télécharger la fiche PNG (${exportFormat.toUpperCase()})`}
                className="p-1.5 rounded-full bg-white hover:bg-slate-50 text-slate-700 cursor-pointer transition-colors shadow-2xs disabled:opacity-50 shrink-0 flex items-center gap-1 text-[11px] font-black"
              >
                <Download className="w-3.5 h-3.5 text-sky-600" />
                <span className="hidden md:inline">{isExporting ? '...' : `PNG ${exportFormat.toUpperCase()}`}</span>
              </button>
            </div>
          )}

          {/* PRINT BUTTON */}
          <button
            type="button"
            onClick={handlePrint}
            title="Imprimer"
            className="p-1.5 rounded-full border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer transition-colors shadow-2xs shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* DEDICATED 1-WORD HINT BANNER */}
      {hintedWordInfo && (
        <div className="p-3.5 sm:p-4 bg-gradient-to-r from-amber-50 via-yellow-50 to-amber-50 border-2 border-amber-300 rounded-2xl shadow-sm flex items-center justify-between gap-3 animate-fade-in">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-400 text-amber-950 flex items-center justify-center font-black text-lg shrink-0 shadow-xs ring-2 ring-amber-200">
              💡
            </div>
            <div>
              <div className="text-xs font-black uppercase text-amber-950 flex items-center gap-2">
                <span>Indice pour : <strong className="text-amber-900 text-sm font-black underline">{hintedWordInfo.word}</strong></span>
              </div>
              <p className="text-xs text-amber-900 mt-0.5">
                La 1ère lettre <strong>'{hintedWordInfo.letter}'</strong> commence en <span className="font-bold text-amber-950 underline">Ligne {hintedWordInfo.start.r + 1}, Colonne {hintedWordInfo.start.c + 1}</span> ({DIRECTION_LABELS[hintedWordInfo.direction] || hintedWordInfo.direction}).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setHintedWordInfo(null);
              setHighlightedClueCell(null);
            }}
            className="p-1.5 text-amber-800 hover:text-amber-950 hover:bg-amber-100/80 rounded-lg cursor-pointer text-sm font-bold"
            title="Fermer l'indice"
          >
            ✕
          </button>
        </div>
      )}

      {/* MOT MYSTÈRE / SOLUTION CACHÉE BANNER - APPARAÎT SEULEMENT À LA FIN QUAND TOUS LES MOTS SONT TROUVÉS */}
      {hiddenWord && allListWordsFound && (
        <div 
          ref={hiddenWordBannerRef}
          className={`p-5 sm:p-6 rounded-3xl border-2 transition-all duration-500 shadow-md animate-fade-in ${
            isWordFoundState
              ? 'bg-gradient-to-r from-purple-50 via-pink-50 to-amber-50 border-purple-400'
              : revealHiddenWord
              ? 'bg-amber-50/80 border-amber-300'
              : 'bg-gradient-to-r from-purple-50 via-fuchsia-50/50 to-pink-50 border-purple-300 ring-4 ring-purple-100'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-1 bg-purple-600 text-white text-[10px] font-black uppercase tracking-wider rounded-lg shadow-2xs flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                  Étape Finale : Mot Mystère
                </span>
                {isWordFoundState ? (
                  <span className="text-[10px] font-black uppercase px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-lg flex items-center gap-1 border border-emerald-200">
                    <Check className="w-3 h-3 text-emerald-600" /> Mot Trouvé avec Succès !
                  </span>
                ) : revealHiddenWord ? (
                  <span className="text-[10px] font-black uppercase px-2.5 py-1 bg-amber-100 text-amber-800 rounded-lg flex items-center gap-1 border border-amber-200">
                    Solution Révélée
                  </span>
                ) : (
                  <span className="text-[10px] font-black uppercase px-2.5 py-1 bg-purple-100 text-purple-800 rounded-lg border border-purple-200">
                    À toi de deviner !
                  </span>
                )}
              </div>
              
              <h3 className="text-base sm:text-lg font-black text-purple-950">
                {isWordFoundState 
                  ? "🎉 Félicitations ! Tu as découvert le mot secret !" 
                  : revealHiddenWord 
                  ? "Voici le mot mystère qu'il fallait découvrir :"
                  : "Tous les mots sont trouvés ! Quel est le mot secret ?"}
              </h3>

              {hiddenWordClue ? (
                <p className="text-xs font-semibold text-purple-900 bg-white/70 px-3 py-1.5 rounded-xl border border-purple-200 inline-block">
                  <span className="font-extrabold text-purple-700">💡 Indice :</span> {hiddenWordClue}
                </p>
              ) : (
                <p className="text-xs text-purple-800 font-medium">
                  Les lettres restantes non utilisées dans la grille (non colorées) forment le mot secret dans l'ordre de lecture !
                </p>
              )}
            </div>

            {/* HIDDEN WORD LETTER SLOTS */}
            <div className="flex items-center gap-1.5 overflow-x-auto py-1 shrink-0">
              {hiddenWord.split('').map((letter, i) => {
                const isSpace = letter === ' ' || letter === '-';
                if (isSpace) {
                  return <div key={i} className="w-3 h-8 flex items-center justify-center font-bold text-slate-400"> </div>;
                }
                const isDiscovered = isWordFoundState || revealHiddenWord;
                return (
                  <div
                    key={i}
                    className={`w-9 h-10 rounded-xl border-2 flex items-center justify-center font-black text-base transition-all duration-300 ${
                      isDiscovered
                        ? 'bg-purple-600 text-white border-purple-700 shadow-md scale-105 animate-bounce'
                        : 'bg-white text-purple-400 border-purple-200 shadow-inner'
                    }`}
                  >
                    {isDiscovered ? letter.toUpperCase() : '?'}
                  </div>
                );
              })}
            </div>
          </div>

          {/* GUESS FORM IF NOT YET REVEALED */}
          {!isWordFoundState && !revealHiddenWord && (
            <div className="mt-4 pt-3.5 border-t border-purple-200/60 space-y-2">
              <form onSubmit={handleGuessHiddenWord} className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={hiddenWordGuess}
                  onChange={e => {
                    setHiddenWordGuess(e.target.value.toUpperCase());
                    setHiddenWordError(null);
                  }}
                  placeholder="Tape le mot mystère ici..."
                  className="flex-1 min-w-[200px] max-w-sm px-4 py-2 bg-white border-2 border-purple-300 rounded-xl text-sm font-black uppercase tracking-wider text-purple-950 focus:ring-2 focus:ring-purple-400 focus:outline-none shadow-2xs"
                />
                <button
                  type="submit"
                  disabled={!hiddenWordGuess.trim()}
                  className="px-5 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider rounded-xl cursor-pointer shadow-xs transition-transform active:scale-95"
                >
                  Valider
                </button>
                <button
                  type="button"
                  onClick={handleGiveUpHiddenWord}
                  className="px-3.5 py-2 bg-white hover:bg-stone-50 text-purple-700 text-xs font-bold rounded-xl border border-purple-200 hover:border-purple-300 shadow-2xs cursor-pointer transition-colors"
                  title="Afficher la solution du mot secret"
                >
                  Donner ma langue au chat
                </button>
              </form>

              {hiddenWordError && (
                <div className="text-xs font-bold text-rose-600 flex items-center gap-1.5 animate-shake">
                  <span>⚠️</span>
                  <span>{hiddenWordError}</span>
                </div>
              )}
            </div>
          )}

          {/* ACTION BUTTON TO PROCEED TO FINAL SUMMARY IF SOLVED OR REVEALED */}
          {(isWordFoundState || revealHiddenWord) && (
            <div className="mt-4 pt-3.5 border-t border-purple-200/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-semibold text-purple-900">
                  {isWordFoundState 
                    ? "🎉 Bravo ! Tu as découvert le mot secret ! Prends le temps d'observer la grille terminée." 
                    : "Partie terminée. La solution a été révélée."}
                </p>
                {isWordFoundState && (
                  <button
                    type="button"
                    onClick={triggerMysteryWordConfetti}
                    className="px-2.5 py-1 bg-purple-100 hover:bg-purple-200 text-purple-800 text-[11px] font-black rounded-lg cursor-pointer transition-all active:scale-95 flex items-center gap-1 border border-purple-200"
                    title="Relancer les confettis !"
                  >
                    🎊 Confettis
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => handleFinishWithMysteryWord(isWordFoundState)}
                className="px-5 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white text-xs font-black rounded-xl shadow-md transition-all active:scale-95 cursor-pointer shrink-0 flex items-center gap-1.5"
              >
                <span>Voir mon récapitulatif & scores</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* BANDEAU DE FIN DE PARTIE SANS MOT MYSTÈRE (NE REDIRIGE PAS, LAISSE LA GRILLE VISIBLE) */}
      {!hiddenWord && allListWordsFound && (
        <div className="p-5 sm:p-6 bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-50 border-2 border-emerald-300 rounded-3xl shadow-md animate-fade-in flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500 text-white flex items-center justify-center font-black text-xl shadow-xs shrink-0">
              🏆
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-emerald-950">
                🎉 Tous les mots ont été trouvés !
              </h3>
              <p className="text-xs sm:text-sm font-semibold text-emerald-800">
                Grille complétée avec succès en <strong className="text-emerald-950 font-black">{Math.floor(elapsedSeconds / 60)}m {elapsedSeconds % 60}s</strong>.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={initGrid}
              className="px-4 py-2 bg-white hover:bg-stone-50 text-emerald-800 font-bold text-xs rounded-xl border border-emerald-200 shadow-2xs transition-colors cursor-pointer"
            >
              Rejouer
            </button>
            <button
              type="button"
              onClick={() => {
                const timeSpent = Math.max(1, elapsedSeconds);
                const score = gridData.placedWords.length;
                onComplete(score, score, timeSpent);
              }}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl shadow-xs transition-all active:scale-95 cursor-pointer flex items-center gap-1.5"
            >
              <span>Voir mon récapitulatif & scores</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* EXPORTABLE MAIN BOARD CONTAINER (Planche + Mots à chercher + Watermark) */}
      <div 
        ref={exportContainerRef}
        className="p-1.5 xs:p-2.5 sm:p-6 bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-2xs space-y-3 sm:space-y-4 w-full"
      >
        {/* EXPORT HEADER: Only displayed during PNG export or print; hidden on screen to avoid seeing title & description twice */}
        <div className={`w-full pb-3 border-b border-slate-200/80 ${isExporting ? 'flex' : 'hidden print:flex'} items-center justify-between`}>
          <div>
            <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
              {title || 'Mots Mêlés'}
            </h2>
            {description?.trim() && (
              <p className="text-xs text-slate-500 font-medium mt-0.5 leading-relaxed whitespace-pre-line">
                {description}
              </p>
            )}
          </div>
          <div className="text-right shrink-0">
            <span className="px-3 py-1 bg-[#FAF6EE] text-[#21463A] text-[10px] font-black uppercase rounded-xl border border-[#C99A3B]/50">
              🎄 Club Sticky
            </span>
          </div>
        </div>

        {/* MAIN PLAYSPACE: GRID + WORD LIST POSITIONING */}
      <div className={`grid gap-4 sm:gap-6 items-start ${
        definitionsPosition === 'bottom'
          ? 'grid-cols-1'
          : definitionsPosition === 'hidden'
          ? 'grid-cols-1'
          : 'grid-cols-1 lg:grid-cols-12'
      }`}>

        {/* LEFT WORD LIST IF POSITION IS 'LEFT' */}
        {definitionsPosition === 'left' && (
          <div className="lg:col-span-4 order-1 lg:order-1">
            {renderWordList}
          </div>
        )}

        {/* WORD SEARCH GRID CONTAINER */}
        <div 
          ref={gridContainerRef}
          onTouchMove={handleTouchMove}
          onTouchEnd={handlePointerUp}
          className={`flex flex-col items-center justify-center select-none p-1.5 xs:p-2.5 sm:p-5 bg-white rounded-xl sm:rounded-3xl border border-slate-200 shadow-inner space-y-2.5 sm:space-y-3.5 w-full max-w-full overflow-hidden ${
            definitionsPosition === 'bottom' || definitionsPosition === 'hidden'
              ? 'w-full order-2'
              : 'order-2 lg:order-1 lg:col-span-8'
          }`}
        >
          {/* LIVE SELECTION BANNER & CANCEL BUTTON */}
          {selectedCells.length > 0 && (
            <div className="w-full max-w-md flex items-center justify-between gap-2 px-2.5 sm:px-3.5 py-1.5 sm:py-2 bg-emerald-50 border-2 border-emerald-300 rounded-xl sm:rounded-2xl animate-fade-in shadow-xs">
              <div className="flex items-center gap-1.5 sm:gap-2 text-xs font-bold text-emerald-950 truncate">
                <span className="text-emerald-700 font-medium shrink-0 text-[11px] sm:text-xs">Mot :</span>
                <span className="font-mono text-xs sm:text-sm tracking-widest bg-white px-2 py-0.5 rounded-lg border border-emerald-300 text-emerald-900 font-black shadow-2xs truncate">
                  {selectedCells.map(c => gridData.grid[c.r]?.[c.c] || '').join('')}
                </span>
                <span className="text-[10px] sm:text-[11px] text-slate-500 font-medium shrink-0">
                  ({selectedCells.length}l)
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {selectedCells.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      const matched = checkSelectionMatch(selectedCells);
                      if (!matched) {
                        triggerInvalidFeedback(selectedCells);
                      }
                    }}
                    className="px-2 py-1 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg sm:rounded-xl transition-all active:scale-95 shadow-2xs flex items-center gap-1 cursor-pointer"
                    title="Valider la sélection"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Valider</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCells([]);
                    dragStartRef.current = null;
                  }}
                  className="px-2 py-1 text-xs font-bold text-slate-600 hover:text-rose-600 bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 rounded-lg sm:rounded-xl transition-colors cursor-pointer flex items-center gap-1 shadow-2xs"
                  title="Annuler la sélection en cours"
                >
                  <span>✕</span>
                  <span className="hidden sm:inline">Effacer</span>
                </button>
              </div>
            </div>
          )}

          <div
            className="grid gap-0.5 xs:gap-1 sm:gap-1.5 p-1 xs:p-1.5 sm:p-2 bg-[#FBFBFB] rounded-xl sm:rounded-2xl border border-slate-200 shadow-2xs touch-none w-full max-w-full justify-items-center"
            style={{
              gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`
            }}
          >
            {grid.map((row, r) =>
              row.map((letter, c) => {
                if (letter === null) {
                  // MASKED CELL (OUT OF SHAPE)
                  return (
                    <div
                      key={`${r}-${c}`}
                      className="w-full aspect-square max-w-[34px] xs:max-w-[38px] sm:max-w-[42px] md:max-w-[46px] opacity-0 pointer-events-none"
                    />
                  );
                }

                if (letter === '') {
                  // CASE INUTILE SANS LETTRE (COLORÉE)
                  const styleInfo = EMPTY_CELL_STYLES[emptyCellColor] || EMPTY_CELL_STYLES.amber;
                  return (
                    <div
                      key={`${r}-${c}`}
                      title={`Case inutile décorative (Ligne ${r + 1}, Col ${c + 1})`}
                      className={`w-full aspect-square max-w-[34px] xs:max-w-[38px] sm:max-w-[42px] md:max-w-[46px] rounded-md xs:rounded-lg sm:rounded-xl border ${styleInfo.bgClass} ${styleInfo.borderClass} flex items-center justify-center pointer-events-none select-none shadow-2xs`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-black/15" />
                    </div>
                  );
                }

                const key = `${r},${c}`;
                const isSelected = selectedSet.has(key);
                const isInvalid = invalidSet.has(key);
                const foundColor = foundCellColorMap.get(key);
                const hiddenWordItem = hiddenWordCells.find(h => h.r === r && h.c === c);
                const isHiddenWordCell = (revealHiddenWord || isWordFoundState) && !!hiddenWordItem;
                const isClueHighlighted = highlightedClueCell?.r === r && highlightedClueCell?.c === c;

                let cellStyle: React.CSSProperties = {};
                let cellClasses = 'bg-white text-slate-800 border border-slate-200 hover:bg-slate-50 shadow-2xs';

                if (isInvalid) {
                  cellClasses = 'bg-rose-500 text-white border-rose-600 font-black shadow-md ring-2 ring-rose-400 animate-pulse scale-95';
                } else if (isSelected) {
                  cellClasses = 'bg-emerald-600 text-white scale-95 shadow-md border-emerald-700 font-black ring-2 ring-emerald-300';
                } else if (foundColor) {
                  cellStyle = { backgroundColor: foundColor };
                  cellClasses = 'text-slate-950 font-black border-transparent shadow-xs';
                } else if (isHiddenWordCell) {
                  cellClasses = 'bg-purple-600 text-white border-2 border-purple-800 font-black shadow-md scale-105 rounded-xl ring-2 ring-purple-300 animate-pulse';
                } else if (isClueHighlighted) {
                  cellClasses = 'bg-amber-400 text-amber-950 border-amber-500 font-black ring-4 ring-amber-300 shadow-md scale-110 animate-pulse z-10';
                }

                return (
                  <button
                    type="button"
                    key={key}
                    data-cell={`${r},${c}`}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      handleCellPointerDown(r, c);
                    }}
                    onPointerEnter={() => handleCellPointerEnter(r, c)}
                    style={cellStyle}
                    className={`w-full aspect-square max-w-[34px] xs:max-w-[38px] sm:max-w-[42px] md:max-w-[46px] relative flex items-center justify-center font-black text-xs xs:text-sm sm:text-base md:text-lg rounded-md xs:rounded-lg sm:rounded-xl cursor-pointer transition-all duration-150 touch-none select-none ${cellClasses} ${
                      letterCase === 'lower' ? 'lowercase' : 'uppercase'
                    }`}
                  >
                    <span className="leading-none pointer-events-none">{letter}</span>
                    {isHiddenWordCell && (
                      <span className="absolute -top-1 -right-1 w-3.5 h-3.5 sm:w-4 sm:h-4 bg-sky-600 text-white rounded-full text-[8px] sm:text-[9px] font-black flex items-center justify-center shadow-xs border border-white">
                        {(hiddenWordItem?.index ?? 0) + 1}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-semibold text-slate-600 bg-purple-50/70 px-4 py-2 rounded-2xl border border-purple-100 shadow-2xs text-center">
            <span className="flex items-center gap-1 text-purple-800 font-black">
              <span>💡</span>
              <span>Astuce :</span>
            </span>
            <span>Glisse pour surligner un mot, ou clique sur sa 1ère puis dernière lettre !</span>
          </div>
        </div>

        {/* RIGHT WORD LIST IF POSITION IS 'RIGHT' (DEFAULT) */}
        {definitionsPosition === 'right' && (
          <div className="lg:col-span-4 order-1 lg:order-2">
            {renderWordList}
          </div>
        )}

        {/* BOTTOM WORD LIST IF POSITION IS 'BOTTOM' */}
        {definitionsPosition === 'bottom' && (
          <div className="w-full">
            {renderWordList}
          </div>
        )}

      </div>

        {/* WATERMARK FOOTER AT BOTTOM */}
        <div className="w-full pt-4 mt-2 border-t border-[#C99A3B]/35 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 font-medium">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#B82E3D] animate-pulse"></span>
            <span className="font-bold text-[#1D3B31]">Club Sticky • {themeTokens.salonShortLabel}</span>
          </div>
          <span className="text-[11px] font-black text-[#21463A] bg-[#EEF6F3] px-3 py-1 rounded-full border border-[#21463A]/20 shadow-2xs">
            {themeTokens.themeEmoji} Créé avec amour • Sticky & Kawaii
          </span>
        </div>
      </div>

      {/* WINNING CELEBRATION BOX */}
      {isFinished && (
        <div className="p-6 bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-50 border-2 border-emerald-300 rounded-3xl text-center space-y-3 shadow-lg animate-fade-in">
          <div className="w-14 h-14 mx-auto rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-md animate-bounce">
            <Trophy className="w-8 h-8" />
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-emerald-950">
            Mots Mêlés complétés avec succès !
          </h3>
          <p className="text-sm font-medium text-emerald-800 max-w-md mx-auto">
            {hiddenWord ? (
              <>
                Bravo ! Tu as trouvé tous les mots de la grille et résolu la solution cachée{' '}
                <span className="font-extrabold text-purple-700 underline decoration-wavy">
                  {hiddenWord}
                </span>{' '}
                en {Math.floor(elapsedSeconds / 60)}m {elapsedSeconds % 60}s !
              </>
            ) : (
              <>
                Félicitations ! Tu as déniché tous les mots de la grille en {Math.floor(elapsedSeconds / 60)}m {elapsedSeconds % 60}s.
              </>
            )}
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={initGrid}
              className="px-5 py-2.5 bg-white hover:bg-stone-50 text-emerald-800 font-bold text-xs rounded-xl border border-emerald-200 shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Rejouer une nouvelle grille</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const timeSpent = Math.max(1, elapsedSeconds);
                const bonus = (isWordFoundState || revealHiddenWord) ? (isWordFoundState ? 5 : 0) : 0;
                const maxScore = gridData.placedWords.length + (hiddenWord ? 5 : 0);
                const score = gridData.placedWords.length + bonus;
                onComplete(score, maxScore, timeSpent);
              }}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer"
            >
              <span>Voir mes résultats & scores</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* IMAGE ZOOM LIGHTBOX MODAL */}
      {zoomedImage && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setZoomedImage(null)}
        >
          <div
            className="relative max-w-2xl max-h-[90vh] bg-white p-3 rounded-2xl shadow-2xl overflow-hidden flex flex-col items-center"
            onClick={e => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomedImage(null)}
              className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/60 hover:bg-black text-white flex items-center justify-center cursor-pointer z-10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={zoomedImage}
              alt="Indice visuel agrandi"
              className="max-h-[80vh] w-auto max-w-full rounded-xl object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>
      )}

      {/* OFFSCREEN PRINTABLE / PNG EXPORT CONTAINER (FORMAT A4 / A5) */}
      <div className="overflow-hidden h-0 w-0 opacity-0 pointer-events-none">
        <div
          ref={offscreenExportRef}
          className={`${
            exportFormat === 'a5'
              ? 'w-[595px] p-5 space-y-4 bg-white text-slate-900 font-sans border border-stone-300'
              : 'w-[800px] p-8 space-y-6 bg-white text-slate-900 font-sans border border-stone-300'
          }`}
          style={{ fontFamily: 'system-ui, -apple-system, sans-serif' }}
        >
          {/* HEADER FICHE */}
          <div className="flex items-center justify-between border-b-2 border-sky-400 pb-3">
            <div className="flex items-center gap-3">
              <div className={`${exportFormat === 'a5' ? 'w-10 h-10 text-xl' : 'w-12 h-12 text-2xl'} rounded-2xl bg-sky-100 text-sky-800 flex items-center justify-center font-bold shadow-xs`}>
                🔍
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-sky-600 uppercase tracking-wider block">Club Sticky</span>
                  <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                    exportFormat === 'a5'
                      ? 'bg-sky-100 text-sky-800 border border-sky-200'
                      : 'bg-stone-100 text-stone-700 border border-stone-200'
                  }`}>
                    {exportFormat === 'a5' ? 'Format A5 (Carnet)' : 'Format A4'}
                  </span>
                </div>
                <h1 className={`${exportFormat === 'a5' ? 'text-xl' : 'text-2xl'} font-black text-slate-900 tracking-tight leading-tight`}>
                  {title || 'Mots Mêlés'}
                </h1>
              </div>
            </div>
            <div className="text-right">
              <span className="text-xs font-bold text-slate-500">
                {gridData?.placedWords.length} mots à retrouver
              </span>
              {description?.trim() && (
                <p className="text-xs font-medium text-slate-600 max-w-[260px] leading-relaxed whitespace-pre-line mt-0.5">
                  {description}
                </p>
              )}
            </div>
          </div>

          {/* GRID DISPLAY */}
          <div className="flex justify-center p-3 bg-stone-50 rounded-2xl border border-stone-200">
            <div
              className="grid gap-1"
              style={{
                gridTemplateColumns: `repeat(${gridData?.size || 10}, ${exportFormat === 'a5' ? '24px' : '30px'})`
              }}
            >
              {gridData?.grid.map((row, rIdx) =>
                row.map((letter, cIdx) => (
                  <div
                    key={`ws-print-${rIdx}-${cIdx}`}
                    className={`${
                      exportFormat === 'a5' ? 'w-6 h-6 text-xs' : 'w-7.5 h-7.5 text-sm'
                    } flex items-center justify-center font-bold bg-white text-slate-900 rounded-md border border-stone-200 shadow-2xs select-none`}
                  >
                    {letter || ''}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* PLACED WORDS LIST */}
          <div className={`${exportFormat === 'a5' ? 'p-3' : 'p-4'} bg-white rounded-2xl border border-stone-200 space-y-2`}>
            <span className="text-xs font-black uppercase text-slate-800 tracking-wider block">
              Mots à chercher :
            </span>
            <div className={`grid ${exportFormat === 'a5' ? 'grid-cols-3 gap-1.5' : 'grid-cols-4 gap-2'} text-center`}>
              {gridData?.placedWords.map((p, idx) => (
                <div
                  key={`ws-word-${idx}`}
                  className={`${exportFormat === 'a5' ? 'py-1 px-2 text-[11px]' : 'py-1.5 px-2.5 text-xs'} bg-slate-50 rounded-lg border border-slate-200 font-extrabold text-slate-800`}
                >
                  {p.originalWord}
                </div>
              ))}
            </div>
          </div>

          {/* WATERMARK FOOTER */}
          <div className="text-center pt-2 border-t border-stone-200 text-[10px] font-semibold text-slate-500">
            Club Sticky • Format {exportFormat.toUpperCase()} ({exportFormat === 'a5' ? '148×210 mm Carnet' : '210×297 mm'}) • Tous droits réservés à Sticky and Kawaii
          </div>
        </div>
      </div>

    </div>
  );
};
