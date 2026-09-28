import React, { useState, useEffect } from 'react';
import { Trophy, RefreshCw, CheckCircle2, XCircle, ArrowRight, Sparkles } from 'lucide-react';

interface TrueFalseItem {
  id: string;
  statement: string;
  isTrue: boolean;
  explanation: string;
}

interface TrueFalsePlayerProps {
  gameData?: any;
  title: string;
  description: string;
  onComplete: (score: number, maxScore: number, timeSpent: number) => void;
  isPaused?: boolean;
}

const DEFAULT_ITEMS: TrueFalseItem[] = [
  {
    id: 'tf1',
    statement: "Les escargots ont jusqu'à 14 000 dents minuscules sur leur langue appelée radula.",
    isTrue: true,
    explanation: "C'est VRAI ! La radula est recouverte de milliers de dents microscopiques pour râper la nourriture."
  },
  {
    id: 'tf2',
    statement: "Un escargot peut hiberner pendant près de 3 ans s'il fait trop sec ou froid.",
    isTrue: true,
    explanation: "C'est VRAI ! Ils s'enferment dans leur coquille avec du mucus protecteur et peuvent dormir des années."
  },
  {
    id: 'tf3',
    statement: "La coquille d'un escargot grandit uniquement pendant la nuit de pleine lune.",
    isTrue: false,
    explanation: "C'est FAUX ! La coquille grandit en continu à mesure que le manteau de l'escargot sécrète du calcium."
  },
  {
    id: 'tf4',
    statement: "La bave d'escargot est tellement protectrice qu'il peut ramper sur le tranchant d'un rasoir sans se blesser.",
    isTrue: true,
    explanation: "C'est VRAI ! Leur mucus forme un gel protecteur d'une résistance remarquable."
  },
  {
    id: 'tf5',
    statement: "Les escargots terrestres ont des branchies pour respirer sous l'eau.",
    isTrue: false,
    explanation: "C'est FAUX ! Les escargots terrestres possèdent un poumon simple et respirent par un orifice nommé pneumostome."
  }
];

export const TrueFalsePlayer: React.FC<TrueFalsePlayerProps> = ({
  gameData,
  title,
  description,
  onComplete,
  isPaused = false
}) => {
  const items: TrueFalseItem[] = gameData?.items || DEFAULT_ITEMS;
  const [currentIndex, setCurrentIndex] = useState(0);
  const [userChoice, setUserChoice] = useState<boolean | null>(null);
  const [score, setScore] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [isCompleted, setIsCompleted] = useState(false);

  const currentItem = items[currentIndex];

  useEffect(() => {
    if (isCompleted || isPaused) return;
    const timer = setInterval(() => setSeconds(s => s + 1), 1000);
    return () => clearInterval(timer);
  }, [isCompleted, isPaused]);

  const handleAnswer = (choice: boolean) => {
    if (userChoice !== null || isCompleted) return;
    setUserChoice(choice);
    const isCorrect = choice === currentItem.isTrue;
    if (isCorrect) {
      setScore(s => s + 20);
    }
  };

  const handleNext = () => {
    if (currentIndex + 1 < items.length) {
      setCurrentIndex(i => i + 1);
      setUserChoice(null);
    } else {
      setIsCompleted(true);
      const finalScore = score + (userChoice === currentItem.isTrue ? 20 : 0);
      onComplete(finalScore, items.length * 20, seconds);
    }
  };

  const handleReset = () => {
    setCurrentIndex(0);
    setUserChoice(null);
    setScore(0);
    setSeconds(0);
    setIsCompleted(false);
  };

  return (
    <div className="w-full max-w-2xl mx-auto bg-white rounded-3xl p-6 sm:p-8 shadow-md border border-slate-100 flex flex-col items-center">
      {/* Title */}
      <div className="text-center mb-4">
        <h2 className="text-base sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-snug flex items-center justify-center gap-2">
          <span>⚖️</span> {title}
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">{description}</p>
      </div>

      {/* Progress & Stats */}
      <div className="w-full flex items-center justify-between bg-emerald-50/80 border border-emerald-100 px-4 py-2.5 rounded-2xl mb-6 text-xs sm:text-sm font-bold text-emerald-900">
        <div>Affirmation : <span className="text-emerald-600 font-black">{currentIndex + 1} / {items.length}</span></div>
        <div>Score : <span className="text-emerald-700 font-black">{score} pts</span></div>
        <div>Temps : <span className="text-slate-600 font-black">{seconds}s</span></div>
      </div>

      {!isCompleted ? (
        <div className="w-full flex flex-col items-center space-y-6">
          {/* Statement card */}
          <div className="w-full bg-slate-50 p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-inner flex flex-col items-center text-center">
            <span className="text-3xl mb-3">🐌</span>
            <p className="text-base sm:text-lg font-bold text-slate-800 leading-relaxed max-w-xl">
              « {currentItem.statement} »
            </p>
          </div>

          {/* VRAI / FAUX Buttons */}
          <div className="grid grid-cols-2 gap-4 w-full max-w-md">
            <button
              disabled={userChoice !== null}
              onClick={() => handleAnswer(true)}
              className={`py-4 sm:py-5 rounded-2xl font-black text-lg sm:text-xl shadow-xs transition-all cursor-pointer flex items-center justify-center gap-2 border-2 ${
                userChoice !== null
                  ? currentItem.isTrue
                    ? 'bg-emerald-500 text-white border-emerald-600 ring-2 ring-emerald-300'
                    : userChoice === true
                    ? 'bg-rose-500 text-white border-rose-600'
                    : 'bg-slate-100 text-slate-400 border-slate-200 opacity-60'
                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-300 hover:scale-102'
              }`}
            >
              <span>✅</span> VRAI
            </button>
            <button
              disabled={userChoice !== null}
              onClick={() => handleAnswer(false)}
              className={`py-4 sm:py-5 rounded-2xl font-black text-lg sm:text-xl shadow-xs transition-all cursor-pointer flex items-center justify-center gap-2 border-2 ${
                userChoice !== null
                  ? !currentItem.isTrue
                    ? 'bg-emerald-500 text-white border-emerald-600 ring-2 ring-emerald-300'
                    : userChoice === false
                    ? 'bg-rose-500 text-white border-rose-600'
                    : 'bg-slate-100 text-slate-400 border-slate-200 opacity-60'
                  : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-300 hover:scale-102'
              }`}
            >
              <span>❌</span> FAUX
            </button>
          </div>

          {/* Feedback & Explanation */}
          {userChoice !== null && (
            <div className={`w-full p-4 rounded-2xl border text-center space-y-1.5 animate-fade-in ${
              userChoice === currentItem.isTrue
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}>
              <div className="font-black text-sm flex items-center justify-center gap-1.5">
                {userChoice === currentItem.isTrue ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    Excellente réponse !
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-rose-600" />
                    Et non !
                  </>
                )}
              </div>
              <p className="text-xs font-medium text-slate-700">
                {currentItem.explanation}
              </p>
              <button
                onClick={handleNext}
                className="mt-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl shadow-xs transition-all cursor-pointer inline-flex items-center gap-1.5"
              >
                <span>{currentIndex + 1 < items.length ? 'Suivant' : 'Terminer'}</span>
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
          <h3 className="text-xl font-black text-emerald-800">Partie terminée !</h3>
          <p className="text-sm text-emerald-700 font-medium">
            Score : <span className="font-black">{score} / {items.length * 20}</span> en {seconds}s.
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
