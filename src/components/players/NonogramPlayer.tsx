import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Trophy, RotateCcw, Clock, Sparkles, Check, Lightbulb, PenTool, X, Undo2, Download } from 'lucide-react';
import { PlayerSaveSnapshot } from '../../types';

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
  allowPngDownload?: boolean;
  initialSavedState?: Record<string, any> | null;
  onSaveStateChange?: (snapshot: PlayerSaveSnapshot) => void;
}

// Default Christmas Tree 5x5
const DEFAULT_CHRISTMAS_SOLUTION = [
  [0, 0, 1, 0, 0],
  [0, 1, 1, 1, 0],
  [0, 1, 1, 1, 0],
  [1, 1, 1, 1, 1],
  [0, 0, 1, 0, 0]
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
  isFullScreen = false,
  allowPngDownload = true,
  initialSavedState = null,
  onSaveStateChange,
}) => {
  const solution = useMemo<(number | boolean)[][]>(() => {
    if (gameData?.solution && Array.isArray(gameData.solution) && gameData.solution.length > 0) {
      return gameData.solution;
    }
    if (gameData?.grid && Array.isArray(gameData.grid) && gameData.grid.length > 0) {
      return gameData.grid;
    }
    return DEFAULT_CHRISTMAS_SOLUTION;
  }, [gameData]);

  const numRows = solution.length;
  const numCols = solution[0]?.length || 5;

  const { rowClues, colClues } = useMemo(() => {
    if (gameData?.rowClues && gameData?.colClues) {
      return { rowClues: gameData.rowClues, colClues: gameData.colClues };
    }
    return calculateClues(solution);
  }, [solution, gameData]);

  const revealTitle = gameData?.revealTitle || "Un Sapin de Noël Étincelant !";
  const revealEmoji = gameData?.revealEmoji && gameData.revealEmoji !== "🐌" ? gameData.revealEmoji : "🎄";

  type CellState = 0 | 1 | 2; // 0 = empty, 1 = filled, 2 = crossed
  const [grid, setGrid] = useState<CellState[][]>(() => {
    if (
      Array.isArray(initialSavedState?.grid) &&
      initialSavedState!.grid.length === numRows &&
      initialSavedState!.grid.every((row: any) => Array.isArray(row) && row.length === numCols)
    ) {
      return initialSavedState!.grid.map((row: CellState[]) => [...row]);
    }
    return Array.from({ length: numRows }, () => Array(numCols).fill(0));
  });

  const [activeTool, setActiveTool] = useState<'fill' | 'cross'>(() =>
    initialSavedState?.activeTool === 'cross' ? 'cross' : 'fill'
  );
  const [moves, setMoves] = useState<number>(() =>
    typeof initialSavedState?.moves === 'number' ? initialSavedState.moves : 0
  );
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(() =>
    typeof initialSavedState?.elapsedSeconds === 'number' ? initialSavedState.elapsedSeconds : 0
  );
  const [isCompleted, setIsCompleted] = useState<boolean>(() =>
    Boolean(initialSavedState?.isCompleted)
  );
  const [history, setHistory] = useState<CellState[][][]>(() =>
    Array.isArray(initialSavedState?.history) ? initialSavedState!.history : []
  );
  const [hintsRemaining, setHintsRemaining] = useState<number>(() =>
    typeof initialSavedState?.hintsRemaining === 'number' ? initialSavedState.hintsRemaining : 3
  );
  const [exportFormat, setExportFormat] = useState<'a4' | 'a5'>(() =>
    initialSavedState?.exportFormat === 'a5' ? 'a5' : 'a4'
  );

  useEffect(() => {
    if (!onSaveStateChange) return;
    let totalSol = 0;
    let matchedSol = 0;
    for (let r = 0; r < numRows; r++) {
      for (let c = 0; c < numCols; c++) {
        if (solution[r]?.[c]) {
          totalSol++;
          if (grid[r]?.[c] === 1) matchedSol++;
        }
      }
    }
    const progressPercent = isCompleted
      ? 100
      : totalSol > 0
        ? Math.min(99, Math.round((matchedSol / totalSol) * 100))
        : 0;

    onSaveStateChange({
      progressPercent,
      enteredResponses: grid,
      usedHints: Math.max(0, 3 - hintsRemaining),
      gameState: {
        grid,
        activeTool,
        moves,
        elapsedSeconds,
        isCompleted,
        history,
        hintsRemaining,
        exportFormat,
      },
    });
  }, [grid, activeTool, moves, elapsedSeconds, isCompleted, history, hintsRemaining, exportFormat, numRows, numCols, solution, onSaveStateChange]);

  const handleExportPNG = (isSolution: boolean, chosenFormat: 'a4' | 'a5' = exportFormat) => {
    const isA5 = chosenFormat === 'a5';
    const canvas = document.createElement('canvas');
    const cellSize = isA5 ? 24 : 28;
    const maxCluesCol = Math.max(...colClues.map(c => c.length), 1);
    const maxCluesRow = Math.max(...rowClues.map(r => r.length), 1);
    const topCluesHeight = Math.max(maxCluesCol * (isA5 ? 16 : 18) + 15, isA5 ? 55 : 60);
    const leftCluesWidth = Math.max(maxCluesRow * (isA5 ? 16 : 18) + 15, isA5 ? 60 : 70);

    const canvasWidth = leftCluesWidth + numCols * cellSize + (isA5 ? 30 : 40);
    const canvasHeight = topCluesHeight + numRows * cellSize + (isA5 ? 85 : 100);

    canvas.width = canvasWidth;
    canvas.height = canvasHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);

    ctx.fillStyle = '#0F172A';
    ctx.font = isA5 ? 'bold 16px sans-serif' : 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(isSolution ? `${title || 'Logimage'} (Solution)` : (title || 'Logimage'), canvasWidth / 2, 28);

    ctx.fillStyle = '#64748B';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText(
      isA5 ? 'Format A5 (Carnet 148×210 mm) • Club Sticky' : 'Format A4 (210×297 mm) • Club Sticky',
      canvasWidth / 2,
      44
    );

    const startX = leftCluesWidth + (isA5 ? 15 : 20);
    const startY = topCluesHeight + (isA5 ? 40 : 50);

    // Draw Column Clues
    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = '#334155';
    ctx.textAlign = 'center';
    for (let c = 0; c < numCols; c++) {
      const clues = colClues[c] || [0];
      const cx = startX + c * cellSize + cellSize / 2;
      clues.forEach((num, nIdx) => {
        const clueY = startY - (clues.length - nIdx) * 16 - 4;
        ctx.fillText(num.toString(), cx, clueY);
      });
    }

    // Draw Row Clues
    ctx.textAlign = 'right';
    for (let r = 0; r < numRows; r++) {
      const clues = rowClues[r] || [0];
      const cy = startY + r * cellSize + cellSize / 2 + 4;
      const clueStr = clues.join('   ');
      ctx.fillText(clueStr, startX - 8, cy);
    }

    // Draw Grid Cells
    for (let r = 0; r < numRows; r++) {
      for (let c = 0; c < numCols; c++) {
        const x = startX + c * cellSize;
        const y = startY + r * cellSize;

        if (isSolution && solution[r][c]) {
          ctx.fillStyle = '#8B5CF6';
          ctx.fillRect(x, y, cellSize, cellSize);
        } else {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(x, y, cellSize, cellSize);
        }

        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, cellSize, cellSize);
      }
    }

    // Outer border
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(startX, startY, numCols * cellSize, numRows * cellSize);

    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    const safeTitle = (title || 'logimage').toLowerCase().replace(/[^a-z0-9]/g, '_');
    link.download = `${safeTitle}_${isSolution ? 'solution' : 'grille'}_${chosenFormat.toUpperCase()}.png`;
    link.href = dataUrl;
    link.click();
  };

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
          <p className="text-xs sm:text-sm text-slate-500 leading-relaxed whitespace-pre-line">{description?.trim() || "Noircis les bonnes cases selon les indices numériques !"}</p>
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
        💡 Astuce : Clic gauche pour noircir / marquer, ou utilise les boutons ci-dessus !
      </p>

      {/* ACTION CONTROLS */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
        <div className="flex items-center gap-1.5">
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
        </div>

        <div className="flex items-center gap-2">
          {allowPngDownload !== false && (
            <div className="flex items-center gap-1 bg-stone-100 p-0.5 rounded-xl border border-stone-200">
              <div className="flex items-center text-[10px] font-black">
                <button
                  type="button"
                  onClick={() => setExportFormat('a4')}
                  className={`px-2 py-0.5 rounded-lg transition-all cursor-pointer ${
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
                  className={`px-2 py-0.5 rounded-lg transition-all cursor-pointer ${
                    exportFormat === 'a5'
                      ? 'bg-purple-600 text-white shadow-2xs font-black'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                  title="Format A5 (Carnet / Demi-page 148×210 mm)"
                >
                  A5
                </button>
              </div>
              <button
                type="button"
                onClick={() => handleExportPNG(false, exportFormat)}
                title={`Télécharger la grille vierge PNG (${exportFormat.toUpperCase()})`}
                className="p-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 cursor-pointer transition-colors shadow-2xs flex items-center gap-1 text-[11px] font-black"
              >
                <Download className="w-3.5 h-3.5 text-purple-600" />
                <span className="hidden sm:inline">PNG {exportFormat.toUpperCase()}</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleReset}
            className="px-3 py-2 bg-stone-100 hover:bg-stone-200 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Réinitialiser
          </button>
        </div>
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
