import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Backpack,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  KeyRound,
  Lock,
  LockOpen,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { PlayerSaveSnapshot } from '../../types';

export interface DigitalLockConfig {
  targetCode: string;
  codeLength: number;
  maxAttempts: number | null; // null = unlimited
  showTimer: boolean;
  errorMessage: string;
  successMessage: string;
  instructions: string;
  associatedItems: string[];
}

export const DEFAULT_DIGITAL_LOCK_ERROR = 'Le cadenas reste fermé… Vérifie tes indices.';
export const DEFAULT_DIGITAL_LOCK_SUCCESS = 'Le cadenas s’ouvre !';

/**
 * Circularly increments or decrements a single dial digit (0-9).
 */
export function cycleDigit(digit: number, delta: number): number {
  const normalized = Number.isFinite(digit) ? Math.trunc(digit) : 0;
  return (((normalized + delta) % 10) + 10) % 10;
}

/**
 * Extracts raw digit string from any legacy or current JSON representation
 * (`code`, `secretCode` string or array, `answer`) while strictly preserving leading zeros.
 */
function extractRawCodeDigits(gameData: any): string {
  if (!gameData || typeof gameData !== 'object') return '';

  const candidates = [gameData.code, gameData.secretCode, gameData.answer];
  for (const candidate of candidates) {
    if (Array.isArray(candidate) && candidate.length > 0) {
      const joined = candidate
        .map((item) => String(item ?? '').trim())
        .join('')
        .replace(/\D/g, '');
      if (joined.length > 0) return joined;
    } else if (typeof candidate === 'string' && candidate.trim().length > 0) {
      const digitsOnly = candidate.replace(/\D/g, '');
      if (digitsOnly.length > 0) return digitsOnly;
    } else if (typeof candidate === 'number' && Number.isFinite(candidate)) {
      const digitsOnly = String(Math.trunc(Math.abs(candidate)));
      if (digitsOnly.length > 0) return digitsOnly;
    }
  }
  return '';
}

/**
 * Normalizes digital_lock JSON data with full backward compatibility and zero random generation
 * when a fixed code is configured. Preserves leading zeros.
 */
export function resolveDigitalLockConfig(gameData: any): DigitalLockConfig {
  const rawDigits = extractRawCodeDigits(gameData);
  const configuredLengthRaw = Number(gameData?.codeLength);
  const configuredLength =
    Number.isFinite(configuredLengthRaw) && configuredLengthRaw >= 1
      ? Math.min(8, Math.max(1, Math.trunc(configuredLengthRaw)))
      : null;

  let codeLength = configuredLength ?? (rawDigits.length > 0 ? Math.min(8, Math.max(1, rawDigits.length)) : 4);
  let targetCode = rawDigits;

  if (!targetCode) {
    targetCode = '0'.repeat(codeLength);
  } else if (configuredLength && targetCode.length < configuredLength) {
    // Preserve leading zeros when a numeric code lost them or when length was expanded
    targetCode = targetCode.padStart(configuredLength, '0');
  } else if (configuredLength && targetCode.length > configuredLength) {
    // Keep full fixed code length if the configured code has more digits than stale codeLength
    codeLength = Math.min(8, targetCode.length);
    targetCode = targetCode.slice(0, codeLength);
  } else {
    codeLength = targetCode.length;
  }

  const unlimitedFlag = gameData?.unlimitedAttempts === true;
  const rawMaxAttempts = gameData?.maxAttempts;
  let maxAttempts: number | null = null;
  if (!unlimitedFlag && rawMaxAttempts !== undefined && rawMaxAttempts !== null && rawMaxAttempts !== '') {
    const parsed = Number(rawMaxAttempts);
    if (Number.isFinite(parsed) && parsed > 0) {
      maxAttempts = Math.trunc(parsed);
    }
  }

  const showTimer = gameData?.showTimer === true;

  const errorMessage =
    typeof gameData?.errorMessage === 'string' && gameData.errorMessage.trim()
      ? gameData.errorMessage.trim()
      : DEFAULT_DIGITAL_LOCK_ERROR;

  const successMessage =
    typeof gameData?.successMessage === 'string' && gameData.successMessage.trim()
      ? gameData.successMessage.trim()
      : DEFAULT_DIGITAL_LOCK_SUCCESS;

  const instructions =
    typeof gameData?.instructions === 'string' && gameData.instructions.trim()
      ? gameData.instructions.trim()
      : '';

  const rawItems = Array.isArray(gameData?.associatedItems)
    ? gameData.associatedItems
    : Array.isArray(gameData?.helpfulItems)
    ? gameData.helpfulItems
    : [];
  const associatedItems = rawItems
    .map((item: unknown) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean);

  return {
    targetCode,
    codeLength,
    maxAttempts,
    showTimer,
    errorMessage,
    successMessage,
    instructions,
    associatedItems,
  };
}

interface DigitalLockPlayerProps {
  gameData: any;
  title?: string;
  description?: string;
  onComplete: (score: number, maxScore: number, timeSeconds: number, extra?: { moves?: number }) => void;
  isPaused?: boolean;
  isFullScreen?: boolean;
  initialSavedState?: PlayerSaveSnapshot | null;
  onSaveStateChange?: (snapshot: PlayerSaveSnapshot) => void;
  onOpenInventory?: () => void;
  inventoryCount?: number;
  isPreview?: boolean;
}

function formatTimerClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export const DigitalLockPlayer: React.FC<DigitalLockPlayerProps> = ({
  gameData,
  title,
  description,
  onComplete,
  isPaused = false,
  isFullScreen = false,
  initialSavedState,
  onSaveStateChange,
  onOpenInventory,
  inventoryCount = 0,
  isPreview = false,
}) => {
  const config = useMemo(() => resolveDigitalLockConfig(gameData), [gameData]);

  // Restore saved digits cleanly without resetting when inventory opens/closes
  const initialDigits = useMemo<number[]>(() => {
    const savedDigits = initialSavedState?.gameState?.digits;
    if (Array.isArray(savedDigits) && savedDigits.length === config.codeLength) {
      return savedDigits.map((d: unknown) => {
        const n = Number(d);
        return Number.isFinite(n) ? cycleDigit(n, 0) : 0;
      });
    }
    const savedCode = initialSavedState?.enteredResponses?.code;
    if (typeof savedCode === 'string' && savedCode.length === config.codeLength && /^\d+$/.test(savedCode)) {
      return savedCode.split('').map((ch) => Number(ch));
    }
    return Array.from({ length: config.codeLength }, () => 0);
  }, [config.codeLength, initialSavedState]);

  const [digits, setDigits] = useState<number[]>(initialDigits);
  const [focusedIndex, setFocusedIndex] = useState<number>(0);
  const [attempts, setAttempts] = useState<number>(() => {
    const saved = Number(initialSavedState?.gameState?.attempts);
    return Number.isFinite(saved) && saved >= 0 ? Math.trunc(saved) : 0;
  });
  const [seconds, setSeconds] = useState<number>(() => {
    const saved = Number(initialSavedState?.gameState?.seconds);
    return Number.isFinite(saved) && saved >= 0 ? Math.trunc(saved) : 0;
  });
  const [isUnlocked, setIsUnlocked] = useState<boolean>(false);
  const [statusFeedback, setStatusFeedback] = useState<{ type: 'error' | 'success' | 'limit'; text: string } | null>(
    null
  );
  const [shakeCounter, setShakeCounter] = useState<number>(0);
  const [digitTickKeys, setDigitTickKeys] = useState<number[]>(() => Array(config.codeLength).fill(0));

  const dialRefs = useRef<(HTMLDivElement | null)[]>([]);
  const dragStateRef = useRef<{
    index: number;
    startY: number;
    accumulatedSteps: number;
    pointerId: number;
  } | null>(null);
  const unlockTimerRef = useRef<number | null>(null);
  const hasCompletedRef = useRef<boolean>(false);

  // Sync dial array length if admin edits codeLength in live preview
  useEffect(() => {
    setDigits((prev) => {
      if (prev.length === config.codeLength) return prev;
      return Array.from({ length: config.codeLength }, (_, idx) => prev[idx] ?? 0);
    });
    setDigitTickKeys((prev) => {
      if (prev.length === config.codeLength) return prev;
      return Array.from({ length: config.codeLength }, (_, idx) => prev[idx] ?? 0);
    });
    setFocusedIndex((prev) => Math.min(prev, Math.max(0, config.codeLength - 1)));
  }, [config.codeLength]);

  // Background timer (pauses cleanly when inventory or pause modal is open)
  useEffect(() => {
    if (isPaused || isUnlocked || isPreview) return;
    const interval = window.setInterval(() => {
      setSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isPaused, isUnlocked, isPreview]);

  // Cleanup unlock timeout on unmount
  useEffect(() => {
    return () => {
      if (unlockTimerRef.current !== null) {
        window.clearTimeout(unlockTimerRef.current);
      }
    };
  }, []);

  const secondsRef = useRef<number>(seconds);
  useEffect(() => {
    secondsRef.current = seconds;
  }, [seconds]);

  // Persist current dial digits & attempts to universal save snapshot only on real interaction
  useEffect(() => {
    if (!onSaveStateChange || isPreview) return;
    const hasInteracted =
      isUnlocked ||
      attempts > 0 ||
      digits.some((d) => d !== 0) ||
      Boolean(initialSavedState?.gameState);
    if (!hasInteracted) return;

    const codeStr = digits.join('');
    const nonZeroCount = digits.filter((d) => d !== 0).length;
    const progressPercent = isUnlocked
      ? 100
      : Math.min(90, Math.round((nonZeroCount / Math.max(1, config.codeLength)) * 60) + (attempts > 0 ? 15 : 0));

    onSaveStateChange({
      progressPercent,
      enteredResponses: { code: codeStr },
      gameState: {
        digits,
        attempts,
        seconds: secondsRef.current,
      },
    });
  }, [digits, attempts, isUnlocked, config.codeLength, onSaveStateChange, isPreview, initialSavedState]);

  const isAttemptsExhausted =
    config.maxAttempts !== null && attempts >= config.maxAttempts && !isUnlocked;

  const updateDigit = useCallback(
    (index: number, nextVal: number) => {
      if (isUnlocked || isAttemptsExhausted) return;
      const safeVal = cycleDigit(nextVal, 0);
      setDigits((prev) => {
        if (index < 0 || index >= prev.length || prev[index] === safeVal) return prev;
        const copy = [...prev];
        copy[index] = safeVal;
        return copy;
      });
      setDigitTickKeys((prev) => {
        const copy = [...prev];
        copy[index] = (copy[index] || 0) + 1;
        return copy;
      });
      setStatusFeedback((prev) => (prev?.type === 'error' ? null : prev));
    },
    [isUnlocked, isAttemptsExhausted]
  );

  const stepDigit = useCallback(
    (index: number, delta: number) => {
      if (isUnlocked || isAttemptsExhausted) return;
      setDigits((prev) => {
        if (index < 0 || index >= prev.length) return prev;
        const copy = [...prev];
        copy[index] = cycleDigit(copy[index], delta);
        return copy;
      });
      setDigitTickKeys((prev) => {
        const copy = [...prev];
        copy[index] = (copy[index] || 0) + 1;
        return copy;
      });
      setStatusFeedback((prev) => (prev?.type === 'error' ? null : prev));
    },
    [isUnlocked, isAttemptsExhausted]
  );

  // Attach non-passive wheel listeners to each dial so scrolling over a dial turns it without scrolling the page
  useEffect(() => {
    const cleanups: Array<() => void> = [];
    dialRefs.current.forEach((el, idx) => {
      if (!el) return;
      const onWheel = (ev: WheelEvent) => {
        ev.preventDefault();
        if (Math.abs(ev.deltaY) < 4) return;
        setFocusedIndex(idx);
        stepDigit(idx, ev.deltaY < 0 ? 1 : -1);
      };
      el.addEventListener('wheel', onWheel, { passive: false });
      cleanups.push(() => el.removeEventListener('wheel', onWheel));
    });
    return () => {
      cleanups.forEach((fn) => fn());
    };
  }, [config.codeLength, stepDigit]);

  const handleTryUnlock = useCallback(() => {
    if (isUnlocked || isAttemptsExhausted) return;

    const entered = digits.join('');
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);

    if (entered === config.targetCode) {
      setIsUnlocked(true);
      setStatusFeedback({ type: 'success', text: config.successMessage });

      if (!isPreview && !hasCompletedRef.current) {
        hasCompletedRef.current = true;
        const prefersReducedMotion =
          typeof window !== 'undefined' &&
          window.matchMedia &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const delayMs = prefersReducedMotion ? 320 : 1150;
        unlockTimerRef.current = window.setTimeout(() => {
          onComplete(0, 0, seconds, { moves: nextAttempts });
        }, delayMs);
      }
      return;
    }

    // Wrong combination: gently shake the padlock, preserve chosen digits, reveal ZERO per-digit hints
    setShakeCounter((prev) => prev + 1);

    if (config.maxAttempts !== null && nextAttempts >= config.maxAttempts) {
      setStatusFeedback({
        type: 'limit',
        text: `${config.errorMessage} Tu as atteint la limite de ${config.maxAttempts} tentative${config.maxAttempts > 1 ? 's' : ''}.`,
      });
    } else {
      setStatusFeedback({
        type: 'error',
        text: config.errorMessage,
      });
    }
  }, [
    isUnlocked,
    isAttemptsExhausted,
    digits,
    attempts,
    config.targetCode,
    config.successMessage,
    config.errorMessage,
    config.maxAttempts,
    isPreview,
    onComplete,
    seconds,
  ]);

  const handleResetAttempts = () => {
    setAttempts(0);
    setStatusFeedback(null);
    if (isPreview) {
      setIsUnlocked(false);
      hasCompletedRef.current = false;
    }
  };

  const focusDial = (idx: number) => {
    const clamped = Math.max(0, Math.min(config.codeLength - 1, idx));
    setFocusedIndex(clamped);
    dialRefs.current[clamped]?.focus();
  };

  const handleDialKeyDown = (index: number, e: React.KeyboardEvent<HTMLDivElement>) => {
    if (isUnlocked || isAttemptsExhausted) return;

    if (e.key >= '0' && e.key <= '9') {
      e.preventDefault();
      updateDigit(index, Number(e.key));
      if (index < config.codeLength - 1) {
        focusDial(index + 1);
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      stepDigit(index, 1);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      stepDigit(index, -1);
      return;
    }

    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      focusDial(index - 1);
      return;
    }

    if (e.key === 'ArrowRight') {
      e.preventDefault();
      focusDial(index + 1);
      return;
    }

    if (e.key === 'Backspace') {
      e.preventDefault();
      if (digits[index] !== 0) {
        updateDigit(index, 0);
      } else if (index > 0) {
        focusDial(index - 1);
      }
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      handleTryUnlock();
    }
  };

  // Vertical pointer/touch drag on dials (with touch-none so page never scrolls)
  const handleDialPointerDown = (index: number, e: React.PointerEvent<HTMLDivElement>) => {
    if (isUnlocked || isAttemptsExhausted) return;
    setFocusedIndex(index);
    e.currentTarget.focus();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer events
    }
    dragStateRef.current = {
      index,
      startY: e.clientY,
      accumulatedSteps: 0,
      pointerId: e.pointerId,
    };
  };

  const handleDialPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const STEP_PX = 22;
    const deltaY = drag.startY - e.clientY; // dragging finger UP increments (+1)
    const stepsNow = Math.trunc(deltaY / STEP_PX);
    if (stepsNow !== drag.accumulatedSteps) {
      const diff = stepsNow - drag.accumulatedSteps;
      drag.accumulatedSteps = stepsNow;
      stepDigit(drag.index, diff);
    }
  };

  const handleDialPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    dragStateRef.current = null;
  };

  // Show distinct extra instructions if configured and different from description
  const showExtraInstructions = useMemo(() => {
    if (!config.instructions) return false;
    const normDesc = (description || '').trim().toLowerCase();
    const normInst = config.instructions.trim().toLowerCase();
    return normInst.length > 0 && normInst !== normDesc && !normDesc.includes(normInst);
  }, [config.instructions, description]);

  // Responsive dial sizing according to digit count
  const dialSizing = useMemo(() => {
    if (config.codeLength >= 7) {
      return {
        colWidth: 'w-9 sm:w-12',
        drumHeight: 'h-20 sm:h-24',
        digitText: 'text-xl sm:text-2xl',
        peekText: 'text-[10px] sm:text-xs',
        gap: 'gap-1 sm:gap-1.5',
        padlockMaxW: 'max-w-[420px]',
      };
    }
    if (config.codeLength >= 5) {
      return {
        colWidth: 'w-11 sm:w-14',
        drumHeight: 'h-22 sm:h-28',
        digitText: 'text-2xl sm:text-3xl',
        peekText: 'text-xs sm:text-sm',
        gap: 'gap-1.5 sm:gap-2',
        padlockMaxW: 'max-w-[400px]',
      };
    }
    return {
      colWidth: 'w-14 sm:w-16',
      drumHeight: 'h-24 sm:h-28',
      digitText: 'text-3xl sm:text-4xl',
      peekText: 'text-xs sm:text-sm',
      gap: 'gap-2 sm:gap-3',
      padlockMaxW: 'max-w-[360px]',
    };
  }, [config.codeLength]);

  const remainingAttempts =
    config.maxAttempts !== null ? Math.max(0, config.maxAttempts - attempts) : null;

  return (
    <div
      className={`w-full mx-auto ${isFullScreen ? 'max-w-3xl py-2' : 'max-w-2xl py-1'} select-none`}
    >
      <div className="bg-[#FAF6EE] border-2 border-[#C99A3B]/45 rounded-3xl p-4 sm:p-6 shadow-sm">
        {/* Header: Title, Narrative Intro, Optional Timer & Inventory Button */}
        {(title || description || showExtraInstructions || onOpenInventory || config.showTimer) && (
          <div className="text-center space-y-2.5 mb-5 sm:mb-6">
            {title && (
              <h2 className="font-map-serif text-xl sm:text-2xl font-bold text-[#1D3B31] tracking-tight">
                {title}
              </h2>
            )}

            {description && (
              <p className="text-sm sm:text-[15px] text-[#37433E] leading-relaxed whitespace-pre-line max-w-xl mx-auto">
                {description}
              </p>
            )}

            {showExtraInstructions && (
              <p className="text-xs sm:text-sm text-[#55645E] leading-relaxed whitespace-pre-line max-w-xl mx-auto bg-[#FFFDF8] border border-[#D4E0DC] rounded-xl px-3.5 py-2.5">
                {config.instructions}
              </p>
            )}

            {/* Utility row: Consult inventory + optional timer + limited attempts indicator */}
            {(onOpenInventory || config.showTimer || remainingAttempts !== null) && (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1.5">
                {onOpenInventory && (
                  <button
                    type="button"
                    onClick={onOpenInventory}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FFFDF8] hover:bg-[#EEF6F3] text-[#1D3B31] border-2 border-[#21463A]/30 hover:border-[#21463A]/55 text-xs sm:text-sm font-bold shadow-xs transition-all cursor-pointer"
                  >
                    <Backpack className="w-4 h-4 text-[#8C641D]" />
                    <span>Consulter mes indices</span>
                    {inventoryCount > 0 && (
                      <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-[#21463A] text-[#FAF6EE] text-[11px] font-black">
                        {inventoryCount}
                      </span>
                    )}
                  </button>
                )}

                {config.showTimer && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFFDF8] border border-[#D4E0DC] text-[#1D3B31] text-xs font-bold font-postal-mono">
                    <Clock className="w-3.5 h-3.5 text-[#8C641D]" />
                    <span>{formatTimerClock(seconds)}</span>
                  </div>
                )}

                {remainingAttempts !== null && !isUnlocked && (
                  <div
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold ${
                      remainingAttempts <= 1
                        ? 'bg-[#FDF2F3] border-[#B82E3D]/35 text-[#8F2432]'
                        : 'bg-[#FFFDF8] border-[#C99A3B]/40 text-[#6B4E16]'
                    }`}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>
                      {remainingAttempts} tentative{remainingAttempts > 1 ? 's' : ''} restante
                      {remainingAttempts > 1 ? 's' : ''}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Optional admin-configured helpful inventory items */}
            {config.associatedItems.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B4E16]">
                  Indices utiles :
                </span>
                {config.associatedItems.map((item, idx) => (
                  <span
                    key={`${item}-${idx}`}
                    className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-[#F5EFE2] border border-[#C99A3B]/40 text-[11px] font-semibold text-[#1D3B31]"
                  >
                    {item}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ILLUSTRATED VALBRUME BRASS PADLOCK (SVG + CSS) */}
        <div className="relative flex flex-col items-center justify-center py-2">
          {/* Golden light halo when unlocked */}
          {isUnlocked && (
            <div
              aria-hidden="true"
              className="sk-padlock-glow pointer-events-none absolute inset-x-0 top-4 bottom-4 mx-auto max-w-[360px] rounded-full blur-2xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(245,210,118,0.68) 0%, rgba(201,154,59,0.24) 55%, rgba(250,246,238,0) 78%)',
              }}
            />
          )}

          {/* Padlock Wrapper (shakes gently on wrong attempt) */}
          <div
            key={shakeCounter}
            className={`relative w-full ${dialSizing.padlockMaxW} mx-auto flex flex-col items-center ${
              shakeCounter > 0 && !isUnlocked ? 'sk-padlock-shake' : ''
            }`}
          >
            {/* SILVER METALLIC SHACKLE (SVG) */}
            <div className="relative z-0 w-[68%] max-w-[230px] -mb-6 sm:-mb-7 pointer-events-none">
              <svg
                viewBox="0 0 220 130"
                className="w-full h-auto overflow-visible drop-shadow-[0_6px_8px_rgba(29,59,49,0.18)]"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="sk-silver-shackle" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#8E9FA8" />
                    <stop offset="22%" stopColor="#DDE5EA" />
                    <stop offset="46%" stopColor="#F8FBFD" />
                    <stop offset="72%" stopColor="#B8C5CE" />
                    <stop offset="100%" stopColor="#778892" />
                  </linearGradient>
                  <linearGradient id="sk-silver-inner" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#6D7D87" />
                    <stop offset="100%" stopColor="#A5B3BC" />
                  </linearGradient>
                  <linearGradient id="sk-brass-collar" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#8A5F1A" />
                    <stop offset="30%" stopColor="#E6C36B" />
                    <stop offset="65%" stopColor="#C49334" />
                    <stop offset="100%" stopColor="#7D5415" />
                  </linearGradient>
                </defs>

                {/* Animated shackle U-arch */}
                <g
                  className="sk-padlock-shackle"
                  style={{
                    transformOrigin: '168px 112px',
                    transform: isUnlocked
                      ? 'translateY(-28px) rotate(10deg)'
                      : 'translateY(0px) rotate(0deg)',
                    transition: 'transform 0.68s cubic-bezier(0.34, 1.45, 0.64, 1)',
                  }}
                >
                  {/* Soft shadow path */}
                  <path
                    d="M 52 122 L 52 68 C 52 31, 168 31, 168 68 L 168 122"
                    fill="none"
                    stroke="rgba(29, 43, 38, 0.22)"
                    strokeWidth="26"
                    strokeLinecap="round"
                    transform="translate(0, 3)"
                  />
                  {/* Main brushed silver arch */}
                  <path
                    d="M 52 122 L 52 68 C 52 31, 168 31, 168 68 L 168 122"
                    fill="none"
                    stroke="url(#sk-silver-shackle)"
                    strokeWidth="23"
                    strokeLinecap="round"
                  />
                  {/* Specular silver highlight */}
                  <path
                    d="M 48 112 L 48 67 C 48 38, 162 35, 164 67"
                    fill="none"
                    stroke="rgba(255,255,255,0.72)"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                  />
                  {/* Subtle inner steel contour */}
                  <path
                    d="M 62 118 L 62 69 C 62 47, 158 47, 158 69 L 158 118"
                    fill="none"
                    stroke="url(#sk-silver-inner)"
                    strokeWidth="2"
                    opacity="0.55"
                  />
                </g>

                {/* Brass socket collars fixed to top of padlock body */}
                <rect x="36" y="106" width="32" height="14" rx="5" fill="url(#sk-brass-collar)" />
                <rect x="152" y="106" width="32" height="14" rx="5" fill="url(#sk-brass-collar)" />
                {/* Dark keyhole recess visible on left socket when opened */}
                {isUnlocked && (
                  <ellipse cx="52" cy="107" rx="11" ry="3.2" fill="#2A1D0B" opacity="0.82" />
                )}
              </svg>
            </div>

            {/* AGED GOLDEN BRASS PADLOCK BODY */}
            <div
              className="relative z-10 w-full rounded-[32px] p-4 sm:p-5 border-2 border-[#8F651D]/80 shadow-[0_18px_32px_-12px_rgba(48,34,12,0.42),inset_0_2px_4px_rgba(255,246,214,0.75),inset_0_-6px_14px_rgba(115,78,18,0.45)]"
              style={{
                background:
                  'linear-gradient(145deg, #E8C97A 0%, #D3A548 28%, #BC8A2E 68%, #9A6D1D 100%)',
              }}
            >
              {/* Inner engraved antique bevel frame */}
              <div
                className="pointer-events-none absolute inset-2.5 rounded-[24px] border border-[#FFF3C4]/45"
                style={{
                  boxShadow: 'inset 0 1px 6px rgba(96,65,14,0.35)',
                }}
              />

              {/* Four decorative brass corner rivets */}
              {[
                'top-4 left-4',
                'top-4 right-4',
                'bottom-4 left-4',
                'bottom-4 right-4',
              ].map((pos) => (
                <span
                  key={pos}
                  aria-hidden="true"
                  className={`pointer-events-none absolute ${pos} w-2.5 h-2.5 rounded-full border border-[#6E4911]/70 shadow-[inset_0_1px_1px_rgba(255,248,220,0.9),0_1px_2px_rgba(65,42,8,0.45)]`}
                  style={{
                    background: 'radial-gradient(circle at 35% 35%, #F6DF98, #A87924)',
                  }}
                />
              ))}

              {/* Top Valbrume engraved brass crest */}
              <div className="relative z-10 flex items-center justify-center gap-2 mb-3">
                <span className="h-[1px] w-8 bg-gradient-to-r from-transparent to-[#6C4810]/65" />
                <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.22em] text-[#533508]/90 drop-shadow-[0_1px_0_rgba(255,244,205,0.65)]">
                  {isUnlocked ? (
                    <LockOpen className="w-3.5 h-3.5 text-[#1D3B31]" />
                  ) : (
                    <Lock className="w-3 h-3 text-[#533508]" />
                  )}
                  <span>Valbrume</span>
                </span>
                <span className="h-[1px] w-8 bg-gradient-to-l from-transparent to-[#6C4810]/65" />
              </div>

              {/* RECESSED DIAL MECHANISM HOUSING */}
              <div
                className="relative z-10 rounded-2xl px-2.5 py-3 sm:px-4 sm:py-4 border-2 border-[#6B4811]/75 shadow-[inset_0_8px_16px_rgba(12,26,21,0.72),0_1px_0_rgba(255,244,205,0.55)]"
                style={{
                  background:
                    'linear-gradient(180deg, #162E26 0%, #204237 50%, #152B23 100%)',
                }}
              >
                {/* Alignment pointer notches left & right */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1 top-1/2 -translate-y-1/2 w-1.5 h-3 rounded-r-full bg-[#E6C36B] shadow-xs"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 w-1.5 h-3 rounded-l-full bg-[#E6C36B] shadow-xs"
                />

                {/* DIALS ROW */}
                <div
                  className={`flex items-center justify-center ${dialSizing.gap}`}
                  role="group"
                  aria-label={`Combinaison à ${config.codeLength} chiffres`}
                >
                  {digits.map((digit, index) => {
                    const isFocused = focusedIndex === index && !isUnlocked;
                    const upperDigit = cycleDigit(digit, 1);
                    const lowerDigit = cycleDigit(digit, -1);

                    return (
                      <div key={index} className="flex flex-col items-center gap-1.5">
                        {/* Top increment arrow */}
                        <button
                          type="button"
                          disabled={isUnlocked || isAttemptsExhausted}
                          onClick={() => {
                            setFocusedIndex(index);
                            stepDigit(index, 1);
                          }}
                          aria-label={`Augmenter le chiffre ${index + 1}`}
                          className="w-8 h-7 sm:w-9 sm:h-7 rounded-lg flex items-center justify-center bg-[#FAF6EE]/95 hover:bg-[#FFFDF8] active:scale-95 text-[#1D3B31] border border-[#C99A3B]/75 shadow-[0_2px_4px_rgba(0,0,0,0.28)] transition-all disabled:opacity-45 cursor-pointer"
                        >
                          <ChevronUp className="w-4 h-4 stroke-[2.75]" />
                        </button>

                        {/* Interactive Ivory Combination Wheel */}
                        <div
                          ref={(el) => {
                            dialRefs.current[index] = el;
                          }}
                          role="spinbutton"
                          tabIndex={isUnlocked || isAttemptsExhausted ? -1 : 0}
                          aria-label={`Molette ${index + 1} sur ${config.codeLength}`}
                          aria-valuemin={0}
                          aria-valuemax={9}
                          aria-valuenow={digit}
                          onFocus={() => setFocusedIndex(index)}
                          onClick={() => setFocusedIndex(index)}
                          onKeyDown={(e) => handleDialKeyDown(index, e)}
                          onPointerDown={(e) => handleDialPointerDown(index, e)}
                          onPointerMove={handleDialPointerMove}
                          onPointerUp={handleDialPointerUp}
                          onPointerCancel={handleDialPointerUp}
                          className={`relative ${dialSizing.colWidth} ${dialSizing.drumHeight} rounded-xl overflow-hidden flex flex-col items-center justify-between py-1.5 touch-none outline-none transition-all ${
                            isUnlocked
                              ? 'ring-2 ring-[#F5D276] shadow-[0_0_16px_rgba(245,210,118,0.55)] cursor-default'
                              : isFocused
                              ? 'ring-2 ring-[#F3D27A] shadow-[0_6px_12px_rgba(0,0,0,0.38)] cursor-ns-resize'
                              : 'border border-[#B7A688] shadow-[0_4px_10px_rgba(0,0,0,0.32)] hover:ring-1 hover:ring-[#E6C36B]/80 cursor-ns-resize'
                          }`}
                          style={{
                            background:
                              'linear-gradient(180deg, #CFC2A6 0%, #EFE7D6 18%, #FFFDF8 50%, #EFE7D6 82%, #C9BB9E 100%)',
                          }}
                        >
                          {/* Subtle horizontal machined grooves on the ivory cylinder */}
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-0 top-[26%] h-[1px] bg-[#C9B99B]/45"
                          />
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-0 bottom-[26%] h-[1px] bg-[#C9B99B]/45"
                          />

                          {/* Peeking upper digit */}
                          <span
                            aria-hidden="true"
                            className={`${dialSizing.peekText} font-postal-mono font-semibold text-[#1D3B31]/30 leading-none`}
                          >
                            {upperDigit}
                          </span>

                          {/* Active center pine-green digit */}
                          <span
                            key={`${index}-${digitTickKeys[index] || 0}`}
                            className={`sk-padlock-digit-tick ${dialSizing.digitText} font-map-serif font-extrabold text-[#1D3B31] leading-none tabular-nums drop-shadow-[0_1px_0_rgba(255,255,255,0.85)]`}
                          >
                            {digit}
                          </span>

                          {/* Peeking lower digit */}
                          <span
                            aria-hidden="true"
                            className={`${dialSizing.peekText} font-postal-mono font-semibold text-[#1D3B31]/30 leading-none`}
                          >
                            {lowerDigit}
                          </span>
                        </div>

                        {/* Bottom decrement arrow */}
                        <button
                          type="button"
                          disabled={isUnlocked || isAttemptsExhausted}
                          onClick={() => {
                            setFocusedIndex(index);
                            stepDigit(index, -1);
                          }}
                          aria-label={`Diminuer le chiffre ${index + 1}`}
                          className="w-8 h-7 sm:w-9 sm:h-7 rounded-lg flex items-center justify-center bg-[#FAF6EE]/95 hover:bg-[#FFFDF8] active:scale-95 text-[#1D3B31] border border-[#C99A3B]/75 shadow-[0_2px_4px_rgba(0,0,0,0.28)] transition-all disabled:opacity-45 cursor-pointer"
                        >
                          <ChevronDown className="w-4 h-4 stroke-[2.75]" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Subtle engraved brass plate at bottom of padlock body */}
              <div className="relative z-10 mt-3 flex items-center justify-center">
                <div className="px-3 py-0.5 rounded-full bg-[#7A5415]/20 border border-[#FFF0BF]/35 text-[10px] font-bold tracking-widest uppercase text-[#4E3208]/85">
                  {config.codeLength} chiffres
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* FEEDBACK MESSAGE (Success / Error / Attempts exhausted) */}
        {statusFeedback && (
          <div
            role="status"
            aria-live="polite"
            className={`mt-4 max-w-md mx-auto rounded-2xl px-4 py-3 border text-sm font-semibold flex items-center justify-center gap-2.5 text-center transition-all ${
              statusFeedback.type === 'success'
                ? 'bg-[#EEF6F3] border-[#21463A]/35 text-[#1D3B31]'
                : 'bg-[#FDF2F3] border-[#B82E3D]/35 text-[#8F2432]'
            }`}
          >
            {statusFeedback.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-[#21463A] shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-[#B82E3D] shrink-0" />
            )}
            <span>{statusFeedback.text}</span>
          </div>
        )}

        {/* PRIMARY ACTION BUTTON */}
        <div className="mt-5 flex flex-col items-center gap-2.5">
          {!isUnlocked && !isAttemptsExhausted && (
            <button
              type="button"
              onClick={handleTryUnlock}
              className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-2xl bg-[#21463A] hover:bg-[#19362C] active:scale-[0.98] text-[#FAF6EE] font-black text-sm sm:text-base shadow-md border-2 border-[#C99A3B]/65 transition-all cursor-pointer min-w-[230px]"
            >
              <KeyRound className="w-5 h-5 text-[#F3D27A]" />
              <span>Ouvrir le cadenas</span>
            </button>
          )}

          {isAttemptsExhausted && (
            <button
              type="button"
              onClick={handleResetAttempts}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-[#B82E3D] hover:bg-[#9C2331] text-white font-bold text-sm shadow-sm transition-all cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Réessayer d’ouvrir le cadenas</span>
            </button>
          )}

          {isUnlocked && isPreview && (
            <button
              type="button"
              onClick={handleResetAttempts}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#FFFDF8] hover:bg-[#EEF6F3] text-[#1D3B31] border border-[#21463A]/35 font-bold text-xs sm:text-sm transition-all cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-[#8C641D]" />
              <span>Refermer le cadenas (aperçu)</span>
            </button>
          )}

          {/* Subtle keyboard / touch help hint */}
          {!isUnlocked && !isAttemptsExhausted && (
            <p className="text-[11px] sm:text-xs text-[#6B7672] text-center max-w-md">
              Fais glisser les molettes, clique sur les flèches ou saisis directement les chiffres au clavier.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
