import React from 'react';
import { Clock, Compass, Lock, Play, Sparkles } from 'lucide-react';
import { AdventureItem, AdventureProgressEntry } from '../../types';
import { DirectText } from './DirectEditPrimitives';
import { getThemeUiTokens, useSiteTheme } from '../../utils/siteTheme';

interface AdventuresShowcaseSectionProps {
  adventures: AdventureItem[];
  progressMap?: Record<string, AdventureProgressEntry>;
  isSubscriber?: boolean;
  isLoggedIn?: boolean;
  onOpenAdventure: (adventure: AdventureItem) => void;
  editing?: boolean;
  title?: string;
  description?: string;
  onChangeTitle?: (value: string) => void;
  onChangeDescription?: (value: string) => void;
}

const DIFFICULTY_LABEL: Record<string, string> = {
  facile: 'Facile',
  intermediaire: 'Intermédiaire',
  difficile: 'Difficile',
  expert: 'Expert',
};

export const AdventuresShowcaseSection: React.FC<AdventuresShowcaseSectionProps> = ({
  adventures,
  progressMap = {},
  isSubscriber = false,
  isLoggedIn = false,
  onOpenAdventure,
  editing = false,
  title = 'Aventures interactives',
  description = 'Ici, découvre toutes les aventures que j’ai créées. Ce sont des jeux qui suivent une suite pour mener à une ou plusieurs solutions, et qui suivent une histoire.',
  onChangeTitle,
  onChangeDescription,
}) => {
  const siteTheme = useSiteTheme();
  const tokens = getThemeUiTokens(siteTheme);
  const published = adventures.filter((a) => a && !a.isDraft);
  if (published.length === 0) return null;

  const coverGrad =
    siteTheme === 'hiver'
      ? 'from-[#2B5B7A] to-[#17354A]'
      : siteTheme === 'classique'
      ? 'from-[#5D3B82] to-[#3B2355]'
      : 'from-[#21463A] to-[#17332A]';
  const progressGrad =
    siteTheme === 'hiver'
      ? 'from-[#2B5B7A] to-[#4E82A6]'
      : siteTheme === 'classique'
      ? 'from-[#5D3B82] to-[#8A5EB0]'
      : 'from-[#21463A] to-[#B82E3D]';

  return (
    <section id="catalogue-aventures" className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div className="space-y-1 flex-1 min-w-0">
          <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#B82E3D]">
            <Compass className="w-4 h-4" />
            <span>Parcours narratifs &amp; Enquêtes</span>
          </div>
          <DirectText
            as="h2"
            editing={editing}
            value={title}
            onChange={(val) => onChangeTitle?.(val)}
            className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1D3B31]"
          />
          <DirectText
            as="p"
            multiline
            editing={editing}
            value={description}
            onChange={(val) => onChangeDescription?.(val)}
            className="text-xs sm:text-sm text-[#5C534A] max-w-2xl"
          />
        </div>
        <span className="text-xs font-black text-[#21463A] bg-[#EEF6F3] border border-[#21463A]/20 px-3.5 py-1.5 rounded-full self-start sm:self-auto shrink-0">
          {published.length} aventure{published.length > 1 ? 's' : ''} disponible{published.length > 1 ? 's' : ''}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {published.map((adv) => {
          const prog = progressMap[adv.id];
          const total = adv.steps.length;
          const done = prog
            ? adv.steps.filter((s) => prog.completedStepIds.includes(s.id)).length
            : 0;
          const pct = total > 0 ? Math.round((done / total) * 100) : 0;
          const started = Boolean(prog && (done > 0 || prog.collectedItems.length > 0));
          const isClubOnly = adv.accessType === 'subscribers';
          const isMembersOnly = adv.accessType === 'members';
          const lockedByAccess =
            (isClubOnly && !isSubscriber) || (isMembersOnly && !isLoggedIn);

          return (
            <article
              key={adv.id}
              onClick={() => onOpenAdventure(adv)}
              className="group bg-[#FAF6EE] hover:bg-white border-2 border-[#C99A3B]/45 hover:border-[#21463A] rounded-[26px] overflow-hidden shadow-xs hover:shadow-lg transition-all cursor-pointer flex flex-col justify-between"
            >
              <div>
                <div className={`relative h-44 bg-gradient-to-br ${coverGrad} overflow-hidden`}>
                  {adv.coverImageUrl ? (
                    <img
                      src={adv.coverImageUrl}
                      alt={adv.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-2" style={{ color: tokens.highlightHex }}>
                      <Compass className="w-12 h-12 opacity-90" />
                      <span className="text-[11px] font-black uppercase tracking-widest opacity-80">
                        Aventure Club Sticky
                      </span>
                    </div>
                  )}

                  <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                    <span
                      className={`px-2.5 py-1 rounded-full ${tokens.primaryBgClass}/90 backdrop-blur-xs text-[10px] font-black uppercase tracking-wider border border-white/25`}
                      style={{ color: tokens.highlightHex }}
                    >
                      {total} étape{total > 1 ? 's' : ''}
                    </span>
                    {adv.difficulty && (
                      <span className="px-2.5 py-1 rounded-full bg-white/90 text-[#1D3B31] text-[10px] font-black">
                        {DIFFICULTY_LABEL[adv.difficulty] || adv.difficulty}
                      </span>
                    )}
                  </div>

                  <div className="absolute top-3 right-3">
                    {isClubOnly ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#B82E3D] text-white text-[10px] font-black shadow-xs">
                        {lockedByAccess ? <Lock className="w-3 h-3" /> : <Sparkles className="w-3 h-3" />}
                        <span>Mail Club</span>
                      </span>
                    ) : isMembersOnly ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-600 text-white text-[10px] font-black shadow-xs">
                        <span>Membres</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-700 text-white text-[10px] font-black shadow-xs">
                        <span>Gratuit</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-5 space-y-2.5 text-left">
                  <div className="flex items-center gap-2 text-[11px] font-bold text-[#8C641D]">
                    {adv.estimatedDuration && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{adv.estimatedDuration}</span>
                      </span>
                    )}
                  </div>

                  <h3 className="text-lg font-black text-[#1D3B31] leading-snug group-hover:text-[#B82E3D] transition-colors">
                    {adv.title}
                  </h3>

                  {adv.description && (
                    <p className="text-xs text-[#5C534A] leading-relaxed line-clamp-3">
                      {adv.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="px-5 pb-5 space-y-3">
                {/* Progress bar */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-black text-[#1D3B31]">
                    <span>{prog?.completedAt ? 'Aventure terminée' : started ? 'En cours' : 'Nouvelle aventure'}</span>
                    <span>{pct}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#E5DDD0] overflow-hidden">
                    <div
                      className={`h-full bg-gradient-to-r ${progressGrad} rounded-full transition-all`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="w-full py-2.5 rounded-xl bg-[#21463A] group-hover:bg-[#B82E3D] text-white text-xs font-black flex items-center justify-center gap-1.5 transition-colors">
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>
                    {prog?.completedAt
                      ? 'Revoir l’aventure'
                      : started
                      ? 'Reprendre mon aventure'
                      : 'Découvrir l’aventure'}
                  </span>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
