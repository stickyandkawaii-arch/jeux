import React, { useState, useEffect, useMemo, useRef } from 'react';
import { RotateCcw, Clock, Check, Delete, Lock, Unlock } from 'lucide-react';
import { 
  DIFFICULTY_PRESETS, 
  SecretCodeDifficultyId, 
  SecretSymbol, 
  CLASSIC_COLORS, 
  KAWAII_EMOJIS, 
  SWEETS_EMOJIS, 
  ANIMALS_EMOJIS,
  DIGITS_SYMBOLS
} from '../editors/SecretCodeEditor';
import { PlayerSaveSnapshot } from '../../types';

interface SecretCodePlayerProps {
  gameData: {
    theme?: 'colors' | 'kawaii' | 'sweets' | 'animals' | 'digits' | 'custom';
    difficulty?: SecretCodeDifficultyId;
    allowPlayerSelectDifficulty?: boolean;
    codeLength?: number;
    symbolsCount?: number;
    maxAttempts?: number;
    codeMode?: 'random' | 'fixed';
    symbols?: SecretSymbol[];
    secretCode?: string[];
    code?: string;
  } | any;
  onComplete: (score: number, maxScore: number, timeSpent: number, extraStats?: { moves?: number }) => void;
  title: string;
  description: string;
  isPaused?: boolean;
  initialSavedState?: Record<string, any> | null;
  onSaveStateChange?: (snapshot: PlayerSaveSnapshot) => void;
}

interface GuessRow {
  guess: string[];
  exact: number; // well-placed (green)
  misplaced: number; // wrong place (yellow)
}

export const SecretCodePlayer: React.FC<SecretCodePlayerProps> = ({
  gameData,
  onComplete,
  title,
  description,
  isPaused = false,
  initialSavedState = null,
  onSaveStateChange,
}) => {
  // Check if fixed secret code is provided
  const fixedCodeArray: string[] | null = useMemo(() => {
    if (Array.isArray(gameData?.secretCode) && gameData.secretCode.length > 0) {
      return gameData.secretCode.map(String);
    }
    if (typeof gameData?.code === 'string' && gameData.code.trim().length > 0) {
      return gameData.code.trim().split('');
    }
    return null;
  }, [gameData]);

  const isFixedCode = Boolean(fixedCodeArray || gameData?.codeMode === 'fixed');

  // Configured or dynamic difficulty
  const [selectedDifficulty, setSelectedDifficulty] = useState<SecretCodeDifficultyId>(() => {
    if (typeof initialSavedState?.selectedDifficulty === 'string') {
      return initialSavedState.selectedDifficulty as SecretCodeDifficultyId;
    }
    return gameData?.difficulty || (isFixedCode ? 'custom' : 'easy');
  });

  const allowDifficultySwitch = gameData?.allowPlayerSelectDifficulty === true && !isFixedCode;

  // Active theme
  const theme = useMemo(() => {
    if (gameData?.theme) return gameData.theme;
    if (fixedCodeArray && fixedCodeArray.every(ch => /^\d$/.test(ch))) return 'digits';
    if (gameData?.symbols?.[0]?.type === 'digit') return 'digits';
    if (gameData?.symbols?.[0]?.type === 'color') return 'colors';
    return 'kawaii';
  }, [gameData, fixedCodeArray]);

  // Active symbols list
  const allSymbols = useMemo<SecretSymbol[]>(() => {
    if (gameData?.symbols && Array.isArray(gameData.symbols) && gameData.symbols.length > 0) {
      return gameData.symbols.map((sym: SecretSymbol) =>
        sym?.value === '🐌'
          ? { ...sym, value: '🎄', label: 'Sapin', bg: 'bg-emerald-100 border-emerald-300' }
          : sym
      );
    }
    switch (theme) {
      case 'digits':
        return DIGITS_SYMBOLS;
      case 'colors':
        return CLASSIC_COLORS;
      case 'sweets':
        return SWEETS_EMOJIS;
      case 'animals':
        return ANIMALS_EMOJIS;
      case 'kawaii':
      default:
        return KAWAII_EMOJIS;
    }
  }, [gameData, theme]);

  // Derive parameters from current difficulty preset or fallback
  const difficultyConfig = useMemo(() => {
    if (isFixedCode && fixedCodeArray) {
      return {
        id: 'custom' as const,
        name: 'Combinaison secrète',
        icon: '🔐',
        codeLength: fixedCodeArray.length,
        symbolsCount: gameData?.symbolsCount || Math.max(allSymbols.length, 10),
        maxAttempts: gameData?.maxAttempts || 12,
        description: `${fixedCodeArray.length} chiffres/pions • ${gameData?.maxAttempts || 12} essais`
      };
    }
    if (selectedDifficulty !== 'custom' && DIFFICULTY_PRESETS[selectedDifficulty]) {
      return DIFFICULTY_PRESETS[selectedDifficulty];
    }
    return {
      id: 'custom' as const,
      name: 'Personnalisé',
      icon: '⚙️',
      codeLength: gameData?.codeLength || 4,
      symbolsCount: gameData?.symbolsCount || Math.min(allSymbols.length, 6),
      maxAttempts: gameData?.maxAttempts || 12,
      description: `${gameData?.codeLength || 4} pions • ${gameData?.symbolsCount || 6} éléments`
    };
  }, [selectedDifficulty, gameData, allSymbols, isFixedCode, fixedCodeArray]);

  const codeLength = difficultyConfig.codeLength;
  const maxAttempts = difficultyConfig.maxAttempts;
  const activeSymbols = useMemo(() => {
    return allSymbols.slice(0, difficultyConfig.symbolsCount);
  }, [allSymbols, difficultyConfig.symbolsCount]);

  // Seed / game instance counter for re-generating code on retry
  const [gameIndex, setGameIndex] = useState<number>(() =>
    typeof initialSavedState?.gameIndex === 'number' ? initialSavedState.gameIndex : 0
  );

  const buildSecretCode = (symbolsPool: SecretSymbol[], len: number): string[] => {
    if (fixedCodeArray && fixedCodeArray.length > 0) {
      return fixedCodeArray;
    }
    const result: string[] = [];
    for (let i = 0; i < len; i++) {
      const randSym = symbolsPool[Math.floor(Math.random() * symbolsPool.length)] || symbolsPool[0];
      result.push(randSym.id);
    }
    return result;
  };

  const hasSavedSecretCode =
    Array.isArray(initialSavedState?.secretCode) &&
    initialSavedState!.secretCode.length === codeLength;

  const [secretCode, setSecretCode] = useState<string[]>(() =>
    hasSavedSecretCode ? [...initialSavedState!.secretCode] : buildSecretCode(activeSymbols, codeLength)
  );
  const skipInitialSecretGenRef = useRef<boolean>(hasSavedSecretCode);

  useEffect(() => {
    if (skipInitialSecretGenRef.current) {
      skipInitialSecretGenRef.current = false;
      return;
    }
    setSecretCode(buildSecretCode(activeSymbols, codeLength));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameData, codeLength, activeSymbols, gameIndex, fixedCodeArray]);

  const [history, setHistory] = useState<GuessRow[]>(() =>
    Array.isArray(initialSavedState?.history) ? initialSavedState!.history : []
  );
  const [currentGuess, setCurrentGuess] = useState<string[]>(() =>
    Array.isArray(initialSavedState?.currentGuess) ? initialSavedState!.currentGuess : []
  );
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(() =>
    typeof initialSavedState?.elapsedSeconds === 'number' ? initialSavedState.elapsedSeconds : 0
  );
  const [isCompleted, setIsCompleted] = useState<boolean>(() =>
    Boolean(initialSavedState?.isCompleted)
  );
  const [isFailed, setIsFailed] = useState<boolean>(() =>
    Boolean(initialSavedState?.isFailed)
  );

  // Timer
  useEffect(() => {
    if (isCompleted || isFailed || isPaused) return;
    const interval = window.setInterval(() => {
      setElapsedSeconds(prev => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isCompleted, isFailed, isPaused]);

  useEffect(() => {
    if (!onSaveStateChange || secretCode.length === 0) return;
    const progressPercent = isCompleted
      ? 100
      : history.length > 0
        ? Math.min(99, Math.max(10, Math.round((history.length / Math.max(1, maxAttempts)) * 85)))
        : currentGuess.length > 0
          ? 5
          : 0;

    onSaveStateChange({
      progressPercent,
      selectedDifficulty,
      enteredResponses: { history, currentGuess },
      gameState: {
        selectedDifficulty,
        gameIndex,
        secretCode,
        history,
        currentGuess,
        elapsedSeconds,
        isCompleted,
        isFailed,
      },
    });
  }, [selectedDifficulty, gameIndex, secretCode, history, currentGuess, elapsedSeconds, isCompleted, isFailed, maxAttempts, onSaveStateChange]);

  // Reset when difficulty changes
  const handleDifficultyChange = (newDiff: SecretCodeDifficultyId) => {
    if (newDiff === selectedDifficulty) return;
    setSelectedDifficulty(newDiff);
    setHistory([]);
    setCurrentGuess([]);
    setIsCompleted(false);
    setIsFailed(false);
    setElapsedSeconds(0);
    setGameIndex(prev => prev + 1);
  };

  const handleSelectSymbol = (symId: string) => {
    if (isCompleted || isFailed || isPaused) return;
    if (currentGuess.length < codeLength) {
      setCurrentGuess([...currentGuess, symId]);
    }
  };

  const handleRemoveLast = () => {
    if (isCompleted || isFailed || isPaused) return;
    setCurrentGuess(prev => prev.slice(0, -1));
  };

  const handleClearCurrent = () => {
    if (isCompleted || isFailed || isPaused) return;
    setCurrentGuess([]);
  };

  const handleSubmitGuess = () => {
    if (currentGuess.length !== codeLength || isCompleted || isFailed || isPaused) return;

    // Evaluate guess against secretCode (Mastermind algorithm)
    let exact = 0;
    const secretRemaining: (string | null)[] = [...secretCode];
    const guessRemaining: (string | null)[] = [...currentGuess];

    // First pass: exact matches (same symbol and same position)
    for (let i = 0; i < codeLength; i++) {
      if (guessRemaining[i] === secretRemaining[i]) {
        exact++;
        secretRemaining[i] = null;
        guessRemaining[i] = null;
      }
    }

    // Second pass: misplaced matches (present in secret code but different slot)
    let misplaced = 0;
    for (let i = 0; i < codeLength; i++) {
      if (guessRemaining[i] !== null) {
        const foundIdx = secretRemaining.indexOf(guessRemaining[i]);
        if (foundIdx !== -1) {
          misplaced++;
          secretRemaining[foundIdx] = null;
        }
      }
    }

    const newRow: GuessRow = {
      guess: currentGuess,
      exact,
      misplaced
    };

    const newHistory = [...history, newRow];
    setHistory(newHistory);
    setCurrentGuess([]);

    // Check victory
    if (exact === codeLength) {
      setIsCompleted(true);
      onComplete(100, 100, elapsedSeconds, { moves: newHistory.length });
    } else if (newHistory.length >= maxAttempts) {
      setIsFailed(true);
    }
  };

  const handleRestart = () => {
    setHistory([]);
    setCurrentGuess([]);
    setIsCompleted(false);
    setIsFailed(false);
    setElapsedSeconds(0);
    setGameIndex(prev => prev + 1);
  };

  const getSymbol = (id: string): SecretSymbol => {
    const found = activeSymbols.find(s => s.id === id || s.value === id) || allSymbols.find(s => s.id === id || s.value === id);
    if (found) return found;
    if (/^\d$/.test(id)) {
      const digitMatch = DIGITS_SYMBOLS.find(d => d.value === id || d.id === `digit-${id}`);
      if (digitMatch) return digitMatch;
      return {
        id: `digit-${id}`,
        type: 'digit',
        value: id,
        label: `Chiffre ${id}`,
        colorHex: '#4F46E5',
        bg: 'bg-indigo-600'
      };
    }
    return activeSymbols[0] || {
      id: 'unknown',
      type: 'color',
      value: '#CBD5E1',
      label: 'Inconnu'
    };
  };

  // Helper to render a symbol peg (classic marble, digit, or emoji)
  const renderPeg = (sym: SecretSymbol, size: 'sm' | 'md' | 'lg' = 'md') => {
    const sizeClasses = {
      sm: 'w-7 h-7 text-xs',
      md: 'w-9 h-9 sm:w-10 sm:h-10 text-base sm:text-lg',
      lg: 'w-11 h-11 sm:w-12 sm:h-12 text-xl sm:text-2xl'
    }[size];

    if (sym.type === 'digit' || /^\d$/.test(String(sym.value || '')) || sym.id.startsWith('digit-')) {
      return (
        <div
          className={`${sizeClasses} rounded-full flex items-center justify-center font-black text-white shadow-md border-2 border-white/80 transition-transform ${sym.bg || 'bg-indigo-600'}`}
          title={sym.label}
          style={sym.colorHex ? { backgroundColor: sym.colorHex } : undefined}
        >
          <span className="leading-none">{sym.value}</span>
        </div>
      );
    }

    if (sym.type === 'color' || sym.colorHex) {
      return (
        <div
          className={`${sizeClasses} rounded-full shadow-md flex items-center justify-center transition-transform border-2 border-white/80`}
          style={{
            backgroundColor: sym.colorHex || sym.value,
            boxShadow: 'inset 0 2px 4px rgba(255,255,255,0.4), 0 2px 4px rgba(0,0,0,0.15)'
          }}
          title={sym.label}
        />
      );
    }

    return (
      <div
        className={`${sizeClasses} rounded-2xl border flex items-center justify-center transition-transform shadow-2xs ${sym.bg || 'bg-slate-100'}`}
        title={sym.label}
      >
        <span>{sym.value}</span>
      </div>
    );
  };

  return (
    <div className="w-full max-w-2xl mx-auto space-y-4">
      {/* 1. SÉLECTEUR DE DIFFICULTÉ (STYLE DU MODÈLE UPLOADÉ) */}
      {allowDifficultySwitch && (
        <div className="bg-[#1A1622] p-4 sm:p-5 rounded-3xl text-white shadow-md space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black tracking-wide flex items-center gap-2">
              <span className="text-[#FF758F]">✦</span> Difficulté
            </h3>
            <span className="text-[11px] font-bold text-slate-400">
              {difficultyConfig.description}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {Object.values(DIFFICULTY_PRESETS).map((preset) => {
              const isSelected = selectedDifficulty === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleDifficultyChange(preset.id)}
                  className={`p-3 rounded-2xl border-2 text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 relative overflow-hidden ${
                    isSelected
                      ? 'bg-[#2E202E] border-[#FF758F] text-white shadow-md scale-[1.02]'
                      : 'bg-[#130E18] text-slate-300 border-transparent hover:border-slate-700 hover:text-white'
                  }`}
                >
                  {isSelected && (
                    <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#FF758F] shadow-[0_0_8px_#FF758F]" />
                  )}
                  <div className="text-xl sm:text-2xl leading-none">{preset.icon}</div>
                  <div className="font-black text-xs sm:text-sm text-white">
                    {preset.name}
                  </div>
                  <div className="text-[10px] text-slate-300 font-medium leading-tight">
                    {preset.codeLength} pions • {preset.symbolsCount} {theme === 'colors' ? 'couleurs' : 'emojis'}
                  </div>
                  <div className="text-[9px] text-slate-400 font-medium">
                    {preset.maxAttempts} essais
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. CADRE DE JEU PRINCIPAL */}
      <div className="bg-white rounded-3xl p-4 sm:p-6 shadow-sm border border-[#FFE3E8] space-y-5">
        {/* HEADER */}
        <div className="text-center space-y-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-rose-50 text-[#E11D48] rounded-full text-xs font-black">
            <Lock className="w-3.5 h-3.5" />
            <span>Code Secret • {difficultyConfig.name}</span>
          </div>
          <h2 className="text-base sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-snug">{title}</h2>
          <p className="text-xs sm:text-sm text-slate-500 max-w-lg mx-auto leading-relaxed whitespace-pre-line">
            {description?.trim() || `Retrouve le code secret de ${codeLength} éléments en moins de ${maxAttempts} tentatives !`}
          </p>
        </div>

        {/* BARRE DE PROGRESSION & TEMPS */}
        <div className="flex items-center justify-between gap-2 p-3 bg-slate-50 rounded-2xl border border-slate-200 text-xs font-bold text-slate-700">
          <span className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#E11D48]" />
            <span>{Math.floor(elapsedSeconds / 60)}m {elapsedSeconds % 60}s</span>
          </span>
          
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">Essai</span>
            <span className="px-2 py-0.5 bg-rose-100 text-[#E11D48] rounded-lg font-black font-mono">
              {Math.min(history.length + 1, maxAttempts)} / {maxAttempts}
            </span>
          </div>

          <button
            type="button"
            onClick={handleRestart}
            className="flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-slate-800 px-2.5 py-1 bg-white hover:bg-slate-100 rounded-xl border border-slate-200 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Recommencer</span>
          </button>
        </div>

        {/* LÉGENDE DES INDICES */}
        <div className="flex items-center justify-center gap-3 sm:gap-6 text-[11px] font-bold text-slate-600 bg-slate-50 p-2.5 rounded-2xl border border-slate-200 flex-wrap">
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded-full bg-emerald-500 shadow-2xs inline-block" />
            <span>Bien placé</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded-full bg-amber-400 shadow-2xs inline-block" />
            <span>Mal placé</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded-full bg-slate-200 border border-slate-300 inline-block" />
            <span>Absent</span>
          </div>
        </div>

        {/* PLATEAU DES TENTATIVES */}
        <div className="space-y-2.5 bg-[#FAF9FB] p-3 sm:p-4 rounded-2xl border border-slate-200 min-h-[160px]">
          {/* Historique des lignes */}
          {history.map((row, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between p-2.5 rounded-2xl bg-white border border-slate-200 shadow-2xs animate-fade-in"
            >
              <span className="text-xs font-black text-slate-400 w-7 text-center">#{idx + 1}</span>
              
              <div className="flex items-center gap-2 sm:gap-3">
                {row.guess.map((id, sIdx) => {
                  const sym = getSymbol(id);
                  return (
                    <div key={sIdx}>
                      {renderPeg(sym, 'md')}
                    </div>
                  );
                })}
              </div>

              {/* Clue Pegs */}
              <div className="flex items-center gap-1 bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-200">
                {Array.from({ length: row.exact }).map((_, i) => (
                  <span key={`ex-${i}`} className="w-3 h-3 rounded-full bg-emerald-500 shadow-2xs" title="Bien placé" />
                ))}
                {Array.from({ length: row.misplaced }).map((_, i) => (
                  <span key={`mis-${i}`} className="w-3 h-3 rounded-full bg-amber-400 shadow-2xs" title="Mal placé" />
                ))}
                {Array.from({ length: codeLength - row.exact - row.misplaced }).map((_, i) => (
                  <span key={`none-${i}`} className="w-3 h-3 rounded-full bg-slate-200 border border-slate-300" />
                ))}
              </div>
            </div>
          ))}

          {/* Ligne en cours de saisie */}
          {!isCompleted && !isFailed && (
            <div className="flex items-center justify-between p-2.5 sm:p-3 rounded-2xl bg-rose-50/70 border-2 border-dashed border-rose-300 animate-fade-in">
              <span className="text-xs font-black text-[#E11D48] w-7 text-center">#{history.length + 1}</span>
              
              <div className="flex items-center gap-2 sm:gap-3">
                {Array.from({ length: codeLength }).map((_, idx) => {
                  const id = currentGuess[idx];
                  const sym = id ? getSymbol(id) : null;
                  return (
                    <div
                      key={idx}
                      onClick={() => {
                        if (id) {
                          // Click slot to remove
                          setCurrentGuess(prev => prev.filter((_, i) => i !== idx));
                        }
                      }}
                      className={`w-9 h-9 sm:w-10 sm:h-10 rounded-2xl flex items-center justify-center transition-all cursor-pointer ${
                        sym
                          ? 'scale-105 shadow-xs'
                          : 'border-2 border-dashed border-rose-200 bg-white/80 text-slate-300 hover:border-rose-400'
                      }`}
                      title={sym ? `${sym.label} (clique pour retirer)` : `Emplacement ${idx + 1}`}
                    >
                      {sym ? renderPeg(sym, 'md') : <span className="text-xs font-bold text-rose-300">•</span>}
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleSubmitGuess}
                  disabled={currentGuess.length !== codeLength}
                  className="px-3.5 sm:px-4 py-2 bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-30 disabled:cursor-not-allowed text-white text-xs font-black rounded-xl shadow-xs transition-all cursor-pointer active:scale-95 flex items-center gap-1"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Tester</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 3. PALETTE DE SÉLECTION DES SYMBOLES / COULEURS */}
        {!isCompleted && !isFailed && (
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="text-xs font-black text-slate-700 text-center flex items-center justify-center gap-1.5">
              <span>Sélectionne un pion pour remplir ta ligne ({currentGuess.length}/{codeLength}) :</span>
            </div>

            <div className="flex items-center justify-center gap-2 sm:gap-3 flex-wrap p-2 bg-slate-50 rounded-2xl border border-slate-200">
              {activeSymbols.map(sym => (
                <button
                  key={sym.id}
                  type="button"
                  onClick={() => handleSelectSymbol(sym.id)}
                  disabled={currentGuess.length >= codeLength}
                  className="transition-transform active:scale-90 hover:scale-110 disabled:opacity-40 disabled:scale-100 cursor-pointer p-1"
                  title={sym.label}
                >
                  {renderPeg(sym, 'lg')}
                </button>
              ))}

              <div className="h-8 w-px bg-slate-200 mx-1 hidden sm:block" />

              <button
                type="button"
                onClick={handleRemoveLast}
                disabled={currentGuess.length === 0}
                className="px-3 py-2.5 rounded-2xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 flex items-center gap-1 text-xs font-bold transition-transform active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer shadow-2xs"
                title="Effacer le dernier pion"
              >
                <Delete className="w-4 h-4 text-rose-500" />
                <span className="hidden sm:inline">Effacer</span>
              </button>
            </div>
          </div>
        )}

        {/* 4. MESSAGE DE VICTOIRE */}
        {isCompleted && (
          <div className="p-6 bg-gradient-to-br from-[#FFF0F3] via-white to-[#FFE4E6] border-2 border-[#FF758F] rounded-3xl text-center space-y-4 animate-fade-in shadow-md">
            <div className="w-14 h-14 mx-auto bg-[#E11D48] text-white rounded-full flex items-center justify-center shadow-lg animate-bounce">
              <Unlock className="w-7 h-7" />
            </div>
            
            <div className="space-y-1">
              <h3 className="text-xl font-black text-[#E11D48]">
                Félicitations, Code Secret Découvert !
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 font-medium">
                Tu as percé le mystère en <strong className="text-slate-900 font-black">{history.length} tentative(s)</strong> et <strong className="text-slate-900 font-black">{Math.floor(elapsedSeconds / 60)}m {elapsedSeconds % 60}s</strong> !
              </p>
            </div>

            <div className="p-3 bg-white rounded-2xl border border-[#FECDD3] inline-block shadow-2xs">
              <div className="text-[11px] font-bold text-slate-400 mb-2">Combinaison Secrète :</div>
              <div className="flex items-center justify-center gap-2.5">
                {secretCode.map((id, idx) => {
                  const sym = getSymbol(id);
                  return (
                    <div key={idx}>
                      {renderPeg(sym, 'lg')}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleRestart}
                className="px-6 py-3 bg-[#E11D48] hover:bg-[#BE123C] text-white rounded-2xl text-xs sm:text-sm font-black transition-all cursor-pointer active:scale-95 shadow-md flex items-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Rejouer une partie</span>
              </button>
            </div>
          </div>
        )}

        {/* 5. MESSAGE DE DÉFAITE */}
        {isFailed && (
          <div className="p-6 bg-rose-50 border-2 border-rose-200 rounded-3xl text-center space-y-4 animate-fade-in">
            <div className="text-3xl">🔒</div>
            <div className="space-y-1">
              <h3 className="text-base font-black text-rose-800">Le coffre reste verrouillé !</h3>
              <p className="text-xs text-rose-600">Tu as épuisé tes {maxAttempts} tentatives.</p>
            </div>
            
            <div className="p-3 bg-white rounded-2xl border border-rose-200 inline-block shadow-2xs">
              <div className="text-[11px] font-bold text-slate-400 mb-2">Le code secret était :</div>
              <div className="flex items-center justify-center gap-2.5">
                {secretCode.map((id, idx) => {
                  const sym = getSymbol(id);
                  return (
                    <div key={idx}>
                      {renderPeg(sym, 'lg')}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={handleRestart}
                className="px-6 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-2xl text-xs font-black transition-colors cursor-pointer active:scale-95 shadow-sm"
              >
                Réessayer une partie
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
