import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Trophy, RefreshCw, CheckCircle2, Sparkles, Link2 } from 'lucide-react';
import { PlayerSaveSnapshot } from '../../types';

interface PairItem {
  id: string;
  left: string;
  right: string;
}

interface AssociationPlayerProps {
  gameData?: any;
  title: string;
  description: string;
  onComplete: (score: number, maxScore: number, timeSpent: number) => void;
  isPaused?: boolean;
  initialSavedState?: Record<string, any> | null;
  onSaveStateChange?: (snapshot: PlayerSaveSnapshot) => void;
}

const DEFAULT_PAIRS: PairItem[] = [
  { id: 'p1', left: "🦌 Renne de Noël", right: "🛷 Traîneau enneigé" },
  { id: 'p2', left: "🐝 Abeille", right: "🌸 Nectar de fleur" },
  { id: 'p3', left: "🐿️ Écureuil", right: "🌰 Gland doré" },
  { id: 'p4', left: "🦔 Hérisson", right: "🍂 Tas de feuilles d’automne" },
  { id: 'p5', left: "🐰 Lapin", right: "🥕 Carotte croquante" }
];

const PAIR_COLORS = [
  'bg-emerald-100 text-emerald-800 border-emerald-300 ring-2 ring-emerald-400',
  'bg-purple-100 text-purple-800 border-purple-300 ring-2 ring-purple-400',
  'bg-sky-100 text-sky-800 border-sky-300 ring-2 ring-sky-400',
  'bg-amber-100 text-amber-800 border-amber-300 ring-2 ring-amber-400',
  'bg-rose-100 text-rose-800 border-rose-300 ring-2 ring-rose-400'
];

export const AssociationPlayer: React.FC<AssociationPlayerProps> = ({
  gameData,
  title,
  description,
  onComplete,
  isPaused = false,
  initialSavedState = null,
  onSaveStateChange,
}) => {
  const pairs: PairItem[] = useMemo(() => {
    const rawPairs = Array.isArray(gameData?.pairs) ? gameData.pairs : Array.isArray(gameData) ? gameData : DEFAULT_PAIRS;
    return rawPairs.map((d: any, idx: number) => ({
      id: d?.id ? String(d.id) : `p_${idx + 1}`,
      left: String(d?.left || d?.term || d?.a || `Élément ${idx + 1}`),
      right: String(d?.right || d?.match || d?.b || `Association ${idx + 1}`)
    }));
  }, [gameData]);

  const hasSavedShuffle = Boolean(
    Array.isArray(initialSavedState?.shuffledRights) &&
      initialSavedState!.shuffledRights.length === pairs.length
  );
  const skipShuffleRef = useRef<boolean>(hasSavedShuffle);

  const [selectedLeft, setSelectedLeft] = useState<string | null>(() =>
    typeof initialSavedState?.selectedLeft === 'string' ? initialSavedState.selectedLeft : null
  );
  const [selectedRight, setSelectedRight] = useState<string | null>(() =>
    typeof initialSavedState?.selectedRight === 'string' ? initialSavedState.selectedRight : null
  );
  const [matchedPairs, setMatchedPairs] = useState<Record<string, number>>(() =>
    hasSavedShuffle && initialSavedState?.matchedPairs && typeof initialSavedState.matchedPairs === 'object'
      ? initialSavedState.matchedPairs
      : {}
  ); // id -> color index
  const [mismatched, setMismatched] = useState<boolean>(false);
  const [shuffledRights, setShuffledRights] = useState<PairItem[]>(() =>
    hasSavedShuffle ? initialSavedState!.shuffledRights : []
  );
  const [seconds, setSeconds] = useState(() =>
    hasSavedShuffle && typeof initialSavedState?.seconds === 'number' ? initialSavedState.seconds : 0
  );
  const [isCompleted, setIsCompleted] = useState(() =>
    hasSavedShuffle ? Boolean(initialSavedState?.isCompleted) : false
  );

  useEffect(() => {
    if (skipShuffleRef.current) {
      skipShuffleRef.current = false;
      return;
    }
    // Shuffle right items so they are not directly facing their match
    const shuffled = [...pairs].sort(() => Math.random() - 0.5);
    setShuffledRights(shuffled);
  }, [pairs]);

  useEffect(() => {
    if (isCompleted || isPaused) return;
    const timer = setInterval(() => setSeconds(s => s + 1), 1000);
    return () => clearInterval(timer);
  }, [isCompleted, isPaused]);

  useEffect(() => {
    if (!onSaveStateChange || shuffledRights.length === 0) return;
    const matchedCount = Object.keys(matchedPairs).length;
    if (matchedCount === 0 && !selectedLeft && !selectedRight && seconds < 1 && !isCompleted) return;
    const progressPercent = isCompleted
      ? 100
      : Math.min(95, Math.max(matchedCount > 0 ? 5 : 2, Math.round((matchedCount / Math.max(1, pairs.length)) * 95)));
    onSaveStateChange({
      progressPercent,
      enteredResponses: matchedPairs,
      gameState: {
        shuffledRights,
        matchedPairs,
        selectedLeft,
        selectedRight,
        seconds,
        isCompleted,
      },
    });
  }, [shuffledRights, matchedPairs, selectedLeft, selectedRight, seconds, isCompleted, pairs.length, onSaveStateChange]);

  const handleSelectLeft = (pairId: string) => {
    if (matchedPairs[pairId] !== undefined || isCompleted) return;
    setSelectedLeft(pairId);

    if (selectedRight) {
      checkMatch(pairId, selectedRight);
    }
  };

  const handleSelectRight = (pairId: string) => {
    if (matchedPairs[pairId] !== undefined || isCompleted) return;
    setSelectedRight(pairId);

    if (selectedLeft) {
      checkMatch(selectedLeft, pairId);
    }
  };

  const checkMatch = (leftId: string, rightId: string) => {
    if (leftId === rightId) {
      // Correct match!
      const colorIdx = Object.keys(matchedPairs).length % PAIR_COLORS.length;
      const nextMatched = { ...matchedPairs, [leftId]: colorIdx };
      setMatchedPairs(nextMatched);
      setSelectedLeft(null);
      setSelectedRight(null);

      if (Object.keys(nextMatched).length === pairs.length) {
        setIsCompleted(true);
        onComplete(100, 100, seconds);
      }
    } else {
      // Mismatch
      setMismatched(true);
      setTimeout(() => {
        setSelectedLeft(null);
        setSelectedRight(null);
        setMismatched(false);
      }, 700);
    }
  };

  const handleReset = () => {
    setMatchedPairs({});
    setSelectedLeft(null);
    setSelectedRight(null);
    setMismatched(false);
    setSeconds(0);
    setIsCompleted(false);
    setShuffledRights([...pairs].sort(() => Math.random() - 0.5));
  };

  return (
    <div className="w-full max-w-2xl mx-auto bg-white rounded-3xl p-6 sm:p-8 shadow-md border border-slate-100 flex flex-col items-center">
      {/* Title */}
      <div className="text-center mb-4">
        <h2 className="text-base sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-snug flex items-center justify-center gap-2">
          <span>🔗</span> {title}
        </h2>
        {description?.trim() && (
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1 leading-relaxed whitespace-pre-line">{description}</p>
        )}
      </div>

      {/* Stats bar */}
      <div className="w-full flex items-center justify-between bg-purple-50/80 border border-purple-100 px-4 py-2.5 rounded-2xl mb-6 text-xs sm:text-sm font-bold text-purple-900">
        <div>Associations : <span className="text-purple-600 font-black">{Object.keys(matchedPairs).length} / {pairs.length}</span></div>
        <div>Temps : <span className="text-emerald-600 font-black">{seconds}s</span></div>
        <button
          onClick={handleReset}
          className="p-1.5 bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 rounded-xl font-bold flex items-center text-xs cursor-pointer shadow-2xs"
          title="Recommencer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Two columns association layout */}
      <div className="w-full grid grid-cols-2 gap-4 sm:gap-6 mb-6">
        {/* Left column */}
        <div className="flex flex-col gap-3">
          <div className="text-xs font-black text-slate-600 text-center uppercase tracking-wider mb-1">
            Personnages & Mots
          </div>
          {pairs.map(p => {
            const isMatched = matchedPairs[p.id] !== undefined;
            const colorIdx = matchedPairs[p.id];
            const isSelected = selectedLeft === p.id;

            return (
              <button
                key={p.id}
                disabled={isMatched}
                onClick={() => handleSelectLeft(p.id)}
                className={`w-full p-3.5 sm:p-4 rounded-2xl border-2 font-bold text-xs sm:text-sm shadow-xs transition-all text-left flex items-center justify-between cursor-pointer ${
                  isMatched
                    ? PAIR_COLORS[colorIdx] + ' opacity-90 cursor-default'
                    : isSelected
                    ? mismatched
                      ? 'bg-rose-100 text-rose-800 border-rose-400 ring-2 ring-rose-400 animate-shake'
                      : 'bg-purple-100 text-purple-900 border-purple-400 ring-2 ring-purple-300 scale-102'
                    : 'bg-white hover:bg-purple-50/50 text-slate-800 border-slate-200'
                }`}
              >
                <span>{p.left}</span>
                {isMatched && <CheckCircle2 className="w-4 h-4 shrink-0 ml-1 text-emerald-600" />}
              </button>
            );
          })}
        </div>

        {/* Right column */}
        <div className="flex flex-col gap-3">
          <div className="text-xs font-black text-slate-600 text-center uppercase tracking-wider mb-1">
            Objets & Définitions
          </div>
          {shuffledRights.map(p => {
            const isMatched = matchedPairs[p.id] !== undefined;
            const colorIdx = matchedPairs[p.id];
            const isSelected = selectedRight === p.id;

            return (
              <button
                key={p.id}
                disabled={isMatched}
                onClick={() => handleSelectRight(p.id)}
                className={`w-full p-3.5 sm:p-4 rounded-2xl border-2 font-bold text-xs sm:text-sm shadow-xs transition-all text-left flex items-center justify-between cursor-pointer ${
                  isMatched
                    ? PAIR_COLORS[colorIdx] + ' opacity-90 cursor-default'
                    : isSelected
                    ? mismatched
                      ? 'bg-rose-100 text-rose-800 border-rose-400 ring-2 ring-rose-400 animate-shake'
                      : 'bg-purple-100 text-purple-900 border-purple-400 ring-2 ring-purple-300 scale-102'
                    : 'bg-white hover:bg-purple-50/50 text-slate-800 border-slate-200'
                }`}
              >
                <span>{p.right}</span>
                {isMatched && <CheckCircle2 className="w-4 h-4 shrink-0 ml-1 text-emerald-600" />}
              </button>
            );
          })}
        </div>
      </div>

      <p className="text-[11px] text-slate-400 text-center font-medium">
        Touche un élément à gauche, puis sa correspondance à droite pour les relier.
      </p>

      {isCompleted && (
        <div className="w-full bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-5 text-center space-y-3 animate-fade-in shadow-xs mt-4">
          <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto text-2xl">
            🏆
          </div>
          <h3 className="text-xl font-black text-emerald-800">Toutes les paires sont reliées !</h3>
          <p className="text-xs sm:text-sm text-emerald-700 font-medium">
            Parfaitement associé en {seconds} secondes.
          </p>
        </div>
      )}
    </div>
  );
};
