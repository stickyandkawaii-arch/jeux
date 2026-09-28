import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Trophy, RotateCcw, Clock, Sparkles, Check, Lightbulb, PenTool, X, Undo2 } from 'lucide-react';

interface NonogramPlayerProps {
  gameData: {
    gridSize?: number;
    solution?: (number | boolean)[][];
    rowClues?: number[][];
    colClues?: number[][];
    revealTitle?: string;
    revealEmoji?: string;
  } | any;
  onComplete: (score: number, maxScore: number, timeSpent: number, extraStats?: { moves?: number }) => void;
  title: string;
  description: string;
  isPaused?: boolean;
  isFullScreen?: boolean;
}

// Default Kawaii Snail 5x5
const DEFAULT_SNAIL_SOLUTION = [
  [0, 1, 1, 0, 0],
  [1, 1, 1, 1, 0],
  [1, 0, 1, 1, 1],
  [1, 1, 1, 1, 1],
  [0, 1, 1, 1, 1]
];

function calculateClues(solution: (number | boolean)[][]): { rowClues: number[][]; colClues: number[][] } {
  const numRows = solution.length;
  const numCols = solution[0]?.length || 0;

  const rowClues: number[][] = [];
  for (let r = 0; r < numRows; r++) {
    const clues: number[] = [];
    let count = 0;
    for (let c = 0; c < numCols; c++) {
      if (solution[r][c]) {
        count++;
      } else if (count > 0) {
        clues.push(count);
        count = 0;
      }
    }
    if (count > 0) clues.push(count);
    rowClues.push(clues.length ? clues : [0]);
  }

  const colClues: number[][] = [];
  for (let c = 0; c < numCols; c++) {
    const clues: number[] = [];
    let count = 0;
    for (let r = 0; r < numRows; r++) {
      if (solution[r][c]) {
        count++;
      } else if (count > 0) {
        clues.push(count);
        count = 0;
      }
    }
    if (count > 0) clues.push(count);
    colClues.push(clues.length ? clues : [0]);
  }

  return { rowClues, colClues };
}

export const NonogramPlayer: React.FC<NonogramPlayerProps> = ({
  gameData,
  onComplete,
  title,
  description,
  isPaused = false,
  isFullScreen = false
}) => {
  const solution = useMemo<(number | boolean)[][]>(() => {
    if (gameData?.solution && Array.isArray(gameData.solution) && gameData.solution.length > 0) {
      return gameData.solution;
    }
    if (gameData?.grid && Array.isArray(gameData.grid) && gameData.grid.length > 0) {
      return gameData.grid;
    }
    return DEFAULT_SNAIL_SOLUTION;
  }, [gameData]);

  const numRows = solution.length;
  const numCols = solution[0]?.length || 5;

  const { rowClues, colClues } = useMemo(() => {
    if (gameData?.rowClues && gameData?.colClues) {
      return { rowClues: gameData.rowClues, colClues: gameData.colClues };
    }
    return calculateClues(solution);
  }, [solution, gameData]);

  const revealTitle = gameData?.revealTitle || "Un Adorable Petit Escargot !";
  const revealEmoji = gameData?.revealEmoji || "🐌";

  type CellState = 0 | 1 | 2; // 0 = empty, 1 = filled, 2 = crossed
  const [grid, setGrid] = useState<CellState[][]>(() => 
    Array.from({ length: numRows }, () => Array(numCols).fill(0))
  );

  const [activeTool, setActiveTool] = useState<'fill' | 'cross'>('fill');
  const [moves, setMoves] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isCompleted, setIsCompleted] = useState(false);
  const [history, setHistory] = useState<CellState[][][]>([]);
  const [hintsRemaining, setHintsRemaining] = useState(3);

  // Timer
  useEffect(() => {
    if (isCompleted || isPaused) return;
    const interval = setInterval(() => {
      setElapsedSeconds(prev => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isCompleted, isPaused]);

  // Check victory condition
  const checkVictory = useCallback((currentGrid: CellState[][]) => {
    for (let r = 0; r < numRows; r++) {
      for (let c = 0; c < numCols; c++) {
        const isSol = Boolean(solution[r][c]);
        const isFilled = currentGrid[r][c] === 1;
        if (isSol !== isFilled) {
          return false;
        }
      }
    }
    return true;
  }, [numRows, numCols, solution]);

  const handleCellClick = (r: number, c: number, overrideTool?: 'fill' | 'cross') => {
    if (isCompleted || isPaused) return;

    const tool = overrideTool || activeTool;
    setHistory(prev => [...prev.slice(-15), grid.map(row => [...row])]);
    setMoves(prev => prev + 1);

    const newGrid = grid.map(row => [...row]);
    const current = newGrid[r][c];

    if (tool === 'fill') {
      newGrid[r][c] = current === 1 ? 0 : 1;
    } else {
      newGrid[r][c] = current === 2 ? 0 : 2;
    }

    setGrid(newGrid);

    if (checkVictory(newGrid)) {
      setIsCompleted(true);
      // Clean away crosses so the final pure pixel art artwork is revealed
      const cleanGrid = newGrid.map(row => row.map(cell => (cell === 1 ? 1 : 0) as CellState));
      setGrid(cleanGrid);
      const finalMoves = moves + 1;
      setTimeout(() => {
        onComplete(0, 0, elapsedSeconds, { moves: finalMoves });
      }, 1500);
    }
  };

  const handleRightClick = (e: React.MouseEvent, r: number, c: number) => {
    e.preventDefault();
    handleCellClick(r, c, 'cross');
  };

  const handleUndo = () => {
    if (history.length === 0 || isCompleted) return;
    const last = history[history.length - 1];
    setHistory(prev => prev.slice(0, -1));
    setGrid(last);
  };

  const handleReset = () => {
    setGrid(Array.from({ length: numRows }, () => Array(numCols).fill(0)));
    setHistory([]);
    setMoves(0);
    setIsCompleted(false);
  };

  const handleHint = () => {
    if (hintsRemaining <= 0 || isCompleted) return;
    // Find an incorrect or uncompleted cell
    for (let r = 0; r < numRows; r++) {
      for (let c = 0; c < numCols; c++) {
        const shouldBeFilled = Boolean(solution[r][c]);
        const isFilled = grid[r][c] === 1;
        if (shouldBeFilled !== isFilled) {
          const newGrid = grid.map(row => [...row]);
          newGrid[r][c] = shouldBeFilled ? 1 : 2;
          setGrid(newGrid);
          setHintsRemaining(prev => prev - 1);
          if (checkVictory(newGrid)) {
            setIsCompleted(true);
            const cleanGrid = newGrid.map(row => row.map(cell => (cell === 1 ? 1 : 0) as CellState));
            setGrid(cleanGrid);
            setTimeout(() => {
              onComplete(0, 0, elapsedSeconds, { moves });
            }, 1500);
          }
          return;
        }
      }
    }
  };

  // Helper to check if a row/col is satisfied
  const isRowSatisfied = (r: number) => {
    const currentRuns: number[] = [];
    let count = 0;
    for (let c = 0; c < numCols; c++) {
      if (grid[r][c] === 1) count++;
      else if (count > 0) { currentRuns.push(count); count = 0; }
    }
    if (count > 0) currentRuns.push(count);
    const runs = currentRuns.length ? currentRuns : [0];
    return JSON.stringify(runs) === JSON.stringify(rowClues[r]);
  };

  const isColSatisfied = (c: number) => {
    const currentRuns: number[] = [];
    let count = 0;
    for (let r = 0; r < numRows; r++) {
      if (grid[r][c] === 1) count++;
      else if (count > 0) { currentRuns.push(count); count = 0; }
    }
    if (count > 0) currentRuns.push(count);
    const runs = currentRuns.length ? currentRuns : [0];
    return JSON.stringify(runs) === JSON.stringify(colClues[c]);
  };

  return (
    <div className={`w-full max-w-xl mx-auto ${isFullScreen ? 'p-2 sm:p-4 border-0 shadow-none' : 'bg-white rounded-3xl p-4 sm:p-6 shadow-sm border border-[#FFE3E8] space-y-5'}`}>
      {/* HEADER */}
      {!isFullScreen && (
        <div className="text-center space-y-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-purple-50 text-purple-700 rounded-full text-xs font-black">
            <Sparkles className="w-3.5 h-3.5" /> Nonogramme Kawaii
          </div>
          <h2 className="text-base sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-snug">{title}</h2>
          <p className="text-xs text-slate-500">{description || "Noircissez les bonnes cases selon les indices numériques !"}</p>
        </div>
      )}

      {/* STATS & TOOLS BAR */}
      <div className="flex items-center justify-between gap-2 p-3 bg-slate-50 rounded-2xl border border-slate-200">
        <div className="flex items-center gap-3 text-xs font-bold text-slate-600">
          <span className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-purple-500" />
            {Math.floor(elapsedSeconds / 60)}m {elapsedSeconds % 60}s
          </span>
          <span>•</span>
          <span>{moves} coups</span>
        </div>

        {/* TOOL TOGGLE */}
        <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 shadow-2xs">
          <button
            type="button"
            onClick={() => setActiveTool('fill')}
            className={`px-3 py-1.5 rounded-lg text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTool === 'fill' 
                ? 'bg-purple-600 text-white shadow-xs' 
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" /> Noircir
          </button>
          <button
            type="button"
            onClick={() => setActiveTool('cross')}
            className={`px-3 py-1.5 rounded-lg text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTool === 'cross' 
                ? 'bg-[#FF758F] text-white shadow-xs' 
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <X className="w-3.5 h-3.5" /> Croix
          </button>
        </div>
      </div>

      {/* NONOGRAM GRID CONTAINER */}
      <div className="overflow-x-auto flex justify-center py-2 select-none">
        <div className="inline-block bg-slate-100 p-2.5 rounded-2xl border-2 border-slate-300 shadow-inner">
          {/* TOP COLUMN CLUES */}
          <div className="flex">
            {/* Blank corner */}
            <div className="w-16 sm:w-20 bg-slate-200/60 rounded-tl-xl border-b-2 border-r-2 border-slate-400" />
            {colClues.map((clues, c) => {
              const satisfied = isColSatisfied(c);
              return (
                <div
                  key={`col-${c}`}
                  className={`w-9 sm:w-11 flex flex-col justify-end items-center pb-1 text-[11px] sm:text-xs font-black border-b-2 border-slate-400 transition-colors ${
                    satisfied ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-700'
                  } ${c % 5 === 4 && c !== numCols - 1 ? 'border-r-2 border-r-slate-400' : 'border-r border-r-slate-200'}`}
                >
                  {clues.map((num, idx) => (
                    <span key={idx} className={`leading-tight ${satisfied ? 'line-through opacity-70' : ''}`}>
                      {num}
                    </span>
                  ))}
                </div>
              );
            })}
          </div>

          {/* ROWS WITH ROW CLUES */}
          {rowClues.map((clues, r) => {
            const rowSatisfied = isRowSatisfied(r);
            return (
              <div key={`row-${r}`} className="flex">
                {/* ROW CLUE HEADER */}
                <div
                  className={`w-16 sm:w-20 flex items-center justify-end pr-2 gap-1.5 text-[11px] sm:text-xs font-black border-r-2 border-slate-400 transition-colors ${
                    rowSatisfied ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-700'
                  } ${r % 5 === 4 && r !== numRows - 1 ? 'border-b-2 border-b-slate-400' : 'border-b border-b-slate-200'}`}
                >
                  {clues.map((num, idx) => (
                    <span key={idx} className={rowSatisfied ? 'line-through opacity-70' : ''}>
                      {num}
                    </span>
                  ))}
                </div>

                {/* CELLS IN ROW */}
                {grid[r].map((cell, c) => {
                  const isBottomThick = r % 5 === 4 && r !== numRows - 1;
                  const isRightThick = c % 5 === 4 && c !== numCols - 1;

                  return (
                    <button
                      key={`cell-${r}-${c}`}
                      type="button"
                      onClick={() => handleCellClick(r, c)}
                      onContextMenu={(e) => handleRightClick(e, r, c)}
                      disabled={isCompleted}
                      className={`w-9 h-9 sm:w-11 sm:h-11 flex items-center justify-center transition-all cursor-pointer font-bold ${
                        isBottomThick ? 'border-b-2 border-b-slate-400' : 'border-b border-b-slate-300'
                      } ${
                        isRightThick ? 'border-r-2 border-r-slate-400' : 'border-r border-r-slate-300'
                      } ${
                        cell === 1
                          ? isCompleted 
                            ? 'bg-purple-600 text-white scale-95 rounded-sm'
                            : 'bg-slate-800 text-white'
                          : cell === 2
                          ? 'bg-slate-50 text-rose-500 text-base'
                          : 'bg-white hover:bg-purple-50 active:bg-purple-100'
                      }`}
                    >
                      {cell === 2 && '✕'}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {/* QUICK INSTRUCTION */}
      <p className="text-[11px] text-center text-slate-400">
        💡 Astuce : Clic gauche pour noircir / marquer, ou utilisez les boutons ci-dessus !
      </p>

      {/* ACTION CONTROLS */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
        <button
          type="button"
          onClick={handleUndo}
          disabled={history.length === 0 || isCompleted}
          className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-40 cursor-pointer"
        >
          <Undo2 className="w-3.5 h-3.5" /> Annuler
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

      {/* VICTORY MODAL OVERLAY */}
      {isCompleted && (
        <div className="p-5 bg-gradient-to-br from-purple-50 via-pink-50 to-amber-50 border-2 border-purple-200 rounded-3xl text-center space-y-3 animate-fade-in shadow-md">
          <div className="text-4xl animate-bounce">{revealEmoji}</div>
          <h3 className="text-lg font-black text-purple-900">Bravo ! Pixel Art Dévoilé !</h3>
          <p className="text-xs font-bold text-purple-700">{revealTitle}</p>
          <p className="text-[11px] text-slate-600">
            Résolu avec brio en {moves} coups et {elapsedSeconds} secondes !
          </p>
        </div>
      )}
    </div>
  );
};
