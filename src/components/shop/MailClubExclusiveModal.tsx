import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Clock,
  ExternalLink,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  MailClubExclusiveItem,
  MailClubExclusiveItemKind,
  MailClubMonthlyExclusive,
} from '../../types';
import {
  buildExclusiveArticleSummary,
  formatExclusiveLifecycleDates,
} from '../../utils/mailClubExclusivesService';
import { useSiteTheme } from '../../utils/siteTheme';
import { RichTextRenderer } from '../common/RichTextRenderer';

interface MailClubExclusiveModalProps {
  exclusive: MailClubMonthlyExclusive;
  visibleItems: MailClubExclusiveItem[];
  onClose: () => void;
  isPreview?: boolean;
  initialItemId?: string | null;
}

const KIND_LABELS: Record<MailClubExclusiveItemKind, string> = {
  visual: 'Visuel exclusif',
  info: 'Info & coulisses',
  bonus: 'Bonus',
};

const KIND_ACCENT_TEXT: Record<MailClubExclusiveItemKind, string> = {
  visual: 'text-[#B82E3D]',
  info: 'text-[#21463A]',
  bonus: 'text-[#9A5B13]',
};

const AUDIENCE_LABELS = {
  all: 'Tous les membres',
  voyageur: 'Formule Voyageur',
  resident: 'Formule Résident',
};

function normalizeExternalHref(raw?: string): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  if (/^(https?:\/\/|mailto:|\/|#)/i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export const MailClubExclusiveModal: React.FC<MailClubExclusiveModalProps> = ({
  exclusive,
  visibleItems,
  onClose,
  isPreview = false,
  initialItemId = null,
}) => {
  const siteTheme = useSiteTheme();
  const [activeKind, setActiveKind] = useState<'all' | MailClubExclusiveItemKind>('all');
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(initialItemId || null);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; title: string } | null>(null);

  useEffect(() => {
    setSelectedArticleId(initialItemId || null);
  }, [initialItemId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxImage) {
          setLightboxImage(null);
        } else if (selectedArticleId) {
          setSelectedArticleId(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxImage, selectedArticleId, onClose]);

  const availableKinds = useMemo(() => {
    const set = new Set<MailClubExclusiveItemKind>();
    visibleItems.forEach((it) => set.add(it.kind));
    return Array.from(set);
  }, [visibleItems]);

  const filteredItems = useMemo(() => {
    if (activeKind === 'all') return visibleItems;
    return visibleItems.filter((it) => it.kind === activeKind);
  }, [visibleItems, activeKind]);

  const selectedIndex = useMemo(
    () => (selectedArticleId ? visibleItems.findIndex((it) => it.id === selectedArticleId) : -1),
    [visibleItems, selectedArticleId]
  );
  const selectedArticle = selectedIndex >= 0 ? visibleItems[selectedIndex] : null;
  const prevArticle = selectedIndex > 0 ? visibleItems[selectedIndex - 1] : null;
  const nextArticle =
    selectedIndex >= 0 && selectedIndex < visibleItems.length - 1
      ? visibleItems[selectedIndex + 1]
      : null;

  const editionDates = formatExclusiveLifecycleDates(exclusive);
  const activeArticleDates = selectedArticle
    ? formatExclusiveLifecycleDates(exclusive, selectedArticle)
    : editionDates;

  const headerBg =
    siteTheme === 'noel' || siteTheme === 'hiver' ? 'bg-[#21463A]' : 'bg-[#1E1B18]';

  return (
    <div
      className="fixed inset-0 z-[120] bg-[#1E1B18]/65 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mailclub-exclusive-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90dvh] bg-[#FCFBF8] rounded-[24px] border border-[#E5DDD0] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Editorial Gazette Masthead */}
        <header
          className={`px-4 sm:px-7 py-4 sm:py-5 flex items-start justify-between gap-3 text-white shrink-0 ${headerBg}`}
        >
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-[11px] sm:text-xs font-medium text-[#F5DFB0] tracking-wide">
              Gazette Mail Club · {exclusive.monthLabel}
              {isPreview ? ' · Aperçu client' : ''}
            </p>
            <h3
              id="mailclub-exclusive-modal-title"
              className="font-editorial text-lg sm:text-2xl font-bold leading-snug text-white [text-wrap:balance] [overflow-wrap:anywhere]"
            >
              {selectedArticle ? selectedArticle.title : exclusive.title}
            </h3>
            <p className="text-[11px] sm:text-xs text-white/80 leading-relaxed [overflow-wrap:anywhere]">
              {selectedArticle ? (
                activeArticleDates.isScheduled && activeArticleDates.scheduledDateTimeLabel ? (
                  <>
                    Programmée pour le {activeArticleDates.scheduledDateTimeLabel} · Disparaît le{' '}
                    {activeArticleDates.disappearanceDateLabel}
                  </>
                ) : activeArticleDates.publishedDateLabel ? (
                  <>
                    Publié le {activeArticleDates.publishedDateLabel} · Disparaît le{' '}
                    {activeArticleDates.disappearanceDateLabel}
                  </>
                ) : (
                  <>
                    Brouillon · Disparaît le {activeArticleDates.disappearanceDateLabel}
                  </>
                )
              ) : (
                <>
                  {visibleItems.length} article{visibleItems.length > 1 ? 's' : ''} ·{' '}
                  {editionDates.publishedDateLabel
                    ? `Publié le ${editionDates.publishedDateLabel} · `
                    : ''}
                  Visible jusqu’au {editionDates.lastVisibleDateLabel}
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le blog exclusif"
            className="w-9 h-9 rounded-full bg-white/12 hover:bg-white/22 flex items-center justify-center text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Scrollable Editorial Body (overflow-x-hidden prevents mobile horizontal scrollbars) */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden px-4 sm:px-7 py-5 space-y-5 bg-[#FCFBF8] min-w-0">
          {selectedArticle ? (
            /* BLOG ARTICLE READER VIEW */
            <div className="space-y-5 min-w-0 w-full">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5DDD0]">
                <button
                  type="button"
                  onClick={() => setSelectedArticleId(null)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#21463A] hover:text-[#B82E3D] cursor-pointer transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                  <span>Retour au sommaire ({visibleItems.length})</span>
                </button>
                <span className="text-xs text-[#7D746A] font-medium tabular-nums">
                  Article {selectedIndex + 1} / {visibleItems.length}
                </span>
              </div>

              <article className="bg-white border border-[#E5DDD0] rounded-2xl overflow-hidden min-w-0 w-full">
                {selectedArticle.imageUrl?.trim() && (
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxImage({
                        url: selectedArticle.imageUrl!,
                        title: selectedArticle.title,
                      })
                    }
                    className="relative group w-full bg-[#FAF6EE] overflow-hidden cursor-pointer block text-left border-b border-[#EFE8DC]"
                    title="Agrandir le visuel"
                  >
                    <img
                      src={selectedArticle.imageUrl}
                      alt={selectedArticle.title}
                      referrerPolicy="no-referrer"
                      className="w-full max-h-[420px] object-contain mx-auto group-hover:scale-[1.02] transition-transform duration-300"
                    />
                    <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-lg bg-[#1E1B18]/80 text-white text-[11px] font-medium inline-flex items-center gap-1 opacity-90 group-hover:opacity-100">
                      <ZoomIn className="w-3 h-3" />
                      <span>Agrandir</span>
                    </span>
                  </button>
                )}

                <div className="p-4 sm:p-7 space-y-4 min-w-0 w-full">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                    <span className={`font-semibold ${KIND_ACCENT_TEXT[selectedArticle.kind]}`}>
                      {KIND_LABELS[selectedArticle.kind]}
                    </span>
                    {selectedArticle.audience !== 'all' && (
                      <>
                        <span className="text-[#C4B8A8]" aria-hidden="true">·</span>
                        <span className="text-[#6E655B] font-medium">
                          {AUDIENCE_LABELS[selectedArticle.audience]}
                        </span>
                      </>
                    )}
                    {activeArticleDates.isScheduled && activeArticleDates.scheduledDateTimeLabel && (
                      <>
                        <span className="text-[#C4B8A8]" aria-hidden="true">·</span>
                        <span className="text-[#8A4F09] font-semibold">
                          Programmée pour le {activeArticleDates.scheduledDateTimeLabel}
                        </span>
                      </>
                    )}
                  </div>

                  <h4 className="font-editorial text-xl sm:text-2xl font-bold text-[#1E1B18] leading-snug [overflow-wrap:anywhere]">
                    {selectedArticle.title}
                  </h4>

                  <p className="text-xs text-[#6E655B] pb-3 border-b border-[#EFE8DC] leading-relaxed [overflow-wrap:anywhere]">
                    {activeArticleDates.isScheduled && activeArticleDates.scheduledDateTimeLabel ? (
                      <>Publication prévue le {activeArticleDates.scheduledDateTimeLabel} · </>
                    ) : activeArticleDates.publishedDateLabel ? (
                      <>Publié le {activeArticleDates.publishedDateLabel} · </>
                    ) : null}
                    Disparaît le {activeArticleDates.disappearanceDateLabel} (visible jusqu’au{' '}
                    {activeArticleDates.lastVisibleDateLabel})
                  </p>

                  {selectedArticle.description ? (
                    <div className="pt-1 min-w-0 w-full [overflow-wrap:anywhere]">
                      <RichTextRenderer
                        content={selectedArticle.description}
                        paragraphClassName="text-sm sm:text-[15px] text-[#37322D] leading-[1.7]"
                      />
                    </div>
                  ) : selectedArticle.summary ? (
                    <p className="text-sm text-[#4A423A] leading-relaxed [overflow-wrap:anywhere]">
                      {selectedArticle.summary}
                    </p>
                  ) : null}

                  {(() => {
                    const safeLinkHref = normalizeExternalHref(selectedArticle.linkUrl);
                    if (!safeLinkHref) return null;
                    return (
                      <div className="pt-2">
                        <a
                          href={safeLinkHref}
                          target={/^https?:\/\//i.test(safeLinkHref) ? '_blank' : undefined}
                          rel={/^https?:\/\//i.test(safeLinkHref) ? 'noopener noreferrer' : undefined}
                          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#21463A] hover:bg-[#18352C] text-white text-xs font-semibold transition-colors max-w-full"
                        >
                          <span className="truncate">
                            {selectedArticle.linkLabel?.trim() || 'Ouvrir le lien bonus'}
                          </span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        </a>
                      </div>
                    );
                  })()}
                </div>
              </article>

              {(prevArticle || nextArticle) && (
                <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                  {prevArticle ? (
                    <button
                      type="button"
                      onClick={() => setSelectedArticleId(prevArticle.id)}
                      className="px-3.5 py-2 rounded-xl border border-[#D6CEC2] bg-white hover:bg-[#FAF7F2] text-xs font-semibold text-[#1E1B18] inline-flex items-center gap-1.5 cursor-pointer max-w-[48%] truncate"
                    >
                      <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{prevArticle.title}</span>
                    </button>
                  ) : (
                    <span />
                  )}
                  {nextArticle && (
                    <button
                      type="button"
                      onClick={() => setSelectedArticleId(nextArticle.id)}
                      className="px-3.5 py-2 rounded-xl border border-[#D6CEC2] bg-white hover:bg-[#FAF7F2] text-xs font-semibold text-[#1E1B18] inline-flex items-center gap-1.5 cursor-pointer max-w-[48%] truncate ml-auto"
                    >
                      <span className="truncate">{nextArticle.title}</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (
            /* EDITORIAL BLOG SUMMARY INDEX (CLICKABLE ARTICLES) */
            <div className="space-y-4 min-w-0 w-full">
              {exclusive.introText && (
                <div className="px-4 sm:px-5 py-4 rounded-2xl bg-[#F5EFE4] border border-[#E5DDD0] min-w-0 w-full [overflow-wrap:anywhere]">
                  <RichTextRenderer
                    content={exclusive.introText}
                    paragraphClassName="text-sm text-[#3F3831] leading-relaxed"
                  />
                </div>
              )}

              {availableKinds.length > 1 && (
                <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#EFE8DC]">
                  <button
                    type="button"
                    onClick={() => setActiveKind('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      activeKind === 'all'
                        ? 'bg-white text-[#1E1B18] shadow-2xs'
                        : 'text-[#5C534A] hover:text-[#1E1B18]'
                    }`}
                  >
                    Tout ({visibleItems.length})
                  </button>
                  {availableKinds.map((kind) => {
                    const count = visibleItems.filter((i) => i.kind === kind).length;
                    return (
                      <button
                        key={kind}
                        type="button"
                        onClick={() => setActiveKind(kind)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          activeKind === kind
                            ? 'bg-white text-[#1E1B18] shadow-2xs'
                            : 'text-[#5C534A] hover:text-[#1E1B18]'
                        }`}
                      >
                        {KIND_LABELS[kind]} ({count})
                      </button>
                    );
                  })}
                </div>
              )}

              {filteredItems.length === 0 ? (
                <div className="py-10 text-center text-sm text-[#7D746A]">
                  Aucun article disponible dans cette catégorie pour le moment.
                </div>
              ) : (
                <div className="space-y-3 min-w-0 w-full">
                  {filteredItems.map((item, idx) => {
                    const hasImage = Boolean(item.imageUrl?.trim());
                    const itemDates = formatExclusiveLifecycleDates(exclusive, item);
                    const summaryText = buildExclusiveArticleSummary(item, 145);
                    const indexNumber = String(idx + 1).padStart(2, '0');

                    return (
                      <article
                        key={item.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedArticleId(item.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedArticleId(item.id);
                          }
                        }}
                        className="w-full min-w-0 overflow-hidden bg-white border border-[#E5DDD0] hover:border-[#21463A]/50 hover:-translate-y-0.5 hover:shadow-sm rounded-2xl p-4 sm:p-5 transition-all cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#21463A]"
                      >
                        <div
                          className={
                            hasImage
                              ? 'grid grid-cols-1 sm:grid-cols-[136px_1fr] gap-3.5 sm:gap-5 items-start min-w-0'
                              : 'space-y-2.5 min-w-0'
                          }
                        >
                          {hasImage && (
                            <div className="w-full h-40 sm:h-28 rounded-xl overflow-hidden bg-[#FAF6EE] border border-[#EFE8DC]">
                              <img
                                src={item.imageUrl}
                                alt={item.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                              />
                            </div>
                          )}

                          <div className="min-w-0 w-full space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pb-2 border-b border-[#F2ECE2] text-[11px] sm:text-xs">
                              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                <span className="font-mono text-[11px] text-[#9A8F82] tabular-nums">
                                  {indexNumber}
                                </span>
                                <span className="text-[#D1C7B8]" aria-hidden="true">·</span>
                                <span className={`font-semibold ${KIND_ACCENT_TEXT[item.kind]}`}>
                                  {KIND_LABELS[item.kind]}
                                </span>
                                {item.audience !== 'all' && (
                                  <>
                                    <span className="text-[#D1C7B8]" aria-hidden="true">·</span>
                                    <span className="text-[#6E655B]">
                                      {AUDIENCE_LABELS[item.audience]}
                                    </span>
                                  </>
                                )}
                              </div>

                              <span className="text-[11px] text-[#7D746A] [overflow-wrap:anywhere]">
                                {itemDates.isScheduled && itemDates.scheduledDateTimeLabel ? (
                                  <span className="text-[#8A4F09] font-semibold">
                                    Programmée · {itemDates.scheduledDateTimeLabel}
                                  </span>
                                ) : (
                                  <>
                                    {itemDates.publishedDateLabel
                                      ? `Publié le ${itemDates.publishedDateLabel} · `
                                      : ''}
                                    Disparaît le {itemDates.disappearanceDateLabel}
                                  </>
                                )}
                              </span>
                            </div>

                            <h4 className="font-editorial text-lg sm:text-xl font-bold text-[#1E1B18] group-hover:text-[#B82E3D] transition-colors leading-snug [overflow-wrap:anywhere]">
                              {item.title}
                            </h4>

                            <p className="text-[13px] sm:text-sm text-[#524940] leading-relaxed [overflow-wrap:anywhere]">
                              {summaryText}
                            </p>

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#21463A] group-hover:text-[#B82E3D] transition-colors">
                                <span>Découvrir l’article</span>
                                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                              </span>
                              {item.linkUrl?.trim() && (
                                <span className="text-[11px] font-medium text-[#7D746A]">
                                  Lien bonus inclus
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Clean Single-Row Editorial Footer */}
        <footer className="px-4 sm:px-7 py-3 bg-white border-t border-[#E5DDD0] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-[#6E655B] min-w-0">
            <Calendar className="w-3.5 h-3.5 text-[#B82E3D] shrink-0" />
            <span className="truncate">
              Disparaît le {editionDates.disappearanceDateLabel} (visible jusqu’au{' '}
              {editionDates.lastVisibleDateLabel})
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#18352C] text-white text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            Fermer
          </button>
        </footer>
      </div>

      {/* Fullscreen Image Lightbox */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-[130] bg-black/85 flex flex-col items-center justify-center p-4 gap-3"
          onClick={(e) => {
            e.stopPropagation();
            setLightboxImage(null);
          }}
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            aria-label="Fermer l’aperçu plein écran"
            className="fixed top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxImage.url}
            alt={lightboxImage.title}
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[82dvh] object-contain rounded-2xl shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
          {lightboxImage.title && (
            <p className="text-sm font-medium text-white/90 text-center max-w-xl [overflow-wrap:anywhere]">
              {lightboxImage.title}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
