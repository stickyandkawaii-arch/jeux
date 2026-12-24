import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Trophy, RotateCcw, Clock, Sparkles, Check, Lightbulb, Search, Eye } from 'lucide-react';

import { PlayerSaveSnapshot } from '../../types';

export interface HiddenItem {
  id: string;
  name: string;
  emoji: string;
  x: number; // percentage 0 - 100
  y: number; // percentage 0 - 100
  found?: boolean;
}

interface HiddenObjectsPlayerProps {
  gameData: {
    sceneTitle?: string;
    sceneBg?: string; // background color or theme
    items?: HiddenItem[];
  } | any;
  onComplete: (score: number, maxScore: number, timeSpent: number, extraStats?: { moves?: number }) => void;
  title: string;
  description: string;
  isPaused?: boolean;
  isFullScreen?: boolean;
  initialSavedState?: Record<string, any> | null;
  onSaveStateChange?: (snapshot: PlayerSaveSnapshot) => void;
}

// Default Kawaii Garden Scene items
const DEFAULT_HIDDEN_ITEMS: HiddenItem[] = [
  { id: 'bell_gold_1', name: 'Cloche Dorée', emoji: '🔔', x: 18, y: 32 },
  { id: 'bell_gold_2', name: 'Cloche Dorée', emoji: '🔔', x: 74, y: 68 },
  { id: 'bell_gold_3', name: 'Cloche Dorée', emoji: '🔔', x: 86, y: 22 },
  { id: 'clover_1', name: 'Trèfle Magique', emoji: '🍀', x: 35, y: 78 },
  { id: 'clover_2', name: 'Trèfle Magique', emoji: '🍀', x: 52, y: 44 },
  { id: 'star_1', name: 'Étoile Céleste', emoji: '⭐', x: 12, y: 15 },
  { id: 'star_2', name: 'Étoile Céleste', emoji: '⭐', x: 62, y: 18 },
  { id: 'strawberry_1', name: 'Fraise Kawaii', emoji: '🍓', x: 28, y: 55 },
  { id: 'strawberry_2', name: 'Fraise Kawaii', emoji: '🍓', x: 82, y: 82 }
];

// Visual scenery decorative background elements
const DECORATIVE_ELEMENTS = [
  { emoji: '🌳', x: 5, y: 50, size: 'text-5xl opacity-40' },
  { emoji: '🏡', x: 88, y: 42, size: 'text-5xl opacity-40' },
  { emoji: '🌸', x: 22, y: 65, size: 'text-2xl opacity-50' },
  { emoji: '🌺', x: 45, y: 25, size: 'text-2xl opacity-50' },
  { emoji: '🌼', x: 68, y: 35, size: 'text-2xl opacity-50' },
  { emoji: '🍄', x: 42, y: 85, size: 'text-2xl opacity-50' },
  { emoji: '🌿', x: 15, y: 88, size: 'text-3xl opacity-40' },
  { emoji: '🌿', x: 75, y: 12, size: 'text-3xl opacity-40' },
  { emoji: '🦋', x: 30, y: 20, size: 'text-2xl opacity-60' },
  { emoji: '☁️', x: 40, y: 8, size: 'text-4xl opacity-30' },
  { emoji: '☀️', x: 85, y: 6, size: 'text-3xl opacity-50' },
  { emoji: '🪨', x: 60, y: 72, size: 'text-2xl opacity-40' },
  { emoji: '🌷', x: 92, y: 88, size: 'text-2xl opacity-50' }
];

export const HiddenObjectsPlayer: React.FC<HiddenObjectsPlayerProps> = ({
  gameData,
  onComplete,
  title,
  description,
  isPaused = false,
  isFullScreen = false,
  initialSavedState = null,
  onSaveStateChange,
}) => {
  const initialItems = useMemo<HiddenItem[]>(() => {
    if (gameData?.items && Array.isArray(gameData.items) && gameData.items.length > 0) {
      return gameData.items;
    }
    return DEFAULT_HIDDEN_ITEMS;
  }, [gameData]);

  const [foundIds, setFoundIds] = useState<Set<string>>(() =>
    Array.isArray(initialSavedState?.foundIds) ? new Set(initialSavedState!.foundIds) : new Set()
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
  const [hintItemId, setHintItemId] = useState<string | null>(null);
  const [hintsRemaining, setHintsRemaining] = useState<number>(() =>
    typeof initialSavedState?.hintsRemaining === 'number' ? initialSavedState.hintsRemaining : 3
  );
  const sceneRef = useRef<HTMLDivElement>(null);

  // Group items by name and emoji for checklist
  const groupedTargets = useMemo(() => {
    const groups: { [key: string]: { name: string; emoji: string; total: number; found: number } } = {};
    initialItems.forEach(item => {
      const key = `${item.name}-${item.emoji}`;
      if (!groups[key]) {
        groups[key] = { name: item.name, emoji: item.emoji, total: 0, found: 0 };
      }
      groups[key].total++;
      if (foundIds.has(item.id)) {
        groups[key].found++;
      }
    });
    return Object.values(groups);
  }, [initialItems, foundIds]);

  // Timer
  useEffect(() => {
    if (isCompleted || isPaused) return;
    const interval = setInterval(() => {
      setElapsedSeconds(prev => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isCompleted, isPaused]);

  useEffect(() => {
    if (!onSaveStateChange) return;
    if (foundIds.size === 0 && moves === 0 && elapsedSeconds < 1 && !isCompleted) return;
    const progressPercent = isCompleted
      ? 100
      : Math.min(95, Math.max(foundIds.size > 0 ? 5 : 2, Math.round((foundIds.size / Math.max(1, initialItems.length)) * 95)));
    onSaveStateChange({
      progressPercent,
      collectedItems: Array.from(foundIds),
      usedHints: Math.max(0, 3 - hintsRemaining),
      gameState: {
        foundIds: Array.from(foundIds),
        moves,
        elapsedSeconds,
        hintsRemaining,
        isCompleted,
      },
    });
  }, [foundIds, moves, elapsedSeconds, hintsRemaining, isCompleted, initialItems.length, onSaveStateChange]);

  const handleSceneClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isCompleted || isPaused || !sceneRef.current) return;

    setMoves(prev => prev + 1);
    const rect = sceneRef.current.getBoundingClientRect();
    const clickX = ((e.clientX - rect.left) / rect.width) * 100;
    const clickY = ((e.clientY - rect.top) / rect.height) * 100;

    // Tolerance radius (around 6% of width/height)
    const threshold = 7;

    let newlyFoundId: string | null = null;
    for (const item of initialItems) {
      if (!foundIds.has(item.id)) {
        const dist = Math.hypot(clickX - item.x, clickY - item.y);
        if (dist <= threshold) {
          newlyFoundId = item.id;
          break;
        }
      }
    }

    if (newlyFoundId) {
      const nextFound = new Set(foundIds);
      nextFound.add(newlyFoundId);
      setFoundIds(nextFound);
      setHintItemId(null);

      // Check victory
      if (nextFound.size === initialItems.length) {
        setIsCompleted(true);
        onComplete(100, 100, elapsedSeconds, { moves: moves + 1 });
      }
    }
  };

  const handleItemClick = (item: HiddenItem, e: React.MouseEvent) => {
    e.stopPropagation();
    if (isCompleted || isPaused || foundIds.has(item.id)) return;

    setMoves(prev => prev + 1);
    const nextFound = new Set(foundIds);
    nextFound.add(item.id);
    setFoundIds(nextFound);
    setHintItemId(null);

    if (nextFound.size === initialItems.length) {
      setIsCompleted(true);
      onComplete(100, 100, elapsedSeconds, { moves: moves + 1 });
    }
  };

  const handleHint = () => {
    if (hintsRemaining <= 0 || isCompleted) return;
    const unfound = initialItems.filter(item => !foundIds.has(item.id));
    if (unfound.length > 0) {
      const randomTarget = unfound[Math.floor(Math.random() * unfound.length)];
      setHintItemId(randomTarget.id);
      setHintsRemaining(prev => prev - 1);
      setTimeout(() => setHintItemId(null), 3000);
    }
  };

  const handleReset = () => {
    setFoundIds(new Set());
    setMoves(0);
    setIsCompleted(false);
    setHintItemId(null);
  };

  return (
    <div className={`w-full max-w-xl mx-auto ${isFullScreen ? 'p-2 sm:p-4 border-0 shadow-none' : 'bg-white rounded-3xl p-4 sm:p-6 shadow-sm border border-[#FFE3E8] space-y-5'}`}>
      {/* HEADER */}
      {!isFullScreen && (
        <div className="text-center space-y-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-50 text-amber-800 rounded-full text-xs font-black">
            <Search className="w-3.5 h-3.5" /> Cherche & Trouve
          </div>
          <h2 className="text-base sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-snug">{title}</h2>
          <p className="text-xs sm:text-sm text-slate-500 leading-relaxed whitespace-pre-line">{description?.trim() || "Explore la scène et clique sur les objets cachés !"}</p>
        </div>
      )}

      {/* STATS */}
      <div className="flex items-center justify-between gap-2 p-3 bg-slate-50 rounded-2xl border border-slate-200 text-xs font-bold text-slate-600">
        <span className="flex items-center gap-1">
          <Clock className="w-3.5 h-3.5 text-amber-500" />
          {Math.floor(elapsedSeconds / 60)}m {elapsedSeconds % 60}s
        </span>
        <span>•</span>
        <span className="text-amber-700 font-extrabold">
          Trouvés : {foundIds.size} / {initialItems.length}
        </span>
      </div>

      {/* TARGETS CHECKLIST */}
      <div className="bg-[#FAFBFD] p-3 rounded-2xl border border-slate-200">
        <div className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider mb-2 text-center">
          Objets à dénicher dans le décor :
        </div>
        <div className="flex items-center justify-center gap-2 sm:gap-3 flex-wrap">
          {groupedTargets.map((group, idx) => {
            const isDone = group.found === group.total;
            return (
              <div
                key={idx}
                className={`px-3 py-1.5 rounded-xl border flex items-center gap-1.5 text-xs font-bold transition-all ${
                  isDone 
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800 opacity-60 line-through'
                    : 'bg-white border-slate-200 text-slate-700 shadow-2xs'
                }`}
              >
                <span className="text-base">{group.emoji}</span>
                <span>{group.name}</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${
                  isDone ? 'bg-emerald-200 text-emerald-900' : 'bg-amber-100 text-amber-800'
                }`}>
                  {group.found}/{group.total}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* INTERACTIVE SCENE / CANVAS */}
      <div
        ref={sceneRef}
        onClick={handleSceneClick}
        className="relative w-full h-80 sm:h-96 rounded-3xl border-2 border-amber-200 overflow-hidden select-none cursor-crosshair shadow-inner bg-gradient-to-b from-[#E2F1FF] via-[#F4F9F2] to-[#E5F5E0]"
        style={{ touchAction: 'manipulation' }}
      >
        {/* Decorative Scenery Elements */}
        {DECORATIVE_ELEMENTS.map((dec, idx) => (
          <div
            key={idx}
            className={`absolute pointer-events-none select-none ${dec.size}`}
            style={{ left: `${dec.x}%`, top: `${dec.y}%`, transform: 'translate(-50%, -50%)' }}
          >
            {dec.emoji}
          </div>
        ))}

        {/* Hidden Objects (Interactive) */}
        {initialItems.map(item => {
          const isFound = foundIds.has(item.id);
          const isHinted = hintItemId === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={(e) => handleItemClick(item, e)}
              className={`absolute transform -translate-x-1/2 -translate-y-1/2 transition-all duration-300 cursor-pointer ${
                isFound
                  ? 'scale-125 z-20'
                  : isHinted
                  ? 'animate-bounce scale-150 z-30'
                  : 'hover:scale-110 active:scale-95'
              }`}
              style={{ left: `${item.x}%`, top: `${item.y}%` }}
              title={isFound ? `${item.name} (Trouvé !)` : item.name}
            >
              <div className="relative flex items-center justify-center">
                {/* Found Ring */}
                {isFound && (
                  <span className="absolute -inset-2 border-2 border-emerald-500 bg-emerald-400/20 rounded-full animate-ping pointer-events-none" />
                )}
                {/* Hint Ring */}
                {isHinted && !isFound && (
                  <span className="absolute -inset-4 border-2 border-amber-500 bg-amber-400/30 rounded-full animate-pulse pointer-events-none" />
                )}

                <span className={`text-2xl sm:text-3xl ${isFound ? 'drop-shadow-md' : 'opacity-85'}`}>
                  {item.emoji}
                </span>

                {isFound && (
                  <span className="absolute -top-2 -right-2 bg-emerald-500 text-white rounded-full p-0.5 shadow-xs">
                    <Check className="w-3 h-3" />
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* CONTROLS */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
        <button
          type="button"
          onClick={handleHint}
          disabled={hintsRemaining <= 0 || isCompleted}
          className="px-4 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-40 cursor-pointer shadow-2xs"
        >
          <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
          <span>Indice ({hintsRemaining})</span>
        </button>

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
        <div className="p-5 bg-gradient-to-br from-amber-50 via-emerald-50 to-pink-50 border-2 border-emerald-300 rounded-3xl text-center space-y-3 animate-fade-in shadow-md">
          <Trophy className="w-10 h-10 text-emerald-600 mx-auto animate-bounce" />
          <h3 className="text-lg font-black text-emerald-900">Incroyable ! Tous les trésors découverts !</h3>
          <p className="text-xs font-bold text-emerald-700">Tu as un œil de lynx ! Les {initialItems.length} objets ont tous été dénichés.</p>
          <p className="text-[11px] text-slate-600">
            Temps de recherche : {elapsedSeconds} secondes en {moves} clics.
          </p>
        </div>
      )}
    </div>
  );
};
