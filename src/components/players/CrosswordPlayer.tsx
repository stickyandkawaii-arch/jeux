import React, { useState, useEffect } from 'react';
import { Trophy, RotateCcw, CheckCircle2 } from 'lucide-react';
import { PlayerSaveSnapshot } from '../../types';

interface CrosswordItem {
  word: string;
  clue: string;
}

interface CrosswordPlayerProps {
  gameData: CrosswordItem[] | any;
  onComplete: (score: number, maxScore: number, timeSpent: number) => void;
  title: string;
  description: string;
  isPaused?: boolean;
  initialSavedState?: Record<string, any> | null;
  onSaveStateChange?: (snapshot: PlayerSaveSnapshot) => void;
}

export const CrosswordPlayer: React.FC<CrosswordPlayerProps> = ({
  gameData,
  onComplete,
  title,
  description,
  isPaused = false,
  initialSavedState = null,
  onSaveStateChange,
}) => {
  const items: CrosswordItem[] = Array.isArray(gameData) ? gameData : [
    { word: "PYTHON", clue: "Langage de programmation populaire au serpent." },
    { word: "REACT", clue: "Bibliothèque UI." }
  ];

  const [inputs, setInputs] = useState<{ [key: number]: string }>(() =>
    initialSavedState?.inputs && typeof initialSavedState.inputs === 'object'
      ? initialSavedState.inputs
      : {}
  );
  const [isFinished, setIsFinished] = useState<boolean>(() =>
    Boolean(initialSavedState?.isFinished)
  );
  const [seconds, setSeconds] = useState<number>(() =>
    typeof initialSavedState?.seconds === 'number' ? initialSavedState.seconds : 0
  );
  const [score, setScore] = useState<number>(() =>
    typeof initialSavedState?.score === 'number' ? initialSavedState.score : 0
  );

  useEffect(() => {
    if (isFinished || isPaused) return;
    const timer = window.setInterval(() => setSeconds(s => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [isFinished, isPaused]);

  useEffect(() => {
    if (!onSaveStateChange || items.length === 0) return;
    const filledCount = items.filter((_, idx) => Boolean((inputs[idx] || '').trim())).length;
    const progressPercent = isFinished
      ? 100
      : Math.min(99, Math.round((filledCount / items.length) * 100));

    onSaveStateChange({
      progressPercent,
      enteredResponses: inputs,
      gameState: {
        inputs,
        isFinished,
        score,
        seconds,
      },
    });
  }, [inputs, isFinished, score, seconds, items, onSaveStateChange]);

  const handleInputChange = (index: number, val: string) => {
    setInputs(prev => ({ ...prev, [index]: val.toUpperCase() }));
  };

  const handleVerify = () => {
    let correctCount = 0;
    items.forEach((item, idx) => {
      const userVal = (inputs[idx] || "").trim().toUpperCase();
      if (userVal === item.word.toUpperCase()) {
        correctCount++;
      }
    });

    setScore(correctCount);
    setIsFinished(true);
    onComplete(correctCount, items.length, seconds);
  };

  if (isFinished) {
    return (
      <div className="max-w-xl mx-auto p-8 bg-white rounded-2xl shadow-xl border border-slate-100 text-center">
        <Trophy className="w-16 h-16 text-emerald-500 mx-auto mb-4 animate-bounce" />
        <h2 className="text-2xl font-bold text-slate-800">Mots Croisés terminés !</h2>
        <p className="text-slate-600 mt-2">{title}</p>
        <div className="my-6 p-6 bg-slate-50 rounded-2xl border border-slate-200">
          <div className="text-4xl font-extrabold text-emerald-600 mb-1">{score} / {items.length}</div>
          <p className="text-sm font-medium text-slate-500">Mots correctement trouvés</p>
        </div>
        <button
          onClick={() => {
            setIsFinished(false);
            setInputs({});
            setScore(0);
            setSeconds(0);
          }}
          className="inline-flex items-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl shadow-md transition-colors"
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
      </div>

      <div className="space-y-4 mb-8">
        {items.map((item, idx) => (
          <div key={idx} className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
            <div className="flex items-start gap-2 mb-2">
              <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                {idx + 1}
              </span>
              <p className="text-sm font-medium text-slate-800">{item.clue}</p>
            </div>
            <div className="flex items-center gap-2 pl-8">
              <input
                type="text"
                maxLength={item.word.length}
                value={inputs[idx] || ""}
                onChange={e => handleInputChange(idx, e.target.value)}
                placeholder={`(${item.word.length} lettres)`}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-bold tracking-widest uppercase focus:ring-2 focus:ring-emerald-500"
              />
              <span className="text-xs text-slate-400 font-mono whitespace-nowrap">{item.word.length} lettres</span>
            </div>
          </div>
        ))}
      </div>

      <button
        onClick={handleVerify}
        className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl shadow-md transition-colors flex items-center justify-center gap-2"
      >
        <CheckCircle2 className="w-5 h-5" /> Vérifier mes réponses
      </button>
    </div>
  );
};
