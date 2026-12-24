import React, { useState, useEffect, useRef } from 'react';
import { RefreshCw, Lightbulb } from 'lucide-react';
import { PlayerSaveSnapshot } from '../../types';

interface Island {
  id: string;
  r: number;
  c: number;
  target: number;
}

interface HashiPlayerProps {
  gameData?: any;
  title: string;
  description: string;
  onComplete: (score: number, maxScore: number, timeSpent: number) => void;
  isPaused?: boolean;
  initialSavedState?: Record<string, any> | null;
  onSaveStateChange?: (snapshot: PlayerSaveSnapshot) => void;
}

// Potential bridge paths between adjacent aligned islands:
const DEFAULT_VALID_EDGES = [
  { u: 'i1', v: 'i2' }, // top horizontal
  { u: 'i1', v: 'i5' }, // left vertical
  { u: 'i2', v: 'i4' }, // right vertical
  { u: 'i3', v: 'i4' }, // middle horizontal
  { u: 'i3', v: 'i6' }, // middle vertical
  { u: 'i5', v: 'i6' }  // bottom horizontal
];

const SOLUTION_TARGETS: Record<string, number> = {
  'i1-i2': 1,
  'i1-i5': 1,
  'i2-i4': 2,
  'i3-i4': 1,
  'i3-i6': 2,
  'i5-i6': 1
};

export const HashiPlayer: React.FC<HashiPlayerProps> = ({
  gameData,
  title,
  description,
  onComplete,
  isPaused = false,
  initialSavedState = null,
  onSaveStateChange,
}) => {
  const islands: Island[] = gameData?.islands || [
    { id: 'i1', r: 0, c: 0, target: 2 },
    { id: 'i2', r: 0, c: 4, target: 3 },
    { id: 'i3', r: 2, c: 2, target: 3 },
    { id: 'i4', r: 2, c: 4, target: 3 },
    { id: 'i5', r: 4, c: 0, target: 2 },
    { id: 'i6', r: 4, c: 2, target: 3 }
  ];

  const validEdges = gameData?.validEdges || DEFAULT_VALID_EDGES;
  const solutionBridges: Record<string, number> = gameData?.solution || SOLUTION_TARGETS;

  const [bridges, setBridges] = useState<Record<string, number>>(() =>
    initialSavedState?.bridges && typeof initialSavedState.bridges === 'object'
      ? initialSavedState.bridges
      : {}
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

  // Compute how many bridges connect to each island
  const getIslandCurrentDegree = (islandId: string, sourceBridges: Record<string, number> = bridges) => {
    let count = 0;
    for (const [edgeKey, bridgeNum] of Object.entries(sourceBridges)) {
      if (edgeKey.includes(islandId)) {
        count += Number(bridgeNum);
      }
    }
    return count;
  };

  useEffect(() => {
    if (!onSaveStateChange || islands.length === 0) return;
    const satisfiedCount = islands.filter((isl) => getIslandCurrentDegree(isl.id, bridges) === isl.target).length;
    const hasAnyBridge = Object.values(bridges).some((count) => Number(count) > 0);
    const progressPercent = isCompleted
      ? 100
      : Math.min(99, Math.max(hasAnyBridge ? 5 : 0, Math.round((satisfiedCount / islands.length) * 100)));

    onSaveStateChange({
      progressPercent,
      enteredResponses: bridges,
      usedHints,
      gameState: {
        bridges,
        seconds,
        isCompleted,
        usedHints,
      },
    });
  }, [bridges, seconds, isCompleted, usedHints, islands, onSaveStateChange]);

  const getEdgeKey = (u: string, v: string) => {
    return [u, v].sort().join('-');
  };

  const handleToggleBridge = (u: string, v: string) => {
    if (isCompleted || isPaused) return;
    const key = getEdgeKey(u, v);
    const current = bridges[key] || 0;
    const next = (current + 1) % 3; // 0 -> 1 -> 2 -> 0

    const nextBridges = { ...bridges, [key]: next };
    setBridges(nextBridges);

    let allMatches = true;
    for (const isl of islands) {
      let deg = 0;
      for (const [eK, count] of Object.entries(nextBridges)) {
        if (eK.includes(isl.id)) deg += Number(count);
      }
      if (deg !== isl.target) {
        allMatches = false;
        break;
      }
    }

    if (allMatches) {
      setIsCompleted(true);
      onComplete(0, 0, seconds);
    }
  };

  const handleHint = () => {
    for (const edge of validEdges) {
      const key = getEdgeKey(edge.u, edge.v);
      const expected = solutionBridges[key] || 0;
      const current = bridges[key] || 0;
      if (current !== expected) {
        setBridges(prev => ({ ...prev, [key]: expected }));
        setUsedHints(prev => prev + 1);
        setHintMessage(`Indice : un pont a été ajusté entre deux îles !`);
        if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
        hintTimerRef.current = window.setTimeout(() => setHintMessage(null), 3000);
        return;
      }
    }
  };

  const handleReset = () => {
    setBridges({});
    setSeconds(0);
    setUsedHints(0);
    setIsCompleted(false);
  };

  return (
    <div className="w-full max-w-2xl mx-auto bg-white rounded-3xl p-6 sm:p-8 shadow-md border border-slate-100 flex flex-col items-center">
      {/* Title */}
      <div className="text-center mb-4">
        <h2 className="text-base sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-snug flex items-center justify-center gap-2">
          <span>🌉</span> {title}
        </h2>
        {description?.trim() && (
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1 leading-relaxed whitespace-pre-line">{description}</p>
        )}
      </div>

      {/* Rules */}
      <div className="w-full bg-sky-50/70 border border-sky-200 p-3 rounded-2xl mb-4 text-[11px] text-sky-900 space-y-0.5">
        <span className="font-bold">Règle :</span> Relie les îles par des ponts horizontaux ou verticaux (1 ou 2 ponts par passage). Le chiffre sur chaque île indique le nombre exact de ponts connectés.
      </div>

      {/* Stats bar */}
      <div className="w-full flex items-center justify-between bg-sky-50/80 border border-sky-100 px-4 py-2.5 rounded-2xl mb-6 text-xs sm:text-sm font-bold text-sky-900">
        <div>Îles : <span className="text-sky-600 font-black">{islands.length}</span></div>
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

      {/* Hashi Board with interactive bridges and island nodes */}
      <div className="relative w-full max-w-sm sm:max-w-md aspect-square bg-sky-50/50 border-2 border-sky-200 rounded-3xl p-6 shadow-inner mb-4 select-none">
        {/* Draw bridges as interactive clickable clickable lines */}
        {validEdges.map((edge, idx) => {
          const isl1 = islands.find(i => i.id === edge.u)!;
          const isl2 = islands.find(i => i.id === edge.v)!;
          const key = getEdgeKey(edge.u, edge.v);
          const count = bridges[key] || 0;

          // Compute coords %
          const x1 = (isl1.c / 4) * 80 + 10;
          const y1 = (isl1.r / 4) * 80 + 10;
          const x2 = (isl2.c / 4) * 80 + 10;
          const y2 = (isl2.r / 4) * 80 + 10;

          const isHorizontal = isl1.r === isl2.r;
          const left = Math.min(x1, x2);
          const top = Math.min(y1, y2);
          const width = isHorizontal ? Math.abs(x2 - x1) : 6;
          const height = isHorizontal ? 6 : Math.abs(y2 - y1);

          return (
            <div
              key={idx}
              onClick={() => handleToggleBridge(edge.u, edge.v)}
              className="absolute cursor-pointer group flex items-center justify-center -translate-x-1/2 -translate-y-1/2 transition-all z-10"
              style={{
                left: `${(x1 + x2) / 2}%`,
                top: `${(y1 + y2) / 2}%`,
                width: isHorizontal ? `${width}%` : '28px',
                height: isHorizontal ? '28px' : `${height}%`
              }}
              title="Cliquer pour ajouter/retirer un pont"
            >
              {count === 0 && (
                <div className={`rounded-full bg-slate-300/40 group-hover:bg-amber-300 transition-colors ${
                  isHorizontal ? 'w-full h-1' : 'w-1 h-full'
                }`} />
              )}
              {count === 1 && (
                <div className={`rounded-full bg-sky-600 shadow-xs ${
                  isHorizontal ? 'w-full h-2' : 'w-2 h-full'
                }`} />
              )}
              {count === 2 && (
                <div className={`flex justify-between items-center ${
                  isHorizontal ? 'flex-col w-full h-3.5' : 'flex-row w-3.5 h-full'
                }`}>
                  <div className={`rounded-full bg-sky-600 shadow-xs ${isHorizontal ? 'w-full h-1.5' : 'w-1.5 h-full'}`} />
                  <div className={`rounded-full bg-sky-600 shadow-xs ${isHorizontal ? 'w-full h-1.5' : 'w-1.5 h-full'}`} />
                </div>
              )}
            </div>
          );
        })}

        {/* Islands */}
        {islands.map(isl => {
          const x = (isl.c / 4) * 80 + 10;
          const y = (isl.r / 4) * 80 + 10;
          const currentDeg = getIslandCurrentDegree(isl.id);
          const isSatisfied = currentDeg === isl.target;
          const isOver = currentDeg > isl.target;

          return (
            <div
              key={isl.id}
              className={`absolute -translate-x-1/2 -translate-y-1/2 w-12 h-12 sm:w-14 sm:h-14 rounded-full flex flex-col items-center justify-center font-black text-base sm:text-lg border-4 shadow-md transition-all z-20 ${
                isSatisfied
                  ? 'bg-emerald-500 text-white border-emerald-600 ring-4 ring-emerald-200'
                  : isOver
                  ? 'bg-rose-500 text-white border-rose-600'
                  : 'bg-white text-slate-800 border-sky-400'
              }`}
              style={{ left: `${x}%`, top: `${y}%` }}
            >
              <span>{isl.target}</span>
              <span className="text-[9px] font-bold opacity-80 -mt-1">({currentDeg})</span>
            </div>
          );
        })}
      </div>

      <p className="text-[11px] text-slate-400 text-center font-medium">
        Touche l'espace entre deux îles pour alterner : 1 pont → 2 ponts → 0.
      </p>

      {isCompleted && (
        <div className="w-full bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-5 text-center space-y-2 animate-fade-in shadow-xs mt-4">
          <div className="text-3xl">🏝️</div>
          <h3 className="text-xl font-black text-emerald-800">Toutes les îles sont reliées !</h3>
          <p className="text-xs sm:text-sm text-emerald-700 font-medium">
            Réseau de ponts parfaitement complété en {seconds}s.
          </p>
        </div>
      )}
    </div>
  );
};
