import React, { useState, useEffect, useRef } from 'react';
import { RefreshCw, Lightbulb } from 'lucide-react';
import { PlayerSaveSnapshot } from '../../types';

interface FutoshikiPlayerProps {
  gameData?: any;
  title: string;
  description: string;
  onComplete: (score: number, maxScore: number, timeSpent: number) => void;
  isPaused?: boolean;
  initialSavedState?: Record<string, any> | null;
  onSaveStateChange?: (snapshot: PlayerSaveSnapshot) => void;
}

// 4x4 Default Futoshiki
// Solution:
// [2, 1, 4, 3]  (2 > 1)
// [4, 3, 2, 1]  (4 > 3, 2 > 1)
// [1, 2, 3, 4]  (1 < 2, 3 < 4)
// [3, 4, 1, 2]  (3 < 4)
const DEFAULT_INITIAL_4X4 = [
  [0, 0, 4, 0],
  [0, 0, 0, 1],
  [0, 2, 0, 0],
  [0, 0, 0, 0]
];

const DEFAULT_SOLUTION_4X4 = [
  [2, 1, 4, 3],
  [4, 3, 2, 1],
  [1, 2, 3, 4],
  [3, 4, 1, 2]
];

// Horizontal inequalities between (r, c) and (r, c+1): '>' or '<' or null
const HORIZONTAL_INEQUALITIES = [
  ['>', null, null],
  ['>', null, '>'],
  ['<', null, '<'],
  ['<', null, null]
];

// Vertical inequalities between (r, c) and (r+1, c): 'v' (greater below) or '^' (greater above) or null
const VERTICAL_INEQUALITIES = [
  ['v', 'v', '^', '^'],
  ['^', '^', 'v', 'v'],
  ['v', 'v', '^', '^']
];

export const FutoshikiPlayer: React.FC<FutoshikiPlayerProps> = ({
  gameData,
  title,
  description,
  onComplete,
  isPaused = false,
  initialSavedState = null,
  onSaveStateChange,
}) => {
  const initialGrid: number[][] = gameData?.initialGrid || gameData?.grid || DEFAULT_INITIAL_4X4;
  const solution: number[][] = gameData?.solution || DEFAULT_SOLUTION_4X4;
  const hSigns: (string | null)[][] = gameData?.hSigns || gameData?.horizontalInequalities || HORIZONTAL_INEQUALITIES;
  const vSigns: (string | null)[][] = gameData?.vSigns || gameData?.verticalInequalities || VERTICAL_INEQUALITIES;
  const size = solution.length;

  const [grid, setGrid] = useState<number[][]>(() => {
    if (
      Array.isArray(initialSavedState?.grid) &&
      initialSavedState!.grid.length === size &&
      initialSavedState!.grid.every((row: any) => Array.isArray(row) && row.length === size)
    ) {
      return initialSavedState!.grid.map((row: number[]) => [...row]);
    }
    return initialGrid.map(row => [...row]);
  });
  const [selectedCell, setSelectedCell] = useState<[number, number] | null>(() =>
    Array.isArray(initialSavedState?.selectedCell) && initialSavedState!.selectedCell.length === 2
      ? [initialSavedState!.selectedCell[0], initialSavedState!.selectedCell[1]]
      : null
  );
  const [seconds, setSeconds] = useState<number>(() =>
    typeof initialSavedState?.seconds === 'number' ? initialSavedState.seconds : 0
  );
  const [isCompleted, setIsCompleted] = useState<boolean>(() =>
    Boolean(initialSavedState?.isCompleted)
  );
  const [usedHints, setUsedHints] = useState<number>(() =>
    typeof initialSavedState?.usedHints === 'number' ? initialSavedState.usedHints : 0
  );
  const [hintMessage, setHintMessage] = useState<string | null>(null);
  const hintTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (isCompleted || isPaused) return;
    const timer = window.setInterval(() => setSeconds(s => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [isCompleted, isPaused]);

  // Check victory
  useEffect(() => {
    if (isCompleted) return;
    let filledAndCorrect = true;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (grid[r][c] === 0 || grid[r][c] !== solution[r][c]) {
          filledAndCorrect = false;
        }
      }
    }

    if (filledAndCorrect) {
      setIsCompleted(true);
      onComplete(100, 100, seconds);
    }
  }, [grid, solution, isCompleted, onComplete, seconds, size]);

  useEffect(() => {
    if (!onSaveStateChange) return;
    let editableCells = 0;
    let filledEditable = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (initialGrid[r]?.[c] === 0) {
          editableCells++;
          if (grid[r]?.[c] !== 0) filledEditable++;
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
      usedHints,
      gameState: {
        grid,
        selectedCell,
        seconds,
        isCompleted,
        usedHints,
      },
    });
  }, [grid, selectedCell, seconds, isCompleted, usedHints, initialGrid, size, onSaveStateChange]);

  const handleCellClick = (r: number, c: number) => {
    if (initialGrid[r][c] !== 0 || isCompleted || isPaused) return;
    setSelectedCell([r, c]);
  };

  const handleInputNumber = (num: number) => {
    if (!selectedCell || isCompleted || isPaused) return;
    const [r, c] = selectedCell;
    if (initialGrid[r][c] !== 0) return;

    const newGrid = grid.map(row => [...row]);
    newGrid[r][c] = num;
    setGrid(newGrid);
  };

  const handleHint = () => {
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (initialGrid[r][c] === 0 && grid[r][c] !== solution[r][c]) {
          const newGrid = grid.map(row => [...row]);
          newGrid[r][c] = solution[r][c];
          setGrid(newGrid);
          setUsedHints(prev => prev + 1);
          setHintMessage(`Indice : la case [${r + 1}, ${c + 1}] vaut ${solution[r][c]} !`);
          if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
          hintTimerRef.current = window.setTimeout(() => setHintMessage(null), 3000);
          return;
        }
      }
    }
  };

  const handleReset = () => {
    setGrid(initialGrid.map(row => [...row]));
    setSelectedCell(null);
    setSeconds(0);
    setUsedHints(0);
    setIsCompleted(false);
  };

  return (
    <div className="w-full max-w-2xl mx-auto bg-white rounded-3xl p-6 sm:p-8 shadow-md border border-slate-100 flex flex-col items-center">
      {/* Title */}
      <div className="text-center mb-4">
        <h2 className="text-base sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-snug flex items-center justify-center gap-2">
          <span>⚖️</span> {title}
        </h2>
        {description?.trim() && (
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1 leading-relaxed whitespace-pre-line">{description}</p>
        )}
      </div>

      {/* Rules banner */}
      <div className="w-full bg-amber-50/70 border border-amber-200 p-3 rounded-2xl mb-4 text-[11px] text-amber-900 space-y-0.5">
        <span className="font-bold">Règle :</span> Remplis la grille avec les chiffres 1 à {size} sans répétition par ligne/colonne, en respectant les signes plus grand (&gt;) et plus petit (&lt;).
      </div>

      {/* Stats bar */}
      <div className="w-full flex items-center justify-between bg-purple-50/80 border border-purple-100 px-4 py-2.5 rounded-2xl mb-6 text-xs sm:text-sm font-bold text-purple-900">
        <div>Chiffres : <span className="text-purple-600 font-black">1 à {size}</span></div>
        <div>Temps : <span className="text-emerald-600 font-black">{seconds}s</span></div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={handleHint}
            className="px-2.5 py-1 bg-white hover:bg-amber-50 text-amber-600 border border-amber-200 rounded-xl font-bold flex items-center gap-1 text-xs cursor-pointer shadow-2xs"
          >
            <Lightbulb className="w-3.5 h-3.5" /> Indice
          </button>
          <button
            onClick={handleReset}
            className="p-1.5 bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 rounded-xl font-bold flex items-center text-xs cursor-pointer shadow-2xs"
            title="Recommencer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {hintMessage && (
        <div className="mb-4 text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-xl animate-fade-in">
          {hintMessage}
        </div>
      )}

      {/* Futoshiki Grid with inequality symbols */}
      <div className="flex flex-col items-center mb-6 select-none bg-slate-50 p-4 rounded-3xl border border-slate-200 shadow-inner">
        {Array.from({ length: size }).map((_, r) => (
          <React.Fragment key={r}>
            {/* Row of cells and horizontal inequality signs */}
            <div className="flex items-center">
              {Array.from({ length: size }).map((_, c) => {
                const val = grid[r][c];
                const isFixed = initialGrid[r][c] !== 0;
                const isSelected = selectedCell?.[0] === r && selectedCell?.[1] === c;
                const hSign = c < size - 1 ? hSigns[r]?.[c] : null;

                return (
                  <React.Fragment key={c}>
                    <button
                      onClick={() => handleCellClick(r, c)}
                      className={`w-12 h-12 sm:w-14 sm:h-14 rounded-xl font-black text-xl flex items-center justify-center transition-all cursor-pointer border-2 shadow-2xs ${
                        isSelected
                          ? 'bg-purple-100 text-purple-900 border-purple-400 ring-4 ring-purple-300 scale-105 z-10'
                          : isFixed
                          ? 'bg-slate-200 text-slate-800 border-slate-300 cursor-default'
                          : val !== 0
                          ? 'bg-white text-purple-700 border-purple-200'
                          : 'bg-white text-transparent border-slate-300 hover:border-purple-300'
                      }`}
                    >
                      {val !== 0 ? val : ''}
                    </button>

                    {/* Horizontal sign */}
                    {c < size - 1 && (
                      <div className="w-5 sm:w-7 flex items-center justify-center font-black text-slate-600 text-sm sm:text-base">
                        {hSign || ''}
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>

            {/* Vertical inequality signs between rows */}
            {r < size - 1 && (
              <div className="flex items-center my-1">
                {Array.from({ length: size }).map((_, c) => {
                  const vSign = vSigns[r]?.[c];
                  return (
                    <React.Fragment key={c}>
                      <div className="w-12 sm:w-14 flex items-center justify-center font-black text-slate-600 text-xs sm:text-sm">
                        {vSign === 'v' ? '∨' : vSign === '^' ? '∧' : ''}
                      </div>
                      {c < size - 1 && <div className="w-5 sm:w-7" />}
                    </React.Fragment>
                  );
                })}
              </div>
            )}
          </React.Fragment>
        ))}
      </div>

      {/* Input keyboard 1 to N */}
      <div className="flex items-center gap-2 max-w-sm mb-2">
        {Array.from({ length: size }, (_, i) => i + 1).map(num => (
          <button
            key={num}
            onClick={() => handleInputNumber(num)}
            className="w-11 h-11 sm:w-12 sm:h-12 bg-purple-500 hover:bg-purple-600 active:scale-95 text-white font-black text-lg rounded-2xl shadow-xs transition-all cursor-pointer flex items-center justify-center"
          >
            {num}
          </button>
        ))}
        <button
          onClick={() => handleInputNumber(0)}
          className="px-3 h-11 sm:h-12 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-2xl shadow-2xs cursor-pointer"
        >
          Effacer
        </button>
      </div>

      {isCompleted && (
        <div className="w-full bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-5 text-center space-y-2 animate-fade-in shadow-xs mt-4">
          <div className="text-3xl">🏆</div>
          <h3 className="text-xl font-black text-emerald-800">Grille Futoshiki Validée !</h3>
          <p className="text-xs sm:text-sm text-emerald-700 font-medium">
            Toutes les inégalités et contraintes latines sont respectées en {seconds}s.
          </p>
        </div>
      )}
    </div>
  );
};
