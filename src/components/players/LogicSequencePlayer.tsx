import React, { useState, useEffect } from 'react';
import { RefreshCw, CheckCircle2, XCircle, ArrowRight } from 'lucide-react';
import { PlayerSaveSnapshot } from '../../types';

interface SequenceQuestion {
  id: string;
  sequence: string[];
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface LogicSequencePlayerProps {
  gameData?: any;
  title: string;
  description: string;
  onComplete: (score: number, maxScore: number, timeSpent: number) => void;
  isPaused?: boolean;
  initialSavedState?: Record<string, any> | null;
  onSaveStateChange?: (snapshot: PlayerSaveSnapshot) => void;
}

const DEFAULT_SEQUENCES: SequenceQuestion[] = [
  {
    id: 'seq1',
    sequence: ['🎄', '❄️', '🎄', '❄️', '🎄', '?'],
    options: ['❄️', '🎁', '🎄', '⭐'],
    correctIndex: 0,
    explanation: 'Alternance simple entre le sapin de Noël et le flocon de neige.'
  },
  {
    id: 'seq2',
    sequence: ['2', '4', '8', '16', '?'],
    options: ['24', '32', '30', '18'],
    correctIndex: 1,
    explanation: 'Chaque nombre est multiplié par 2 : 16 × 2 = 32.'
  },
  {
    id: 'seq3',
    sequence: ['🌸', '🌸', '🍄', '🌸', '🌸', '🍄', '🌸', '?'],
    options: ['🍄', '🌸', '🌼', '⭐'],
    correctIndex: 1,
    explanation: 'Le motif se répète par blocs de deux fleurs puis un champignon.'
  },
  {
    id: 'seq4',
    sequence: ['3', '6', '12', '24', '?'],
    options: ['48', '36', '42', '50'],
    correctIndex: 0,
    explanation: 'Progression géométrique ×2 : 24 × 2 = 48.'
  },
  {
    id: 'seq5',
    sequence: ['🌑', '🌒', '🌓', '🌔', '?'],
    options: ['🌕', '🌘', '🌗', '🌑'],
    correctIndex: 0,
    explanation: 'Les phases croissantes de la lune aboutissent à la pleine lune.'
  }
];

export const LogicSequencePlayer: React.FC<LogicSequencePlayerProps> = ({
  gameData,
  title,
  description,
  onComplete,
  isPaused = false,
  initialSavedState = null,
  onSaveStateChange,
}) => {
  const questions: SequenceQuestion[] = gameData?.questions || DEFAULT_SEQUENCES;
  const [currentIndex, setCurrentIndex] = useState<number>(() =>
    typeof initialSavedState?.currentIndex === 'number'
      ? Math.min(Math.max(0, initialSavedState.currentIndex), Math.max(0, questions.length - 1))
      : 0
  );
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(() =>
    typeof initialSavedState?.selectedAnswer === 'number' ? initialSavedState.selectedAnswer : null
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

  const currentQ = questions[currentIndex];

  useEffect(() => {
    if (isCompleted || isPaused) return;
    const timer = window.setInterval(() => setSeconds(s => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [isCompleted, isPaused]);

  useEffect(() => {
    if (!onSaveStateChange || questions.length === 0) return;
    const progressPercent = isCompleted
      ? 100
      : Math.min(99, Math.round(((currentIndex + (selectedAnswer !== null ? 1 : 0)) / questions.length) * 100));

    onSaveStateChange({
      progressPercent,
      enteredResponses: { currentIndex, selectedAnswer },
      gameState: {
        currentIndex,
        selectedAnswer,
        score,
        seconds,
        isCompleted,
      },
    });
  }, [currentIndex, selectedAnswer, score, seconds, isCompleted, questions.length, onSaveStateChange]);

  const handleSelectOption = (idx: number) => {
    if (selectedAnswer !== null || isCompleted || isPaused) return;
    setSelectedAnswer(idx);

    const isCorrect = idx === currentQ.correctIndex;
    if (isCorrect) {
      setScore(s => s + 20);
    }
  };

  const handleNext = () => {
    if (currentIndex + 1 < questions.length) {
      setCurrentIndex(i => i + 1);
      setSelectedAnswer(null);
    } else {
      setIsCompleted(true);
      onComplete(score, questions.length * 20, seconds);
    }
  };

  const handleReset = () => {
    setCurrentIndex(0);
    setSelectedAnswer(null);
    setScore(0);
    setSeconds(0);
    setIsCompleted(false);
  };

  return (
    <div className="w-full max-w-2xl mx-auto bg-white rounded-3xl p-6 sm:p-8 shadow-md border border-slate-100 flex flex-col items-center">
      {/* Title */}
      <div className="text-center mb-4">
        <h2 className="text-base sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-snug flex items-center justify-center gap-2">
          <span>🧩</span> {title}
        </h2>
        {description?.trim() && (
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1 leading-relaxed whitespace-pre-line">{description}</p>
        )}
      </div>

      {/* Progress & Stats */}
      <div className="w-full flex items-center justify-between bg-indigo-50/80 border border-indigo-100 px-4 py-2.5 rounded-2xl mb-6 text-xs sm:text-sm font-bold text-indigo-900">
        <div>Série : <span className="text-indigo-600 font-black">{currentIndex + 1} / {questions.length}</span></div>
        <div>Score : <span className="text-emerald-600 font-black">{score} pts</span></div>
        <div>Temps : <span className="text-slate-600 font-black">{seconds}s</span></div>
      </div>

      {!isCompleted ? (
        <div className="w-full flex flex-col items-center space-y-6">
          {/* Sequence items row */}
          <div className="w-full flex flex-wrap items-center justify-center gap-2 sm:gap-3 bg-slate-50 p-6 rounded-2xl border border-slate-200 shadow-inner">
            {currentQ.sequence.map((item, idx) => (
              <div
                key={idx}
                className={`w-12 h-14 sm:w-16 sm:h-18 rounded-2xl flex items-center justify-center font-black text-xl sm:text-2xl border-2 shadow-2xs ${
                  item === '?'
                    ? 'bg-amber-100 text-amber-600 border-amber-300 animate-pulse'
                    : 'bg-white text-slate-800 border-slate-200'
                }`}
              >
                {item}
              </div>
            ))}
          </div>

          <div className="text-xs sm:text-sm font-extrabold text-slate-700 text-center">
            Quel élément doit remplacer le point d'interrogation ?
          </div>

          {/* Options */}
          <div className="grid grid-cols-2 gap-3 w-full max-w-md">
            {currentQ.options.map((opt, idx) => {
              const isSelected = selectedAnswer === idx;
              const isCorrect = idx === currentQ.correctIndex;
              let btnStyle = 'bg-white hover:bg-indigo-50/50 border-slate-200 text-slate-800';

              if (selectedAnswer !== null) {
                if (isCorrect) {
                  btnStyle = 'bg-emerald-100 border-emerald-400 text-emerald-900 font-black ring-2 ring-emerald-300';
                } else if (isSelected) {
                  btnStyle = 'bg-rose-100 border-rose-400 text-rose-800 font-black ring-2 ring-rose-300';
                } else {
                  btnStyle = 'bg-slate-100 border-slate-200 text-slate-400 opacity-60';
                }
              }

              return (
                <button
                  key={idx}
                  disabled={selectedAnswer !== null}
                  onClick={() => handleSelectOption(idx)}
                  className={`py-4 rounded-2xl border-2 font-black text-xl sm:text-2xl shadow-xs transition-all flex items-center justify-center cursor-pointer ${btnStyle}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {/* Feedback & explanation */}
          {selectedAnswer !== null && (
            <div className={`w-full p-4 rounded-2xl border text-center space-y-1.5 animate-fade-in ${
              selectedAnswer === currentQ.correctIndex
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}>
              <div className="font-black text-sm flex items-center justify-center gap-1.5">
                {selectedAnswer === currentQ.correctIndex ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    Exactement !
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-rose-600" />
                    Pas tout à fait !
                  </>
                )}
              </div>
              <p className="text-xs font-medium text-slate-600">
                {currentQ.explanation}
              </p>
              <button
                onClick={handleNext}
                className="mt-2 px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs rounded-xl shadow-xs transition-all cursor-pointer inline-flex items-center gap-1.5"
              >
                <span>{currentIndex + 1 < questions.length ? 'Suivant' : 'Terminer'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="w-full bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-6 text-center space-y-3 animate-fade-in shadow-xs">
          <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto text-3xl">
            🏆
          </div>
          <h3 className="text-xl font-black text-emerald-800">Toutes les suites logiques sont résolues !</h3>
          <p className="text-sm text-emerald-700 font-medium">
            Score final : <span className="font-black">{score} / {questions.length * 20}</span> en {seconds}s.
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
