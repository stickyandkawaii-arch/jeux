import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Edit3,
  ExternalLink,
  Film,
  Image as ImageIcon,
  MessageSquareQuote,
  Pause,
  Play,
  Plus,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  HomeCommunityTapeColor,
  HomeCommunityWallItem,
  HomeCommunityWallItemType,
} from '../../types';
import { compressImageFileToDataUrl } from '../../utils/imageUpload';
import { DirectText } from '../common/DirectEditPrimitives';

export type ResolvedVideoMedia =
  | { kind: 'direct'; src: string }
  | { kind: 'youtube'; embedUrl: string; thumbUrl: string; originalUrl: string }
  | { kind: 'vimeo'; embedUrl: string; originalUrl: string }
  | { kind: 'external'; originalUrl: string }
  | { kind: 'none' };

export function resolveCommunityVideoMedia(rawUrl?: string): ResolvedVideoMedia {
  const url = (rawUrl || '').trim();
  if (!url) return { kind: 'none' };

  // YouTube / YouTube Shorts / youtu.be
  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i
  );
  if (ytMatch && ytMatch[1]) {
    const id = ytMatch[1];
    return {
      kind: 'youtube',
      embedUrl: `https://www.youtube.com/embed/${id}?autoplay=1&rel=0&playsinline=1`,
      thumbUrl: `https://img.youtube.com/vi/${id}/hqdefault.jpg`,
      originalUrl: url,
    };
  }

  // Vimeo
  const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?(\d{6,12})/i);
  if (vimeoMatch && vimeoMatch[1]) {
    const id = vimeoMatch[1];
    return {
      kind: 'vimeo',
      embedUrl: `https://player.vimeo.com/video/${id}?autoplay=1`,
      originalUrl: url,
    };
  }

  // Direct HTML5 video files
  if (
    /\.(mp4|webm|mov|m4v|ogv)(\?.*)?$/i.test(url) ||
    url.startsWith('data:video/') ||
    url.startsWith('blob:')
  ) {
    return { kind: 'direct', src: url };
  }

  return { kind: 'external', originalUrl: url };
}

const TAPE_STYLES: Record<
  HomeCommunityTapeColor,
  { fill: string; stripe: string; border: string; label: string }
> = {
  crimson: {
    fill: '#C83E4D',
    stripe: '#FBE5E7',
    border: '#A72C3A',
    label: 'Framboise / Noël',
  },
  pine: {
    fill: '#21463A',
    stripe: '#DCECE6',
    border: '#17342A',
    label: 'Sapin / Atelier',
  },
  gold: {
    fill: '#C99A3B',
    stripe: '#FFF6DE',
    border: '#A67C28',
    label: 'Doré / Miel',
  },
  rose: {
    fill: '#B76E79',
    stripe: '#FCEEF1',
    border: '#985560',
    label: 'Vieux rose',
  },
};

const WashiTapeStrip: React.FC<{
  color?: HomeCommunityTapeColor;
  variant?: 'center' | 'corner';
}> = ({ color = 'crimson', variant = 'center' }) => {
  const palette = TAPE_STYLES[color] || TAPE_STYLES.crimson;
  const uid = `wt-${color}-${variant}`;
  if (variant === 'corner') {
    return (
      <svg
        viewBox="0 0 88 26"
        aria-hidden="true"
        className="w-20 h-6 pointer-events-none select-none opacity-85 drop-shadow-[0_1px_1px_rgba(30,27,24,0.12)]"
      >
        <defs>
          <pattern
            id={`${uid}-dots`}
            width="10"
            height="10"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="5" cy="5" r="1.5" fill={palette.stripe} fillOpacity="0.65" />
          </pattern>
        </defs>
        <path
          d="M4 2 L84 2 L86 7 L83 13 L86 19 L84 24 L4 24 L2 18 L5 13 L2 7 Z"
          fill={palette.fill}
          fillOpacity="0.78"
        />
        <path
          d="M4 2 L84 2 L86 7 L83 13 L86 19 L84 24 L4 24 L2 18 L5 13 L2 7 Z"
          fill={`url(#${uid}-dots)`}
        />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 96 24"
      aria-hidden="true"
      className="w-24 h-6 pointer-events-none select-none opacity-85 drop-shadow-[0_1px_1px_rgba(30,27,24,0.12)]"
    >
      <defs>
        <pattern
          id={`${uid}-stripes`}
          width="10"
          height="10"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(35)"
        >
          <rect width="3" height="10" fill={palette.stripe} fillOpacity="0.45" />
        </pattern>
      </defs>
      <path
        d="M3 2 L93 2 L95 6 L92 12 L95 18 L93 22 L3 22 L1 17 L4 12 L1 7 Z"
        fill={palette.fill}
        fillOpacity="0.8"
      />
      <path
        d="M3 2 L93 2 L95 6 L92 12 L95 18 L93 22 L3 22 L1 17 L4 12 L1 7 Z"
        fill={`url(#${uid}-stripes)`}
      />
    </svg>
  );
};

const MiniPostmarkIcon: React.FC = () => (
  <svg
    viewBox="0 0 42 42"
    aria-hidden="true"
    className="w-8 h-8 text-[#21463A]/35 shrink-0"
  >
    <circle
      cx="21"
      cy="21"
      r="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeDasharray="2.5 2"
    />
    <circle cx="21" cy="21" r="11.5" fill="none" stroke="currentColor" strokeWidth="1" />
    <path
      d="M15 21.5 L19.2 25.2 L27.5 16.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const CARD_TILT_CLASSES = [
  '-rotate-[1deg]',
  'rotate-[0.8deg]',
  '-rotate-[0.6deg]',
  'rotate-[1.1deg]',
  '-rotate-[0.8deg]',
  'rotate-[0.6deg]',
];

interface HomeCommunityWallSectionProps {
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  autoScroll?: boolean;
  speed?: 'slow' | 'normal' | 'fast';
  items: HomeCommunityWallItem[];
  isWinter: boolean;
  isAdmin?: boolean;
  editMode?: boolean;
  onUpdateField?: (
    field: 'communityWallEyebrow' | 'communityWallTitle' | 'communityWallSubtitle',
    nextValue: string
  ) => void;
  onEditSection?: () => void;
}

export const HomeCommunityWallSection: React.FC<HomeCommunityWallSectionProps> = ({
  eyebrow = 'Arrivé dans ta boîte aux lettres',
  title = 'Tes petits mots, photos & déballages',
  subtitle = 'Tes retours, photos d’ouverture et vidéos d’unboxing illuminent l’atelier chaque semaine.',
  autoScroll = true,
  speed = 'normal',
  items,
  isWinter,
  isAdmin = false,
  editMode = false,
  onUpdateField,
  onEditSection,
}) => {
  const isDirectEditing = Boolean(editMode && onUpdateField);
  const [filter, setFilter] = useState<'all' | HomeCommunityWallItemType>('all');
  const [isPausedByUser, setIsPausedByUser] = useState(false);
  const [isHoverPaused, setIsHoverPaused] = useState(false);
  const [isTouchPaused, setIsTouchPaused] = useState(false);
  const [lightboxItemId, setLightboxItemId] = useState<string | null>(null);
  const [brokenMediaIds, setBrokenMediaIds] = useState<Record<string, boolean>>({});
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const touchResumeTimerRef = useRef<number | null>(null);
  const scrollCarryRef = useRef<number>(0);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const counts = useMemo(() => {
    let text = 0;
    let image = 0;
    let video = 0;
    items.forEach((it) => {
      if (it.type === 'text') text++;
      else if (it.type === 'image') image++;
      else if (it.type === 'video') video++;
    });
    return { all: items.length, text, image, video };
  }, [items]);

  const activeTypesCount =
    (counts.text > 0 ? 1 : 0) + (counts.image > 0 ? 1 : 0) + (counts.video > 0 ? 1 : 0);

  const filteredItems = useMemo(() => {
    if (filter === 'all') return items;
    return items.filter((it) => it.type === filter);
  }, [items, filter]);

  // Duplicate list for seamless infinite scroll only when there are enough cards to loop cleanly
  const shouldLoop = filteredItems.length >= 3;
  const renderedItems = useMemo(() => {
    if (!shouldLoop) {
      return filteredItems.map((item, idx) => ({ item, renderKey: `${item.id}-a-${idx}` }));
    }
    return [
      ...filteredItems.map((item, idx) => ({ item, renderKey: `${item.id}-a-${idx}` })),
      ...filteredItems.map((item, idx) => ({ item, renderKey: `${item.id}-b-${idx}` })),
    ];
  }, [filteredItems, shouldLoop]);

  // Reset scroll cleanly when switching filter
  useEffect(() => {
    if (trackRef.current) {
      trackRef.current.scrollLeft = 0;
    }
    scrollCarryRef.current = 0;
  }, [filter]);

  // Continuous smooth horizontal scrolling via requestAnimationFrame
  useEffect(() => {
    const canRun =
      autoScroll &&
      shouldLoop &&
      !prefersReducedMotion &&
      !isPausedByUser &&
      !isHoverPaused &&
      !isTouchPaused &&
      !lightboxItemId;

    if (!canRun) return;

    const pxPerSec = speed === 'slow' ? 20 : speed === 'fast' ? 54 : 34;
    let rafId = 0;
    let lastTs = performance.now();

    const step = (now: number) => {
      const el = trackRef.current;
      const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;

      if (el) {
        const halfWidth = el.scrollWidth / 2;
        if (halfWidth > el.clientWidth * 0.5) {
          scrollCarryRef.current += pxPerSec * dt;
          const delta = Math.floor(scrollCarryRef.current);
          if (delta >= 1) {
            scrollCarryRef.current -= delta;
            let next = el.scrollLeft + delta;
            if (next >= halfWidth) {
              next -= halfWidth;
            }
            el.scrollLeft = next;
          }
        }
      }
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    autoScroll,
    shouldLoop,
    prefersReducedMotion,
    isPausedByUser,
    isHoverPaused,
    isTouchPaused,
    lightboxItemId,
    speed,
  ]);

  useEffect(() => {
    return () => {
      if (touchResumeTimerRef.current) {
        window.clearTimeout(touchResumeTimerRef.current);
      }
    };
  }, []);

  const handleTouchStart = () => {
    if (touchResumeTimerRef.current) {
      window.clearTimeout(touchResumeTimerRef.current);
      touchResumeTimerRef.current = null;
    }
    setIsTouchPaused(true);
  };

  const handleTouchEnd = () => {
    if (touchResumeTimerRef.current) {
      window.clearTimeout(touchResumeTimerRef.current);
    }
    touchResumeTimerRef.current = window.setTimeout(() => {
      setIsTouchPaused(false);
    }, 2600);
  };

  const handleStepScroll = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const stepPx = 300;
    const halfWidth = el.scrollWidth / 2;

    if (shouldLoop && direction === -1 && el.scrollLeft <= 12 && halfWidth > 0) {
      el.scrollLeft = halfWidth;
    } else if (shouldLoop && direction === 1 && halfWidth > 0 && el.scrollLeft >= halfWidth) {
      el.scrollLeft = el.scrollLeft - halfWidth;
    }
    el.scrollBy({ left: direction * stepPx, behavior: 'smooth' });
  };

  // Lightbox keyboard navigation
  const lightboxIndex = useMemo(
    () => (lightboxItemId ? filteredItems.findIndex((it) => it.id === lightboxItemId) : -1),
    [filteredItems, lightboxItemId]
  );
  const activeLightboxItem = lightboxIndex >= 0 ? filteredItems[lightboxIndex] : null;

  useEffect(() => {
    if (!activeLightboxItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxItemId(null);
      } else if (e.key === 'ArrowRight' && filteredItems.length > 1) {
        const nextIdx = (lightboxIndex + 1) % filteredItems.length;
        setLightboxItemId(filteredItems[nextIdx].id);
      } else if (e.key === 'ArrowLeft' && filteredItems.length > 1) {
        const prevIdx = (lightboxIndex - 1 + filteredItems.length) % filteredItems.length;
        setLightboxItemId(filteredItems[prevIdx].id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeLightboxItem, filteredItems, lightboxIndex]);

  if ((!items || items.length === 0) && !isDirectEditing) return null;

  const fadeBgFrom = isWinter ? 'from-[#F7FBF9]' : 'from-[#FAF6EE]';

  return (
    <section
      aria-label={title}
      className={`relative rounded-[28px] border overflow-hidden shadow-sm py-7 sm:py-9 ${
        isWinter
          ? 'bg-gradient-to-b from-white via-[#F7FBF9] to-[#EFF6F3] border-[#D4E0DC]'
          : 'bg-gradient-to-b from-[#FFFDF9] via-[#FAF6EE] to-[#F4ECE1] border-[#E5DDD0]'
      }`}
    >
      {/* Subtle stationery dot-grid atmosphere */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-45 [background-image:radial-gradient(rgba(33,70,58,0.11)_1px,transparent_1px)] [background-size:22px_22px]"
      />

      {/* Editorial Header */}
      <div className="relative z-10 px-4 sm:px-8 max-w-4xl mx-auto text-center space-y-2">
        {(eyebrow || isDirectEditing) && (
          <DirectText
            value={eyebrow || ''}
            editing={isDirectEditing}
            onChange={(val) => onUpdateField?.('communityWallEyebrow', val)}
            as="p"
            placeholder="Sur-titre en italique…"
            inputClassName="text-center"
            className={`font-serif italic text-base sm:text-lg font-medium ${
              isWinter ? 'text-[#21463A]' : 'text-[#B82E3D]'
            }`}
          />
        )}
        <DirectText
          value={title || ''}
          editing={isDirectEditing}
          onChange={(val) => onUpdateField?.('communityWallTitle', val)}
          as="h2"
          placeholder="Titre du mur…"
          inputClassName="text-center"
          className={`font-editorial text-2xl sm:text-3xl font-bold leading-tight text-balance ${
            isWinter ? 'text-[#21463A]' : 'text-[#1E1B18]'
          }`}
        />
        {(subtitle || isDirectEditing) && (
          <DirectText
            value={subtitle || ''}
            editing={isDirectEditing}
            onChange={(val) => onUpdateField?.('communityWallSubtitle', val)}
            as="p"
            multiline
            placeholder="Sous-titre du mur…"
            inputClassName="text-center"
            className="text-xs sm:text-sm text-[#5C534A] max-w-2xl mx-auto leading-relaxed"
          />
        )}
      </div>

      {/* Interactive Filter & Playback Controls */}
      <div className="relative z-10 mt-5 px-4 sm:px-8 flex flex-wrap items-center justify-center sm:justify-between gap-3 max-w-6xl mx-auto">
        {activeTypesCount > 1 ? (
          <div
            role="tablist"
            aria-label="Filtrer les retours clients"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/85 border border-[#E2D9CB]"
          >
            {(
              [
                { id: 'all', label: 'Tout', count: counts.all },
                { id: 'text', label: 'Avis', count: counts.text },
                { id: 'image', label: 'Photos', count: counts.image },
                { id: 'video', label: 'Vidéos', count: counts.video },
              ] as const
            )
              .filter((tab) => tab.id === 'all' || tab.count > 0)
              .map((tab) => {
                const isActive = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setFilter(tab.id)}
                    className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21463A] ${
                      isActive
                        ? 'bg-[#21463A] text-white shadow-2xs'
                        : 'text-[#5C534A] hover:text-[#1E1B18] hover:bg-[#FAF7F2]'
                    }`}
                  >
                    {tab.label}{' '}
                    <span className="opacity-75 font-postal-mono text-[11px]">
                      ({tab.count})
                    </span>
                  </button>
                );
              })}
          </div>
        ) : (
          <div />
        )}

        <div className="inline-flex items-center gap-1.5">
          {autoScroll && shouldLoop && !prefersReducedMotion && (
            <button
              type="button"
              onClick={() => setIsPausedByUser((p) => !p)}
              aria-label={
                isPausedByUser
                  ? 'Relancer le défilement automatique'
                  : 'Mettre en pause le défilement'
              }
              className="h-10 px-3 rounded-xl bg-white/90 hover:bg-white border border-[#DCD3C5] text-xs font-semibold text-[#2C2621] inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21463A]"
            >
              {isPausedByUser ? (
                <>
                  <Play className="w-3.5 h-3.5 text-[#21463A]" />
                  <span>Défiler</span>
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5 text-[#21463A]" />
                  <span>Pause</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => handleStepScroll(-1)}
            aria-label="Faire défiler vers la gauche"
            className="w-10 h-10 rounded-xl bg-white/90 hover:bg-white border border-[#DCD3C5] text-[#21463A] inline-flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21463A]"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleStepScroll(1)}
            aria-label="Faire défiler vers la droite"
            className="w-10 h-10 rounded-xl bg-white/90 hover:bg-white border border-[#DCD3C5] text-[#21463A] inline-flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21463A]"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Horizontal Scrapbook Stream */}
      <div
        className="relative z-10 mt-6"
        onMouseEnter={() => setIsHoverPaused(true)}
        onMouseLeave={() => setIsHoverPaused(false)}
        onFocus={() => setIsHoverPaused(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setIsHoverPaused(false);
          }
        }}
      >
        {/* Soft Left & Right Edge Fades */}
        <div
          aria-hidden="true"
          className={`pointer-events-none hidden sm:block absolute inset-y-0 left-0 w-12 z-20 bg-gradient-to-r ${fadeBgFrom} to-transparent`}
        />
        <div
          aria-hidden="true"
          className={`pointer-events-none hidden sm:block absolute inset-y-0 right-0 w-12 z-20 bg-gradient-to-l ${fadeBgFrom} to-transparent`}
        />

        <div
          ref={trackRef}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
          className={`flex items-center gap-5 sm:gap-6 overflow-x-auto no-scrollbar px-5 sm:px-10 pt-5 pb-6 ${
            !shouldLoop ? 'justify-start sm:justify-center' : ''
          }`}
        >
          {renderedItems.map(({ item, renderKey }, idx) => {
            const tiltClass = CARD_TILT_CLASSES[idx % CARD_TILT_CLASSES.length];
            const tapeColor: HomeCommunityTapeColor =
              item.tapeColor ||
              (['crimson', 'pine', 'gold', 'rose'][idx % 4] as HomeCommunityTapeColor);
            const isBroken = Boolean(brokenMediaIds[item.id]);

            if (item.type === 'text') {
              const starCount =
                typeof item.rating === 'number' && item.rating >= 1
                  ? Math.min(5, Math.max(1, Math.round(item.rating)))
                  : 0;
              return (
                <button
                  key={renderKey}
                  type="button"
                  onClick={() => setLightboxItemId(item.id)}
                  className={`group relative shrink-0 w-[265px] sm:w-[295px] text-left bg-[#FFFDF9] border border-[#E4DBD0] rounded-2xl p-5 pt-6 shadow-[0_8px_22px_-12px_rgba(30,27,24,0.22)] transition-transform duration-200 ease-out cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21463A] ${tiltClass} hover:rotate-0 hover:-translate-y-1.5`}
                >
                  {/* Washi tape at top center */}
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <WashiTapeStrip color={tapeColor} variant="center" />
                  </div>

                  {/* Top Row: Stars & Postage Mark */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-0.5" aria-label={starCount ? `${starCount} étoiles sur 5` : 'Avis client'}>
                      {starCount > 0 ? (
                        Array.from({ length: 5 }).map((_, sIdx) => (
                          <Star
                            key={sIdx}
                            className={`w-3.5 h-3.5 ${
                              sIdx < starCount
                                ? 'text-[#C99A3B] fill-[#C99A3B]'
                                : 'text-[#DDD4C6]'
                            }`}
                          />
                        ))
                      ) : (
                        <MessageSquareQuote className="w-4 h-4 text-[#B82E3D]" />
                      )}
                    </div>
                    <MiniPostmarkIcon />
                  </div>

                  {/* Quote on delicate stationery lines */}
                  <p className="text-[14px] sm:text-[14.5px] leading-[1.68] text-[#2C2621] line-clamp-5 [background-image:repeating-linear-gradient(transparent,transparent_23px,rgba(33,70,58,0.07)_23px,rgba(33,70,58,0.07)_24px)] pb-1">
                    « {item.quote || item.caption || 'Un grand merci pour ce joli courrier !'} »
                  </p>

                  {/* Clean Unboxed Author Metadata */}
                  <div className="mt-4 pt-3 border-t border-[#ECE4D9] flex items-center gap-1.5 text-xs">
                    <span className="font-bold text-[#21463A] truncate">
                      {item.author || 'Client·e vérifié·e'}
                    </span>
                    {item.subtitle && (
                      <>
                        <span aria-hidden="true" className="text-[#B5AA9C]">
                          ·
                        </span>
                        <span className="text-[#6B6157] truncate">{item.subtitle}</span>
                      </>
                    )}
                  </div>
                </button>
              );
            }

            if (item.type === 'image') {
              const imgSrc = (item.mediaUrl || '').trim();
              return (
                <button
                  key={renderKey}
                  type="button"
                  onClick={() => setLightboxItemId(item.id)}
                  className={`group relative shrink-0 w-[248px] sm:w-[272px] text-left bg-white border border-[#E4DBD0] rounded-2xl p-2.5 pb-4 shadow-[0_8px_22px_-12px_rgba(30,27,24,0.24)] transition-transform duration-200 ease-out cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21463A] ${tiltClass} hover:rotate-0 hover:-translate-y-1.5`}
                >
                  {/* Washi tape top-left corner */}
                  <div className="absolute -top-3 left-5 -rotate-6 z-10">
                    <WashiTapeStrip color={tapeColor} variant="corner" />
                  </div>

                  <div className="relative aspect-[4/4.2] w-full rounded-xl overflow-hidden bg-[#F4EEE6]">
                    {imgSrc && !isBroken ? (
                      <img
                        src={imgSrc}
                        alt={item.caption || `Photo partagée par ${item.author || 'un client'}`}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        onError={() =>
                          setBrokenMediaIds((prev) => ({ ...prev, [item.id]: true }))
                        }
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#8C8175] px-4 text-center">
                        <ImageIcon className="w-7 h-7 opacity-60" />
                        <span className="text-xs font-medium">Photo d’atelier</span>
                      </div>
                    )}
                  </div>

                  <div className="mt-3 px-1.5 space-y-1">
                    {item.caption && (
                      <p className="font-editorial text-sm font-bold text-[#1E1B18] leading-snug line-clamp-2">
                        {item.caption}
                      </p>
                    )}
                    <div className="flex items-center gap-1.5 text-xs text-[#6B6157]">
                      <span className="font-semibold text-[#21463A] truncate">
                        {item.author || 'Client·e'}
                      </span>
                      {item.subtitle && (
                        <>
                          <span aria-hidden="true" className="text-[#B5AA9C]">
                            ·
                          </span>
                          <span className="truncate">{item.subtitle}</span>
                        </>
                      )}
                    </div>
                  </div>
                </button>
              );
            }

            // Video card
            const resolvedVideo = resolveCommunityVideoMedia(item.mediaUrl);
            const posterSrc =
              (item.posterUrl || '').trim() ||
              (resolvedVideo.kind === 'youtube' ? resolvedVideo.thumbUrl : '');

            return (
              <button
                key={renderKey}
                type="button"
                onClick={() => setLightboxItemId(item.id)}
                className={`group relative shrink-0 w-[228px] sm:w-[252px] text-left bg-white border border-[#E4DBD0] rounded-2xl p-2.5 pb-4 shadow-[0_8px_22px_-12px_rgba(30,27,24,0.26)] transition-transform duration-200 ease-out cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21463A] ${tiltClass} hover:rotate-0 hover:-translate-y-1.5`}
              >
                {/* Washi tape top-right diagonal */}
                <div className="absolute -top-3 right-5 rotate-6 z-10">
                  <WashiTapeStrip color={tapeColor} variant="corner" />
                </div>

                <div className="relative aspect-[9/12] w-full rounded-xl overflow-hidden bg-[#1E1B18]">
                  {resolvedVideo.kind === 'direct' && !prefersReducedMotion ? (
                    <video
                      src={resolvedVideo.src}
                      poster={posterSrc || undefined}
                      muted
                      loop
                      playsInline
                      autoPlay
                      preload="metadata"
                      className="w-full h-full object-cover"
                    />
                  ) : posterSrc && !isBroken ? (
                    <img
                      src={posterSrc}
                      alt={item.caption || `Vidéo partagée par ${item.author || 'un client'}`}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      onError={() =>
                        setBrokenMediaIds((prev) => ({ ...prev, [item.id]: true }))
                      }
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-[#21463A] via-[#2C5648] to-[#1A352C] flex flex-col items-center justify-center text-white/80 gap-2 px-4 text-center">
                      <Film className="w-8 h-8 opacity-75" />
                      <span className="text-xs font-medium">Vidéo d’unboxing</span>
                    </div>
                  )}

                  {/* Measured contrast scrim */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/20"
                  />

                  {/* Quiet top-left video indicator */}
                  <div className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-white/95 drop-shadow-sm">
                    <Film className="w-3.5 h-3.5" />
                    <span>Vidéo</span>
                  </div>

                  {/* Centered Play Affordance */}
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="w-12 h-12 rounded-full bg-white/95 text-[#B82E3D] shadow-lg flex items-center justify-center transition-transform duration-200 group-hover:scale-110">
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    </span>
                  </div>
                </div>

                <div className="mt-3 px-1.5 space-y-1">
                  {item.caption && (
                    <p className="font-editorial text-sm font-bold text-[#1E1B18] leading-snug line-clamp-2">
                      {item.caption}
                    </p>
                  )}
                  <div className="flex items-center gap-1.5 text-xs text-[#6B6157]">
                    <span className="font-semibold text-[#21463A] truncate">
                      {item.author || 'Client·e'}
                    </span>
                    {item.subtitle && (
                      <>
                        <span aria-hidden="true" className="text-[#B5AA9C]">
                          ·
                        </span>
                        <span className="truncate">{item.subtitle}</span>
                      </>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Lightbox Modal for Reading / Viewing Photos & Playing Videos */}
      {activeLightboxItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeLightboxItem.caption || `Retour de ${activeLightboxItem.author}`}
          className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
          onClick={() => setLightboxItemId(null)}
        >
          <div
            className="relative w-full max-w-2xl bg-[#FFFDF9] border border-[#E5DDD0] rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Lightbox Header */}
            <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[#ECE4D9] bg-white">
              <div className="min-w-0 flex items-center gap-2 text-xs text-[#5C534A]">
                <span className="font-bold text-[#21463A] truncate">
                  {activeLightboxItem.author || 'Client·e'}
                </span>
                {activeLightboxItem.subtitle && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{activeLightboxItem.subtitle}</span>
                  </>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {filteredItems.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const prevIdx =
                          (lightboxIndex - 1 + filteredItems.length) % filteredItems.length;
                        setLightboxItemId(filteredItems[prevIdx].id);
                      }}
                      aria-label="Élément précédent"
                      className="w-9 h-9 rounded-xl border border-[#E2D9CB] text-[#21463A] hover:bg-[#FAF7F2] inline-flex items-center justify-center cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const nextIdx = (lightboxIndex + 1) % filteredItems.length;
                        setLightboxItemId(filteredItems[nextIdx].id);
                      }}
                      aria-label="Élément suivant"
                      className="w-9 h-9 rounded-xl border border-[#E2D9CB] text-[#21463A] hover:bg-[#FAF7F2] inline-flex items-center justify-center cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setLightboxItemId(null)}
                  aria-label="Fermer"
                  className="w-9 h-9 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE8DD] text-[#1E1B18] inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Lightbox Body */}
            <div className="overflow-y-auto p-5 sm:p-6 space-y-4">
              {activeLightboxItem.type === 'text' && (
                <div className="space-y-4 py-2">
                  {typeof activeLightboxItem.rating === 'number' && activeLightboxItem.rating > 0 && (
                    <div className="flex items-center gap-1">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-4 h-4 ${
                            i < Math.round(activeLightboxItem.rating || 0)
                              ? 'text-[#C99A3B] fill-[#C99A3B]'
                              : 'text-[#DDD4C6]'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                  <blockquote className="font-editorial text-lg sm:text-xl leading-relaxed text-[#1E1B18]">
                    « {activeLightboxItem.quote || activeLightboxItem.caption} »
                  </blockquote>
                </div>
              )}

              {activeLightboxItem.type === 'image' && (
                <div className="space-y-3">
                  {activeLightboxItem.mediaUrl && (
                    <div className="rounded-2xl overflow-hidden bg-[#F4EEE6] border border-[#E5DDD0] max-h-[60vh] flex items-center justify-center">
                      <img
                        src={activeLightboxItem.mediaUrl}
                        alt={activeLightboxItem.caption || activeLightboxItem.author}
                        referrerPolicy="no-referrer"
                        className="w-full max-h-[60vh] object-contain"
                      />
                    </div>
                  )}
                  {activeLightboxItem.caption && (
                    <p className="font-editorial text-base font-bold text-[#1E1B18]">
                      {activeLightboxItem.caption}
                    </p>
                  )}
                  {activeLightboxItem.quote && (
                    <p className="text-sm text-[#5C534A] leading-relaxed">
                      {activeLightboxItem.quote}
                    </p>
                  )}
                </div>
              )}

              {activeLightboxItem.type === 'video' && (() => {
                const videoInfo = resolveCommunityVideoMedia(activeLightboxItem.mediaUrl);
                const poster =
                  activeLightboxItem.posterUrl ||
                  (videoInfo.kind === 'youtube' ? videoInfo.thumbUrl : '');
                return (
                  <div className="space-y-3">
                    {videoInfo.kind === 'direct' && (
                      <div className="rounded-2xl overflow-hidden bg-black flex items-center justify-center max-h-[62vh]">
                        <video
                          src={videoInfo.src}
                          poster={poster || undefined}
                          controls
                          autoPlay
                          playsInline
                          className="w-full max-h-[62vh]"
                        />
                      </div>
                    )}
                    {(videoInfo.kind === 'youtube' || videoInfo.kind === 'vimeo') && (
                      <div className="aspect-video w-full rounded-2xl overflow-hidden bg-black">
                        <iframe
                          src={videoInfo.embedUrl}
                          title={activeLightboxItem.caption || 'Vidéo client'}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                          className="w-full h-full border-0"
                        />
                      </div>
                    )}
                    {videoInfo.kind === 'external' && (
                      <div className="relative rounded-2xl overflow-hidden bg-[#1E1B18] max-h-[55vh] flex items-center justify-center">
                        {poster ? (
                          <img
                            src={poster}
                            alt={activeLightboxItem.caption || 'Aperçu vidéo'}
                            referrerPolicy="no-referrer"
                            className="w-full max-h-[55vh] object-cover opacity-80"
                          />
                        ) : (
                          <div className="h-56 w-full flex items-center justify-center text-white/70">
                            <Film className="w-10 h-10" />
                          </div>
                        )}
                        <div className="absolute inset-0 bg-black/35 flex items-center justify-center">
                          <a
                            href={videoInfo.originalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-5 py-3 rounded-xl bg-white text-[#1E1B18] hover:bg-[#FAF7F2] text-sm font-bold shadow-lg inline-flex items-center gap-2 transition-colors"
                          >
                            <Play className="w-4 h-4 text-[#B82E3D] fill-current" />
                            <span>Regarder la vidéo</span>
                            <ExternalLink className="w-4 h-4 opacity-70" />
                          </a>
                        </div>
                      </div>
                    )}
                    {videoInfo.kind === 'none' && (
                      <div className="relative rounded-2xl overflow-hidden bg-[#1E1B18] max-h-[50vh] flex items-center justify-center">
                        {poster && (
                          <img
                            src={poster}
                            alt={activeLightboxItem.caption || 'Aperçu vidéo'}
                            referrerPolicy="no-referrer"
                            className="w-full max-h-[50vh] object-cover opacity-85"
                          />
                        )}
                        <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/80 via-black/45 to-transparent text-white flex flex-wrap items-center justify-between gap-3">
                          <p className="text-xs sm:text-sm">
                            {isAdmin
                              ? 'Aucun lien vidéo renseigné sur cette carte pour le moment.'
                              : 'Vidéo bientôt disponible à l’atelier.'}
                          </p>
                          {isAdmin && onEditSection && (
                            <button
                              type="button"
                              onClick={() => {
                                setLightboxItemId(null);
                                onEditSection();
                              }}
                              className="px-3.5 py-2 rounded-xl bg-white text-[#1E1B18] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Ajouter le lien vidéo</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                    {activeLightboxItem.caption && (
                      <p className="font-editorial text-base font-bold text-[#1E1B18]">
                        {activeLightboxItem.caption}
                      </p>
                    )}
                    {activeLightboxItem.quote && (
                      <p className="text-sm text-[#5C534A] leading-relaxed">
                        {activeLightboxItem.quote}
                      </p>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

/* ============================================================================
   ADMIN EDITOR FOR THE SCROLLING REVIEWS, PHOTOS & VIDEOS WALL
   ============================================================================ */

interface HomeCommunityWallEditorProps {
  blockData: Record<string, any>;
  onChange: (updater: (prev: Record<string, any>) => Record<string, any>) => void;
}

export const HomeCommunityWallEditor: React.FC<HomeCommunityWallEditorProps> = ({
  blockData,
  onChange,
}) => {
  const items: HomeCommunityWallItem[] = Array.isArray(blockData.communityWallItems)
    ? blockData.communityWallItems
    : [];
  const [uploadingId, setUploadingId] = useState<string | null>(null);

  const addItem = (type: HomeCommunityWallItemType) => {
    const colorOrder: HomeCommunityTapeColor[] = ['crimson', 'pine', 'gold', 'rose'];
    const tapeColor = colorOrder[items.length % colorOrder.length];
    const nextItem: HomeCommunityWallItem =
      type === 'text'
        ? {
            id: `cw-${Date.now()}`,
            type: 'text',
            author: 'Prénom',
            subtitle: 'Commande boutique',
            quote: 'Un vrai coup de cœur à la réception !',
            rating: 5,
            tapeColor,
          }
        : type === 'image'
        ? {
            id: `cw-${Date.now()}`,
            type: 'image',
            author: 'Prénom',
            subtitle: 'Courrier reçu',
            caption: 'Mon joli colis Sticky & Kawaii',
            mediaUrl: '',
            tapeColor,
          }
        : {
            id: `cw-${Date.now()}`,
            type: 'video',
            author: 'Prénom',
            subtitle: 'Vidéo d’ouverture',
            caption: 'Déballage du mois',
            mediaUrl: '',
            posterUrl: '',
            tapeColor,
          };

    onChange((prev) => ({
      ...prev,
      communityWallItems: [...(prev.communityWallItems || []), nextItem],
    }));
  };

  const updateItem = (
    idx: number,
    patch: Partial<HomeCommunityWallItem>
  ) => {
    onChange((prev) => ({
      ...prev,
      communityWallItems: (prev.communityWallItems || []).map(
        (it: HomeCommunityWallItem, i: number) => (i === idx ? { ...it, ...patch } : it)
      ),
    }));
  };

  const moveItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    onChange((prev) => {
      const next = [...(prev.communityWallItems || [])];
      [next[idx], next[target]] = [next[target], next[idx]];
      return { ...prev, communityWallItems: next };
    });
  };

  const removeItem = (idx: number) => {
    onChange((prev) => ({
      ...prev,
      communityWallItems: (prev.communityWallItems || []).filter(
        (_: any, i: number) => i !== idx
      ),
    }));
  };

  const handleImageUpload = async (
    idx: number,
    field: 'mediaUrl' | 'posterUrl',
    file?: File | null
  ) => {
    if (!file) return;
    const itemId = items[idx]?.id || String(idx);
    setUploadingId(`${itemId}-${field}`);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 720, 0.78);
      updateItem(idx, { [field]: dataUrl });
    } catch (err) {
      console.warn('Impossible de compresser cette image:', err);
    } finally {
      setUploadingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Scroll Settings */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-[#37322D] mb-1">
            Sur-titre (italique)
          </label>
          <input
            type="text"
            value={blockData.communityWallEyebrow || ''}
            onChange={(e) =>
              onChange((p) => ({ ...p, communityWallEyebrow: e.target.value }))
            }
            placeholder="Arrivé dans ta boîte aux lettres"
            className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18] select-text"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#37322D] mb-1">
            Titre principal
          </label>
          <input
            type="text"
            value={blockData.communityWallTitle || ''}
            onChange={(e) =>
              onChange((p) => ({ ...p, communityWallTitle: e.target.value }))
            }
            placeholder="Tes petits mots, photos & déballages"
            className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm font-semibold text-[#1E1B18] select-text"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-[#37322D] mb-1">
            Sous-titre
          </label>
          <input
            type="text"
            value={blockData.communityWallSubtitle || ''}
            onChange={(e) =>
              onChange((p) => ({ ...p, communityWallSubtitle: e.target.value }))
            }
            className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18] select-text"
          />
        </div>
        <div className="flex items-center gap-3">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#37322D] cursor-pointer">
            <input
              type="checkbox"
              checked={blockData.communityWallAutoScroll !== false}
              onChange={(e) =>
                onChange((p) => ({ ...p, communityWallAutoScroll: e.target.checked }))
              }
              className="w-4 h-4 accent-[#21463A]"
            />
            <span>Activer le défilement automatique en continu</span>
          </label>
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#37322D] mb-1">
            Vitesse du défilement
          </label>
          <select
            value={blockData.communityWallSpeed || 'normal'}
            onChange={(e) =>
              onChange((p) => ({
                ...p,
                communityWallSpeed: e.target.value as 'slow' | 'normal' | 'fast',
              }))
            }
            className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18]"
          >
            <option value="slow">Lente (douce)</option>
            <option value="normal">Normale</option>
            <option value="fast">Rapide</option>
          </select>
        </div>
      </div>

      {/* Add Card Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E5DDD0]">
        <p className="text-xs font-bold text-[#21463A]">
          Cartes du bandeau défilant ({items.length})
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => addItem('text')}
            className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE8DD] border border-[#D6CEC2] text-xs font-semibold text-[#1E1B18] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#21463A]" />
            <span>Avis texte</span>
          </button>
          <button
            type="button"
            onClick={() => addItem('image')}
            className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE8DD] border border-[#D6CEC2] text-xs font-semibold text-[#1E1B18] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#C99A3B]" />
            <span>Photo</span>
          </button>
          <button
            type="button"
            onClick={() => addItem('video')}
            className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE8DD] border border-[#D6CEC2] text-xs font-semibold text-[#1E1B18] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#B82E3D]" />
            <span>Vidéo</span>
          </button>
        </div>
      </div>

      {/* Items List (2 per row) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {items.map((item, idx) => (
          <div
            key={item.id || idx}
            className="rounded-2xl border border-[#E5DDD0] bg-[#FAF7F2]/70 p-4 space-y-3 flex flex-col justify-between"
          >
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[#21463A]">
                    #{idx + 1}
                  </span>
                  <select
                    value={item.type}
                    onChange={(e) =>
                      updateItem(idx, {
                        type: e.target.value as HomeCommunityWallItemType,
                      })
                    }
                    className="px-2.5 py-1 bg-white border border-[#D6CEC2] rounded-lg text-xs font-semibold text-[#1E1B18]"
                  >
                    <option value="text">Avis texte</option>
                    <option value="image">Photo</option>
                    <option value="video">Vidéo</option>
                  </select>
                  <select
                    value={item.tapeColor || 'crimson'}
                    onChange={(e) =>
                      updateItem(idx, {
                        tapeColor: e.target.value as HomeCommunityTapeColor,
                      })
                    }
                    className="px-2.5 py-1 bg-white border border-[#D6CEC2] rounded-lg text-xs text-[#37322D]"
                  >
                    <option value="crimson">Masking tape framboise</option>
                    <option value="pine">Masking tape sapin</option>
                    <option value="gold">Masking tape doré</option>
                    <option value="rose">Masking tape vieux rose</option>
                  </select>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveItem(idx, -1)}
                    className="p-1.5 rounded-lg bg-white border border-[#D6CEC2] text-[#37322D] disabled:opacity-35 cursor-pointer"
                    title="Monter"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === items.length - 1}
                    onClick={() => moveItem(idx, 1)}
                    className="p-1.5 rounded-lg bg-white border border-[#D6CEC2] text-[#37322D] disabled:opacity-35 cursor-pointer"
                    title="Descendre"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeItem(idx)}
                    className="p-1.5 rounded-lg bg-rose-50 border border-rose-200 text-[#B82E3D] cursor-pointer"
                    title="Supprimer cette carte"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#5C534A] mb-1">
                    Prénom / Auteur
                  </label>
                  <input
                    type="text"
                    value={item.author || ''}
                    onChange={(e) => updateItem(idx, { author: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18] select-text"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#5C534A] mb-1">
                    Produit ou contexte (sous-titre)
                  </label>
                  <input
                    type="text"
                    value={item.subtitle || ''}
                    onChange={(e) => updateItem(idx, { subtitle: e.target.value })}
                    placeholder="Ex: Courrier d’octobre · Mail Club"
                    className="w-full px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18] select-text"
                  />
                </div>
              </div>

              {item.type === 'text' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#5C534A] mb-1">
                      Note (étoiles)
                    </label>
                    <select
                      value={String(item.rating ?? 5)}
                      onChange={(e) =>
                        updateItem(idx, { rating: Number(e.target.value) })
                      }
                      className="px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18]"
                    >
                      <option value="5">5 étoiles</option>
                      <option value="4">4 étoiles</option>
                      <option value="3">3 étoiles</option>
                      <option value="0">Sans étoiles</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#5C534A] mb-1">
                      Texte de l’avis
                    </label>
                    <textarea
                      rows={3}
                      value={item.quote || ''}
                      onChange={(e) => updateItem(idx, { quote: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18] select-text"
                    />
                  </div>
                </div>
              )}

              {item.type === 'image' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#5C534A] mb-1">
                      Légende sous la photo
                    </label>
                    <input
                      type="text"
                      value={item.caption || ''}
                      onChange={(e) => updateItem(idx, { caption: e.target.value })}
                      className="w-full px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18] select-text"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={item.mediaUrl || ''}
                      onChange={(e) => updateItem(idx, { mediaUrl: e.target.value })}
                      placeholder="URL de l’image ou importer un fichier..."
                      className="flex-1 min-w-[160px] px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18] select-text"
                    />
                    <label className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#EFE8DD] border border-[#D6CEC2] text-xs font-semibold text-[#21463A] inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {uploadingId === `${item.id}-mediaUrl` ? 'Chargement...' : 'Importer'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          handleImageUpload(idx, 'mediaUrl', e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>
              )}

              {item.type === 'video' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#5C534A] mb-1">
                      Légende sous la vidéo
                    </label>
                    <input
                      type="text"
                      value={item.caption || ''}
                      onChange={(e) => updateItem(idx, { caption: e.target.value })}
                      className="w-full px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18] select-text"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#5C534A] mb-1">
                      Lien de la vidéo (.mp4, YouTube, Shorts, Vimeo)
                    </label>
                    <input
                      type="text"
                      value={item.mediaUrl || ''}
                      onChange={(e) => updateItem(idx, { mediaUrl: e.target.value })}
                      placeholder="https://youtube.com/shorts/..."
                      className="w-full px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18] select-text"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={item.posterUrl || ''}
                      onChange={(e) => updateItem(idx, { posterUrl: e.target.value })}
                      placeholder="Miniature (optionnel)"
                      className="flex-1 min-w-[140px] px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18] select-text"
                    />
                    <label className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#EFE8DD] border border-[#D6CEC2] text-xs font-semibold text-[#21463A] inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {uploadingId === `${item.id}-posterUrl` ? 'Chargement...' : 'Miniature'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          handleImageUpload(idx, 'posterUrl', e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
