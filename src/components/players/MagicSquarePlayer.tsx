import React, { useState, useEffect, useRef } from 'react';
import { RefreshCw, Lightbulb } from 'lucide-react';
import { PlayerSaveSnapshot } from '../../types';

interface MagicSquarePlayerProps {
  gameData?: any;
  title: string;
  description: string;
  onComplete: (score: number, maxScore: number, timeSpent: number) => void;
  isPaused?: boolean;
  initialSavedState?: Record<string, any> | null;
  onSaveStateChange?: (snapshot: PlayerSaveSnapshot) => void;
}

// 3x3 Magic square with target sum 15 using digits 1..9
// Classical Lo Shu solution:
// [8, 1, 6] -> 15
// [3, 5, 7] -> 15
// [4, 9, 2] -> 15
const DEFAULT_INITIAL = [
  [8, 0, 0],
  [0, 5, 0],
  [4, 0, 2]
];

const TARGET_SUM = 15;

export const MagicSquarePlayer: React.FC<MagicSquarePlayerProps> = ({
  gameData,
  title,
  description,
  onComplete,
  isPaused = false,
  initialSavedState = null,
  onSaveStateChange,
}) => {
  const initialGrid: number[][] = gameData?.initialGrid || DEFAULT_INITIAL;
  const targetSum: number = gameData?.targetSum || TARGET_SUM;

  const [grid, setGrid] = useState<number[][]>(() => {
    if (
      Array.isArray(initialSavedState?.grid) &&
      initialSavedState!.grid.length === initialGrid.length &&
      initialSavedState!.grid.every((row: any, idx: number) => Array.isArray(row) && row.length === initialGrid[idx]?.length)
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

  // Available digits remaining
  const usedDigits = grid.flat().filter(n => n > 0);
  const availableDigits = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(n => !usedDigits.includes(n));

  useEffect(() => {
    if (isCompleted || isPaused) return;
    const timer = window.setInterval(() => setSeconds(s => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [isCompleted, isPaused]);

  // Calculate row sums
  const rowSums = grid.map(r => r.reduce((a, b) => a + b, 0));
  // Calculate col sums
  const colSums = [0, 1, 2].map(c => grid[0][c] + grid[1][c] + grid[2][c]);
  // Diagonals
  const diag1 = grid[0][0] + grid[1][1] + grid[2][2];
  const diag2 = grid[0][2] + grid[1][1] + grid[2][0];

  useEffect(() => {
    // Check if fully filled with no zeroes
    if (grid.flat().includes(0) || isCompleted) return;

    // Check all row, col, and diag sums
    const allRowsValid = rowSums.every(s => s === targetSum);
    const allColsValid = colSums.every(s => s === targetSum);
    const diagsValid = diag1 === targetSum && diag2 === targetSum;

    if (allRowsValid && allColsValid && diagsValid) {
      setIsCompleted(true);
      onComplete(100, 100, seconds);
    }
  }, [grid, rowSums, colSums, diag1, diag2, targetSum, isCompleted, onComplete, seconds]);

  useEffect(() => {
    if (!onSaveStateChange) return;
    let editableCells = 0;
    let filledEditable = 0;
    for (let r = 0; r < initialGrid.length; r++) {
      for (let c = 0; c < (initialGrid[r]?.length || 0); c++) {
        if (initialGrid[r][c] === 0) {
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
  }, [grid, selectedCell, seconds, isCompleted, usedHints, initialGrid, onSaveStateChange]);

  const handleCellClick = (r: number, c: number) => {
    if (initialGrid[r][c] !== 0 || isCompleted || isPaused) return;
    setSelectedCell([r, c]);
  };

  const handlePlaceNumber = (num: number) => {
    if (!selectedCell || isCompleted || isPaused) return;
    const [r, c] = selectedCell;
    if (initialGrid[r][c] !== 0) return;

    const newGrid = grid.map(row => [...row]);
    newGrid[r][c] = num;
    setGrid(newGrid);
    setSelectedCell(null);
  };

  const handleClearCell = () => {
    if (!selectedCell || isCompleted || isPaused) return;
    const [r, c] = selectedCell;
    if (initialGrid[r][c] !== 0) return;

    const newGrid = grid.map(row => [...row]);
    newGrid[r][c] = 0;
    setGrid(newGrid);
  };

  const handleHint = () => {
    // Solution: [8, 1, 6], [3, 5, 7], [4, 9, 2]
    const solution = [[8, 1, 6], [3, 5, 7], [4, 9, 2]];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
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
          <span>✨</span> {title}
        </h2>
        {description?.trim() && (
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1 leading-relaxed whitespace-pre-line">{description}</p>
        )}
      </div>

      {/* Stats bar */}
      <div className="w-full flex items-center justify-between bg-amber-50/80 border border-amber-100 px-4 py-2.5 rounded-2xl mb-6 text-xs sm:text-sm font-bold text-amber-900">
        <div>Somme magique cible : <span className="text-amber-600 font-black">{targetSum}</span></div>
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

      {/* Magic Square Grid with real-time sum badges */}
      <div className="flex flex-col items-center mb-6 select-none">
        {/* Top diagonal clue */}
        <div className="flex justify-between w-full max-w-[280px] sm:max-w-[320px] px-2 mb-1 text-xs font-black">
          <span className={`px-2 py-0.5 rounded-md border ${diag1 === targetSum ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-slate-100 text-slate-500 border-slate-200'}`}>
            ↘ {diag1}
          </span>
          <span className={`px-2 py-0.5 rounded-md border ${diag2 === targetSum ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-slate-100 text-slate-500 border-slate-200'}`}>
            ↙ {diag2}
          </span>
        </div>

        {/* 3x3 cells and right row sum badges */}
        <div className="flex flex-col gap-2">
          {grid.map((row, r) => {
            const rSum = rowSums[r];
            const isRowMatch = rSum === targetSum;
            return (
              <div key={r} className="flex items-center gap-2">
                <div className="grid grid-cols-3 gap-2 bg-amber-900/10 p-2 rounded-2xl border-2 border-amber-200">
                  {row.map((val, c) => {
                    const isFixed = initialGrid[r][c] !== 0;
                    const isSelected = selectedCell?.[0] === r && selectedCell?.[1] === c;

                    return (
                      <button
                        key={c}
                        onClick={() => handleCellClick(r, c)}
                        className={`w-14 h-14 sm:w-16 sm:h-16 rounded-xl font-black text-2xl flex items-center justify-center transition-all cursor-pointer border-2 shadow-2xs ${
                          isSelected
                            ? 'bg-amber-100 text-amber-900 border-amber-400 ring-4 ring-amber-300 scale-105'
                            : isFixed
                            ? 'bg-slate-100 text-slate-700 border-slate-300 cursor-default'
                            : val !== 0
                            ? 'bg-white text-purple-700 border-purple-200 hover:bg-purple-50'
                            : 'bg-white text-transparent border-dashed border-slate-300 hover:border-amber-400'
                        }`}
                      >
                        {val !== 0 ? val : ''}
                      </button>
                    );
                  })}
                </div>

                {/* Row sum indicator */}
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-xs border shadow-2xs ${
                    isRowMatch
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                      : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}
                >
                  ={rSum}
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom column sum indicators */}
        <div className="grid grid-cols-3 gap-2 w-full max-w-[200px] sm:max-w-[230px] mt-2">
          {colSums.map((cSum, c) => (
            <div
              key={c}
              className={`h-8 rounded-xl flex items-center justify-center font-black text-xs border shadow-2xs ${
                cSum === targetSum
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              ={cSum}
            </div>
          ))}
        </div>
      </div>

      {/* Available Digits Picker */}
      <div className="w-full flex flex-col items-center gap-2 max-w-sm mb-2">
        <div className="text-xs font-bold text-slate-500">
          {selectedCell ? (
            <span>Placer un chiffre dans la case sélectionnée :</span>
          ) : (
            <span>Touche d'abord une case vide à remplir :</span>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {availableDigits.map(num => (
            <button
              key={num}
              onClick={() => handlePlaceNumber(num)}
              className="w-10 h-10 bg-purple-500 hover:bg-purple-600 active:scale-95 text-white font-black text-base rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-center"
            >
              {num}
            </button>
          ))}
          {selectedCell && grid[selectedCell[0]][selectedCell[1]] !== 0 && (
            <button
              onClick={handleClearCell}
              className="px-3 h-10 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl font-bold text-xs shadow-2xs cursor-pointer"
            >
              Effacer
            </button>
          )}
        </div>
      </div>

      {isCompleted && (
        <div className="w-full bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-5 text-center space-y-2 animate-fade-in shadow-xs mt-4">
          <div className="text-3xl">🌟</div>
          <h3 className="text-xl font-black text-emerald-800">Carré Magique Parfait !</h3>
          <p className="text-xs sm:text-sm text-emerald-700 font-medium">
            Toutes les lignes, colonnes et diagonales totalisent exactement 15.
          </p>
        </div>
      )}
    </div>
  );
};
