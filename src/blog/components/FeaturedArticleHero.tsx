import React from 'react';
import { Sparkles, Clock, Calendar, ArrowRight } from 'lucide-react';
import { Article } from '../types';
import { useSiteTheme } from '../../utils/siteTheme';
import { CandyCaneRibbonTrim, HollySprigCorner } from '../../components/common/ChristmasThemeDecor';

interface FeaturedArticleHeroProps {
  article: Article;
  onReadArticle: (article: Article) => void;
}

export const FeaturedArticleHero: React.FC<FeaturedArticleHeroProps> = ({
  article,
  onReadArticle,
}) => {
  const siteTheme = useSiteTheme();
  const isNoel = siteTheme === 'noel';
  const isHiver = siteTheme === 'hiver';

  return (
    <div
      id="featured-article-hero"
      className={`relative mb-8 rounded-3xl overflow-hidden transition-all duration-300 group ${
        isNoel
          ? 'bg-[#FFFDFB] border-2 border-[#EAC8CB] shadow-[0_8px_24px_rgba(184,46,61,0.08)] hover:shadow-[0_14px_32px_rgba(184,46,61,0.13)]'
          : isHiver
          ? 'bg-white border-2 border-[#C7DCEB] shadow-sm hover:shadow-md'
          : 'bg-white border border-[#D4E0DC] shadow-sm hover:shadow-md'
      }`}
    >
      {siteTheme !== 'classique' ? (
        <CandyCaneRibbonTrim />
      ) : (
        <div className="h-1.5 w-full bg-gradient-to-r from-[#8A5EB0] via-[#B896D8] to-[#5D3B82]" />
      )}
      <HollySprigCorner className="top-3 right-3 opacity-90 z-10" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-0">
        {/* Cover Image Side (7 cols on lg) */}
        <div
          className={`lg:col-span-7 relative overflow-hidden min-h-[240px] sm:min-h-[320px] lg:min-h-[380px] ${
            isNoel ? 'bg-[#FAF3EC]' : isHiver ? 'bg-[#EDF5FA]' : 'bg-[#EEF6F3]'
          }`}
        >
          <img
            src={article.coverImage}
            alt={article.title}
            className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-500"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent lg:hidden" />

          {/* Top Floating Badge */}
          <div className="absolute top-4 left-4 flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#C62839] text-white text-xs font-bold shadow-md uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              À la une
            </span>
            <span
              className={`inline-flex items-center px-3 py-1.5 rounded-full bg-white/95 backdrop-blur-md text-[#21463A] text-xs font-bold shadow-sm border ${
                isNoel ? 'border-[#EAC8CB]' : 'border-[#D4E0DC]'
              }`}
            >
              {article.category}
            </span>
          </div>
        </div>

        {/* Content Side (5 cols on lg) */}
        <div
          className={`lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between ${
            isNoel ? 'bg-gradient-to-b from-[#FFFDFB] to-[#FFF7F3]' : 'bg-white'
          }`}
        >
          <div>
            {/* Meta Row */}
            <div className="flex items-center gap-4 text-xs font-semibold text-[#5C534A] mb-3">
              <span className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#C99A3B]" />
                {article.publishedAt}
              </span>
              <span className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#B82E3D]" />
                {article.readingTime}
              </span>
            </div>

            {/* Title */}
            <h2
              onClick={() => onReadArticle(article)}
              className="font-editorial text-xl sm:text-2xl lg:text-3xl font-bold text-[#21463A] group-hover:text-[#C62839] transition-colors leading-snug mb-3 cursor-pointer"
            >
              {article.title}
            </h2>

            {/* Summary */}
            <p className="text-sm sm:text-base text-[#5C534A] leading-relaxed line-clamp-2 sm:line-clamp-3 mb-5">
              {article.summary}
            </p>

            {/* Tags preview */}
            <div className="flex flex-wrap gap-1.5 mb-5">
              {article.tags.slice(0, 3).map((tag) => (
                <span
                  key={tag}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${
                    isNoel
                      ? 'bg-[#FFF5F5] text-[#9E1E2C] border-[#F0D5D8]'
                      : 'bg-[#FAF6EE] text-[#21463A] border-[#D4E0DC]'
                  }`}
                >
                  #{tag}
                </span>
              ))}
            </div>
          </div>

          {/* Footer of Hero */}
          <div
            className={`pt-4 border-t flex items-center justify-between gap-4 ${
              isNoel ? 'border-[#F3E1E3]' : 'border-[#E6ECE9]'
            }`}
          >
            <div className="flex items-center gap-3">
              <img
                src={article.author.avatar}
                alt={article.author.name}
                className="w-10 h-10 rounded-full border-2 border-[#C99A3B]/60 object-cover"
                referrerPolicy="no-referrer"
              />
              <div>
                <p className="text-xs font-bold text-[#1E1B18]">{article.author.name}</p>
                <p className="text-[11px] text-[#6B7672]">{article.author.role}</p>
              </div>
            </div>

            <button
              onClick={() => onReadArticle(article)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#C62839] hover:bg-[#A61E2D] text-white text-xs sm:text-sm font-bold shadow-sm hover:shadow-md transition-all cursor-pointer group/btn"
            >
              <span>Lire l’article</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover/btn:translate-x-1" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
