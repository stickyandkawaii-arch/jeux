import React, { useState } from 'react';
import { Clock, Compass, FileText, Lock, Play, Settings2 } from 'lucide-react';
import { AdventureItem, AdventureProgressEntry } from '../../types';
import { getThemeUiTokens, useSiteTheme } from '../../utils/siteTheme';

interface AdventureCatalogCardProps {
  adventure: AdventureItem;
  progress?: AdventureProgressEntry | null;
  layout?: 'vertical' | 'horizontal';
  isLocked?: boolean;
  canEdit?: boolean;
  onOpenAdventure: (adventure: AdventureItem) => void;
  onManageAdventure?: (adventure: AdventureItem) => void;
}

const DIFFICULTY_LABEL: Record<string, string> = {
  facile: 'Facile',
  intermediaire: 'Intermédiaire',
  difficile: 'Difficile',
  expert: 'Expert',
};

export const AdventureCatalogCard: React.FC<AdventureCatalogCardProps> = ({
  adventure,
  progress,
  layout = 'vertical',
  isLocked = false,
  canEdit = false,
  onOpenAdventure,
  onManageAdventure,
}) => {
  const [imgError, setImgError] = useState(false);
  const siteTheme = useSiteTheme();
  const tokens = getThemeUiTokens(siteTheme);

  const coverGradientClass =
    siteTheme === 'hiver'
      ? 'from-[#2B5B7A] via-[#224A65] to-[#17354A]'
      : siteTheme === 'classique'
      ? 'from-[#5D3B82] via-[#4C2F6B] to-[#3B2355]'
      : 'from-[#21463A] via-[#1B3A30] to-[#132922]';
  const imageOverlayClass =
    siteTheme === 'hiver'
      ? 'from-[#17354A]/85 via-[#17354A]/25'
      : siteTheme === 'classique'
      ? 'from-[#3B2355]/85 via-[#3B2355]/25'
      : 'from-[#132922]/85 via-[#132922]/25';
  const footerGradientClass =
    siteTheme === 'hiver'
      ? 'from-[#EBF4FA] via-[#F4FAFD] to-[#FFFFFF]'
      : siteTheme === 'classique'
      ? 'from-[#EFE7F8] via-[#F7F2FC] to-[#FFFFFF]'
      : 'from-[#EEF6F3] via-[#FAF6EE] to-[#FDFBF7]';
  const progressGradientClass =
    siteTheme === 'hiver'
      ? 'from-[#2B5B7A] to-[#4E82A6]'
      : siteTheme === 'classique'
      ? 'from-[#5D3B82] to-[#8A5EB0]'
      : 'from-[#21463A] to-[#B82E3D]';

  const totalSteps = adventure.steps?.length || 0;
  const completedCount = progress
    ? adventure.steps.filter((s) => (progress.completedStepIds || []).includes(s.id)).length
    : 0;
  const percent =
    totalSteps > 0 ? Math.min(100, Math.round((completedCount / totalSteps) * 100)) : 0;
  const hasProgress = completedCount > 0 || Boolean(progress?.completedAt);

  const isClubOnly = adventure.accessType === 'subscribers';
  const isMembersOnly = adventure.accessType === 'members';
  const accessLabel = isClubOnly
    ? 'Mail Club Sticky'
    : isMembersOnly
    ? 'Membres'
    : 'Gratuit';
  const accessTone = isClubOnly
    ? 'text-[#8F2432]'
    : isMembersOnly
    ? 'text-[#8C641D]'
    : 'text-[#1B4332]';

  const difficultyLabel = adventure.difficulty
    ? DIFFICULTY_LABEL[adventure.difficulty] || adventure.difficulty
    : null;

  const ctaLabel = canEdit
    ? 'Ouvrir l’aventure'
    : progress?.completedAt
    ? 'Revoir l’aventure'
    : completedCount > 0
    ? 'Reprendre l’aventure'
    : 'Découvrir l’aventure';

  const coverBlock = (
    <div
      className={`relative overflow-hidden rounded-xl border border-[#C6D8E3] bg-gradient-to-br ${coverGradientClass} ${
        layout === 'horizontal' ? 'h-44 sm:h-full sm:min-h-[190px]' : 'h-36'
      }`}
    >
      {adventure.coverImageUrl && !imgError ? (
        <>
          <img
            src={adventure.coverImageUrl}
            alt={adventure.title}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
          />
          <div className={`absolute inset-0 bg-gradient-to-t ${imageOverlayClass} to-transparent`} />
        </>
      ) : (
        <div
          className="w-full h-full flex flex-col items-center justify-center p-4 relative"
          style={{ color: tokens.highlightHex }}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 120 80"
            className="absolute inset-0 w-full h-full opacity-15 pointer-events-none"
            preserveAspectRatio="xMidYMid slice"
          >
            <path
              d="M8 62 Q 36 24, 62 46 T 112 22"
              fill="none"
              stroke={tokens.highlightHex}
              strokeWidth="2"
              strokeDasharray="4 4"
            />
            <circle cx="14" cy="58" r="3" fill={tokens.highlightHex} />
            <circle cx="62" cy="46" r="3" fill={tokens.highlightHex} />
            <circle cx="108" cy="24" r="3.5" fill={tokens.highlightHex} />
          </svg>
          <Compass className="w-10 h-10 opacity-95 mb-1.5" />
          <span className="text-[11px] font-semibold tracking-wide text-[#FAF6EE]/90">
            Parcours en {totalSteps} étape{totalSteps > 1 ? 's' : ''}
          </span>
        </div>
      )}

      <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 text-[11px] font-semibold text-[#FAF6EE]">
        <span className="truncate">
          {totalSteps} étape{totalSteps > 1 ? 's' : ''}
          {difficultyLabel ? ` · ${difficultyLabel}` : ''}
        </span>
        {isLocked && (
          <span className="inline-flex items-center gap-1 shrink-0" style={{ color: tokens.highlightHex }}>
            <Lock className="w-3 h-3" />
            <span>Club</span>
          </span>
        )}
      </div>
    </div>
  );

  const bodyContent = (
    <div className="flex flex-col justify-between gap-3 flex-1 min-w-0">
      <div className="space-y-2">
        {/* Unboxed editorial metadata line */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] leading-snug">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[#5C534A] min-w-0">
            <span className="font-bold text-[#21463A]">Aventure</span>
            <span aria-hidden="true" className="text-[#D6CEC2]">·</span>
            <span className={`font-semibold whitespace-nowrap ${accessTone}`}>{accessLabel}</span>
            {adventure.estimatedDuration && (
              <>
                <span aria-hidden="true" className="text-[#D6CEC2]">·</span>
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <Clock className="w-3 h-3 text-[#8C641D]" />
                  {adventure.estimatedDuration}
                </span>
              </>
            )}
          </div>

          {canEdit && (
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap ${
                adventure.isDraft ? 'text-[#8C641D]' : 'text-[#1B4332]'
              }`}
            >
              <FileText className="w-3 h-3" />
              <span>{adventure.isDraft ? 'Brouillon' : 'En ligne'}</span>
            </span>
          )}
        </div>

        <h3 className="font-editorial text-lg font-semibold text-[#1D3B31] group-hover:text-[#B82E3D] transition-colors leading-snug">
          {adventure.title}
        </h3>

        {adventure.description && (
          <p className="text-xs text-[#5C534A] leading-relaxed line-clamp-2">
            {adventure.description}
          </p>
        )}
      </div>

      {!canEdit && hasProgress && (
        <div className="space-y-1 pt-1">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#1D3B31] tabular-nums">
            <span>
              {progress?.completedAt
                ? 'Aventure terminée'
                : `${completedCount} / ${totalSteps} étape${totalSteps > 1 ? 's' : ''}`}
            </span>
            <span>{percent}%</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[#E5DDD0] overflow-hidden">
            <div
              className={`h-full bg-gradient-to-r ${progressGradientClass} rounded-full transition-all`}
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );

  return (
    <article
      onClick={() => onOpenAdventure(adventure)}
      className="group bg-white hover:bg-[#FDFBF7] border border-[#A8C1D0] hover:border-[#4E82A6] rounded-[20px] overflow-hidden shadow-[0_3px_12px_rgba(33,67,92,0.08)] hover:shadow-[0_6px_18px_rgba(33,67,92,0.12)] transition-all cursor-pointer flex flex-col justify-between h-full"
    >
      {/* Clear top header bar unmistakably identifying this item as an Adventure */}
      <div className={`${tokens.primaryBgClass} text-[#FAF6EE] px-4 py-1.5 flex items-center justify-between gap-2 text-[11px] font-bold`}>
        <span className="inline-flex items-center gap-1.5 truncate">
          <Compass className="w-3.5 h-3.5 shrink-0" style={{ color: tokens.highlightHex }} />
          <span className="truncate">Aventure interactive</span>
        </span>
        <span className="tabular-nums whitespace-nowrap shrink-0" style={{ color: tokens.highlightHex }}>
          {totalSteps} étape{totalSteps > 1 ? 's' : ''}
        </span>
      </div>

      {layout === 'horizontal' ? (
        <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-12 gap-4 sm:gap-5 items-stretch flex-1">
          <div className="sm:col-span-5">{coverBlock}</div>
          <div className="sm:col-span-7 flex flex-col justify-between">{bodyContent}</div>
        </div>
      ) : (
        <div className="p-4 flex flex-col gap-3 flex-1">
          {coverBlock}
          {bodyContent}
        </div>
      )}

      {/* Matching footer action bar */}
      <div className="mt-auto bg-gradient-to-r from-[#EBF4FA] via-[#F4FAFD] to-[#FFFFFF] px-4 py-2.5 border-t border-[#C4D7E3] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenAdventure(adventure);
          }}
          className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[40px] bg-[#21463A] hover:bg-[#B82E3D] text-white border border-[#C99A3B]/40 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-2xs"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>{ctaLabel}</span>
        </button>

        {canEdit && onManageAdventure ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onManageAdventure(adventure);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-[#FAF6EE] text-[#1D3B31] border border-[#C99A3B]/45 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Settings2 className="w-3.5 h-3.5 text-[#21463A]" />
            <span>Gérer</span>
          </button>
        ) : (
          <span className="text-[11px] font-medium text-[#5C534A] truncate">
            Parcours multi-jeux
          </span>
        )}
      </div>
    </article>
  );
};
