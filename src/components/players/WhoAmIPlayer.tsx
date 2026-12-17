import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Sparkles,
  Lightbulb,
  Send,
  RotateCcw,
  ArrowLeft,
  Eye,
  Feather,
  BookOpen,
  HelpCircle,
} from 'lucide-react';

export interface WhoAmIData {
  answer: string;
  acceptedAnswers: string[];
  clues: string[];
  successTitle: string;
  successMessage: string;
  solutionExplanation: string;
  wrongAnswerMessage: string;
  revealImageUrl: string;
  allowGiveUp: boolean;
}

export const DEFAULT_WHO_AM_I_DATA: WhoAmIData = {
  answer: 'Givre',
  acceptedAnswers: ['Le givre', 'Du givre'],
  clues: [
    'Je suis arrivé à Valbrume sans laisser de pas dans la neige.',
    'Je préfère les nuits froides.',
    'Je recouvre parfois les branches de minuscules cristaux.',
    'Je dessine des fougères sur les vitres.',
    'Mon nom commence par G et contient cinq lettres.',
  ],
  successTitle: 'Mystère résolu !',
  successMessage:
    'Auguste esquisse un sourire. Le mystérieux artiste de Valbrume était tout simplement le givre. Cette nuit encore, il avait transformé les fenêtres du village en véritables œuvres d’art.',
  solutionExplanation:
    'Le givre se forme lorsque la vapeur d’eau se dépose sous forme de cristaux de glace sur une surface suffisamment froide.',
  wrongAnswerMessage: 'Ce n’est pas encore ça… Observe bien les indices.',
  revealImageUrl: '',
  allowGiveUp: true,
};

/**
 * Normalizes any Who Am I payload (new progressive-riddle schema OR legacy `rounds[]` format)
 * into a clean, strongly typed WhoAmIData structure.
 */
export function normalizeWhoAmIData(
  rawData: any,
  options?: { preserveEmptyClues?: boolean; fallbackToDefault?: boolean }
): WhoAmIData {
  const preserveEmptyClues = options?.preserveEmptyClues ?? false;
  const fallbackToDefault = options?.fallbackToDefault ?? true;

  if (!rawData || typeof rawData !== 'object') {
    return fallbackToDefault
      ? {
          ...DEFAULT_WHO_AM_I_DATA,
          acceptedAnswers: [...DEFAULT_WHO_AM_I_DATA.acceptedAnswers],
          clues: [...DEFAULT_WHO_AM_I_DATA.clues],
        }
      : {
          answer: '',
          acceptedAnswers: [],
          clues: [''],
          successTitle: 'Mystère résolu !',
          successMessage: '',
          solutionExplanation: '',
          wrongAnswerMessage: 'Ce n’est pas encore ça… Observe bien les indices.',
          revealImageUrl: '',
          allowGiveUp: true,
        };
  }

  // New progressive-clue schema detection
  const hasNewSchema =
    typeof rawData.answer === 'string' ||
    Array.isArray(rawData.clues) ||
    typeof rawData.successMessage === 'string' ||
    typeof rawData.solutionExplanation === 'string';

  if (hasNewSchema) {
    const rawClues = Array.isArray(rawData.clues)
      ? rawData.clues.map((c: unknown) => (typeof c === 'string' ? c : String(c ?? '')))
      : [];
    const clues = preserveEmptyClues
      ? rawClues.length > 0
        ? rawClues
        : ['']
      : rawClues.map((c: string) => c.trim()).filter(Boolean);

    const acceptedAnswers = Array.isArray(rawData.acceptedAnswers)
      ? rawData.acceptedAnswers
          .map((a: unknown) => (typeof a === 'string' ? a.trim() : String(a ?? '').trim()))
          .filter(Boolean)
      : [];

    return {
      answer: typeof rawData.answer === 'string' ? rawData.answer : '',
      acceptedAnswers,
      clues:
        clues.length > 0
          ? clues
          : fallbackToDefault
            ? [...DEFAULT_WHO_AM_I_DATA.clues]
            : [''],
      successTitle:
        typeof rawData.successTitle === 'string'
          ? rawData.successTitle
          : 'Mystère résolu !',
      successMessage:
        typeof rawData.successMessage === 'string' ? rawData.successMessage : '',
      solutionExplanation:
        typeof rawData.solutionExplanation === 'string'
          ? rawData.solutionExplanation
          : '',
      wrongAnswerMessage:
        typeof rawData.wrongAnswerMessage === 'string'
          ? rawData.wrongAnswerMessage
          : 'Ce n’est pas encore ça… Observe bien les indices.',
      revealImageUrl:
        typeof rawData.revealImageUrl === 'string' ? rawData.revealImageUrl : '',
      allowGiveUp:
        typeof rawData.allowGiveUp === 'boolean' ? rawData.allowGiveUp : true,
    };
  }

  // Legacy backward compatibility: `{ rounds: [{ answer, emoji, clues, options }] }`
  if (Array.isArray(rawData.rounds) && rawData.rounds.length > 0) {
    const firstRound = rawData.rounds[0] || {};
    const legacyClues = Array.isArray(firstRound.clues)
      ? firstRound.clues
          .map((c: unknown) =>
            String(c ?? '')
              .replace(/^Indice\s*\d+\s*[:\-–]\s*/i, '')
              .trim()
          )
          .filter(Boolean)
      : [];

    const legacyAnswer =
      typeof firstRound.answer === 'string' ? firstRound.answer.trim() : '';

    return {
      answer: legacyAnswer || (fallbackToDefault ? DEFAULT_WHO_AM_I_DATA.answer : ''),
      acceptedAnswers: [],
      clues:
        legacyClues.length > 0
          ? legacyClues
          : fallbackToDefault
            ? [...DEFAULT_WHO_AM_I_DATA.clues]
            : [''],
      successTitle: 'Mystère résolu !',
      successMessage: legacyAnswer
        ? `Bravo ! Tu as percé le mystère : la réponse était bien « ${legacyAnswer} ».`
        : '',
      solutionExplanation: '',
      wrongAnswerMessage: 'Ce n’est pas encore ça… Observe bien les indices.',
      revealImageUrl: '',
      allowGiveUp: true,
    };
  }

  // Empty object `{}` -> use refined Valbrume default example
  return {
    ...DEFAULT_WHO_AM_I_DATA,
    acceptedAnswers: [...DEFAULT_WHO_AM_I_DATA.acceptedAnswers],
    clues: [...DEFAULT_WHO_AM_I_DATA.clues],
  };
}

/**
 * Normalizes a player's answer for forgiving, accurate comparison:
 * ignores case, diacritics/accents, apostrophe variants, trailing punctuation, and extra spaces.
 */
export function normalizeWhoAmIAnswer(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’'`]/g, "'")
    .replace(/[.,!?;:…]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

import { PlayerSaveSnapshot } from '../../types';

interface WhoAmIPlayerProps {
  gameData: any;
  title?: string;
  description?: string;
  onComplete?: (
    score: number,
    maxScore: number,
    timeSpent: number,
    extraStats?: { moves?: number }
  ) => void;
  onBackToPortal?: () => void;
  isPaused?: boolean;
  isPreview?: boolean;
  initialSavedState?: Record<string, any> | null;
  onSaveStateChange?: (snapshot: PlayerSaveSnapshot) => void;
}

const FourPointStar: React.FC<{ className?: string; style?: React.CSSProperties }> = ({
  className = '',
  style,
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={className}
    style={style}
  >
    <path d="M12 1.5L14.3 9.7L22.5 12L14.3 14.3L12 22.5L9.7 14.3L1.5 12L9.7 9.7L12 1.5Z" />
  </svg>
);

export const WhoAmIPlayer: React.FC<WhoAmIPlayerProps> = ({
  gameData,
  title,
  description,
  onComplete,
  onBackToPortal,
  isPaused = false,
  isPreview = false,
  initialSavedState = null,
  onSaveStateChange,
}) => {
  const data = useMemo(
    () => normalizeWhoAmIData(gameData, { preserveEmptyClues: false, fallbackToDefault: true }),
    [gameData]
  );

  const hasSavedState = Boolean(!isPreview && initialSavedState && typeof initialSavedState === 'object');

  const [status, setStatus] = useState<'playing' | 'solved' | 'gave_up'>(() =>
    hasSavedState && (initialSavedState?.status === 'playing' || initialSavedState?.status === 'solved' || initialSavedState?.status === 'gave_up')
      ? initialSavedState.status
      : 'playing'
  );
  const [revealedCount, setRevealedCount] = useState<number>(() =>
    hasSavedState && typeof initialSavedState?.revealedCount === 'number'
      ? Math.max(1, Math.min(data.clues.length, initialSavedState.revealedCount))
      : 1
  );
  const [inputValue, setInputValue] = useState<string>(() =>
    hasSavedState && typeof initialSavedState?.inputValue === 'string'
      ? initialSavedState.inputValue
      : ''
  );
  const [attempts, setAttempts] = useState<number>(() =>
    hasSavedState && typeof initialSavedState?.attempts === 'number' ? initialSavedState.attempts : 0
  );
  const [wrongFeedback, setWrongFeedback] = useState<string | null>(() =>
    hasSavedState && typeof initialSavedState?.wrongFeedback === 'string'
      ? initialSavedState.wrongFeedback
      : null
  );
  const [shakeKey, setShakeKey] = useState<number>(0);
  const [showGiveUpConfirm, setShowGiveUpConfirm] = useState<boolean>(false);
  const [imageLoadFailed, setImageLoadFailed] = useState<boolean>(false);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(() =>
    hasSavedState && typeof initialSavedState?.elapsedSeconds === 'number'
      ? initialSavedState.elapsedSeconds
      : 0
  );

  const inputRef = useRef<HTMLInputElement | null>(null);
  const latestClueRef = useRef<HTMLDivElement | null>(null);

  // Reset state cleanly ONLY when the underlying riddle changes after initial mount
  const dataSignature = useMemo(
    () =>
      JSON.stringify({
        answer: data.answer,
        clues: data.clues,
        revealImageUrl: data.revealImageUrl,
      }),
    [data.answer, data.clues, data.revealImageUrl]
  );
  const prevSignatureRef = useRef<string>(dataSignature);

  useEffect(() => {
    setImageLoadFailed(false);
  }, [data.revealImageUrl]);

  useEffect(() => {
    if (prevSignatureRef.current === dataSignature) return;
    prevSignatureRef.current = dataSignature;
    if (isPreview) {
      setRevealedCount((prev) => Math.min(Math.max(1, prev), Math.max(1, data.clues.length)));
    } else {
      setStatus('playing');
      setRevealedCount(1);
      setInputValue('');
      setAttempts(0);
      setWrongFeedback(null);
      setShakeKey(0);
      setShowGiveUpConfirm(false);
      setElapsedSeconds(0);
    }
  }, [dataSignature, data.clues.length, isPreview]);

  useEffect(() => {
    if (status !== 'playing' || isPaused || isPreview) return;
    const interval = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [status, isPaused, isPreview]);

  const normalizedAcceptedSet = useMemo(() => {
    const candidates = [data.answer, ...data.acceptedAnswers]
      .map((item) => normalizeWhoAmIAnswer(item))
      .filter(Boolean);
    return new Set(candidates);
  }, [data.answer, data.acceptedAnswers]);

  const totalClues = Math.max(1, data.clues.length);
  const visibleClues = data.clues.slice(0, Math.min(revealedCount, totalClues));
  const hasMoreClues = revealedCount < totalClues;

  useEffect(() => {
    if (!onSaveStateChange || isPreview) return;
    const hasProgress = revealedCount > 1 || attempts > 0 || inputValue.trim().length > 0 || elapsedSeconds >= 1 || status !== 'playing';
    if (!hasProgress) return;
    const progressPercent =
      status === 'solved' || status === 'gave_up'
        ? 100
        : Math.min(90, Math.max(5, Math.round((revealedCount / totalClues) * 65 + Math.min(25, attempts * 5))));
    onSaveStateChange({
      progressPercent,
      enteredResponses: inputValue ? [inputValue] : [],
      discoveredHints: visibleClues,
      usedHints: Math.max(0, revealedCount - 1),
      gameState: {
        status,
        revealedCount,
        inputValue,
        attempts,
        wrongFeedback,
        elapsedSeconds,
      },
    });
  }, [status, revealedCount, inputValue, attempts, wrongFeedback, elapsedSeconds, totalClues, visibleClues, isPreview, onSaveStateChange]);

  const successTitleText = data.successTitle.trim() || 'Mystère résolu !';
  const wrongMessageText =
    data.wrongAnswerMessage.trim() || 'Ce n’est pas encore ça… Observe bien les indices.';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (status !== 'playing') return;

    const cleanedInput = normalizeWhoAmIAnswer(inputValue);
    if (!cleanedInput) {
      inputRef.current?.focus();
      return;
    }

    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);
    setShowGiveUpConfirm(false);

    if (normalizedAcceptedSet.has(cleanedInput)) {
      setWrongFeedback(null);
      setStatus('solved');
      const timeSpent = Math.max(1, elapsedSeconds);
      if (onComplete) {
        onComplete(0, 0, timeSpent, { moves: nextAttempts });
      }
    } else {
      setWrongFeedback(wrongMessageText);
      setShakeKey((k) => k + 1);
      inputRef.current?.focus();
    }
  };

  const handleRevealNextClue = () => {
    if (status !== 'playing' || !hasMoreClues) return;
    setRevealedCount((prev) => Math.min(totalClues, prev + 1));
    setWrongFeedback(null);
    setShowGiveUpConfirm(false);
    setTimeout(() => {
      latestClueRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  };

  const handleConfirmGiveUp = () => {
    setShowGiveUpConfirm(false);
    setWrongFeedback(null);
    setStatus('gave_up');
  };

  const handleReplay = () => {
    setStatus('playing');
    setRevealedCount(1);
    setInputValue('');
    setAttempts(0);
    setWrongFeedback(null);
    setShakeKey(0);
    setShowGiveUpConfirm(false);
    setImageLoadFailed(false);
    setElapsedSeconds(0);
    setTimeout(() => {
      inputRef.current?.focus();
    }, 50);
  };

  const clueCounterLabel = `${Math.min(revealedCount, totalClues)} ${
    Math.min(revealedCount, totalClues) > 1 ? 'indices' : 'indice'
  } sur ${totalClues}`;

  const renderRevealImage = () => {
    const trimmedUrl = data.revealImageUrl.trim();
    if (!trimmedUrl || imageLoadFailed) return null;
    return (
      <div className="rounded-2xl overflow-hidden border border-[#D4E0DC] bg-white shadow-xs">
        <img
          src={trimmedUrl}
          alt={data.answer ? `Illustration : ${data.answer}` : 'Illustration de la solution'}
          referrerPolicy="no-referrer"
          onError={() => setImageLoadFailed(true)}
          className="w-full max-h-80 object-cover block"
        />
      </div>
    );
  };

  // =========================================================
  // END STATE 1: VICTORY (MYSTERY SOLVED)
  // =========================================================
  if (status === 'solved') {
    return (
      <div className="w-full max-w-2xl mx-auto">
        <div className="relative overflow-hidden bg-[#FAF6EE] border border-[#D4E0DC] rounded-[28px] shadow-sm p-6 sm:p-9 space-y-6">
          {/* Decorative subtle hairline framing */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-3 rounded-[20px] border border-[#C99A3B]/40"
          />

          {/* Star Celebration Header */}
          <div className="relative z-10 text-center space-y-3 pt-2">
            <div className="relative inline-flex items-center justify-center w-24 h-20 mx-auto">
              {/* Gentle animated golden stars */}
              <FourPointStar
                className="whoami-star-bloom whoami-star-twinkle w-5 h-5 text-[#C99A3B] absolute -top-1 left-2"
                style={{ animationDelay: '0.05s' }}
              />
              <FourPointStar
                className="whoami-star-bloom whoami-star-twinkle w-3.5 h-3.5 text-[#F3D27A] absolute top-2 right-1"
                style={{ animationDelay: '0.28s' }}
              />
              <FourPointStar
                className="whoami-star-bloom whoami-star-twinkle w-4 h-4 text-[#C99A3B] absolute bottom-1 right-3"
                style={{ animationDelay: '0.45s' }}
              />
              <FourPointStar
                className="whoami-star-bloom whoami-star-twinkle w-3 h-3 text-[#C99A3B]/80 absolute bottom-2 left-0"
                style={{ animationDelay: '0.18s' }}
              />

              <div className="whoami-star-bloom w-14 h-14 rounded-2xl bg-[#21463A] text-[#F3D27A] flex items-center justify-center shadow-sm border border-[#C99A3B]/45">
                <Sparkles className="w-7 h-7" />
              </div>
            </div>

            <div className="space-y-1.5">
              {title && (
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#5B7269]">
                  {title}
                </p>
              )}
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#1D3B31] tracking-tight">
                {successTitleText}
              </h2>
            </div>
          </div>

          {/* Revealed Answer Card */}
          <div className="relative z-10 bg-white border border-[#D4E0DC] rounded-2xl p-5 sm:p-6 text-center space-y-1.5 shadow-2xs">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#5B7269]">
              La réponse était
            </p>
            <p className="font-serif text-2xl sm:text-3xl font-bold text-[#21463A]">
              {data.answer}
            </p>
          </div>

          {/* Optional Reveal Illustration */}
          <div className="relative z-10">{renderRevealImage()}</div>

          {/* Narrative Conclusion */}
          {data.successMessage.trim() && (
            <div className="relative z-10 bg-[#EEF6F3] border border-[#D4E0DC] rounded-2xl p-5 sm:p-6 text-left space-y-2">
              <div className="flex items-center gap-2 text-[#21463A]">
                <Feather className="w-4 h-4 shrink-0" />
                <span className="text-xs font-bold uppercase tracking-[0.14em]">
                  Épilogue
                </span>
              </div>
              <p className="text-sm sm:text-[15px] text-[#1D3B31] leading-relaxed whitespace-pre-line">
                {data.successMessage}
              </p>
            </div>
          )}

          {/* Solution Explanation (if provided) */}
          {data.solutionExplanation.trim() && (
            <div className="relative z-10 bg-white/80 border border-[#D4E0DC] rounded-2xl p-4 sm:p-5 text-left space-y-1.5">
              <div className="flex items-center gap-2 text-[#5B7269]">
                <BookOpen className="w-4 h-4 shrink-0" />
                <span className="text-xs font-bold uppercase tracking-[0.12em]">
                  Pour en savoir plus
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#395248] leading-relaxed whitespace-pre-line">
                {data.solutionExplanation}
              </p>
            </div>
          )}

          {/* Quiet, Ungraded Summary */}
          <div className="relative z-10 pt-1 text-center">
            <p className="text-xs sm:text-sm text-[#5B7269] font-medium">
              Résolu avec{' '}
              <span className="font-semibold text-[#1D3B31]">
                {revealedCount} {revealedCount > 1 ? 'indices' : 'indice'}
              </span>{' '}
              sur {totalClues} et{' '}
              <span className="font-semibold text-[#1D3B31]">
                {attempts} {attempts > 1 ? 'tentatives' : 'tentative'}
              </span>
              .
            </p>
          </div>

          {/* Action Buttons */}
          <div className="relative z-10 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleReplay}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#21463A] hover:bg-[#1D3B31] text-white text-sm font-semibold transition-colors cursor-pointer active:scale-[0.98]"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Rejouer</span>
            </button>

            {onBackToPortal && (
              <button
                type="button"
                onClick={onBackToPortal}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-white hover:bg-[#EEF6F3] text-[#1D3B31] border border-[#D4E0DC] text-sm font-semibold transition-colors cursor-pointer active:scale-[0.98]"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Retour au Salon de jeux</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================
  // END STATE 2: GAVE UP (NO VICTORY ANIMATION)
  // =========================================================
  if (status === 'gave_up') {
    return (
      <div className="w-full max-w-2xl mx-auto">
        <div className="relative bg-[#FAF6EE] border border-[#D4E0DC] rounded-[28px] shadow-sm p-6 sm:p-9 space-y-6">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-[#EEF6F3] text-[#21463A] border border-[#D4E0DC] flex items-center justify-center mx-auto">
              <Eye className="w-5 h-5" />
            </div>
            {title && (
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#5B7269]">
                {title}
              </p>
            )}
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#1D3B31]">
              La solution du mystère
            </h2>
          </div>

          <div className="bg-white border border-[#D4E0DC] rounded-2xl p-5 sm:p-6 text-center space-y-1.5 shadow-2xs">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#5B7269]">
              Réponse attendue
            </p>
            <p className="font-serif text-2xl sm:text-3xl font-bold text-[#21463A]">
              {data.answer}
            </p>
            {data.acceptedAnswers.length > 0 && (
              <p className="text-xs text-[#6B7E76] pt-1">
                Réponses également acceptées : {data.acceptedAnswers.join(', ')}
              </p>
            )}
          </div>

          {renderRevealImage()}

          {data.solutionExplanation.trim() ? (
            <div className="bg-white/90 border border-[#D4E0DC] rounded-2xl p-5 text-left space-y-2">
              <div className="flex items-center gap-2 text-[#21463A]">
                <BookOpen className="w-4 h-4 shrink-0" />
                <span className="text-xs font-bold uppercase tracking-[0.14em]">
                  Explication
                </span>
              </div>
              <p className="text-sm text-[#2A4239] leading-relaxed whitespace-pre-line">
                {data.solutionExplanation}
              </p>
            </div>
          ) : (
            data.successMessage.trim() && (
              <div className="bg-white/90 border border-[#D4E0DC] rounded-2xl p-5 text-left space-y-2">
                <div className="flex items-center gap-2 text-[#21463A]">
                  <Feather className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-bold uppercase tracking-[0.14em]">
                    À propos de la solution
                  </span>
                </div>
                <p className="text-sm text-[#2A4239] leading-relaxed whitespace-pre-line">
                  {data.successMessage}
                </p>
              </div>
            )
          )}

          {/* Review all clues quietly if desired */}
          <div className="bg-[#EEF6F3]/70 border border-[#D4E0DC] rounded-2xl p-4 sm:p-5 text-left space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#5B7269]">
              Tous les indices de l’énigme
            </p>
            <ol className="space-y-1.5 text-xs sm:text-sm text-[#2A4239] list-decimal list-inside">
              {data.clues.map((clue, idx) => (
                <li key={idx} className="leading-relaxed">
                  {clue}
                </li>
              ))}
            </ol>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleReplay}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#21463A] hover:bg-[#1D3B31] text-white text-sm font-semibold transition-colors cursor-pointer active:scale-[0.98]"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Rejouer</span>
            </button>

            {onBackToPortal && (
              <button
                type="button"
                onClick={onBackToPortal}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-white hover:bg-[#EEF6F3] text-[#1D3B31] border border-[#D4E0DC] text-sm font-semibold transition-colors cursor-pointer active:scale-[0.98]"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Retour au Salon de jeux</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================
  // ACTIVE GAMEPLAY: PROGRESSIVE CLUE RIDDLE
  // =========================================================
  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="relative bg-[#FAF6EE] border border-[#D4E0DC] rounded-[28px] shadow-sm p-5 sm:p-8 space-y-6">
        {/* Cozy Editorial Header */}
        <header className="text-center space-y-2.5 pb-4 border-b border-[#D4E0DC]">
          <div className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-[#EEF6F3] border border-[#D4E0DC] text-[#21463A] mx-auto">
            <HelpCircle className="w-5 h-5" />
          </div>

          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#1D3B31] tracking-tight">
            {title?.trim() || 'Qui suis-je ?'}
          </h2>

          {description?.trim() && (
            <p className="text-sm sm:text-[15px] text-[#4B6158] leading-relaxed max-w-xl mx-auto whitespace-pre-line">
              {description}
            </p>
          )}
        </header>

        {/* Clue Counter & Delicate Step Dots */}
        <div className="flex items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#21463A]">
            <Lightbulb className="w-4 h-4 text-[#C99A3B] shrink-0" />
            <span>Indices dévoilés</span>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-1.5" aria-hidden="true">
              {data.clues.map((_, idx) => (
                <span
                  key={idx}
                  className={`block h-1.5 rounded-full transition-all duration-300 ${
                    idx < revealedCount
                      ? 'w-4 bg-[#21463A]'
                      : 'w-1.5 bg-[#D4E0DC]'
                  }`}
                />
              ))}
            </div>
            <span className="text-xs sm:text-sm font-semibold text-[#395248] tabular-nums">
              {clueCounterLabel}
            </span>
          </div>
        </div>

        {/* Progressive Clue Cards */}
        <div className="space-y-3" aria-live="polite">
          {visibleClues.map((clue, index) => {
            const isNewest = index === visibleClues.length - 1;
            return (
              <div
                key={`clue-${index}`}
                ref={isNewest ? latestClueRef : null}
                className="whoami-clue-enter bg-white border border-[#D4E0DC] rounded-2xl p-4 sm:p-5 shadow-2xs text-left flex items-start gap-3.5 sm:gap-4"
              >
                <div
                  className="shrink-0 w-8 h-8 rounded-xl bg-[#EEF6F3] border border-[#D4E0DC] text-[#21463A] font-serif text-sm font-bold flex items-center justify-center mt-0.5"
                  aria-hidden="true"
                >
                  {index + 1}
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6B8077]">
                    Indice {index + 1}
                  </p>
                  <p className="text-sm sm:text-[15px] text-[#1D3B31] leading-relaxed">
                    {clue}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Answer Input Form */}
        <form onSubmit={handleSubmit} className="space-y-3 pt-1">
          <label
            htmlFor="whoami-answer-input"
            className="block text-left text-xs font-semibold uppercase tracking-[0.14em] text-[#4B6158] px-1"
          >
            Ta proposition
          </label>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              ref={inputRef}
              id="whoami-answer-input"
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Écris ta réponse ici…"
              autoComplete="off"
              spellCheck={false}
              className="flex-1 px-4 py-3.5 rounded-2xl bg-white border border-[#D4E0DC] focus:border-[#21463A] focus:outline-none focus:ring-2 focus:ring-[#21463A]/20 text-sm sm:text-base text-[#1D3B31] placeholder:text-[#8A9D95] transition-all"
            />

            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-[#21463A] hover:bg-[#1D3B31] text-white text-sm font-semibold shadow-2xs transition-colors cursor-pointer active:scale-[0.98] whitespace-nowrap"
            >
              <Send className="w-4 h-4" />
              <span>Valider ma réponse</span>
            </button>
          </div>

          {/* Encouraging Wrong-Answer Feedback (Never auto-reveals a clue) */}
          {wrongFeedback && (
            <div
              key={shakeKey}
              role="status"
              aria-live="polite"
              className="whoami-gentle-shake rounded-2xl bg-white border border-[#C99A3B]/45 px-4 py-3 text-left flex items-start gap-2.5"
            >
              <Sparkles className="w-4 h-4 text-[#B82E3D] shrink-0 mt-0.5" />
              <p className="text-xs sm:text-sm text-[#4A3B2C] leading-relaxed">
                {wrongFeedback}
              </p>
            </div>
          )}
        </form>

        {/* Progressive Clue Reveal & Optional Give-Up Controls */}
        <div className="pt-2 border-t border-[#D4E0DC] space-y-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            {hasMoreClues ? (
              <button
                type="button"
                onClick={handleRevealNextClue}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-[#EEF6F3] hover:bg-[#D4E0DC]/60 text-[#21463A] border border-[#D4E0DC] text-xs sm:text-sm font-semibold transition-colors cursor-pointer active:scale-[0.98]"
              >
                <Lightbulb className="w-4 h-4 text-[#C99A3B]" />
                <span>Découvrir un indice supplémentaire</span>
              </button>
            ) : (
              <p className="text-xs text-[#6B8077] italic text-center sm:text-left py-1">
                Tous les indices ont été dévoilés. Prends ton temps pour réfléchir.
              </p>
            )}

            {data.allowGiveUp && !showGiveUpConfirm && (
              <button
                type="button"
                onClick={() => setShowGiveUpConfirm(true)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium text-[#6B8077] hover:text-[#B82E3D] hover:bg-white/70 transition-colors cursor-pointer"
              >
                <Eye className="w-4 h-4" />
                <span>Voir la solution</span>
              </button>
            )}
          </div>

          {/* Inline Give-Up Confirmation (Iframe-safe, no window.confirm) */}
          {data.allowGiveUp && showGiveUpConfirm && (
            <div className="whoami-clue-enter rounded-2xl bg-white border border-[#D4E0DC] p-4 text-left space-y-3 shadow-2xs">
              <p className="text-xs sm:text-sm text-[#1D3B31] leading-relaxed">
                Souhaites-tu vraiment voir la solution maintenant ? Le mystère sera révélé et la partie en cours se terminera.
              </p>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowGiveUpConfirm(false)}
                  className="px-4 py-2 rounded-xl bg-[#EEF6F3] hover:bg-[#D4E0DC]/60 text-[#1D3B31] text-xs font-semibold transition-colors cursor-pointer"
                >
                  Continuer à chercher
                </button>
                <button
                  type="button"
                  onClick={handleConfirmGiveUp}
                  className="px-4 py-2 rounded-xl bg-[#B82E3D] hover:bg-[#9C2331] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Oui, voir la solution
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
