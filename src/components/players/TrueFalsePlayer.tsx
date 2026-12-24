import React, { useState, useEffect, useMemo } from 'react';
import { RefreshCw, CheckCircle2, XCircle, ArrowRight } from 'lucide-react';
import { PlayerSaveSnapshot } from '../../types';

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
  initialSavedState?: Record<string, any> | null;
  onSaveStateChange?: (snapshot: PlayerSaveSnapshot) => void;
}

const DEFAULT_ITEMS: TrueFalseItem[] = [
  {
    id: 'tf1',
    statement: "Les flocons de neige possèdent presque toujours 6 branches grâce à la structure moléculaire de la glace.",
    isTrue: true,
    explanation: "C'est VRAI ! Les molécules d'eau s'assemblent en cristaux hexagonaux, créant des flocons à 6 branches."
  },
  {
    id: 'tf2',
    statement: "La tradition de décorer un sapin de Noël est apparue pour la première fois en Alsace au XVIe siècle.",
    isTrue: true,
    explanation: "C'est VRAI ! Les premiers sapins décorés de pommes et d'hosties sont attestés en Alsace dès le XVIe siècle."
  },
  {
    id: 'tf3',
    statement: "Le houx perd toutes ses feuilles dès les premières gelées de décembre.",
    isTrue: false,
    explanation: "C'est FAUX ! Le houx possède un feuillage persistant qui reste bien vert tout l'hiver."
  },
  {
    id: 'tf4',
    statement: "En France, les enfants écrivant au Père Noël reçoivent une réponse officielle grâce au secrétariat de La Poste créé en 1962.",
    isTrue: true,
    explanation: "C'est VRAI ! Chaque hiver depuis 1962, les lutins du secrétariat du Père Noël répondent gratuitement aux lettres."
  },
  {
    id: 'tf5',
    statement: "Le pain d'épices traditionnel ne contient aucune épice, seulement du sucre blanc.",
    isTrue: false,
    explanation: "C'est FAUX ! Il est parfumé au miel et aux épices chaleureuses comme la cannelle, la badiane et le gingembre."
  }
];

export const TrueFalsePlayer: React.FC<TrueFalsePlayerProps> = ({
  gameData,
  title,
  description,
  onComplete,
  isPaused = false,
  initialSavedState = null,
  onSaveStateChange,
}) => {
  const rawList = gameData?.items || gameData?.statements || gameData?.questions || (Array.isArray(gameData) ? gameData : DEFAULT_ITEMS);
  const items: TrueFalseItem[] = useMemo(() => {
    if (!Array.isArray(rawList)) return DEFAULT_ITEMS;
    return rawList.map((it: any, idx: number) => ({
      id: it?.id ? String(it.id) : `tf_${idx + 1}`,
      statement: String(it?.statement || it?.text || it?.question || `Affirmation ${idx + 1}`),
      isTrue: typeof it?.isTrue === 'boolean' ? it.isTrue : (typeof it?.correctAnswer === 'boolean' ? it.correctAnswer : true),
      explanation: String(it?.explanation || it?.feedback || '')
    }));
  }, [rawList]);
  const [currentIndex, setCurrentIndex] = useState<number>(() =>
    typeof initialSavedState?.currentIndex === 'number'
      ? Math.min(Math.max(0, initialSavedState.currentIndex), Math.max(0, items.length - 1))
      : 0
  );
  const [userChoice, setUserChoice] = useState<boolean | null>(() =>
    typeof initialSavedState?.userChoice === 'boolean' ? initialSavedState.userChoice : null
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

  const currentItem = items[currentIndex];

  useEffect(() => {
    if (isCompleted || isPaused) return;
    const timer = window.setInterval(() => setSeconds(s => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [isCompleted, isPaused]);

  useEffect(() => {
    if (!onSaveStateChange || items.length === 0) return;
    const progressPercent = isCompleted
      ? 100
      : Math.min(99, Math.round(((currentIndex + (userChoice !== null ? 1 : 0)) / items.length) * 100));

    onSaveStateChange({
      progressPercent,
      enteredResponses: { currentIndex, userChoice },
      gameState: {
        currentIndex,
        userChoice,
        score,
        seconds,
        isCompleted,
      },
    });
  }, [currentIndex, userChoice, score, seconds, isCompleted, items.length, onSaveStateChange]);

  const handleAnswer = (choice: boolean) => {
    if (userChoice !== null || isCompleted || isPaused) return;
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
      onComplete(score, items.length * 20, seconds);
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
        {description?.trim() && (
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1 leading-relaxed whitespace-pre-line">{description}</p>
        )}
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
            <span className="text-3xl mb-3">🎄</span>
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
