import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Check,
  Lock,
  Sparkles,
  Stamp,
  Unlock,
  X,
} from 'lucide-react';
import type {
  CachetsProgressState,
  PostChristmasCalendarConfig,
  PostChristmasDayItem,
} from '../../types';
import { validateFinalePhrase } from '../../utils/cachetsChallengeUtils';

interface CachetsRegistryModalProps {
  open: boolean;
  config: PostChristmasCalendarConfig;
  progress: CachetsProgressState;
  unlockedDays: Set<number>;
  isSignedIn: boolean;
  isTestMode?: boolean;
  onClose: () => void;
  onOpenDay: (dayItem: PostChristmasDayItem) => void;
  onMarkMilestoneRead?: (count: number) => void;
  onSolveFinale: () => void;
}

export const CachetsRegistryModal: React.FC<CachetsRegistryModalProps> = ({
  open,
  config,
  progress,
  unlockedDays,
  isSignedIn,
  isTestMode = false,
  onClose,
  onOpenDay,
  onMarkMilestoneRead,
  onSolveFinale,
}) => {
  const [phraseInput, setPhraseInput] = useState('');
  const [phraseError, setPhraseError] = useState<string | null>(null);

  const solvedCount = Object.keys(progress.solvedDays || {}).length;
  const totalCount = config.collection?.total || config.days.length || 15;
  const milestones = config.collection?.milestones || [];
  const finale = config.finale;

  useEffect(() => {
    if (!open) return;
    setPhraseError(null);
    if (!onMarkMilestoneRead) return;
    milestones.forEach((m) => {
      if (solvedCount >= m.count && !progress.milestonesRead.includes(m.count)) {
        onMarkMilestoneRead(m.count);
      }
    });
  }, [open, solvedCount, milestones, progress.milestonesRead, onMarkMilestoneRead]);

  const orderedDays = useMemo(
    () => [...config.days].sort((a, b) => a.day - b.day),
    [config.days]
  );

  if (!open) return null;

  const progressPct = Math.min(100, Math.round((solvedCount / Math.max(1, totalCount)) * 100));
  const finaleReq = finale?.requiresCompletedDays || totalCount;
  const canAttemptFinale = solvedCount >= finaleReq;

  const handleFinaleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!finale || !canAttemptFinale || progress.finaleSolved) return;
    if (validateFinalePhrase(finale, phraseInput)) {
      setPhraseError(null);
      onSolveFinale();
    } else {
      setPhraseError(
        'Ce n’est pas encore la phrase secrète. Lis les 15 lettres de tes cachets dans l’ordre des dates !'
      );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={config.collection?.title || 'Ma collection de cachets'}
      className="fixed inset-0 z-[80] bg-[#1E1B18]/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl bg-[#FFFDF9] border border-[#D4E0DC] rounded-3xl shadow-2xl overflow-hidden my-auto flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 bg-gradient-to-r from-[#21463A] to-[#2B594B] text-white flex items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <p className="text-[11px] font-semibold text-[#FDEEC8] uppercase tracking-wider inline-flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" />
              <span>{config.title || '15 jours de jeux à Valbrume'}</span>
            </p>
            <h3 className="font-editorial text-xl sm:text-2xl font-bold truncate">
              {config.collection?.title || 'Ma collection de cachets'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] rounded-xl text-white/80 hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer"
            aria-label="Fermer ma collection de cachets"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-6">
          {/* Progress Summary + Storage note */}
          <div className="p-4 rounded-2xl bg-[#EEF6F3] border border-[#D4E0DC] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-semibold text-[#21463A]">
              <span className="inline-flex items-center gap-1.5">
                <Stamp className="w-4 h-4 text-[#C99A3B]" />
                <span>{config.collection?.counterLabel || 'Cachets retrouvés'}</span>
              </span>
              <span className="tabular-nums font-bold">
                {solvedCount} / {totalCount}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-white overflow-hidden border border-[#D4E0DC]/70">
              <div
                className="h-full bg-gradient-to-r from-[#21463A] via-[#3A6B5C] to-[#C99A3B] rounded-full transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="text-[11px] text-[#4E463E]">
              {isTestMode
                ? 'Mode Test administrateur actif : ta progression de test est séparée de celle des visiteurs.'
                : isSignedIn
                ? 'Ta progression est enregistrée sur ton compte et conservée sur cet appareil.'
                : 'Ta progression reste enregistrée sur cet appareil, sans avoir besoin de compte.'}
            </p>
          </div>

          {/* 15 CSS Postal Stamps Grid (in chronological order, unwon veiled) */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-editorial text-base sm:text-lg font-bold text-[#21463A]">
                Album des 15 cachets d’hiver
              </h4>
              <span className="text-[11px] text-[#5C534A]">
                Les lettres révélées forment un mot de passe secret.
              </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
              {orderedDays.map((dayItem) => {
                const isSolved = Boolean(progress.solvedDays?.[String(dayItem.day)]);
                const isAvailable = unlockedDays.has(dayItem.day);
                const stamp = dayItem.stamp;

                return (
                  <button
                    key={dayItem.day}
                    type="button"
                    disabled={!isAvailable}
                    onClick={() => {
                      if (isAvailable) {
                        onClose();
                        onOpenDay(dayItem);
                      }
                    }}
                    className={`group rounded-2xl p-2.5 border-2 text-center flex flex-col items-center justify-between min-h-[112px] transition-all ${
                      isSolved
                        ? 'bg-[#FFFDF4] border-dashed border-[#C99A3B] shadow-2xs hover:-translate-y-0.5 cursor-pointer'
                        : isAvailable
                        ? 'bg-white border-dashed border-[#D4E0DC] hover:border-[#21463A] cursor-pointer'
                        : 'bg-[#FAF8F5] border-dashed border-[#E5DDD0] opacity-75 cursor-not-allowed'
                    }`}
                  >
                    <div className="w-full flex items-center justify-between text-[10px] font-bold text-[#6E655B] tabular-nums">
                      <span>#{String(dayItem.day).padStart(2, '0')}</span>
                      <span>{dayItem.date || ''}</span>
                    </div>

                    {isSolved && stamp ? (
                      <>
                        <div className="w-10 h-10 rounded-full bg-[#FAF2DB] border border-[#C99A3B]/60 flex items-center justify-center text-xl">
                          {stamp.emoji}
                        </div>
                        <div className="space-y-1 w-full">
                          <p className="text-[11px] font-bold text-[#21463A] leading-tight line-clamp-1">
                            {stamp.label}
                          </p>
                          <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md bg-[#21463A] text-white font-mono text-xs font-bold">
                            {stamp.letter}
                          </span>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="w-10 h-10 rounded-full bg-[#EFEAE1] border border-[#D6CEC2] flex items-center justify-center text-xs font-bold text-[#7B7268]">
                          {isAvailable ? '?' : <Lock className="w-3.5 h-3.5" />}
                        </div>
                        <div className="space-y-0.5">
                          <p className="text-[10px] font-semibold text-[#7B7268]">
                            {isAvailable ? 'À débloquer' : 'Patience'}
                          </p>
                          <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md bg-[#EFEAE1] text-[#7B7268] font-mono text-[11px] font-bold">
                            ?
                          </span>
                        </div>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Chronological Letters Ribbon */}
          <div className="p-3.5 rounded-2xl bg-[#FAF6EE] border border-[#E5DDD0] space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#5C534A]">
              Suite des lettres dans l’ordre des dates
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              {orderedDays.map((dayItem) => {
                const isSolved = Boolean(progress.solvedDays?.[String(dayItem.day)]);
                return (
                  <span
                    key={dayItem.day}
                    className={`w-7 h-8 rounded-lg border font-mono text-sm font-bold flex items-center justify-center ${
                      isSolved
                        ? 'bg-[#21463A] border-[#21463A] text-white'
                        : 'bg-white border-[#D6CEC2] text-[#9E9487]'
                    }`}
                  >
                    {isSolved ? dayItem.stamp?.letter || '?' : '?'}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Milestones (5, 10, 15) — readable anytime once unlocked */}
          {milestones.length > 0 && (
            <div className="space-y-3">
              <h4 className="font-editorial text-base sm:text-lg font-bold text-[#21463A]">
                Feuillets du registre (paliers 5, 10 et 15)
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {milestones.map((m) => {
                  const unlocked = solvedCount >= m.count;
                  const optionalReward = config.collection?.optionalRewards?.find(
                    (r) => r.count === m.count && r.enabled && r.promoCode.trim()
                  );
                  return (
                    <div
                      key={m.count}
                      className={`p-4 rounded-2xl border space-y-2 ${
                        unlocked
                          ? 'bg-[#FFFDF4] border-[#C99A3B]/80'
                          : 'bg-[#FAF8F5] border-[#E5DDD0] opacity-85'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#9C6F16]">
                          Palier {m.count} cachets
                        </span>
                        {unlocked ? (
                          <Unlock className="w-4 h-4 text-[#21463A]" />
                        ) : (
                          <Lock className="w-4 h-4 text-[#7B7268]" />
                        )}
                      </div>
                      <h5 className="font-editorial text-sm font-bold text-[#1E1B18]">
                        {m.title}
                      </h5>
                      {unlocked ? (
                        <div className="space-y-2">
                          <p className="text-xs text-[#37322D] leading-relaxed">
                            {m.message}
                          </p>
                          {optionalReward && (
                            <div className="p-2 rounded-xl bg-[#EEF6F3] border border-[#D4E0DC] text-[11px] text-[#21463A]">
                              <span className="font-semibold">{optionalReward.label} : </span>
                              <span className="font-mono font-bold">{optionalReward.promoCode}</span>
                            </div>
                          )}
                        </div>
                      ) : (
                        <p className="text-xs text-[#7B7268]">
                          Encore {m.count - solvedCount} cachet{m.count - solvedCount > 1 ? 's' : ''} pour lire ce feuillet.
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Finale (Requires 15 completed days + secret phrase validation) */}
          {finale && (
            <div className="p-5 rounded-2xl border-2 border-[#21463A]/30 bg-gradient-to-br from-[#F4F9F7] to-[#FFFDF9] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#B82E3D]">
                    Courrier final
                  </p>
                  <h4 className="font-editorial text-lg sm:text-xl font-bold text-[#21463A]">
                    {finale.title}
                  </h4>
                </div>
                {progress.finaleSolved && (
                  <span className="px-3 py-1 rounded-full bg-[#C99A3B] text-white text-xs font-bold inline-flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5" />
                    <span>{finale.badge}</span>
                  </span>
                )}
              </div>

              {!canAttemptFinale ? (
                <p className="text-xs sm:text-sm text-[#4E463E]">
                  Réunis d’abord les {finaleReq} cachets d’hiver ({solvedCount}/{finaleReq} retrouvés) pour déverrouiller le dernier message du village.
                </p>
              ) : progress.finaleSolved ? (
                /* Pure CSS Finale Certificate (accessible whenever reopening) */
                <div className="p-5 rounded-2xl bg-[#FFFDF4] border-2 border-dashed border-[#C99A3B] space-y-3 text-center">
                  <div className="w-12 h-12 rounded-full bg-[#21463A] text-white flex items-center justify-center mx-auto shadow-xs">
                    <Sparkles className="w-6 h-6 text-[#FDEEC8]" />
                  </div>
                  <p className="text-xs font-bold uppercase tracking-widest text-[#9C6F16]">
                    {finale.badge}
                  </p>
                  <h5 className="font-editorial text-xl font-bold text-[#21463A]">
                    {finale.successTitle}
                  </h5>
                  <p className="text-xs sm:text-sm text-[#37322D] leading-relaxed max-w-xl mx-auto">
                    {finale.message}
                  </p>
                  {finale.rewardEnabled && finale.rewardCode && finale.rewardCode.trim() && (
                    <div className="inline-block mt-2 px-4 py-2 rounded-xl bg-[#EEF6F3] border border-[#D4E0DC] text-xs font-bold text-[#21463A]">
                      {finale.rewardLabel || 'Récompense'} :{' '}
                      <span className="font-mono">{finale.rewardCode}</span>
                    </div>
                  )}
                </div>
              ) : (
                <form onSubmit={handleFinaleSubmit} className="space-y-3">
                  <p className="text-xs sm:text-sm text-[#37322D] leading-relaxed">
                    {finale.prompt}
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      value={phraseInput}
                      onChange={(e) => {
                        setPhraseInput(e.target.value);
                        setPhraseError(null);
                      }}
                      placeholder="Saisis la phrase secrète…"
                      className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl border border-[#D4E0DC] bg-white text-sm font-semibold text-[#1E1B18] focus:outline-none focus:ring-2 focus:ring-[#21463A]"
                    />
                    <button
                      type="submit"
                      className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#21463A] hover:bg-[#19362C] text-white text-xs sm:text-sm font-bold cursor-pointer inline-flex items-center justify-center gap-2 shrink-0"
                    >
                      <Check className="w-4 h-4" />
                      <span>Ouvrir le dernier message</span>
                    </button>
                  </div>
                  {phraseError && (
                    <p className="text-xs font-semibold text-rose-700">{phraseError}</p>
                  )}
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
