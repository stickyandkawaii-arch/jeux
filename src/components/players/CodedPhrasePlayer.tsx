import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  RefreshCw,
  Lightbulb,
  Download,
  Printer,
  KeyRound,
  Sparkles,
  Delete,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { toPng } from 'html-to-image';
import {
  KawaiiSymbolIcon,
  CodedPhraseCollectionId,
  resolveVerifiedSymbolMap,
  normalizeToBaseLetter,
  getSymbolLabel,
} from '../../utils/codedPhraseSymbols';

import { PlayerSaveSnapshot } from '../../types';

interface CodedPhrasePlayerProps {
  gameData?: any;
  title: string;
  description: string;
  onComplete: (score: number, maxScore: number, timeSpent: number) => void;
  isPaused?: boolean;
  isFullScreen?: boolean;
  allowPngDownload?: boolean;
  initialSavedState?: Record<string, any> | null;
  onSaveStateChange?: (snapshot: PlayerSaveSnapshot) => void;
}

const DEFAULT_PHRASE =
  'LA MAGIE DE NOËL ILLUMINE DOUCEMENT LE CHALET SOUS LA NEIGE !';
const DEFAULT_AUTHOR = 'Club Sticky';
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

interface PhraseToken {
  origUpper: string;
  baseLetter: string;
  isLetter: boolean;
}

function tokenizeWords(raw: string): PhraseToken[][] {
  const normalizedSpaces = raw.trim().replace(/\s+/g, ' ');
  if (!normalizedSpaces) return [];
  return normalizedSpaces.split(' ').map((word) =>
    Array.from(word).map((ch) => {
      const origUpper = ch.toLocaleUpperCase('fr-FR');
      const base = normalizeToBaseLetter(ch);
      const isLetter = /^[A-Z]$/.test(base);
      return {
        origUpper,
        baseLetter: isLetter ? base : origUpper,
        isLetter,
      };
    })
  );
}

export const CodedPhrasePlayer: React.FC<CodedPhrasePlayerProps> = ({
  gameData,
  title,
  description,
  onComplete,
  isPaused = false,
  isFullScreen = false,
  allowPngDownload = true,
  initialSavedState = null,
  onSaveStateChange,
}) => {
  const rawText: string =
    (typeof gameData?.text === 'string' && gameData.text.trim()) ||
    (typeof gameData?.sentence === 'string' && gameData.sentence.trim()) ||
    DEFAULT_PHRASE;

  const rawAuthor: string = gameData?.author ?? DEFAULT_AUTHOR;
  const normalizedAuthor = rawAuthor.trim().toLowerCase().replace(/[\u2019\u2018]/g, "'");
  const author: string =
    normalizedAuthor === "the snail's gazette" ||
    normalizedAuthor === "snail's gazette" ||
    normalizedAuthor.includes("snail's gazette")
      ? DEFAULT_AUTHOR
      : rawAuthor;
  const showHiddenLettersClue: boolean = gameData?.showHiddenLettersClue ?? true;
  const symbolCollection: CodedPhraseCollectionId =
    gameData?.symbolCollection || 'kawaii';

  // Keep authentic accented characters for display, while indexing letters by unaccented A-Z base
  const words = useMemo(() => tokenizeWords(rawText), [rawText]);

  const displayPhraseWithAccents = useMemo(
    () => rawText.trim().replace(/\s+/g, ' ').toLocaleUpperCase('fr-FR'),
    [rawText]
  );

  // Unique base A-Z letters present in the phrase
  const uniqueLetters = useMemo(() => {
    const set = new Set<string>();
    words.forEach((word) =>
      word.forEach((tok) => {
        if (tok.isLetter) set.add(tok.baseLetter);
      })
    );
    return Array.from(set).sort();
  }, [words]);

  // Coded letters configured by creator (normalized to base A-Z letters present in phrase)
  const codedLetters: string[] = useMemo(() => {
    if (Array.isArray(gameData?.codedLetters) && gameData.codedLetters.length > 0) {
      const cleaned = Array.from(
        new Set(
          gameData.codedLetters
            .map((l: unknown) => normalizeToBaseLetter(String(l ?? '')))
            .filter((l: string) => uniqueLetters.includes(l))
        )
      ) as string[];
      if (cleaned.length > 0) return cleaned.sort();
    }
    return uniqueLetters.slice(0, Math.max(0, uniqueLetters.length - 2));
  }, [gameData?.codedLetters, uniqueLetters]);

  // Uncoded (pre-revealed clue) letters
  const revealedLetters: string[] = useMemo(
    () => uniqueLetters.filter((l) => !codedLetters.includes(l)),
    [uniqueLetters, codedLetters]
  );

  // Verified, bijective SVG symbol map (restores saved symbolMap verbatim if valid)
  const { map: symbolMap } = useMemo(
    () =>
      resolveVerifiedSymbolMap(
        uniqueLetters,
        initialSavedState?.symbolMap && typeof initialSavedState.symbolMap === 'object'
          ? initialSavedState.symbolMap
          : gameData?.symbolMap,
        symbolCollection,
        `${title || ''}_${rawText}`
      ),
    [uniqueLetters, gameData?.symbolMap, initialSavedState?.symbolMap, symbolCollection, title, rawText]
  );

  const [userGuesses, setUserGuesses] = useState<Record<string, string>>(() =>
    initialSavedState?.userGuesses && typeof initialSavedState.userGuesses === 'object'
      ? initialSavedState.userGuesses
      : {}
  );
  const [selectedLetter, setSelectedLetter] = useState<string | null>(() =>
    typeof initialSavedState?.selectedLetter === 'string' ? initialSavedState.selectedLetter : null
  );
  const [showFullAlphabet, setShowFullAlphabet] = useState<boolean>(() =>
    Boolean(initialSavedState?.showFullAlphabet)
  );
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(() =>
    typeof initialSavedState?.elapsedSeconds === 'number' ? initialSavedState.elapsedSeconds : 0
  );
  const [isCompleted, setIsCompleted] = useState<boolean>(() =>
    Boolean(initialSavedState?.isCompleted)
  );
  const [isExporting, setIsExporting] = useState(false);
  const [exportFormat, setExportFormat] = useState<'a4' | 'a5'>('a4');
  const [hintInfo, setHintInfo] = useState<{ letter: string; symbolId: string } | null>(() =>
    initialSavedState?.hintInfo || null
  );

  const exportContainerRef = useRef<HTMLDivElement>(null);
  const pickerRef = useRef<HTMLDivElement>(null);
  const prevRawTextRef = useRef<string>(rawText);

  // Reset cleanly ONLY if the underlying phrase actually changes after initial mount
  useEffect(() => {
    if (prevRawTextRef.current === rawText) return;
    prevRawTextRef.current = rawText;
    setUserGuesses({});
    setSelectedLetter(codedLetters[0] || null);
    setElapsedSeconds(0);
    setIsCompleted(false);
    setHintInfo(null);
  }, [rawText, codedLetters]);

  useEffect(() => {
    if (!onSaveStateChange) return;
    const guessCount = Object.keys(userGuesses).length;
    if (guessCount === 0 && elapsedSeconds < 1 && !isCompleted) return;
    const correctCount = codedLetters.filter((l) => userGuesses[l] === l).length;
    const progressPercent = isCompleted
      ? 100
      : Math.min(95, Math.max(guessCount > 0 ? 5 : 1, Math.round((correctCount / Math.max(1, codedLetters.length)) * 95)));
    onSaveStateChange({
      progressPercent,
      enteredResponses: userGuesses,
      usedHints: hintInfo ? 1 : 0,
      gameState: {
        symbolMap,
        userGuesses,
        selectedLetter,
        showFullAlphabet,
        elapsedSeconds,
        isCompleted,
        hintInfo,
      },
    });
  }, [
    userGuesses,
    selectedLetter,
    showFullAlphabet,
    elapsedSeconds,
    isCompleted,
    hintInfo,
    symbolMap,
    codedLetters,
    onSaveStateChange,
  ]);

  const placedLettersSet = useMemo(() => {
    const set = new Set<string>(revealedLetters);
    (Object.values(userGuesses) as string[]).forEach((letter) => {
      if (letter) set.add(letter);
    });
    return set;
  }, [revealedLetters, userGuesses]);

  const remainingPhraseLetters = useMemo(
    () => Array.from(new Set(codedLetters.filter((l) => !placedLettersSet.has(l)))),
    [codedLetters, placedLettersSet]
  );

  useEffect(() => {
    if (!selectedLetter && !isCompleted && codedLetters.length > 0) {
      const firstUnsolved = codedLetters.find((l) => !userGuesses[l]);
      if (firstUnsolved) setSelectedLetter(firstUnsolved);
    }
  }, [codedLetters, selectedLetter, userGuesses, isCompleted]);

  useEffect(() => {
    if (isCompleted || isPaused) return;
    const timer = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [isCompleted, isPaused]);

  // Victory check
  useEffect(() => {
    if (isCompleted) return;
    if (codedLetters.length === 0) {
      setIsCompleted(true);
      setSelectedLetter(null);
      onComplete(100, 100, elapsedSeconds);
      return;
    }
    const allSolved = codedLetters.every((letter) => userGuesses[letter] === letter);
    if (allSolved) {
      setIsCompleted(true);
      setSelectedLetter(null);
      onComplete(100, 100, elapsedSeconds);
    }
  }, [userGuesses, codedLetters, isCompleted, onComplete, elapsedSeconds]);

  // Physical keyboard support (accepts accented OR unaccented keys transparently!)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isCompleted || isPaused) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      const normalizedKey = normalizeToBaseLetter(e.key);
      if (/^[A-Z]$/.test(normalizedKey) && e.key.length === 1) {
        if (selectedLetter && codedLetters.includes(selectedLetter)) {
          e.preventDefault();
          handleAssignLetter(normalizedKey);
        }
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        if (selectedLetter && codedLetters.includes(selectedLetter)) {
          e.preventDefault();
          handleClearSelected();
        }
      } else if (e.key === 'Escape') {
        setSelectedLetter(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedLetter, codedLetters, isCompleted, isPaused, userGuesses]);

  const handleSelectCell = (baseLetter: string) => {
    if (!codedLetters.includes(baseLetter) || isCompleted) return;
    setSelectedLetter(baseLetter);
  };

  const handleAssignLetter = (letterToAssign: string) => {
    if (!selectedLetter || isCompleted) return;
    const cleanAssign = normalizeToBaseLetter(letterToAssign);
    if (!/^[A-Z]$/.test(cleanAssign)) return;

    const currentTarget = selectedLetter;
    const nextGuesses = {
      ...userGuesses,
      [currentTarget]: cleanAssign,
    };
    setUserGuesses(nextGuesses);

    const currentIndex = codedLetters.indexOf(currentTarget);
    const nextUnsolved = codedLetters
      .slice(currentIndex + 1)
      .concat(codedLetters.slice(0, currentIndex))
      .find((l) => l !== currentTarget && !nextGuesses[l]);

    if (nextUnsolved) {
      setSelectedLetter(nextUnsolved);
    }
  };

  const handleClearSelected = () => {
    if (!selectedLetter || isCompleted) return;
    setUserGuesses((prev) => {
      const next = { ...prev };
      delete next[selectedLetter];
      return next;
    });
  };

  const handleHint = () => {
    const unsolved = codedLetters.filter((letter) => userGuesses[letter] !== letter);
    if (unsolved.length === 0) return;
    const randomUnsolved = unsolved[Math.floor(Math.random() * unsolved.length)];
    const symbolId = symbolMap[randomUnsolved];

    setUserGuesses((prev) => ({
      ...prev,
      [randomUnsolved]: randomUnsolved,
    }));
    setSelectedLetter(randomUnsolved);
    setHintInfo({ letter: randomUnsolved, symbolId });
    setTimeout(() => setHintInfo(null), 4500);
  };

  const handleReset = () => {
    setUserGuesses({});
    setSelectedLetter(codedLetters[0] || null);
    setElapsedSeconds(0);
    setIsCompleted(false);
    setHintInfo(null);
  };

  const handleExportPNG = async (selectedFormat: 'a4' | 'a5' = exportFormat) => {
    if (!exportContainerRef.current) return;
    setIsExporting(true);
    try {
      await new Promise((r) => setTimeout(r, 220));
      const dataUrl = await toPng(exportContainerRef.current, {
        pixelRatio: selectedFormat === 'a5' ? 3 : 2.5,
      });
      const link = document.createElement('a');
      const safeTitle = (title || 'phrase_codee')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '_');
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

  const solvedCount = codedLetters.filter((l) => userGuesses[l] === l).length;

  const renderWorksheet = (format: 'a4' | 'a5') => {
    const isA5 = format === 'a5';
    return (
      <div
        className={`${
          isA5
            ? 'w-[595px] p-5 space-y-4 text-[#1D3B31] bg-transparent'
            : 'w-[800px] p-8 space-y-6 text-[#1D3B31] bg-transparent'
        }`}
        style={{ fontFamily: 'system-ui, -apple-system, sans-serif' }}
      >
        {/* HEADER FICHE */}
        <div className="flex items-center justify-between border-b-2 border-[#21463A] pb-3">
          <div className="flex items-center gap-3">
            <div
              className={`${
                isA5 ? 'w-10 h-10' : 'w-12 h-12'
              } rounded-2xl bg-[#EEF6F3] border border-[#D4E0DC] flex items-center justify-center shrink-0`}
            >
              <KawaiiSymbolIcon id="pine_tree" size={isA5 ? 26 : 30} />
            </div>
            <div>
              <div className="flex items-center gap-2 text-[11px] font-semibold text-[#5B7269]">
                <span className="uppercase tracking-wider text-[#21463A] font-bold">
                  Sticky & Kawaii
                </span>
                <span>·</span>
                <span>{isA5 ? 'Format A5 (Carnet)' : 'Format A4'}</span>
              </div>
              <h1
                className={`${
                  isA5 ? 'text-xl' : 'text-2xl'
                } font-bold text-[#1D3B31] tracking-tight leading-tight`}
              >
                {title || 'Jeu de la Phrase Codée'}
              </h1>
            </div>
          </div>
          <div className="text-right">
            <span className="text-xs font-semibold text-[#4B6158]">
              1 Symbole = 1 Lettre
            </span>
            {author && (
              <p className="text-xs font-medium text-[#B82E3D] mt-0.5">{author}</p>
            )}
          </div>
        </div>

        {/* INSTRUCTIONS */}
        <div
          className={`${
            isA5 ? 'p-2.5 text-[11px]' : 'p-3 text-xs'
          } bg-[#FAF6EE] rounded-xl border border-[#D4E0DC] text-[#2A4239]`}
        >
          <strong>Consigne :</strong> Remplace chaque illustration par la bonne lettre pour
          reconstituer la phrase secrète. Les accents éventuels sont conservés dans la phrase
          originale ; chaque symbole représente une lettre unique.
        </div>

        {/* PHRASE À DÉCODER */}
        <div
          className={`${
            isA5
              ? 'p-4 gap-x-3.5 gap-y-5 min-h-[140px]'
              : 'p-6 gap-x-5 gap-y-6 min-h-[180px]'
          } bg-transparent rounded-2xl border border-[#D4E0DC] flex flex-wrap justify-center items-end`}
        >
          {words.map((word, wIdx) => (
            <div key={`ws-w-${wIdx}`} className="flex gap-1 items-end">
              {word.map((tok, cIdx) => {
                if (!tok.isLetter) {
                  return (
                    <div
                      key={`ws-p-${wIdx}-${cIdx}`}
                      className={`flex flex-col items-center justify-end pb-1.5 font-bold text-[#4B6158] ${
                        isA5 ? 'text-lg' : 'text-xl'
                      }`}
                    >
                      {tok.origUpper}
                    </div>
                  );
                }

                const isCoded = codedLetters.includes(tok.baseLetter);
                const symId = symbolMap[tok.baseLetter];

                return (
                  <div
                    key={`ws-c-${wIdx}-${cIdx}`}
                    className="flex flex-col items-center gap-1"
                  >
                    <div
                      className={`${
                        isA5 ? 'h-6' : 'h-7'
                      } flex items-center justify-center`}
                    >
                      {isCoded ? (
                        <KawaiiSymbolIcon id={symId} size={isA5 ? 22 : 26} />
                      ) : (
                        <span className="inline-block w-4" aria-hidden="true" />
                      )}
                    </div>
                    <div
                      className={`${
                        isA5 ? 'w-7 h-8 text-sm' : 'w-8 h-9 text-base'
                      } bg-white rounded-lg border border-[#1D3B31]/40 border-b-2 border-b-[#1D3B31] flex items-center justify-center font-bold text-[#1D3B31]`}
                    >
                      {isCoded ? '' : tok.origUpper}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        {/* TABLEAU DE CORRESPONDANCE */}
        <div
          className={`${
            isA5 ? 'p-3 space-y-2' : 'p-4 space-y-2.5'
          } bg-[#FAF6EE] rounded-2xl border border-[#D4E0DC]`}
        >
          <span className="text-xs font-bold uppercase text-[#1D3B31] tracking-wider block">
            Tableau de correspondance ({codedLetters.length} symboles) :
          </span>
          <div
            className={`grid ${
              isA5 ? 'grid-cols-5 gap-1.5' : 'grid-cols-6 gap-2'
            }`}
          >
            {codedLetters.map((letter) => (
              <div
                key={`ws-leg-${letter}`}
                className={`${
                  isA5 ? 'p-1.5' : 'p-2'
                } bg-white rounded-xl border border-[#D4E0DC] flex items-center justify-between gap-1`}
              >
                <KawaiiSymbolIcon id={symbolMap[letter]} size={isA5 ? 22 : 26} />
                <span className="text-xs font-bold text-[#7A8F86]">=</span>
                <div
                  className={`${
                    isA5 ? 'w-5 h-5' : 'w-6 h-6'
                  } border-b-2 border-[#1D3B31]`}
                />
              </div>
            ))}
          </div>
        </div>

        {/* AIDE : LISTE DES LETTRES À RETROUVER */}
        {showHiddenLettersClue && codedLetters.length > 0 && (
          <div
            className={`${
              isA5 ? 'p-2.5 space-y-1.5' : 'p-3.5 space-y-2'
            } bg-[#EEF6F3] rounded-2xl border border-[#D4E0DC]`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase text-[#21463A] tracking-wider">
                Lettres à retrouver dans la phrase ({codedLetters.length})
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 items-center">
              {[...codedLetters].sort().map((letter) => (
                <span
                  key={`ws-clue-${letter}`}
                  className={`${
                    isA5 ? 'w-6 h-6 text-[11px]' : 'w-7 h-7 text-xs'
                  } rounded-lg bg-white border border-[#D4E0DC] font-bold text-[#1D3B31] flex items-center justify-center`}
                >
                  {letter}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* FOOTER */}
        <div className="text-center pt-2 border-t border-[#D4E0DC] text-[10px] font-medium text-[#5B7269]">
          Sticky & Kawaii · Salon de jeux · Format {format.toUpperCase()} (
          {isA5 ? '148×210 mm Carnet' : '210×297 mm'})
        </div>
      </div>
    );
  };

  return (
    <div
      className={`w-full max-w-4xl mx-auto ${
        isFullScreen
          ? 'p-2 sm:p-4 border-0 shadow-none'
          : 'bg-[#FAF6EE] rounded-[28px] p-4 sm:p-6 md:p-8 shadow-sm border border-[#D4E0DC]'
      } space-y-5 select-none`}
    >
      {/* INTERACTIVE UI (Hidden when printing so print uses clean worksheet) */}
      <div className="print:hidden space-y-5">
        {/* TOP BAR */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#D4E0DC] pb-4">
          <div className="min-w-0 text-left">
            <h2 className="font-serif text-xl sm:text-2xl md:text-3xl font-bold text-[#1D3B31] tracking-tight leading-snug">
              {title || 'Phrase Codée'}
            </h2>
            {description?.trim() && (
              <p className="text-xs sm:text-sm text-[#4B6158] mt-1 leading-relaxed whitespace-pre-line">
                {description}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Quiet tabular timer & progress readout */}
            <div className="flex items-center gap-2 text-xs font-semibold text-[#395248] tabular-nums pr-1">
              <Clock className="w-3.5 h-3.5 text-[#21463A]" />
              <span>
                {Math.floor(elapsedSeconds / 60)}m{' '}
                {String(elapsedSeconds % 60).padStart(2, '0')}s
              </span>
              <span aria-hidden="true" className="text-[#A8BBB3]">
                ·
              </span>
              <span className="text-[#21463A]">
                {solvedCount}/{codedLetters.length} lettres
              </span>
            </div>

            {!isCompleted && solvedCount < codedLetters.length && (
              <button
                type="button"
                onClick={handleHint}
                title="Révéler un symbole"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#EEF6F3] text-[#1D3B31] border border-[#D4E0DC] text-xs font-semibold cursor-pointer transition-colors"
              >
                <Lightbulb className="w-3.5 h-3.5 text-[#C99A3B]" />
                <span>Indice</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleReset}
              title="Recommencer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#EEF6F3] text-[#1D3B31] border border-[#D4E0DC] text-xs font-semibold cursor-pointer transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#21463A]" />
              <span className="hidden sm:inline">Rejouer</span>
            </button>

            {allowPngDownload !== false && (
              <div className="inline-flex items-center gap-1 bg-white p-1 rounded-xl border border-[#D4E0DC]">
                <button
                  type="button"
                  onClick={() => setExportFormat('a4')}
                  className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                    exportFormat === 'a4'
                      ? 'bg-[#21463A] text-white'
                      : 'text-[#4B6158] hover:bg-[#EEF6F3]'
                  }`}
                >
                  A4
                </button>
                <button
                  type="button"
                  onClick={() => setExportFormat('a5')}
                  className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                    exportFormat === 'a5'
                      ? 'bg-[#21463A] text-white'
                      : 'text-[#4B6158] hover:bg-[#EEF6F3]'
                  }`}
                >
                  A5
                </button>
                <button
                  type="button"
                  onClick={() => handleExportPNG(exportFormat)}
                  disabled={isExporting}
                  title={`Télécharger la fiche PNG (${exportFormat.toUpperCase()})`}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EEF6F3] hover:bg-[#D4E0DC]/70 text-[#1D3B31] text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5 text-[#B82E3D]" />
                  <span className="hidden md:inline">
                    {isExporting ? '…' : `PNG ${exportFormat.toUpperCase()}`}
                  </span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handlePrint}
              title="Imprimer la fiche"
              className="p-2 rounded-xl bg-white hover:bg-[#EEF6F3] text-[#1D3B31] border border-[#D4E0DC] cursor-pointer transition-colors"
            >
              <Printer className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* HINT TOAST */}
        {hintInfo && (
          <div className="p-3 bg-[#EEF6F3] border border-[#C99A3B]/45 rounded-2xl text-xs sm:text-sm font-medium text-[#1D3B31] flex items-center gap-2.5 animate-fade-in">
            <KawaiiSymbolIcon id={hintInfo.symbolId} size={26} />
            <span>
              Indice : le symbole <strong>{getSymbolLabel(hintInfo.symbolId)}</strong>{' '}
              correspond à la lettre <strong>« {hintInfo.letter} »</strong>.
            </span>
          </div>
        )}

        {/* MAIN PLAYABLE PHRASE BOARD */}
        <div className="p-4 sm:p-6 bg-transparent border border-[#D4E0DC] rounded-2xl">
          <div className="flex flex-wrap gap-x-4 sm:gap-x-6 gap-y-5 sm:gap-y-6 justify-center items-end">
            {words.map((word, wIdx) => (
              <div
                key={`play-w-${wIdx}`}
                className="flex flex-wrap sm:flex-nowrap gap-1.5 items-end justify-center"
              >
                {word.map((tok, cIdx) => {
                  if (!tok.isLetter) {
                    return (
                      <div
                        key={`play-p-${wIdx}-${cIdx}`}
                        className="flex flex-col items-center justify-end pb-2 font-bold text-[#5B7269] text-lg sm:text-xl px-0.5"
                      >
                        {tok.origUpper}
                      </div>
                    );
                  }

                  const isCoded = codedLetters.includes(tok.baseLetter);
                  const symId = symbolMap[tok.baseLetter];
                  const userGuess = userGuesses[tok.baseLetter] || '';
                  const isSelected = selectedLetter === tok.baseLetter;
                  const isCorrect = userGuess === tok.baseLetter;
                  const displayedLetter = isCorrect ? tok.origUpper : userGuess;

                  if (!isCoded) {
                    return (
                      <div
                        key={`play-rev-${wIdx}-${cIdx}`}
                        className="flex flex-col items-center gap-1.5"
                      >
                        <div className="h-7 sm:h-8" aria-hidden="true" />
                        <div className="w-8 h-10 sm:w-10 sm:h-11 md:w-11 md:h-12 rounded-xl bg-white border border-[#21463A]/35 flex items-center justify-center font-bold text-sm sm:text-base md:text-lg text-[#1D3B31]">
                          {tok.origUpper}
                        </div>
                      </div>
                    );
                  }

                  return (
                    <button
                      type="button"
                      key={`play-slot-${wIdx}-${cIdx}`}
                      onClick={() => handleSelectCell(tok.baseLetter)}
                      className={`flex flex-col items-center gap-1.5 transition-transform cursor-pointer group active:scale-95 ${
                        isSelected ? 'scale-105' : ''
                      }`}
                    >
                      <div
                        className={`h-7 sm:h-8 flex items-center justify-center transition-transform group-hover:scale-110 ${
                          isSelected ? 'scale-110' : ''
                        }`}
                      >
                        <KawaiiSymbolIcon id={symId} size={28} />
                      </div>

                      <div
                        className={`w-8 h-10 sm:w-10 sm:h-11 md:w-11 md:h-12 rounded-xl flex items-center justify-center font-bold text-sm sm:text-base md:text-lg border-2 transition-colors bg-white ${
                          isSelected
                            ? 'text-[#1D3B31] border-[#C99A3B] ring-2 ring-[#C99A3B]/35'
                            : userGuess
                            ? isCorrect
                              ? 'text-[#21463A] border-[#21463A]/70'
                              : 'text-[#B82E3D] border-[#B82E3D]/60'
                            : 'text-[#1D3B31] border-[#D4E0DC] group-hover:border-[#21463A]/50'
                        }`}
                      >
                        {displayedLetter}
                      </div>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          {author && (
            <div className="text-right mt-4 pt-3 border-t border-[#EEF6F3]">
              <span className="text-xs font-medium text-[#5B7269] italic">
                — {author}
              </span>
            </div>
          )}
        </div>

        {/* SYMBOL DECODER TABLE */}
        <div className="p-3.5 sm:p-4 bg-white border border-[#D4E0DC] rounded-2xl space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase text-[#21463A] tracking-wider flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-[#C99A3B]" />
              <span>Tableau des symboles ({codedLetters.length})</span>
            </span>
            <span className="text-[11px] text-[#5B7269]">
              Touche un symbole puis saisis sa lettre (sans accent)
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5 sm:gap-2">
            {codedLetters.map((letter) => {
              const symId = symbolMap[letter];
              const guess = userGuesses[letter] || '';
              const isSelected = selectedLetter === letter;
              const isSolved = guess === letter;

              return (
                <button
                  type="button"
                  key={`leg-btn-${letter}`}
                  onClick={() => handleSelectCell(letter)}
                  className={`px-2.5 py-1.5 rounded-xl border flex items-center gap-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#FAF6EE] border-[#C99A3B] ring-2 ring-[#C99A3B]/30 text-[#1D3B31]'
                      : isSolved
                      ? 'bg-[#EEF6F3] border-[#21463A]/40 text-[#21463A]'
                      : 'bg-white border-[#D4E0DC] text-[#395248] hover:border-[#21463A]/45'
                  }`}
                >
                  <KawaiiSymbolIcon id={symId} size={22} />
                  <span className="text-[#8CA098] font-normal">=</span>
                  <span
                    className={`w-5 h-5 rounded-md text-xs flex items-center justify-center font-bold ${
                      guess
                        ? isSolved
                          ? 'bg-[#21463A] text-white'
                          : 'bg-rose-100 text-[#B82E3D]'
                        : 'bg-[#FAF6EE] text-[#8CA098]'
                    }`}
                  >
                    {guess || '?'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* NON-BLOCKING INLINE LETTER PICKER */}
        {!isCompleted && selectedLetter && (
          <div
            ref={pickerRef}
            className="p-4 sm:p-5 bg-white border border-[#C99A3B]/55 rounded-2xl shadow-xs space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF6F3] pb-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 bg-[#FAF6EE] rounded-xl border border-[#D4E0DC] flex items-center justify-center shrink-0">
                  <KawaiiSymbolIcon id={symbolMap[selectedLetter]} size={30} />
                </div>
                <div className="min-w-0 text-left">
                  <span className="text-sm font-bold text-[#1D3B31] block truncate">
                    Symbole « {getSymbolLabel(symbolMap[selectedLetter])} »
                  </span>
                  <span className="text-xs text-[#5B7269] block">
                    {userGuesses[selectedLetter]
                      ? `Lettre actuelle : ${userGuesses[selectedLetter]}`
                      : 'Choisis une lettre ou tape-la au clavier (sans accent)'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {userGuesses[selectedLetter] && (
                  <button
                    type="button"
                    onClick={handleClearSelected}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-[#B82E3D] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Delete className="w-3.5 h-3.5" />
                    <span>Effacer</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowFullAlphabet((v) => !v)}
                  className="px-3 py-1.5 rounded-xl bg-[#EEF6F3] hover:bg-[#D4E0DC]/70 text-[#1D3B31] text-xs font-semibold transition-colors cursor-pointer"
                >
                  {showFullAlphabet ? 'Lettres restantes' : 'Tout l’alphabet'}
                </button>
              </div>
            </div>

            {!showFullAlphabet ? (
              <div className="space-y-2 text-left">
                <div className="flex items-center justify-between text-xs font-semibold text-[#4B6158]">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#C99A3B]" />
                    <span>
                      Lettres restantes ({remainingPhraseLetters.length})
                    </span>
                  </span>
                </div>

                {remainingPhraseLetters.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {remainingPhraseLetters.map((char) => (
                      <button
                        key={`rem-${char}`}
                        type="button"
                        onClick={() => handleAssignLetter(char)}
                        className="w-10 h-11 sm:w-11 sm:h-11 bg-[#FAF6EE] hover:bg-[#21463A] hover:text-white text-[#1D3B31] border border-[#D4E0DC] rounded-xl font-bold text-sm sm:text-base transition-colors active:scale-95 cursor-pointer flex items-center justify-center"
                      >
                        {char}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#21463A] font-medium py-1">
                    Toutes les lettres de la phrase sont placées. Ouvre « Tout l’alphabet » si tu souhaites en corriger une.
                  </p>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-7 sm:grid-cols-13 gap-1.5">
                {ALPHABET.map((char) => {
                  const isPlaced = placedLettersSet.has(char);
                  const isCurrentGuess = userGuesses[selectedLetter] === char;
                  return (
                    <button
                      key={`alpha-${char}`}
                      type="button"
                      onClick={() => handleAssignLetter(char)}
                      className={`h-10 rounded-xl font-bold text-sm transition-colors active:scale-95 cursor-pointer flex items-center justify-center border ${
                        isCurrentGuess
                          ? 'bg-[#21463A] text-white border-[#21463A]'
                          : isPlaced
                          ? 'bg-[#FAF6EE] text-[#8CA098] border-[#E5ECE9]'
                          : 'bg-white hover:bg-[#EEF6F3] text-[#1D3B31] border-[#D4E0DC]'
                      }`}
                    >
                      {char}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* VICTORY CARD */}
        {isCompleted && (
          <div className="w-full bg-[#EEF6F3] border border-[#D4E0DC] rounded-2xl p-6 sm:p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-[#21463A] text-[#F3D27A] mx-auto flex items-center justify-center shadow-xs">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#1D3B31]">
              Phrase secrète décodée !
            </h3>
            <div className="p-4 sm:p-5 bg-white rounded-2xl border border-[#D4E0DC] max-w-2xl mx-auto space-y-1.5">
              <p className="text-base sm:text-xl font-bold text-[#1D3B31] tracking-wide leading-relaxed">
                « {displayPhraseWithAccents} »
              </p>
              {author && (
                <p className="text-xs font-medium text-[#5B7269] italic">— {author}</p>
              )}
            </div>
            <p className="text-xs sm:text-sm font-medium text-[#395248] tabular-nums">
              Résolu en {Math.floor(elapsedSeconds / 60)}m{' '}
              {String(elapsedSeconds % 60).padStart(2, '0')}s
            </p>
            <div className="pt-1 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleReset}
                className="px-5 py-2.5 bg-[#21463A] hover:bg-[#1D3B31] text-white font-semibold text-xs sm:text-sm rounded-xl transition-colors cursor-pointer"
              >
                Rejouer
              </button>
              {allowPngDownload !== false && (
                <button
                  type="button"
                  onClick={() => handleExportPNG(exportFormat)}
                  disabled={isExporting}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white hover:bg-[#FAF6EE] text-[#1D3B31] border border-[#D4E0DC] font-semibold text-xs sm:text-sm rounded-xl transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4 text-[#B82E3D]" />
                  <span>
                    {isExporting
                      ? 'Exportation…'
                      : `Télécharger PNG (${exportFormat.toUpperCase()})`}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* CLEAN PRINT VIEW (Visible only during window.print()) */}
      <div className="hidden print:block">{renderWorksheet(exportFormat)}</div>

      {/* OFFSCREEN PNG EXPORT CONTAINER (FORMAT A4 / A5) */}
      <div className="overflow-hidden h-0 w-0 opacity-0 pointer-events-none print:hidden">
        <div ref={exportContainerRef}>{renderWorksheet(exportFormat)}</div>
      </div>
    </div>
  );
};
