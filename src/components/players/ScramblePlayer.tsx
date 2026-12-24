import React, { useState, useEffect, useRef } from 'react';
import { Trophy, RotateCcw, Lightbulb, CheckCircle2, ArrowRight } from 'lucide-react';
import { PlayerSaveSnapshot } from '../../types';

interface ScrambleItem {
  word: string;
  hint: string;
}

interface ScramblePlayerProps {
  gameData: ScrambleItem[] | any;
  onComplete: (score: number, maxScore: number, timeSpent: number) => void;
  title: string;
  description: string;
  isFullScreen?: boolean;
  isPaused?: boolean;
  initialSavedState?: Record<string, any> | null;
  onSaveStateChange?: (snapshot: PlayerSaveSnapshot) => void;
}

const scrambleWordLetters = (rawWord: string): string => {
  const w = rawWord.toUpperCase();
  let s = w.split('').sort(() => Math.random() - 0.5).join('');
  if (s === w && w.length > 1) {
    s = s.split('').reverse().join('');
  }
  return s;
};

export const ScramblePlayer: React.FC<ScramblePlayerProps> = ({
  gameData,
  onComplete,
  title,
  description,
  isFullScreen = false,
  isPaused = false,
  initialSavedState = null,
  onSaveStateChange,
}) => {
  const items: ScrambleItem[] = Array.isArray(gameData) ? gameData : [
    { word: "REACT", hint: "Framework UI" },
    { word: "JAVASCRIPT", hint: "Langage Web" }
  ];

  const [currentIndex, setCurrentIndex] = useState<number>(() =>
    typeof initialSavedState?.currentIndex === 'number'
      ? Math.min(Math.max(0, initialSavedState.currentIndex), Math.max(0, items.length - 1))
      : 0
  );
  const currentItem = items[currentIndex] || { word: "TEST", hint: "Indice" };
  const targetWord = currentItem.word.toUpperCase();

  const hasSavedScramble = typeof initialSavedState?.scrambled === 'string' && initialSavedState.scrambled.length > 0;

  const [scrambled, setScrambled] = useState<string>(() =>
    hasSavedScramble ? initialSavedState!.scrambled : scrambleWordLetters(targetWord)
  );

  const [userInput, setUserInput] = useState<string>(() =>
    typeof initialSavedState?.userInput === 'string' ? initialSavedState.userInput : ''
  );
  const [score, setScore] = useState<number>(() =>
    typeof initialSavedState?.score === 'number' ? initialSavedState.score : 0
  );
  const [feedback, setFeedback] = useState<'correct' | 'incorrect' | null>(() =>
    initialSavedState?.feedback === 'correct' || initialSavedState?.feedback === 'incorrect'
      ? initialSavedState.feedback
      : null
  );
  const [isFinished, setIsFinished] = useState<boolean>(() =>
    Boolean(initialSavedState?.isFinished)
  );
  const [seconds, setSeconds] = useState<number>(() =>
    typeof initialSavedState?.seconds === 'number' ? initialSavedState.seconds : 0
  );

  const skipInitialScrambleRef = useRef<boolean>(hasSavedScramble);
  const prevIndexRef = useRef<number>(currentIndex);

  useEffect(() => {
    if (isFinished || isPaused) return;
    const timer = window.setInterval(() => setSeconds(s => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [isFinished, isPaused]);

  // Update scrambled only when index genuinely changes (never regenerate on resume mount)
  useEffect(() => {
    if (skipInitialScrambleRef.current && prevIndexRef.current === currentIndex) {
      skipInitialScrambleRef.current = false;
      return;
    }
    prevIndexRef.current = currentIndex;
    if (items[currentIndex]) {
      setScrambled(scrambleWordLetters(items[currentIndex].word));
      setUserInput('');
      setFeedback(null);
    }
  }, [currentIndex, items]);

  useEffect(() => {
    if (!onSaveStateChange || items.length === 0) return;
    const progressPercent = isFinished
      ? 100
      : Math.min(99, Math.round(((currentIndex + (feedback === 'correct' ? 1 : 0)) / items.length) * 100));

    onSaveStateChange({
      progressPercent,
      enteredResponses: { currentIndex, userInput },
      gameState: {
        currentIndex,
        scrambled,
        userInput,
        score,
        feedback,
        isFinished,
        seconds,
      },
    });
  }, [currentIndex, scrambled, userInput, score, feedback, isFinished, seconds, items.length, onSaveStateChange]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (feedback === 'correct' || isFinished || isPaused) return;

    const isCorrect = userInput.trim().toUpperCase() === targetWord;
    if (isCorrect) {
      setFeedback('correct');
      setScore(prev => prev + 1);
    } else {
      setFeedback('incorrect');
    }
  };

  const handleNext = () => {
    if (currentIndex < items.length - 1) {
      setCurrentIndex(prev => prev + 1);
    } else {
      setIsFinished(true);
      onComplete(score, items.length, seconds);
    }
  };

  if (isFinished) {
    return (
      <div className="max-w-xl mx-auto p-8 bg-white rounded-2xl shadow-xl border border-slate-100 text-center">
        <Trophy className="w-16 h-16 text-emerald-500 mx-auto mb-4 animate-bounce" />
        <h2 className="text-2xl font-bold text-slate-800">Brouillage de mots terminé !</h2>
        <p className="text-slate-600 mt-2">{title}</p>
        <div className="my-6 p-6 bg-slate-50 rounded-2xl border border-slate-200">
          <div className="text-4xl font-extrabold text-emerald-600 mb-1">{score} / {items.length}</div>
          <p className="text-sm font-medium text-slate-500">Mots correctement remis dans l'ordre</p>
        </div>
        <button
          onClick={() => {
            prevIndexRef.current = -1;
            setCurrentIndex(0);
            setScore(0);
            setSeconds(0);
            setFeedback(null);
            setUserInput('');
            setIsFinished(false);
          }}
          className="inline-flex items-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl shadow-md transition-colors"
        >
          <RotateCcw className="w-4 h-4" /> Rejouer
        </button>
      </div>
    );
  }

  return (
    <div className={`max-w-xl mx-auto ${isFullScreen ? 'p-2 sm:p-4 border-0 shadow-none' : 'p-6 md:p-8 bg-white rounded-2xl shadow-xl border border-slate-100'}`}>
      {!isFullScreen && (
        <div className="text-center mb-6">
          <h2 className="text-base sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-snug">{title}</h2>
          {description?.trim() && (
            <p className="text-xs sm:text-sm text-slate-500 mt-1 leading-relaxed whitespace-pre-line">{description}</p>
          )}
          <span className="inline-block mt-3 text-xs font-semibold px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full border border-emerald-200">
            Mot {currentIndex + 1} / {items.length}
          </span>
        </div>
      )}

      {isFullScreen && (
        <div className="flex justify-center mb-4">
           <span className="text-xs font-bold px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full border border-emerald-100">
            Mot {currentIndex + 1} / {items.length}
          </span>
        </div>
      )}

      <div className="mb-6 p-4 bg-emerald-50/60 border border-emerald-200 rounded-xl flex items-start gap-3">
        <Lightbulb className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
        <div>
          <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider block mb-0.5">Indice</span>
          <p className="text-sm text-emerald-900">{currentItem.hint}</p>
        </div>
      </div>

      <div className="text-center mb-6">
        <div className="text-xs text-slate-400 uppercase tracking-wider font-semibold mb-2">Lettres désordonnées</div>
        <div className="flex justify-center gap-2 flex-wrap">
          {scrambled.split('').map((char, idx) => (
            <div key={idx} className="w-11 h-12 bg-slate-100 border border-slate-300 rounded-xl flex items-center justify-center font-bold text-xl text-slate-800 shadow-sm">
              {char}
            </div>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <input
            type="text"
            value={userInput}
            onChange={e => setUserInput(e.target.value)}
            placeholder="Tape le mot corrigé ici..."
            disabled={feedback === 'correct'}
            className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 text-center font-bold text-lg uppercase tracking-wider"
            autoFocus
          />
        </div>

        {feedback === 'correct' && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 flex items-center justify-between">
            <span className="flex items-center gap-2 font-semibold"><CheckCircle2 className="w-5 h-5 text-emerald-600" /> Excellent ! C'est la bonne réponse.</span>
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white rounded-lg font-semibold hover:bg-emerald-700 transition-colors"
            >
              Suivant <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {feedback === 'incorrect' && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-center text-sm font-medium">
            Ce n'est pas tout à fait ça. Réessaie !
          </div>
        )}

        {feedback !== 'correct' && (
          <button
            type="submit"
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl shadow-md transition-colors"
          >
            Vérifier ma réponse
          </button>
        )}
      </form>
    </div>
  );
};
