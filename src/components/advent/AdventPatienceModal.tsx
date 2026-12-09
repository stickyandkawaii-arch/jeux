import React, { useEffect } from 'react';
import { Lock, Sparkles, X, Calendar } from 'lucide-react';
import {
  FestiveModalGarland,
  FestiveCornerHolly,
  FestiveSnowCapTop,
  FestiveSnowCornerBottom,
  FestiveSnowflakeBorderOverlay,
} from './FestiveDecors';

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
      className="fixed inset-0 z-50 bg-[#0E241C]/65 backdrop-blur-xs flex items-center justify-center p-4 cursor-pointer"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-sm animate-advent-unwrap cursor-default"
      >
        {/* Top fluffy snow cap overhanging upper border */}
        <div className="pointer-events-none select-none px-4 -mb-2.5 relative z-30">
          <FestiveSnowCapTop className="h-4 sm:h-5" />
        </div>

        <div className="relative rounded-[28px] border-[3px] border-[#143D2E] ring-2 ring-[#F3C95E] bg-gradient-to-b from-[#FFFFFF] via-[#FBF7F0] to-[#EDF5F0] shadow-[0_22px_50px_rgba(12,35,26,0.45),0_0_0_3px_rgba(255,255,255,0.72)] overflow-hidden">
          <FestiveSnowflakeBorderOverlay compact />

          {/* Pine garland banner */}
          <div className="relative w-full overflow-hidden bg-gradient-to-r from-[#12382A] via-[#1B4D3B] to-[#12382A] pt-1 select-none">
            <FestiveModalGarland className="h-6" />
          </div>

          {/* Christmas Crimson Header Band */}
          <div className="relative bg-gradient-to-r from-[#9E1F2E] via-[#B82E3D] to-[#911927] border-b-2 border-[#F3C95E] px-5 pt-4 pb-6 text-center text-white">
            <FestiveCornerHolly
              position="top-left"
              size={34}
              className="absolute top-0.5 left-0.5 opacity-80 pointer-events-none"
            />
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer"
              className="absolute top-2.5 right-2.5 z-30 p-1.5 rounded-xl bg-white/95 hover:bg-[#FDF3DF] border border-[#F3C95E] text-[#143D2E] hover:text-[#9E1F2E] cursor-pointer transition-colors shadow-xs"
            >
              <X className="w-4 h-4" />
            </button>

            <p className="text-[11px] font-bold uppercase tracking-widest text-[#FFE484] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#FFE484]" />
              <span>Calendrier de l’Avent</span>
            </p>

            {/* Festive Locked Ornament */}
            <div className="relative w-16 h-16 mx-auto mt-3 flex items-center justify-center">
              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#1B4D3B] to-[#113326] border-2 border-[#F3C95E] shadow-md flex items-center justify-center text-white ring-2 ring-white/25">
                <span className="font-editorial text-xl font-extrabold tabular-nums">
                  {dayNum}
                </span>
              </div>
              <span className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#FDF3DF] border-2 border-[#F3C95E] text-[#9E1F2E] flex items-center justify-center shadow-sm">
                <Lock className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>

          {/* Body */}
          <div className="relative p-6 pt-5 pb-7 text-center">
            <h3
              id="advent-patience-title"
              className="font-editorial text-2xl font-bold text-[#9E1F2E] leading-tight"
            >
              Patience !
            </h3>

            <p className="mt-2.5 text-sm sm:text-base font-semibold text-[#1E1B18] leading-snug text-balance">
              {isDraft
                ? `${subjectLabel} du ${dayFormatted} ${monthLabel} est encore en cours de préparation à l’atelier.`
                : `${subjectLabel} s’ouvrira le ${dayFormatted} ${monthLabel}.`}
            </p>

            {!isDraft && countdownLabel && (
              <div className="mt-3.5 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#1B4D3B]/25 text-xs font-bold text-[#143D2E] shadow-2xs">
                <Calendar className="w-3.5 h-3.5 text-[#B5354B] shrink-0" />
                <span>{countdownLabel}</span>
              </div>
            )}

            <p className="mt-3 text-xs text-[#5C534A] leading-relaxed">
              Reviens le jour J pour découvrir la surprise cachée à l’intérieur !
            </p>

            <button
              type="button"
              onClick={onClose}
              className="mt-5 relative z-30 w-full py-2.5 px-6 bg-gradient-to-r from-[#143D2E] via-[#1B4D3B] to-[#143D2E] hover:from-[#9E1F2E] hover:via-[#B82E3D] hover:to-[#9E1F2E] text-white text-sm font-semibold rounded-xl border border-[#F3C95E]/70 shadow-sm transition-all cursor-pointer min-h-[44px]"
            >
              Compris !
            </button>
          </div>

          {/* Bottom corner snow drifts */}
          <FestiveSnowCornerBottom
            side="left"
            className="absolute bottom-0 left-0 z-10 pointer-events-none"
          />
          <FestiveSnowCornerBottom
            side="right"
            className="absolute bottom-0 right-0 z-10 pointer-events-none"
          />
        </div>
      </div>
    </div>
  );
};
