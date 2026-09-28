import React, { useState } from 'react';
import { Trophy, CheckCircle2, XCircle, ArrowRight, RotateCcw } from 'lucide-react';

interface Question {
  question: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

interface QuizPlayerProps {
  gameData: { questions: Question[] };
  onComplete: (score: number, maxScore: number, timeSpent: number) => void;
  title: string;
  description: string;
  isFullScreen?: boolean;
}

export const QuizPlayer: React.FC<QuizPlayerProps> = ({
  gameData,
  onComplete,
  title,
  description,
  isFullScreen = false
}) => {
  const questions = gameData.questions || [];
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [score, setScore] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [startTime] = useState(Date.now());

  if (questions.length === 0) {
    return <div className="text-center p-8 text-slate-500">Aucune question dans ce quiz.</div>;
  }

  const currentQ = questions[currentIndex];

  const handleSelectOption = (idx: number) => {
    if (isAnswered || isFinished) return;
    setSelectedOption(idx);
    setIsAnswered(true);

    const isCorrect = idx === currentQ.correctIndex;
    if (isCorrect) {
      setScore(prev => prev + 1);
    }
  };

  const handleNext = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(prev => prev + 1);
      setSelectedOption(null);
      setIsAnswered(false);
    } else {
      setIsFinished(true);
      const timeSpent = Math.floor((Date.now() - startTime) / 1000);
      onComplete(score + (selectedOption === currentQ.correctIndex ? 1 : 0), questions.length, timeSpent);
    }
  };

  if (isFinished) {
    const finalScore = score;
    const maxScore = questions.length;
    const percentage = Math.round((finalScore / maxScore) * 100);

    return (
      <div className="max-w-xl mx-auto p-8 bg-white rounded-2xl shadow-xl border border-slate-100 text-center">
        <Trophy className="w-16 h-16 text-amber-500 mx-auto mb-4 animate-bounce" />
        <h2 className="text-2xl font-bold text-slate-800">Quiz terminé !</h2>
        <p className="text-slate-600 mt-2">{title}</p>
        
        <div className="my-6 p-6 bg-slate-50 rounded-2xl border border-slate-200">
          <div className="text-4xl font-extrabold text-indigo-600 mb-1">{finalScore} / {maxScore}</div>
          <p className="text-sm font-medium text-slate-500">Soit {percentage}% de bonnes réponses</p>
        </div>

        <button
          onClick={() => {
            setCurrentIndex(0);
            setScore(0);
            setSelectedOption(null);
            setIsAnswered(false);
            setIsFinished(false);
          }}
          className="inline-flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl shadow-md transition-colors"
        >
          <RotateCcw className="w-4 h-4" /> Rejouer le quiz
        </button>
      </div>
    );
  }

  return (
    <div className={`max-w-2xl mx-auto ${isFullScreen ? 'p-2 sm:p-4 border-0 shadow-none' : 'p-6 md:p-8 bg-white rounded-2xl shadow-xl border border-slate-100'}`}>
      {!isFullScreen && (
        <div className="flex justify-between items-center mb-6">
          <div>
            <h2 className="text-base sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-snug">{title}</h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{description}</p>
          </div>
          <span className="text-xs font-semibold px-3 py-1 bg-indigo-50 text-indigo-700 rounded-full border border-indigo-200">
            Question {currentIndex + 1} / {questions.length}
          </span>
        </div>
      )}

      {isFullScreen && (
        <div className="flex justify-center mb-4">
           <span className="text-xs font-bold px-3 py-1 bg-indigo-50 text-indigo-700 rounded-full border border-indigo-100">
            Question {currentIndex + 1} / {questions.length}
          </span>
        </div>
      )}

      <div className="mb-6">
        <h3 className="text-lg font-semibold text-slate-900 mb-4 leading-relaxed">
          {currentQ.question}
        </h3>

        <div className="space-y-3">
          {currentQ.options.map((option, idx) => {
            let btnStyle = "bg-white text-slate-700 border-slate-200 hover:bg-slate-50";
            if (isAnswered) {
              if (idx === currentQ.correctIndex) {
                btnStyle = "bg-emerald-50 text-emerald-800 border-emerald-300 font-semibold";
              } else if (idx === selectedOption) {
                btnStyle = "bg-rose-50 text-rose-800 border-rose-300 font-semibold";
              } else {
                btnStyle = "bg-slate-50 text-slate-400 border-slate-200 opacity-60";
              }
            }

            return (
              <button
                key={idx}
                onClick={() => handleSelectOption(idx)}
                disabled={isAnswered}
                className={`w-full text-left p-4 rounded-xl border transition-all flex items-center justify-between ${btnStyle}`}
              >
                <span>{option}</span>
                {isAnswered && idx === currentQ.correctIndex && (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                )}
                {isAnswered && idx === selectedOption && idx !== currentQ.correctIndex && (
                  <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {isAnswered && currentQ.explanation && (
        <div className="mb-6 p-4 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-600">
          <span className="font-semibold text-slate-800 block mb-1">Explication :</span>
          {currentQ.explanation}
        </div>
      )}

      {isAnswered && (
        <div className="flex justify-end">
          <button
            onClick={handleNext}
            className="inline-flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl shadow-md transition-colors"
          >
            <span>{currentIndex < questions.length - 1 ? "Question suivante" : "Voir les résultats"}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
