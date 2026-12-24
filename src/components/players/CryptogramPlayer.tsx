import React, { useState, useEffect, useRef } from 'react';
import { RefreshCw, Lightbulb } from 'lucide-react';
import { PlayerSaveSnapshot } from '../../types';

interface CryptogramPlayerProps {
  gameData?: any;
  title: string;
  description: string;
  onComplete: (score: number, maxScore: number, timeSpent: number) => void;
  isPaused?: boolean;
  initialSavedState?: Record<string, any> | null;
  onSaveStateChange?: (snapshot: PlayerSaveSnapshot) => void;
}

const DEFAULT_SENTENCE = "LES FLOCONS DE NOEL SCINTILLENT AU CHALET STICKY";
const DEFAULT_AUTHOR = "Club Sticky";

export const CryptogramPlayer: React.FC<CryptogramPlayerProps> = ({
  gameData,
  title,
  description,
  onComplete,
  isPaused = false,
  initialSavedState = null,
  onSaveStateChange,
}) => {
  const sentence: string = (gameData?.sentence || gameData?.phrase || gameData?.text || DEFAULT_SENTENCE).toUpperCase();
  const rawAuthor: string = gameData?.author || DEFAULT_AUTHOR;
  const normalizedAuthor = rawAuthor.trim().toLowerCase().replace(/[\u2019\u2018]/g, "'");
  const author: string =
    normalizedAuthor === "the snail's gazette" ||
    normalizedAuthor === "snail's gazette" ||
    normalizedAuthor.includes("snail's gazette")
      ? DEFAULT_AUTHOR
      : rawAuthor;

  const hasSavedCipher =
    initialSavedState?.cipherMap &&
    typeof initialSavedState.cipherMap === 'object' &&
    Object.keys(initialSavedState.cipherMap).length > 0;

  // Build symbol/number mapping for each letter A-Z
  const [cipherMap, setCipherMap] = useState<Record<string, number>>(() =>
    hasSavedCipher ? initialSavedState!.cipherMap : {}
  );
  const [userDecodedMap, setUserDecodedMap] = useState<Record<number, string>>(() =>
    initialSavedState?.userDecodedMap && typeof initialSavedState.userDecodedMap === 'object'
      ? initialSavedState.userDecodedMap
      : {}
  );
  const [selectedCipherNum, setSelectedCipherNum] = useState<number | null>(() =>
    typeof initialSavedState?.selectedCipherNum === 'number' ? initialSavedState.selectedCipherNum : null
  );
  const [seconds, setSeconds] = useState<number>(() =>
    typeof initialSavedState?.seconds === 'number' ? initialSavedState.seconds : 0
  );
  const [isCompleted, setIsCompleted] = useState<boolean>(() =>
    Boolean(initialSavedState?.isCompleted)
  );
  const [usedHints, setUsedHints] = useState<number>(() =>
    typeof initialSavedState?.usedHints === 'number' ? initialSavedState.usedHints : 0
  );
  const [hintMessage, setHintMessage] = useState<string | null>(null);
  const skipInitialInitRef = useRef<boolean>(Boolean(hasSavedCipher));
  const hintTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (skipInitialInitRef.current) {
      skipInitialInitRef.current = false;
      return;
    }
    // Generate static mapping for each unique character
    const uniqueChars = Array.from(new Set(sentence.replace(/[^A-Z]/g, ''))).sort();
    const map: Record<string, number> = {};
    uniqueChars.forEach((char, idx) => {
      map[char] = (idx * 3 + 7) % 29 + 1; // consistent number assignment
    });
    setCipherMap(map);

    // Provide 2 pre-filled starter letters as gentle help
    if (uniqueChars.length > 2) {
      setUserDecodedMap({
        [map[uniqueChars[0]]]: uniqueChars[0],
        [map[uniqueChars[1]]]: uniqueChars[1]
      });
    } else {
      setUserDecodedMap({});
    }
  }, [sentence]);

  useEffect(() => {
    if (isCompleted || isPaused) return;
    const timer = window.setInterval(() => setSeconds(s => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [isCompleted, isPaused]);

  // Check victory condition
  useEffect(() => {
    if (Object.keys(cipherMap).length === 0 || isCompleted) return;

    let allCorrect = true;
    for (const [letter, code] of Object.entries(cipherMap)) {
      if (userDecodedMap[code] !== letter) {
        allCorrect = false;
        break;
      }
    }

    if (allCorrect) {
      setIsCompleted(true);
      onComplete(100, 100, seconds);
    }
  }, [userDecodedMap, cipherMap, isCompleted, onComplete, seconds]);

  useEffect(() => {
    if (!onSaveStateChange || Object.keys(cipherMap).length === 0) return;
    const totalKeys = Object.keys(cipherMap).length;
    const decodedCount = Object.entries(cipherMap).filter(
      ([letter, code]) => Boolean(userDecodedMap[Number(code)]) && userDecodedMap[Number(code)] === letter
    ).length;
    const filledCount = Object.values(cipherMap).filter((code) => Boolean(userDecodedMap[Number(code)])).length;
    const progressPercent = isCompleted
      ? 100
      : totalKeys > 0
        ? Math.min(99, Math.round((Math.max(decodedCount, Math.floor(filledCount * 0.6)) / totalKeys) * 100))
        : 0;

    onSaveStateChange({
      progressPercent,
      enteredResponses: userDecodedMap,
      usedHints,
      gameState: {
        cipherMap,
        userDecodedMap,
        selectedCipherNum,
        seconds,
        isCompleted,
        usedHints,
      },
    });
  }, [cipherMap, userDecodedMap, selectedCipherNum, seconds, isCompleted, usedHints, onSaveStateChange]);

  const handleSelectCode = (code: number) => {
    setSelectedCipherNum(code);
  };

  const handleInputLetter = (letter: string) => {
    if (selectedCipherNum === null || isCompleted) return;
    setUserDecodedMap(prev => ({
      ...prev,
      [selectedCipherNum]: letter
    }));
  };

  const handleClearCode = () => {
    if (selectedCipherNum === null || isCompleted) return;
    setUserDecodedMap(prev => {
      const next = { ...prev };
      delete next[selectedCipherNum];
      return next;
    });
  };

  const handleHint = () => {
    // Find an unmapped letter
    for (const [letter, codeVal] of Object.entries(cipherMap)) {
      const code = Number(codeVal);
      if (userDecodedMap[code] !== letter) {
        setUserDecodedMap(prev => ({ ...prev, [code]: letter }));
        setUsedHints(prev => prev + 1);
        setHintMessage(`Indice : le chiffre ${code} correspond à la lettre "${letter}" !`);
        if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
        hintTimerRef.current = window.setTimeout(() => setHintMessage(null), 3000);
        return;
      }
    }
  };

  const handleReset = () => {
    const uniqueChars = Array.from(new Set(sentence.replace(/[^A-Z]/g, ''))).sort();
    if (uniqueChars.length > 2) {
      setUserDecodedMap({
        [cipherMap[uniqueChars[0]]]: uniqueChars[0],
        [cipherMap[uniqueChars[1]]]: uniqueChars[1]
      });
    } else {
      setUserDecodedMap({});
    }
    setSelectedCipherNum(null);
    setSeconds(0);
    setUsedHints(0);
    setIsCompleted(false);
  };

  const words = sentence.split(' ');

  return (
    <div className="w-full max-w-2xl mx-auto bg-white rounded-3xl p-6 sm:p-8 shadow-md border border-slate-100 flex flex-col items-center">
      {/* Title */}
      <div className="text-center mb-4">
        <h2 className="text-base sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-snug flex items-center justify-center gap-2">
          <span>📜</span> {title}
        </h2>
        {description?.trim() && (
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1 leading-relaxed whitespace-pre-line">{description}</p>
        )}
      </div>

      {/* Stats bar */}
      <div className="w-full flex items-center justify-between bg-amber-50/80 border border-amber-100 px-4 py-2.5 rounded-2xl mb-5 text-xs sm:text-sm font-bold text-amber-900">
        <div>Temps : <span className="text-amber-600 font-black">{seconds}s</span></div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={handleHint}
            className="px-2.5 py-1 bg-white hover:bg-amber-50 text-amber-600 border border-amber-200 rounded-xl font-bold flex items-center gap-1 text-xs cursor-pointer shadow-2xs"
          >
            <Lightbulb className="w-3.5 h-3.5" /> Indice
          </button>
          <button
            onClick={handleReset}
            className="p-1.5 bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 rounded-xl font-bold flex items-center text-xs cursor-pointer shadow-2xs"
            title="Recommencer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {hintMessage && (
        <div className="mb-4 text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-xl animate-fade-in">
          {hintMessage}
        </div>
      )}

      {/* Sentence Words Layout */}
      <div className="w-full flex flex-wrap gap-x-4 gap-y-4 justify-center items-end bg-slate-50 p-4 sm:p-6 rounded-2xl border border-slate-200 mb-6 select-none">
        {words.map((word, wIdx) => (
          <div key={wIdx} className="flex gap-1">
            {word.split('').map((char, cIdx) => {
              const isLetter = /[A-Z]/.test(char);
              if (!isLetter) {
                return (
                  <div key={cIdx} className="flex flex-col items-center justify-end pb-2 font-black text-slate-500 text-lg">
                    {char}
                  </div>
                );
              }

              const code = cipherMap[char];
              const guessedLetter = userDecodedMap[code] || '';
              const isSelected = selectedCipherNum === code;
              const isCorrect = guessedLetter === char;

              return (
                <button
                  key={cIdx}
                  onClick={() => handleSelectCode(code)}
                  className={`flex flex-col items-center transition-all cursor-pointer ${
                    isSelected ? 'scale-105' : ''
                  }`}
                >
                  <div className={`w-8 h-9 sm:w-10 sm:h-11 rounded-xl flex items-center justify-center font-black text-base sm:text-lg border-2 shadow-2xs ${
                    isSelected
                      ? 'bg-amber-100 text-amber-900 border-amber-400 ring-2 ring-amber-300'
                      : guessedLetter
                      ? isCorrect
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                        : 'bg-rose-50 text-rose-700 border-rose-300'
                      : 'bg-white text-slate-700 border-slate-300 hover:border-amber-300'
                  }`}>
                    {guessedLetter}
                  </div>
                  <div className="text-[10px] sm:text-xs font-bold text-slate-500 mt-1">
                    {code}
                  </div>
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {/* Keyboard for decoding */}
      <div className="w-full flex flex-col items-center gap-1.5 mb-2">
        <div className="text-xs font-bold text-slate-500 mb-1">
          {selectedCipherNum !== null ? (
            <span>Attribuer une lettre au chiffre <span className="text-amber-600 font-black">{selectedCipherNum}</span> :</span>
          ) : (
            <span>Clique sur une case chiffrée ci-dessus pour la décoder :</span>
          )}
        </div>
        <div className="flex flex-wrap justify-center gap-1 max-w-lg">
          {"ABCDEFGHIJKLMNOPQRSTUVWXYZ".split('').map(letter => (
            <button
              key={letter}
              onClick={() => handleInputLetter(letter)}
              className="w-8 h-9 sm:w-9 sm:h-10 bg-white hover:bg-amber-50 active:bg-amber-100 text-slate-800 border border-slate-200 rounded-xl font-black text-sm shadow-2xs transition-all cursor-pointer"
            >
              {letter}
            </button>
          ))}
          <button
            onClick={handleClearCode}
            className="px-3 h-9 sm:h-10 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl font-bold text-xs shadow-2xs transition-all cursor-pointer"
          >
            Effacer
          </button>
        </div>
      </div>

      {isCompleted && (
        <div className="w-full bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-5 text-center space-y-2 animate-fade-in shadow-xs mt-4">
          <div className="text-3xl">🎉</div>
          <h3 className="text-xl font-black text-emerald-800">Message Décodé avec Succès !</h3>
          <p className="text-sm font-bold text-emerald-900 italic">« {sentence} »</p>
          <p className="text-xs text-emerald-600">— {author} • Résolu en {seconds}s</p>
        </div>
      )}
    </div>
  );
};
