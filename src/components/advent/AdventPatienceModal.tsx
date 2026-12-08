import React, { useEffect } from 'react';
import { Lock, Sparkles, X, Calendar } from 'lucide-react';

interface AdventPatienceModalProps {
  dayNum: number;
  monthLabel: string;
  targetYear: number;
  targetMonthIndex: number;
  isDraft?: boolean;
  itemNoun?: 'boule' | 'case';
  onClose: () => void;
}

export const AdventPatienceModal: React.FC<AdventPatienceModalProps> = ({
  dayNum,
  monthLabel,
  targetYear,
  targetMonthIndex,
  isDraft = false,
  itemNoun = 'boule',
  onClose,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const now = new Date();
  const todayMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  );
  const targetMidnight = new Date(targetYear, targetMonthIndex, dayNum);
  const diffDays = Math.round(
    (targetMidnight.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24)
  );

  const dayFormatted = dayNum === 1 ? '1er' : String(dayNum);
  const subjectLabel =
    dayNum === 24
      ? 'L’étoile n° 24'
      : itemNoun === 'boule'
      ? `La boule n° ${dayNum}`
      : `La case n° ${dayNum}`;

  const countdownLabel =
    diffDays === 1
      ? 'Encore 1 petit dodo (c’est pour demain !)'
      : diffDays > 1
      ? `Encore ${diffDays} jours à patienter !`
      : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="advent-patience-title"
      className="fixed inset-0 z-50 bg-[#1E1B18]/50 backdrop-blur-xs flex items-center justify-center p-4 cursor-pointer"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-sm rounded-[28px] border-2 border-[#DFB342] bg-gradient-to-b from-[#FFFFFF] via-[#FFFDF9] to-[#FDF6E8] shadow-2xl p-6 sm:p-7 text-center cursor-default animate-advent-unwrap"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer"
          className="absolute top-3.5 right-3.5 p-1.5 rounded-full bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#E5DDD0] text-[#5C534A] cursor-pointer transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Festive Locked Emblem */}
        <div className="relative w-16 h-16 mx-auto mb-4 flex items-center justify-center">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#C5384B] to-[#9E2436] border-2 border-[#DFB342] shadow-md flex items-center justify-center text-white">
            <span className="font-editorial text-xl font-extrabold tabular-nums">
              {dayNum}
            </span>
          </div>
          <span className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#FDF3DF] border-2 border-[#DFB342] text-[#9E2436] flex items-center justify-center shadow-sm">
            <Lock className="w-3.5 h-3.5" />
          </span>
        </div>

        <p className="text-[11px] font-bold uppercase tracking-widest text-[#215847] inline-flex items-center gap-1 mb-1">
          <Sparkles className="w-3.5 h-3.5 text-[#DFB342]" />
          <span>Calendrier de l’Avent</span>
        </p>

        <h3
          id="advent-patience-title"
          className="font-editorial text-2xl font-bold text-[#B5354B] leading-tight"
        >
          Patience !
        </h3>

        <p className="mt-2.5 text-sm sm:text-base font-semibold text-[#1E1B18] leading-snug text-balance">
          {isDraft
            ? `${subjectLabel} du ${dayFormatted} ${monthLabel} est encore en cours de préparation à l’atelier.`
            : `${subjectLabel} s’ouvrira le ${dayFormatted} ${monthLabel}.`}
        </p>

        {!isDraft && countdownLabel && (
          <p className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FDF3DF] border border-[#DFB342]/70 text-xs font-bold text-[#215847]">
            <Calendar className="w-3.5 h-3.5 text-[#B5354B]" />
            <span>{countdownLabel}</span>
          </p>
        )}

        <p className="mt-3 text-xs text-[#6E655B] leading-relaxed">
          Reviens le jour J pour découvrir la surprise cachée à l’intérieur !
        </p>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full py-2.5 px-6 bg-[#B5354B] hover:bg-[#992330] text-white text-sm font-semibold rounded-xl shadow-sm transition-colors cursor-pointer min-h-[44px]"
        >
          Compris !
        </button>
      </div>
    </div>
  );
};
