import React, { useState, useEffect } from 'react';
import { Trophy, RotateCcw, ArrowRight, ArrowLeft, RefreshCw } from 'lucide-react';
import { PlayerSaveSnapshot } from '../../types';

interface FlashcardItem {
  front: string;
  back: string;
}

interface FlashcardPlayerProps {
  gameData: FlashcardItem[] | any;
  onComplete: (score: number, maxScore: number, timeSpent: number) => void;
  title: string;
  description: string;
  isPaused?: boolean;
  initialSavedState?: Record<string, any> | null;
  onSaveStateChange?: (snapshot: PlayerSaveSnapshot) => void;
}

export const FlashcardPlayer: React.FC<FlashcardPlayerProps> = ({
  gameData,
  onComplete,
  title,
  description,
  isPaused = false,
  initialSavedState = null,
  onSaveStateChange,
}) => {
  const items: FlashcardItem[] = Array.isArray(gameData) ? gameData : [
    { front: "Qu'est-ce que React ?", back: "Une bibliothèque JavaScript pour créer des interfaces utilisateur." }
  ];

  const [currentIndex, setCurrentIndex] = useState<number>(() =>
    typeof initialSavedState?.currentIndex === 'number'
      ? Math.min(Math.max(0, initialSavedState.currentIndex), Math.max(0, items.length - 1))
      : 0
  );
  const [isFlipped, setIsFlipped] = useState<boolean>(() =>
    Boolean(initialSavedState?.isFlipped)
  );
  const [seconds, setSeconds] = useState<number>(() =>
    typeof initialSavedState?.seconds === 'number' ? initialSavedState.seconds : 0
  );
  const [isFinished, setIsFinished] = useState<boolean>(() =>
    Boolean(initialSavedState?.isFinished)
  );

  useEffect(() => {
    if (isFinished || isPaused) return;
    const timer = window.setInterval(() => setSeconds(s => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [isFinished, isPaused]);

  useEffect(() => {
    if (!onSaveStateChange || items.length === 0) return;
    const progressPercent = isFinished
      ? 100
      : Math.min(99, Math.round(((currentIndex + (isFlipped ? 0.5 : 0)) / items.length) * 100));

    onSaveStateChange({
      progressPercent,
      enteredResponses: { currentIndex, isFlipped },
      gameState: {
        currentIndex,
        isFlipped,
        seconds,
        isFinished,
      },
    });
  }, [currentIndex, isFlipped, seconds, isFinished, items.length, onSaveStateChange]);

  const currentCard = items[currentIndex] || { front: "", back: "" };

  const handleNext = () => {
    setIsFlipped(false);
    if (currentIndex < items.length - 1) {
      setCurrentIndex(prev => prev + 1);
    } else {
      setIsFinished(true);
      onComplete(items.length, items.length, seconds);
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setIsFlipped(false);
      setCurrentIndex(prev => prev - 1);
    }
  };

  if (isFinished) {
    return (
      <div className="max-w-xl mx-auto p-8 bg-white rounded-2xl shadow-xl border border-slate-100 text-center">
        <Trophy className="w-16 h-16 text-indigo-600 mx-auto mb-4 animate-bounce" />
        <h2 className="text-2xl font-bold text-slate-800">Session de Cartes Éclair terminée !</h2>
        <p className="text-slate-600 mt-2">{title}</p>
        <div className="my-6 p-6 bg-slate-50 rounded-2xl border border-slate-200">
          <div className="text-2xl font-bold text-indigo-600 mb-1">{items.length} cartes révisées</div>
          <p className="text-sm font-medium text-slate-500">Excellent travail de mémorisation</p>
        </div>
        <button
          onClick={() => {
            setCurrentIndex(0);
            setIsFlipped(false);
            setSeconds(0);
            setIsFinished(false);
          }}
          className="inline-flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl shadow-md transition-colors"
        >
          <RotateCcw className="w-4 h-4" /> Recommencer
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto p-6 md:p-8 bg-white rounded-2xl shadow-xl border border-slate-100">
      <div className="text-center mb-6">
        <h2 className="text-base sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-snug">{title}</h2>
        {description?.trim() && (
          <p className="text-xs sm:text-sm text-slate-500 mt-1 leading-relaxed whitespace-pre-line">{description}</p>
        )}
        <span className="inline-block mt-3 text-xs font-semibold px-3 py-1 bg-indigo-50 text-indigo-700 rounded-full border border-indigo-200">
          Carte {currentIndex + 1} / {items.length}
        </span>
      </div>

      {/* Card Flips */}
      <div 
        onClick={() => setIsFlipped(!isFlipped)}
        className="w-full h-64 bg-gradient-to-br from-indigo-500 to-violet-600 rounded-2xl p-8 text-white flex flex-col justify-between cursor-pointer shadow-lg hover:shadow-xl transition-all relative select-none"
      >
        <div className="flex justify-between items-center text-xs font-medium uppercase tracking-wider opacity-80">
          <span>{isFlipped ? "Réponse / Explication" : "Question / Concept"}</span>
          <RefreshCw className="w-4 h-4" />
        </div>
        <div className="text-center my-auto">
          <p className="text-xl sm:text-2xl font-bold leading-relaxed">
            {isFlipped ? currentCard.back : currentCard.front}
          </p>
        </div>
        <div className="text-center text-xs opacity-70">
          Clique sur la carte pour retourner
        </div>
      </div>

      {/* Navigation */}
      <div className="flex justify-between items-center mt-6">
        <button
          onClick={handlePrev}
          disabled={currentIndex === 0}
          className="inline-flex items-center gap-1 px-4 py-2 border border-slate-300 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Précédent
        </button>
        <button
          onClick={handleNext}
          className="inline-flex items-center gap-1 px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold shadow-md transition-colors"
        >
          <span>{currentIndex < items.length - 1 ? "Suivante" : "Terminer"}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
