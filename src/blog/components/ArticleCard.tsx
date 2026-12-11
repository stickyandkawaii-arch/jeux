import React from 'react';
import { Clock, Calendar, ArrowRight } from 'lucide-react';
import { Article } from '../types';
import { useSiteTheme } from '../../utils/siteTheme';
import { CandyCaneRibbonTrim, HollySprigCorner } from '../../components/common/ChristmasThemeDecor';

interface ArticleCardProps {
  article: Article;
  onReadArticle: (article: Article) => void;
}

export const ArticleCard: React.FC<ArticleCardProps> = ({
  article,
  onReadArticle,
}) => {
  const siteTheme = useSiteTheme();
  const isNoel = siteTheme === 'noel';
  const isHiver = siteTheme === 'hiver';

  const getCategoryStyles = (categoryName: string) => {
    switch (categoryName) {
      case 'Coulisses & Créations':
        return isNoel
          ? 'bg-[#FFF5F5]/95 text-[#21463A] border-[#EAC8CB]'
          : 'bg-[#EEF6F3]/95 text-[#21463A] border-[#C8DCD4]';
      case 'Actus Boutique':
        return 'bg-[#FFF1F2]/95 text-[#B82E3D] border-[#F4C7CD]';
      case 'Tutoriels':
        return 'bg-[#FDF6E7]/95 text-[#8F6519] border-[#EAD4A2]';
      case 'Gazettes':
        return 'bg-[#E9F3EE]/95 text-[#1D4A3A] border-[#BED8CB]';
      default: {
        const palettes = [
          'bg-[#EEF6F3]/95 text-[#21463A] border-[#C8DCD4]',
          'bg-[#FFF1F2]/95 text-[#B82E3D] border-[#F4C7CD]',
          'bg-[#FDF6E7]/95 text-[#8F6519] border-[#EAD4A2]',
          'bg-[#E9F3EE]/95 text-[#1D4A3A] border-[#BED8CB]',
        ];
        let hash = 0;
        for (let i = 0; i < categoryName.length; i++) {
          hash = categoryName.charCodeAt(i) + ((hash << 5) - hash);
        }
        return palettes[Math.abs(hash) % palettes.length];
      }
    }
  };

  return (
    <article
      id={`article-card-${article.id}`}
      onClick={() => onReadArticle(article)}
      className={`rounded-2xl overflow-hidden transition-all duration-300 flex flex-col cursor-pointer group ${
        isNoel
          ? 'bg-gradient-to-b from-white via-[#FFFDFB] to-[#FFF7F4] border-2 border-[#EAC8CB] shadow-[0_6px_18px_rgba(184,46,61,0.06)] hover:shadow-[0_12px_28px_rgba(184,46,61,0.13)] hover:border-[#C62839]'
          : isHiver
          ? 'bg-white border-2 border-[#C7DCEB] shadow-xs hover:shadow-md hover:border-[#3A7CA5]'
          : 'bg-white border border-[#D4E0DC] shadow-xs hover:shadow-md hover:border-[#7A4FA6]/60'
      }`}
    >
      {siteTheme !== 'classique' && <CandyCaneRibbonTrim className="shrink-0" />}

      {/* Thumbnail */}
      <div
        className={`relative aspect-16/10 overflow-hidden ${
          isNoel
            ? 'bg-[#FAF3EC] border-b border-[#F3E1E3]'
            : isHiver
            ? 'bg-[#EDF5FA] border-b border-[#D7E7F2]'
            : 'bg-[#EEF6F3]'
        }`}
      >
        <img
          src={article.coverImage}
          alt={article.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          referrerPolicy="no-referrer"
        />

        {siteTheme !== 'classique' && (
          <HollySprigCorner className="top-1 right-1 !w-9 !h-9 z-10 opacity-95" />
        )}

        <div className="absolute top-3 left-3 pr-10 flex items-center gap-1.5 flex-wrap">
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border shadow-xs backdrop-blur-xs ${getCategoryStyles(
              article.category
            )}`}
          >
            {article.category}
          </span>
          {article.status === 'draft' && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#C99A3B] text-white shadow-xs">
              Brouillon
            </span>
          )}
          {article.status === 'scheduled' && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#21463A] text-white shadow-xs">
              ⏰ Programmé
            </span>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="p-5 flex-1 flex flex-col justify-between">
        <div>
          {/* Meta */}
          <div className="flex items-center gap-3 text-[11px] font-medium text-[#6B7672] mb-2">
            <span className="flex items-center gap-1">
              <Calendar className="w-3 h-3 text-[#C99A3B]" />
              {article.publishedAt}
            </span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3 text-[#B82E3D]" />
              {article.readingTime}
            </span>
          </div>

          {/* Title */}
          <h3 className="font-editorial text-base sm:text-lg font-bold text-[#21463A] group-hover:text-[#C62839] transition-colors leading-snug mb-2 line-clamp-2">
            {article.title}
          </h3>

          {/* Summary */}
          <p className="text-xs sm:text-sm text-[#5C534A] line-clamp-1 sm:line-clamp-2 leading-relaxed mb-4">
            {article.summary}
          </p>
        </div>

        {/* Footer info: reactions + Read */}
        <div
          className={`pt-3 border-t flex items-center justify-between text-xs text-[#6B7672] ${
            isNoel ? 'border-[#F3E1E3]' : 'border-[#EBF1EE]'
          }`}
        >
          <div
            className={`flex items-center gap-2 text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
              isNoel
                ? 'text-[#9E1E2C] bg-[#FFF5F5] border-[#F0D5D8]'
                : 'text-[#21463A] bg-[#EEF6F3] border-[#D4E0DC]'
            }`}
          >
            <span>✨ {article.reactions.stars}</span>
            <span>💖 {article.reactions.hearts}</span>
            <span>🦋 {article.reactions.butterflies}</span>
          </div>

          <span className="inline-flex items-center gap-1 text-[#C62839] font-bold group-hover:translate-x-0.5 transition-transform text-xs">
            Lire
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>
    </article>
  );
};
