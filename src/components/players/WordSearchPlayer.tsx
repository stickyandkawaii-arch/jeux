import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Trophy, CheckCircle, Clock, Sparkles, Key, HelpCircle, RefreshCw, 
  Star, Check, Printer, Download, Lightbulb, ChevronRight, Eye,
  Image as ImageIcon, Volume2, Play, Pause, X, ZoomIn
} from 'lucide-react';
import { toPng } from 'html-to-image';
import { 
  generateWordSearchGrid, 
  WordSearchDirection, 
  WordSearchShape, 
  GeneratedGridResult,
  HIGHLIGHT_COLORS,
  EmptyCellsMode,
  EmptyCellColor,
  EMPTY_CELL_STYLES
} from '../../utils/wordSearchGenerator';

interface WordSearchPlayerProps {
  gameData: {
    words: string[];
    wordMedia?: Record<string, { definition?: string; hint?: string; type?: string; text?: string; imageUrl?: string; audioUrl?: string; audioName?: string }>;
    clueMode?: 'words' | 'definitions';
    hiddenWord?: string;
    hiddenWordClue?: string;
    minGridSize?: number;
    allowedDirections?: WordSearchDirection[];
    shape?: WordSearchShape;
    definitionsPosition?: 'right' | 'bottom' | 'left' | 'hidden';
    showFirstLetterClue?: boolean;
    letterCase?: 'upper' | 'lower';
    removeAccents?: boolean;
    highlightTheme?: string;
    emptyCellsMode?: EmptyCellsMode;
    emptyCellColor?: EmptyCellColor;
    regenerateOnEachVisit?: boolean;
    savedGrid?: GeneratedGridResult;
  } | any;
  onComplete: (score: number, maxScore: number, timeSpent: number) => void;
  title: string;
  description: string;
  isPaused?: boolean;
  isFullScreen?: boolean;
}

export const WordSearchPlayer: React.FC<WordSearchPlayerProps> = ({
  gameData,
  onComplete,
  title,
  description,
  isPaused = false,
  isFullScreen = false
}) => {
  // Extract configuration
  const words = useMemo(() => {
    const dataWords = gameData?.words || (Array.isArray(gameData) ? gameData : ["CHAT", "CHIEN", "OISEAU", "LAPIN", "SOURIS"]);
    return dataWords
      .map((w: string) => w.trim())
      .filter((w: string) => w.length > 0);
  }, [gameData]);

  const wordMedia = gameData?.wordMedia || {};
  const clueMode: 'words' | 'definitions' = gameData?.clueMode || 'words';
  const hiddenWord = useMemo(() => {
    return (gameData?.hiddenWord || '').toUpperCase().trim();
  }, [gameData]);

  const hiddenWordClue = gameData?.hiddenWordClue || '';
  const minGridSize = gameData?.minGridSize || 12;
  const allowedDirections = gameData?.allowedDirections;
  const shape = gameData?.shape || 'square';
  const definitionsPosition = gameData?.definitionsPosition || 'right';
  const showFirstLetterClueEnabled = !!gameData?.showFirstLetterClue;
  const letterCase = gameData?.letterCase || 'upper';
  const removeAccents = gameData?.removeAccents !== false;
  const emptyCellsMode: EmptyCellsMode = gameData?.emptyCellsMode || 'colored_empty';
  const emptyCellColor: EmptyCellColor = gameData?.emptyCellColor || 'amber';

  // Audio player and Zoom image states
  const [playingAudioKey, setPlayingAudioKey] = useState<string | null>(null);
  const playerAudioRef = useRef<HTMLAudioElement | null>(null);
  const [zoomedImage, setZoomedImage] = useState<string | null>(null);

  const togglePlayerAudio = (key: string, url: string) => {
    if (playingAudioKey === key) {
      if (playerAudioRef.current) {
        playerAudioRef.current.pause();
        playerAudioRef.current = null;
      }
      setPlayingAudioKey(null);
    } else {
      if (playerAudioRef.current) {
        playerAudioRef.current.pause();
      }
      try {
        const audio = new Audio(url);
        playerAudioRef.current = audio;
        setPlayingAudioKey(key);
        audio.play().catch(e => console.error("Audio error:", e));
        audio.onended = () => {
          setPlayingAudioKey(null);
          playerAudioRef.current = null;
        };
      } catch (err) {
        console.error("Audio playback error:", err);
      }
    }
  };

  // Generated grid state - every mount or call to initGrid creates a FRESH unique layout
  const [gridData, setGridData] = useState<GeneratedGridResult | null>(null);
  const [foundWords, setFoundWords] = useState<string[]>([]);
  const [foundWordDetails, setFoundWordDetails] = useState<{ word: string; cells: { r: number; c: number }[]; color: any }[]>([]);
  const [selectedCells, setSelectedCells] = useState<{ r: number; c: number }[]>([]);
  
  // Clue & Hint & Solutions reveal state
  const [activeWordClue, setActiveWordClue] = useState<{ word: string; text: string } | null>(null);
  const [highlightedClueCell, setHighlightedClueCell] = useState<{ r: number; c: number } | null>(null);
  const [showAllSolutions, setShowAllSolutions] = useState<boolean>(false);
  const [showSolutionsGuideModal, setShowSolutionsGuideModal] = useState<boolean>(false);

  // Hidden word state
  const [hiddenWordGuess, setHiddenWordGuess] = useState('');
  const [isWordFoundState, setIsWordFoundState] = useState(false);
  const [revealHiddenWord, setRevealHiddenWord] = useState(false);
  
  // Timer & completion
  const [startTime] = useState(Date.now());
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [versionCounter, setVersionCounter] = useState(1);
  const [isExporting, setIsExporting] = useState(false);

  const gridContainerRef = useRef<HTMLDivElement>(null);

  // Initialize grid: regenerate on each visit if requested, or load savedGrid
  const initGrid = () => {
    const shouldRegenerate = gameData?.regenerateOnEachVisit !== false;
    let generated: GeneratedGridResult;

    if (!shouldRegenerate && gameData?.savedGrid) {
      generated = gameData.savedGrid;
    } else {
      generated = generateWordSearchGrid(words, {
        minGridSize,
        allowedDirections,
        shape,
        hiddenWord,
        removeAccents,
        emptyCellsMode,
        emptyCellColor
      });
    }

    setGridData(generated);
    setFoundWords([]);
    setFoundWordDetails([]);
    setSelectedCells([]);
    setIsWordFoundState(false);
    setRevealHiddenWord(false);
    setShowAllSolutions(false);
    setHiddenWordGuess('');
    setIsFinished(false);
    setActiveWordClue(null);
    setHighlightedClueCell(null);
    setVersionCounter(prev => prev + 1);
  };

  // Run on mount or when words/rules change
  useEffect(() => {
    initGrid();
  }, [words, hiddenWord, minGridSize, allowedDirections, shape, removeAccents]);

  // Timer interval
  useEffect(() => {
    if (isFinished || isPaused) return;
    const interval = setInterval(() => {
      setElapsedSeconds(prev => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isFinished, isPaused]);

  // Check if all list words are found
  const allListWordsFound = useMemo(() => {
    if (!gridData) return false;
    const placedCount = gridData.placedWords.length;
    return placedCount > 0 && foundWords.length >= placedCount;
  }, [gridData, foundWords]);

  // Auto-reveal hidden word when all words found
  useEffect(() => {
    if (allListWordsFound && hiddenWord && !revealHiddenWord) {
      setRevealHiddenWord(true);
      setIsWordFoundState(true);
    }
  }, [allListWordsFound, hiddenWord, revealHiddenWord]);

  // Trigger game completion
  useEffect(() => {
    if (isFinished || !gridData) return;

    if (hiddenWord) {
      if (allListWordsFound && isWordFoundState) {
        setIsFinished(true);
        const timeSpent = Math.max(1, elapsedSeconds);
        const maxScore = gridData.placedWords.length + 5;
        const score = gridData.placedWords.length + 5;
        onComplete(score, maxScore, timeSpent);
      }
    } else {
      if (allListWordsFound) {
        setIsFinished(true);
        const timeSpent = Math.max(1, elapsedSeconds);
        const score = gridData.placedWords.length;
        onComplete(score, score, timeSpent);
      }
    }
  }, [allListWordsFound, isWordFoundState, hiddenWord, isFinished, gridData, elapsedSeconds, onComplete]);

  // Guess the hidden word directly
  const handleGuessHiddenWord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hiddenWord) return;
    const cleanGuess = hiddenWordGuess.toUpperCase().replace(/[^A-ZÀ-ÖØ-ß]/g, '').trim();
    const cleanTarget = hiddenWord.replace(/[^A-ZÀ-ÖØ-ß]/g, '').trim();
    if (cleanGuess === cleanTarget) {
      setIsWordFoundState(true);
      setRevealHiddenWord(true);
    }
  };

  // Helper to check if a sequence of cells matches an unfound word
  const checkSelectionMatch = (cells: { r: number; c: number }[]): boolean => {
    if (!gridData || cells.length === 0) return false;

    const clickedLetters = cells.map(cell => gridData.grid[cell.r][cell.c]).join('');
    const clickedLettersRev = [...cells].reverse().map(cell => gridData.grid[cell.r][cell.c]).join('');

    const matching = gridData.placedWords.find(
      p => !foundWords.includes(p.word) && (p.word === clickedLetters || p.word === clickedLettersRev)
    );

    if (matching) {
      setFoundWords(prev => [...prev, matching.word]);
      setFoundWordDetails(prev => [
        ...prev,
        {
          word: matching.word,
          cells: matching.cells,
          color: matching.color
        }
      ]);
      setSelectedCells([]);
      setHighlightedClueCell(null);
      return true;
    }
    return false;
  };

  // Smart Cell Click:
  // 1. If 1 cell already selected, and user clicks second cell in a straight line -> auto-select full line!
  // 2. Otherwise toggle cell or start new selection.
  const handleCellClick = (r: number, c: number) => {
    if (isFinished || !gridData) return;
    const letter = gridData.grid[r][c];
    if (letter === null || letter === '') return; // outside shape or useless empty cell

    // If we have 1 cell selected and click a second cell:
    if (selectedCells.length === 1) {
      const first = selectedCells[0];
      if (first.r === r && first.c === c) {
        // Deselect
        setSelectedCells([]);
        return;
      }

      const dr = r - first.r;
      const dc = c - first.c;
      const stepR = Math.sign(dr);
      const stepC = Math.sign(dc);

      // Check if it's horizontal, vertical, or diagonal (45 deg)
      const isHorizontal = dr === 0 && dc !== 0;
      const isVertical = dc === 0 && dr !== 0;
      const isDiagonal = Math.abs(dr) === Math.abs(dc) && dr !== 0;

      if (isHorizontal || isVertical || isDiagonal) {
        const steps = Math.max(Math.abs(dr), Math.abs(dc));
        const lineCells: { r: number; c: number }[] = [];
        let validLine = true;

        for (let i = 0; i <= steps; i++) {
          const currR = first.r + stepR * i;
          const currC = first.c + stepC * i;
          if (gridData.grid[currR][currC] === null || gridData.grid[currR][currC] === '') {
            validLine = false;
            break;
          }
          lineCells.push({ r: currR, c: currC });
        }

        if (validLine) {
          const matched = checkSelectionMatch(lineCells);
          if (matched) return;
          // If not matched, select this line so player can inspect
          setSelectedCells(lineCells);
          return;
        }
      }
    }

    // Default: toggle individual cell or start selection
    const isAlreadySelected = selectedCells.some(cell => cell.r === r && cell.c === c);
    let newSelection: { r: number; c: number }[];

    if (isAlreadySelected) {
      newSelection = selectedCells.filter(cell => !(cell.r === r && cell.c === c));
    } else {
      newSelection = [...selectedCells, { r, c }];
    }

    setSelectedCells(newSelection);
    checkSelectionMatch(newSelection);
  };

  // First letter clue helper
  const handleShowFirstLetterClue = () => {
    if (!gridData) return;
    const unfound = gridData.placedWords.filter(p => !foundWords.includes(p.word));
    if (unfound.length === 0) return;
    const pick = unfound[Math.floor(Math.random() * unfound.length)];
    setHighlightedClueCell(pick.start);
    setTimeout(() => {
      setHighlightedClueCell(null);
    }, 4000);
  };

  // Export grid to PNG
  const handleExportPNG = async () => {
    if (!gridContainerRef.current) return;
    setIsExporting(true);
    try {
      const dataUrl = await toPng(gridContainerRef.current, {
        backgroundColor: '#ffffff',
        pixelRatio: 2
      });
      const link = document.createElement('a');
      link.download = `${title || 'mots_meles'}_partie.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('Export PNG failed:', err);
    } finally {
      setIsExporting(false);
    }
  };

  // Print grid
  const handlePrint = () => {
    window.print();
  };

  if (!gridData) {
    return (
      <div className="p-12 text-center text-slate-500 font-bold space-y-3">
        <RefreshCw className="w-8 h-8 mx-auto text-emerald-600 animate-spin" />
        <p>Génération de votre grille unique de mots mêlés...</p>
      </div>
    );
  }

  const { grid, size, placedWords, hiddenWordCells } = gridData;

  // Set of coordinates for quick lookup
  const foundCellColorMap = new Map<string, string>();
  foundWordDetails.forEach(f => {
    f.cells.forEach(c => {
      foundCellColorMap.set(`${c.r},${c.c}`, f.color?.bg || 'rgba(16, 185, 129, 0.45)');
    });
  });

  const selectedSet = new Set(selectedCells.map(c => `${c.r},${c.c}`));
  const hiddenWordCellSet = new Set(hiddenWordCells.map(c => `${c.r},${c.c}`));

  // Word list JSX component
  const renderWordList = (
    <div className="bg-[#FAF7F2] p-5 rounded-3xl border border-amber-200/70 shadow-sm space-y-3.5">
      <div className="flex items-center justify-between border-b border-amber-200/60 pb-2.5">
        <h3 className="font-mono font-bold text-xs uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
          {clueMode === 'definitions' ? (
            <>
              <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
              <span>DÉFINITIONS & ÉNIGMES</span>
            </>
          ) : (
            <span>MOTS À TROUVER</span>
          )}
          <span className="text-[10px] px-2 py-0.5 bg-amber-100 rounded-full text-amber-900 font-black">
            {placedWords.length}
          </span>
        </h3>
        <span className="text-xs font-mono font-black text-emerald-700">
          {foundWords.length} / {placedWords.length}
        </span>
      </div>

      {clueMode === 'definitions' ? (
        // MODE DÉFINITION: Display rich clue cards (Text, Image, Audio)
        <div className="space-y-2.5 max-h-[440px] overflow-y-auto pr-1">
          <p className="text-[11px] text-slate-500 italic pb-1">
            Trouvez les mots associés à chaque indice dans la grille :
          </p>
          {placedWords.map((p, idx) => {
            const found = foundWords.includes(p.word);
            const m = wordMedia[p.originalWord] || {};
            const mediaType = m.type || (m.imageUrl ? 'image' : m.audioUrl ? 'audio' : 'text');
            const audioKey = `player_audio_${idx}`;
            const isPlaying = playingAudioKey === audioKey;

            return (
              <div
                key={idx}
                className={`p-3 rounded-2xl border transition-all text-xs select-none ${
                  found
                    ? 'bg-emerald-50/90 border-emerald-300 shadow-2xs'
                    : 'bg-white border-slate-200 shadow-2xs hover:border-amber-300 hover:shadow-xs'
                }`}
              >
                {/* HEADER ROW OF CARD */}
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1.5">
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${
                      found ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'
                    }`}>
                      {found ? '✓' : idx + 1}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {mediaType === 'image' ? 'Image énigme' : mediaType === 'audio' ? 'Indice audio' : 'Définition'}
                    </span>
                  </div>

                  {found ? (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-extrabold text-[10px] flex items-center gap-1">
                      <CheckCircle className="w-3 h-3 text-emerald-600" />
                      <span>Trouvé !</span>
                    </span>
                  ) : (
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 bg-slate-100 rounded text-slate-600">
                      {p.originalWord.length} lettres
                    </span>
                  )}
                </div>

                {/* CONTENT ROW ACCORDING TO TYPE */}
                {/* 1. IMAGE */}
                {mediaType === 'image' && m.imageUrl && (
                  <div className="my-1.5">
                    <div 
                      onClick={() => setZoomedImage(m.imageUrl!)}
                      className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50 cursor-pointer group max-h-32 flex items-center justify-center"
                      title="Cliquer pour agrandir l'image"
                    >
                      <img
                        src={m.imageUrl}
                        alt="Indice visuel"
                        className="w-full h-28 object-cover group-hover:scale-105 transition-transform"
                        referrerPolicy="no-referrer"
                      />
                      <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-[11px] font-bold gap-1 transition-opacity">
                        <ZoomIn className="w-3.5 h-3.5" />
                        <span>Agrandir</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* 2. AUDIO */}
                {mediaType === 'audio' && m.audioUrl && (
                  <div className="my-1.5">
                    <button
                      type="button"
                      onClick={() => togglePlayerAudio(audioKey, m.audioUrl!)}
                      className={`w-full py-2 px-3 rounded-xl border flex items-center justify-center gap-2 font-bold text-xs cursor-pointer shadow-2xs transition-colors ${
                        isPlaying
                          ? 'bg-purple-600 border-purple-700 text-white animate-pulse'
                          : 'bg-purple-50 border-purple-200 text-purple-800 hover:bg-purple-100'
                      }`}
                    >
                      {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{isPlaying ? "Arrêter l'écoute" : "Écouter l'indice sonore"}</span>
                    </button>
                  </div>
                )}

                {/* 3. TEXT OR CAPTION */}
                <div className={`text-slate-800 leading-snug font-medium ${found ? 'text-slate-500 text-[11px]' : 'text-xs'}`}>
                  {m.text || m.definition || m.hint || (mediaType === 'image' ? "Identifiez ce que représente cette image" : mediaType === 'audio' ? "Identifiez ce que vous entendez" : "Définition mystère")}
                </div>

                {/* REVEALED WORD WHEN FOUND */}
                {found && (
                  <div className="mt-2 pt-1.5 border-t border-emerald-200/60 flex items-center justify-between">
                    <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider">Réponse :</span>
                    <span className="font-mono font-black text-xs text-emerald-950 tracking-wider">
                      {p.originalWord}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        // MODE CLASSIQUE: WORD TAGS
        <>
          <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-2 max-h-96 overflow-y-auto pr-1">
            {placedWords.map((p, idx) => {
              const found = foundWords.includes(p.word);
              const m = wordMedia[p.originalWord];
              const hasClue = m?.definition || m?.hint || m?.imageUrl || m?.audioUrl || m?.text;

              return (
                <li
                  key={idx}
                  onClick={() => {
                    if (hasClue) {
                      setActiveWordClue({
                        word: p.originalWord,
                        text: (m?.text || m?.definition || m?.hint || (m?.imageUrl ? "Image disponible" : "Audio disponible"))!
                      });
                    }
                  }}
                  className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between transition-all cursor-pointer select-none ${
                    found
                      ? 'bg-emerald-100/90 text-emerald-950 line-through opacity-70 border border-emerald-300'
                      : 'bg-white text-slate-800 border border-slate-200 shadow-2xs hover:border-emerald-300 hover:shadow-xs'
                  }`}
                >
                  <div className="flex items-center gap-1.5 truncate">
                    <span className={`tracking-wide ${letterCase === 'lower' ? 'lowercase' : 'uppercase'}`}>
                      {p.originalWord}
                    </span>
                    {hasClue && !found && (
                      <HelpCircle className="w-3 h-3 text-amber-500 shrink-0" />
                    )}
                  </div>
                  {found && <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0 ml-1" />}
                </li>
              );
            })}
          </ul>

          {/* ACTIVE CLUE CALLOUT IF CLICKED */}
          {activeWordClue && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-1 animate-fade-in">
              <div className="flex items-center justify-between font-extrabold text-[11px] uppercase tracking-wider text-amber-950">
                <span>Indice : {activeWordClue.word}</span>
                <button
                  type="button"
                  onClick={() => setActiveWordClue(null)}
                  className="text-amber-600 hover:text-amber-900 cursor-pointer"
                >
                  ×
                </button>
              </div>
              <p className="text-xs font-medium">{activeWordClue.text}</p>
            </div>
          )}
        </>
      )}
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-6 bg-white rounded-3xl shadow-xl border border-slate-200 space-y-6">
      
      {/* TOP HEADER WITH TITLE, STATS, TIMER & ACTIONS */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">{title}</h2>
          {description && <p className="text-xs sm:text-sm text-slate-500 mt-0.5 font-medium">{description}</p>}
          <div className="flex items-center gap-2 mt-1.5">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-50 text-emerald-800 border border-emerald-200">
              <Sparkles className="w-3 h-3 text-emerald-600" />
              Disposition unique (v.{versionCounter})
            </span>
          </div>
        </div>

        {/* CONTROLS: TIMER, FIRST LETTER CLUE, NEW GRID & EXPORT */}
        <div className="flex flex-wrap items-center gap-2">
          {/* TIMER */}
          <div className="flex items-center gap-1.5 bg-[#FAF7F2] px-3.5 py-1.5 rounded-full border border-amber-200/80 text-xs font-mono font-bold text-slate-800 shadow-2xs">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            <span>{Math.floor(elapsedSeconds / 60)}m {elapsedSeconds % 60}s</span>
          </div>

          {/* OÙ SONT LES MOTS ? (AFFICHER TOUTES LES SOLUTIONS ET LE MOT CACHÉ) */}
          <button
            type="button"
            onClick={() => {
              setShowAllSolutions(!showAllSolutions);
              setShowSolutionsGuideModal(!showSolutionsGuideModal);
            }}
            title="Afficher l'emplacement de tous les mots et du mot caché sur la grille"
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-all shadow-2xs ${
              showAllSolutions
                ? 'bg-purple-600 text-white border border-purple-700 ring-2 ring-purple-300'
                : 'bg-purple-50 hover:bg-purple-100 text-purple-900 border border-purple-200'
            }`}
          >
            <Eye className="w-3.5 h-3.5 text-purple-600" />
            <span>{showAllSolutions ? 'Masquer solutions' : 'Où sont les mots ?'}</span>
          </button>

          {/* INDICE 1ÈRE LETTRE */}
          {showFirstLetterClueEnabled && !isFinished && (
            <button
              type="button"
              onClick={handleShowFirstLetterClue}
              title="Mettre en évidence la première lettre d'un mot non trouvé"
              className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold cursor-pointer transition-colors"
            >
              <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
              <span>Indice 1ère lettre</span>
            </button>
          )}

          {/* NOUVELLE GRILLE (RANDOMIZED RE-GENERATION) */}
          <button
            type="button"
            onClick={initGrid}
            title="Générer une nouvelle version avec les mots placés ailleurs"
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer transition-colors shadow-2xs"
          >
            <RefreshCw className="w-3.5 h-3.5 text-emerald-600" />
            <span>Nouvelle version</span>
          </button>

          {/* EXPORT BUTTON */}
          <button
            type="button"
            onClick={handleExportPNG}
            disabled={isExporting}
            title="Télécharger l'image de la grille"
            className="p-1.5 rounded-full border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer transition-colors shadow-2xs disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
          </button>

          {/* PRINT BUTTON */}
          <button
            type="button"
            onClick={handlePrint}
            title="Imprimer"
            className="p-1.5 rounded-full border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer transition-colors shadow-2xs"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* COMPREHENSIVE SOLUTIONS GUIDE DRAWER (EXACT ANSWER LOCATIONS) */}
      {showSolutionsGuideModal && (
        <div className="p-5 bg-gradient-to-br from-purple-50/90 via-white to-amber-50/70 rounded-3xl border-2 border-purple-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-purple-200/60 pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-purple-600" />
              <h3 className="font-extrabold text-sm sm:text-base text-purple-950">
                Guide des Solutions & Emplacements des Réponses
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setShowSolutionsGuideModal(false)}
              className="text-xs font-bold text-slate-500 hover:text-slate-800 px-2.5 py-1 bg-white border border-slate-200 rounded-lg cursor-pointer"
            >
              Fermer le guide
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* MOTS À TROUVER */}
            <div className="space-y-2">
              <div className="text-xs font-extrabold uppercase text-slate-800 flex items-center justify-between">
                <span>Mots cachés à trouver ({placedWords.length}) :</span>
                <span className="text-[10px] text-slate-500 font-normal">Départ (Ligne, Colonne)</span>
              </div>
              <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
                {placedWords.map((p, idx) => (
                  <div
                    key={idx}
                    className="p-2 bg-white rounded-xl border border-slate-200 flex items-center justify-between text-xs shadow-2xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: HIGHLIGHT_COLORS[idx % HIGHLIGHT_COLORS.length].bg }} />
                      <span className="font-black text-slate-900">{p.originalWord}</span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-600">
                      L.{p.start.r + 1}, C.{p.start.c + 1} ➔ L.{p.end.r + 1}, C.{p.end.c + 1} ({p.direction})
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* MOT CACHÉ / MOT MYSTÈRE */}
            <div className="space-y-2">
              <div className="text-xs font-extrabold uppercase text-purple-900 flex items-center justify-between">
                <span>Solution cachée : {hiddenWord ? `"${hiddenWord}"` : 'Aucune'}</span>
                <span className="text-[10px] text-purple-700 font-mono font-bold">{hiddenWordCells.length} lettres</span>
              </div>

              {hiddenWord ? (
                <div className="space-y-2">
                  <p className="text-[11px] text-slate-600 leading-tight">
                    Les lettres restantes une fois tous les mots découverts forment le mot <strong>"{hiddenWord}"</strong>. Elles sont réparties aux positions ci-dessous :
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {hiddenWordCells.map((h, i) => (
                      <div
                        key={i}
                        className="p-2 bg-purple-100/80 border border-purple-300 rounded-xl text-center space-y-0.5"
                      >
                        <div className="text-xs font-black text-purple-950">
                          {h.letter} <span className="text-[10px] text-purple-700 font-normal">#{i + 1}</span>
                        </div>
                        <div className="text-[10px] font-mono text-purple-700">
                          L.{h.r + 1}, C.{h.c + 1}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="p-2.5 bg-amber-50 rounded-xl border border-amber-200 text-[11px] text-amber-950">
                    💡 <strong>Cases colorées :</strong> Les {gridData.uselessCells.length} cases sans lettre sont des cases inutiles décoratives, pour mettre en valeur les lettres du mot caché.
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500 italic">Aucun mot caché configuré pour ce jeu.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MOT MYSTÈRE / SOLUTION CACHÉE BANNER */}
      {hiddenWord && (
        <div className={`p-4 sm:p-5 rounded-3xl border transition-all duration-500 ${
          isWordFoundState
            ? 'bg-gradient-to-r from-purple-50 via-pink-50 to-amber-50 border-purple-300 shadow-md'
            : 'bg-[#FAF5FF] border-purple-200 shadow-2xs'
        }`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-purple-600 animate-pulse" />
                <span className="text-xs font-black uppercase tracking-wider text-purple-900">
                  Solution Cachée / Mot Mystère
                </span>
                {isWordFoundState && (
                  <span className="text-[10px] font-black uppercase px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full flex items-center gap-1">
                    <Check className="w-2.5 h-2.5" /> Résolu !
                  </span>
                )}
              </div>
              
              {hiddenWordClue ? (
                <p className="text-xs font-medium text-purple-900">
                  <span className="font-bold">Indice :</span> {hiddenWordClue}
                </p>
              ) : (
                <p className="text-xs text-purple-700/80">
                  Les lettres restantes non utilisées dans l'ordre de lecture forment le mot secret !
                </p>
              )}
            </div>

            {/* HIDDEN WORD LETTER SLOTS */}
            <div className="flex items-center gap-1.5 overflow-x-auto py-1">
              {hiddenWord.split('').map((letter, i) => {
                const isSpace = letter === ' ' || letter === '-';
                if (isSpace) {
                  return <div key={i} className="w-3 h-8 flex items-center justify-center font-bold text-slate-400"> </div>;
                }
                const isDiscovered = isWordFoundState || revealHiddenWord;
                return (
                  <div
                    key={i}
                    className={`w-8 h-9 rounded-xl border flex items-center justify-center font-black text-sm transition-all duration-300 ${
                      isDiscovered
                        ? 'bg-purple-600 text-white border-purple-700 shadow-xs scale-105 animate-bounce'
                        : 'bg-white text-purple-300 border-purple-200 shadow-inner'
                    }`}
                  >
                    {isDiscovered ? letter : '?'}
                  </div>
                );
              })}
            </div>
          </div>

          {/* GUESS FORM IF NOT YET REVEALED */}
          {!isWordFoundState && (
            <form onSubmit={handleGuessHiddenWord} className="mt-3 pt-3 border-t border-purple-100 flex items-center gap-2">
              <input
                type="text"
                value={hiddenWordGuess}
                onChange={e => setHiddenWordGuess(e.target.value.toUpperCase())}
                placeholder="Deviner la solution cachée..."
                className="flex-1 max-w-xs px-3.5 py-1.5 bg-white border border-purple-200 rounded-xl text-xs font-bold uppercase text-purple-950 focus:ring-2 focus:ring-purple-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!hiddenWordGuess.trim()}
                className="px-4 py-1.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl cursor-pointer shadow-xs transition-colors"
              >
                Valider
              </button>
            </form>
          )}
        </div>
      )}

      {/* MAIN PLAYSPACE: GRID + WORD LIST POSITIONING */}
      <div className={`grid gap-6 items-start ${
        definitionsPosition === 'bottom'
          ? 'grid-cols-1'
          : definitionsPosition === 'hidden'
          ? 'grid-cols-1'
          : 'grid-cols-1 lg:grid-cols-12'
      }`}>

        {/* LEFT WORD LIST IF POSITION IS 'LEFT' */}
        {definitionsPosition === 'left' && (
          <div className="lg:col-span-4 order-2 lg:order-1">
            {renderWordList}
          </div>
        )}

        {/* WORD SEARCH GRID CONTAINER */}
        <div 
          ref={gridContainerRef}
          className={`flex flex-col items-center justify-center select-none overflow-x-auto p-3 bg-white rounded-3xl border border-slate-200 shadow-inner ${
            definitionsPosition === 'bottom' || definitionsPosition === 'hidden'
              ? 'w-full'
              : 'lg:col-span-8 order-1 lg:order-2'
          }`}
        >
          <div
            className="grid gap-1 sm:gap-1.5 p-2 bg-[#FBFBFB] rounded-2xl border border-slate-200 shadow-2xs"
            style={{
              gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`
            }}
          >
            {grid.map((row, r) =>
              row.map((letter, c) => {
                if (letter === null) {
                  // MASKED CELL (OUT OF SHAPE)
                  return (
                    <div
                      key={`${r}-${c}`}
                      className="w-7 h-7 sm:w-8 sm:h-8 md:w-9 md:h-9 opacity-0 pointer-events-none"
                    />
                  );
                }

                if (letter === '') {
                  // CASE INUTILE SANS LETTRE (COLORÉE)
                  const styleInfo = EMPTY_CELL_STYLES[emptyCellColor] || EMPTY_CELL_STYLES.amber;
                  return (
                    <div
                      key={`${r}-${c}`}
                      title={`Case inutile décorative (Ligne ${r + 1}, Col ${c + 1})`}
                      className={`w-7 h-7 sm:w-8 sm:h-8 md:w-9 md:h-9 rounded-xl border ${styleInfo.bgClass} ${styleInfo.borderClass} flex items-center justify-center pointer-events-none select-none shadow-2xs`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-black/15" />
                    </div>
                  );
                }

                const key = `${r},${c}`;
                const isSelected = selectedSet.has(key);
                const foundColor = foundCellColorMap.get(key);
                const hiddenWordItem = hiddenWordCells.find(h => h.r === r && h.c === c);
                const isHiddenWordCell = (revealHiddenWord || isWordFoundState || showAllSolutions) && !!hiddenWordItem;
                const isClueHighlighted = highlightedClueCell?.r === r && highlightedClueCell?.c === c;

                // Color for word if solutions revealed
                let solutionWordColor: string | null = null;
                if (showAllSolutions && !foundColor) {
                  const pWord = placedWords.find(p => p.cells.some(cell => cell.r === r && cell.c === c));
                  if (pWord) {
                    const pIdx = placedWords.indexOf(pWord);
                    solutionWordColor = HIGHLIGHT_COLORS[pIdx % HIGHLIGHT_COLORS.length].bg;
                  }
                }

                let cellStyle: React.CSSProperties = {};
                let cellClasses = 'bg-white text-slate-800 border border-slate-200 hover:bg-slate-50 shadow-2xs';

                if (isSelected) {
                  cellClasses = 'bg-emerald-600 text-white scale-95 shadow-md border-emerald-700 font-black';
                } else if (foundColor) {
                  cellStyle = { backgroundColor: foundColor };
                  cellClasses = 'text-slate-950 font-black border-transparent shadow-xs';
                } else if (isHiddenWordCell) {
                  cellClasses = 'bg-white text-sky-950 border-2 border-sky-500 font-black shadow-md scale-105 rounded-full ring-2 ring-sky-200';
                } else if (solutionWordColor) {
                  cellStyle = { backgroundColor: solutionWordColor };
                  cellClasses = 'text-slate-950 font-black border-slate-300 shadow-xs';
                } else if (isClueHighlighted) {
                  cellClasses = 'bg-amber-400 text-amber-950 border-amber-500 font-black ring-4 ring-amber-300 animate-bounce';
                }

                return (
                  <button
                    type="button"
                    key={key}
                    onClick={() => handleCellClick(r, c)}
                    style={cellStyle}
                    className={`w-7 h-7 sm:w-8 sm:h-8 md:w-9 md:h-9 relative flex items-center justify-center font-bold text-xs sm:text-sm md:text-base rounded-xl cursor-pointer transition-all duration-150 ${cellClasses} ${
                      letterCase === 'lower' ? 'lowercase' : 'uppercase'
                    }`}
                  >
                    {letter}
                    {isHiddenWordCell && (
                      <span className="absolute -top-1 -right-1 w-3.5 h-3.5 sm:w-4 sm:h-4 bg-sky-600 text-white rounded-full text-[8px] sm:text-[9px] font-black flex items-center justify-center shadow-xs border border-white">
                        {(hiddenWordItem?.index ?? 0) + 1}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>

          <p className="text-[11px] text-slate-400 font-medium mt-3 text-center">
            Cliquez sur la première puis la dernière lettre d'un mot pour le sélectionner d'un coup !
          </p>
        </div>

        {/* RIGHT WORD LIST IF POSITION IS 'RIGHT' (DEFAULT) */}
        {definitionsPosition === 'right' && (
          <div className="lg:col-span-4 order-2">
            {renderWordList}
          </div>
        )}

        {/* BOTTOM WORD LIST IF POSITION IS 'BOTTOM' */}
        {definitionsPosition === 'bottom' && (
          <div className="w-full">
            {renderWordList}
          </div>
        )}

      </div>

      {/* WINNING CELEBRATION BOX */}
      {isFinished && (
        <div className="p-6 bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-50 border-2 border-emerald-300 rounded-3xl text-center space-y-3 shadow-lg animate-fade-in">
          <div className="w-14 h-14 mx-auto rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-md animate-bounce">
            <Trophy className="w-8 h-8" />
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-emerald-950">
            Mots Mêlés complétés avec succès !
          </h3>
          <p className="text-sm font-medium text-emerald-800 max-w-md mx-auto">
            {hiddenWord ? (
              <>
                Bravo ! Vous avez trouvé tous les mots de la grille et résolu la solution cachée{' '}
                <span className="font-extrabold text-purple-700 underline decoration-wavy">
                  {hiddenWord}
                </span>{' '}
                en {Math.floor(elapsedSeconds / 60)}m {elapsedSeconds % 60}s !
              </>
            ) : (
              <>
                Félicitations ! Vous avez déniché tous les mots de la grille en {Math.floor(elapsedSeconds / 60)}m {elapsedSeconds % 60}s.
              </>
            )}
          </p>
          <div className="pt-2 flex justify-center gap-3">
            <button
              type="button"
              onClick={initGrid}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Rejouer avec une autre disposition</span>
            </button>
          </div>
        </div>
      )}

      {/* IMAGE ZOOM LIGHTBOX MODAL */}
      {zoomedImage && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setZoomedImage(null)}
        >
          <div
            className="relative max-w-2xl max-h-[90vh] bg-white p-3 rounded-2xl shadow-2xl overflow-hidden flex flex-col items-center"
            onClick={e => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomedImage(null)}
              className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/60 hover:bg-black text-white flex items-center justify-center cursor-pointer z-10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={zoomedImage}
              alt="Indice visuel agrandi"
              className="max-h-[80vh] w-auto max-w-full rounded-xl object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>
      )}

    </div>
  );
};
