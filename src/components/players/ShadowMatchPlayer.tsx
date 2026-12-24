import React, { useState, useEffect } from 'react';
import { RefreshCw, CheckCircle2, XCircle, ArrowRight } from 'lucide-react';
import { PlayerSaveSnapshot } from '../../types';

interface ShadowRound {
  id: string;
  name: string;
  originalEmoji: string;
  silhouetteOptions: {
    id: string;
    label: string;
    variant: 'exact' | 'wrong1' | 'wrong2' | 'wrong3';
  }[];
  correctId: string;
}

interface ShadowMatchPlayerProps {
  gameData?: any;
  title: string;
  description: string;
  onComplete: (score: number, maxScore: number, timeSpent: number) => void;
  isPaused?: boolean;
  initialSavedState?: Record<string, any> | null;
  onSaveStateChange?: (snapshot: PlayerSaveSnapshot) => void;
}

const DEFAULT_SHADOW_ROUNDS: ShadowRound[] = [
  {
    id: 'round1',
    name: "Le Sapin de Noël",
    originalEmoji: "🎄",
    silhouetteOptions: [
      { id: 's1', label: "A", variant: 'wrong1' },
      { id: 's2', label: "B", variant: 'exact' },
      { id: 's3', label: "C", variant: 'wrong2' },
      { id: 's4', label: "D", variant: 'wrong3' }
    ],
    correctId: 's2'
  },
  {
    id: 'round2',
    name: "La Petite Grenouille",
    originalEmoji: "🐸",
    silhouetteOptions: [
      { id: 's1', label: "A", variant: 'exact' },
      { id: 's2', label: "B", variant: 'wrong1' },
      { id: 's3', label: "C", variant: 'wrong2' },
      { id: 's4', label: "D", variant: 'wrong3' }
    ],
    correctId: 's1'
  },
  {
    id: 'round3',
    name: "Le Papillon Fleuri",
    originalEmoji: "🦋",
    silhouetteOptions: [
      { id: 's1', label: "A", variant: 'wrong1' },
      { id: 's2', label: "B", variant: 'wrong2' },
      { id: 's3', label: "C", variant: 'wrong3' },
      { id: 's4', label: "D", variant: 'exact' }
    ],
    correctId: 's4'
  }
];

export const ShadowMatchPlayer: React.FC<ShadowMatchPlayerProps> = ({
  gameData,
  title,
  description,
  onComplete,
  isPaused = false,
  initialSavedState = null,
  onSaveStateChange,
}) => {
  const rounds: ShadowRound[] = gameData?.rounds || DEFAULT_SHADOW_ROUNDS;
  const [currentRoundIdx, setCurrentRoundIdx] = useState<number>(() =>
    typeof initialSavedState?.currentRoundIdx === 'number'
      ? Math.min(Math.max(0, initialSavedState.currentRoundIdx), Math.max(0, rounds.length - 1))
      : 0
  );
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    typeof initialSavedState?.selectedId === 'string' ? initialSavedState.selectedId : null
  );
  const [score, setScore] = useState<number>(() =>
    typeof initialSavedState?.score === 'number' ? initialSavedState.score : 0
  );
  const [seconds, setSeconds] = useState<number>(() =>
    typeof initialSavedState?.seconds === 'number' ? initialSavedState.seconds : 0
  );
  const [isCompleted, setIsCompleted] = useState<boolean>(() =>
    Boolean(initialSavedState?.isCompleted)
  );

  const currentRound = rounds[currentRoundIdx];

  useEffect(() => {
    if (isCompleted || isPaused) return;
    const timer = window.setInterval(() => setSeconds(s => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [isCompleted, isPaused]);

  useEffect(() => {
    if (!onSaveStateChange || rounds.length === 0) return;
    const progressPercent = isCompleted
      ? 100
      : Math.min(99, Math.round(((currentRoundIdx + (selectedId !== null ? 1 : 0)) / rounds.length) * 100));

    onSaveStateChange({
      progressPercent,
      enteredResponses: { currentRoundIdx, selectedId },
      gameState: {
        currentRoundIdx,
        selectedId,
        score,
        seconds,
        isCompleted,
      },
    });
  }, [currentRoundIdx, selectedId, score, seconds, isCompleted, rounds.length, onSaveStateChange]);

  const handleSelect = (id: string) => {
    if (selectedId !== null || isCompleted || isPaused) return;
    setSelectedId(id);

    const isCorrect = id === currentRound.correctId;
    if (isCorrect) {
      setScore(s => s + 35);
    }
  };

  const handleNext = () => {
    if (currentRoundIdx + 1 < rounds.length) {
      setCurrentRoundIdx(i => i + 1);
      setSelectedId(null);
    } else {
      setIsCompleted(true);
      onComplete(score, rounds.length * 35, seconds);
    }
  };

  const handleReset = () => {
    setCurrentRoundIdx(0);
    setSelectedId(null);
    setScore(0);
    setSeconds(0);
    setIsCompleted(false);
  };

  // Render silhouettes with slight CSS transform differences for the impostors
  const renderSilhouette = (variant: 'exact' | 'wrong1' | 'wrong2' | 'wrong3') => {
    let transform = '';
    if (variant === 'wrong1') transform = 'scaleX(-1)';
    if (variant === 'wrong2') transform = 'rotate(18deg) scale(0.9)';
    if (variant === 'wrong3') transform = 'scaleY(0.85) scaleX(1.15)';

    return (
      <div 
        className="w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center text-4xl sm:text-5xl transition-transform"
        style={{
          filter: 'brightness(0) drop-shadow(0px 2px 3px rgba(0,0,0,0.4))',
          transform
        }}
      >
        {currentRound.originalEmoji}
      </div>
    );
  };

  return (
    <div className="w-full max-w-2xl mx-auto bg-white rounded-3xl p-6 sm:p-8 shadow-md border border-slate-100 flex flex-col items-center">
      {/* Title */}
      <div className="text-center mb-4">
        <h2 className="text-base sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-snug flex items-center justify-center gap-2">
          <span>👥</span> {title}
        </h2>
        {description?.trim() && (
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1 leading-relaxed whitespace-pre-line">{description}</p>
        )}
      </div>

      {/* Progress & Stats */}
      <div className="w-full flex items-center justify-between bg-slate-100 px-4 py-2.5 rounded-2xl mb-6 text-xs sm:text-sm font-bold text-slate-800">
        <div>Modèle : <span className="text-purple-600 font-black">{currentRoundIdx + 1} / {rounds.length}</span></div>
        <div>Score : <span className="text-emerald-600 font-black">{score} pts</span></div>
        <div>Temps : <span className="text-slate-600 font-black">{seconds}s</span></div>
      </div>

      {!isCompleted ? (
        <div className="w-full flex flex-col items-center space-y-6">
          {/* Main Original Model Card */}
          <div className="flex flex-col items-center">
            <span className="text-xs font-black text-slate-500 mb-2 uppercase tracking-wider">Modèle Original</span>
            <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-3xl bg-gradient-to-tr from-amber-100 to-rose-100 border-2 border-amber-200 flex items-center justify-center text-6xl sm:text-7xl shadow-md">
              {currentRound.originalEmoji}
            </div>
            <span className="text-xs font-bold text-slate-700 mt-2">{currentRound.name}</span>
          </div>

          <div className="text-xs sm:text-sm font-extrabold text-slate-700 text-center">
            Quelle est la silhouette EXACTEMENT identique au modèle ci-dessus ?
          </div>

          {/* 4 Silhouette choices */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 w-full">
            {currentRound.silhouetteOptions.map(opt => {
              const isSelected = selectedId === opt.id;
              const isCorrect = opt.id === currentRound.correctId;
              let borderStyle = 'border-slate-200 bg-slate-50 hover:bg-slate-100 hover:border-slate-300';

              if (selectedId !== null) {
                if (isCorrect) {
                  borderStyle = 'bg-emerald-50 border-emerald-400 ring-2 ring-emerald-300';
                } else if (isSelected) {
                  borderStyle = 'bg-rose-50 border-rose-400 ring-2 ring-rose-300';
                } else {
                  borderStyle = 'border-slate-200 bg-slate-50 opacity-50';
                }
              }

              return (
                <button
                  key={opt.id}
                  disabled={selectedId !== null}
                  onClick={() => handleSelect(opt.id)}
                  className={`p-3 rounded-2xl border-2 flex flex-col items-center justify-center gap-2 cursor-pointer transition-all shadow-2xs ${borderStyle}`}
                >
                  <span className="w-6 h-6 rounded-full bg-slate-200 font-black text-xs text-slate-700 flex items-center justify-center">
                    {opt.label}
                  </span>
                  {renderSilhouette(opt.variant)}
                </button>
              );
            })}
          </div>

          {/* Feedback */}
          {selectedId !== null && (
            <div className={`w-full p-4 rounded-2xl border text-center space-y-1.5 animate-fade-in ${
              selectedId === currentRound.correctId
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}>
              <div className="font-black text-sm flex items-center justify-center gap-1.5">
                {selectedId === currentRound.correctId ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    Exactement ! C'est la bonne ombre !
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-rose-600" />
                    Oups, cette silhouette a une petite différence !
                  </>
                )}
              </div>
              <button
                onClick={handleNext}
                className="mt-2 px-5 py-2 bg-slate-800 hover:bg-slate-900 text-white font-black text-xs rounded-xl shadow-xs transition-all cursor-pointer inline-flex items-center gap-1.5"
              >
                <span>{currentRoundIdx + 1 < rounds.length ? 'Suivant' : 'Terminer'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="w-full bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-6 text-center space-y-3 animate-fade-in shadow-xs">
          <div className="text-4xl">👥</div>
          <h3 className="text-xl font-black text-emerald-800">Toutes les ombres ont été démasquées !</h3>
          <p className="text-sm text-emerald-700 font-medium">
            Score final : <span className="font-black">{score} / {rounds.length * 35}</span> en {seconds}s.
          </p>
          <button
            onClick={handleReset}
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all cursor-pointer inline-flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" /> Recommencer
          </button>
        </div>
      )}
    </div>
  );
};
