import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Trophy, RotateCcw, Clock, Sparkles, Check, Lightbulb, AlertTriangle, Sun, Moon } from 'lucide-react';
import { PlayerSaveSnapshot } from '../../types';

interface TakuzuPlayerProps {
  gameData: {
    gridSize?: number;
    initialGrid?: (number | null)[][];
    solution?: number[][];
    theme?: 'numbers' | 'symbols'; // 'numbers' (0/1) or 'symbols' (☀️/🌙)
  } | any;
  onComplete: (score: number, maxScore: number, timeSpent: number, extraStats?: { moves?: number }) => void;
  title: string;
  description: string;
  isPaused?: boolean;
  initialSavedState?: Record<string, any> | null;
  onSaveStateChange?: (snapshot: PlayerSaveSnapshot) => void;
}

// Default 6x6 Takuzu with unique solution
const DEFAULT_TAKUZU_INITIAL: (number | null)[][] = [
  [null, 0, null, null, 1, null],
  [null, null, 1, null, 1, null],
  [1, null, null, 0, null, 0],
  [null, 1, null, null, null, null],
  [0, null, 0, null, 1, null],
  [null, null, null, 1, null, 1]
];

const DEFAULT_TAKUZU_SOLUTION: number[][] = [
  [1, 0, 0, 1, 1, 0],
  [0, 0, 1, 0, 1, 1],
  [1, 1, 0, 0, 0, 1],
  [0, 1, 1, 0, 0, 1],
  [0, 1, 0, 1, 1, 0],
  [1, 0, 1, 1, 0, 0]
];

export const TakuzuPlayer: React.FC<TakuzuPlayerProps> = ({
  gameData,
  onComplete,
  title,
  description,
  isPaused = false,
  initialSavedState = null,
  onSaveStateChange,
}) => {
  const initialGrid = useMemo<(number | null)[][]>(() => {
    if (gameData?.initialGrid && Array.isArray(gameData.initialGrid) && gameData.initialGrid.length > 0) {
      return gameData.initialGrid;
    }
    return DEFAULT_TAKUZU_INITIAL;
  }, [gameData]);

  const solution = useMemo<number[][]>(() => {
    if (gameData?.solution && Array.isArray(gameData.solution) && gameData.solution.length > 0) {
      return gameData.solution;
    }
    return DEFAULT_TAKUZU_SOLUTION;
  }, [gameData]);

  const size = initialGrid.length;
  const half = Math.floor(size / 2);

  const [useSymbols, setUseSymbols] = useState<boolean>(() =>
    typeof initialSavedState?.useSymbols === 'boolean'
      ? initialSavedState.useSymbols
      : gameData?.theme === 'symbols'
  );
  const [grid, setGrid] = useState<(number | null)[][]>(() => {
    if (
      Array.isArray(initialSavedState?.grid) &&
      initialSavedState!.grid.length === size &&
      initialSavedState!.grid.every((row: any) => Array.isArray(row) && row.length === size)
    ) {
      return initialSavedState!.grid.map((row: (number | null)[]) => [...row]);
    }
    return initialGrid.map(row => [...row]);
  });

  const [moves, setMoves] = useState<number>(() =>
    typeof initialSavedState?.moves === 'number' ? initialSavedState.moves : 0
  );
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(() =>
    typeof initialSavedState?.elapsedSeconds === 'number' ? initialSavedState.elapsedSeconds : 0
  );
  const [isCompleted, setIsCompleted] = useState<boolean>(() =>
    Boolean(initialSavedState?.isCompleted)
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [hintsRemaining, setHintsRemaining] = useState<number>(() =>
    typeof initialSavedState?.hintsRemaining === 'number' ? initialSavedState.hintsRemaining : 3
  );

  // Timer
  useEffect(() => {
    if (isCompleted || isPaused) return;
    const interval = window.setInterval(() => {
      setElapsedSeconds(prev => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isCompleted, isPaused]);

  useEffect(() => {
    if (!onSaveStateChange) return;
    let editableCells = 0;
    let filledEditable = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (initialGrid[r]?.[c] === null) {
          editableCells++;
          if (grid[r]?.[c] !== null) filledEditable++;
        }
      }
    }
    const progressPercent = isCompleted
      ? 100
      : editableCells > 0
        ? Math.min(99, Math.round((filledEditable / editableCells) * 100))
        : 0;

    onSaveStateChange({
      progressPercent,
      enteredResponses: grid,
      usedHints: Math.max(0, 3 - hintsRemaining),
      gameState: {
        useSymbols,
        grid,
        moves,
        elapsedSeconds,
        isCompleted,
        hintsRemaining,
      },
    });
  }, [useSymbols, grid, moves, elapsedSeconds, isCompleted, hintsRemaining, initialGrid, size, onSaveStateChange]);

  // Validation function
  const validateGrid = useCallback((currentGrid: (number | null)[][]): { valid: boolean; error?: string } => {
    // 1. Check no 3 in a row
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size - 2; c++) {
        const v = currentGrid[r][c];
        if (v !== null && v === currentGrid[r][c + 1] && v === currentGrid[r][c + 2]) {
          return { valid: false, error: `Trop de chiffres identiques consécutifs à la ligne ${r + 1} !` };
        }
      }
    }

    // Check no 3 in a col
    for (let c = 0; c < size; c++) {
      for (let r = 0; r < size - 2; r++) {
        const v = currentGrid[r][c];
        if (v !== null && v === currentGrid[r + 1][c] && v === currentGrid[r + 2][c]) {
          return { valid: false, error: `Trop de chiffres identiques consécutifs à la colonne ${c + 1} !` };
        }
      }
    }

    // 2. Check counts if filled
    let isFull = true;
    for (let r = 0; r < size; r++) {
      let zeros = 0;
      let ones = 0;
      for (let c = 0; c < size; c++) {
        const v = currentGrid[r][c];
        if (v === null) isFull = false;
        else if (v === 0) zeros++;
        else if (v === 1) ones++;
      }
      if (zeros > half || ones > half) {
        return { valid: false, error: `La ligne ${r + 1} dépasse le nombre maximal de 0 ou 1 (${half}) !` };
      }
    }

    for (let c = 0; c < size; c++) {
      let zeros = 0;
      let ones = 0;
      for (let r = 0; r < size; r++) {
        const v = currentGrid[r][c];
        if (v === 0) zeros++;
        else if (v === 1) ones++;
      }
      if (zeros > half || ones > half) {
        return { valid: false, error: `La colonne ${c + 1} dépasse le nombre maximal de 0 ou 1 (${half}) !` };
      }
    }

    // 3. If full, check uniqueness and match solution
    if (isFull) {
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (currentGrid[r][c] !== solution[r][c]) {
            return { valid: false, error: "Certaines cases ne correspondent pas à la solution unique !" };
          }
        }
      }
      return { valid: true };
    }

    return { valid: false };
  }, [size, half, solution]);

  const handleCellClick = (r: number, c: number) => {
    if (isCompleted || isPaused) return;
    if (initialGrid[r][c] !== null) return; // Clue cell locked

    setErrorMessage(null);
    setMoves(prev => prev + 1);

    const newGrid = grid.map(row => [...row]);
    const current = newGrid[r][c];
    // Cycle: null -> 0 -> 1 -> null
    if (current === null) newGrid[r][c] = 0;
    else if (current === 0) newGrid[r][c] = 1;
    else newGrid[r][c] = null;

    setGrid(newGrid);

    // Check if finished
    const res = validateGrid(newGrid);
    if (res.valid) {
      setIsCompleted(true);
      onComplete(100, 100, elapsedSeconds, { moves: moves + 1 });
    }
  };

  const handleCheck = () => {
    const res = validateGrid(grid);
    if (res.valid) {
      setIsCompleted(true);
      onComplete(100, 100, elapsedSeconds, { moves });
    } else if (res.error) {
      setErrorMessage(res.error);
    } else {
      setErrorMessage("La grille n'est pas encore complète ou comporte des erreurs. Continue !");
    }
  };

  const handleHint = () => {
    if (hintsRemaining <= 0 || isCompleted) return;
    // Find first empty or wrong cell
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (grid[r][c] !== solution[r][c]) {
          const newGrid = grid.map(row => [...row]);
          newGrid[r][c] = solution[r][c];
          setGrid(newGrid);
          setHintsRemaining(prev => prev - 1);
          setErrorMessage(null);
          const res = validateGrid(newGrid);
          if (res.valid) {
            setIsCompleted(true);
            onComplete(90, 100, elapsedSeconds, { moves });
          }
          return;
        }
      }
    }
  };

  const handleReset = () => {
    setGrid(initialGrid.map(row => [...row]));
    setMoves(0);
    setIsCompleted(false);
    setErrorMessage(null);
  };

  const renderValue = (val: number | null) => {
    if (val === null) return '';
    if (useSymbols) {
      return val === 0 ? '☀️' : '🌙';
    }
    return val;
  };

  return (
    <div className="w-full max-w-xl mx-auto bg-white rounded-3xl p-4 sm:p-6 shadow-sm border border-[#FFE3E8] space-y-5">
      {/* HEADER */}
      <div className="text-center space-y-1">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-sky-50 text-sky-700 rounded-full text-xs font-black">
          <Sparkles className="w-3.5 h-3.5" /> Takuzu & Binero
        </div>
        <h2 className="text-base sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-snug">{title}</h2>
        <p className="text-xs sm:text-sm text-slate-500 leading-relaxed whitespace-pre-line">{description?.trim() || `Remplis la grille avec autant de 0 que de 1 (ou ☀️ et 🌙), sans 3 identiques consécutifs !`}</p>
      </div>

      {/* STATS & THEME TOGGLE */}
      <div className="flex items-center justify-between gap-2 p-3 bg-slate-50 rounded-2xl border border-slate-200">
        <div className="flex items-center gap-3 text-xs font-bold text-slate-600">
          <span className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-sky-500" />
            {Math.floor(elapsedSeconds / 60)}m {elapsedSeconds % 60}s
          </span>
          <span>•</span>
          <span>{moves} coups</span>
        </div>

        <button
          type="button"
          onClick={() => setUseSymbols(!useSymbols)}
          className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-100 rounded-xl text-xs font-black text-slate-700 flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
        >
          {useSymbols ? <Sun className="w-3.5 h-3.5 text-amber-500" /> : <Moon className="w-3.5 h-3.5 text-indigo-500" />}
          {useSymbols ? 'Mode Chiffres (0/1)' : 'Mode Symboles (☀️/🌙)'}
        </button>
      </div>

      {/* ERROR MESSAGE IF ANY */}
      {errorMessage && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl text-xs font-bold flex items-center gap-2 animate-fade-in">
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* GRID */}
      <div className="flex justify-center select-none py-2">
        <div className="inline-block bg-slate-200 p-2.5 rounded-3xl border-2 border-slate-300 shadow-inner">
          <div 
            className="grid gap-1.5"
            style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
          >
            {grid.map((row, r) => 
              row.map((val, c) => {
                const isInitial = initialGrid[r][c] !== null;

                return (
                  <button
                    key={`takuzu-${r}-${c}`}
                    type="button"
                    onClick={() => handleCellClick(r, c)}
                    disabled={isInitial || isCompleted}
                    className={`w-11 h-11 sm:w-13 sm:h-13 rounded-2xl font-black text-base sm:text-lg flex items-center justify-center transition-all shadow-xs cursor-pointer ${
                      isInitial
                        ? 'bg-slate-800 text-white font-extrabold cursor-not-allowed shadow-none'
                        : val === null
                        ? 'bg-white hover:bg-sky-50 text-slate-400 border border-slate-300'
                        : val === 0
                        ? 'bg-sky-500 text-white border-2 border-sky-600 scale-100'
                        : 'bg-pink-500 text-white border-2 border-pink-600 scale-100'
                    }`}
                  >
                    {renderValue(val)}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* HELPFUL RULES RECAP */}
      <div className="p-3 bg-[#F8FBFC] rounded-2xl border border-sky-100 text-[11px] text-slate-600 space-y-1">
        <p className="font-extrabold text-sky-900">Règles du Takuzu :</p>
        <ul className="list-disc list-inside space-y-0.5 text-slate-500">
          <li>Exactement {half} zéros et {half} uns par ligne et colonne.</li>
          <li>Pas plus de 2 chiffres identiques à la suite (interdit : 000 ou 111).</li>
          <li>Chaque ligne et colonne est unique.</li>
        </ul>
      </div>

      {/* CONTROLS */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
        <button
          type="button"
          onClick={handleCheck}
          disabled={isCompleted}
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
        >
          <Check className="w-4 h-4" /> Vérifier
        </button>

        <button
          type="button"
          onClick={handleHint}
          disabled={hintsRemaining <= 0 || isCompleted}
          className="px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-40 cursor-pointer"
        >
          <Lightbulb className="w-3.5 h-3.5" /> Indice ({hintsRemaining})
        </button>

        <button
          type="button"
          onClick={handleReset}
          className="px-3 py-2 bg-stone-100 hover:bg-stone-200 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Réinitialiser
        </button>
      </div>

      {/* VICTORY OVERLAY */}
      {isCompleted && (
        <div className="p-5 bg-gradient-to-br from-emerald-50 via-teal-50 to-sky-50 border-2 border-emerald-200 rounded-3xl text-center space-y-3 animate-fade-in shadow-md">
          <Trophy className="w-10 h-10 text-emerald-600 mx-auto animate-bounce" />
          <h3 className="text-lg font-black text-emerald-900">Fantastique ! Takuzu Résolu !</h3>
          <p className="text-xs font-bold text-emerald-700">Toutes les règles logiques ont été respectées à la perfection !</p>
          <p className="text-[11px] text-slate-600">
            Terminé en {moves} coups et {elapsedSeconds} secondes.
          </p>
        </div>
      )}
    </div>
  );
};
