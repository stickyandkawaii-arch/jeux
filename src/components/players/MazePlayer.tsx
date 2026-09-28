import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Trophy, RotateCcw, Clock, Sparkles, ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Footprints } from 'lucide-react';

interface MazePlayerProps {
  gameData: {
    mazeGrid?: number[][]; // 1 = wall, 0 = open path
    startPos?: { r: number; c: number };
    goalPos?: { r: number; c: number };
    playerEmoji?: string;
    goalEmoji?: string;
  } | any;
  onComplete: (score: number, maxScore: number, timeSpent: number, extraStats?: { moves?: number }) => void;
  title: string;
  description: string;
  isPaused?: boolean;
  isFullScreen?: boolean;
}

// Default 11x11 Kawaii Maze (Odd dimensions work best for mazes)
// 1 = Wall, 0 = Corridor
const DEFAULT_MAZE: number[][] = [
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  [1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1],
  [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1],
  [1, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1],
  [1, 0, 1, 1, 1, 1, 1, 0, 1, 0, 1],
  [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1],
  [1, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1],
  [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1],
  [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1],
  [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1],
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
];

export const MazePlayer: React.FC<MazePlayerProps> = ({
  gameData,
  onComplete,
  title,
  description,
  isPaused = false,
  isFullScreen = false
}) => {
  const maze = useMemo<number[][]>(() => {
    if (gameData?.mazeGrid && Array.isArray(gameData.mazeGrid) && gameData.mazeGrid.length > 0) {
      return gameData.mazeGrid;
    }
    return DEFAULT_MAZE;
  }, [gameData]);

  const numRows = maze.length;
  const numCols = maze[0]?.length || 11;

  const startPos = useMemo(() => gameData?.startPos || { r: 1, c: 1 }, [gameData]);
  const goalPos = useMemo(() => gameData?.goalPos || { r: 9, c: 9 }, [gameData]);

  const playerEmoji = gameData?.playerEmoji || "🐌";
  const goalEmoji = gameData?.goalEmoji || "🥬";

  const [currentPos, setCurrentPos] = useState<{ r: number; c: number }>(startPos);
  const [visitedCells, setVisitedCells] = useState<Set<string>>(() => new Set([`${startPos.r}-${startPos.c}`]));
  const [moves, setMoves] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isCompleted, setIsCompleted] = useState(false);

  // Timer
  useEffect(() => {
    if (isCompleted || isPaused) return;
    const interval = setInterval(() => {
      setElapsedSeconds(prev => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isCompleted, isPaused]);

  // Move handler
  const tryMove = useCallback((dr: number, dc: number) => {
    if (isCompleted || isPaused) return;

    const nr = currentPos.r + dr;
    const nc = currentPos.c + dc;

    // Check bounds
    if (nr < 0 || nr >= numRows || nc < 0 || nc >= numCols) return;
    // Check wall
    if (maze[nr][nc] === 1) return;

    // Valid move!
    setCurrentPos({ r: nr, c: nc });
    setMoves(m => m + 1);
    setVisitedCells(v => {
      const next = new Set(v);
      next.add(`${nr}-${nc}`);
      return next;
    });

    // Check goal
    if (nr === goalPos.r && nc === goalPos.c) {
      setIsCompleted(true);
    }
  }, [isCompleted, isPaused, currentPos, numRows, numCols, maze, goalPos]);

  // Keyboard controls
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isCompleted || isPaused) return;
      if (['ArrowUp', 'KeyW'].includes(e.code)) {
        e.preventDefault();
        tryMove(-1, 0);
      } else if (['ArrowDown', 'KeyS'].includes(e.code)) {
        e.preventDefault();
        tryMove(1, 0);
      } else if (['ArrowLeft', 'KeyA'].includes(e.code)) {
        e.preventDefault();
        tryMove(0, -1);
      } else if (['ArrowRight', 'KeyD'].includes(e.code)) {
        e.preventDefault();
        tryMove(0, 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [tryMove, isCompleted, isPaused]);

  // Handle game completion via useEffect to avoid state update during render/action
  useEffect(() => {
    if (isCompleted) {
      onComplete(100, 100, elapsedSeconds, { moves: moves });
    }
  }, [isCompleted, onComplete, elapsedSeconds, moves]);

  const handleReset = () => {
    setCurrentPos(startPos);
    setVisitedCells(new Set([`${startPos.r}-${startPos.c}`]));
    setMoves(0);
    setIsCompleted(false);
  };

  return (
    <div className={`w-full max-w-xl mx-auto ${isFullScreen ? 'p-2 sm:p-4 border-0 shadow-none' : 'bg-white rounded-3xl p-4 sm:p-6 shadow-sm border border-[#FFE3E8] space-y-5'}`}>
      {/* HEADER */}
      {!isFullScreen && (
        <div className="text-center space-y-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-800 rounded-full text-xs font-black">
            <Sparkles className="w-3.5 h-3.5" /> Labyrinthe Aventure
          </div>
          <h2 className="text-base sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-snug">{title}</h2>
          <p className="text-xs text-slate-500">{description || `Guidez le petit escargot ${playerEmoji} à travers les méandres jusqu'à la salade dorée ${goalEmoji} !`}</p>
        </div>
      )}

      {/* STATS */}
      <div className="flex items-center justify-between gap-2 p-3 bg-slate-50 rounded-2xl border border-slate-200 text-xs font-bold text-slate-600">
        <span className="flex items-center gap-1">
          <Clock className="w-3.5 h-3.5 text-emerald-500" />
          {Math.floor(elapsedSeconds / 60)}m {elapsedSeconds % 60}s
        </span>
        <span>•</span>
        <span className="flex items-center gap-1">
          <Footprints className="w-3.5 h-3.5 text-slate-400" /> {moves} pas
        </span>
      </div>

      {/* MAZE DISPLAY */}
      <div className="flex justify-center select-none py-1">
        <div className="inline-block bg-[#E2ECE9] p-2 rounded-2xl border-2 border-[#BCD7CF] shadow-inner">
          <div 
            className="grid gap-0.5"
            style={{ gridTemplateColumns: `repeat(${numCols}, minmax(0, 1fr))` }}
          >
            {maze.map((row, r) =>
              row.map((cell, c) => {
                const isPlayer = currentPos.r === r && currentPos.c === c;
                const isGoal = goalPos.r === r && goalPos.c === c;
                const isVisited = visitedCells.has(`${r}-${c}`);
                const isWall = cell === 1;

                return (
                  <div
                    key={`maze-${r}-${c}`}
                    className={`w-7 h-7 sm:w-8 sm:h-8 md:w-9 md:h-9 flex items-center justify-center font-bold text-sm sm:text-base rounded-md transition-all duration-100 ${
                      isWall
                        ? 'bg-slate-700 border border-slate-600 shadow-2xs'
                        : isPlayer
                        ? 'bg-emerald-100 scale-110 z-10 shadow-xs'
                        : isGoal
                        ? 'bg-amber-100 animate-pulse'
                        : isVisited
                        ? 'bg-[#EBF7F2] text-[#93C5BD] text-xs'
                        : 'bg-white'
                    }`}
                  >
                    {isPlayer ? (
                      <span className="animate-bounce inline-block text-base sm:text-lg">{playerEmoji}</span>
                    ) : isGoal ? (
                      <span className="inline-block text-base sm:text-lg">{goalEmoji}</span>
                    ) : isVisited ? (
                      '•'
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* TOUCH CONTROLS (D-PAD) FOR MOBILE */}
      <div className="flex flex-col items-center gap-1 py-1">
        <button
          type="button"
          onClick={() => tryMove(-1, 0)}
          disabled={isCompleted}
          className="w-12 h-12 bg-slate-100 hover:bg-emerald-100 active:bg-emerald-200 border-2 border-slate-300 rounded-2xl flex items-center justify-center text-slate-700 transition-all active:scale-95 cursor-pointer shadow-2xs"
          title="Haut"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => tryMove(0, -1)}
            disabled={isCompleted}
            className="w-12 h-12 bg-slate-100 hover:bg-emerald-100 active:bg-emerald-200 border-2 border-slate-300 rounded-2xl flex items-center justify-center text-slate-700 transition-all active:scale-95 cursor-pointer shadow-2xs"
            title="Gauche"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => tryMove(1, 0)}
            disabled={isCompleted}
            className="w-12 h-12 bg-slate-100 hover:bg-emerald-100 active:bg-emerald-200 border-2 border-slate-300 rounded-2xl flex items-center justify-center text-slate-700 transition-all active:scale-95 cursor-pointer shadow-2xs"
            title="Bas"
          >
            <ArrowDown className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => tryMove(0, 1)}
            disabled={isCompleted}
            className="w-12 h-12 bg-slate-100 hover:bg-emerald-100 active:bg-emerald-200 border-2 border-slate-300 rounded-2xl flex items-center justify-center text-slate-700 transition-all active:scale-95 cursor-pointer shadow-2xs"
            title="Droite"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      <p className="text-[11px] text-center text-slate-400">
        💡 Astuce : Utilisez les touches fléchées ou ZQSD / WASD de votre clavier sur ordinateur !
      </p>

      {/* CONTROLS */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
        <button
          type="button"
          onClick={handleReset}
          className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Recommencer
        </button>
      </div>

      {/* VICTORY OVERLAY */}
      {isCompleted && (
        <div className="p-5 bg-gradient-to-br from-emerald-50 via-teal-50 to-amber-50 border-2 border-emerald-300 rounded-3xl text-center space-y-3 animate-fade-in shadow-md">
          <Trophy className="w-10 h-10 text-emerald-600 mx-auto animate-bounce" />
          <h3 className="text-lg font-black text-emerald-900">Miam ! Objectif Atteint !</h3>
          <p className="text-xs font-bold text-emerald-700">L'escargot a savouré sa récompense en {moves} pas !</p>
          <p className="text-[11px] text-slate-600">
            Temps de parcours : {elapsedSeconds} secondes.
          </p>
        </div>
      )}
    </div>
  );
};
