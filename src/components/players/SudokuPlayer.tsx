import React, { useState, useEffect, useRef } from 'react';
import { RotateCcw, Lightbulb } from 'lucide-react';
import { PlayerSaveSnapshot } from '../../types';

interface SudokuPlayerProps {
  gameData?: any;
  title: string;
  description: string;
  onComplete: (score: number, maxScore: number, timeSpent: number, extraStats?: { errors?: number }) => void;
  isPaused?: boolean;
  initialSavedState?: Record<string, any> | null;
  onSaveStateChange?: (snapshot: PlayerSaveSnapshot) => void;
}

// Default 4x4 or 6x6 friendly Sudoku (perfect for kawaii gazette theme, customizable up to 9x9)
const DEFAULT_4X4_INITIAL = [
  [1, 0, 0, 4],
  [0, 4, 1, 0],
  [0, 1, 4, 0],
  [4, 0, 0, 1]
];

const DEFAULT_4X4_SOLUTION = [
  [1, 2, 3, 4],
  [3, 4, 1, 2],
  [2, 1, 4, 3],
  [4, 3, 2, 1]
];

export const SudokuPlayer: React.FC<SudokuPlayerProps> = ({
  gameData,
  title,
  description,
  onComplete,
  isPaused = false,
  initialSavedState = null,
  onSaveStateChange,
}) => {
  const initialGrid: number[][] = gameData?.initialGrid || gameData?.grid || DEFAULT_4X4_INITIAL;
  const solution: number[][] = gameData?.solution || DEFAULT_4X4_SOLUTION;
  const size = solution.length; // usually 4 or 9
  const boxSize = size === 4 ? 2 : 3;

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
  const [errors, setErrors] = useState<number>(() =>
    typeof initialSavedState?.errors === 'number' ? initialSavedState.errors : 0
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
    const interval = window.setInterval(() => setSeconds(s => s + 1), 1000);
    return () => window.clearInterval(interval);
  }, [isCompleted, isPaused]);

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
        errors,
        seconds,
        isCompleted,
        usedHints,
      },
    });
  }, [grid, selectedCell, errors, seconds, isCompleted, usedHints, initialGrid, size, onSaveStateChange]);

  const handleSelect = (r: number, c: number) => {
    if (initialGrid[r][c] !== 0) return; // cannot edit fixed clues
    setSelectedCell([r, c]);
  };

  const handleInputNumber = (num: number) => {
    if (!selectedCell || isCompleted || isPaused) return;
    const [r, c] = selectedCell;
    if (initialGrid[r][c] !== 0) return;

    const newGrid = grid.map(row => [...row]);
    newGrid[r][c] = num;
    setGrid(newGrid);

    let nextErrors = errors;
    if (num !== 0 && solution[r][c] !== num) {
      nextErrors = errors + 1;
      setErrors(nextErrors);
    }

    let isAllFilled = true;
    let isAllCorrect = true;
    for (let i = 0; i < size; i++) {
      for (let j = 0; j < size; j++) {
        if (newGrid[i][j] === 0) isAllFilled = false;
        if (newGrid[i][j] !== solution[i][j]) isAllCorrect = false;
      }
    }

    if (isAllFilled && isAllCorrect) {
      setIsCompleted(true);
      onComplete(0, 0, seconds, { errors: nextErrors });
    }
  };

  const handleHint = () => {
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    if (!selectedCell) {
      setHintMessage("Touche d’abord une case vide !");
      hintTimerRef.current = window.setTimeout(() => setHintMessage(null), 2500);
      return;
    }
    const [r, c] = selectedCell;
    if (initialGrid[r][c] !== 0) return;
    setUsedHints(prev => prev + 1);
    handleInputNumber(solution[r][c]);
    setHintMessage(`Indice : la case [${r + 1}, ${c + 1}] vaut ${solution[r][c]} !`);
    hintTimerRef.current = window.setTimeout(() => setHintMessage(null), 3000);
  };

  const handleReset = () => {
    setGrid(initialGrid.map(row => [...row]));
    setSelectedCell(null);
    setErrors(0);
    setSeconds(0);
    setUsedHints(0);
    setIsCompleted(false);
  };

  return (
    <div className="w-full max-w-2xl mx-auto bg-white rounded-3xl p-6 sm:p-8 shadow-md border border-slate-100 flex flex-col items-center">
      {/* Title */}
      <div className="text-center mb-4">
        <h2 className="text-base sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-snug flex items-center justify-center gap-2">
          <span>🔢</span> {title}
        </h2>
        {description?.trim() && (
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1 leading-relaxed whitespace-pre-line">{description}</p>
        )}
      </div>

      {/* Stats bar */}
      <div className="w-full flex items-center justify-between bg-purple-50/80 border border-purple-100 px-4 py-2.5 rounded-2xl mb-6 text-xs sm:text-sm font-bold text-purple-900">
        <div>Temps : <span className="text-purple-600 font-black">{seconds}s</span></div>
        <div>Erreurs : <span className="text-rose-600 font-black">{errors}</span></div>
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
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {hintMessage && (
        <div className="mb-4 text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-xl animate-fade-in">
          {hintMessage}
        </div>
      )}

      {/* Sudoku Grid */}
      <div 
        className="grid gap-1 bg-slate-800 p-2 rounded-2xl shadow-lg border-2 border-slate-800 select-none mb-6"
        style={{
          gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`
        }}
      >
        {grid.map((row, r) =>
          row.map((val, c) => {
            const isFixed = initialGrid[r][c] !== 0;
            const isSelected = selectedCell?.[0] === r && selectedCell?.[1] === c;
            const isError = val !== 0 && val !== solution[r][c];

            // Border styling to emphasize boxes
            const isBoxBorderRight = (c + 1) % boxSize === 0 && c !== size - 1;
            const isBoxBorderBottom = (r + 1) % boxSize === 0 && r !== size - 1;

            return (
              <button
                key={`${r}-${c}`}
                onClick={() => handleSelect(r, c)}
                className={`w-12 h-12 sm:w-14 sm:h-14 flex items-center justify-center font-black text-lg sm:text-xl rounded-xl transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-purple-200 text-purple-900 ring-4 ring-purple-400 scale-105 z-10 shadow-md'
                    : isFixed
                    ? 'bg-slate-100 text-slate-800 font-extrabold cursor-default'
                    : val !== 0
                    ? isError
                      ? 'bg-rose-100 text-rose-600 border border-rose-300'
                      : 'bg-white text-purple-700 hover:bg-purple-50'
                    : 'bg-white text-transparent hover:bg-purple-50/60'
                } ${isBoxBorderRight ? 'mr-1' : ''} ${isBoxBorderBottom ? 'mb-1' : ''}`}
              >
                {val !== 0 ? val : ''}
              </button>
            );
          })
        )}
      </div>

      {/* Number Pad */}
      <div className="flex flex-wrap items-center justify-center gap-2 max-w-sm mb-4">
        {Array.from({ length: size }, (_, i) => i + 1).map(num => (
          <button
            key={num}
            onClick={() => handleInputNumber(num)}
            className="w-11 h-11 sm:w-12 sm:h-12 bg-purple-500 hover:bg-purple-600 text-white font-black text-lg rounded-2xl shadow-xs active:scale-95 transition-all cursor-pointer flex items-center justify-center"
          >
            {num}
          </button>
        ))}
        <button
          onClick={() => handleInputNumber(0)}
          className="px-4 h-11 sm:h-12 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs sm:text-sm rounded-2xl shadow-2xs transition-all cursor-pointer flex items-center justify-center"
        >
          Effacer
        </button>
      </div>

      {isCompleted && (
        <div className="w-full bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-5 text-center space-y-3 animate-fade-in shadow-xs mt-2">
          <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto text-2xl">
            🏆
          </div>
          <h3 className="text-xl font-black text-emerald-800">Bravo ! Sudoku complété !</h3>
          <p className="text-xs sm:text-sm text-emerald-700 font-medium">
            Résolu en {seconds} secondes avec {errors} erreur{errors > 1 ? 's' : ''}.
          </p>
        </div>
      )}
    </div>
  );
};
