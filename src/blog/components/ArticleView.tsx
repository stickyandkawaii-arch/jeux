import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Calendar,
  Clock,
  Share2,
  MessageCircle,
  Send,
  Sparkles,
  Check,
  HelpCircle,
  Tag,
  ShoppingBag,
  ArrowRight,
  Trash2,
  ShieldCheck,
  Smile,
  ListOrdered,
  ChevronDown,
  ChevronUp,
  BarChart3,
} from 'lucide-react';
import { Article, Comment, ReactionType, UserReactions, Category, Poll, UserPollVotes } from '../types';
import { SocialShareBar } from './SocialShareBar';
import { CandyCaneRibbonTrim, HollySprigCorner } from '../../components/common/ChristmasThemeDecor';
import { useSiteTheme } from '../../utils/siteTheme';
import { navigateToPath } from '../../utils/appRouter';

interface TocItem {
  id: string;
  text: string;
  level: number;
}

interface ArticleViewProps {
  article: Article;
  comments: Comment[];
  userReactions: UserReactions;
  polls?: Poll[];
  userPollVotes?: UserPollVotes;
  onVote?: (pollId: string, optionId: string) => void;
  onBack: () => void;
  onReact: (articleId: string, reaction: ReactionType) => void;
  onAddComment: (articleId: string, author: string, content: string, avatarIcon?: string) => void;
  onDeleteComment?: (commentId: string) => void;
  isAdminLoggedIn: boolean;
  onSelectCategory: (category: Category) => void;
  relatedArticles: Article[];
  onSelectArticle: (article: Article) => void;
  onOpenShop?: () => void;
}

export const ArticleView: React.FC<ArticleViewProps> = ({
  article,
  comments,
  userReactions,
  polls = [],
  userPollVotes = {},
  onVote = (_pollId: string, _optionId: string) => {},
  onBack,
  onReact,
  onAddComment,
  onDeleteComment,
  isAdminLoggedIn,
  onSelectCategory,
  relatedArticles,
  onSelectArticle,
  onOpenShop,
}) => {
  const siteTheme = useSiteTheme();
  const isNoel = siteTheme === 'noel';
  const [commentAuthor, setCommentAuthor] = useState('');
  const [commentContent, setCommentContent] = useState('');
  const [selectedAvatarIcon, setSelectedAvatarIcon] = useState('🎄');
  const [commentSubmitted, setCommentSubmitted] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [floatingParticles, setFloatingParticles] = useState<{ id: number; symbol: string; x: number }[]>([]);
  const [isTocOpen, setIsTocOpen] = useState(true);

  const tocItems = useMemo(() => {
    const items: { id: string; text: string; level: number }[] = [];
    const blocks = article.content.split('\n\n');
    blocks.forEach((block, idx) => {
      const trimmed = block.trim();
      if (trimmed.startsWith('## ')) {
        const text = trimmed.replace('## ', '').replace(/\*\*/g, '');
        items.push({ id: `heading-h2-${idx}`, text, level: 2 });
      } else if (trimmed.startsWith('### ')) {
        const text = trimmed.replace('### ', '').replace(/\*\*/g, '');
        items.push({ id: `heading-h3-${idx}`, text, level: 3 });
      }
    });
    return items;
  }, [article.content]);

  const scrollToHeading = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const currentReactions = userReactions[article.id] || {};

  const handleReactionClick = (type: ReactionType, symbol: string) => {
    onReact(article.id, type);

    const newParticle = {
      id: Date.now() + Math.random(),
      symbol,
      x: Math.random() * 40 - 20,
    };
    setFloatingParticles((prev) => [...prev, newParticle]);
    setTimeout(() => {
      setFloatingParticles((prev) => prev.filter((p) => p.id !== newParticle.id));
    }, 1200);
  };

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentAuthor.trim() || !commentContent.trim()) return;

    onAddComment(article.id, commentAuthor.trim(), commentContent.trim(), selectedAvatarIcon);
    setCommentContent('');
    setCommentSubmitted(true);
    setTimeout(() => setCommentSubmitted(false), 3500);
  };

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleShopClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    if (onOpenShop) {
      onOpenShop();
    } else if (typeof (window as any).__onOpenShop === 'function') {
      (window as any).__onOpenShop('all');
    } else {
      navigateToPath('/boutique');
    }
  };

  const renderFormattedContent = (content: string) => {
    const blocks = content.split('\n\n');

    return blocks.map((block, idx) => {
      const trimmed = block.trim();
      if (!trimmed) return null;

      if ((trimmed.startsWith('<') && trimmed.includes('>')) || trimmed.includes('<table')) {
        return (
          <div
            key={idx}
            className="my-4 leading-relaxed overflow-x-auto"
            dangerouslySetInnerHTML={{ __html: trimmed }}
          />
        );
      }

      if (trimmed.startsWith('## ')) {
        const text = trimmed.replace('## ', '');
        const id = `heading-h2-${idx}`;
        return (
          <h2
            key={idx}
            id={id}
            className="font-editorial text-xl sm:text-2xl font-extrabold text-[#21463A] mt-10 mb-4 pt-4 border-t border-[#E6EFEA] flex items-center gap-2.5 scroll-mt-24"
          >
            <span className="w-2.5 h-6 rounded-full bg-[#B82E3D]" />
            <span>{text}</span>
          </h2>
        );
      }

      if (trimmed.startsWith('### ')) {
        const text = trimmed.replace('### ', '');
        const id = `heading-h3-${idx}`;
        return (
          <h3
            key={idx}
            id={id}
            className="font-editorial text-lg sm:text-xl font-bold text-[#21463A] mt-8 mb-3 flex items-center gap-2 scroll-mt-24"
          >
            {text}
          </h3>
        );
      }

      if (trimmed.startsWith('> ')) {
        const quoteText = trimmed.replace(/^> \*/, '').replace(/\*$/, '').replace(/^> /, '');
        return (
          <blockquote
            key={idx}
            className="my-6 p-4 sm:p-5 rounded-2xl bg-[#FAF6EE] border-l-4 border-[#C99A3B] text-[#4E3E2E] italic font-medium text-sm sm:text-base leading-relaxed"
          >
            {quoteText}
          </blockquote>
        );
      }

      if (trimmed.includes('\n- ') || trimmed.startsWith('- ')) {
        const items = trimmed.split('\n').filter((line) => line.startsWith('- '));
        return (
          <ul key={idx} className="my-4 space-y-2 text-sm sm:text-base text-[#37433E]">
            {items.map((item, itemIdx) => (
              <li key={itemIdx} className="flex items-start gap-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#B82E3D] mt-2 shrink-0" />
                <span
                  dangerouslySetInnerHTML={{
                    __html: item.replace('- ', '').replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>'),
                  }}
                />
              </li>
            ))}
          </ul>
        );
      }

      if (trimmed.match(/^\d+\./m)) {
        const items = trimmed.split('\n').filter((line) => line.match(/^\d+\./));
        return (
          <ol key={idx} className="my-4 space-y-2 text-sm sm:text-base text-[#37433E]">
            {items.map((item, itemIdx) => (
              <li key={itemIdx} className="flex items-start gap-2.5">
                <span className="flex items-center justify-center w-5 h-5 rounded-full bg-[#EEF6F3] border border-[#D4E0DC] text-[#21463A] font-bold text-xs shrink-0 mt-0.5">
                  {itemIdx + 1}
                </span>
                <span>{item.replace(/^\d+\.\s*/, '')}</span>
              </li>
            ))}
          </ol>
        );
      }

      return (
        <div
          key={idx}
          className="text-sm sm:text-base text-[#37433E] leading-relaxed my-4"
          dangerouslySetInnerHTML={{
            __html: trimmed
              .replace(/\*\*(.*?)\*\*/g, '<strong class="font-bold text-[#1E3A30]">$1</strong>')
              .replace(/\*(.*?)\*/g, '<em class="italic text-[#21463A]">$1</em>')
              .replace(
                /\[(.*?)\]\((.*?)\)/g,
                '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-[#B82E3D] font-semibold underline hover:text-[#9A2330] transition-colors">$1</a>'
              ),
          }}
        />
      );
    });
  };

  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      {/* Top Bar Navigation */}
      <div className="flex items-center justify-between gap-4 mb-6">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#D4E0DC] text-xs sm:text-sm font-bold text-[#21463A] hover:bg-[#EEF6F3] transition-colors shadow-xs cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Retour aux articles</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#D4E0DC] text-xs font-semibold text-[#5C534A] hover:text-[#21463A] hover:bg-[#EEF6F3] transition-colors shadow-xs cursor-pointer"
            title="Copier le lien"
          >
            {copiedLink ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#21463A]" />
                <span className="text-[#21463A] font-bold">Lien copié !</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Partager</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Reading Card */}
      <div
        className={`relative rounded-3xl shadow-sm overflow-hidden ${
          isNoel
            ? 'bg-[#FFFDFB] border-2 border-[#EAC8CB]'
            : siteTheme === 'hiver'
            ? 'bg-white border-2 border-[#C7DCEB]'
            : 'bg-white border border-[#D4E0DC]'
        }`}
      >
        {siteTheme !== 'classique' ? (
          <CandyCaneRibbonTrim />
        ) : (
          <div className="h-1.5 w-full bg-gradient-to-r from-[#8A5EB0] via-[#B896D8] to-[#5D3B82]" />
        )}
        <HollySprigCorner className="top-4 right-4 opacity-85 z-10" />

        <div className="p-6 sm:p-10">
          {/* Article Header & Categories */}
          <div className="mb-6">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-4">
              <button
                onClick={() => onSelectCategory(article.category)}
                className="px-3 py-1 rounded-full bg-[#EEF6F3] hover:bg-[#DCECE6] text-[#21463A] font-bold text-xs border border-[#D4E0DC] transition-colors cursor-pointer"
              >
                {article.category}
              </button>
              <span className="text-[#C5D4CE]">•</span>
              <span className="flex items-center gap-1 text-xs text-[#5C534A] font-medium">
                <Calendar className="w-3.5 h-3.5 text-[#C99A3B]" />
                {article.publishedAt}
              </span>
              <span className="text-[#C5D4CE]">•</span>
              <span className="flex items-center gap-1 text-xs text-[#5C534A] font-medium">
                <Clock className="w-3.5 h-3.5 text-[#B82E3D]" />
                {article.readingTime} de lecture
              </span>
            </div>

            <h1 className="font-editorial text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#1E3A30] leading-tight mb-6">
              {article.title}
            </h1>
          </div>

          {/* Main Cover Image */}
          <div className="relative aspect-16/9 rounded-2xl overflow-hidden mb-8 shadow-sm border border-[#D4E0DC] bg-[#EEF6F3]">
            <img
              src={article.coverImage}
              alt={article.title}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>

          {/* AUTOMATIC TABLE OF CONTENTS (SOMMAIRE) */}
          {tocItems.length > 0 && (
            <div className="mb-10 bg-gradient-to-br from-[#FAF6EE] to-[#EEF6F3] border border-[#D4E0DC] rounded-2xl p-5 shadow-xs">
              <div
                className="flex items-center justify-between cursor-pointer"
                onClick={() => setIsTocOpen(!isTocOpen)}
              >
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-white border border-[#D4E0DC] text-[#21463A]">
                    <ListOrdered className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-editorial text-sm font-extrabold text-[#21463A]">
                      Sommaire de l&apos;article ({tocItems.length} sections)
                    </h3>
                    <p className="text-[11px] text-[#5C534A]">Navigation rapide dans le contenu</p>
                  </div>
                </div>
                <button
                  type="button"
                  className="p-1.5 rounded-lg text-[#21463A] hover:bg-white/70 transition-colors cursor-pointer"
                >
                  {isTocOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
              </div>

              {isTocOpen && (
                <nav className="mt-4 pt-3 border-t border-[#D4E0DC] space-y-1.5 max-h-64 overflow-y-auto pr-2">
                  {tocItems.map((item: TocItem, idx: number) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => scrollToHeading(item.id)}
                      className={`w-full text-left px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center justify-between group cursor-pointer ${
                        item.level === 3
                          ? 'pl-6 text-[#5C534A] hover:bg-white hover:text-[#B82E3D]'
                          : 'text-[#21463A] hover:bg-white hover:text-[#B82E3D] font-bold'
                      }`}
                    >
                      <span className="truncate group-hover:translate-x-1 transition-transform">
                        {item.level === 3 ? '↳ ' : '• '} {item.text}
                      </span>
                      <span className="text-[10px] text-[#7A6F65] opacity-0 group-hover:opacity-100 transition-opacity">
                        Aller à la section
                      </span>
                    </button>
                  ))}
                </nav>
              )}
            </div>
          )}

          {/* Article Body Content */}
          <div className="article-content max-w-none mb-10">
            {renderFormattedContent(article.content)}
          </div>

          {/* Tags */}
          {article.tags && article.tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-6 border-t border-[#E6EFEA]">
              <span className="text-xs font-bold text-[#7A6F65] flex items-center gap-1 mr-1">
                <Tag className="w-3.5 h-3.5" />
                Mots-clés :
              </span>
              {article.tags.map((tag) => (
                <span
                  key={tag}
                  className="px-3 py-1 rounded-lg bg-[#EEF6F3] text-[#21463A] text-xs font-semibold border border-[#D4E0DC]"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}

          {/* Sticky Boutique Callout */}
          <div className="mt-8 p-5 sm:p-6 rounded-2xl bg-gradient-to-r from-[#FAF6EE] via-[#FDFBF6] to-[#EEF6F3] border border-[#E6D9C3] flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-white text-[#B82E3D] border border-[#E6D9C3] shadow-xs shrink-0">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-editorial text-sm sm:text-base font-extrabold text-[#21463A]">
                  Craquez pour mes créations sur la boutique !
                </h4>
                <p className="text-xs text-[#5C534A] mt-0.5">
                  Retrouvez toutes les planches de stickers, carnets et papeterie illustrée de l&apos;atelier.
                </p>
              </div>
            </div>
            <a
              href="/boutique"
              onClick={handleShopClick}
              className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#B82E3D] hover:bg-[#9A2330] text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
            >
              <span>Découvrir la boutique</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>

          {/* Associated Poll Section */}
          {article.pollId && polls.find((p) => p.id === article.pollId) && (
            <div className="mt-10 p-6 rounded-3xl bg-[#FAF6EE]/60 border border-[#D4E0DC] shadow-xs overflow-hidden relative group">
              <div className="relative flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-2xl bg-[#EEF6F3] text-[#21463A] border border-[#D4E0DC]">
                    <BarChart3 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-editorial text-base font-extrabold text-[#21463A]">
                      Votre avis nous intéresse ! ✨
                    </h3>
                    <p className="text-[11px] text-[#5C534A]">Sondage lié à cet article</p>
                  </div>
                </div>
                <div className="px-3 py-1 rounded-full bg-[#EEF6F3] text-[#21463A] border border-[#D4E0DC] text-[10px] font-extrabold uppercase tracking-widest">
                  Interactif
                </div>
              </div>

              {(() => {
                const activePoll = polls.find((p) => p.id === article.pollId)!;
                const hasVoted = userPollVotes[activePoll.id];

                return (
                  <div className="relative space-y-4">
                    <h4 className="text-sm font-bold text-[#1E3A30] mb-4">{activePoll.question}</h4>

                    <div className="grid grid-cols-1 gap-3">
                      {activePoll.options.map((option) => {
                        const percentage =
                          activePoll.totalVotes > 0
                            ? Math.round((option.votes / activePoll.totalVotes) * 100)
                            : 0;
                        const isSelected = hasVoted === option.id;

                        return (
                          <button
                            key={option.id}
                            onClick={() => !hasVoted && onVote(activePoll.id, option.id)}
                            disabled={!!hasVoted}
                            className={`relative w-full text-left p-4 rounded-2xl border transition-all overflow-hidden group/opt ${
                              isSelected
                                ? 'border-[#21463A] bg-[#EEF6F3]'
                                : hasVoted
                                ? 'border-[#D4E0DC] bg-white opacity-90'
                                : 'border-[#D4E0DC] bg-white hover:border-[#21463A]/50 hover:bg-[#FAF6EE] cursor-pointer'
                            }`}
                          >
                            {hasVoted && (
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${percentage}%` }}
                                transition={{ duration: 1, ease: 'easeOut' }}
                                className={`absolute inset-0 h-full ${
                                  isSelected ? 'bg-[#21463A]/12' : 'bg-[#EEF6F3]'
                                }`}
                              />
                            )}

                            <div className="relative flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3">
                                <div
                                  className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                                    isSelected
                                      ? 'border-[#21463A] bg-[#21463A]'
                                      : 'border-[#B8CCC5] bg-white'
                                  }`}
                                >
                                  {isSelected && <Check className="w-3 h-3 text-white" />}
                                </div>
                                <span
                                  className={`text-xs font-bold transition-colors ${
                                    isSelected ? 'text-[#21463A]' : 'text-[#37433E]'
                                  }`}
                                >
                                  {option.text}
                                </span>
                              </div>

                              {hasVoted && (
                                <span className="text-[11px] font-extrabold text-[#21463A]">
                                  {percentage}%
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#7A6F65]">
                        <HelpCircle className="w-3 h-3" />
                        <span>
                          {activePoll.totalVotes} vote{activePoll.totalVotes > 1 ? 's' : ''} au total
                        </span>
                      </div>
                      {hasVoted && (
                        <span className="text-[10px] font-bold text-[#21463A] flex items-center gap-1">
                          <Check className="w-3 h-3" /> Vote enregistré
                        </span>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* Social Share Bar */}
          <SocialShareBar article={article} />

          {/* Kawaii Reactions System */}
          <div id="kawaii-reactions-section" className="mt-10 pt-8 border-t border-[#E6EFEA] text-center relative">
            <div className="relative inline-block mb-3">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EEF6F3] border border-[#D4E0DC] text-[#21463A] text-xs font-bold mb-2">
                <Sparkles className="w-3.5 h-3.5 text-[#C99A3B]" />
                <span>Réactions Kawaii</span>
              </div>
              <h3 className="font-editorial text-xl font-extrabold text-[#1E3A30] mb-1">
                Avez-vous aimé cet article ? ✨
              </h3>
              <p className="text-xs text-[#5C534A] max-w-md mx-auto">
                Choisissez parmi mes emojis tout mignons pour envoyer votre dose d&apos;amour et d&apos;inspiration créative à Karine !
              </p>

              {floatingParticles.map((particle) => (
                <motion.div
                  key={particle.id}
                  initial={{ opacity: 1, y: 0, x: particle.x, scale: 0.8 }}
                  animate={{ opacity: 0, y: -70, scale: 1.5 }}
                  transition={{ duration: 1.2, ease: 'easeOut' }}
                  className="absolute left-1/2 bottom-12 pointer-events-none text-2xl z-20"
                >
                  {particle.symbol}
                </motion.div>
              ))}
            </div>

            <div className="flex items-center justify-center gap-3 sm:gap-5 flex-wrap my-4">
              <button
                id="reaction-stars-btn"
                onClick={() => handleReactionClick('stars', '⭐')}
                className={`flex items-center gap-2.5 px-5 py-3 rounded-2xl border font-bold text-sm transition-all transform active:scale-90 cursor-pointer shadow-xs ${
                  currentReactions.stars
                    ? 'bg-[#FDF6E3] border-[#C99A3B] text-[#7A5616] shadow-md ring-2 ring-[#C99A3B]/30'
                    : 'bg-[#FAF6EE]/60 border-[#D4E0DC] hover:bg-[#FDF6E3] hover:border-[#C99A3B]/60 text-[#21463A]'
                }`}
                title="Envoyer des étoiles magiques (⭐)"
              >
                <span className="text-xl">⭐</span>
                <span>Étoiles</span>
                <span className="px-2.5 py-0.5 rounded-full bg-white text-xs text-[#7A5616] font-extrabold border border-[#E6D9C3]">
                  {article.reactions.stars}
                </span>
              </button>

              <button
                id="reaction-hearts-btn"
                onClick={() => handleReactionClick('hearts', '💖')}
                className={`flex items-center gap-2.5 px-5 py-3 rounded-2xl border font-bold text-sm transition-all transform active:scale-90 cursor-pointer shadow-xs ${
                  currentReactions.hearts
                    ? 'bg-[#FDF1F2] border-[#B82E3D] text-[#B82E3D] shadow-md ring-2 ring-[#B82E3D]/25'
                    : 'bg-[#FAF6EE]/60 border-[#D4E0DC] hover:bg-[#FDF1F2] hover:border-[#B82E3D]/50 text-[#21463A]'
                }`}
                title="Envoyer des cœurs kawaii (💖)"
              >
                <span className="text-xl">💖</span>
                <span>Cœurs</span>
                <span className="px-2.5 py-0.5 rounded-full bg-white text-xs text-[#B82E3D] font-extrabold border border-[#F1C6CB]">
                  {article.reactions.hearts}
                </span>
              </button>

              <button
                id="reaction-butterflies-btn"
                onClick={() => handleReactionClick('butterflies', '🦋')}
                className={`flex items-center gap-2.5 px-5 py-3 rounded-2xl border font-bold text-sm transition-all transform active:scale-90 cursor-pointer shadow-xs ${
                  currentReactions.butterflies
                    ? 'bg-[#EEF6F3] border-[#21463A] text-[#21463A] shadow-md ring-2 ring-[#21463A]/25'
                    : 'bg-[#FAF6EE]/60 border-[#D4E0DC] hover:bg-[#EEF6F3] hover:border-[#21463A]/50 text-[#21463A]'
                }`}
                title="Envoyer des papillons (🦋)"
              >
                <span className="text-xl">🦋</span>
                <span>Papillons</span>
                <span className="px-2.5 py-0.5 rounded-full bg-white text-xs text-[#21463A] font-extrabold border border-[#D4E0DC]">
                  {article.reactions.butterflies}
                </span>
              </button>
            </div>

            <div className="mt-3 flex items-center justify-center gap-3 sm:gap-6 text-xs text-[#5C534A] flex-wrap">
              <span className="font-semibold text-[#7A6F65]">Total réactions :</span>
              <span className="inline-flex items-center gap-1 font-bold text-[#7A5616] bg-[#FDF6E3] px-2.5 py-1 rounded-lg border border-[#E6D9C3]">
                ⭐ {article.reactions.stars} étoile{article.reactions.stars > 1 ? 's' : ''}
              </span>
              <span className="inline-flex items-center gap-1 font-bold text-[#B82E3D] bg-[#FDF1F2] px-2.5 py-1 rounded-lg border border-[#F1C6CB]">
                💖 {article.reactions.hearts} cœur{article.reactions.hearts > 1 ? 's' : ''}
              </span>
              <span className="inline-flex items-center gap-1 font-bold text-[#21463A] bg-[#EEF6F3] px-2.5 py-1 rounded-lg border border-[#D4E0DC]">
                🦋 {article.reactions.butterflies} papillon{article.reactions.butterflies > 1 ? 's' : ''}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Comments Section */}
      <section id="comments-section" className="mt-10 bg-white rounded-3xl border border-[#D4E0DC] p-6 sm:p-10 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 pb-4 border-b border-[#E6EFEA]">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-2xl bg-[#EEF6F3] text-[#21463A] border border-[#D4E0DC]">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-editorial text-lg sm:text-xl font-extrabold text-[#1E3A30]">
                Espace Commentaires
              </h3>
              <p className="text-xs text-[#5C534A]">
                Partagez votre avis, vos créations ou posez une question à Karine
              </p>
            </div>
          </div>
          <span className="self-start sm:self-auto px-3.5 py-1 rounded-full bg-[#EEF6F3] text-[#21463A] font-bold text-xs border border-[#D4E0DC]">
            {comments.length} message{comments.length > 1 ? 's' : ''}
          </span>
        </div>

        {isAdminLoggedIn && (
          <div className="mb-6 p-4 rounded-2xl bg-[#EEF6F3] border border-[#D4E0DC] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-[#21463A] shrink-0" />
              <div>
                <p className="text-xs font-bold text-[#21463A]">Mode Modération Administrateur Actif</p>
                <p className="text-[11px] text-[#5C534A]">
                  En tant qu&apos;administrateur, vous pouvez supprimer les commentaires inappropriés directement ci-dessous.
                </p>
              </div>
            </div>
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#21463A] text-white uppercase shrink-0">
              Admin
            </span>
          </div>
        )}

        <div className="space-y-4 mb-8">
          {comments.length === 0 ? (
            <div className="text-center py-10 bg-[#FAF6EE]/60 rounded-2xl border border-dashed border-[#D4E0DC]">
              <p className="text-sm font-semibold text-[#21463A] mb-1">
                Soyez la première personne à laisser un petit mot ! ✨
              </p>
              <p className="text-xs text-[#7A6F65]">
                Utilisez le formulaire ci-dessous pour publier votre commentaire.
              </p>
            </div>
          ) : (
            comments.map((comment) => (
              <div
                key={comment.id}
                className="p-4 sm:p-5 rounded-2xl bg-[#FAF6EE]/55 border border-[#E6EFEA] hover:border-[#D4E0DC] transition-all relative group"
              >
                <div className="flex items-center justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-base shadow-2xs ${comment.avatarColor}`}
                    >
                      {comment.avatarIcon || comment.author.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs sm:text-sm text-[#1E3A30]">{comment.author}</span>
                        {comment.author.toLowerCase().includes('sticky') && (
                          <span className="px-1.5 py-0.5 rounded-md bg-[#EEF6F3] text-[#21463A] border border-[#D4E0DC] text-[9px] font-bold">
                            Auteur
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-[#7A6F65]">{comment.createdAt}</span>
                    </div>
                  </div>

                  {isAdminLoggedIn && onDeleteComment && (
                    <div className="flex items-center gap-1.5">
                      {confirmDeleteId === comment.id ? (
                        <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-rose-200 shadow-xs">
                          <button
                            onClick={() => {
                              onDeleteComment(comment.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-1 text-[11px] font-bold rounded-lg bg-[#B82E3D] text-white hover:bg-[#9A2330] transition-colors cursor-pointer"
                          >
                            Confirmer
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 text-[11px] font-semibold rounded-lg text-[#5C534A] hover:bg-slate-100 transition-colors cursor-pointer"
                          >
                            Annuler
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmDeleteId(comment.id)}
                          className="p-1.5 rounded-xl text-[#7A6F65] hover:text-[#B82E3D] hover:bg-[#FDF1F2] border border-transparent hover:border-[#F1C6CB] transition-all cursor-pointer"
                          title="Modérer / Supprimer ce commentaire (Admin)"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <p className="text-xs sm:text-sm text-[#37433E] leading-relaxed pl-11.5">
                  {comment.content}
                </p>
              </div>
            ))
          )}
        </div>

        {/* Add Comment Form */}
        <form onSubmit={handleCommentSubmit} className="bg-[#EEF6F3]/65 p-5 sm:p-7 rounded-2xl border border-[#D4E0DC]">
          <h4 className="font-editorial text-base font-extrabold text-[#21463A] mb-4 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#C99A3B]" />
            Laisser un commentaire
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-xs font-semibold text-[#21463A] mb-1.5">
                Votre prénom ou pseudo kawaii *
              </label>
              <input
                type="text"
                required
                value={commentAuthor}
                onChange={(e) => setCommentAuthor(e.target.value)}
                placeholder="Ex : Mina_Stickers, Luna, Chloé..."
                className="w-full px-4 py-2.5 text-xs sm:text-sm rounded-xl bg-white border border-[#D4E0DC] focus:outline-hidden focus:ring-2 focus:ring-[#21463A]/25 placeholder:text-[#8E857B]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#21463A] mb-1.5 flex items-center gap-1.5">
                <Smile className="w-3.5 h-3.5 text-[#C99A3B]" />
                Choisissez votre avatar kawaii :
              </label>
              <div className="flex items-center gap-1.5 flex-wrap">
                {['🎄', '❄️', '⭐', '🌸', '🐱', '🐰', '🎀', '🐻'].map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => setSelectedAvatarIcon(emoji)}
                    className={`w-9 h-9 rounded-xl flex items-center justify-center text-lg transition-all cursor-pointer border ${
                      selectedAvatarIcon === emoji
                        ? 'bg-[#EEF6F3] border-[#21463A] scale-110 shadow-xs ring-2 ring-[#21463A]/25'
                        : 'bg-white border-[#D4E0DC] hover:bg-[#FAF6EE]'
                    }`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mb-4">
            <label className="block text-xs font-semibold text-[#21463A] mb-1.5">
              Votre message *
            </label>
            <textarea
              required
              rows={3}
              value={commentContent}
              onChange={(e) => setCommentContent(e.target.value)}
              placeholder="Écrivez un mot bienveillant, partagez votre avis ou vos astuces créatives..."
              className="w-full px-4 py-2.5 text-xs sm:text-sm rounded-xl bg-white border border-[#D4E0DC] focus:outline-hidden focus:ring-2 focus:ring-[#21463A]/25 resize-y placeholder:text-[#8E857B]"
            />
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            {commentSubmitted ? (
              <span className="text-xs font-bold text-[#21463A] flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-xl border border-[#D4E0DC]">
                <Check className="w-4 h-4 text-[#21463A]" /> Merci pour votre message !
              </span>
            ) : (
              <span className="text-[11px] text-[#5C534A]">
                La communauté Sticky and Kawaii cultive la bienveillance et la douceur.
              </span>
            )}

            <button
              type="submit"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#B82E3D] hover:bg-[#9A2330] text-white text-xs sm:text-sm font-bold transition-all shadow-xs hover:shadow-md cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>Publier mon commentaire</span>
            </button>
          </div>
        </form>
      </section>

      {/* Suggested / Related Articles */}
      {relatedArticles.length > 0 && (
        <div className="mt-12">
          <h3 className="font-editorial text-xl font-extrabold text-[#1E3A30] mb-4 flex items-center gap-2">
            <span>À lire aussi dans le blog</span>
            <Sparkles className="w-4 h-4 text-[#C99A3B]" />
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {relatedArticles.slice(0, 2).map((rel) => (
              <div
                key={rel.id}
                onClick={() => onSelectArticle(rel)}
                className="p-4 rounded-2xl bg-white border border-[#D4E0DC] hover:border-[#21463A]/50 shadow-xs hover:shadow-md transition-all flex items-center gap-3.5 cursor-pointer group"
              >
                <img
                  src={rel.coverImage}
                  alt={rel.title}
                  className="w-20 h-20 rounded-xl object-cover shrink-0 border border-[#E6EFEA]"
                  referrerPolicy="no-referrer"
                />
                <div>
                  <span className="text-[10px] font-bold text-[#B82E3D] uppercase tracking-wider">
                    {rel.category}
                  </span>
                  <h4 className="font-bold text-xs sm:text-sm text-[#1E3A30] group-hover:text-[#B82E3D] transition-colors line-clamp-2 leading-snug mt-1">
                    {rel.title}
                  </h4>
                  <span className="text-[11px] text-[#7A6F65] mt-1 block">{rel.readingTime}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </article>
  );
};
