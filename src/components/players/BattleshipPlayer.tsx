import React, { useState, useEffect, useRef } from 'react';
import { RefreshCw, Lightbulb } from 'lucide-react';
import { PlayerSaveSnapshot } from '../../types';

interface BattleshipPlayerProps {
  gameData?: any;
  title: string;
  description: string;
  onComplete: (score: number, maxScore: number, timeSpent: number) => void;
  isPaused?: boolean;
  initialSavedState?: Record<string, any> | null;
  onSaveStateChange?: (snapshot: PlayerSaveSnapshot) => void;
}

// 6x6 Default Solitaire Battleship board
// Ships: 1x 3-cell Cruiser, 1x 2-cell Destroyer, 2x 1-cell Submarines = 7 ship segments total
const DEFAULT_SOLUTION_6X6 = [
  [0, 1, 1, 1, 0, 0], // row 0: 3
  [0, 0, 0, 0, 0, 0], // row 1: 0
  [1, 0, 0, 0, 1, 0], // row 2: 2
  [1, 0, 0, 0, 0, 0], // row 3: 1
  [0, 0, 1, 0, 0, 0], // row 4: 1
  [0, 0, 0, 0, 0, 0]  // row 5: 0
];

const ROW_COUNTS_6X6 = [3, 0, 2, 1, 1, 0];
const COL_COUNTS_6X6 = [2, 1, 2, 1, 1, 0];

export const BattleshipPlayer: React.FC<BattleshipPlayerProps> = ({
  gameData,
  title,
  description,
  onComplete,
  isPaused = false,
  initialSavedState = null,
  onSaveStateChange,
}) => {
  const solution: number[][] = gameData?.solution || DEFAULT_SOLUTION_6X6;
  const rowCounts: number[] = gameData?.rowCounts || ROW_COUNTS_6X6;
  const colCounts: number[] = gameData?.colCounts || COL_COUNTS_6X6;
  const size = solution.length;

  // 0: Unknown, 1: Water, 2: Ship
  const [grid, setGrid] = useState<number[][]>(() => {
    if (
      Array.isArray(initialSavedState?.grid) &&
      initialSavedState!.grid.length === size &&
      initialSavedState!.grid.every((row: any) => Array.isArray(row) && row.length === size)
    ) {
      return initialSavedState!.grid.map((row: number[]) => [...row]);
    }
    return Array.from({ length: size }, () => Array(size).fill(0));
  });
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

  useEffect(() => {
    if (!onSaveStateChange) return;
    let totalShipCells = 0;
    let matchedShipCells = 0;
    let markedCells = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (solution[r]?.[c] === 1) {
          totalShipCells++;
          if (grid[r]?.[c] === 2) matchedShipCells++;
        }
        if (grid[r]?.[c] !== 0) markedCells++;
      }
    }
    const progressPercent = isCompleted
      ? 100
      : totalShipCells > 0
        ? Math.min(99, Math.max(markedCells > 0 ? 5 : 0, Math.round((matchedShipCells / totalShipCells) * 100)))
        : 0;

    onSaveStateChange({
      progressPercent,
      enteredResponses: grid,
      usedHints,
      gameState: {
        grid,
        seconds,
        isCompleted,
        usedHints,
      },
    });
  }, [grid, seconds, isCompleted, usedHints, solution, size, onSaveStateChange]);

  // Click cell cycles: 0 (empty) -> 2 (ship) -> 1 (water) -> 0
  const handleCellClick = (r: number, c: number) => {
    if (isCompleted || isPaused) return;
    const newGrid = grid.map(row => [...row]);
    newGrid[r][c] = (newGrid[r][c] + 1) % 3;
    setGrid(newGrid);

    let allMatches = true;
    for (let i = 0; i < size; i++) {
      for (let j = 0; j < size; j++) {
        const isShip = newGrid[i][j] === 2;
        const expectedShip = solution[i][j] === 1;
        if (isShip !== expectedShip) {
          allMatches = false;
        }
      }
    }

    if (allMatches) {
      setIsCompleted(true);
      onComplete(100, 100, seconds);
    }
  };

  const handleHint = () => {
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const expectedState = solution[r][c] === 1 ? 2 : 1;
        if (grid[r][c] !== expectedState) {
          const newGrid = grid.map(row => [...row]);
          newGrid[r][c] = expectedState;
          setGrid(newGrid);
          setUsedHints(prev => prev + 1);
          setHintMessage(`Indice : la case [${r + 1}, ${c + 1}] est ${expectedState === 2 ? 'un BATEAU 🚢' : 'de l’EAU 🌊'} !`);
          if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
          hintTimerRef.current = window.setTimeout(() => setHintMessage(null), 3000);
          return;
        }
      }
    }
  };

  const handleReset = () => {
    setGrid(Array.from({ length: size }, () => Array(size).fill(0)));
    setSeconds(0);
    setUsedHints(0);
    setIsCompleted(false);
  };

  // Compute current ship segment counts
  const currentRowShips = grid.map(row => row.filter(cell => cell === 2).length);
  const currentColShips = Array.from({ length: size }, (_, c) =>
    grid.reduce((acc, row) => acc + (row[c] === 2 ? 1 : 0), 0)
  );

  return (
    <div className="w-full max-w-2xl mx-auto bg-white rounded-3xl p-6 sm:p-8 shadow-md border border-slate-100 flex flex-col items-center">
      {/* Title */}
      <div className="text-center mb-4">
        <h2 className="text-base sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-snug flex items-center justify-center gap-2">
          <span>🚢</span> {title}
        </h2>
        {description?.trim() && (
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1 leading-relaxed whitespace-pre-line">{description}</p>
        )}
      </div>

      {/* Stats bar */}
      <div className="w-full flex items-center justify-between bg-sky-50/80 border border-sky-100 px-4 py-2.5 rounded-2xl mb-5 text-xs sm:text-sm font-bold text-sky-900">
        <div>Bateau : <span className="text-sky-600 font-black">1×3, 1×2, 2×1</span></div>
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

      {/* Battleship Grid with column indicators on top and row indicators on right */}
      <div className="flex flex-col items-center mb-6 select-none">
        {/* Column clues header */}
        <div className="flex ml-0 mb-1.5">
          <div className="w-9 sm:w-12 mr-1.5" /> {/* spacing placeholder for row numbers */}
          <div className="grid grid-cols-6 gap-1.5">
            {colCounts.map((expected, c) => {
              const current = currentColShips[c];
              const isMatch = current === expected;
              const isOver = current > expected;
              return (
                <div
                  key={c}
                  className={`w-9 h-8 sm:w-12 sm:h-9 rounded-xl flex items-center justify-center font-black text-xs sm:text-sm border shadow-2xs ${
                    isMatch
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                      : isOver
                      ? 'bg-rose-100 text-rose-700 border-rose-300'
                      : 'bg-sky-50 text-sky-800 border-sky-200'
                  }`}
                >
                  {expected}
                </div>
              );
            })}
          </div>
        </div>

        {/* Rows with grid & row clues */}
        <div className="flex flex-col gap-1.5">
          {grid.map((row, r) => {
            const expectedRow = rowCounts[r];
            const currentRow = currentRowShips[r];
            const isRowMatch = currentRow === expectedRow;
            const isRowOver = currentRow > expectedRow;

            return (
              <div key={r} className="flex items-center gap-1.5">
                {/* Row clue on left */}
                <div
                  className={`w-9 h-9 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center font-black text-xs sm:text-sm border shadow-2xs ${
                    isRowMatch
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                      : isRowOver
                      ? 'bg-rose-100 text-rose-700 border-rose-300'
                      : 'bg-sky-50 text-sky-800 border-sky-200'
                  }`}
                >
                  {expectedRow}
                </div>

                {/* Grid cells in row */}
                <div className="grid grid-cols-6 gap-1.5">
                  {row.map((cell, c) => {
                    return (
                      <button
                        key={c}
                        onClick={() => handleCellClick(r, c)}
                        className={`w-9 h-9 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center font-black text-base sm:text-xl border-2 transition-all cursor-pointer shadow-2xs ${
                          cell === 2
                            ? 'bg-slate-800 border-slate-900 text-white shadow-md scale-102'
                            : cell === 1
                            ? 'bg-sky-100 border-sky-200 text-sky-400'
                            : 'bg-white hover:bg-sky-50/50 border-slate-200 text-transparent'
                        }`}
                      >
                        {cell === 2 ? '🚢' : cell === 1 ? '🌊' : '·'}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex items-center gap-4 text-xs font-bold text-slate-500 mb-2">
        <span className="flex items-center gap-1">
          <span className="w-5 h-5 bg-slate-800 rounded-md flex items-center justify-center text-white text-[10px]">🚢</span> Bateau
        </span>
        <span className="flex items-center gap-1">
          <span className="w-5 h-5 bg-sky-100 border border-sky-200 rounded-md flex items-center justify-center text-[10px]">🌊</span> Eau
        </span>
        <span className="flex items-center gap-1">
          <span className="w-5 h-5 bg-white border border-slate-200 rounded-md flex items-center justify-center text-[10px]">·</span> Inconnu
        </span>
      </div>

      <p className="text-[11px] text-slate-400 text-center font-medium">
        Touche une case pour alterner : Bateau 🚢 → Eau 🌊 → Vide.
      </p>

      {isCompleted && (
        <div className="w-full bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-5 text-center space-y-3 animate-fade-in shadow-xs mt-4">
          <div className="text-3xl">⚓</div>
          <h3 className="text-xl font-black text-emerald-800">Flotte entièrement localisée !</h3>
          <p className="text-xs sm:text-sm text-emerald-700 font-medium">
            Tous les navires ont été correctement positionnés en {seconds} secondes.
          </p>
        </div>
      )}
    </div>
  );
};
