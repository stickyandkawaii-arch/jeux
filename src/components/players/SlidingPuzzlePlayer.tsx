import React, { useState, useEffect } from 'react';
import { Trophy, RefreshCw, Pause, Play } from 'lucide-react';
import { ProtectedWatermarkOverlay } from '../ProtectedWatermarkOverlay';
import { getGamesSalonPath, navigateToPath } from '../../utils/appRouter';

import { useRef } from 'react';
import { PlayerSaveSnapshot } from '../../types';

interface SlidingPuzzlePlayerProps {
  gameData: any;
  title: string;
  description: string;
  onComplete: (score: number, maxScore: number, timeSpent: number, extraStats?: { moves?: number }) => void;
  isFullScreen?: boolean;
  isPaused?: boolean;
  initialSavedState?: Record<string, any> | null;
  onSaveStateChange?: (snapshot: PlayerSaveSnapshot) => void;
}

export const SlidingPuzzlePlayer: React.FC<SlidingPuzzlePlayerProps> = ({
  gameData,
  title,
  description,
  onComplete,
  isFullScreen = false,
  isPaused: externalPaused = false,
  initialSavedState = null,
  onSaveStateChange,
}) => {
  const initialImageUrl = gameData?.imageUrl || '/assets/logo.png';
  const showGuide = gameData?.showGuide !== undefined ? gameData.showGuide : true;
  const [gridSize, setGridSize] = useState<number>(() =>
    typeof initialSavedState?.gridSize === 'number' && initialSavedState.gridSize >= 3
      ? initialSavedState.gridSize
      : gameData?.gridSize || 3
  );
  const totalTiles = gridSize * gridSize;
  const winningState = Array.from({ length: totalTiles }, (_, i) => i === totalTiles - 1 ? null : i);

  const hasRestorableBoard = Boolean(
    Array.isArray(initialSavedState?.board) &&
      initialSavedState!.board.length === gridSize * gridSize
  );
  const skipInitialShuffleRef = useRef<boolean>(hasRestorableBoard);

  const [activeImageUrl, setActiveImageUrl] = useState<string>(initialImageUrl);
  const [board, setBoard] = useState<(number | null)[]>(() =>
    hasRestorableBoard ? initialSavedState!.board : []
  );
  const [moves, setMoves] = useState(() =>
    hasRestorableBoard && typeof initialSavedState?.moves === 'number' ? initialSavedState.moves : 0
  );
  const [seconds, setSeconds] = useState(() =>
    hasRestorableBoard && typeof initialSavedState?.seconds === 'number' ? initialSavedState.seconds : 0
  );
  const [isCompleted, setIsCompleted] = useState(() =>
    hasRestorableBoard ? Boolean(initialSavedState?.isCompleted) : false
  );
  const [timerActive, setTimerActive] = useState(true);
  const [localPaused, setLocalPaused] = useState(false);
  const isPaused = externalPaused || localPaused;
  const [imageAspectRatio, setImageAspectRatio] = useState<number | null>(null);

  useEffect(() => {
    const rawUrl = gameData?.imageUrl || '/assets/logo.png';
    const img = new Image();
    img.onload = () => {
      setActiveImageUrl(rawUrl);
      setImageAspectRatio(img.naturalWidth / img.naturalHeight);
    };
    img.onerror = () => {
      // If image failed to load or link is dead, fallback to local logo safely
      setActiveImageUrl('/assets/logo.png');
      setImageAspectRatio(1);
    };
    img.src = rawUrl;
  }, [gameData?.imageUrl]);

  // Initialize and shuffle board ensuring it's solvable
  const initBoard = (customSize = gridSize) => {
    const tiles = customSize * customSize;
    const targetWinState = Array.from({ length: tiles }, (_, i) => i === tiles - 1 ? null : i);
    let current = [...targetWinState];
    for (let i = 0; i < 150; i++) {
      const emptyIdx = current.indexOf(null);
      const validMoves = [];
      const row = Math.floor(emptyIdx / customSize);
      const col = emptyIdx % customSize;

      if (row > 0) validMoves.push(emptyIdx - customSize);
      if (row < customSize - 1) validMoves.push(emptyIdx + customSize);
      if (col > 0) validMoves.push(emptyIdx - 1);
      if (col < customSize - 1) validMoves.push(emptyIdx + 1);

      const randomMove = validMoves[Math.floor(Math.random() * validMoves.length)];
      current[emptyIdx] = current[randomMove];
      current[randomMove] = null;
    }

    if (JSON.stringify(current) === JSON.stringify(targetWinState)) {
      const temp = current[0];
      current[0] = current[1];
      current[1] = temp;
    }

    setBoard(current);
    setMoves(0);
    setSeconds(0);
    setIsCompleted(false);
    setTimerActive(true);
  };

  useEffect(() => {
    if (skipInitialShuffleRef.current) {
      skipInitialShuffleRef.current = false;
      return;
    }
    initBoard(gridSize);
  }, [gameData, gridSize]);

  useEffect(() => {
    let interval: any;
    if (timerActive && !isCompleted && !isPaused) {
      interval = setInterval(() => {
        setSeconds(s => s + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [timerActive, isCompleted, isPaused]);

  useEffect(() => {
    if (!onSaveStateChange || board.length === 0) return;
    if (moves === 0 && seconds < 1 && !isCompleted) return;
    let correctTiles = 0;
    for (let i = 0; i < board.length; i++) {
      if (board[i] === winningState[i]) correctTiles++;
    }
    const progressPercent = isCompleted
      ? 100
      : Math.min(95, Math.max(moves > 0 ? 5 : 2, Math.round((correctTiles / Math.max(1, board.length)) * 95)));
    onSaveStateChange({
      progressPercent,
      selectedDifficulty: `${gridSize}x${gridSize}`,
      gameState: {
        gridSize,
        board,
        moves,
        seconds,
        isCompleted,
      },
    });
  }, [board, moves, seconds, isCompleted, gridSize, onSaveStateChange]);

  const handleTileClick = (index: number) => {
    if (isCompleted || isPaused) return;
    const emptyIdx = board.indexOf(null);
    const row = Math.floor(index / gridSize);
    const col = index % gridSize;
    const emptyRow = Math.floor(emptyIdx / gridSize);
    const emptyCol = emptyIdx % gridSize;

    const isAdjacent = (Math.abs(row - emptyRow) + Math.abs(col - emptyCol)) === 1;

    if (isAdjacent) {
      const newBoard = [...board];
      newBoard[emptyIdx] = newBoard[index];
      newBoard[index] = null;
      setBoard(newBoard);
      const newMoves = moves + 1;
      setMoves(newMoves);

      if (JSON.stringify(newBoard) === JSON.stringify(winningState)) {
        setIsCompleted(true);
        setTimerActive(false);
        setBoard(winningState);
        const score = Math.max(50, 100 - Math.floor(newMoves / 2) - Math.floor(seconds / 5));
        setTimeout(() => {
          onComplete(score, 100, seconds, { moves: newMoves });
        }, 1500);
      }
    }
  };

  return (
    <div 
      className={`w-full max-w-4xl mx-auto bg-white rounded-3xl select-none ${isFullScreen ? 'p-2 sm:p-4 border-0 shadow-none' : 'border-2 border-sky-200 shadow-xl p-6 sm:p-10 md:p-12'}`}
      onContextMenu={(e) => e.preventDefault()}
    >
      {!isFullScreen && (
        <div className="text-center mb-6 sm:mb-8">
          <span className="text-xs font-extrabold uppercase tracking-wider bg-sky-100 text-sky-900 px-4 py-1.5 rounded-full inline-block mb-3 shadow-2xs">
            Puzzle Coulissant 🧩✨
          </span>
          <h2 className="text-base sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-snug">{title}</h2>
          {description?.trim() && (
            <p className="text-slate-600 text-sm sm:text-base mt-2 max-w-2xl mx-auto font-medium leading-relaxed whitespace-pre-line">{description}</p>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F0F7FF] px-6 py-4 rounded-2xl mb-6 text-sm font-bold text-slate-800 border border-sky-200 shadow-xs max-w-2xl mx-auto">
        <div className="flex items-center gap-4">
          <div>Mouvements : <span className="text-sky-600 font-extrabold text-lg">{moves}</span></div>
          <div className="hidden sm:block text-sky-200">|</div>
          <div>Temps : <span className="text-emerald-600 font-extrabold text-lg">{seconds}s</span></div>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            onClick={() => setLocalPaused(prev => !prev)}
            className="flex items-center gap-2 text-xs sm:text-sm px-4 py-2 bg-white hover:bg-amber-50 text-amber-700 border border-amber-200 rounded-xl transition-colors font-bold shadow-2xs cursor-pointer w-full sm:w-auto justify-center"
          >
            {localPaused ? (
              <>
                <Play className="w-4 h-4 text-amber-500 fill-current" /> Reprendre
              </>
            ) : (
              <>
                <Pause className="w-4 h-4 text-amber-500" /> Pause
              </>
            )}
          </button>
          <button
            onClick={() => {
              setLocalPaused(false);
              initBoard();
            }}
            className="flex items-center gap-2 text-xs sm:text-sm px-4 py-2 bg-white hover:bg-sky-50 text-sky-900 border border-sky-200 rounded-xl transition-colors font-bold shadow-2xs cursor-pointer w-full sm:w-auto justify-center"
          >
            <RefreshCw className="w-4 h-4 text-sky-500" /> Recommencer
          </button>
        </div>
      </div>

      {/* Choice of number of pieces */}
      {!isFullScreen && (
        <div className="flex items-center justify-center gap-2 mb-6 max-w-2xl mx-auto">
          <span className="text-xs font-bold text-slate-600 mr-1">Pièces :</span>
          {[
            { size: 3, label: '3x3 (8 pièces)' },
            { size: 4, label: '4x4 (15 pièces)' },
            { size: 5, label: '5x5 (24 pièces)' }
          ].map(opt => (
            <button
              key={opt.size}
              onClick={() => {
                setGridSize(opt.size);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer border ${
                gridSize === opt.size
                  ? 'bg-sky-500 text-white border-sky-600 shadow-xs scale-105'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-sky-50'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}

      {/* Fluid responsive puzzle grid with seamless tiles and sky blue frame */}
      <div 
        className={`relative w-full max-w-md sm:max-w-lg md:max-w-xl mx-auto transition-all duration-300 select-none ${isPaused ? 'blur-md pointer-events-none' : ''}`}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div 
          className="grid gap-0 w-full bg-slate-900 p-0 rounded-2xl overflow-hidden shadow-2xl border-4 border-sky-200 relative select-none"
          onContextMenu={(e) => e.preventDefault()}
          style={{ 
            aspectRatio: imageAspectRatio || 1,
            gridTemplateColumns: `repeat(${gridSize}, 1fr)`,
            gridTemplateRows: `repeat(${gridSize}, 1fr)`,
            backgroundImage: showGuide && activeImageUrl ? `url("${activeImageUrl}")` : 'none',
            backgroundSize: '100% 100%'
          }}
        >
        {isCompleted && activeImageUrl ? (
          <div 
            className="relative w-full h-full col-span-full row-span-full animate-fade-in flex items-center justify-center bg-slate-950 select-none"
            onContextMenu={(e) => e.preventDefault()}
          >
            <img
              src={activeImageUrl}
              alt={title}
              draggable={false}
              className="w-full h-full object-cover select-none pointer-events-none"
            />
            {/* Filigrane de protection Sticky & Kawaii */}
            <ProtectedWatermarkOverlay label="Sticky and Kawaii" showTag={false} />
            <div className="absolute top-3 right-3 z-20 bg-emerald-600/90 backdrop-blur-xs text-white text-xs font-black px-3 py-1.5 rounded-full shadow-md flex items-center gap-1.5 animate-bounce">
              <span>✨ Reconstitué !</span>
            </div>
          </div>
        ) : (
          board.map((tileIndex, idx) => {
          if (tileIndex === null && !isCompleted) {
            return <div key={idx} className="w-full h-full bg-slate-950/90"></div>;
          }

          const currentTileIndex = (isCompleted && tileIndex === null) ? totalTiles - 1 : tileIndex;
          if (currentTileIndex === null) return <div key={idx} className={`w-full h-full ${showGuide ? 'bg-transparent' : 'bg-slate-950'}`}></div>;

          const origRow = Math.floor(currentTileIndex / gridSize);
          const origCol = currentTileIndex % gridSize;

          return (
            <button
              key={idx}
              onClick={() => handleTileClick(idx)}
              disabled={isCompleted}
              className="relative w-full h-full rounded-none overflow-hidden cursor-pointer transition-none border-0 focus:outline-none bg-cover bg-no-repeat"
              style={{
                backgroundImage: activeImageUrl ? `url("${activeImageUrl}")` : undefined,
                backgroundSize: `${gridSize * 100}% ${gridSize * 100}%`,
                backgroundPosition: `${(origCol / (gridSize - 1)) * 100}% ${(origRow / (gridSize - 1)) * 100}%`,
                backgroundColor: activeImageUrl ? '#fdf2f8' : '#38bdf8',
                opacity: showGuide ? 0.85 : 1
              }}
            >
              {!activeImageUrl && (
                <div className="absolute inset-0 flex items-center justify-center text-white font-extrabold text-2xl sm:text-3xl">
                  {currentTileIndex + 1}
                </div>
              )}
              {activeImageUrl && !isCompleted && (
                <span className="absolute top-1.5 right-1.5 bg-black/70 backdrop-blur-xs text-white text-[10px] sm:text-xs font-extrabold px-1.5 py-0.5 rounded shadow-sm">
                  {currentTileIndex + 1}
                </span>
              )}
            </button>
          );
        })
        )}
        </div>
      </div>

      {isCompleted && (
        <div className="mt-8 sm:mt-10 max-w-xl mx-auto p-6 sm:p-8 bg-emerald-50 border-2 border-emerald-200 rounded-3xl text-center animate-fade-in shadow-xl space-y-4">
          <Trophy className="w-16 h-16 text-emerald-600 mx-auto mb-1 animate-bounce" />
          <h3 className="text-xl sm:text-2xl font-extrabold text-emerald-900">Félicitations ! Puzzle Résolu !</h3>
          <p className="text-emerald-700 text-sm sm:text-base font-medium">
            Terminé en <span className="font-bold">{moves} mouvements</span> et <span className="font-bold">{seconds} secondes</span> !
          </p>
          <div className="inline-block bg-emerald-600 text-white font-extrabold text-base sm:text-lg px-6 py-2.5 rounded-2xl shadow-md">
            Score : 100 / 100 🌿🌟
          </div>

          <div className="flex gap-3 pt-2">
            <button
              onClick={() => initBoard()}
              className="flex-1 py-3 bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold rounded-2xl text-sm transition-colors cursor-pointer shadow-2xs"
            >
              Rejouer
            </button>
            <button
              onClick={() => {
                navigateToPath(getGamesSalonPath());
              }}
              className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-2xl text-sm transition-colors cursor-pointer shadow-md"
            >
              Quitter
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
