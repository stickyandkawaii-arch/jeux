import React, { useState, useEffect, useRef } from 'react';
import { RefreshCw, Lightbulb } from 'lucide-react';
import { PlayerSaveSnapshot } from '../../types';

interface HitoriPlayerProps {
  gameData?: any;
  title: string;
  description: string;
  onComplete: (score: number, maxScore: number, timeSpent: number) => void;
  isPaused?: boolean;
  initialSavedState?: Record<string, any> | null;
  onSaveStateChange?: (snapshot: PlayerSaveSnapshot) => void;
}

// 5x5 Hitori Grid with duplicates to eliminate
const DEFAULT_HITORI_GRID = [
  [2, 2, 1, 5, 3],
  [2, 3, 1, 4, 5],
  [1, 1, 1, 3, 5],
  [1, 3, 4, 5, 2],
  [4, 5, 5, 4, 1]
];

// Cells to black out (row, col) for this grid:
// (0, 0), (1, 2), (2, 1), (2, 4), (4, 1), (4, 3)
const DEFAULT_BLACKOUT_SOLUTION = [
  [1, 0, 0, 0, 0],
  [0, 0, 1, 0, 0],
  [0, 1, 0, 0, 1],
  [0, 0, 0, 0, 0],
  [0, 1, 0, 1, 0]
];

export const HitoriPlayer: React.FC<HitoriPlayerProps> = ({
  gameData,
  title,
  description,
  onComplete,
  isPaused = false,
  initialSavedState = null,
  onSaveStateChange,
}) => {
  const gridNumbers: number[][] = gameData?.grid || DEFAULT_HITORI_GRID;
  const solutionBlackout: number[][] = gameData?.solution || DEFAULT_BLACKOUT_SOLUTION;
  const size = gridNumbers.length;

  // 0: Unmarked, 1: Blacked out, 2: Circled (white)
  const [cellStates, setCellStates] = useState<number[][]>(() => {
    if (
      Array.isArray(initialSavedState?.cellStates) &&
      initialSavedState!.cellStates.length === size &&
      initialSavedState!.cellStates.every((row: any) => Array.isArray(row) && row.length === size)
    ) {
      return initialSavedState!.cellStates.map((row: number[]) => [...row]);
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
    let totalBlackTarget = 0;
    let matchedBlack = 0;
    let markedCount = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (solutionBlackout[r]?.[c] === 1) {
          totalBlackTarget++;
          if (cellStates[r]?.[c] === 1) matchedBlack++;
        }
        if (cellStates[r]?.[c] !== 0) markedCount++;
      }
    }
    const progressPercent = isCompleted
      ? 100
      : totalBlackTarget > 0
        ? Math.min(99, Math.max(markedCount > 0 ? 5 : 0, Math.round((matchedBlack / totalBlackTarget) * 100)))
        : 0;

    onSaveStateChange({
      progressPercent,
      enteredResponses: cellStates,
      usedHints,
      gameState: {
        cellStates,
        seconds,
        isCompleted,
        usedHints,
      },
    });
  }, [cellStates, seconds, isCompleted, usedHints, solutionBlackout, size, onSaveStateChange]);

  // Click cycles: 0 -> 1 (black) -> 2 (circle) -> 0
  const handleCellClick = (r: number, c: number) => {
    if (isCompleted || isPaused) return;
    const nextStates = cellStates.map(row => [...row]);
    nextStates[r][c] = (nextStates[r][c] + 1) % 3;
    setCellStates(nextStates);

    let solved = true;
    for (let i = 0; i < size; i++) {
      for (let j = 0; j < size; j++) {
        const isBlack = nextStates[i][j] === 1;
        const shouldBeBlack = solutionBlackout[i][j] === 1;
        if (isBlack !== shouldBeBlack) {
          solved = false;
        }
      }
    }

    if (solved) {
      setIsCompleted(true);
      onComplete(100, 100, seconds);
    }
  };

  const handleHint = () => {
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const shouldBeBlack = solutionBlackout[r][c] === 1;
        const isBlack = cellStates[r][c] === 1;
        if (shouldBeBlack !== isBlack) {
          const nextStates = cellStates.map(row => [...row]);
          nextStates[r][c] = shouldBeBlack ? 1 : 2;
          setCellStates(nextStates);
          setUsedHints(prev => prev + 1);
          setHintMessage(`Indice : la case [${r + 1}, ${c + 1}] doit être ${shouldBeBlack ? 'NOIRCIE' : 'CONSERVÉE'} !`);
          if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
          hintTimerRef.current = window.setTimeout(() => setHintMessage(null), 3000);
          return;
        }
      }
    }
  };

  const handleReset = () => {
    setCellStates(Array.from({ length: size }, () => Array(size).fill(0)));
    setSeconds(0);
    setUsedHints(0);
    setIsCompleted(false);
  };

  return (
    <div className="w-full max-w-2xl mx-auto bg-white rounded-3xl p-6 sm:p-8 shadow-md border border-slate-100 flex flex-col items-center">
      {/* Title */}
      <div className="text-center mb-4">
        <h2 className="text-base sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-snug flex items-center justify-center gap-2">
          <span>⬛</span> {title}
        </h2>
        {description?.trim() && (
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1 leading-relaxed whitespace-pre-line">{description}</p>
        )}
      </div>

      {/* Rules pill */}
      <div className="w-full bg-slate-50 border border-slate-200 p-3 rounded-2xl mb-4 text-[11px] text-slate-600 space-y-1">
        <div className="font-black text-slate-800">Règles du Hitori :</div>
        <p>1. Noircis les doublons pour qu'aucun chiffre ne se répète sur une même ligne ou colonne.</p>
        <p>2. Deux cases noires ne peuvent pas se toucher par un côté.</p>
        <p>3. Toutes les cases blanches restantes doivent être connectées entre elles.</p>
      </div>

      {/* Stats bar */}
      <div className="w-full flex items-center justify-between bg-slate-100 px-4 py-2.5 rounded-2xl mb-6 text-xs sm:text-sm font-bold text-slate-800">
        <div>Cases noircies : <span className="font-black text-slate-900">{cellStates.flat().filter(s => s === 1).length}</span></div>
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

      {/* 5x5 Grid */}
      <div className="grid grid-cols-5 gap-2 bg-slate-200 p-3 rounded-2xl border-2 border-slate-300 shadow-md mb-4 select-none">
        {gridNumbers.map((row, r) =>
          row.map((val, c) => {
            const state = cellStates[r][c];
            return (
              <button
                key={`${r}-${c}`}
                onClick={() => handleCellClick(r, c)}
                className={`w-12 h-12 sm:w-14 sm:h-14 rounded-xl font-black text-lg sm:text-xl flex items-center justify-center transition-all cursor-pointer border-2 shadow-2xs ${
                  state === 1
                    ? 'bg-slate-900 text-slate-700 border-slate-950 scale-95 shadow-inner'
                    : state === 2
                    ? 'bg-white text-emerald-600 border-emerald-400 ring-4 ring-emerald-200'
                    : 'bg-white text-slate-800 border-slate-300 hover:border-slate-400'
                }`}
              >
                {val}
              </button>
            );
          })
        )}
      </div>

      <div className="flex items-center gap-4 text-xs font-bold text-slate-500 mb-2">
        <span className="flex items-center gap-1">
          <span className="w-5 h-5 bg-slate-900 rounded-md"></span> Noircie
        </span>
        <span className="flex items-center gap-1">
          <span className="w-5 h-5 bg-white border-2 border-emerald-400 rounded-md"></span> Entourée (Gardée)
        </span>
        <span className="flex items-center gap-1">
          <span className="w-5 h-5 bg-white border border-slate-300 rounded-md"></span> Neutre
        </span>
      </div>

      <p className="text-[11px] text-slate-400 text-center font-medium">
        Touche une case pour cycler : Noircir ⬛ → Entourer 🟢 → Neutre ⬜.
      </p>

      {isCompleted && (
        <div className="w-full bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-5 text-center space-y-2 animate-fade-in shadow-xs mt-4">
          <div className="text-3xl">🎉</div>
          <h3 className="text-xl font-black text-emerald-800">Grille Hitori Résolue !</h3>
          <p className="text-xs sm:text-sm text-emerald-700 font-medium">
            Tous les doublons ont été éliminés sans violer les contraintes de voisinage en {seconds}s.
          </p>
        </div>
      )}
    </div>
  );
};
