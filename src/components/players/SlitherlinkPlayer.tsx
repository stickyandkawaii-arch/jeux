import React, { useState, useEffect, useRef } from 'react';
import { RefreshCw, Lightbulb } from 'lucide-react';
import { PlayerSaveSnapshot } from '../../types';

interface SlitherlinkPlayerProps {
  gameData?: any;
  title: string;
  description: string;
  onComplete: (score: number, maxScore: number, timeSpent: number) => void;
  isPaused?: boolean;
  initialSavedState?: Record<string, any> | null;
  onSaveStateChange?: (snapshot: PlayerSaveSnapshot) => void;
}

// 4x4 Cells = 5x5 Dots Slitherlink
// Clues inside cells (null = no clue):
const DEFAULT_CLUES = [
  [3, null, 2, null],
  [null, 3, null, 2],
  [2, null, 3, null],
  [null, 2, null, 3]
];

const SOLUTION_H = [
  [1, 1, 1, 0],
  [0, 1, 0, 1],
  [1, 0, 1, 0],
  [0, 1, 0, 1],
  [1, 1, 1, 0]
];

const SOLUTION_V = [
  [1, 0, 0, 1, 0],
  [1, 0, 1, 0, 1],
  [0, 1, 0, 1, 1],
  [1, 0, 0, 0, 1]
];

export const SlitherlinkPlayer: React.FC<SlitherlinkPlayerProps> = ({
  gameData,
  title,
  description,
  onComplete,
  isPaused = false,
  initialSavedState = null,
  onSaveStateChange,
}) => {
  const clues: (number | null)[][] = gameData?.clues || DEFAULT_CLUES;
  const numRows = clues.length; // 4
  const numCols = clues[0].length; // 4

  // State of horizontal edges: (numRows + 1) x numCols (0: none, 1: line, 2: cross)
  const [hEdges, setHEdges] = useState<number[][]>(() => {
    if (
      Array.isArray(initialSavedState?.hEdges) &&
      initialSavedState!.hEdges.length === numRows + 1 &&
      initialSavedState!.hEdges.every((row: any) => Array.isArray(row) && row.length === numCols)
    ) {
      return initialSavedState!.hEdges.map((row: number[]) => [...row]);
    }
    return Array.from({ length: numRows + 1 }, () => Array(numCols).fill(0));
  });

  // State of vertical edges: numRows x (numCols + 1) (0: none, 1: line, 2: cross)
  const [vEdges, setVEdges] = useState<number[][]>(() => {
    if (
      Array.isArray(initialSavedState?.vEdges) &&
      initialSavedState!.vEdges.length === numRows &&
      initialSavedState!.vEdges.every((row: any) => Array.isArray(row) && row.length === numCols + 1)
    ) {
      return initialSavedState!.vEdges.map((row: number[]) => [...row]);
    }
    return Array.from({ length: numRows }, () => Array(numCols + 1).fill(0));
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
    let clueCells = 0;
    let satisfiedClueCells = 0;
    for (let r = 0; r < numRows; r++) {
      for (let c = 0; c < numCols; c++) {
        const clue = clues[r][c];
        if (clue !== null) {
          clueCells++;
          const sum =
            (hEdges[r]?.[c] === 1 ? 1 : 0) +
            (hEdges[r + 1]?.[c] === 1 ? 1 : 0) +
            (vEdges[r]?.[c] === 1 ? 1 : 0) +
            (vEdges[r]?.[c + 1] === 1 ? 1 : 0);
          if (sum === clue) satisfiedClueCells++;
        }
      }
    }
    const anyMarked = hEdges.some(row => row.some(v => v !== 0)) || vEdges.some(row => row.some(v => v !== 0));
    const progressPercent = isCompleted
      ? 100
      : clueCells > 0
        ? Math.min(99, Math.max(anyMarked ? 5 : 0, Math.round((satisfiedClueCells / clueCells) * 100)))
        : 0;

    onSaveStateChange({
      progressPercent,
      enteredResponses: { hEdges, vEdges },
      usedHints,
      gameState: {
        hEdges,
        vEdges,
        seconds,
        isCompleted,
        usedHints,
      },
    });
  }, [hEdges, vEdges, seconds, isCompleted, usedHints, clues, numRows, numCols, onSaveStateChange]);

  // Click horizontal edge
  const toggleHEdge = (r: number, c: number) => {
    if (isCompleted || isPaused) return;
    const nextH = hEdges.map(row => [...row]);
    nextH[r][c] = (nextH[r][c] + 1) % 3;
    setHEdges(nextH);
    checkSolution(nextH, vEdges);
  };

  // Click vertical edge
  const toggleVEdge = (r: number, c: number) => {
    if (isCompleted || isPaused) return;
    const nextV = vEdges.map(row => [...row]);
    nextV[r][c] = (nextV[r][c] + 1) % 3;
    setVEdges(nextV);
    checkSolution(hEdges, nextV);
  };

  const checkSolution = (currH: number[][], currV: number[][]) => {
    for (let r = 0; r < numRows; r++) {
      for (let c = 0; c < numCols; c++) {
        const clue = clues[r][c];
        if (clue !== null) {
          const top = currH[r][c] === 1 ? 1 : 0;
          const bottom = currH[r + 1][c] === 1 ? 1 : 0;
          const left = currV[r][c] === 1 ? 1 : 0;
          const right = currV[r][c + 1] === 1 ? 1 : 0;
          const sum = top + bottom + left + right;
          if (sum !== clue) return;
        }
      }
    }

    for (let r = 0; r <= numRows; r++) {
      for (let c = 0; c <= numCols; c++) {
        let deg = 0;
        if (c < numCols && currH[r][c] === 1) deg++;
        if (c > 0 && currH[r][c - 1] === 1) deg++;
        if (r < numRows && currV[r][c] === 1) deg++;
        if (r > 0 && currV[r - 1][c] === 1) deg++;
        if (deg !== 0 && deg !== 2) return;
      }
    }

    const totalLinesH = currH.flat().filter(e => e === 1).length;
    const totalLinesV = currV.flat().filter(e => e === 1).length;
    if (totalLinesH + totalLinesV < 8) return;

    setIsCompleted(true);
    onComplete(100, 100, seconds);
  };

  const handleHint = () => {
    for (let r = 0; r <= numRows; r++) {
      for (let c = 0; c < numCols; c++) {
        if (SOLUTION_H[r] && SOLUTION_H[r][c] === 1 && hEdges[r][c] !== 1) {
          const nextH = hEdges.map(row => [...row]);
          nextH[r][c] = 1;
          setHEdges(nextH);
          setUsedHints(prev => prev + 1);
          setHintMessage(`Indice : un segment horizontal de boucle a été tracé !`);
          if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
          hintTimerRef.current = window.setTimeout(() => setHintMessage(null), 3000);
          return;
        }
      }
    }
  };

  const handleReset = () => {
    setHEdges(Array.from({ length: numRows + 1 }, () => Array(numCols).fill(0)));
    setVEdges(Array.from({ length: numRows }, () => Array(numCols + 1).fill(0)));
    setSeconds(0);
    setUsedHints(0);
    setIsCompleted(false);
  };

  return (
    <div className="w-full max-w-2xl mx-auto bg-white rounded-3xl p-6 sm:p-8 shadow-md border border-slate-100 flex flex-col items-center">
      {/* Title */}
      <div className="text-center mb-4">
        <h2 className="text-base sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-snug flex items-center justify-center gap-2">
          <span>➰</span> {title}
        </h2>
        {description?.trim() && (
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1 leading-relaxed whitespace-pre-line">{description}</p>
        )}
      </div>

      {/* Rules */}
      <div className="w-full bg-indigo-50/70 border border-indigo-200 p-3 rounded-2xl mb-4 text-[11px] text-indigo-900 space-y-0.5">
        <span className="font-bold">Règle :</span> Relie les points pour former une unique boucle fermée continue sans croisement. Les chiffres indiquent combien de côtés de la case font partie de la boucle.
      </div>

      {/* Stats bar */}
      <div className="w-full flex items-center justify-between bg-indigo-50/80 border border-indigo-100 px-4 py-2.5 rounded-2xl mb-6 text-xs sm:text-sm font-bold text-indigo-900">
        <div>Boucle continue</div>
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

      {/* Slitherlink Grid */}
      <div className="bg-slate-50 p-6 rounded-3xl border border-slate-200 shadow-inner mb-4 select-none">
        {Array.from({ length: numRows }).map((_, r) => (
          <React.Fragment key={r}>
            {/* Dots row and horizontal edges */}
            <div className="flex items-center">
              {Array.from({ length: numCols }).map((_, c) => {
                const hState = hEdges[r][c];
                return (
                  <React.Fragment key={c}>
                    {/* Dot */}
                    <div className="w-3.5 h-3.5 rounded-full bg-slate-800 shrink-0 shadow-xs" />
                    {/* Horizontal Edge */}
                    <button
                      onClick={() => toggleHEdge(r, c)}
                      className="w-12 sm:w-16 h-6 flex items-center justify-center cursor-pointer group"
                      title="Cliquer pour segment"
                    >
                      {hState === 1 ? (
                        <div className="w-full h-1.5 bg-indigo-600 rounded-full shadow-xs" />
                      ) : hState === 2 ? (
                        <span className="text-slate-400 font-bold text-xs">×</span>
                      ) : (
                        <div className="w-full h-0.5 bg-slate-200 group-hover:bg-amber-300 transition-colors" />
                      )}
                    </button>
                  </React.Fragment>
                );
              })}
              {/* Last dot on right */}
              <div className="w-3.5 h-3.5 rounded-full bg-slate-800 shrink-0 shadow-xs" />
            </div>

            {/* Vertical edges row with cell clues */}
            <div className="flex items-center">
              {Array.from({ length: numCols }).map((_, c) => {
                const vState = vEdges[r][c];
                const clue = clues[r][c];
                return (
                  <React.Fragment key={c}>
                    {/* Vertical Edge */}
                    <button
                      onClick={() => toggleVEdge(r, c)}
                      className="w-3.5 h-12 sm:h-16 flex items-center justify-center cursor-pointer group shrink-0"
                      title="Cliquer pour segment"
                    >
                      {vState === 1 ? (
                        <div className="h-full w-1.5 bg-indigo-600 rounded-full shadow-xs" />
                      ) : vState === 2 ? (
                        <span className="text-slate-400 font-bold text-xs">×</span>
                      ) : (
                        <div className="h-full w-0.5 bg-slate-200 group-hover:bg-amber-300 transition-colors" />
                      )}
                    </button>

                    {/* Cell clue content */}
                    <div className="w-12 sm:w-16 h-12 sm:h-16 flex items-center justify-center font-black text-slate-700 text-lg sm:text-xl">
                      {clue !== null ? clue : ''}
                    </div>
                  </React.Fragment>
                );
              })}
              {/* Last vertical edge on right */}
              {(() => {
                const vStateRight = vEdges[r][numCols];
                return (
                  <button
                    onClick={() => toggleVEdge(r, numCols)}
                    className="w-3.5 h-12 sm:h-16 flex items-center justify-center cursor-pointer group shrink-0"
                    title="Cliquer pour segment"
                  >
                    {vStateRight === 1 ? (
                      <div className="h-full w-1.5 bg-indigo-600 rounded-full shadow-xs" />
                    ) : vStateRight === 2 ? (
                      <span className="text-slate-400 font-bold text-xs">×</span>
                    ) : (
                      <div className="h-full w-0.5 bg-slate-200 group-hover:bg-amber-300 transition-colors" />
                    )}
                  </button>
                );
              })()}
            </div>
          </React.Fragment>
        ))}

        {/* Final bottom dots row and horizontal edges */}
        <div className="flex items-center">
          {Array.from({ length: numCols }).map((_, c) => {
            const hState = hEdges[numRows][c];
            return (
              <React.Fragment key={c}>
                <div className="w-3.5 h-3.5 rounded-full bg-slate-800 shrink-0 shadow-xs" />
                <button
                  onClick={() => toggleHEdge(numRows, c)}
                  className="w-12 sm:w-16 h-6 flex items-center justify-center cursor-pointer group"
                  title="Cliquer pour segment"
                >
                  {hState === 1 ? (
                    <div className="w-full h-1.5 bg-indigo-600 rounded-full shadow-xs" />
                  ) : hState === 2 ? (
                    <span className="text-slate-400 font-bold text-xs">×</span>
                  ) : (
                    <div className="w-full h-0.5 bg-slate-200 group-hover:bg-amber-300 transition-colors" />
                  )}
                </button>
              </React.Fragment>
            );
          })}
          <div className="w-3.5 h-3.5 rounded-full bg-slate-800 shrink-0 shadow-xs" />
        </div>
      </div>

      <p className="text-[11px] text-slate-400 text-center font-medium">
        Touche un segment pour cycler : Ligne ━ → Croix × → Vide.
      </p>

      {isCompleted && (
        <div className="w-full bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-5 text-center space-y-2 animate-fade-in shadow-xs mt-4">
          <div className="text-3xl">✨</div>
          <h3 className="text-xl font-black text-emerald-800">Boucle Slitherlink Fermée !</h3>
          <p className="text-xs sm:text-sm text-emerald-700 font-medium">
            Tous les indices de case et continuités sont parfaits en {seconds}s.
          </p>
        </div>
      )}
    </div>
  );
};
