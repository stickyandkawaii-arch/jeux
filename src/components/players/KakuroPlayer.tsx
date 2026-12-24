import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Trophy, RotateCcw, Clock, Sparkles, Check, Lightbulb, AlertCircle, Delete } from 'lucide-react';
import { PlayerSaveSnapshot } from '../../types';

interface KakuroCellData {
  type: 'clue' | 'play' | 'block';
  rightSum?: number; // horizontal sum to right
  downSum?: number;  // vertical sum down
  solution?: number; // expected digit (1-9)
}

interface KakuroPlayerProps {
  gameData: {
    grid?: KakuroCellData[][];
  } | any;
  onComplete: (score: number, maxScore: number, timeSpent: number, extraStats?: { moves?: number }) => void;
  title: string;
  description: string;
  isPaused?: boolean;
  initialSavedState?: Record<string, any> | null;
  onSaveStateChange?: (snapshot: PlayerSaveSnapshot) => void;
}

// Default 4x4 Kakuro puzzle:
// [Block,      {down:4},    {down:16},   {down:3}]
// [{right:3},  Play(1),     Play(2),     Block   ]
// [{right:17}, Play(3),     Play(9),     Play(5) ]
// [Block,      Block,       {right:7},   Play(1) ] -> etc
const DEFAULT_KAKURO_GRID: KakuroCellData[][] = [
  [
    { type: 'block' },
    { type: 'clue', downSum: 4 },
    { type: 'clue', downSum: 16 },
    { type: 'block' }
  ],
  [
    { type: 'clue', rightSum: 3 },
    { type: 'play', solution: 1 },
    { type: 'play', solution: 2 },
    { type: 'block' }
  ],
  [
    { type: 'clue', rightSum: 10 },
    { type: 'play', solution: 3 },
    { type: 'play', solution: 7 },
    { type: 'block' }
  ],
  [
    { type: 'block' },
    { type: 'block' },
    { type: 'clue', rightSum: 7 },
    { type: 'clue', downSum: 7 }
  ]
];

// Rich 5x5 Kakuro puzzle
const DEFAULT_5X5_KAKURO: KakuroCellData[][] = [
  [
    { type: 'block' },
    { type: 'clue', downSum: 11 },
    { type: 'clue', downSum: 4 },
    { type: 'block' },
    { type: 'block' }
  ],
  [
    { type: 'clue', rightSum: 3 },
    { type: 'play', solution: 2 },
    { type: 'play', solution: 1 },
    { type: 'clue', downSum: 10 },
    { type: 'clue', downSum: 4 }
  ],
  [
    { type: 'clue', rightSum: 16 },
    { type: 'play', solution: 9 },
    { type: 'play', solution: 3 },
    { type: 'play', solution: 4 },
    { type: 'block' }
  ],
  [
    { type: 'block' },
    { type: 'clue', rightSum: 8 },
    { type: 'block' },
    { type: 'play', solution: 6 },
    { type: 'play', solution: 2 }
  ],
  [
    { type: 'block' },
    { type: 'block' },
    { type: 'clue', rightSum: 5 },
    { type: 'play', solution: 1 },
    { type: 'play', solution: 4 }
  ]
];

export const KakuroPlayer: React.FC<KakuroPlayerProps> = ({
  gameData,
  onComplete,
  title,
  description,
  isPaused = false,
  initialSavedState = null,
  onSaveStateChange,
}) => {
  const gridDefinition = useMemo<KakuroCellData[][]>(() => {
    if (gameData?.grid && Array.isArray(gameData.grid) && gameData.grid.length > 0) {
      return gameData.grid;
    }
    return DEFAULT_5X5_KAKURO;
  }, [gameData]);

  const numRows = gridDefinition.length;
  const numCols = gridDefinition[0]?.length || 5;

  const [gridValues, setGridValues] = useState<(number | null)[][]>(() => {
    if (
      Array.isArray(initialSavedState?.gridValues) &&
      initialSavedState!.gridValues.length === numRows &&
      initialSavedState!.gridValues.every((row: any) => Array.isArray(row) && row.length === numCols)
    ) {
      return initialSavedState!.gridValues.map((row: (number | null)[]) => [...row]);
    }
    return Array.from({ length: numRows }, () => Array(numCols).fill(null));
  });

  const [selectedCell, setSelectedCell] = useState<{ r: number; c: number } | null>(() =>
    initialSavedState?.selectedCell && typeof initialSavedState.selectedCell.r === 'number'
      ? initialSavedState.selectedCell
      : null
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
    let playCount = 0;
    let filledCount = 0;
    for (let r = 0; r < numRows; r++) {
      for (let c = 0; c < numCols; c++) {
        if (gridDefinition[r]?.[c]?.type === 'play') {
          playCount++;
          if (gridValues[r]?.[c] !== null) filledCount++;
        }
      }
    }
    const progressPercent = isCompleted
      ? 100
      : playCount > 0
        ? Math.min(99, Math.round((filledCount / playCount) * 100))
        : 0;

    onSaveStateChange({
      progressPercent,
      enteredResponses: gridValues,
      usedHints: Math.max(0, 3 - hintsRemaining),
      gameState: {
        gridValues,
        selectedCell,
        moves,
        elapsedSeconds,
        isCompleted,
        hintsRemaining,
      },
    });
  }, [gridValues, selectedCell, moves, elapsedSeconds, isCompleted, hintsRemaining, gridDefinition, numRows, numCols, onSaveStateChange]);

  // Validation
  const validateGrid = useCallback((currentVals: (number | null)[][]): { valid: boolean; error?: string } => {
    // Check all playable cells
    for (let r = 0; r < numRows; r++) {
      for (let c = 0; c < numCols; c++) {
        const def = gridDefinition[r][c];
        if (def.type === 'play') {
          const val = currentVals[r][c];
          if (!val) return { valid: false, error: "La grille n'est pas encore entièrement remplie." };
          if (def.solution !== undefined && val !== def.solution) {
            return { valid: false, error: "Certains chiffres ne sont pas corrects." };
          }
        }
      }
    }
    return { valid: true };
  }, [gridDefinition, numRows, numCols]);

  const handleCellSelect = (r: number, c: number) => {
    if (isCompleted || isPaused) return;
    if (gridDefinition[r][c].type !== 'play') return;
    setSelectedCell({ r, c });
    setErrorMessage(null);
  };

  const handleInputDigit = (digit: number | null) => {
    if (!selectedCell || isCompleted || isPaused) return;
    const { r, c } = selectedCell;
    if (gridDefinition[r][c].type !== 'play') return;

    setMoves(prev => prev + 1);
    const newVals = gridValues.map(row => [...row]);
    newVals[r][c] = digit;
    setGridValues(newVals);
    setErrorMessage(null);

    // Auto check if complete
    const res = validateGrid(newVals);
    if (res.valid) {
      setIsCompleted(true);
      onComplete(100, 100, elapsedSeconds, { moves: moves + 1 });
    }
  };

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!selectedCell || isCompleted || isPaused) return;
      if (e.key >= '1' && e.key <= '9') {
        handleInputDigit(parseInt(e.key, 10));
      } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        handleInputDigit(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedCell, isCompleted, isPaused, gridValues]);

  const handleCheck = () => {
    const res = validateGrid(gridValues);
    if (res.valid) {
      setIsCompleted(true);
      onComplete(100, 100, elapsedSeconds, { moves });
    } else {
      setErrorMessage(res.error || "La grille comporte des erreurs ou n'est pas complète.");
    }
  };

  const handleHint = () => {
    if (hintsRemaining <= 0 || isCompleted) return;
    for (let r = 0; r < numRows; r++) {
      for (let c = 0; c < numCols; c++) {
        const def = gridDefinition[r][c];
        if (def.type === 'play' && def.solution !== undefined && gridValues[r][c] !== def.solution) {
          const newVals = gridValues.map(row => [...row]);
          newVals[r][c] = def.solution;
          setGridValues(newVals);
          setHintsRemaining(prev => prev - 1);
          setSelectedCell({ r, c });
          setErrorMessage(null);
          const res = validateGrid(newVals);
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
    setGridValues(Array.from({ length: numRows }, () => Array(numCols).fill(null)));
    setSelectedCell(null);
    setMoves(0);
    setIsCompleted(false);
    setErrorMessage(null);
  };

  return (
    <div className="w-full max-w-xl mx-auto bg-white rounded-3xl p-4 sm:p-6 shadow-sm border border-[#FFE3E8] space-y-5">
      {/* HEADER */}
      <div className="text-center space-y-1">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-50 text-amber-800 rounded-full text-xs font-black">
          <Sparkles className="w-3.5 h-3.5" /> Kakuro Mathématique
        </div>
        <h2 className="text-base sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-snug">{title}</h2>
        <p className="text-xs sm:text-sm text-slate-500 leading-relaxed whitespace-pre-line">{description?.trim() || "Remplis les cases avec des chiffres de 1 à 9 sans répétition pour atteindre chaque somme !"}</p>
      </div>

      {/* STATS */}
      <div className="flex items-center justify-between gap-2 p-3 bg-slate-50 rounded-2xl border border-slate-200 text-xs font-bold text-slate-600">
        <span className="flex items-center gap-1">
          <Clock className="w-3.5 h-3.5 text-amber-500" />
          {Math.floor(elapsedSeconds / 60)}m {elapsedSeconds % 60}s
        </span>
        <span>•</span>
        <span>{moves} coups</span>
        {selectedCell && (
          <span className="text-amber-700 bg-amber-100 px-2 py-0.5 rounded-lg">
            Case sélectionnée (L{selectedCell.r + 1}, C{selectedCell.c + 1})
          </span>
        )}
      </div>

      {/* ERROR MESSAGE */}
      {errorMessage && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl text-xs font-bold flex items-center gap-2 animate-fade-in">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* KAKURO GRID */}
      <div className="flex justify-center select-none py-2">
        <div className="inline-block bg-slate-800 p-2 rounded-2xl shadow-md">
          <div 
            className="grid gap-1 bg-slate-800"
            style={{ gridTemplateColumns: `repeat(${numCols}, minmax(0, 1fr))` }}
          >
            {gridDefinition.map((row, r) =>
              row.map((cell, c) => {
                if (cell.type === 'block') {
                  return (
                    <div
                      key={`block-${r}-${c}`}
                      className="w-12 h-12 sm:w-14 sm:h-14 bg-slate-900 rounded-lg flex items-center justify-center text-slate-700"
                    />
                  );
                }

                if (cell.type === 'clue') {
                  return (
                    <div
                      key={`clue-${r}-${c}`}
                      className="w-12 h-12 sm:w-14 sm:h-14 bg-slate-800 border border-slate-700 rounded-lg relative overflow-hidden text-[10px] sm:text-xs font-black text-amber-300"
                    >
                      {/* Diagonal divider line */}
                      <div className="absolute inset-0 border-t border-slate-600 origin-top-left transform rotate-45 scale-[1.42]" />
                      {/* Top Right Sum (Across) */}
                      {cell.rightSum !== undefined && (
                        <div className="absolute top-1 right-1 leading-none text-right">
                          {cell.rightSum}
                        </div>
                      )}
                      {/* Bottom Left Sum (Down) */}
                      {cell.downSum !== undefined && (
                        <div className="absolute bottom-1 left-1 leading-none text-left text-sky-300">
                          {cell.downSum}
                        </div>
                      )}
                    </div>
                  );
                }

                // Playable cell
                const isSelected = selectedCell?.r === r && selectedCell?.c === c;
                const val = gridValues[r][c];

                return (
                  <button
                    key={`play-${r}-${c}`}
                    type="button"
                    onClick={() => handleCellSelect(r, c)}
                    disabled={isCompleted}
                    className={`w-12 h-12 sm:w-14 sm:h-14 rounded-lg font-black text-base sm:text-lg flex items-center justify-center transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-amber-100 text-amber-900 border-2 border-amber-500 shadow-md scale-105 z-10'
                        : val !== null
                        ? 'bg-white text-slate-800 hover:bg-amber-50 border border-slate-200'
                        : 'bg-stone-50 hover:bg-amber-50 border border-slate-200'
                    }`}
                  >
                    {val || ''}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* NUMERIC KEYPAD */}
      <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 space-y-2">
        <div className="text-[11px] font-bold text-slate-500 text-center">
          Sélectionne une case puis tape un chiffre (1 à 9) :
        </div>
        <div className="flex items-center justify-center gap-1.5 sm:gap-2 flex-wrap">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => (
            <button
              key={d}
              type="button"
              onClick={() => handleInputDigit(d)}
              disabled={!selectedCell || isCompleted}
              className="w-9 h-9 sm:w-11 sm:h-11 bg-white hover:bg-amber-100 border-2 border-slate-200 hover:border-amber-400 rounded-xl font-black text-sm sm:text-base text-slate-800 flex items-center justify-center transition-all active:scale-95 disabled:opacity-40 cursor-pointer shadow-2xs"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={() => handleInputDigit(null)}
            disabled={!selectedCell || isCompleted}
            className="px-3 h-9 sm:h-11 bg-rose-50 hover:bg-rose-100 border-2 border-rose-200 text-rose-700 rounded-xl font-bold text-xs flex items-center gap-1 transition-all active:scale-95 disabled:opacity-40 cursor-pointer shadow-2xs"
            title="Effacer"
          >
            <Delete className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ACTION CONTROLS */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
        <button
          type="button"
          onClick={handleCheck}
          disabled={isCompleted}
          className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-black flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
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
        <div className="p-5 bg-gradient-to-br from-amber-50 via-orange-50 to-pink-50 border-2 border-amber-300 rounded-3xl text-center space-y-3 animate-fade-in shadow-md">
          <Trophy className="w-10 h-10 text-amber-600 mx-auto animate-bounce" />
          <h3 className="text-lg font-black text-amber-900">Bravo ! Kakuro Résolu !</h3>
          <p className="text-xs font-bold text-amber-700">Toutes les sommes de chiffres concordent parfaitement !</p>
          <p className="text-[11px] text-slate-600">
            Terminé en {moves} coups et {elapsedSeconds} secondes.
          </p>
        </div>
      )}
    </div>
  );
};
