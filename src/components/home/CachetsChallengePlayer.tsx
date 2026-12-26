import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Compass,
  Delete,
  ExternalLink,
  HelpCircle,
  RotateCcw,
  Sparkles,
  Stamp,
} from 'lucide-react';
import type { PostChristmasDayItem } from '../../types';
import {
  areWordGridCellsContiguous,
  findMatchingWordGridWord,
  getGridCoordinateLabel,
  normalizeWordOrPhrase,
  validateChallengeAnswer,
} from '../../utils/cachetsChallengeUtils';

interface CachetsChallengePlayerProps {
  dayItem: PostChristmasDayItem;
  isSolved: boolean;
  hintVisible: boolean;
  todayParisDateKey: string;
  initialDraft?: unknown;
  onUseHint: (day: number) => void;
  onDraftChange?: (day: number, draft: unknown) => void;
  onSolved: (day: number, stampId: string, finalAnswer: unknown) => void;
  onNavigateCta?: (url: string) => void;
}

export const CachetsChallengePlayer: React.FC<CachetsChallengePlayerProps> = ({
  dayItem,
  isSolved,
  hintVisible,
  todayParisDateKey,
  initialDraft,
  onUseHint,
  onDraftChange,
  onSolved,
  onNavigateCta,
}) => {
  const challenge = dayItem.challenge;
  const stamp = dayItem.stamp;

  // Answer states for each challenge type
  const [orderIds, setOrderIds] = useState<string[]>(() => {
    if (challenge?.type === 'order') {
      if (
        Array.isArray(initialDraft) &&
        initialDraft.length === challenge.items.length
      ) {
        return initialDraft.map(String);
      }
      return challenge.items.map((it) => it.id);
    }
    return [];
  });
  const [draggedOrderId, setDraggedOrderId] = useState<string | null>(null);

  const [textInput, setTextInput] = useState<string>(() =>
    typeof initialDraft === 'string' ? initialDraft : ''
  );

  const [numberInput, setNumberInput] = useState<string>(() =>
    typeof initialDraft === 'string' || typeof initialDraft === 'number'
      ? String(initialDraft)
      : ''
  );

  const [matchingMap, setMatchingMap] = useState<Record<string, string>>(() =>
    initialDraft && typeof initialDraft === 'object' && !Array.isArray(initialDraft)
      ? { ...(initialDraft as Record<string, string>) }
      : {}
  );

  // word_grid: found word strings (uppercase) + currently selected [row,col] cells (1-indexed)
  const [foundWords, setFoundWords] = useState<string[]>(() => {
    if (challenge?.type !== 'word_grid') return [];
    if (isSolved) {
      return challenge.words.map((w) => normalizeWordOrPhrase(w.answer));
    }
    return Array.isArray(initialDraft)
      ? initialDraft.map((w) => normalizeWordOrPhrase(String(w)))
      : [];
  });
  const [wordPath, setWordPath] = useState<[number, number][]>([]);
  const isSlidingRef = useRef(false);

  const [multiSelected, setMultiSelected] = useState<string[]>(() => {
    if (challenge?.type !== 'multi_select') return [];
    if (isSolved) return [...challenge.answer];
    return Array.isArray(initialDraft) ? initialDraft.map(String) : [];
  });

  const [gridSelected, setGridSelected] = useState<string[]>(() => {
    if (challenge?.type !== 'grid_select') return [];
    if (isSolved) return [...challenge.answer];
    return Array.isArray(initialDraft) ? initialDraft.map(String) : [];
  });

  const [choiceId, setChoiceId] = useState<string>(() => {
    if (challenge?.type !== 'choice') return '';
    if (isSolved) return challenge.answer;
    return typeof initialDraft === 'string' ? initialDraft : '';
  });

  const [sudokuGrid, setSudokuGrid] = useState<number[][]>(() => {
    if (challenge?.type !== 'sudoku') return [];
    if (isSolved) {
      return challenge.answer.map((row) => [...row]);
    }
    if (
      Array.isArray(initialDraft) &&
      initialDraft.length === challenge.grid.length
    ) {
      return initialDraft.map((row: any, r: number) =>
        challenge.grid[r].map((clue, c) =>
          clue !== 0 ? clue : Number(row?.[c]) || 0
        )
      );
    }
    return challenge.grid.map((row) => [...row]);
  });
  const [activeSudokuCell, setActiveSudokuCell] = useState<[number, number] | null>(
    () => {
      if (challenge?.type !== 'sudoku' || isSolved) return null;
      for (let r = 0; r < challenge.grid.length; r += 1) {
        for (let c = 0; c < challenge.grid[r].length; c += 1) {
          if (challenge.grid[r][c] === 0) return [r, c];
        }
      }
      return null;
    }
  );

  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [wordFlashMsg, setWordFlashMsg] = useState<string | null>(null);

  // Sync when switching day or when isSolved toggles (e.g. reset)
  useEffect(() => {
    setFeedbackError(null);
    setWordFlashMsg(null);
    setWordPath([]);
    if (!challenge) return;

    if (challenge.type === 'order') {
      if (isSolved) {
        setOrderIds([...challenge.answer]);
      } else if (
        Array.isArray(initialDraft) &&
        initialDraft.length === challenge.items.length
      ) {
        setOrderIds(initialDraft.map(String));
      } else {
        setOrderIds(challenge.items.map((it) => it.id));
      }
    } else if (challenge.type === 'text') {
      setTextInput(
        isSolved
          ? challenge.acceptedAnswers[0] || ''
          : typeof initialDraft === 'string'
          ? initialDraft
          : ''
      );
    } else if (challenge.type === 'number') {
      setNumberInput(
        isSolved
          ? String(challenge.answer)
          : typeof initialDraft === 'string' || typeof initialDraft === 'number'
          ? String(initialDraft)
          : ''
      );
    } else if (challenge.type === 'matching') {
      setMatchingMap(
        isSolved
          ? { ...challenge.answer }
          : initialDraft &&
            typeof initialDraft === 'object' &&
            !Array.isArray(initialDraft)
          ? { ...(initialDraft as Record<string, string>) }
          : {}
      );
    } else if (challenge.type === 'word_grid') {
      setFoundWords(
        isSolved
          ? challenge.words.map((w) => normalizeWordOrPhrase(w.answer))
          : Array.isArray(initialDraft)
          ? initialDraft.map((w) => normalizeWordOrPhrase(String(w)))
          : []
      );
    } else if (challenge.type === 'multi_select') {
      setMultiSelected(
        isSolved
          ? [...challenge.answer]
          : Array.isArray(initialDraft)
          ? initialDraft.map(String)
          : []
      );
    } else if (challenge.type === 'grid_select') {
      setGridSelected(
        isSolved
          ? [...challenge.answer]
          : Array.isArray(initialDraft)
          ? initialDraft.map(String)
          : []
      );
    } else if (challenge.type === 'choice') {
      setChoiceId(
        isSolved
          ? challenge.answer
          : typeof initialDraft === 'string'
          ? initialDraft
          : ''
      );
    } else if (challenge.type === 'sudoku') {
      setSudokuGrid(
        isSolved
          ? challenge.answer.map((row) => [...row])
          : Array.isArray(initialDraft) &&
            initialDraft.length === challenge.grid.length
          ? initialDraft.map((row: any, r: number) =>
              challenge.grid[r].map((clue, c) =>
                clue !== 0 ? clue : Number(row?.[c]) || 0
              )
            )
          : challenge.grid.map((row) => [...row])
      );
      if (!isSolved) {
        let firstEmpty: [number, number] | null = null;
        for (let r = 0; r < challenge.grid.length && !firstEmpty; r += 1) {
          for (let c = 0; c < challenge.grid[r].length; c += 1) {
            if (challenge.grid[r][c] === 0) {
              firstEmpty = [r, c];
              break;
            }
          }
        }
        setActiveSudokuCell(firstEmpty);
      } else {
        setActiveSudokuCell(null);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dayItem.day, isSolved]);

  // Day 5 Club Sticky CTA visibility rule: hide after Dec 31 if targeting /mailclub
  const showCtaAfterSuccess = useMemo(() => {
    if (!isSolved) return false;
    const url = (dayItem.ctaUrl || '').trim();
    const label = (dayItem.ctaLabel || '').trim();
    if (!url || !label) return false;
    if (url.toLowerCase().includes('/mailclub') && todayParisDateKey > '2026-12-31') {
      return false;
    }
    return /^(?:\/|https?:\/\/)/i.test(url);
  }, [isSolved, dayItem.ctaUrl, dayItem.ctaLabel, todayParisDateKey]);

  const currentAnswerPayload = (): unknown => {
    if (!challenge) return null;
    switch (challenge.type) {
      case 'order':
        return orderIds;
      case 'text':
        return textInput;
      case 'number':
        return numberInput;
      case 'matching':
        return matchingMap;
      case 'word_grid':
        return foundWords;
      case 'multi_select':
        return multiSelected;
      case 'grid_select':
        return gridSelected;
      case 'choice':
        return choiceId;
      case 'sudoku':
        return sudokuGrid;
    }
  };

  const handleVerify = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!challenge || isSolved) return;
    const payload = currentAnswerPayload();
    const result = validateChallengeAnswer(challenge, payload);
    if (result.correct) {
      setFeedbackError(null);
      onSolved(dayItem.day, stamp?.id || `cachet-${String(dayItem.day).padStart(2, '0')}`, payload);
    } else {
      setFeedbackError(
        result.feedback || 'Ce n’est pas encore la bonne réponse. Réessaie !'
      );
    }
  };

  // Word-grid helpers
  const wordGridCellStates = useMemo(() => {
    const foundCellSet = new Set<string>();
    const activeCellSet = new Set<string>();
    if (challenge?.type === 'word_grid') {
      const foundNormSet = new Set(foundWords.map(normalizeWordOrPhrase));
      challenge.words.forEach((w) => {
        if (foundNormSet.has(normalizeWordOrPhrase(w.answer))) {
          w.cells.forEach(([r, c]) => foundCellSet.add(`${r},${c}`));
        }
      });
    }
    wordPath.forEach(([r, c]) => activeCellSet.add(`${r},${c}`));
    return { foundCellSet, activeCellSet };
  }, [challenge, foundWords, wordPath]);

  const checkWordPathForMatch = (nextPath: [number, number][]) => {
    if (challenge?.type !== 'word_grid' || isSolved) return;
    const matchedWord = findMatchingWordGridWord(challenge, nextPath);
    if (!matchedWord) return;
    const normWord = normalizeWordOrPhrase(matchedWord);
    const nextFound = foundWords.includes(normWord)
      ? foundWords
      : [...foundWords, normWord];
    setFoundWords(nextFound);
    setWordPath([]);
    setFeedbackError(null);
    setWordFlashMsg(`Mot trouvé !`);
    window.setTimeout(() => setWordFlashMsg(null), 1600);
    onDraftChange?.(dayItem.day, nextFound);

    if (
      challenge.words.every((w) =>
        nextFound.includes(normalizeWordOrPhrase(w.answer))
      )
    ) {
      onSolved(
        dayItem.day,
        stamp?.id || `cachet-${String(dayItem.day).padStart(2, '0')}`,
        nextFound
      );
    }
  };

  const handleWordCellTap = (r: number, c: number) => {
    if (challenge?.type !== 'word_grid' || isSolved) return;
    setFeedbackError(null);
    if (wordPath.length === 0) {
      const next: [number, number][] = [[r, c]];
      setWordPath(next);
      checkWordPathForMatch(next);
      return;
    }

    const last = wordPath[wordPath.length - 1];
    // Clicking the last cell cancels selection step
    if (last[0] === r && last[1] === c) {
      setWordPath(wordPath.slice(0, -1));
      return;
    }
    // Clicking previous cell backtracks
    if (wordPath.length >= 2) {
      const prev = wordPath[wordPath.length - 2];
      if (prev[0] === r && prev[1] === c) {
        setWordPath(wordPath.slice(0, -1));
        return;
      }
    }

    const alreadyInPath = wordPath.some(([pr, pc]) => pr === r && pc === c);
    if (!alreadyInPath && areWordGridCellsContiguous(last, [r, c])) {
      const next: [number, number][] = [...wordPath, [r, c]];
      setWordPath(next);
      checkWordPathForMatch(next);
    } else {
      const next: [number, number][] = [[r, c]];
      setWordPath(next);
      checkWordPathForMatch(next);
    }
  };

  const handleWordPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isSlidingRef.current || challenge?.type !== 'word_grid' || isSolved) return;
    const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
    const cellAttr = el?.closest?.('[data-word-cell]')?.getAttribute('data-word-cell');
    if (!cellAttr) return;
    const [r, c] = cellAttr.split(',').map(Number);
    if (!Number.isInteger(r) || !Number.isInteger(c)) return;

    setWordPath((prev) => {
      if (prev.length === 0) return [[r, c]];
      const last = prev[prev.length - 1];
      if (last[0] === r && last[1] === c) return prev;
      if (prev.some(([pr, pc]) => pr === r && pc === c)) return prev;
      if (!areWordGridCellsContiguous(last, [r, c])) return prev;
      const next: [number, number][] = [...prev, [r, c]];
      queueMicrotask(() => checkWordPathForMatch(next));
      return next;
    });
  };

  // Sudoku digit update + keyboard navigation
  const setSudokuCellValue = (r: number, c: number, val: number) => {
    if (challenge?.type !== 'sudoku' || isSolved) return;
    if (challenge.grid[r][c] !== 0) return;
    setFeedbackError(null);
    const next = sudokuGrid.map((row, ri) =>
      ri === r ? row.map((cell, ci) => (ci === c ? val : cell)) : [...row]
    );
    setSudokuGrid(next);
    onDraftChange?.(dayItem.day, next);
  };

  useEffect(() => {
    if (challenge?.type !== 'sudoku' || isSolved || !activeSudokuCell) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const targetTag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (targetTag === 'input' || targetTag === 'textarea' || targetTag === 'select') {
        return;
      }
      const [r, c] = activeSudokuCell;
      if (/^[1-4]$/.test(e.key)) {
        e.preventDefault();
        setSudokuCellValue(r, c, Number(e.key));
      } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        e.preventDefault();
        setSudokuCellValue(r, c, 0);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveSudokuCell([(r + 3) % 4, c]);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveSudokuCell([(r + 1) % 4, c]);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setActiveSudokuCell([r, (c + 3) % 4]);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setActiveSudokuCell([r, (c + 1) % 4]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challenge?.type, isSolved, activeSudokuCell, sudokuGrid]);

  if (!challenge) {
    return (
      <div className="p-4 rounded-2xl bg-[#FAF6EE]/80 border border-[#E5DDD0]">
        <p className="text-sm text-[#37322D] leading-relaxed whitespace-pre-line">
          {dayItem.message}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* 1. Narrative intro message */}
      <div className="p-4 rounded-2xl bg-[#FAF6EE]/85 border border-[#E5DDD0]">
        <p className="text-sm sm:text-[15px] text-[#37322D] leading-relaxed whitespace-pre-line">
          {dayItem.message}
        </p>
      </div>

      {/* 2. Challenge prompt & clues */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#FFFFFF] border border-[#D4E0DC] space-y-3.5 shadow-2xs">
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#21463A]">
            Épreuve du jour
          </p>
          <p className="text-sm sm:text-[15px] font-semibold text-[#1E1B18] leading-snug">
            {challenge.prompt}
          </p>
        </div>

        {'display' in challenge && challenge.display && (
          <div className="p-3.5 rounded-xl bg-[#EEF6F3] border border-[#D4E0DC] text-center">
            <p className="font-mono text-base sm:text-lg font-bold tracking-widest text-[#21463A] whitespace-pre-line">
              {challenge.display}
            </p>
          </div>
        )}

        {'clues' in challenge &&
          Array.isArray(challenge.clues) &&
          challenge.clues.length > 0 && (
            <ul className="space-y-1.5 pl-4 list-disc text-xs sm:text-[13px] text-[#4E463E] bg-[#FAF8F4] p-3.5 rounded-xl border border-[#EFEAE1]">
              {challenge.clues.map((clue, idx) => (
                <li key={idx} className="leading-relaxed">
                  {clue}
                </li>
              ))}
            </ul>
          )}

        {/* 3. Challenge-specific interactive controls */}
        <form onSubmit={handleVerify} className="space-y-4">
          {/* TYPE: ORDER */}
          {challenge.type === 'order' && (
            <div className="space-y-2">
              {orderIds.map((id, idx) => {
                const item = challenge.items.find((it) => it.id === id);
                if (!item) return null;
                return (
                  <div
                    key={id}
                    draggable={!isSolved}
                    onDragStart={() => setDraggedOrderId(id)}
                    onDragOver={(e) => {
                      if (!isSolved) e.preventDefault();
                    }}
                    onDrop={() => {
                      if (isSolved || !draggedOrderId || draggedOrderId === id) return;
                      const fromIdx = orderIds.indexOf(draggedOrderId);
                      const toIdx = idx;
                      if (fromIdx < 0) return;
                      const next = [...orderIds];
                      const [moved] = next.splice(fromIdx, 1);
                      next.splice(toIdx, 0, moved);
                      setOrderIds(next);
                      setDraggedOrderId(null);
                      setFeedbackError(null);
                      onDraftChange?.(dayItem.day, next);
                    }}
                    className={`flex items-center justify-between gap-2 p-2.5 sm:p-3 rounded-xl border transition-colors ${
                      isSolved
                        ? 'bg-[#FFFDF4] border-[#C99A3B]/60'
                        : 'bg-[#FAF8F5] border-[#D6CEC2] hover:border-[#21463A]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-7 h-7 rounded-full bg-[#21463A] text-white text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                        {idx + 1}
                      </span>
                      <span className="text-sm font-semibold text-[#1E1B18] truncate">
                        {item.label}
                      </span>
                    </div>
                    {!isSolved && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => {
                            if (idx === 0) return;
                            const next = [...orderIds];
                            [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                            setOrderIds(next);
                            setFeedbackError(null);
                            onDraftChange?.(dayItem.day, next);
                          }}
                          className="min-w-[44px] min-h-[44px] rounded-xl border border-[#D4E0DC] bg-white hover:bg-[#EEF6F3] disabled:opacity-35 text-[#21463A] flex items-center justify-center cursor-pointer"
                          aria-label={`Monter ${item.label}`}
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === orderIds.length - 1}
                          onClick={() => {
                            if (idx >= orderIds.length - 1) return;
                            const next = [...orderIds];
                            [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                            setOrderIds(next);
                            setFeedbackError(null);
                            onDraftChange?.(dayItem.day, next);
                          }}
                          className="min-w-[44px] min-h-[44px] rounded-xl border border-[#D4E0DC] bg-white hover:bg-[#EEF6F3] disabled:opacity-35 text-[#21463A] flex items-center justify-center cursor-pointer"
                          aria-label={`Descendre ${item.label}`}
                        >
                          <ArrowDown className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* TYPE: TEXT */}
          {challenge.type === 'text' && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#5C534A]">
                {challenge.format === 'digits'
                  ? `Code à ${challenge.length || ''} chiffres :`
                  : 'Ta réponse :'}
              </label>
              <input
                type="text"
                inputMode={challenge.format === 'digits' ? 'numeric' : 'text'}
                maxLength={
                  challenge.format === 'digits' && challenge.length
                    ? challenge.length
                    : 64
                }
                disabled={isSolved}
                value={textInput}
                onChange={(e) => {
                  const val =
                    challenge.format === 'digits'
                      ? e.target.value.replace(/\D/g, '')
                      : e.target.value;
                  setTextInput(val);
                  setFeedbackError(null);
                  onDraftChange?.(dayItem.day, val);
                }}
                placeholder={
                  challenge.format === 'digits'
                    ? '0'.repeat(challenge.length || 4).replace(/0/g, '•')
                    : 'Écris ta réponse ici…'
                }
                className={`w-full min-h-[46px] px-4 py-2.5 rounded-xl border text-base font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-[#21463A] ${
                  challenge.format === 'digits'
                    ? 'font-mono tracking-[0.35em] text-center text-lg'
                    : ''
                } ${
                  isSolved
                    ? 'border-[#C99A3B] bg-[#FFFDF4] text-[#7A5208]'
                    : 'border-[#D6CEC2] text-[#1E1B18]'
                }`}
              />
            </div>
          )}

          {/* TYPE: NUMBER */}
          {challenge.type === 'number' && (
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="text"
                inputMode="numeric"
                disabled={isSolved}
                value={numberInput}
                onChange={(e) => {
                  const clean = e.target.value.replace(/[^\d-]/g, '');
                  setNumberInput(clean);
                  setFeedbackError(null);
                  onDraftChange?.(dayItem.day, clean);
                }}
                placeholder="Nombre"
                className={`w-36 min-h-[46px] px-4 py-2.5 rounded-xl border text-base font-bold text-center tabular-nums bg-white focus:outline-none focus:ring-2 focus:ring-[#21463A] ${
                  isSolved
                    ? 'border-[#C99A3B] bg-[#FFFDF4] text-[#7A5208]'
                    : 'border-[#D6CEC2] text-[#1E1B18]'
                }`}
              />
              {challenge.unit && (
                <span className="text-sm font-semibold text-[#37322D]">
                  {challenge.unit}
                </span>
              )}
            </div>
          )}

          {/* TYPE: MATCHING */}
          {challenge.type === 'matching' && (
            <div className="space-y-2.5">
              {challenge.items.map((item) => {
                const selectedOptId = matchingMap[item.id] || '';
                const usedByOthers = new Set(
                  Object.entries(matchingMap)
                    .filter(([k, v]) => k !== item.id && Boolean(v))
                    .map(([, v]) => v)
                );
                return (
                  <div
                    key={item.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-[#FAF8F5] border border-[#E5DDD0]"
                  >
                    <span className="text-sm font-semibold text-[#1E1B18]">
                      {item.label}
                    </span>
                    <select
                      disabled={isSolved}
                      value={selectedOptId}
                      onChange={(e) => {
                        const next = { ...matchingMap, [item.id]: e.target.value };
                        setMatchingMap(next);
                        setFeedbackError(null);
                        onDraftChange?.(dayItem.day, next);
                      }}
                      className="min-h-[44px] sm:w-56 px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-sm font-medium text-[#1E1B18] focus:outline-none focus:ring-2 focus:ring-[#21463A]"
                    >
                      <option value="">— Choisir un lieu —</option>
                      {challenge.options.map((opt) => (
                        <option
                          key={opt.id}
                          value={opt.id}
                          disabled={usedByOthers.has(opt.id)}
                        >
                          {opt.label}
                          {usedByOthers.has(opt.id) ? ' (déjà choisi)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
          )}

          {/* TYPE: WORD GRID */}
          {challenge.type === 'word_grid' && (
            <div className="space-y-3.5">
              {/* Definitions — NEVER reveal words[].answer before found */}
              <div className="space-y-1.5 bg-[#FAF8F4] p-3.5 rounded-xl border border-[#EFEAE1]">
                <p className="text-[11px] font-bold text-[#21463A] uppercase tracking-wider">
                  Définitions ({foundWords.length} / {challenge.words.length} mots trouvés)
                </p>
                <ul className="space-y-1.5 text-xs sm:text-[13px] text-[#37322D]">
                  {challenge.definitions.map((def, idx) => {
                    const targetWord = challenge.words[idx];
                    const targetFound =
                      targetWord &&
                      foundWords.includes(normalizeWordOrPhrase(targetWord.answer));
                    return (
                      <li
                        key={idx}
                        className={`flex items-start gap-2 ${
                          targetFound ? 'text-[#21463A] font-semibold' : ''
                        }`}
                      >
                        <span
                          className={`mt-0.5 w-4 h-4 rounded-full flex items-center justify-center shrink-0 text-[10px] font-bold ${
                            targetFound
                              ? 'bg-[#C99A3B] text-white'
                              : 'bg-[#E5DDD0] text-[#5C534A]'
                          }`}
                        >
                          {targetFound ? <Check className="w-2.5 h-2.5" /> : idx + 1}
                        </span>
                        <span>
                          {def}
                          {targetFound && (
                            <span className="ml-2 font-mono font-bold text-[#9C6F16]">
                              ({targetWord.answer})
                            </span>
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* Touch-friendly 6x6 Letter Grid (tap OR pointer slide) */}
              <div className="flex flex-col items-center gap-2">
                <div
                  className="inline-grid gap-1.5 p-2.5 rounded-2xl bg-[#EEF6F3] border border-[#D4E0DC] touch-none select-none"
                  style={{
                    gridTemplateColumns: `repeat(${challenge.grid[0]?.length || 6}, minmax(42px, 1fr))`,
                  }}
                  onPointerMove={handleWordPointerMove}
                  onPointerUp={() => {
                    isSlidingRef.current = false;
                  }}
                  onPointerCancel={() => {
                    isSlidingRef.current = false;
                  }}
                  onPointerLeave={() => {
                    isSlidingRef.current = false;
                  }}
                >
                  {challenge.grid.map((row, rIdx) =>
                    row.map((letter, cIdx) => {
                      const r = rIdx + 1;
                      const c = cIdx + 1;
                      const key = `${r},${c}`;
                      const isCellFound = wordGridCellStates.foundCellSet.has(key);
                      const isCellActive = wordGridCellStates.activeCellSet.has(key);

                      return (
                        <button
                          key={key}
                          type="button"
                          data-word-cell={key}
                          disabled={isSolved}
                          onPointerDown={() => {
                            if (!isSolved) {
                              isSlidingRef.current = true;
                            }
                          }}
                          onClick={() => handleWordCellTap(r, c)}
                          className={`w-11 h-11 sm:w-12 sm:h-12 rounded-xl font-editorial font-bold text-base sm:text-lg flex items-center justify-center transition-all cursor-pointer select-none ${
                            isCellActive
                              ? 'bg-[#21463A] text-white scale-105 shadow-sm'
                              : isCellFound
                              ? 'bg-[#FFF3CC] text-[#7A5208] border-2 border-[#C99A3B]'
                              : 'bg-white text-[#1E1B18] border border-[#D4E0DC] hover:border-[#21463A]'
                          }`}
                        >
                          {letter}
                        </button>
                      );
                    })
                  )}
                </div>

                {!isSolved && (
                  <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-[#5C534A]">
                    <span>
                      Touche les lettres dans l’ordre ou glisse ton doigt sur un mot.
                    </span>
                    {wordPath.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setWordPath([])}
                        className="px-2.5 py-1 rounded-lg border border-[#D6CEC2] bg-white hover:bg-[#FAF7F2] text-[#21463A] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Effacer la sélection</span>
                      </button>
                    )}
                  </div>
                )}

                {wordFlashMsg && (
                  <p className="text-xs font-bold text-[#21463A] animate-pulse">
                    {wordFlashMsg}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* TYPE: MULTI SELECT */}
          {challenge.type === 'multi_select' && (
            <div className="space-y-3">
              {(() => {
                const selectedSet = new Set(multiSelected);
                const hasWeights = challenge.options.some(
                  (o) => typeof o.weight === 'number'
                );
                const totalWeight = challenge.options.reduce(
                  (sum, o) =>
                    selectedSet.has(o.id) ? sum + (Number(o.weight) || 0) : sum,
                  0
                );
                return (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-[#EEF6F3] border border-[#D4E0DC] text-xs font-semibold text-[#21463A] tabular-nums">
                      <span>
                        Sélection : {multiSelected.length} / {challenge.requiredCount}
                      </span>
                      {hasWeights && (
                        <span>
                          Poids total : <strong>{totalWeight} g</strong>
                          {typeof challenge.targetWeight === 'number'
                            ? ` / ${challenge.targetWeight} g`
                            : ''}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {challenge.options.map((opt) => {
                        const active = selectedSet.has(opt.id);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={isSolved}
                            onClick={() => {
                              setFeedbackError(null);
                              let next: string[];
                              if (active) {
                                next = multiSelected.filter((id) => id !== opt.id);
                              } else if (multiSelected.length < challenge.requiredCount) {
                                next = [...multiSelected, opt.id];
                              } else {
                                next = [...multiSelected.slice(1), opt.id];
                              }
                              setMultiSelected(next);
                              onDraftChange?.(dayItem.day, next);
                            }}
                            className={`min-h-[46px] px-3.5 py-2.5 rounded-xl border text-left text-sm font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#21463A] border-[#21463A] text-white shadow-2xs'
                                : 'bg-white border-[#D6CEC2] text-[#1E1B18] hover:border-[#21463A]'
                            }`}
                          >
                            <span>{opt.label}</span>
                            {active && <Check className="w-4 h-4 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </>
                );
              })()}
            </div>
          )}

          {/* TYPE: GRID SELECT */}
          {challenge.type === 'grid_select' && (
            <div className="space-y-3">
              <div className="overflow-x-auto pb-1">
                <table className="mx-auto border-collapse select-none">
                  <thead>
                    <tr>
                      <th className="w-8 h-8" aria-hidden="true" />
                      {challenge.columnLabels.map((colLbl) => (
                        <th
                          key={colLbl}
                          className="pb-1.5 px-1 text-center text-xs font-bold text-[#21463A]"
                        >
                          {colLbl}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {challenge.grid.map((row, rIdx) => (
                      <tr key={challenge.rowLabels[rIdx] || rIdx}>
                        <th className="pr-2 text-xs font-bold text-[#21463A] text-right">
                          {challenge.rowLabels[rIdx]}
                        </th>
                        {row.map((cellContent, cIdx) => {
                          const coord = getGridCoordinateLabel(
                            rIdx,
                            cIdx,
                            challenge.rowLabels,
                            challenge.columnLabels,
                            challenge.coordinateFormat
                          );
                          const isStart = challenge.start === coord;
                          const isSelected = gridSelected.includes(coord);
                          return (
                            <td key={coord} className="p-1">
                              <button
                                type="button"
                                disabled={isSolved}
                                onClick={() => {
                                  setFeedbackError(null);
                                  let next: string[];
                                  if (challenge.requiredCount === 1) {
                                    next = isSelected ? [] : [coord];
                                  } else if (isSelected) {
                                    next = gridSelected.filter((c) => c !== coord);
                                  } else if (
                                    gridSelected.length < challenge.requiredCount
                                  ) {
                                    next = [...gridSelected, coord];
                                  } else {
                                    next = [...gridSelected.slice(1), coord];
                                  }
                                  setGridSelected(next);
                                  onDraftChange?.(dayItem.day, next);
                                }}
                                aria-label={`Case ${coord}${isStart ? ' (Départ)' : ''}`}
                                className={`min-w-[52px] min-h-[52px] sm:min-w-[64px] sm:min-h-[56px] px-1.5 py-1 rounded-xl border text-center flex flex-col items-center justify-center transition-all cursor-pointer ${
                                  isSelected
                                    ? 'bg-[#21463A] border-[#21463A] text-white shadow-sm'
                                    : isStart
                                    ? 'bg-[#FFF6DD] border-2 border-[#C99A3B] text-[#7A5208]'
                                    : 'bg-white border-[#D6CEC2] hover:border-[#21463A] text-[#1E1B18]'
                                }`}
                              >
                                {cellContent ? (
                                  <span
                                    className={`text-xs sm:text-sm font-bold leading-tight whitespace-nowrap ${
                                      isStart && !isSelected
                                        ? 'text-[11px] uppercase tracking-wide'
                                        : ''
                                    }`}
                                  >
                                    {cellContent}
                                  </span>
                                ) : (
                                  <span className="text-[11px] font-mono opacity-65">
                                    {coord}
                                  </span>
                                )}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C534A]">
                <span>
                  {gridSelected.length > 0
                    ? `Sélection : ${gridSelected.join(', ')}`
                    : `Sélectionne ${challenge.requiredCount} case${
                        challenge.requiredCount > 1 ? 's' : ''
                      }`}
                </span>
                {challenge.start && (
                  <span className="inline-flex items-center gap-1 text-[#7A5208] font-semibold">
                    <Compass className="w-3.5 h-3.5 text-[#C99A3B]" />
                    <span>Départ : {challenge.start}</span>
                  </span>
                )}
              </div>
            </div>
          )}

          {/* TYPE: CHOICE (optional fictional edges mini-table) */}
          {challenge.type === 'choice' && (
            <div className="space-y-3">
              {Array.isArray(challenge.edges) && challenge.edges.length > 0 && (
                <div className="rounded-xl border border-[#D4E0DC] bg-[#F6FAF8] overflow-hidden">
                  <div className="px-3.5 py-2 bg-[#EEF6F3] border-b border-[#D4E0DC] flex flex-wrap items-center justify-between gap-1">
                    <span className="text-[11px] font-bold text-[#21463A]">
                      Liaisons du trajet (schéma fictif)
                    </span>
                    {challenge.edgesBidirectional && (
                      <span className="text-[10px] font-medium text-[#5C534A]">
                        Dans les deux sens
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-[#D4E0DC]">
                    {challenge.edges.map((edge, idx) => (
                      <div
                        key={idx}
                        className="bg-white px-3 py-1.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="font-medium text-[#1E1B18]">
                          {edge.from} {challenge.edgesBidirectional ? '↔' : '→'} {edge.to}
                        </span>
                        <span className="font-bold text-[#21463A] tabular-nums">
                          {edge.minutes} min
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                {challenge.options.map((opt) => {
                  const active = choiceId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={isSolved}
                      onClick={() => {
                        setChoiceId(opt.id);
                        setFeedbackError(null);
                        onDraftChange?.(dayItem.day, opt.id);
                      }}
                      className={`w-full min-h-[46px] px-4 py-2.5 rounded-xl border text-left text-sm font-semibold flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#21463A] border-[#21463A] text-white shadow-2xs'
                          : 'bg-white border-[#D6CEC2] text-[#1E1B18] hover:border-[#21463A]'
                      }`}
                    >
                      <span>{opt.label}</span>
                      <span
                        className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          active
                            ? 'border-white bg-white/20'
                            : 'border-[#B6ADA0]'
                        }`}
                      >
                        {active && (
                          <span className="w-2 h-2 rounded-full bg-white" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* TYPE: SUDOKU 4x4 */}
          {challenge.type === 'sudoku' && (
            <div className="flex flex-col items-center gap-3.5">
              <div className="inline-grid grid-cols-4 border-2 border-[#21463A] rounded-xl overflow-hidden bg-white shadow-2xs">
                {sudokuGrid.map((row, r) =>
                  row.map((val, c) => {
                    const isClue = challenge.grid[r][c] !== 0;
                    const isSelected =
                      activeSudokuCell?.[0] === r && activeSudokuCell?.[1] === c;
                    return (
                      <button
                        key={`${r}-${c}`}
                        type="button"
                        disabled={isSolved || isClue}
                        onClick={() => {
                          if (!isSolved && !isClue) {
                            setActiveSudokuCell([r, c]);
                          }
                        }}
                        className={`w-12 h-12 sm:w-14 sm:h-14 text-lg font-bold tabular-nums flex items-center justify-center transition-colors border-[#D6CEC2] ${
                          c === 1
                            ? 'border-r-2 border-r-[#21463A]'
                            : c < 3
                            ? 'border-r'
                            : ''
                        } ${
                          r === 1
                            ? 'border-b-2 border-b-[#21463A]'
                            : r < 3
                            ? 'border-b'
                            : ''
                        } ${
                          isClue
                            ? 'bg-[#EEF6F3] text-[#1E1B18] cursor-default'
                            : isSelected
                            ? 'bg-[#FFF6DD] text-[#21463A] ring-2 ring-inset ring-[#C99A3B] cursor-pointer'
                            : 'bg-white text-[#21463A] hover:bg-[#FAF7F2] cursor-pointer'
                        }`}
                      >
                        {val > 0 ? val : ''}
                      </button>
                    );
                  })
                )}
              </div>

              {!isSolved && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {[1, 2, 3, 4].map((digit) => (
                    <button
                      key={digit}
                      type="button"
                      disabled={!activeSudokuCell}
                      onClick={() => {
                        if (activeSudokuCell) {
                          setSudokuCellValue(
                            activeSudokuCell[0],
                            activeSudokuCell[1],
                            digit
                          );
                        }
                      }}
                      className="min-w-[46px] min-h-[46px] rounded-xl border border-[#21463A]/40 bg-[#FAF6EE] hover:bg-[#21463A] hover:text-white text-[#21463A] font-bold text-base tabular-nums cursor-pointer transition-colors disabled:opacity-40"
                    >
                      {digit}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={!activeSudokuCell}
                    onClick={() => {
                      if (activeSudokuCell) {
                        setSudokuCellValue(
                          activeSudokuCell[0],
                          activeSudokuCell[1],
                          0
                        );
                      }
                    }}
                    className="min-h-[46px] px-3.5 rounded-xl border border-[#D6CEC2] bg-white hover:bg-[#FAF7F2] text-[#5C534A] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                  >
                    <Delete className="w-4 h-4" />
                    <span>Effacer</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Feedback error */}
          {feedbackError && !isSolved && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-[13px] font-semibold text-rose-800">
              {feedbackError}
            </div>
          )}

          {/* Hint + Verify actions (only before solve, hint stays visible after if used) */}
          {!isSolved && (
            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
              {!hintVisible ? (
                <button
                  type="button"
                  onClick={() => onUseHint(dayItem.day)}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D4E0DC] bg-[#FAF6EE] hover:bg-[#EEF6F3] text-[#21463A] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 transition-colors"
                >
                  <HelpCircle className="w-4 h-4 text-[#C99A3B]" />
                  <span>Un indice</span>
                </button>
              ) : (
                <span className="text-[11px] font-semibold text-[#5C534A]">
                  Indice affiché ci-dessous (sans pénalité)
                </span>
              )}

              <button
                type="submit"
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#21463A] hover:bg-[#19362C] text-white text-xs sm:text-sm font-bold cursor-pointer inline-flex items-center gap-2 shadow-xs ml-auto"
              >
                <Check className="w-4 h-4" />
                <span>Vérifier</span>
              </button>
            </div>
          )}
        </form>

        {/* On-demand hint box (shown without spoilers) */}
        {hintVisible && challenge.hint && (
          <div className="p-3.5 rounded-xl bg-[#EEF6F3] border border-[#D4E0DC] space-y-1">
            <p className="text-[11px] font-bold text-[#21463A] inline-flex items-center gap-1.5">
              <HelpCircle className="w-3.5 h-3.5 text-[#C99A3B]" />
              <span>Indice du bureau de poste</span>
            </p>
            <p className="text-xs sm:text-sm text-[#37322D] leading-relaxed">
              {challenge.hint}
            </p>
          </div>
        )}
      </div>

      {/* 4. Solved Stamp + Explanation card (ONLY rendered after solve!) */}
      {isSolved && (
        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#FFFDF4] to-[#FAF3DF] border-2 border-[#C99A3B]/80 space-y-3">
          <div className="flex flex-wrap items-center gap-3.5">
            {stamp && (
              <div
                aria-label={`Cachet ${stamp.label}`}
                className="relative w-20 h-24 rounded-xl bg-[#FFFDF9] border-2 border-dashed border-[#C99A3B] p-1.5 flex flex-col items-center justify-between text-center shadow-2xs shrink-0"
              >
                <span className="text-[9px] font-bold uppercase tracking-wider text-[#9C6F16]">
                  {dayItem.date || `Jour ${dayItem.day}`}
                </span>
                <span className="text-2xl leading-none" aria-hidden="true">
                  {stamp.emoji}
                </span>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#21463A] text-white text-[10px] font-bold font-mono">
                  {stamp.letter}
                </span>
              </div>
            )}

            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-xs font-bold text-[#9C6F16] inline-flex items-center gap-1.5">
                <Stamp className="w-3.5 h-3.5" />
                <span>Cachet débloqué : {stamp?.label || dayItem.title}</span>
              </p>
              {dayItem.successMessage && (
                <p className="text-sm font-semibold text-[#21463A] leading-snug">
                  {dayItem.successMessage}
                </p>
              )}
              {challenge.solutionExplanation && (
                <p className="text-xs sm:text-[13px] text-[#4E463E] leading-relaxed">
                  {challenge.solutionExplanation}
                </p>
              )}
            </div>
          </div>

          {showCtaAfterSuccess && dayItem.ctaUrl && (
            <div className="pt-2 border-t border-[#E5D5AE] flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-[#5C534A]">
                Invitation facultative du bureau de poste :
              </span>
              <a
                href={dayItem.ctaUrl.trim()}
                target={dayItem.ctaUrl.trim().startsWith('http') ? '_blank' : undefined}
                rel={
                  dayItem.ctaUrl.trim().startsWith('http')
                    ? 'noopener noreferrer'
                    : undefined
                }
                onClick={(e) => {
                  if (dayItem.ctaUrl!.trim().startsWith('/') && onNavigateCta) {
                    e.preventDefault();
                    onNavigateCta(dayItem.ctaUrl!.trim());
                  }
                }}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#B82E3D] hover:bg-[#9C2331] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{dayItem.ctaLabel}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
