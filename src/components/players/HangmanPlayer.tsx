import React, { useState, useEffect, useRef } from 'react';
import { Trophy, RotateCcw, AlertTriangle, Lightbulb } from 'lucide-react';
import { PlayerSaveSnapshot } from '../../types';

interface HangmanItem {
  word: string;
  hint: string;
}

interface HangmanPlayerProps {
  gameData: HangmanItem[] | any;
  onComplete: (score: number, maxScore: number, timeSpent: number) => void;
  title: string;
  description: string;
  isPaused?: boolean;
  initialSavedState?: Record<string, any> | null;
  onSaveStateChange?: (snapshot: PlayerSaveSnapshot) => void;
}

export const HangmanPlayer: React.FC<HangmanPlayerProps> = ({
  gameData,
  onComplete,
  title,
  description,
  isPaused = false,
  initialSavedState = null,
  onSaveStateChange,
}) => {
  const items: HangmanItem[] = Array.isArray(gameData) ? gameData : [
    { word: "REACT", hint: "Bibliothèque JavaScript populaire." },
    { word: "TYPESCRIPT", hint: "Superset de JavaScript typé." }
  ];

  const [currentIndex, setCurrentIndex] = useState<number>(() =>
    typeof initialSavedState?.currentIndex === 'number'
      ? Math.min(Math.max(0, initialSavedState.currentIndex), Math.max(0, items.length - 1))
      : 0
  );
  const currentItem = items[currentIndex] || { word: "TEST", hint: "Indice par défaut" };
  const targetWord = currentItem.word.toUpperCase();

  const [guessedLetters, setGuessedLetters] = useState<string[]>(() =>
    Array.isArray(initialSavedState?.guessedLetters) ? initialSavedState.guessedLetters : []
  );
  const [mistakes, setMistakes] = useState<number>(() =>
    typeof initialSavedState?.mistakes === 'number' ? initialSavedState.mistakes : 0
  );
  const maxMistakes = 6;
  const [seconds, setSeconds] = useState<number>(() =>
    typeof initialSavedState?.seconds === 'number' ? initialSavedState.seconds : 0
  );
  const [score, setScore] = useState<number>(() =>
    typeof initialSavedState?.score === 'number' ? initialSavedState.score : 0
  );
  const [isGameFinished, setIsGameFinished] = useState<boolean>(() =>
    Boolean(initialSavedState?.isGameFinished)
  );
  const nextTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (nextTimerRef.current !== null) {
        window.clearTimeout(nextTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (isGameFinished || isPaused) return;
    const timer = window.setInterval(() => setSeconds(s => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [isGameFinished, isPaused]);

  useEffect(() => {
    if (!onSaveStateChange || items.length === 0) return;
    const uniqueTargetLetters = Array.from(new Set(targetWord.replace(/\s+/g, '').split('')));
    const matchedInWord = uniqueTargetLetters.filter((ch) => guessedLetters.includes(ch)).length;
    const currentWordFraction = uniqueTargetLetters.length > 0 ? matchedInWord / uniqueTargetLetters.length : 0;
    const progressPercent = isGameFinished
      ? 100
      : Math.min(99, Math.round(((currentIndex + currentWordFraction) / items.length) * 100));

    onSaveStateChange({
      progressPercent,
      enteredResponses: { currentIndex, guessedLetters },
      gameState: {
        currentIndex,
        guessedLetters,
        mistakes,
        score,
        seconds,
        isGameFinished,
      },
    });
  }, [currentIndex, guessedLetters, mistakes, score, seconds, isGameFinished, items.length, targetWord, onSaveStateChange]);

  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

  const handleGuess = (letter: string) => {
    if (guessedLetters.includes(letter) || isGameFinished || isPaused || mistakes >= maxMistakes) return;

    const newGuessed = [...guessedLetters, letter];
    setGuessedLetters(newGuessed);

    if (!targetWord.includes(letter)) {
      const newMistakes = mistakes + 1;
      setMistakes(newMistakes);
      if (newMistakes >= maxMistakes) {
        handleNextWord(false);
      }
    } else {
      const isWon = targetWord.split('').every(char => char === ' ' || newGuessed.includes(char));
      if (isWon) {
        setScore(prev => prev + 1);
        handleNextWord(true);
      }
    }
  };

  const handleNextWord = (won: boolean) => {
    if (currentIndex < items.length - 1) {
      if (nextTimerRef.current !== null) window.clearTimeout(nextTimerRef.current);
      nextTimerRef.current = window.setTimeout(() => {
        setCurrentIndex(prev => prev + 1);
        setGuessedLetters([]);
        setMistakes(0);
      }, 1200);
    } else {
      setIsGameFinished(true);
      onComplete(score + (won ? 1 : 0), items.length, seconds);
    }
  };

  if (isGameFinished) {
    return (
      <div className="max-w-xl mx-auto p-8 bg-white rounded-2xl shadow-xl border border-slate-100 text-center">
        <Trophy className="w-16 h-16 text-amber-500 mx-auto mb-4 animate-bounce" />
        <h2 className="text-2xl font-bold text-slate-800">Partie de Pendu terminée !</h2>
        <p className="text-slate-600 mt-2">{title}</p>
        <div className="my-6 p-6 bg-slate-50 rounded-2xl border border-slate-200">
          <div className="text-4xl font-extrabold text-amber-600 mb-1">{score} / {items.length}</div>
          <p className="text-sm font-medium text-slate-500">Mots devinés avec succès</p>
        </div>
        <button
          onClick={() => {
            if (nextTimerRef.current !== null) window.clearTimeout(nextTimerRef.current);
            setCurrentIndex(0);
            setGuessedLetters([]);
            setMistakes(0);
            setScore(0);
            setSeconds(0);
            setIsGameFinished(false);
          }}
          className="inline-flex items-center gap-2 px-6 py-3 bg-amber-600 hover:bg-amber-700 text-white font-semibold rounded-xl shadow-md transition-colors"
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
        <div className="mt-3 flex justify-center items-center gap-4 text-xs font-semibold">
          <span className="px-3 py-1 bg-amber-50 text-amber-800 rounded-full border border-amber-200">
            Mot {currentIndex + 1} / {items.length}
          </span>
          <span className="px-3 py-1 bg-rose-50 text-rose-700 rounded-full border border-rose-200 flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5" /> Erreurs : {mistakes} / {maxMistakes}
          </span>
        </div>
      </div>

      {/* Hangman Visual Representation */}
      <div className="flex justify-center mb-6">
        <div className="w-40 h-40 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-center relative">
          <svg viewBox="0 0 100 100" className="w-full h-full p-2 stroke-slate-800" fill="none" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
            {/* Base and Pole always shown slightly lighter if wanted, or let's draw pole progressively too?
                Standard hangman: base, pole, top, rope are often drawn first, or progressive. Let's say the gallows are already there, and 6 mistakes draw the man. */}
            <path d="M 10 90 L 50 90 M 30 90 L 30 10 L 70 10 L 70 20" className="stroke-slate-400" />
            
            {/* 1 mistake: Head */}
            {mistakes >= 1 && <circle cx="70" cy="30" r="10" />}
            {/* 2 mistakes: Body */}
            {mistakes >= 2 && <line x1="70" y1="40" x2="70" y2="60" />}
            {/* 3 mistakes: Left Arm */}
            {mistakes >= 3 && <line x1="70" y1="45" x2="55" y2="55" />}
            {/* 4 mistakes: Right Arm */}
            {mistakes >= 4 && <line x1="70" y1="45" x2="85" y2="55" />}
            {/* 5 mistakes: Left Leg */}
            {mistakes >= 5 && <line x1="70" y1="60" x2="55" y2="80" />}
            {/* 6 mistakes: Right Leg */}
            {mistakes >= 6 && <line x1="70" y1="60" x2="85" y2="80" />}
          </svg>
        </div>
      </div>

      {/* Hint */}
      <div className="mb-6 p-4 bg-amber-50/60 border border-amber-200/60 rounded-xl flex items-start gap-3">
        <Lightbulb className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <span className="text-xs font-bold text-amber-800 uppercase tracking-wider block mb-0.5">Indice</span>
          <p className="text-sm text-amber-900">{currentItem.hint}</p>
        </div>
      </div>

      {/* Word display */}
      <div className="flex justify-center gap-2 flex-wrap mb-8">
        {targetWord.split('').map((char, idx) => {
          const revealed = char === ' ' || guessedLetters.includes(char) || mistakes >= maxMistakes;
          return (
            <div
              key={idx}
              className={`w-10 h-12 flex items-center justify-center text-xl font-bold rounded-lg border ${
                char === ' ' 
                  ? 'border-transparent w-4' 
                  : revealed 
                    ? 'bg-amber-50 border-amber-300 text-amber-900' 
                    : 'bg-slate-100 border-slate-300 text-slate-400'
              }`}
            >
              {revealed ? char : '_'}
            </div>
          );
        })}
      </div>

      {/* Virtual Keyboard */}
      <div className="grid grid-cols-7 gap-1.5">
        {alphabet.split('').map(letter => {
          const used = guessedLetters.includes(letter);
          const isCorrect = targetWord.includes(letter);
          
          let btnClass = "bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-200";
          if (used) {
            btnClass = isCorrect 
              ? "bg-emerald-100 text-emerald-800 border-emerald-300 font-bold" 
              : "bg-slate-200 text-slate-400 border-slate-300 opacity-50";
          }

          return (
            <button
              key={letter}
              onClick={() => handleGuess(letter)}
              disabled={used || isGameFinished}
              className={`p-2 rounded-lg text-sm font-semibold border transition-all ${btnClass}`}
            >
              {letter}
            </button>
          );
        })}
      </div>
    </div>
  );
};
