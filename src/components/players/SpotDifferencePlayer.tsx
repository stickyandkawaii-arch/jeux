import React, { useState, useEffect, useRef } from 'react';
import { RefreshCw, Lightbulb } from 'lucide-react';
import { PlayerSaveSnapshot } from '../../types';

interface DifferenceItem {
  id: string;
  name: string;
  x: number; // percentage 0-100
  y: number; // percentage 0-100
  radius?: number;
}

interface SpotDifferencePlayerProps {
  gameData?: any;
  title: string;
  description: string;
  onComplete: (score: number, maxScore: number, timeSpent: number) => void;
  isPaused?: boolean;
  isFullScreen?: boolean;
  initialSavedState?: Record<string, any> | null;
  onSaveStateChange?: (snapshot: PlayerSaveSnapshot) => void;
}

const DEFAULT_DIFFERENCES: DifferenceItem[] = [
  { id: 'diff1', name: 'Nœud papillon sur le sapin', x: 42, y: 55, radius: 8 },
  { id: 'diff2', name: 'Couleur du champignon', x: 78, y: 72, radius: 8 },
  { id: 'diff3', name: 'Nuage supplémentaire', x: 22, y: 20, radius: 9 },
  { id: 'diff4', name: 'Étoile brillante', x: 80, y: 25, radius: 8 },
  { id: 'diff5', name: 'Fraise dans l’herbe', x: 18, y: 80, radius: 8 }
];

export const SpotDifferencePlayer: React.FC<SpotDifferencePlayerProps> = ({
  gameData,
  title,
  description,
  onComplete,
  isPaused = false,
  isFullScreen = false,
  initialSavedState = null,
  onSaveStateChange,
}) => {
  const differences: DifferenceItem[] = gameData?.differences || DEFAULT_DIFFERENCES;
  const totalDiffs = differences.length;

  const [foundIds, setFoundIds] = useState<string[]>(() =>
    Array.isArray(initialSavedState?.foundIds) ? initialSavedState!.foundIds : []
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
  const [discoveredHints, setDiscoveredHints] = useState<string[]>(() =>
    Array.isArray(initialSavedState?.discoveredHints) ? initialSavedState!.discoveredHints : []
  );
  const [hintMessage, setHintMessage] = useState<string | null>(null);
  const [clickMissEffect, setClickMissEffect] = useState<{ x: number; y: number } | null>(null);
  const hintTimerRef = useRef<number | null>(null);
  const missTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
      if (missTimerRef.current !== null) window.clearTimeout(missTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (isCompleted || isPaused) return;
    const timer = window.setInterval(() => setSeconds(s => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [isCompleted, isPaused]);

  useEffect(() => {
    if (!onSaveStateChange) return;
    const progressPercent = isCompleted
      ? 100
      : totalDiffs > 0
        ? Math.min(99, Math.round((foundIds.length / totalDiffs) * 100))
        : 0;

    onSaveStateChange({
      progressPercent,
      collectedItems: foundIds,
      discoveredHints,
      usedHints,
      gameState: {
        foundIds,
        seconds,
        isCompleted,
        usedHints,
        discoveredHints,
      },
    });
  }, [foundIds, seconds, isCompleted, usedHints, discoveredHints, totalDiffs, onSaveStateChange]);

  const handleSceneClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isCompleted || isPaused) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = ((e.clientX - rect.left) / rect.width) * 100;
    const clickY = ((e.clientY - rect.top) / rect.height) * 100;

    let hitFound = false;
    for (const diff of differences) {
      if (foundIds.includes(diff.id)) continue;
      const radius = diff.radius || 8;
      const dist = Math.hypot(clickX - diff.x, clickY - diff.y);
      if (dist <= radius) {
        const nextFound = [...foundIds, diff.id];
        setFoundIds(nextFound);
        hitFound = true;
        if (nextFound.length === totalDiffs) {
          setIsCompleted(true);
          onComplete(100, 100, seconds);
        }
        break;
      }
    }

    if (!hitFound) {
      setClickMissEffect({ x: clickX, y: clickY });
      if (missTimerRef.current !== null) window.clearTimeout(missTimerRef.current);
      missTimerRef.current = window.setTimeout(() => setClickMissEffect(null), 600);
    }
  };

  const handleHint = () => {
    const unfound = differences.filter(d => !foundIds.includes(d.id));
    if (unfound.length === 0) return;
    const target = unfound[0];
    setUsedHints(prev => prev + 1);
    setDiscoveredHints(prev => (prev.includes(target.name) ? prev : [...prev, target.name]));
    setHintMessage(`Regarde vers : "${target.name}" !`);
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => setHintMessage(null), 3000);
  };

  const handleReset = () => {
    setFoundIds([]);
    setSeconds(0);
    setUsedHints(0);
    setDiscoveredHints([]);
    setIsCompleted(false);
  };

  // Render a visual SVG scene with conditional differences
  const renderScene = (isSceneB: boolean) => {
    return (
      <div 
        onClick={handleSceneClick}
        className="relative w-full aspect-4/3 rounded-2xl overflow-hidden bg-gradient-to-b from-sky-200 via-sky-100 to-emerald-100 border-2 border-slate-300 shadow-inner cursor-crosshair select-none"
      >
        {/* Sky Elements */}
        {/* Sun */}
        <div className="absolute top-4 left-6 text-3xl animate-pulse">☀️</div>

        {/* Clouds */}
        <div className="absolute top-6 right-20 text-3xl opacity-85">☁️</div>
        {/* Difference 3: Extra cloud in Scene B */}
        {(!isSceneB || foundIds.includes('diff3')) && (
          <div className={`absolute top-6 left-24 text-2xl opacity-90 transition-all ${isSceneB ? 'scale-110' : ''}`}>
            {isSceneB ? '⛅' : '☁️'}
          </div>
        )}

        {/* Difference 4: Star in Scene B */}
        <div className="absolute top-7 right-8 text-2xl">
          {isSceneB ? '⭐' : '✨'}
        </div>

        {/* Rainbow arch */}
        <div className="absolute top-12 left-1/2 -translate-x-1/2 w-48 h-24 border-t-4 border-r-4 border-l-4 border-pink-300/50 rounded-t-full pointer-events-none" />

        {/* Hill / Ground */}
        <div className="absolute bottom-0 inset-x-0 h-2/5 bg-gradient-to-t from-emerald-300 to-emerald-200 rounded-t-[50px] border-t-2 border-emerald-400" />

        {/* Flowers & Plants */}
        <div className="absolute bottom-6 left-12 text-2xl">🌸</div>
        <div className="absolute bottom-8 right-24 text-2xl">🌼</div>
        <div className="absolute bottom-3 left-1/3 text-xl">🌱</div>
        <div className="absolute bottom-4 right-1/3 text-xl">🌿</div>

        {/* Difference 5: Strawberry */}
        <div className="absolute bottom-4 left-6 text-2xl">
          {isSceneB ? '🍓' : '🍀'}
        </div>

        {/* Main Character: Christmas Tree */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center">
          <div className="text-5xl drop-shadow-md transition-transform hover:scale-110">🎄</div>
          {/* Difference 1: Bowtie on Christmas Tree */}
          {isSceneB && (
            <div className="absolute top-4 -right-1 text-sm animate-bounce">🎀</div>
          )}
        </div>

        {/* Difference 2: Mushroom */}
        <div className="absolute bottom-6 right-8 text-3xl">
          {isSceneB ? '🍄' : '🌰'}
        </div>

        {/* Difference Circles for found differences */}
        {differences.map(d => {
          if (!foundIds.includes(d.id)) return null;
          return (
            <div
              key={d.id}
              className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-rose-500 bg-rose-500/20 animate-pulse pointer-events-none z-20 shadow-md"
              style={{
                left: `${d.x}%`,
                top: `${d.y}%`,
                width: `${(d.radius || 8) * 2}%`,
                height: `${(d.radius || 8) * 2}%`
              }}
            >
              <span className="absolute -top-3 -right-3 w-5 h-5 bg-rose-500 text-white font-black text-[10px] rounded-full flex items-center justify-center shadow-xs">
                ✓
              </span>
            </div>
          );
        })}

        {/* Miss effect ring */}
        {clickMissEffect && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full border-2 border-rose-300/80 bg-rose-200/30 animate-ping pointer-events-none"
            style={{ left: `${clickMissEffect.x}%`, top: `${clickMissEffect.y}%` }}
          />
        )}
      </div>
    );
  };

  return (
    <div className={`w-full max-w-2xl mx-auto ${isFullScreen ? 'p-2 sm:p-4 border-0 shadow-none' : 'bg-white rounded-3xl p-6 sm:p-8 shadow-md border border-slate-100'} flex flex-col items-center`}>
      {/* Title */}
      {!isFullScreen && (
        <div className="text-center mb-4">
          <h2 className="text-base sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-snug flex items-center justify-center gap-2">
            <span>🔍</span> {title}
          </h2>
          {description?.trim() && (
            <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1 leading-relaxed whitespace-pre-line">{description}</p>
          )}
        </div>
      )}

      {/* Stats bar */}
      <div className="w-full flex items-center justify-between bg-sky-50/80 border border-sky-100 px-4 py-2.5 rounded-2xl mb-4 text-xs sm:text-sm font-bold text-sky-900">
        <div>Trouvées : <span className="text-sky-600 font-black">{foundIds.length} / {totalDiffs}</span></div>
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

      {/* 2 scenes side by side on tablet/desktop, stacked on small mobile */}
      <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
        <div className="flex flex-col items-center">
          <span className="text-xs font-black text-slate-600 mb-1.5 px-3 py-0.5 bg-slate-100 rounded-full">Scène Originale</span>
          {renderScene(false)}
        </div>
        <div className="flex flex-col items-center">
          <span className="text-xs font-black text-rose-600 mb-1.5 px-3 py-0.5 bg-rose-50 rounded-full border border-rose-200">5 Différences cachées</span>
          {renderScene(true)}
        </div>
      </div>

      <p className="text-[11px] text-slate-400 text-center font-medium">
        Touche directement l'anomalie sur l'une des deux illustrations pour l'entourer.
      </p>

      {isCompleted && (
        <div className="w-full bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-5 text-center space-y-3 animate-fade-in shadow-xs mt-4">
          <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto text-2xl">
            🏆
          </div>
          <h3 className="text-xl font-black text-emerald-800">Toutes les différences ont été trouvées !</h3>
          <p className="text-xs sm:text-sm text-emerald-700 font-medium">
            Bravo pour ton œil de lynx ! Résolu en {seconds} secondes.
          </p>
        </div>
      )}
    </div>
  );
};
