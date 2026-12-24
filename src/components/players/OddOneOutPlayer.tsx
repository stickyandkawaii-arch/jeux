import React, { useState, useEffect, useMemo } from 'react';
import { Trophy, Clock, Check, HelpCircle, ArrowRight, AlertCircle } from 'lucide-react';
import { PlayerSaveSnapshot } from '../../types';

export interface OddOneOutItem {
  id: string;
  label: string;
  emoji?: string;
  imageUrl?: string;
}

export interface OddOneOutRound {
  question?: string;
  items: OddOneOutItem[];
  intruderId: string;
  explanation: string;
}

interface OddOneOutPlayerProps {
  gameData: {
    rounds?: OddOneOutRound[];
  } | any;
  onComplete: (score: number, maxScore: number, timeSpent: number, extraStats?: { moves?: number }) => void;
  title: string;
  description: string;
  isPaused?: boolean;
  initialSavedState?: Record<string, any> | null;
  onSaveStateChange?: (snapshot: PlayerSaveSnapshot) => void;
}

const DEFAULT_ROUNDS: OddOneOutRound[] = [
  {
    question: "Trouve l'intrus parmi ces trésors de Noël !",
    items: [
      { id: '1', label: 'Sapin de Noël', emoji: '🎄' },
      { id: '2', label: 'Flocon de neige', emoji: '❄️' },
      { id: '3', label: 'Fusée spatiale', emoji: '🚀' },
      { id: '4', label: 'Cadeau', emoji: '🎁' },
      { id: '5', label: 'Étoile dorée', emoji: '⭐' }
    ],
    intruderId: '3',
    explanation: "La fusée 🚀 est un véhicule spatial, alors que tous les autres évoquent la magie de Noël !"
  },
  {
    question: "Quel est l'intrus parmi ces douceurs fruitées ?",
    items: [
      { id: '1', label: 'Fraise', emoji: '🍓' },
      { id: '2', label: 'Cerise', emoji: '🍒' },
      { id: '3', label: 'Framboise', emoji: '🫐' },
      { id: '4', label: 'Brocoli', emoji: '🥦' },
      { id: '5', label: 'Pomme rouge', emoji: '🍎' }
    ],
    intruderId: '4',
    explanation: "Le brocoli 🥦 est un légume vert, alors que tous les autres sont de délicieux fruits rouges sucrés !"
  },
  {
    question: "Trouve l'intrus météorologique !",
    items: [
      { id: '1', label: 'Goutte de pluie', emoji: '💧' },
      { id: '2', label: 'Nuage d\'averse', emoji: '🌧️' },
      { id: '3', label: 'Parapluie', emoji: '☂️' },
      { id: '4', label: 'Soleil de plomb', emoji: '☀️' },
      { id: '5', label: 'Flaque d\'eau', emoji: '🌊' }
    ],
    intruderId: '4',
    explanation: "Le soleil radieux ☀️ est l'intrus, car tous les autres symboles sont liés à la pluie et à l'eau !"
  },
  {
    question: "Quel instrument ne fait pas de musique douce ?",
    items: [
      { id: '1', label: 'Guitare acoustique', emoji: '🎸' },
      { id: '2', label: 'Marteau-piqueur', emoji: '🔨' },
      { id: '3', label: 'Piano mélodieux', emoji: '🎹' },
      { id: '4', label: 'Flûte enchantée', emoji: '🪈' }
    ],
    intruderId: '2',
    explanation: "Le marteau 🔨 est un outil de chantier bruyant, pas un instrument de musique mélodieux !"
  },
  {
    question: "Trouve l'intrus parmi les boissons réconfortantes !",
    items: [
      { id: '1', label: 'Chocolat chaud', emoji: '☕' },
      { id: '2', label: 'Thé à la menthe', emoji: '🍵' },
      { id: '3', label: 'Infusion camomille', emoji: '🫖' },
      { id: '4', label: 'Verre de vinaigre', emoji: '🧪' }
    ],
    intruderId: '4',
    explanation: "Le flacon de vinaigre 🧪 est acide et piquant, bien loin des boissons douces et apaisantes de la Gazette !"
  }
];

export const OddOneOutPlayer: React.FC<OddOneOutPlayerProps> = ({
  gameData,
  onComplete,
  title,
  description,
  isPaused = false,
  initialSavedState = null,
  onSaveStateChange,
}) => {
  const rounds = useMemo<OddOneOutRound[]>(() => {
    if (gameData?.rounds && Array.isArray(gameData.rounds) && gameData.rounds.length > 0) {
      return gameData.rounds;
    }
    if (Array.isArray(gameData?.items) && gameData.items.length > 0) {
      const intruderIdx = typeof gameData.oddIndex === 'number' ? gameData.oddIndex : (typeof gameData.intruderIndex === 'number' ? gameData.intruderIndex : 0);
      const itemsList = gameData.items.map((it: any, idx: number) => ({
        id: it?.id ? String(it.id) : String(idx + 1),
        label: String(it?.label || it?.name || `Élément ${idx + 1}`),
        emoji: it?.emoji || '❓',
        imageUrl: it?.imageUrl
      }));
      const intruderId = gameData.items[intruderIdx]?.id ? String(gameData.items[intruderIdx].id) : String(intruderIdx + 1);
      return [{
        question: gameData.question || "Trouve l'intrus !",
        items: itemsList,
        intruderId,
        explanation: gameData.explanation || "Bravo, tu as trouvé l'intrus !"
      }];
    }
    return DEFAULT_ROUNDS;
  }, [gameData]);

  const [currentRoundIndex, setCurrentRoundIndex] = useState<number>(() =>
    typeof initialSavedState?.currentRoundIndex === 'number'
      ? Math.min(Math.max(0, initialSavedState.currentRoundIndex), Math.max(0, rounds.length - 1))
      : 0
  );
  const [selectedItemId, setSelectedItemId] = useState<string | null>(() =>
    typeof initialSavedState?.selectedItemId === 'string' ? initialSavedState.selectedItemId : null
  );
  const [isRoundAnswered, setIsRoundAnswered] = useState<boolean>(() =>
    Boolean(initialSavedState?.isRoundAnswered)
  );
  const [isCorrect, setIsCorrect] = useState<boolean>(() =>
    Boolean(initialSavedState?.isCorrect)
  );
  const [score, setScore] = useState<number>(() =>
    typeof initialSavedState?.score === 'number' ? initialSavedState.score : 0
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

  // Timer
  useEffect(() => {
    if (isCompleted || isPaused) return;
    const interval = window.setInterval(() => {
      setElapsedSeconds(prev => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isCompleted, isPaused]);

  useEffect(() => {
    if (!onSaveStateChange || rounds.length === 0) return;
    const progressPercent = isCompleted
      ? 100
      : Math.min(99, Math.round(((currentRoundIndex + (isRoundAnswered ? 1 : 0)) / rounds.length) * 100));

    onSaveStateChange({
      progressPercent,
      enteredResponses: { currentRoundIndex, selectedItemId },
      gameState: {
        currentRoundIndex,
        selectedItemId,
        isRoundAnswered,
        isCorrect,
        score,
        moves,
        elapsedSeconds,
        isCompleted,
      },
    });
  }, [currentRoundIndex, selectedItemId, isRoundAnswered, isCorrect, score, moves, elapsedSeconds, isCompleted, rounds.length, onSaveStateChange]);

  const currentRound = rounds[currentRoundIndex];

  const handleSelectItem = (item: OddOneOutItem) => {
    if (isRoundAnswered || isCompleted || isPaused) return;

    setSelectedItemId(item.id);
    setMoves(prev => prev + 1);
    const correct = item.id === currentRound.intruderId;
    setIsCorrect(correct);
    setIsRoundAnswered(true);

    if (correct) {
      setScore(prev => prev + 20);
    }
  };

  const handleNextRound = () => {
    if (currentRoundIndex < rounds.length - 1) {
      setCurrentRoundIndex(prev => prev + 1);
      setSelectedItemId(null);
      setIsRoundAnswered(false);
      setIsCorrect(false);
    } else {
      setIsCompleted(true);
      onComplete(score, rounds.length * 20, elapsedSeconds, { moves });
    }
  };

  const handleReset = () => {
    setCurrentRoundIndex(0);
    setSelectedItemId(null);
    setIsRoundAnswered(false);
    setIsCorrect(false);
    setScore(0);
    setMoves(0);
    setElapsedSeconds(0);
    setIsCompleted(false);
  };

  return (
    <div className="w-full max-w-xl mx-auto bg-white rounded-3xl p-4 sm:p-6 shadow-sm border border-[#FFE3E8] space-y-5">
      {/* HEADER */}
      <div className="text-center space-y-1">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-purple-50 text-purple-700 rounded-full text-xs font-black">
          <HelpCircle className="w-3.5 h-3.5" /> Jeu de l'Intrus
        </div>
        <h2 className="text-base sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-snug">{title}</h2>
        <p className="text-xs sm:text-sm text-slate-500 leading-relaxed whitespace-pre-line">{description?.trim() || "Repère l'élément qui n'a rien à faire dans la liste !"}</p>
      </div>

      {/* STATS & PROGRESS */}
      <div className="flex items-center justify-between gap-2 p-3 bg-slate-50 rounded-2xl border border-slate-200 text-xs font-bold text-slate-600">
        <span className="flex items-center gap-1">
          <Clock className="w-3.5 h-3.5 text-purple-500" />
          {Math.floor(elapsedSeconds / 60)}m {elapsedSeconds % 60}s
        </span>
        <span>•</span>
        <span>Manche {currentRoundIndex + 1} / {rounds.length}</span>
        <span>•</span>
        <span className="text-purple-700 font-extrabold">{score} pts</span>
      </div>

      {/* QUESTION PROMPT */}
      <div className="p-3.5 bg-gradient-to-r from-purple-50 to-pink-50 rounded-2xl border border-purple-100 text-center">
        <p className="font-extrabold text-sm sm:text-base text-slate-800">
          {currentRound?.question || "Trouve l'intrus !"}
        </p>
      </div>

      {/* ITEMS LIST (CARDS) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {currentRound?.items.map(item => {
          const isSelected = selectedItemId === item.id;
          const isIntruder = item.id === currentRound.intruderId;

          let cardStyle = 'bg-white hover:bg-purple-50/60 border-slate-200 hover:border-purple-300 text-slate-800';

          if (isRoundAnswered) {
            if (isIntruder) {
              cardStyle = 'bg-emerald-50 border-2 border-emerald-500 text-emerald-900 shadow-md scale-102';
            } else if (isSelected && !isIntruder) {
              cardStyle = 'bg-rose-50 border-2 border-rose-400 text-rose-800 opacity-80';
            } else {
              cardStyle = 'bg-slate-50 border-slate-200 text-slate-400 opacity-60';
            }
          }

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectItem(item)}
              disabled={isRoundAnswered}
              className={`p-4 rounded-2xl border-2 flex flex-col items-center justify-center gap-2 transition-all cursor-pointer ${cardStyle}`}
            >
              {item.emoji && <span className="text-3xl sm:text-4xl">{item.emoji}</span>}
              {item.imageUrl && (
                <img src={item.imageUrl} alt={item.label} className="w-12 h-12 object-contain rounded-lg" />
              )}
              <span className="font-bold text-xs sm:text-sm text-center leading-tight">
                {item.label}
              </span>
              {isRoundAnswered && isIntruder && (
                <span className="text-[10px] font-black uppercase text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                  Intrus ! ✨
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* EXPLANATION CARD (AFTER ANSWER) */}
      {isRoundAnswered && (
        <div className={`p-4 rounded-2xl border-2 space-y-3 animate-fade-in ${
          isCorrect ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : 'bg-amber-50 border-amber-300 text-amber-900'
        }`}>
          <div className="flex items-center gap-2 font-black text-sm">
            {isCorrect ? (
              <>
                <Check className="w-5 h-5 text-emerald-600" />
                <span>Bravo, c'est le bon intrus !</span>
              </>
            ) : (
              <>
                <AlertCircle className="w-5 h-5 text-amber-600" />
                <span>Oups ! Ce n'était pas celui-ci !</span>
              </>
            )}
          </div>
          <p className="text-xs font-medium leading-relaxed">
            {currentRound.explanation}
          </p>

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={handleNextRound}
              className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-black flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
            >
              <span>{currentRoundIndex < rounds.length - 1 ? 'Manche Suivante' : 'Voir les Résultats'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* VICTORY OVERLAY */}
      {isCompleted && (
        <div className="p-5 bg-gradient-to-br from-purple-50 via-pink-50 to-amber-50 border-2 border-purple-200 rounded-3xl text-center space-y-3 animate-fade-in shadow-md">
          <Trophy className="w-10 h-10 text-purple-600 mx-auto animate-bounce" />
          <h3 className="text-lg font-black text-purple-900">Partie Terminée !</h3>
          <p className="text-xs font-bold text-purple-700">
            Score final : {score} / {rounds.length * 20} points
          </p>
          <p className="text-[11px] text-slate-600">
            Temps total : {elapsedSeconds} secondes.
          </p>
          <button
            type="button"
            onClick={handleReset}
            className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-black transition-colors cursor-pointer"
          >
            Rejouer une partie
          </button>
        </div>
      )}
    </div>
  );
};
