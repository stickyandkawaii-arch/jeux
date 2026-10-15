import React, { useState, useEffect, useRef, useMemo } from 'react';
import { RefreshCw, Lightbulb, Download, Printer, KeyRound, Sparkles, X, Delete, CheckCircle2 } from 'lucide-react';
import { toPng } from 'html-to-image';

import { KAWAII_SYMBOLS } from '../editors/CodedPhraseEditor';

interface CodedPhrasePlayerProps {
  gameData?: any;
  title: string;
  description: string;
  onComplete: (score: number, maxScore: number, timeSpent: number) => void;
  isPaused?: boolean;
  isFullScreen?: boolean;
  allowPngDownload?: boolean;
}

const DEFAULT_PHRASE = "LE PETIT ESCARGOT SE PROMENE TRANQUILLEMENT DANS LE JARDIN FLEURI";
const DEFAULT_AUTHOR = "The Snail's Gazette";
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split('');

export const CodedPhrasePlayer: React.FC<CodedPhrasePlayerProps> = ({
  gameData,
  title,
  description,
  onComplete,
  isPaused = false,
  isFullScreen = false,
  allowPngDownload = true
}) => {
  const rawText: string = gameData?.text || DEFAULT_PHRASE;
  const author: string = gameData?.author || DEFAULT_AUTHOR;
  const showHiddenLettersClue: boolean = gameData?.showHiddenLettersClue ?? true;

  // Clean uppercase text
  const cleanText = useMemo(() => {
    return rawText.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }, [rawText]);

  // Unique letters present in the text
  const uniqueLetters = useMemo(() => {
    return Array.from(new Set(cleanText.replace(/[^A-Z]/g, ''))).sort();
  }, [cleanText]);

  // Coded letters configured by creator (or default to all except 2)
  const codedLetters: string[] = useMemo(() => {
    if (Array.isArray(gameData?.codedLetters)) {
      // Filter strictly to letters that exist in this phrase and ensure unique!
      return Array.from(new Set(gameData.codedLetters.filter((l: string) => uniqueLetters.includes(l))));
    }
    // Default: code all unique letters except 2 common ones
    return uniqueLetters.slice(0, Math.max(0, uniqueLetters.length - 2));
  }, [gameData?.codedLetters, uniqueLetters]);

  // Uncoded (revealed / clue) letters
  const revealedLetters: string[] = useMemo(() => {
    return uniqueLetters.filter(l => !codedLetters.includes(l));
  }, [uniqueLetters, codedLetters]);

  // Symbol map
  const symbolMap: Record<string, string> = useMemo(() => {
    const rawMap = (gameData?.symbolMap && Object.keys(gameData.symbolMap).length > 0)
      ? gameData.symbolMap
      : {};
    const defaultSymbols = (KAWAII_SYMBOLS && KAWAII_SYMBOLS.length > 0
      ? KAWAII_SYMBOLS
      : ['🌸', '🐌', '☀️', '🍄', '🍀', '🧁', '🍓', '🎀', '🌙', '🎈', '💎', '🐱', '🍩', '🥑', '🌿', '⭐', '🔑', '🍎', '🌼', '☕', '🍉', '🦋', '🍦', '🎨', '🌈', '👑'])
      .filter(s => typeof s === 'string' && s.trim().length > 0);
    const map: Record<string, string> = {};
    uniqueLetters.forEach((l, idx) => {
      const existing = rawMap[l];
      if (existing && typeof existing === 'string' && existing.trim().length > 0) {
        map[l] = existing.trim();
      } else {
        map[l] = defaultSymbols[idx % defaultSymbols.length] || '⭐';
      }
    });
    return map;
  }, [gameData?.symbolMap, uniqueLetters]);

  // Player's guessed letters for each coded symbol: { 'A': 'A', 'E': 'E', ... }
  const [userGuesses, setUserGuesses] = useState<Record<string, string>>({});
  const [selectedLetter, setSelectedLetter] = useState<string | null>(null);
  const [showFullAlphabet, setShowFullAlphabet] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isCompleted, setIsCompleted] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportFormat, setExportFormat] = useState<'a4' | 'a5'>('a4');
  const [hintToast, setHintToast] = useState<string | null>(null);

  const exportContainerRef = useRef<HTMLDivElement>(null);
  const pickerRef = useRef<HTMLDivElement>(null);

  // Set of letters currently placed by the user or pre-revealed
  const placedLettersSet = useMemo(() => {
    const set = new Set<string>(revealedLetters);
    (Object.values(userGuesses) as string[]).forEach((letter: string) => {
      if (letter) set.add(letter);
    });
    return set;
  }, [revealedLetters, userGuesses]);

  // Letters of the mystery phrase that are NOT yet placed anywhere
  const remainingPhraseLetters = useMemo(() => {
    return Array.from(new Set(codedLetters.filter(l => !placedLettersSet.has(l))));
  }, [codedLetters, placedLettersSet]);

  // Auto-select the first unsolved letter on load if none selected
  useEffect(() => {
    if (!selectedLetter && codedLetters.length > 0) {
      const firstUnsolved = codedLetters.find(l => !userGuesses[l]);
      if (firstUnsolved) {
        setSelectedLetter(firstUnsolved);
      }
    }
  }, [codedLetters, selectedLetter, userGuesses]);

  // Timer
  useEffect(() => {
    if (isCompleted || isPaused) return;
    const timer = setInterval(() => setElapsedSeconds(s => s + 1), 1000);
    return () => clearInterval(timer);
  }, [isCompleted, isPaused]);

  // Check victory condition
  useEffect(() => {
    if (isCompleted) return;

    if (codedLetters.length === 0) {
      setIsCompleted(true);
      setSelectedLetter(null);
      onComplete(100, 100, elapsedSeconds);
      return;
    }

    const allSolved = codedLetters.every(letter => userGuesses[letter] === letter);

    if (allSolved) {
      setIsCompleted(true);
      setSelectedLetter(null);
      onComplete(100, 100, elapsedSeconds);
    }
  }, [userGuesses, codedLetters, isCompleted, onComplete, elapsedSeconds]);

  // Physical keyboard typing
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isCompleted || isPaused) return;

      const key = e.key.toUpperCase();
      if (/^[A-Z]$/.test(key)) {
        if (selectedLetter && codedLetters.includes(selectedLetter)) {
          handleAssignLetter(key);
        }
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        if (selectedLetter && codedLetters.includes(selectedLetter)) {
          handleClearSelected();
        }
      } else if (e.key === 'Escape') {
        setSelectedLetter(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedLetter, codedLetters, isCompleted, isPaused]);

  // Tap on a coded cell: select it
  const handleSelectCell = (letter: string) => {
    if (!codedLetters.includes(letter) || isCompleted) return;
    setSelectedLetter(letter);
  };

  // Assign chosen letter & auto-advance to next unsolved symbol
  const handleAssignLetter = (letterToAssign: string) => {
    if (!selectedLetter || isCompleted) return;
    
    const currentTarget = selectedLetter;
    setUserGuesses(prev => ({
      ...prev,
      [currentTarget]: letterToAssign
    }));

    // Auto-advance to next empty symbol in sequence for convenience
    const currentIndex = codedLetters.indexOf(currentTarget);
    const nextUnsolved = codedLetters.slice(currentIndex + 1).concat(codedLetters.slice(0, currentIndex))
      .find(l => l !== currentTarget && !userGuesses[l]);
    
    if (nextUnsolved) {
      setSelectedLetter(nextUnsolved);
    }
  };

  // Clear guess for selected letter
  const handleClearSelected = () => {
    if (!selectedLetter || isCompleted) return;
    setUserGuesses(prev => {
      const next = { ...prev };
      delete next[selectedLetter];
      return next;
    });
  };

  // Hint button: reveal 1 missing letter
  const handleHint = () => {
    const unsolved = codedLetters.filter(letter => userGuesses[letter] !== letter);
    if (unsolved.length === 0) return;

    const randomUnsolved = unsolved[Math.floor(Math.random() * unsolved.length)];
    const symbol = symbolMap[randomUnsolved] || '⭐';

    setUserGuesses(prev => ({
      ...prev,
      [randomUnsolved]: randomUnsolved
    }));
    setSelectedLetter(randomUnsolved);

    setHintToast(`💡 Indice : Le symbole ${symbol} correspond à la lettre "${randomUnsolved}" !`);
    setTimeout(() => setHintToast(null), 4000);
  };

  // Reset puzzle
  const handleReset = () => {
    setUserGuesses({});
    setSelectedLetter(codedLetters[0] || null);
    setElapsedSeconds(0);
    setIsCompleted(false);
  };

  // Export PNG (Supporte formats A4 et A5)
  const handleExportPNG = async (selectedFormat: 'a4' | 'a5' = exportFormat) => {
    if (!exportContainerRef.current) return;
    setIsExporting(true);
    try {
      await new Promise(r => setTimeout(r, 250));
      const dataUrl = await toPng(exportContainerRef.current, {
        backgroundColor: '#ffffff',
        pixelRatio: selectedFormat === 'a5' ? 3 : 2.5
      });
      const link = document.createElement('a');
      const safeTitle = (title || 'phrase_codee').toLowerCase().replace(/[^a-z0-9]/g, '_');
      link.download = `phrase_codee_${safeTitle}_${selectedFormat.toUpperCase()}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('Erreur export PNG:', err);
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const solvedCount = codedLetters.filter(l => userGuesses[l] === l).length;
  const words = cleanText.split(' ');

  return (
    <div className={`w-full max-w-4xl mx-auto ${isFullScreen ? 'p-2 sm:p-4 border-0 shadow-none' : 'bg-white rounded-3xl p-3 sm:p-6 md:p-8 shadow-sm border border-slate-200'} space-y-4 select-none`}>
      {/* TOP BAR: MOBILE-OPTIMIZED SINGLE ROW */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-100 pb-3">
        <div className="min-w-0">
          <h2 className="text-base sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-snug truncate">
            {title || "Jeu de la Phrase Codée"}
          </h2>
          {description && (
            <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 font-medium line-clamp-1">
              {description}
            </p>
          )}
        </div>

        {/* CONTROLS BAR */}
        <div className="flex items-center gap-1.5 sm:gap-2 w-full sm:w-auto">
          {/* TIMER & PROGRESS PILL */}
          <div className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 bg-[#FAF7F2] px-3 py-1.5 rounded-full border border-amber-200 text-xs font-mono font-bold text-slate-800 shadow-2xs">
            <span className="text-amber-600 font-bold shrink-0">⏱️</span>
            <span>{Math.floor(elapsedSeconds / 60)}m {elapsedSeconds % 60 < 10 ? `0${elapsedSeconds % 60}` : elapsedSeconds % 60}s</span>
            <span className="text-amber-300 font-normal shrink-0">•</span>
            <span className="text-emerald-700 font-black shrink-0">
              {solvedCount}/{codedLetters.length}
            </span>
          </div>

          {/* HINT */}
          {!isCompleted && solvedCount < codedLetters.length && (
            <button
              type="button"
              onClick={handleHint}
              title="Indice : Révéler un symbole"
              className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold cursor-pointer transition-all shadow-2xs active:scale-95 shrink-0 flex items-center justify-center gap-1"
            >
              <Lightbulb className="w-4 h-4 text-amber-600 animate-bounce shrink-0" />
              <span className="hidden sm:inline">Indice</span>
            </button>
          )}

          {/* RESET */}
          <button
            type="button"
            onClick={handleReset}
            title="Recommencer"
            className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer transition-colors shadow-2xs shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span className="hidden sm:inline">Rejouer</span>
          </button>

          {/* PNG EXPORT AVEC CHOIX FORMAT A4 / A5 */}
          {allowPngDownload !== false && (
            <div className="flex items-center gap-1 bg-stone-100 p-0.5 rounded-full border border-stone-200">
              <div className="flex items-center text-[10px] font-black">
                <button
                  type="button"
                  onClick={() => setExportFormat('a4')}
                  className={`px-2 py-0.5 rounded-full transition-all cursor-pointer ${
                    exportFormat === 'a4'
                      ? 'bg-white text-slate-900 shadow-2xs font-black'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                  title="Format A4 (Standard 210×297 mm)"
                >
                  A4
                </button>
                <button
                  type="button"
                  onClick={() => setExportFormat('a5')}
                  className={`px-2 py-0.5 rounded-full transition-all cursor-pointer ${
                    exportFormat === 'a5'
                      ? 'bg-[#FF758F] text-white shadow-2xs font-black'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                  title="Format A5 (Carnet / Demi-page 148×210 mm)"
                >
                  A5
                </button>
              </div>
              <button
                type="button"
                onClick={() => handleExportPNG(exportFormat)}
                disabled={isExporting}
                title={`Télécharger la fiche PNG (${exportFormat.toUpperCase()})`}
                className="p-1.5 rounded-full bg-white hover:bg-slate-50 text-slate-700 cursor-pointer transition-colors shadow-2xs disabled:opacity-50 shrink-0 flex items-center gap-1 text-[11px] font-black"
              >
                <Download className="w-3.5 h-3.5 text-[#E11D48]" />
                <span className="hidden md:inline">{isExporting ? '...' : `PNG ${exportFormat.toUpperCase()}`}</span>
              </button>
            </div>
          )}

          {/* PRINT */}
          <button
            type="button"
            onClick={handlePrint}
            title="Imprimer"
            className="p-1.5 rounded-full border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer transition-colors shadow-2xs shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* HINT TOAST */}
      {hintToast && (
        <div className="p-2.5 bg-gradient-to-r from-amber-50 to-orange-50 border-2 border-amber-300 rounded-2xl text-xs font-extrabold text-amber-900 shadow-sm flex items-center gap-2 animate-fade-in">
          <span>{hintToast}</span>
        </div>
      )}

      {/* MAIN PLAYABLE PHRASE BOARD: ALWAYS 100% VISIBLE */}
      <div className="p-3 sm:p-6 bg-[#FAF9F5] border-2 border-amber-100/90 rounded-3xl shadow-xs overflow-x-hidden">
        <div className="flex flex-wrap gap-x-3 sm:gap-x-5 gap-y-4 sm:gap-y-6 justify-center items-end">
          {words.map((word, wIdx) => (
            <div key={`play-w-${wIdx}`} className="flex flex-wrap sm:flex-nowrap gap-1 sm:gap-1.5 items-end justify-center">
              {word.split('').map((char, cIdx) => {
                const isLetter = /[A-Z]/.test(char);
                if (!isLetter) {
                  return (
                    <div key={`play-punct-${wIdx}-${cIdx}`} className="flex flex-col items-center justify-end pb-1.5 font-black text-slate-500 text-base sm:text-xl">
                      {char}
                    </div>
                  );
                }

                const isCoded = codedLetters.includes(char);
                const symbol = symbolMap[char] || '⭐';
                const userGuess = userGuesses[char] || '';
                const isSelected = selectedLetter === char;
                const isCorrect = userGuess === char;

                if (!isCoded) {
                  // Pre-revealed letter given as clue: NO text above, clean spacer + letter!
                  return (
                    <div key={`play-rev-${wIdx}-${cIdx}`} className="flex flex-col items-center gap-1">
                      <div className="h-5 sm:h-6" aria-hidden="true" />
                      <div className="w-7 h-8.5 sm:w-9 sm:h-11 md:w-10 md:h-12 rounded-xl bg-emerald-50 border-2 border-emerald-300 flex items-center justify-center font-black text-xs sm:text-base md:text-lg text-emerald-950 shadow-2xs">
                        {char}
                      </div>
                    </div>
                  );
                }

                // Coded letter slot
                return (
                  <button
                    type="button"
                    key={`play-slot-${wIdx}-${cIdx}`}
                    onClick={() => handleSelectCell(char)}
                    className={`flex flex-col items-center gap-1 transition-all cursor-pointer group active:scale-95 ${
                      isSelected ? 'scale-105' : ''
                    }`}
                  >
                    {/* Symbol on top */}
                    <div className={`text-sm sm:text-lg md:text-xl h-5 sm:h-6 flex items-center justify-center transition-transform group-hover:scale-125 ${
                      isSelected ? 'scale-125 drop-shadow-sm animate-pulse' : ''
                    }`}>
                      {symbol}
                    </div>

                    {/* Letter box */}
                    <div className={`w-7 h-8.5 sm:w-9 sm:h-11 md:w-10 md:h-12 rounded-xl flex items-center justify-center font-black text-xs sm:text-base md:text-lg border-2 shadow-2xs transition-all ${
                      isSelected
                        ? 'bg-amber-100 text-amber-950 border-amber-400 ring-2 sm:ring-4 ring-amber-300 shadow-md'
                        : userGuess
                        ? isCorrect
                          ? 'bg-emerald-50 text-emerald-900 border-emerald-400 font-extrabold'
                          : 'bg-rose-50 text-rose-700 border-rose-300 font-bold'
                        : 'bg-white text-slate-700 border-slate-300 group-hover:border-amber-400 group-hover:bg-amber-50/50'
                    }`}>
                      {userGuess}
                    </div>
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        {author && (
          <div className="text-right mt-3 pt-2.5 border-t border-amber-200/50">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-500 italic">— {author}</span>
          </div>
        )}
      </div>

      {/* SYMBOL DECODER CHIPS */}
      <div className="p-2.5 sm:p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-black uppercase text-slate-700 tracking-wider flex items-center gap-1.5">
            <KeyRound className="w-3.5 h-3.5 text-amber-600" />
            <span>Tableau des Symboles ({codedLetters.length})</span>
          </span>
          <span className="text-[10px] text-slate-500">
            Cliquez pour sélectionner
          </span>
        </div>

        <div className="flex flex-wrap gap-1 sm:gap-1.5">
          {Array.from(new Set(codedLetters)).map((letter, lIdx) => {
            const sym = (symbolMap[letter] && symbolMap[letter].trim()) ? symbolMap[letter].trim() : '⭐';
            const guess = userGuesses[letter] || '';
            const isSelected = selectedLetter === letter;
            const isSolved = guess === letter;

            return (
              <button
                type="button"
                key={`leg-btn-${letter}-${lIdx}`}
                onClick={() => handleSelectCell(letter)}
                className={`px-2 py-1 rounded-xl border flex items-center gap-1.5 text-xs font-black transition-all cursor-pointer shadow-2xs ${
                  isSelected
                    ? 'bg-amber-100 border-amber-400 ring-2 ring-amber-300 text-amber-950 scale-105'
                    : isSolved
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-amber-300'
                }`}
              >
                <span className="text-sm">{sym}</span>
                <span className="text-slate-400 font-normal text-[10px]">=</span>
                <span className={`w-4 h-4 rounded text-[11px] flex items-center justify-center font-extrabold ${
                  guess ? (isSolved ? 'bg-emerald-200 text-emerald-900' : 'bg-rose-100 text-rose-800') : 'bg-slate-100 text-slate-400'
                }`}>
                  {guess || '?'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* NON-BLOCKING INLINE LETTER SELECTOR (ALWAYS KEEPS THE PHRASE VISIBLE!) */}
      {!isCompleted && selectedLetter && (
        <div
          ref={pickerRef}
          className="p-3 sm:p-4 bg-gradient-to-r from-amber-50/95 via-orange-50/95 to-amber-50/95 border-2 border-amber-300 rounded-2xl sm:rounded-3xl shadow-md space-y-2.5 animate-fade-in"
        >
          {/* BAR HEADER */}
          <div className="flex items-center justify-between gap-2 border-b border-amber-200/80 pb-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xl sm:text-2xl p-1.5 bg-white rounded-xl border border-amber-200 shadow-2xs shrink-0">
                {symbolMap[selectedLetter] || '⭐'}
              </span>
              <div className="min-w-0">
                <span className="text-xs sm:text-sm font-black text-slate-900 block truncate">
                  Attribuer une lettre au symbole {symbolMap[selectedLetter]}
                </span>
                <span className="text-[10px] text-amber-800 font-medium block">
                  {userGuesses[selectedLetter] ? `Lettre actuelle : "${userGuesses[selectedLetter]}"` : "Touchez une lettre pour la placer"}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {userGuesses[selectedLetter] && (
                <button
                  type="button"
                  onClick={handleClearSelected}
                  className="px-2.5 py-1 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-800 text-[11px] font-extrabold flex items-center gap-1 transition-colors cursor-pointer"
                  title="Effacer la lettre de ce symbole"
                >
                  <Delete className="w-3.5 h-3.5" />
                  <span>Effacer</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowFullAlphabet(!showFullAlphabet)}
                className="px-2.5 py-1 rounded-xl bg-white hover:bg-amber-100 text-amber-900 border border-amber-200 text-[11px] font-bold transition-colors cursor-pointer"
              >
                {showFullAlphabet ? '▲ Lettres restantes' : '▼ Tout l’alphabet'}
              </button>
            </div>
          </div>

          {/* SECTION 1: CANDIDATE / REMAINING UNPLACED LETTERS (PRIMARY FOCUS) */}
          {!showFullAlphabet ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-black text-amber-900">
                <span className="flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                  <span>Lettres non encore placées ({remainingPhraseLetters.length}) :</span>
                </span>
                <span className="text-[10px] text-amber-700 font-normal">
                  (Touchez pour remplir)
                </span>
              </div>

              {remainingPhraseLetters.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 sm:gap-2">
                  {remainingPhraseLetters.map((char, cIdx) => (
                    <button
                      key={`rem-phrase-${char}-${cIdx}`}
                      type="button"
                      onClick={() => handleAssignLetter(char)}
                      className="w-9 h-10 sm:w-11 sm:h-12 bg-white hover:bg-amber-400 hover:text-amber-950 text-slate-900 border-2 border-amber-300 rounded-xl font-black text-sm sm:text-base shadow-2xs transition-all active:scale-95 cursor-pointer flex items-center justify-center hover:scale-105"
                    >
                      {char}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-emerald-800 font-bold py-1">
                  Toutes les lettres sont attribuées ! Vérifiez vos correspondances ou cliquez sur "Tout l'alphabet" pour modifier.
                </div>
              )}
            </div>
          ) : (
            /* SECTION 2: FULL ALPHABET (A-Z) */
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-black text-slate-600 uppercase tracking-wider">
                <span>Alphabet complet :</span>
                <span className="text-slate-400 font-normal">
                  (Grise = déjà placée)
                </span>
              </div>

              <div className="grid grid-cols-9 sm:grid-cols-13 gap-1">
                {ALPHABET.map((char, aIdx) => {
                  const isPlaced = placedLettersSet.has(char);
                  const isCurrentGuess = userGuesses[selectedLetter] === char;

                  return (
                    <button
                      key={`alpha-${char}-${aIdx}`}
                      type="button"
                      onClick={() => handleAssignLetter(char)}
                      className={`h-8 sm:h-10 rounded-xl font-black text-xs sm:text-sm transition-all active:scale-95 cursor-pointer flex items-center justify-center border shadow-2xs ${
                        isCurrentGuess
                          ? 'bg-amber-400 text-amber-950 border-amber-500 ring-2 ring-amber-300 font-extrabold scale-105'
                          : isPlaced
                          ? 'bg-slate-100 text-slate-400 border-slate-200 opacity-60 hover:opacity-100'
                          : 'bg-white hover:bg-amber-100 text-slate-800 border-slate-200 hover:border-amber-300'
                      }`}
                    >
                      {char}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* VICTORY CELEBRATION MODAL */}
      {isCompleted && (
        <div className="w-full bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-50 border-2 border-emerald-300 rounded-3xl p-5 sm:p-8 text-center space-y-3.5 animate-fade-in shadow-md">
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-emerald-500 text-white mx-auto flex items-center justify-center text-3xl shadow-md animate-bounce">
            🎉
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-emerald-950 tracking-tight">
            Félicitations ! Phrase Secrète Décodée !
          </h3>
          <div className="p-4 sm:p-5 bg-white/95 rounded-2xl border-2 border-emerald-300 max-w-2xl mx-auto shadow-sm space-y-2">
            <span className="inline-block text-[11px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full">
              ✨ Phrase Reconstituée
            </span>
            <p className="text-base sm:text-xl font-black text-emerald-950 tracking-wide leading-relaxed">
              « {cleanText} »
            </p>
            {author && <p className="text-xs font-bold text-emerald-700 mt-1">— {author}</p>}
          </div>
          <p className="text-xs font-extrabold text-emerald-700">
            Résolu en {Math.floor(elapsedSeconds / 60)}m {elapsedSeconds % 60}s avec 100% de réussite !
          </p>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleReset}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-2xl shadow-xs transition-all cursor-pointer"
            >
              Rejouer
            </button>
            {allowPngDownload !== false && (
              <div className="flex items-center gap-2">
                <div className="flex items-center bg-stone-100 p-1 rounded-2xl border border-stone-200 text-xs font-bold">
                  <span className="text-[10px] text-stone-500 px-1 uppercase">Format:</span>
                  <button
                    type="button"
                    onClick={() => setExportFormat('a4')}
                    className={`px-2.5 py-1 rounded-xl transition-all cursor-pointer ${
                      exportFormat === 'a4' ? 'bg-white text-emerald-800 shadow-2xs font-black' : 'text-stone-500'
                    }`}
                  >
                    A4
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportFormat('a5')}
                    className={`px-2.5 py-1 rounded-xl transition-all cursor-pointer ${
                      exportFormat === 'a5' ? 'bg-emerald-600 text-white shadow-2xs font-black' : 'text-stone-500'
                    }`}
                  >
                    A5
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => handleExportPNG(exportFormat)}
                  disabled={isExporting}
                  className="px-4 py-2.5 bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 font-black text-xs rounded-2xl shadow-2xs transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  <span>{isExporting ? 'Exportation...' : `Télécharger Fiche PNG (${exportFormat.toUpperCase()})`}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* OFFSCREEN PRINTABLE / PNG EXPORT CONTAINER (FORMAT A4 / A5) */}
      <div className="overflow-hidden h-0 w-0 opacity-0 pointer-events-none">
        <div
          ref={exportContainerRef}
          className={`${
            exportFormat === 'a5'
              ? 'w-[595px] p-5 space-y-4 text-slate-800 bg-white font-sans border border-stone-300'
              : 'w-[800px] p-8 space-y-6 text-slate-800 bg-white font-sans border border-stone-300'
          }`}
          style={{ fontFamily: 'system-ui, -apple-system, sans-serif' }}
        >
          {/* HEADER FICHE */}
          <div className="flex items-center justify-between border-b-2 border-[#FF758F] pb-3">
            <div className="flex items-center gap-3">
              <div className={`${exportFormat === 'a5' ? 'w-10 h-10 text-xl' : 'w-12 h-12 text-2xl'} rounded-2xl bg-[#FFE4E6] text-[#E11D48] flex items-center justify-center font-bold shadow-xs`}>
                🐌
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-[#FF758F] uppercase tracking-wider block">The Snail's Gazette</span>
                  <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                    exportFormat === 'a5'
                      ? 'bg-rose-100 text-rose-800 border border-rose-200'
                      : 'bg-stone-100 text-stone-700 border border-stone-200'
                  }`}>
                    {exportFormat === 'a5' ? 'Format A5 (Carnet)' : 'Format A4'}
                  </span>
                </div>
                <h1 className={`${exportFormat === 'a5' ? 'text-xl' : 'text-2xl'} font-black text-slate-900 tracking-tight leading-tight`}>
                  {title || "Jeu de la Phrase Codée"}
                </h1>
              </div>
            </div>
            <div className="text-right">
              <span className="text-xs font-bold text-slate-500">1 Symbole = 1 Lettre</span>
              {author && <p className="text-xs font-semibold text-[#FF758F] mt-0.5">{author}</p>}
            </div>
          </div>

          {/* INSTRUCTIONS */}
          <div className={`${exportFormat === 'a5' ? 'p-2.5 text-[11px]' : 'p-3 text-xs'} bg-[#FAF8F5] rounded-xl border border-stone-200 font-medium text-slate-700`}>
            <strong>Consigne :</strong> Remplacez chaque symbole par la bonne lettre pour reconstituer la phrase secrète ! Utilisez les lettres déjà données et le tableau ci-dessous.
          </div>

          {/* PHRASE A DECODER */}
          <div className={`${
            exportFormat === 'a5'
              ? 'p-4 gap-x-3 gap-y-4 min-h-[140px]'
              : 'p-6 gap-x-5 gap-y-6 min-h-[180px]'
          } bg-white rounded-2xl border-2 border-stone-300 flex flex-wrap justify-center items-end`}>
            {words.map((word, wIdx) => (
              <div key={`play-exp-w-${wIdx}`} className="flex gap-1">
                {word.split('').map((char, cIdx) => {
                  const isLetter = /[A-Z]/.test(char);
                  if (!isLetter) {
                    return (
                      <div key={`play-exp-punct-${wIdx}-${cIdx}`} className={`flex flex-col items-center justify-end pb-1.5 font-black text-slate-600 ${exportFormat === 'a5' ? 'text-lg' : 'text-xl'}`}>
                        {char}
                      </div>
                    );
                  }

                  const isCoded = codedLetters.includes(char);
                  const symbol = (symbolMap[char] && symbolMap[char].trim()) ? symbolMap[char].trim() : '⭐';

                  return (
                    <div key={`play-exp-cell-${wIdx}-${cIdx}`} className="flex flex-col items-center gap-0.5">
                      <span className={`${exportFormat === 'a5' ? 'text-lg h-6' : 'text-xl h-7'} flex items-center justify-center`}>
                        {isCoded ? symbol : ' '}
                      </span>
                      <div className={`${
                        exportFormat === 'a5' ? 'w-7 h-8 text-sm' : 'w-8 h-9 text-base'
                      } border-b-2 border-slate-800 flex items-center justify-center font-black text-slate-900`}>
                        {isCoded ? '' : char}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          {/* TABLEAU DE DÉCODAGE */}
          <div className={`${exportFormat === 'a5' ? 'p-3 space-y-1.5' : 'p-4 space-y-2'} bg-[#FAF8F5] rounded-2xl border border-stone-200`}>
            <span className="text-xs font-black uppercase text-slate-800 tracking-wider block">
              Tableau de correspondance :
            </span>
            <div className={`grid ${exportFormat === 'a5' ? 'grid-cols-5 sm:grid-cols-6 gap-1.5' : 'grid-cols-6 sm:grid-cols-8 gap-2'}`}>
              {Array.from(new Set(codedLetters)).map((letter, lIdx) => (
                <div
                  key={`play-exp-leg-${letter}-${lIdx}`}
                  className={`${exportFormat === 'a5' ? 'p-1.5' : 'p-2'} bg-white rounded-xl border border-stone-300 flex items-center justify-between gap-1 shadow-2xs`}
                >
                  <span className={exportFormat === 'a5' ? 'text-lg' : 'text-xl'}>{(symbolMap[letter] && symbolMap[letter].trim()) ? symbolMap[letter].trim() : '⭐'}</span>
                  <span className="text-xs font-black text-stone-400">=</span>
                  <div className={`${exportFormat === 'a5' ? 'w-5 h-5 text-[11px]' : 'w-6 h-6 text-xs'} border-b-2 border-stone-800 text-center font-black`}></div>
                </div>
              ))}
            </div>
          </div>

          {/* AIDE : LISTE DES LETTRES CACHÉES SOUS LA LÉGENDE */}
          {showHiddenLettersClue && codedLetters.length > 0 && (
            <div className={`${exportFormat === 'a5' ? 'p-2.5 space-y-1' : 'p-3.5 space-y-1.5'} bg-[#FFF8F9] rounded-2xl border border-[#FFE3E8]`}>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-black uppercase text-[#E11D48] tracking-wider flex items-center gap-1">
                  <span>💡 Lettres à retrouver dans la phrase :</span>
                </span>
                <span className="text-[10px] text-slate-500 font-medium">
                  ({Array.from(new Set(codedLetters)).length} lettres secrètes à décoder)
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5 items-center">
                {Array.from(new Set(codedLetters)).sort().map((letter, lIdx) => (
                  <span
                    key={`play-exp-clue-${letter}-${lIdx}`}
                    className={`${exportFormat === 'a5' ? 'w-6 h-6 text-[11px]' : 'w-7 h-7 text-xs'} rounded-lg bg-white border border-[#FFCCD5] font-black text-slate-800 flex items-center justify-center shadow-2xs`}
                  >
                    {letter}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* FOOTER */}
          <div className="text-center pt-2 border-t border-stone-200 text-[10px] font-semibold text-slate-500">
            The Snail's Gazette • Format {exportFormat.toUpperCase()} ({exportFormat === 'a5' ? '148×210 mm Carnet' : '210×297 mm'}) • Tous droits réservés à Sticky and Kawaii
          </div>
        </div>
      </div>
    </div>
  );
};
