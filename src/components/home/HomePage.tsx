import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { triggerAdventSnowBurst } from '../../utils/confetti';
import {
  getOptimizedProductImageUrl,
  handleOptimizedImageError,
} from '../../utils/fastBootstrapAndPreload';
import {
  ShoppingBag,
  Sparkles,
  Mail,
  Edit3,
  Save,
  Eye,
  EyeOff,
  ImagePlus,
  RotateCcw,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  CheckCircle2,
  Sliders,
  AlertTriangle,
  Tag,
  Gift,
  Copy,
  GripVertical,
  Snowflake,
  TreePine,
  Calendar,
  X,
  Gamepad2,
  Check,
  ExternalLink,
  Clock,
  Crop,
  ShieldCheck,
  MapPin,
  Lock,
  ArrowLeft,
  UploadCloud,
  Palette,
} from 'lucide-react';
import {
  AdventCalendarSettings,
  AdventDay,
  CustomSiteAmbiance,
  GameItem,
  HomeBaseBlockType,
  HomeCustomBlock,
  HomeInteractiveAdventureConfig,
  HomeFeaturedProduct,
  HomeNoveltyProduct,
  HomeCommunityWallItem,
  HomePageSettings,
  HomeSeasonalTheme,
  HomeSectionId,
  HomeTagColor,
  HomeUniverseCard,
  MailClubFormula,
  MailClubPageSettings,
  PostChristmasCalendarConfig,
  ShopCartItem,
  ShopSubscriptionPlanType,
  SiteThemeMode,
  ThumbnailCropSettings,
} from '../../types';
import type { HomeCloudSaveResult } from '../../utils/homeSettingsCloud';
import {
  DEFAULT_CLUB_FORMULAS_BLOCK,
  DEFAULT_COMMUNITY_WALL_BLOCK,
  DEFAULT_HOME_IMAGES,
  DEFAULT_HOME_SECTION_ORDER,
  DEFAULT_HOME_SETTINGS,
} from '../../data/defaultHomeSettings';
import {
  DEFAULT_ADVENT_ORDER,
  DEFAULT_ADVENT_SETTINGS,
} from '../../data/defaultAdventDays';
import {
  DEFAULT_MAIL_CLUB_IMAGES,
  DEFAULT_MAIL_CLUB_SETTINGS,
} from '../../data/defaultMailClubSettings';
import {
  PublicMailClubEditionsResponse,
  fetchPublicMailClubEditions,
} from '../../utils/mailClubEditionsClient';
import { formatEditionMonthLabel } from '../../utils/mailClubEditionRules';
import { OfficialShopHeader } from '../OfficialShopHeader';
import { Footer } from '../Footer';
import { ScrollToTopButton } from '../ScrollToTopButton';
import {
  CandyCaneRibbonTrim,
  ChaletAwningStrip,
  FestivePineGarland,
  HollySprigCorner,
} from '../common/ChristmasThemeDecor';
import {
  ScopedSiteThemeProvider,
  getActiveCustomAmbianceFromSettings,
  getAllSiteAmbiances,
  getAmbianceCssVars,
  getCustomAmbiancesFromSettings,
  resolveAmbianceById,
  useSiteTheme,
} from '../../utils/siteTheme';
const AmbianceCreatorModal = lazyWithRetry(() =>
  import('../common/AmbianceCreatorModal').then((m) => ({ default: m.AmbianceCreatorModal }))
);
import { getEffectiveCompanySettings } from '../../utils/shopDataService';
import { getCalaisChristmasMarketBannerState } from '../../utils/seasonalNotices';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
const AdventDayModal = lazyWithRetry(() => import('../advent/AdventDayModal').then((m) => ({ default: m.AdventDayModal })));
const AdventDayEditor = lazyWithRetry(() => import('../advent/AdventDayEditor').then((m) => ({ default: m.AdventDayEditor })));
const AdventPatienceModal = lazyWithRetry(() => import('../advent/AdventPatienceModal').then((m) => ({ default: m.AdventPatienceModal })));
const RichTextEditor = lazyWithRetry(() => import('../common/RichTextEditor').then((m) => ({ default: m.RichTextEditor })));
import { RichTextRenderer } from '../common/RichTextRenderer';
import { isAdminEmail } from '../../utils/categoriesAndUrls';
import { compressImageFileToDataUrl } from '../../utils/imageUpload';
import { MailClubFormulasGrid } from '../mailclub/MailClubFormulasGrid';
import {
  DEFAULT_SHOP_SETTINGS,
  formatPriceCents,
  getEffectiveProductStock,
} from '../../data/defaultShopSettings';
import {
  findUpcomingFlashSaleForProduct,
  getFlashSaleStatus,
  isProductNewActive,
  resolveProductCardPricing,
} from '../../utils/shopPricingEngine';
import { stripHtmlToPlainText } from '../../utils/htmlSanitizer';
import { ShopProduct, ShopStoreSettings } from '../../types';
import {
  getShopProductThumbnailCrop,
  getThumbnailCropStyle,
  withShopProductThumbnailCrop,
} from '../../utils/thumbnailCrop';
const ThumbnailCropModal = lazyWithRetry(() => import('../common/ThumbnailCropModal').then((m) => ({ default: m.ThumbnailCropModal })));
const ProductDraftConfirmModal = lazyWithRetry(() => import('../common/ProductDraftConfirmModal').then((m) => ({ default: m.ProductDraftConfirmModal })));
const ProductQuickEditModal = lazyWithRetry(() => import('../shop/ProductQuickEditModal').then((m) => ({ default: m.ProductQuickEditModal })));
import { ProductCardFlashNotice } from '../shop/FlashSaleCountdown';
const HomeGiftFinderCard = lazyWithRetry(() =>
  import('./HomeGiftFinderCard').then((m) => ({ default: m.HomeGiftFinderCard }))
);
const PostChristmasCalendarSection = lazyWithRetry(() =>
  import('./PostChristmasCalendarSection').then((m) => ({ default: m.PostChristmasCalendarSection }))
);
const HomeCommunityWallSection = lazyWithRetry(() =>
  import('./HomeCommunityWallSection').then((m) => ({ default: m.HomeCommunityWallSection }))
);
const HomeCommunityWallEditor = lazyWithRetry(() =>
  import('./HomeCommunityWallSection').then((m) => ({ default: m.HomeCommunityWallEditor }))
);
import {
  HomeInteractiveAdventureEditor,
  HomeInteractiveAdventureSection,
  normalizeAdventureConfig,
} from './HomeInteractiveAdventureSection';
import { navigateToPath, normalizeToCleanPath } from '../../utils/appRouter';
import {
  AdminBvButton,
  DirectEditToggleButton,
  DirectImageControls,
  DirectLinkPopoverButton,
  DirectPageToolbar,
  DirectSectionFrame,
  DirectText,
} from '../common/DirectEditPrimitives';

interface HomePageProps {
  settings: HomePageSettings;
  isSettingsLoading?: boolean;
  isDraftWorkspace?: boolean;
  mailClubSettings?: MailClubPageSettings;
  storeSettings?: ShopStoreSettings;
  shopProducts?: ShopProduct[];
  currentUserEmail: string;
  isSubscriber: boolean;
  adventDays?: AdventDay[];
  adventSettings?: AdventCalendarSettings;
  adventOpenedDays?: number[];
  games?: GameItem[];
  onOpenAdventDay?: (dayItem: AdventDay) => void;
  onSaveAdventDay?: (dayItem: AdventDay) => Promise<void> | void;
  onPlayGame?: (game: GameItem) => void;
  onSaveSettings: (settings: HomePageSettings) => Promise<HomeCloudSaveResult | void> | void;
  onSaveShopSettings?: (settings: ShopStoreSettings) => Promise<void> | void;
  onSaveMailClubSettings?: (settings: MailClubPageSettings) => Promise<void> | void;
  onSaveShopProduct?: (product: ShopProduct) => Promise<void> | void;
  onSwitchToGames: () => void;
  onSwitchToPostOffice: () => void;
  onSwitchToMailClub: () => void;
  onSwitchToAdvent?: () => void;
  onSwitchToShop?: () => void;
  onOpenShopProduct?: (slugOrId: string) => void;
  onAddBoxToCart?: (item: ShopCartItem, replaceCartLineId?: string) => void;
  onOpenCart?: () => void;
  onOpenShopBV?: () => void;
  onOpenProductInBV?: (productId: string) => void;
  onOpenHomeDraft?: () => void;
  onSwitchToLiveHome?: () => void;
  onResetDraftFromLive?: () => Promise<HomeCloudSaveResult | void> | void;
  onPublishDraftToLive?: () => Promise<HomeCloudSaveResult | void> | void;
  onOpenLoginModal: () => void;
  onSubscribeFormula?: (
    formula: MailClubFormula,
    initialPlan?: ShopSubscriptionPlanType,
    editionContext?: { editionId?: string; editionMonthKey?: string }
  ) => void;
}

const CORE_SECTION_IDS: HomeBaseBlockType[] = [
  'vitrine',
  'advent',
  'gift_finder',
  'interactive_adventure',
  'novelties',
  'club_formulas',
  'hero',
  'pillars',
  'community_wall',
  'universes',
];

const isCoreSectionId = (id: string): id is HomeBaseBlockType =>
  (CORE_SECTION_IDS as string[]).includes(id);

const HOME_SCHEDULES_BLOCK_ID = '__home_schedules';

const inferCustomBlockType = (
  b?: Partial<HomeCustomBlock> | null
): HomeBaseBlockType | null => {
  if (!b || !b.id || b.id === HOME_SCHEDULES_BLOCK_ID || b.id.startsWith('__')) {
    return null;
  }
  if (b.type && isCoreSectionId(b.type)) {
    return b.type;
  }
  const idLower = String(b.id).toLowerCase();
  for (const coreId of CORE_SECTION_IDS) {
    if (idLower === coreId || idLower.startsWith(`${coreId}-`) || idLower.startsWith(`${coreId}_copy`)) {
      return coreId;
    }
  }
  if (b.heroTitle !== undefined || b.heroSubtitle !== undefined) return 'hero';
  if (b.products !== undefined || b.vitrineTitle !== undefined) return 'vitrine';
  if (b.noveltiesProducts !== undefined || b.noveltiesTitle !== undefined) return 'novelties';
  if (b.clubFormulas !== undefined || b.clubFormulasTitle !== undefined) return 'club_formulas';
  if (b.adventBlockTitle !== undefined || b.adventBlockBadge !== undefined) return 'advent';
  if (b.pillars !== undefined || b.pillarsTitle !== undefined) return 'pillars';
  if (b.communityWallItems !== undefined || b.communityWallTitle !== undefined)
    return 'community_wall';
  if (b.interactiveAdventureConfig !== undefined) return 'interactive_adventure';
  if (b.universeCards !== undefined || b.spacesTitle !== undefined) return 'universes';
  return null;
};

const extractDeletedCoreSections = (
  customBlocks?: HomeCustomBlock[]
): HomeBaseBlockType[] => {
  if (!Array.isArray(customBlocks)) return [];
  const metaBlock = customBlocks.find((b) => b?.id === HOME_SCHEDULES_BLOCK_ID);
  const rawList = Array.isArray(metaBlock?.deletedCoreIds)
    ? metaBlock.deletedCoreIds
    : [];
  return Array.from(
    new Set(rawList.filter((id): id is HomeBaseBlockType => isCoreSectionId(String(id))))
  );
};

const extractPageAmbianceId = (customBlocks?: HomeCustomBlock[]): string => {
  if (!Array.isArray(customBlocks)) return '';
  const metaBlock = customBlocks.find((b) => b?.id === HOME_SCHEDULES_BLOCK_ID);
  return typeof metaBlock?.pageAmbianceId === 'string'
    ? metaBlock.pageAmbianceId.trim()
    : '';
};

const extractPostChristmasConfig = (
  customBlocks?: HomeCustomBlock[]
): PostChristmasCalendarConfig | undefined => {
  if (!Array.isArray(customBlocks)) return undefined;
  const metaBlock = customBlocks.find((b) => b?.id === HOME_SCHEDULES_BLOCK_ID);
  return metaBlock?.postChristmasConfig;
};

const upsertHomeMetaBlock = (
  customBlocks: HomeCustomBlock[],
  schedules: Record<string, number>,
  deletedCoreIds: HomeBaseBlockType[],
  pageAmbianceId?: string,
  postChristmasConfig?: PostChristmasCalendarConfig
): HomeCustomBlock[] => {
  const cleanBlocks = customBlocks.filter(
    (b) => b?.id && b.id !== HOME_SCHEDULES_BLOCK_ID
  );
  const uniqueDeleted = Array.from(
    new Set(deletedCoreIds.filter((id): id is HomeBaseBlockType => isCoreSectionId(id)))
  );
  const cleanAmbianceId = typeof pageAmbianceId === 'string' ? pageAmbianceId.trim() : '';
  const hasSchedules = Object.keys(schedules).length > 0;
  const hasDeleted = uniqueDeleted.length > 0;
  const hasAmbiance = Boolean(cleanAmbianceId);
  const hasPostXmas = Boolean(postChristmasConfig);
  if (!hasSchedules && !hasDeleted && !hasAmbiance && !hasPostXmas) return cleanBlocks;
  return [
    ...cleanBlocks,
    {
      id: HOME_SCHEDULES_BLOCK_ID,
      type: 'hero',
      adminLabel: HOME_SCHEDULES_BLOCK_ID,
      ...(hasSchedules ? { sectionSchedules: schedules } : {}),
      ...(hasDeleted ? { deletedCoreIds: uniqueDeleted } : {}),
      ...(hasAmbiance ? { pageAmbianceId: cleanAmbianceId } : {}),
      ...(hasPostXmas ? { postChristmasConfig } : {}),
    },
  ];
};

const ensureHomeOrderBase = (
  rawOrder?: HomeSectionId[],
  customBlocks?: HomeCustomBlock[],
  includeSeparateGiftFinder: boolean = false
): HomeSectionId[] => {
  const deletedCoreSet = new Set<string>(extractDeletedCoreSections(customBlocks));
  const baseDefaultCore = includeSeparateGiftFinder
    ? [...DEFAULT_HOME_SECTION_ORDER, 'gift_finder', 'interactive_adventure']
    : DEFAULT_HOME_SECTION_ORDER;
  const activeCoreDefaults = baseDefaultCore.filter(
    (id) => !deletedCoreSet.has(id)
  );
  const realCustomBlocks = (customBlocks || []).filter(
    (b) =>
      b?.id &&
      b.id !== HOME_SCHEDULES_BLOCK_ID &&
      !deletedCoreSet.has(b.id) &&
      inferCustomBlockType(b) !== null
  );
  const validIds = new Set<string>([
    ...activeCoreDefaults,
    ...realCustomBlocks.map((b) => b.id),
  ]);
  const base = Array.isArray(rawOrder) ? rawOrder : [];
  const seen = new Set<string>();
  const res: string[] = [];

  base.forEach((id) => {
    if (validIds.has(id) && !seen.has(id)) {
      seen.add(id);
      res.push(id);
    }
  });

  activeCoreDefaults.forEach((id) => {
    if (!seen.has(id)) {
      seen.add(id);
      if (id === 'gift_finder') {
        const adventIdx = res.indexOf('advent');
        if (adventIdx >= 0) {
          res.splice(adventIdx + 1, 0, id);
          return;
        }
        const vitrineIdx = res.indexOf('vitrine');
        if (vitrineIdx >= 0) {
          res.splice(vitrineIdx + 1, 0, id);
          return;
        }
      }
      if (id === 'interactive_adventure') {
        const novIdx = res.indexOf('novelties');
        if (novIdx >= 0) {
          res.splice(novIdx + 1, 0, id);
          return;
        }
        const vitrineIdx = res.indexOf('vitrine');
        if (vitrineIdx >= 0) {
          res.splice(vitrineIdx + 1, 0, id);
          return;
        }
      }
      if (id === 'club_formulas') {
        const pillarsIdx = res.indexOf('pillars');
        if (pillarsIdx >= 0) {
          res.splice(pillarsIdx, 0, id);
          return;
        }
      }
      if (id === 'community_wall') {
        const pillarsIdx = res.indexOf('pillars');
        if (pillarsIdx >= 0) {
          res.splice(pillarsIdx + 1, 0, id);
          return;
        }
      }
      res.push(id);
    }
  });

  realCustomBlocks.forEach((b) => {
    if (b?.id && !seen.has(b.id)) {
      seen.add(b.id);
      res.push(b.id);
    }
  });

  return res;
};

const ensureHomeHiddenBase = (
  rawHidden?: HomeSectionId[],
  customBlocks?: HomeCustomBlock[],
  includeSeparateGiftFinder: boolean = false
): HomeSectionId[] => {
  if (!Array.isArray(rawHidden)) return [];
  const deletedCoreSet = new Set<string>(extractDeletedCoreSections(customBlocks));
  const baseDefaultCore = includeSeparateGiftFinder
    ? [...DEFAULT_HOME_SECTION_ORDER, 'gift_finder', 'interactive_adventure']
    : DEFAULT_HOME_SECTION_ORDER;
  const validIds = new Set<string>([
    ...baseDefaultCore.filter((id) => !deletedCoreSet.has(id)),
    ...(customBlocks || [])
      .filter(
        (b) =>
          b?.id &&
          b.id !== HOME_SCHEDULES_BLOCK_ID &&
          !deletedCoreSet.has(b.id) &&
          inferCustomBlockType(b) !== null
      )
      .map((b) => b.id),
  ]);
  return rawHidden.filter((id) => validIds.has(id));
};

const extractSectionSchedules = (
  src?: Partial<HomePageSettings>
): Record<string, number> => {
  const result: Record<string, number> = {};
  const schedBlock = Array.isArray(src?.customBlocks)
    ? src.customBlocks.find((b) => b?.id === HOME_SCHEDULES_BLOCK_ID)
    : undefined;
  const merged = {
    ...(schedBlock?.sectionSchedules || {}),
    ...(src?.sectionSchedules || {}),
  };
  Object.entries(merged).forEach(([k, v]) => {
    if (
      k &&
      k !== HOME_SCHEDULES_BLOCK_ID &&
      typeof v === 'number' &&
      Number.isFinite(v) &&
      v > 0
    ) {
      result[k] = v;
    }
  });
  return result;
};

const isSectionCurrentlyHidden = (
  secId: string,
  hiddenSet: Set<string>,
  schedules: Record<string, number>,
  nowMs: number
): boolean => {
  if (!hiddenSet.has(secId)) return false;
  const reopenAt = schedules[secId];
  if (typeof reopenAt === 'number' && Number.isFinite(reopenAt) && reopenAt > 0) {
    return nowMs < reopenAt;
  }
  return true;
};

const isPostChristmasSeasonParis = (nowMs: number = Date.now()): boolean => {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Paris',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date(nowMs));
    const month = Number(parts.find((p) => p.type === 'month')?.value || 0);
    const day = Number(parts.find((p) => p.type === 'day')?.value || 0);
    return (month === 12 && day >= 25) || month === 1 || month === 2;
  } catch {
    const d = new Date(nowMs);
    const month = d.getMonth() + 1;
    const day = d.getDate();
    return (month === 12 && day >= 25) || month === 1 || month === 2;
  }
};

const shouldShowPostChristmasCalendar = (
  blockData: Record<string, any> | undefined,
  isDraftWorkspace: boolean,
  nowMs: number,
  postXmasConfig?: PostChristmasCalendarConfig
): boolean => {
  const mode = blockData?.adventCalendarMode;
  if (mode === 'post_christmas') return true;
  if (mode === 'christmas_advent') return false;
  return (
    isDraftWorkspace ||
    Boolean(postXmasConfig) ||
    isPostChristmasSeasonParis(nowMs)
  );
};

const defaultTomorrowMorningMs = (): number => {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  d.setHours(9, 0, 0, 0);
  return d.getTime();
};

const toDateTimeLocalValue = (ms?: number): string => {
  const ts =
    typeof ms === 'number' && Number.isFinite(ms) && ms > 0
      ? ms
      : defaultTomorrowMorningMs();
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
};

const fromDateTimeLocalValue = (val: string): number | null => {
  if (!val) return null;
  const ms = new Date(val).getTime();
  return Number.isFinite(ms) && ms > 0 ? ms : null;
};

const formatFrenchSchedule = (ms: number): string => {
  try {
    const d = new Date(ms);
    const dateStr = d.toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
    const timeStr = d.toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    });
    return `${dateStr} à ${timeStr}`;
  } catch {
    return '';
  }
};

const TAG_COLOR_STYLES: Record<
  HomeTagColor,
  { border: string; text: string; cord: string; label: string }
> = {
  emerald: {
    border: 'border-[#5BA184]',
    text: 'text-[#285E49]',
    cord: 'bg-[#3A6B5C]',
    label: 'Vert sauge',
  },
  rose: {
    border: 'border-[#E5B0BA]',
    text: 'text-[#B83244]',
    cord: 'bg-[#A24052]',
    label: 'Rose framboise',
  },
  teal: {
    border: 'border-[#5FA69B]',
    text: 'text-[#26685F]',
    cord: 'bg-[#367067]',
    label: 'Vert sapin',
  },
  amber: {
    border: 'border-[#D5A74B]',
    text: 'text-[#7F5910]',
    cord: 'bg-[#8B6820]',
    label: 'Doré miel',
  },
};

const THEME_ALTERNATING_PRICE_TAGS: Record<
  SiteThemeMode,
  Array<{ bg: string; border: string; text: string; cord: string }>
> = {
  noel: [
    {
      bg: 'bg-white',
      border: 'border-[#C62839]',
      text: 'text-[#B01F2F]',
      cord: 'bg-[#C62839]',
    },
    {
      bg: 'bg-white',
      border: 'border-[#21463A]',
      text: 'text-[#1B3C31]',
      cord: 'bg-[#21463A]',
    },
    {
      bg: 'bg-white',
      border: 'border-[#C99A3B]',
      text: 'text-[#8C6314]',
      cord: 'bg-[#C99A3B]',
    },
    {
      bg: 'bg-white',
      border: 'border-[#2E7D5B]',
      text: 'text-[#1E5C41]',
      cord: 'bg-[#2E7D5B]',
    },
  ],
  hiver: [
    {
      bg: 'bg-white',
      border: 'border-[#3B7EA1]',
      text: 'text-[#1F5370]',
      cord: 'bg-[#3B7EA1]',
    },
    {
      bg: 'bg-white',
      border: 'border-[#546B8C]',
      text: 'text-[#314563]',
      cord: 'bg-[#546B8C]',
    },
    {
      bg: 'bg-white',
      border: 'border-[#2F7F87]',
      text: 'text-[#1D5A61]',
      cord: 'bg-[#2F7F87]',
    },
    {
      bg: 'bg-white',
      border: 'border-[#2B4C7E]',
      text: 'text-[#1D355C]',
      cord: 'bg-[#2B4C7E]',
    },
  ],
  classique: [
    {
      bg: 'bg-white',
      border: 'border-[#7D55A8]',
      text: 'text-[#523078]',
      cord: 'bg-[#7D55A8]',
    },
    {
      bg: 'bg-white',
      border: 'border-[#C84B73]',
      text: 'text-[#962B4E]',
      cord: 'bg-[#C84B73]',
    },
    {
      bg: 'bg-white',
      border: 'border-[#C9963A]',
      text: 'text-[#855C12]',
      cord: 'bg-[#C9963A]',
    },
    {
      bg: 'bg-white',
      border: 'border-[#4E8C75]',
      text: 'text-[#285E49]',
      cord: 'bg-[#4E8C75]',
    },
  ],
};

const getAlternatingPriceTagStyle = (idx: number, theme: SiteThemeMode) => {
  const palette = THEME_ALTERNATING_PRICE_TAGS[theme] || THEME_ALTERNATING_PRICE_TAGS.noel;
  return palette[Math.abs(idx) % palette.length];
};

const LEGACY_VOUVOIEMENT_HOME_MAP: Record<string, string> = {
  'Des créations papier douces et joyeuses, dessinées à l’atelier pour illuminer votre quotidien.':
    'Des créations papier douces et joyeuses, dessinées à l’atelier pour illuminer ton quotidien.',
  'Cliquez sur une création pour ouvrir directement sa fiche produit et commander.':
    'Clique sur une création pour ouvrir directement sa fiche produit et commander.',
  'Découvrez nos dernières planches de stickers, papeterie illustrée et pochettes surprises tout juste arrivées en boutique.':
    'Découvre mes dernières planches de stickers, papeterie illustrée et pochettes surprises tout juste arrivées en boutique.',
  'Découvre nos dernières planches de stickers, papeterie illustrée et pochettes surprises tout juste arrivées en boutique.':
    'Découvre mes dernières planches de stickers, papeterie illustrée et pochettes surprises tout juste arrivées en boutique.',
  'Une planche illustrée aux détails dorés pour décorer vos lettres, carnets et colis avec charme.':
    'Une planche illustrée aux détails dorés pour décorer tes lettres, carnets et colis avec charme.',
  'Prolongez les fêtes avec sept enveloppes illustrées remplies de papeterie surprise à ouvrir chaque jour.':
    'Prolonge les fêtes avec sept enveloppes illustrées remplies de papeterie surprise à ouvrir chaque jour.',
  'Ouvrez la case du jour pour découvrir votre petit rituel.':
    'C’est le calendrier de l’Avent ! Ouvre la boule du jour sur le sapin pour découvrir ta surprise.',
  'Ouvrez la boule du jour pour découvrir votre petit rituel.':
    'C’est le calendrier de l’Avent ! Ouvre la boule du jour sur le sapin pour découvrir ta surprise.',
  'Vos commandes sont emballées avec du papier de soie, des petites attentions et beaucoup de soin pour un vrai plaisir à l’ouverture.':
    'Tes commandes sont emballées avec du papier de soie, des petites attentions et beaucoup de soin pour un vrai plaisir à l’ouverture.',
  'Expédition soignée depuis la France vers votre boîte aux lettres, plus des bonus interactifs en ligne à débloquer.':
    'Expédition soignée depuis la France vers ta boîte aux lettres, plus des bonus interactifs en ligne à débloquer.',
  'Prolongez la magie en ligne': 'Prolonge la magie en ligne',
  'LA DOUCEUR DU JOUR': 'CALENDRIER DE L’AVENT',
  'La douceur du jour': 'Calendrier de l’Avent',
  'Ouvre la case du jour pour découvrir ton petit rituel.':
    'C’est le calendrier de l’Avent ! Ouvre la boule du jour sur le sapin pour découvrir ta surprise.',
  'Ouvre la boule du jour pour découvrir ton petit rituel.':
    'C’est le calendrier de l’Avent ! Ouvre la boule du jour sur le sapin pour découvrir ta surprise.',
  'En plus de nos créations papier, découvrez le courrier mensuel du Mail Club, le Bureau de Poste Virtuel et le Salon des Jeux.':
    'En plus de mes créations papier, découvre le courrier mensuel du Mail Club, le Bureau de Poste Virtuel et le Salon des Jeux.',
  'En plus de nos créations papier, découvre le courrier mensuel du Mail Club, le Bureau de Poste Virtuel et le Salon des Jeux.':
    'En plus de mes créations papier, découvre le courrier mensuel du Mail Club, le Bureau de Poste Virtuel et le Salon des Jeux.',
};

const tutoieLegacyHomeText = (value?: string): string => {
  if (!value) return '';
  const trimmed = value.trim();
  const mapped =
    LEGACY_VOUVOIEMENT_HOME_MAP[value] ||
    LEGACY_VOUVOIEMENT_HOME_MAP[trimmed] ||
    (trimmed.toLowerCase() === 'la douceur du jour'
      ? 'CALENDRIER DE L’AVENT'
      : value);
  return mapped
    .replace(/\b([Nn])os\s+(créations|creations)\b/g, (_m, n, word) =>
      `${n === 'N' ? 'Mes' : 'mes'} ${word}`
    )
    .replace(/\b([Nn])os\s+(dernières|dernieres)\s+(planches)\b/g, (_m, n, d, p) =>
      `${n === 'N' ? 'Mes' : 'mes'} ${d} ${p}`
    );
};

const SECTION_META: Record<
  HomeBaseBlockType,
  { label: string; description: string }
> = {
  vitrine: {
    label: 'La Vitrine Boutique (Étagères & Prix)',
    description:
      'Ton présentoir illustré avec auvent rayé, étagères en bois, étiquettes prix animées et fiches produits.',
  },
  advent: {
    label: 'Le Calendrier de l’Avent (Cases 1 à 24)',
    description:
      'Calendrier de l’Avent interactif directement ouvrable depuis l’accueil avec sa carte explicative.',
  },
  gift_finder: {
    label: 'La Boussole d’Hiver (Quiz Idées Cadeaux)',
    description:
      'Bloc quiz indépendant qui guide les visiteurs vers la création idéale de la boutique.',
  },
  interactive_adventure: {
    label: 'Aventure interactive',
    description:
      'Expérience de jeu autonome avec ses propres réglages (prix, cadeaux, bornes confidentielles, formats, relances, surprise) sans aucune fiche produit.',
  },
  novelties: {
    label: 'Les Nouveautés de la boutique',
    description:
      'Bloc synchronisé automatiquement avec tes dernières nouveautés en ligne de la boutique.',
  },
  club_formulas: {
    label: 'Les deux formules du club du mois',
    description:
      'Présente tes deux formules d’abonnement du mois avec leurs visuels, tarifs, contenus et liens d’inscription.',
  },
  hero: {
    label: 'Bannière Présentation (Texte & Photo)',
    description:
      'Bloc éditorial avec photo à droite ou à gauche, texte d’accroche et boutons personnalisables.',
  },
  pillars: {
    label: 'Pourquoi commander chez Sticky & Kawaii',
    description:
      'Trois arguments clés pour rassurer et donner envie de passer commande.',
  },
  community_wall: {
    label: 'Avis, photos & vidéos clients (Défilant)',
    description:
      'Bandeau défilant chaleureux présentant les avis textes, photos reçues et vidéos d’unboxing.',
  },
  universes: {
    label: 'Les espaces complémentaires',
    description:
      'Accès directs vers Le Mail Club, le Bureau de Poste Virtuel et le Salon des Jeux.',
  },
};

const ADVENT_MONTH_NAMES_FR = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

const HOME_ADVENT_TILE_STYLES: Array<{
  bg: string;
  text: string;
  stitch: string;
}> = [
  { bg: '#C5384B', text: '#FFFFFF', stitch: 'rgba(255,255,255,0.45)' }, // 1 Crimson
  { bg: '#E3B346', text: '#7C2920', stitch: 'rgba(255,255,255,0.55)' }, // 2 Gold
  { bg: '#FDF3DF', text: '#B13245', stitch: 'rgba(219,179,112,0.55)' }, // 3 Cream
  { bg: '#215847', text: '#FFFFFF', stitch: 'rgba(255,255,255,0.42)' }, // 4 Pine
  { bg: '#3C7B65', text: '#FFFFFF', stitch: 'rgba(255,255,255,0.42)' }, // 5 Evergreen
  { bg: '#FDF3DF', text: '#B13245', stitch: 'rgba(219,179,112,0.55)' }, // 6 Cream
  { bg: '#C5384B', text: '#FFFFFF', stitch: 'rgba(255,255,255,0.45)' }, // 7 Crimson
  { bg: '#3C7B65', text: '#FFFFFF', stitch: 'rgba(255,255,255,0.42)' }, // 8 Evergreen
  { bg: '#C5384B', text: '#FFFFFF', stitch: 'rgba(255,255,255,0.45)' }, // 9 Crimson
  { bg: '#E3B346', text: '#7C2920', stitch: 'rgba(255,255,255,0.55)' }, // 10 Gold
  { bg: '#215847', text: '#FFFFFF', stitch: 'rgba(255,255,255,0.42)' }, // 11 Pine
  { bg: '#C5384B', text: '#FFFFFF', stitch: 'rgba(255,255,255,0.45)' }, // 12 Crimson
  { bg: '#E3B346', text: '#7C2920', stitch: 'rgba(255,255,255,0.55)' }, // 13 Gold
  { bg: '#FDF3DF', text: '#B13245', stitch: 'rgba(219,179,112,0.55)' }, // 14 Cream
  { bg: '#215847', text: '#FFFFFF', stitch: 'rgba(255,255,255,0.42)' }, // 15 Pine
  { bg: '#E3B346', text: '#7C2920', stitch: 'rgba(255,255,255,0.55)' }, // 16 Gold
  { bg: '#FDF3DF', text: '#B13245', stitch: 'rgba(219,179,112,0.55)' }, // 17 Cream
  { bg: '#C5384B', text: '#FFFFFF', stitch: 'rgba(255,255,255,0.45)' }, // 18 Crimson
  { bg: '#3C7B65', text: '#FFFFFF', stitch: 'rgba(255,255,255,0.42)' }, // 19 Evergreen
  { bg: '#C5384B', text: '#FFFFFF', stitch: 'rgba(255,255,255,0.45)' }, // 20 Crimson
  { bg: '#E3B346', text: '#7C2920', stitch: 'rgba(255,255,255,0.55)' }, // 21 Gold
  { bg: '#215847', text: '#FFFFFF', stitch: 'rgba(255,255,255,0.42)' }, // 22 Pine
  { bg: '#C5384B', text: '#FFFFFF', stitch: 'rgba(255,255,255,0.45)' }, // 23 Crimson
  { bg: '#C5384B', text: '#FFFFFF', stitch: 'rgba(255,255,255,0.45)' }, // 24 Crimson
];

const normalizeHomeAdventOrder = (order?: number[]): number[] => {
  const seen = new Set<number>();
  const result: number[] = [];
  if (Array.isArray(order)) {
    order.forEach((n) => {
      const num = Number(n);
      if (Number.isInteger(num) && num >= 1 && num <= 24 && !seen.has(num)) {
        seen.add(num);
        result.push(num);
      }
    });
  }
  DEFAULT_ADVENT_ORDER.forEach((num) => {
    if (!seen.has(num)) {
      seen.add(num);
      result.push(num);
    }
  });
  const isStrictlySequential =
    result.length === 24 && result.every((n, idx) => n === idx + 1);
  if (isStrictlySequential) {
    return [...DEFAULT_ADVENT_ORDER];
  }
  return result;
};

const GiftCardIllustration: React.FC = () => (
  <div className="w-full h-full bg-[#EFE7DF] flex items-center justify-center p-4">
    <div className="w-[82%] aspect-[3/4] bg-[#FCF9F5] rounded-xl border border-[#DFD4C8] shadow-sm p-3 flex flex-col items-center justify-between text-center relative overflow-hidden">
      <div className="w-full h-2.5 rounded-sm bg-gradient-to-r from-[#E6B8BE] via-[#F4DFC8] to-[#B7D3C5]" />
      <div className="space-y-1 my-auto">
        <p className="text-[10px] font-editorial font-bold text-[#6E3B63] tracking-tight">
          Sticky &amp; Kawaii
        </p>
        <p className="text-[11px] font-editorial font-semibold text-[#C83E4D]">
          Carte-Cadeau
        </p>
        <p className="text-[8px] text-[#6E655B] leading-tight px-1">
          Pour offrir de la papeterie illustrée &amp; des surprises
        </p>
      </div>
      <div className="w-full space-y-1.5">
        <div className="mx-auto inline-block px-2.5 py-0.5 rounded bg-[#E6EFE9] text-[#2F6A54] font-postal-mono text-[10px] font-bold">
          10 € – 100 €
        </div>
        <div className="border border-dashed border-[#D6CEC2] rounded py-0.5 text-[7px] font-postal-mono text-[#6E655B] tracking-widest">
          VALABLE TOUTE L’ANNÉE
        </div>
      </div>
    </div>
  </div>
);

const PillarStampArt: React.FC<{ index: number; isWinter: boolean }> = ({
  index,
  isWinter,
}) => {
  const variant = index % 3;
  if (variant === 0) {
    return (
      <svg
        viewBox="0 0 96 84"
        className="w-20 h-16 mx-auto drop-shadow-xs"
        aria-hidden="true"
      >
        {/* Perforated postage stamp frame */}
        <rect
          x="8"
          y="6"
          width="80"
          height="72"
          rx="10"
          fill={isWinter ? '#F3F8F6' : '#FDF5F6'}
          stroke={isWinter ? '#3A6B5C' : '#D9A9B2'}
          strokeWidth="2"
          strokeDasharray="4 3"
        />
        <rect
          x="16"
          y="13"
          width="64"
          height="58"
          rx="6"
          fill="#FFFFFF"
        />
        {/* Illustrated fountain pen nib / brush + holly star */}
        <path
          d="M48 22 L59 42 L48 60 L37 42 Z"
          fill="#C83E4D"
          opacity="0.9"
        />
        <circle cx="48" cy="41" r="3.5" fill="#FBF2DE" />
        <line x1="48" y1="22" x2="48" y2="38" stroke="#FBF2DE" strokeWidth="1.5" />
        {/* Tiny pine / star accent */}
        <circle cx="29" cy="24" r="3" fill="#2E6450" />
        <circle cx="67" cy="58" r="2.8" fill="#E3BC67" />
      </svg>
    );
  }
  if (variant === 1) {
    return (
      <svg
        viewBox="0 0 96 84"
        className="w-20 h-16 mx-auto drop-shadow-xs"
        aria-hidden="true"
      >
        <rect
          x="8"
          y="6"
          width="80"
          height="72"
          rx="10"
          fill={isWinter ? '#FDF4F5' : '#FAF3EC'}
          stroke={isWinter ? '#D88D96' : '#D5B899'}
          strokeWidth="2"
          strokeDasharray="4 3"
        />
        <rect x="16" y="13" width="64" height="58" rx="6" fill="#FFFFFF" />
        {/* Kraft gift box + festive crimson ribbon & bow */}
        <rect x="30" y="33" width="36" height="28" rx="4" fill="#E8CFB3" />
        <rect x="27" y="28" width="42" height="9" rx="3" fill="#DFBE9B" />
        <rect x="45" y="28" width="6" height="33" fill="#C83E4D" />
        <rect x="30" y="44" width="36" height="5" fill="#C83E4D" />
        {/* Ribbon bow */}
        <path
          d="M48 28 C40 19, 32 23, 38 28 Z M48 28 C56 19, 64 23, 58 28 Z"
          fill="#B82E3D"
        />
        <circle cx="65" cy="23" r="2.5" fill="#2E6450" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 96 84"
      className="w-20 h-16 mx-auto drop-shadow-xs"
      aria-hidden="true"
    >
      <rect
        x="8"
        y="6"
        width="80"
        height="72"
        rx="10"
        fill={isWinter ? '#F3F7FA' : '#F3F8F5'}
        stroke={isWinter ? '#7DA3B8' : '#7BA895'}
        strokeWidth="2"
        strokeDasharray="4 3"
      />
      <rect x="16" y="13" width="64" height="58" rx="6" fill="#FFFFFF" />
      {/* Illustrated envelope sealed with crimson wax stamp */}
      <rect x="26" y="28" width="44" height="30" rx="4" fill="#FBF2DE" stroke="#D1BA9B" strokeWidth="1.5" />
      <path d="M26 30 L48 45 L70 30" fill="none" stroke="#C5AA88" strokeWidth="1.6" />
      <circle cx="48" cy="44" r="6.5" fill="#C83E4D" />
      <circle cx="48" cy="44" r="3.2" fill="#F6C860" opacity="0.85" />
      <path d="M62 21 L68 21 M65 18 L65 24" stroke="#3A6B5C" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
};

const UniverseSceneBanner: React.FC<{
  kind: 'mailclub' | 'poste' | 'games';
  isWinter: boolean;
}> = ({ kind, isWinter }) => {
  if (kind === 'mailclub') {
    return (
      <div className="relative h-24 w-full overflow-hidden bg-gradient-to-br from-[#FDECEF] via-[#FFF6F0] to-[#F6DCE0] flex items-center justify-center">
        <svg
          viewBox="0 0 320 130"
          className="w-full h-full max-w-[260px]"
          aria-hidden="true"
        >
          {/* Decorative winter stars */}
          <circle cx="46" cy="30" r="3" fill="#D5A74B" opacity="0.7" />
          <circle cx="272" cy="34" r="3.5" fill="#2E6450" opacity="0.55" />
          <circle cx="62" cy="96" r="2.5" fill="#C83E4D" opacity="0.4" />
          {isWinter && (
            <>
              <circle cx="255" cy="94" r="4" fill="#FFFFFF" opacity="0.9" />
              <circle cx="92" cy="24" r="3" fill="#FFFFFF" opacity="0.9" />
            </>
          )}
          {/* Sticker card peeking out of envelope */}
          <rect
            x="104"
            y="16"
            width="112"
            height="64"
            rx="8"
            transform="rotate(-4 160 48)"
            fill="#FFFFFF"
            stroke="#E5D5CE"
            strokeWidth="1.5"
          />
          <circle cx="132" cy="36" r="7" fill="#FBE192" />
          <circle cx="156" cy="32" r="5" fill="#86C5AE" />
          <rect x="174" y="28" width="24" height="12" rx="3" fill="#F4B6C2" />
          {/* Envelope body */}
          <rect
            x="88"
            y="44"
            width="144"
            height="72"
            rx="10"
            fill="#FFFDF9"
            stroke="#DFC4C9"
            strokeWidth="2"
          />
          <path
            d="M88 48 L160 88 L232 48"
            fill="none"
            stroke="#D6B1B8"
            strokeWidth="2"
          />
          {/* Crimson wax seal + holly leaves */}
          {isWinter && (
            <path
              d="M144 82 C148 72, 156 70, 160 78 C164 70, 172 72, 176 82 Z"
              fill="#2E6450"
            />
          )}
          <circle cx="160" cy="84" r="11" fill="#C83E4D" />
          <circle cx="160" cy="84" r="6" fill="#F7C95C" opacity="0.85" />
        </svg>
      </div>
    );
  }

  if (kind === 'poste') {
    return (
      <div className="relative h-24 w-full overflow-hidden bg-gradient-to-br from-[#1B3A30] via-[#244D40] to-[#173028] flex items-center justify-center">
        <svg
          viewBox="0 0 320 130"
          className="w-full h-full max-w-[260px]"
          aria-hidden="true"
        >
          {/* Twinkling gold stars */}
          <circle cx="52" cy="28" r="2.8" fill="#FBE192" opacity="0.85" />
          <circle cx="268" cy="32" r="3" fill="#FBE192" opacity="0.75" />
          <circle cx="88" cy="96" r="2.2" fill="#FFFFFF" opacity="0.65" />
          <circle cx="242" cy="88" r="2.5" fill="#FFFFFF" opacity="0.7" />
          {/* Vault / Secret Postal Safe */}
          <rect
            x="104"
            y="22"
            width="112"
            height="86"
            rx="14"
            fill="#FBF6EE"
            stroke="#D5A74B"
            strokeWidth="2.5"
          />
          <rect
            x="114"
            y="32"
            width="92"
            height="66"
            rx="8"
            fill="#F3ECE0"
            stroke="#DFD2BE"
            strokeWidth="1.5"
          />
          {/* Gold Combination Dial */}
          <circle cx="160" cy="65" r="22" fill="#FFFFFF" stroke="#D5A74B" strokeWidth="3" />
          <circle cx="160" cy="65" r="11" fill="#21463A" />
          <circle cx="160" cy="65" r="4" fill="#F7C95C" />
          {/* Festive red ribbon seal */}
          <circle cx="195" cy="40" r="7" fill="#C83E4D" />
          <path d="M189 45 L186 56 L195 52 L202 56 L199 45" fill="#A92E3C" />
        </svg>
      </div>
    );
  }

  return (
    <div className="relative h-24 w-full overflow-hidden bg-gradient-to-br from-[#472471] via-[#5B318E] to-[#361A58] flex items-center justify-center">
      <svg
        viewBox="0 0 320 130"
        className="w-full h-full max-w-[260px]"
        aria-hidden="true"
      >
        <circle cx="56" cy="34" r="3" fill="#FBE192" opacity="0.85" />
        <circle cx="264" cy="28" r="2.5" fill="#FFFFFF" opacity="0.75" />
        <circle cx="246" cy="96" r="3" fill="#F9A8D4" opacity="0.8" />
        {/* Illustrated Fortune Wheel */}
        <circle cx="160" cy="68" r="42" fill="#FFFFFF" stroke="#F7C95C" strokeWidth="3" />
        <path d="M160 68 L160 28 A40 40 0 0 1 194 48 Z" fill="#C83E4D" />
        <path d="M160 68 L194 48 A40 40 0 0 1 194 88 Z" fill="#FBF2DE" />
        <path d="M160 68 L194 88 A40 40 0 0 1 160 108 Z" fill="#3A755E" />
        <path d="M160 68 L160 108 A40 40 0 0 1 126 88 Z" fill="#F4B6C2" />
        <path d="M160 68 L126 88 A40 40 0 0 1 126 48 Z" fill="#F7C95C" />
        <path d="M160 68 L126 48 A40 40 0 0 1 160 28 Z" fill="#7C52B3" />
        <circle cx="160" cy="68" r="10" fill="#FFFFFF" stroke="#472471" strokeWidth="2.5" />
        {/* Top pointer */}
        <polygon points="154,20 166,20 160,31" fill="#F7C95C" />
      </svg>
    </div>
  );
};

const AdaptiveHeroImage: React.FC<{
  src: string;
  alt: string;
  onError: () => void;
}> = ({ src, alt, onError }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(
    null
  );
  const [boxSize, setBoxSize] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    setNaturalSize(null);
  }, [src]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setBoxSize({ w: rect.width, h: rect.height });
      }
    };
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [src]);

  let sizeClass = 'max-w-full max-h-full w-auto h-auto';
  if (naturalSize && boxSize && boxSize.w > 0 && boxSize.h > 0) {
    const imgRatio = naturalSize.w / naturalSize.h;
    const boxRatio = boxSize.w / boxSize.h;
    sizeClass =
      imgRatio >= boxRatio
        ? 'w-full h-auto max-h-full'
        : 'h-full w-auto max-w-full';
  }

  return (
    <div
      ref={containerRef}
      className="w-full h-full flex items-center justify-center"
    >
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onLoad={(e) => {
          const img = e.currentTarget;
          if (img.naturalWidth > 0 && img.naturalHeight > 0) {
            setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
          }
        }}
        onError={onError}
        className={`${sizeClass} object-contain rounded-2xl shadow-sm hover:scale-[1.02] transition-transform`}
      />
    </div>
  );
};

export const HomePage: React.FC<HomePageProps> = ({
  settings,
  isSettingsLoading = false,
  isDraftWorkspace = false,
  mailClubSettings,
  storeSettings,
  shopProducts = [],
  currentUserEmail,
  isSubscriber,
  adventDays = [],
  adventSettings,
  adventOpenedDays = [],
  games = [],
  onOpenAdventDay,
  onSaveAdventDay,
  onPlayGame,
  onSaveSettings,
  onSaveShopSettings,
  onSaveMailClubSettings,
  onSaveShopProduct,
  onSwitchToGames,
  onSwitchToPostOffice,
  onSwitchToMailClub,
  onSwitchToAdvent,
  onSwitchToShop,
  onOpenShopProduct,
  onAddBoxToCart,
  onOpenCart,
  onOpenShopBV,
  onOpenProductInBV,
  onOpenHomeDraft,
  onSwitchToLiveHome,
  onResetDraftFromLive,
  onPublishDraftToLive,
  onOpenLoginModal,
  onSubscribeFormula,
}) => {
  const isAdmin = isAdminEmail(currentUserEmail);

  const ensureHomeOrder = (
    rawOrder?: HomeSectionId[],
    customBlocks?: HomeCustomBlock[]
  ): HomeSectionId[] => ensureHomeOrderBase(rawOrder, customBlocks, isDraftWorkspace);

  const ensureHomeHidden = (
    rawHidden?: HomeSectionId[],
    customBlocks?: HomeCustomBlock[]
  ): HomeSectionId[] => ensureHomeHiddenBase(rawHidden, customBlocks, isDraftWorkspace);

  const getSectionMeta = (blockType: HomeBaseBlockType) => {
    if (isDraftWorkspace && blockType === 'advent') {
      return {
        label: '15 Surprises d’Après-Noël (dès le 26 décembre)',
        description:
          'Nouveau design d’enveloppes d’hiver avec 1 surprise par jour pendant 15 jours du 26 décembre au 9 janvier.',
      };
    }
    return SECTION_META[blockType];
  };

  const isAiStudioPreview =
    typeof window !== 'undefined' &&
    window.self !== window.top &&
    (window.location.hostname.endsWith('.run.app') ||
      window.location.hostname.endsWith('.usercontent.goog') ||
      Array.from(window.location.ancestorOrigins || []).some((origin) =>
        origin.includes('aistudio.google.com')
      ));
  const externalLinkTarget = isAiStudioPreview ? '_blank' : '_parent';
  const externalLinkRel = isAiStudioPreview ? 'noopener noreferrer' : undefined;

  const resolveInternalProductSlug = (rawUrl: string | undefined): string | null => {
    const trimmed = (rawUrl || '').trim();
    if (!trimmed) return null;
    const match = /(?:^\/?|#\/?|stickyandkawaii\.eu\/)(?:boutique\/)?produit\/([^/?#]+)/i.exec(
      trimmed
    );
    if (!match || !match[1]) return null;
    try {
      return decodeURIComponent(match[1]).trim();
    } catch {
      return match[1].trim();
    }
  };

  const resolveInternalShopTab = (
    rawUrl: string | undefined
  ): 'all' | 'collections_actuelles' | 'anciennes_collections' | 'hors_collections' | 'cart' | null => {
    const trimmed = (rawUrl || '').trim();
    if (!trimmed) return null;
    let decoded = trimmed.toLowerCase();
    try {
      decoded = decodeURIComponent(decoded);
    } catch {
      // ignore malformed URI sequence
    }
    if (decoded === '#panier' || decoded === '/panier' || /stickyandkawaii\.eu\/panier\/?$/i.test(decoded)) {
      return 'cart';
    }
    if (
      decoded === '#boutique/collections-actuelles' ||
      decoded === '/boutique/collections-actuelles' ||
      decoded.includes('/nouveautes') ||
      decoded.includes('collections-actuelles')
    ) {
      return 'collections_actuelles';
    }
    if (
      decoded === '#boutique/anciennes-collections' ||
      decoded === '/boutique/anciennes-collections' ||
      decoded.includes('ancienne-collection') ||
      decoded.includes('anciennes-collections')
    ) {
      return 'anciennes_collections';
    }
    if (
      decoded === '#boutique/hors-collections' ||
      decoded === '/boutique/hors-collections' ||
      decoded.includes('hors-collections')
    ) {
      return 'hors_collections';
    }
    if (
      decoded === '#boutique' ||
      decoded === '/boutique' ||
      decoded === '/produits' ||
      /^https?:\/\/(www\.)?stickyandkawaii\.eu\/?(produits\/?|shop\/?|boutique\/?)?$/i.test(decoded) ||
      /stickyandkawaii\.sumupstore\.com/i.test(decoded)
    ) {
      return 'all';
    }
    return null;
  };

  const normalizeShopHref = (rawUrl: string | undefined, fallback: string) => {
    const trimmed = (rawUrl || '').trim();
    const candidate = trimmed || fallback;
    const prodSlug = resolveInternalProductSlug(candidate);
    if (prodSlug) return `/produit/${encodeURIComponent(prodSlug)}`;
    const internalTab = resolveInternalShopTab(candidate);
    if (internalTab === 'cart') return '/panier';
    if (internalTab === 'collections_actuelles') return '/boutique/collections-actuelles';
    if (internalTab === 'anciennes_collections') return '/boutique/anciennes-collections';
    if (internalTab === 'hors_collections') return '/boutique/hors-collections';
    if (internalTab === 'all') return '/boutique';
    if (/^https?:\/\//i.test(candidate)) return candidate;
    if (candidate.startsWith('#')) return normalizeToCleanPath(candidate);
    if (candidate.startsWith('/')) return candidate;
    return `https://${candidate}`;
  };

  const getShopLinkProps = (
    rawUrl: string | undefined,
    fallback: string,
    extraOnClick?: () => void
  ) => {
    const href = normalizeShopHref(rawUrl, fallback);
    const prodSlug = resolveInternalProductSlug(href);
    if (prodSlug) {
      return {
        href,
        onClick: (e: React.MouseEvent<HTMLAnchorElement>) => {
          e.preventDefault();
          extraOnClick?.();
          if (onOpenShopProduct) {
            onOpenShopProduct(prodSlug);
          } else {
            navigateToPath(href);
          }
          window.scrollTo({ top: 0, behavior: 'smooth' });
        },
      };
    }
    const internalTab = resolveInternalShopTab(href);
    if (internalTab) {
      return {
        href,
        onClick: (e: React.MouseEvent<HTMLAnchorElement>) => {
          e.preventDefault();
          extraOnClick?.();
          if (typeof (window as any).__onOpenShop === 'function') {
            (window as any).__onOpenShop(internalTab);
          } else if (onSwitchToShop) {
            onSwitchToShop();
          } else {
            navigateToPath(href);
          }
          window.scrollTo({ top: 0, behavior: 'smooth' });
        },
      };
    }
    if (href.startsWith('/')) {
      return {
        href,
        onClick: (e: React.MouseEvent<HTMLAnchorElement>) => {
          e.preventDefault();
          extraOnClick?.();
          navigateToPath(href);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        },
      };
    }
    return {
      href,
      target: externalLinkTarget,
      rel: externalLinkRel,
      ...(extraOnClick ? { onClick: () => extraOnClick() } : {}),
    };
  };

  const [editMode, setEditMode] = useState(false);
  const [previewDraft, setPreviewDraft] = useState(false);
  const [draft, setDraft] = useState<HomePageSettings>(() => ({
    ...DEFAULT_HOME_SETTINGS,
    ...settings,
  }));
  const [openBlockSettings, setOpenBlockSettings] = useState<Record<string, boolean>>({});
  const [showAmbianceBar, setShowAmbianceBar] = useState(false);
  const [draftMailClubFormulas, setDraftMailClubFormulas] = useState<MailClubFormula[] | null>(null);
  const [mailClubFormulasDirty, setMailClubFormulasDirty] = useState(false);
  const [publicEditionsData, setPublicEditionsData] =
    useState<PublicMailClubEditionsResponse | null>(null);

  useEffect(() => {
    let active = true;
    fetchPublicMailClubEditions().then((data) => {
      if (active && data) setPublicEditionsData(data);
    });
    return () => {
      active = false;
    };
  }, []);
  const isDirectEditing = editMode && !previewDraft;
  const [isSaving, setIsSaving] = useState(false);
  const [draftActionConfirm, setDraftActionConfirm] = useState<'reset_from_live' | 'publish_to_live' | null>(null);
  const [draftActionBusy, setDraftActionBusy] = useState(false);
  const [deleteBlockConfirm, setDeleteBlockConfirm] = useState<{
    secId: string;
    label: string;
    isEditor: boolean;
  } | null>(null);
  const [addBlockModalMode, setAddBlockModalMode] = useState<'live' | 'editor' | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastTone, setToastTone] = useState<'success' | 'warning'>('success');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [collapsedEditors, setCollapsedEditors] = useState<
    Record<string, boolean>
  >({});
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [flashNowMs, setFlashNowMs] = useState<number>(() => Date.now());
  const storeFlashSales = storeSettings?.flashSales || [];

  useEffect(() => {
    const hasLiveOrUpcoming = storeFlashSales.some((fs) => {
      const st = getFlashSaleStatus(fs, Date.now());
      return st === 'active' || st === 'upcoming';
    });
    if (!hasLiveOrUpcoming) return;
    const timer = window.setInterval(() => setFlashNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [storeFlashSales]);
  const [disableModalState, setDisableModalState] = useState<{
    secId: string;
    mode: 'manual' | 'scheduled';
    datetimeStr: string;
  } | null>(null);

  // Embedded Advent block interaction states
  const [selectedAdventDayNum, setSelectedAdventDayNum] = useState<number | null>(
    null
  );
  const [editingAdventDay, setEditingAdventDay] = useState<AdventDay | null>(
    null
  );
  const [shakingAdventDay, setShakingAdventDay] = useState<number | null>(null);
  const [patienceAdventDay, setPatienceAdventDay] = useState<AdventDay | null>(
    null
  );
  const [activeUniversePopup, setActiveUniversePopup] =
    useState<HomeUniverseCard | null>(null);
  const [cropModalState, setCropModalState] = useState<{
    imageUrl: string;
    title: string;
    aspectClassName?: string;
    aspectLabel?: string;
    initialCrop?: ThumbnailCropSettings;
    defaultFallbackPosition?: { x?: number; y?: number };
    onSaveCrop: (nextCrop: ThumbnailCropSettings) => Promise<void> | void;
  } | null>(null);
  const [draftConfirmProduct, setDraftConfirmProduct] =
    useState<ShopProduct | null>(null);
  const [quickEditProduct, setQuickEditProduct] =
    useState<ShopProduct | null>(null);

  useEffect(() => {
    if (!activeUniversePopup && !disableModalState) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveUniversePopup(null);
        setDisableModalState(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeUniversePopup, disableModalState]);

  useEffect(() => {
    if (!editMode) {
      setDraft({ ...DEFAULT_HOME_SETTINGS, ...settings });
    }
  }, [settings, editMode]);

  const showToast = (msg: string, tone: 'success' | 'warning' = 'success') => {
    setToastTone(tone);
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), tone === 'warning' ? 6500 : 3500);
  };

  const saveAndNotifyCloud = async (
    payload: HomePageSettings,
    successMessage: string
  ) => {
    const res = await onSaveSettings(payload);
    if (res && typeof res === 'object' && res.cloudSaved === false) {
      showToast(
        res.error ||
          (isDraftWorkspace
            ? 'Brouillon enregistré localement uniquement : connectez-vous en Google Admin pour le sauvegarder dans le Cloud.'
            : 'Enregistré localement uniquement : connectez-vous en Google Admin dans le BV pour publier aux visiteurs.'),
        'warning'
      );
      return false;
    }
    showToast(
      isDraftWorkspace
        ? `${successMessage} (Brouillon privé uniquement — l’accueil actuel reste inchangé)`
        : successMessage,
      'success'
    );
    return true;
  };

  // Advent Calendar helpers for the Home Advent Block
  const safeAdventSettings = adventSettings || DEFAULT_ADVENT_SETTINGS;
  const adventTargetYear = safeAdventSettings.year || 2026;
  const adventTargetMonthIndex = (safeAdventSettings.month || 12) - 1;
  const adventMonthLabel =
    ADVENT_MONTH_NAMES_FR[adventTargetMonthIndex] || 'décembre';

  const now = new Date();
  const todayKey =
    now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();

  const sortedAdventDays = useMemo(() => {
    const byNum = new Map<number, AdventDay>();
    adventDays.forEach((d) => {
      if (d && d.day >= 1 && d.day <= 24) byNum.set(d.day, d);
    });
    return Array.from({ length: 24 }, (_, idx) => {
      const n = idx + 1;
      return (
        byNum.get(n) || {
          id: `day-${n}`,
          day: n,
          title: `Surprise du ${n === 1 ? '1er' : n} ${adventMonthLabel}`,
          message: 'Une surprise arrive bientôt pour cette case.',
          accessType: 'public' as const,
          isDraft: false,
          doorTheme: 'rose' as const,
        }
      );
    });
  }, [adventDays, adventMonthLabel]);

  const scrambledAdventDays = useMemo(() => {
    const order = normalizeHomeAdventOrder(safeAdventSettings.doorOrder);
    const byNum = new Map<number, AdventDay>();
    sortedAdventDays.forEach((d) => byNum.set(d.day, d));
    return order
      .map((num) => byNum.get(num))
      .filter((d): d is AdventDay => Boolean(d));
  }, [sortedAdventDays, safeAdventSettings.doorOrder]);

  const openedAdventSet = useMemo(
    () => new Set(adventOpenedDays),
    [adventOpenedDays]
  );

  const openedAdventCount = useMemo(
    () =>
      sortedAdventDays.filter((d) => {
        const doorKey =
          adventTargetYear * 10000 +
          (adventTargetMonthIndex + 1) * 100 +
          d.day;
        const isFuture = todayKey < doorKey;
        return (
          openedAdventSet.has(d.day) &&
          (!isFuture || safeAdventSettings.unlockMode === 'preview_all')
        );
      }).length,
    [
      sortedAdventDays,
      openedAdventSet,
      adventTargetYear,
      adventTargetMonthIndex,
      todayKey,
      safeAdventSettings.unlockMode,
    ]
  );

  const getAdventDayAvailability = (dayItem: AdventDay) => {
    const doorKey =
      adventTargetYear * 10000 +
      (adventTargetMonthIndex + 1) * 100 +
      dayItem.day;
    const isToday = todayKey === doorKey;
    const isPast = todayKey > doorKey;
    const isFuture = todayKey < doorKey;
    const rawIsOpened = openedAdventSet.has(dayItem.day);
    const isOpened =
      rawIsOpened &&
      (!isFuture || safeAdventSettings.unlockMode === 'preview_all');

    let isDateOpenable = false;
    if (safeAdventSettings.unlockMode === 'preview_all') {
      isDateOpenable = true;
    } else if (safeAdventSettings.unlockMode === 'strict_date') {
      isDateOpenable = !isFuture && (isToday || isOpened);
    } else {
      isDateOpenable = !isFuture && (isToday || isPast);
    }

    const canVisitorOpen = isDateOpenable && !dayItem.isDraft;
    const canClick = canVisitorOpen;

    return {
      isToday,
      isPast,
      isFuture,
      isOpened,
      canVisitorOpen,
      canClick,
    };
  };

  const handleAdventDoorClick = (dayItem: AdventDay) => {
    const avail = getAdventDayAvailability(dayItem);
    if (!avail.canClick) {
      setShakingAdventDay(dayItem.day);
      setTimeout(() => setShakingAdventDay(null), 420);
      setPatienceAdventDay(dayItem);
      return;
    }

    const firstTimeForVisitor = !avail.isOpened && avail.canVisitorOpen;
    if (firstTimeForVisitor) {
      triggerAdventSnowBurst();
    }

    if (avail.canVisitorOpen) {
      onOpenAdventDay?.(dayItem);
    }
    setSelectedAdventDayNum(dayItem.day);
  };

  const selectedAdventDayItem = useMemo(
    () => sortedAdventDays.find((d) => d.day === selectedAdventDayNum) || null,
    [sortedAdventDays, selectedAdventDayNum]
  );

  const openableAdventDaysForNav = useMemo(
    () =>
      sortedAdventDays
        .filter((d) => getAdventDayAvailability(d).canClick)
        .map((d) => d.day),
    [sortedAdventDays, openedAdventSet, safeAdventSettings, isAdmin]
  );

  const selectedAdventNavIndex = selectedAdventDayNum
    ? openableAdventDaysForNav.indexOf(selectedAdventDayNum)
    : -1;

  const inheritedClubFormulas = useMemo<MailClubFormula[]>(() => {
    const srcFormulas =
      mailClubSettings?.formulas && mailClubSettings.formulas.length > 0
        ? mailClubSettings.formulas
        : DEFAULT_MAIL_CLUB_SETTINGS.formulas;
    return srcFormulas.map((f, idx) => ({
      ...f,
      id: f.id || `club-formula-${idx + 1}`,
      contents: Array.isArray(f.contents) ? [...f.contents] : [],
    }));
  }, [mailClubSettings]);

  const cloneClubFormulaItem = (
    f: MailClubFormula,
    fallbackIdx = 0,
    customId?: string
  ): MailClubFormula => ({
    ...f,
    id: customId || f.id || `club-formula-${fallbackIdx + 1}`,
    contents: Array.isArray(f.contents) ? [...f.contents] : [],
    ...(Array.isArray(f.oneShotOptions)
      ? { oneShotOptions: f.oneShotOptions.map((o) => ({ ...o })) }
      : {}),
  });

  const defaultClubFormulasBlock = useMemo<HomeCustomBlock>(
    () => ({
      ...DEFAULT_CLUB_FORMULAS_BLOCK,
      clubFormulas: (DEFAULT_CLUB_FORMULAS_BLOCK.clubFormulas || []).map(
        (f, idx) => cloneClubFormulaItem(f, idx)
      ),
    }),
    []
  );

  const cloneUniverseCardItem = (
    c: HomeUniverseCard,
    fallbackIdx = 0,
    customId?: string
  ): HomeUniverseCard => ({
    id: customId || c.id || `universe-${fallbackIdx + 1}`,
    title: c.title || '',
    description: c.description || '',
    ctaLabel: c.ctaLabel || 'Découvrir',
    action: c.action || 'mailclub',
    ...(c.customUrl ? { customUrl: c.customUrl } : {}),
    themeColor: c.themeColor || 'crimson',
    ...(c.popupEyebrow ? { popupEyebrow: c.popupEyebrow } : {}),
  });

  const cleanUniverseCardsList = (
    raw?: HomeUniverseCard[],
    idPrefix = 'univ'
  ): HomeUniverseCard[] =>
    (raw || []).map((c, idx) => ({
      id: c.id || `${idPrefix}-${Date.now()}-${idx}`,
      title: (c.title || '').trim() || `Espace ${idx + 1}`,
      description: (c.description || '').trim(),
      ctaLabel: (c.ctaLabel || '').trim() || 'Découvrir',
      action: (['mailclub', 'poste', 'games', 'advent', 'url'].includes(
        c.action
      )
        ? c.action
        : 'mailclub') as HomeUniverseCard['action'],
      ...((c.customUrl || '').trim()
        ? { customUrl: (c.customUrl || '').trim() }
        : {}),
      themeColor: (['crimson', 'pine', 'violet'].includes(c.themeColor)
        ? c.themeColor
        : 'crimson') as HomeUniverseCard['themeColor'],
      ...(c.popupEyebrow !== undefined && c.popupEyebrow.trim()
        ? { popupEyebrow: c.popupEyebrow.trim() }
        : {}),
    }));

  const activeData: HomePageSettings = useMemo(() => {
    const base: HomePageSettings = editMode
      ? draft
      : { ...DEFAULT_HOME_SETTINGS, ...settings };
    const baseCustom = Array.isArray(base.customBlocks)
      ? base.customBlocks
      : [];
    const nextCustom = [...baseCustom];
    let changed = false;
    if (!nextCustom.some((b) => b.id === 'club_formulas')) {
      nextCustom.push(defaultClubFormulasBlock);
      changed = true;
    }
    if (!nextCustom.some((b) => b.id === 'community_wall')) {
      nextCustom.push(DEFAULT_COMMUNITY_WALL_BLOCK);
      changed = true;
    }
    if (changed) {
      return {
        ...base,
        customBlocks: nextCustom,
      };
    }
    return base;
  }, [editMode, draft, settings, defaultClubFormulasBlock]);

  const bvGlobalSiteTheme = useSiteTheme();
  const bvCustomAmbiances = useMemo(
    () => getCustomAmbiancesFromSettings(storeSettings),
    [storeSettings]
  );
  const bvActiveCustomAmbiance = useMemo(
    () => getActiveCustomAmbianceFromSettings(storeSettings),
    [storeSettings]
  );
  const allBvAmbiances = useMemo(
    () => getAllSiteAmbiances(bvCustomAmbiances),
    [bvCustomAmbiances]
  );
  const bvGlobalResolvedAmbiance = useMemo(
    () =>
      resolveAmbianceById(
        null,
        bvCustomAmbiances,
        bvGlobalSiteTheme,
        bvActiveCustomAmbiance
      ),
    [bvCustomAmbiances, bvGlobalSiteTheme, bvActiveCustomAmbiance]
  );

  const [ambianceModalOpen, setAmbianceModalOpen] = useState(false);
  const [editingCustomAmbiance, setEditingCustomAmbiance] =
    useState<CustomSiteAmbiance | null>(null);

  const activePageAmbianceId = extractPageAmbianceId(activeData.customBlocks);
  const draftPageAmbianceId = extractPageAmbianceId(draft.customBlocks);
  const displayedPageAmbianceId = editMode ? draftPageAmbianceId : activePageAmbianceId;
  const effectivePageAmbiance = useMemo(
    () =>
      resolveAmbianceById(
        displayedPageAmbianceId,
        bvCustomAmbiances,
        bvGlobalSiteTheme,
        bvActiveCustomAmbiance
      ),
    [displayedPageAmbianceId, bvCustomAmbiances, bvGlobalSiteTheme, bvActiveCustomAmbiance]
  );
  const hasScopedPageAmbiance = Boolean(displayedPageAmbianceId);
  const scopedCssVars = useMemo(
    () =>
      hasScopedPageAmbiance && effectivePageAmbiance.custom
        ? (getAmbianceCssVars(effectivePageAmbiance.custom) as React.CSSProperties)
        : undefined,
    [hasScopedPageAmbiance, effectivePageAmbiance]
  );

  const siteTheme = effectivePageAmbiance.baseTheme;
  const isNoelTheme = siteTheme === 'noel';
  const activeSeasonalTheme: HomeSeasonalTheme =
    activeData.seasonalTheme || 'christmas_winter';
  const isWinter =
    siteTheme === 'classique'
      ? false
      : siteTheme === 'hiver'
      ? true
      : activeSeasonalTheme === 'christmas_winter';

  const calaisMarketBanner = useMemo(
    () => getCalaisChristmasMarketBannerState(nowMs, siteTheme),
    [nowMs, siteTheme]
  );

  const activeCustomBlocks = activeData.customBlocks || [];
  const activeOrder = ensureHomeOrder(activeData.sectionsOrder, activeCustomBlocks);
  const activeHiddenSet = useMemo(
    () => new Set(ensureHomeHidden(activeData.hiddenSections, activeCustomBlocks)),
    [activeData.hiddenSections, activeCustomBlocks]
  );
  const activeSchedules = useMemo(
    () => extractSectionSchedules(activeData),
    [activeData]
  );

  // Automatic wake-up timer so scheduled blocks appear and timed event banners disappear live at their exact end time
  useEffect(() => {
    const currentNow = Date.now();
    const upcomingTimestamps = Array.from(activeHiddenSet)
      .map((secId) => activeSchedules[secId])
      .filter(
        (ts): ts is number =>
          typeof ts === 'number' && Number.isFinite(ts) && ts > currentNow
      );

    if (upcomingTimestamps.length === 0 && !calaisMarketBanner.visible) return;

    const delayMs =
      upcomingTimestamps.length > 0
        ? Math.min(Math.max(Math.min(...upcomingTimestamps) - currentNow + 250, 1000), 30000)
        : 30000;
    const timer = window.setTimeout(() => {
      setNowMs(Date.now());
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [activeHiddenSet, activeSchedules, calaisMarketBanner.visible, nowMs]);

  const draftCustomBlocks = draft.customBlocks || [];
  const draftOrder = ensureHomeOrder(draft.sectionsOrder, draftCustomBlocks);
  const draftHiddenSet = new Set(
    ensureHomeHidden(draft.hiddenSections, draftCustomBlocks)
  );
  const draftSchedules = extractSectionSchedules(draft);

  const cloneSettingsForDraft = (src: HomePageSettings): HomePageSettings => {
    const extractedSchedules = extractSectionSchedules(src);
    const deletedCoreIds = extractDeletedCoreSections(src.customBlocks);
    const pageAmbianceId = extractPageAmbianceId(src.customBlocks);
    const postChristmasConfig = extractPostChristmasConfig(src.customBlocks);
    const deletedCoreSet = new Set<string>(deletedCoreIds);
    const rawCustomBlocks: HomeCustomBlock[] = Array.isArray(src.customBlocks)
      ? src.customBlocks
          .filter((b) => b?.id && b.id !== HOME_SCHEDULES_BLOCK_ID)
          .map((b) => ({
            ...b,
            products: b.products ? b.products.map((p) => ({ ...p })) : undefined,
            noveltiesProducts: b.noveltiesProducts
              ? b.noveltiesProducts.map((p) => ({ ...p }))
              : undefined,
            clubFormulas: b.clubFormulas
              ? b.clubFormulas.map((f, idx) => cloneClubFormulaItem(f, idx))
              : undefined,
            pillars: b.pillars ? b.pillars.map((p) => ({ ...p })) : undefined,
            communityWallItems: b.communityWallItems
              ? b.communityWallItems.map((it) => ({ ...it }))
              : undefined,
            universeCards: b.universeCards
              ? b.universeCards.map((c, idx) => cloneUniverseCardItem(c, idx))
              : undefined,
          }))
      : [];

    if (!deletedCoreSet.has('club_formulas') && !rawCustomBlocks.some((b) => b.id === 'club_formulas')) {
      rawCustomBlocks.push({
        ...defaultClubFormulasBlock,
        clubFormulas: (defaultClubFormulasBlock.clubFormulas || []).map(
          (f, idx) => cloneClubFormulaItem(f, idx)
        ),
      });
    }
    if (!deletedCoreSet.has('community_wall') && !rawCustomBlocks.some((b) => b.id === 'community_wall')) {
      rawCustomBlocks.push({
        ...DEFAULT_COMMUNITY_WALL_BLOCK,
        communityWallItems: (DEFAULT_COMMUNITY_WALL_BLOCK.communityWallItems || []).map(
          (it) => ({ ...it })
        ),
      });
    }

    const customBlocks = upsertHomeMetaBlock(
      rawCustomBlocks,
      extractedSchedules,
      deletedCoreIds,
      pageAmbianceId,
      postChristmasConfig
    );

    return {
      ...DEFAULT_HOME_SETTINGS,
      ...src,
      seasonalTheme: src.seasonalTheme || 'christmas_winter',
      showSnowfall: false,
      enablePriceTagSwing: src.enablePriceTagSwing !== false,
      noveltiesColumns: src.noveltiesColumns || 4,
      noveltiesMaxItems: src.noveltiesMaxItems || 4,
      customBlocks,
      sectionsOrder: ensureHomeOrder(src.sectionsOrder, customBlocks),
      hiddenSections: ensureHomeHidden(src.hiddenSections, customBlocks),
      sectionSchedules: extractedSchedules,
      products:
        Array.isArray(src.products) && src.products.length > 0
          ? src.products.map((p) => ({ ...p }))
          : DEFAULT_HOME_SETTINGS.products.map((p) => ({ ...p })),
      noveltiesProducts: Array.isArray(src.noveltiesProducts)
        ? src.noveltiesProducts.map((p) => ({ ...p }))
        : (DEFAULT_HOME_SETTINGS.noveltiesProducts || []).map((p) => ({ ...p })),
      pillars:
        Array.isArray(src.pillars) && src.pillars.length > 0
          ? src.pillars.map((p) => ({ ...p }))
          : (DEFAULT_HOME_SETTINGS.pillars || []).map((p) => ({ ...p })),
    };
  };

  const startEditing = (focusSecId?: string) => {
    const nextDraft = cloneSettingsForDraft(settings);
    setDraft(nextDraft);
    const baseMailClub = mailClubSettings || DEFAULT_MAIL_CLUB_SETTINGS;
    setDraftMailClubFormulas(
      (baseMailClub.formulas || []).map((f, idx) => cloneClubFormulaItem(f, idx))
    );
    setMailClubFormulasDirty(false);
    setOpenBlockSettings(focusSecId ? { [focusSecId]: true } : {});
    setShowAmbianceBar(false);
    setPreviewDraft(false);
    setEditMode(true);
    const initialCollapsed: Record<string, boolean> = {};
    const orderList = ensureHomeOrder(nextDraft.sectionsOrder, nextDraft.customBlocks);
    orderList.forEach((sId) => {
      initialCollapsed[sId] = sId !== focusSecId;
    });
    setCollapsedEditors(initialCollapsed);
    if (focusSecId) {
      setTimeout(() => {
        const el = document.getElementById(`live-block-${focusSecId}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 90);
    }
  };

  const cancelEditing = () => {
    setEditMode(false);
    setPreviewDraft(false);
    setOpenBlockSettings({});
    setShowAmbianceBar(false);
    setDraftMailClubFormulas(null);
    setMailClubFormulasDirty(false);
  };

  const cleanClubFormulasList = (
    rawList?: MailClubFormula[],
    idPrefix = 'club-formula'
  ): MailClubFormula[] =>
    (rawList || []).map((f, idx) => ({
      id: f.id || `${idPrefix}-${Date.now()}-${idx}`,
      badge: (f.badge || '').trim(),
      name: (f.name || '').trim() || `Formule ${idx + 1}`,
      priceLabel: (f.priceLabel || '').trim() || 'Sur abonnement',
      billingNote: (f.billingNote || '').trim(),
      description: (f.description || '').trim(),
      imageUrl: (f.imageUrl || '').trim(),
      contents: Array.isArray(f.contents)
        ? f.contents.map((c) => c.trim()).filter(Boolean)
        : [],
      ctaLabel: (f.ctaLabel || '').trim() || "Je m'abonne",
      ctaUrl: (f.ctaUrl || '').trim() || 'https://stickyandkawaii.eu',
      highlighted: Boolean(f.highlighted),
      hideImage: Boolean(f.hideImage),
      ...(f.colorTheme ? { colorTheme: f.colorTheme } : {}),
      ...(f.giftTagLabel !== undefined
        ? { giftTagLabel: f.giftTagLabel.trim() }
        : {}),
      ...(f.subscriptionBadge !== undefined
        ? { subscriptionBadge: f.subscriptionBadge.trim() }
        : {}),
      ...(f.oneShotBadge !== undefined
        ? { oneShotBadge: f.oneShotBadge.trim() }
        : {}),
      ...(Array.isArray(f.oneShotOptions)
        ? {
            oneShotOptions: f.oneShotOptions
              .map((o) => ({
                label: (o.label || '').trim(),
                price: (o.price || '').trim(),
              }))
              .filter((o) => o.label || o.price),
          }
        : {}),
      ...(f.oneShotNote !== undefined
        ? { oneShotNote: f.oneShotNote.trim() }
        : {}),
      ...(f.oneShotCtaLabel !== undefined
        ? { oneShotCtaLabel: f.oneShotCtaLabel.trim() }
        : {}),
      ...(f.oneShotCtaUrl !== undefined
        ? { oneShotCtaUrl: f.oneShotCtaUrl.trim() }
        : {}),
      ...(f.thumbnailCrop ? { thumbnailCrop: f.thumbnailCrop } : {}),
    }));

  const buildCleanedPayload = (raw: HomePageSettings): HomePageSettings => {
    const cleanedProducts = (raw.products || []).map((p, idx) => ({
      ...p,
      id: p.id || `prod-${Date.now()}-${idx}`,
      name: p.name.trim() || 'Création Sticky & Kawaii',
      subtitle: p.subtitle.trim(),
      priceLabel: p.priceLabel.trim() || 'Sur commande',
      productUrl: p.productUrl.trim() || '#boutique',
      tagColor: p.tagColor || 'emerald',
      elevated: Boolean(p.elevated),
      hideImage: Boolean(p.hideImage),
    }));

    const cleanedNovelties: HomeNoveltyProduct[] = (
      raw.noveltiesProducts || []
    ).map((p, idx) => ({
      ...p,
      id: p.id || `nov-${Date.now()}-${idx}`,
      name: p.name.trim() || 'Nouveauté Sticky & Kawaii',
      kicker: (p.kicker || '').trim(),
      description: (p.description || '').trim(),
      priceLabel: (p.priceLabel || '').trim(),
      imageUrl: (p.imageUrl || '').trim(),
      productUrl:
        (p.productUrl || '').trim() ||
        '#boutique/collections-actuelles',
      ctaLabel: (p.ctaLabel || '').trim() || 'Voir la fiche produit',
      tagColor: p.tagColor || 'rose',
      hideImage: Boolean(p.hideImage),
    }));

    const deletedCoreIds = extractDeletedCoreSections(raw.customBlocks);
    const deletedCoreSet = new Set<string>(deletedCoreIds);
    const rawCustomList = Array.isArray(raw.customBlocks)
      ? raw.customBlocks.filter((b) => b?.id && b.id !== HOME_SCHEDULES_BLOCK_ID)
      : [];
    const customWithDefaults = [...rawCustomList];
    if (!deletedCoreSet.has('club_formulas') && !customWithDefaults.some((b) => b.id === 'club_formulas')) {
      customWithDefaults.push(defaultClubFormulasBlock);
    }
    if (!deletedCoreSet.has('community_wall') && !customWithDefaults.some((b) => b.id === 'community_wall')) {
      customWithDefaults.push(DEFAULT_COMMUNITY_WALL_BLOCK);
    }
    if (
      isDraftWorkspace &&
      !deletedCoreSet.has('interactive_adventure') &&
      !customWithDefaults.some((b) => b.id === 'interactive_adventure')
    ) {
      customWithDefaults.push({
        id: 'interactive_adventure',
        type: 'interactive_adventure',
        adminLabel: SECTION_META.interactive_adventure.label,
        interactiveAdventureConfig: normalizeAdventureConfig('interactive_adventure'),
      });
    }

    const cleanedCustomBlocks: HomeCustomBlock[] = customWithDefaults.map((b) => ({
      ...b,
      products: b.products
        ? b.products.map((p, idx) => ({
            ...p,
            id: p.id || `cprod-${Date.now()}-${idx}`,
            name: p.name.trim() || 'Création Sticky & Kawaii',
            subtitle: p.subtitle.trim(),
            priceLabel: p.priceLabel.trim() || 'Sur commande',
            productUrl:
              p.productUrl.trim() || '#boutique',
            tagColor: p.tagColor || 'emerald',
            elevated: Boolean(p.elevated),
            hideImage: Boolean(p.hideImage),
          }))
        : undefined,
      noveltiesProducts: b.noveltiesProducts
        ? b.noveltiesProducts.map((p, idx) => ({
            ...p,
            id: p.id || `cnov-${Date.now()}-${idx}`,
            name: p.name.trim() || 'Nouveauté Sticky & Kawaii',
            kicker: (p.kicker || '').trim(),
            description: (p.description || '').trim(),
            priceLabel: (p.priceLabel || '').trim(),
            imageUrl: (p.imageUrl || '').trim(),
            productUrl:
              (p.productUrl || '').trim() ||
              '#boutique/collections-actuelles',
            ctaLabel: (p.ctaLabel || '').trim() || 'Voir la fiche produit',
            tagColor: p.tagColor || 'rose',
            hideImage: Boolean(p.hideImage),
          }))
        : undefined,
      clubFormulas: b.clubFormulas
        ? cleanClubFormulasList(b.clubFormulas, `cclub-${b.id}`)
        : b.type === 'club_formulas'
        ? cleanClubFormulasList(
            defaultClubFormulasBlock.clubFormulas,
            `cclub-${b.id}`
          )
        : undefined,
      communityWallItems: b.communityWallItems
        ? b.communityWallItems.map((it: HomeCommunityWallItem, idx: number) => ({
            id: (it.id || '').trim() || `cw-${Date.now()}-${idx}`,
            type:
              it.type === 'image' || it.type === 'video' ? it.type : 'text',
            author: (it.author || '').trim() || 'Client·e',
            subtitle: (it.subtitle || '').trim(),
            quote: (it.quote || '').trim(),
            rating:
              typeof it.rating === 'number' && Number.isFinite(it.rating)
                ? Math.min(5, Math.max(0, Math.round(it.rating)))
                : 5,
            mediaUrl: (it.mediaUrl || '').trim(),
            posterUrl: (it.posterUrl || '').trim(),
            caption: (it.caption || '').trim(),
            tapeColor: it.tapeColor || 'crimson',
          }))
        : undefined,
      universeCards: b.universeCards
        ? cleanUniverseCardsList(b.universeCards, `cuniv-${b.id}`)
        : undefined,
    }));

    const cleanedHidden = ensureHomeHidden(
      raw.hiddenSections,
      cleanedCustomBlocks
    );
    const cleanedHiddenSet = new Set(cleanedHidden);
    const rawSchedules = extractSectionSchedules(raw);
    const cleanedSchedules: Record<string, number> = {};
    Object.entries(rawSchedules).forEach(([secId, ts]) => {
      if (
        cleanedHiddenSet.has(secId) &&
        typeof ts === 'number' &&
        Number.isFinite(ts) &&
        ts > 0
      ) {
        cleanedSchedules[secId] = ts;
      }
    });

    const pageAmbianceId = extractPageAmbianceId(raw.customBlocks);
    const postChristmasConfig = extractPostChristmasConfig(raw.customBlocks);
    const cleanedCustomWithMeta = upsertHomeMetaBlock(
      cleanedCustomBlocks,
      cleanedSchedules,
      deletedCoreIds,
      pageAmbianceId,
      postChristmasConfig
    );
    const cleanedHiddenFinal = ensureHomeHidden(
      raw.hiddenSections,
      cleanedCustomWithMeta
    );

    const coreUnivBlock = cleanedCustomWithMeta.find((b) => b.id === 'universes');
    const payload: HomePageSettings = {
      ...raw,
      seasonalTheme: raw.seasonalTheme || 'christmas_winter',
      showSnowfall: false,
      enablePriceTagSwing: raw.enablePriceTagSwing !== false,
      noveltiesColumns: raw.noveltiesColumns || 4,
      noveltiesMaxItems: raw.noveltiesMaxItems || 4,
      spacesTitle: coreUnivBlock?.spacesTitle ?? raw.spacesTitle,
      spacesSubtitle: coreUnivBlock?.spacesSubtitle ?? raw.spacesSubtitle,
      products:
        cleanedProducts.length > 0
          ? cleanedProducts
          : DEFAULT_HOME_SETTINGS.products,
      noveltiesProducts: cleanedNovelties,
      customBlocks: cleanedCustomWithMeta,
      sectionsOrder: ensureHomeOrder(raw.sectionsOrder, cleanedCustomWithMeta),
      hiddenSections: cleanedHiddenFinal,
      updatedAt: Date.now(),
    };
    // Keep top-level keys strictly within Firestore home_settings allowlist
    delete (payload as Partial<HomePageSettings>).sectionSchedules;
    delete (payload as Partial<HomePageSettings>).universeCards;
    return payload;
  };

  const handleDirectSave = async () => {
    setIsSaving(true);
    try {
      const payload = buildCleanedPayload(draft);
      await saveAndNotifyCloud(
        payload,
        'La page d’accueil a bien été enregistrée et publiée.'
      );
      if (mailClubFormulasDirty && draftMailClubFormulas && onSaveMailClubSettings) {
        const baseMailClub = mailClubSettings || DEFAULT_MAIL_CLUB_SETTINGS;
        await onSaveMailClubSettings({
          ...baseMailClub,
          formulas: draftMailClubFormulas,
          updatedAt: Date.now(),
        });
      }
      setEditMode(false);
      setPreviewDraft(false);
      setOpenBlockSettings({});
      setShowAmbianceBar(false);
      setDraftMailClubFormulas(null);
      setMailClubFormulasDirty(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleDirectSave();
  };

  // =========================================================================
  // BLOCK DATA HELPERS (UNIFIED FOR CORE + DUPLICATED CUSTOM BLOCKS)
  // =========================================================================

  const buildMergedCoreUniversesBlock = (
    source: HomePageSettings
  ): HomeCustomBlock => {
    const foundUniv = (source.customBlocks || []).find(
      (b) => b.id === 'universes'
    );
    const fallbackCards =
      Array.isArray(source.universeCards) && source.universeCards.length > 0
        ? source.universeCards
        : DEFAULT_HOME_SETTINGS.universeCards || [];
    return {
      ...(foundUniv || {}),
      id: 'universes',
      type: 'universes',
      spacesTitle:
        foundUniv?.spacesTitle ??
        source.spacesTitle ??
        DEFAULT_HOME_SETTINGS.spacesTitle,
      spacesSubtitle:
        foundUniv?.spacesSubtitle ??
        source.spacesSubtitle ??
        DEFAULT_HOME_SETTINGS.spacesSubtitle,
      universeCards:
        Array.isArray(foundUniv?.universeCards) &&
        foundUniv.universeCards.length > 0
          ? foundUniv.universeCards
          : fallbackCards,
    };
  };

  const resolveBlockTypeAndData = (
    secId: string,
    source: HomePageSettings
  ): {
    type: HomeBaseBlockType;
    isDuplicate: boolean;
    customBlock?: HomeCustomBlock;
    label: string;
  } | null => {
    if (!secId || secId === HOME_SCHEDULES_BLOCK_ID || secId.startsWith('__')) {
      return null;
    }
    if (secId === 'club_formulas') {
      const foundClub = (source.customBlocks || []).find(
        (b) => b?.id === 'club_formulas'
      );
      return {
        type: 'club_formulas',
        isDuplicate: false,
        customBlock: foundClub || defaultClubFormulasBlock,
        label: SECTION_META.club_formulas.label,
      };
    }
    if (secId === 'community_wall') {
      const foundWall = (source.customBlocks || []).find(
        (b) => b?.id === 'community_wall'
      );
      return {
        type: 'community_wall',
        isDuplicate: false,
        customBlock: foundWall || DEFAULT_COMMUNITY_WALL_BLOCK,
        label: SECTION_META.community_wall.label,
      };
    }
    if (secId === 'interactive_adventure') {
      const foundAdv = (source.customBlocks || []).find(
        (b) => b?.id === 'interactive_adventure'
      );
      return {
        type: 'interactive_adventure',
        isDuplicate: false,
        customBlock: foundAdv || {
          id: 'interactive_adventure',
          type: 'interactive_adventure',
          interactiveAdventureConfig: normalizeAdventureConfig('interactive_adventure'),
        },
        label: SECTION_META.interactive_adventure.label,
      };
    }
    if (secId === 'universes') {
      return {
        type: 'universes',
        isDuplicate: false,
        customBlock: buildMergedCoreUniversesBlock(source),
        label: SECTION_META.universes.label,
      };
    }
    if (isCoreSectionId(secId)) {
      const coreMeta = getSectionMeta(secId);
      if (!coreMeta) return null;
      return {
        type: secId,
        isDuplicate: false,
        label: coreMeta.label,
      };
    }
    const found = (source.customBlocks || []).find((b) => b?.id === secId);
    if (!found) return null;
    const resolvedType = inferCustomBlockType(found);
    if (!resolvedType) return null;
    const baseMeta = SECTION_META[resolvedType];
    if (!baseMeta || !baseMeta.label) return null;
    const titleHint =
      found.adminLabel ||
      found.heroTitle ||
      found.noveltiesTitle ||
      found.clubFormulasTitle ||
      found.vitrineTitle ||
      found.adventBlockTitle ||
      found.pillarsTitle ||
      found.communityWallTitle ||
      found.interactiveAdventureConfig?.title ||
      found.spacesTitle ||
      '';
    const shortTitle =
      titleHint.length > 34 ? `${titleHint.slice(0, 34)}…` : titleHint;
    return {
      type: resolvedType,
      isDuplicate: true,
      customBlock: found.type === resolvedType ? found : { ...found, type: resolvedType },
      label: shortTitle
        ? `${baseMeta.label.split(' (')[0]} · ${shortTitle}`
        : `${baseMeta.label.split(' (')[0]} (Copie)`,
    };
  };

  const createDuplicatedBlockFrom = (
    secId: string,
    source: HomePageSettings
  ): { nextSettings: HomePageSettings; newBlockId: string } | null => {
    const existingCustom = (source.customBlocks || []).filter(
      (b) => b.id !== HOME_SCHEDULES_BLOCK_ID
    );
    if (existingCustom.length >= 11) {
      return null;
    }

    const resolved = resolveBlockTypeAndData(secId, source);
    if (!resolved) return null;

    const newId = `${resolved.type}-copy-${Date.now()}`;
    const srcObj: Partial<HomeCustomBlock> = resolved.customBlock
      ? resolved.customBlock
      : source;

    let newBlock: HomeCustomBlock = {
      id: newId,
      type: resolved.type,
    };

    if (resolved.type === 'hero') {
      newBlock = {
        ...newBlock,
        adminLabel: `Copie Bannière`,
        heroEyebrow: srcObj.heroEyebrow ?? source.heroEyebrow,
        heroTitle: srcObj.heroTitle ?? source.heroTitle,
        heroSubtitle: srcObj.heroSubtitle ?? source.heroSubtitle,
        heroPrimaryCtaLabel:
          srcObj.heroPrimaryCtaLabel ?? source.heroPrimaryCtaLabel,
        heroPrimaryCtaUrl:
          srcObj.heroPrimaryCtaUrl ??
          source.heroPrimaryCtaUrl ??
          source.shopAllUrl,
        heroSecondaryCtaLabel:
          srcObj.heroSecondaryCtaLabel ?? source.heroSecondaryCtaLabel,
        heroSecondaryCtaAction:
          srcObj.heroSecondaryCtaAction ??
          source.heroSecondaryCtaAction ??
          'mailclub',
        heroSecondaryCtaUrl:
          srcObj.heroSecondaryCtaUrl ?? source.heroSecondaryCtaUrl,
        heroImageUrl: srcObj.heroImageUrl ?? source.heroImageUrl,
        hideHeroImage: srcObj.hideHeroImage ?? source.hideHeroImage ?? false,
        heroImagePosition:
          (srcObj.heroImagePosition ?? source.heroImagePosition ?? 'right') ===
          'right'
            ? 'left'
            : 'right',
      };
    } else if (resolved.type === 'vitrine') {
      const prods = srcObj.products || source.products || [];
      newBlock = {
        ...newBlock,
        adminLabel: `Copie Vitrine`,
        vitrineEyebrow: srcObj.vitrineEyebrow ?? source.vitrineEyebrow,
        vitrineTitle: srcObj.vitrineTitle ?? source.vitrineTitle,
        vitrineSubtitle: srcObj.vitrineSubtitle ?? source.vitrineSubtitle,
        showGarland: srcObj.showGarland ?? source.showGarland ?? true,
        products: prods.map((p, i) => ({
          ...p,
          id: `${newId}-p-${i}`,
        })),
        shopAllLabel: srcObj.shopAllLabel ?? source.shopAllLabel,
        shopAllUrl: srcObj.shopAllUrl ?? source.shopAllUrl,
      };
    } else if (resolved.type === 'novelties') {
      const novs =
        srcObj.noveltiesProducts || source.noveltiesProducts || [];
      newBlock = {
        ...newBlock,
        adminLabel: `Copie Nouveautés`,
        noveltiesEyebrow: srcObj.noveltiesEyebrow ?? source.noveltiesEyebrow,
        noveltiesTitle:
          srcObj.noveltiesTitle ?? source.noveltiesTitle ?? 'Nouveautés',
        noveltiesSubtitle: srcObj.noveltiesSubtitle ?? source.noveltiesSubtitle,
        noveltiesColumns:
          srcObj.noveltiesColumns ?? source.noveltiesColumns ?? 4,
        noveltiesMaxItems:
          srcObj.noveltiesMaxItems ?? source.noveltiesMaxItems ?? 4,
        noveltiesCtaLabel: srcObj.noveltiesCtaLabel ?? source.noveltiesCtaLabel,
        noveltiesCtaUrl: srcObj.noveltiesCtaUrl ?? source.noveltiesCtaUrl,
        noveltiesProducts: novs.map((p, i) => ({
          ...p,
          id: `${newId}-n-${i}`,
        })),
      };
    } else if (resolved.type === 'club_formulas') {
      const fList =
        srcObj.clubFormulas || defaultClubFormulasBlock.clubFormulas || [];
      newBlock = {
        ...newBlock,
        adminLabel: `Copie Formules du Club`,
        clubFormulasEyebrow:
          srcObj.clubFormulasEyebrow ??
          defaultClubFormulasBlock.clubFormulasEyebrow,
        clubFormulasTitle:
          srcObj.clubFormulasTitle ??
          defaultClubFormulasBlock.clubFormulasTitle ??
          'Les deux formules du club du mois',
        clubFormulasSubtitle:
          srcObj.clubFormulasSubtitle ??
          defaultClubFormulasBlock.clubFormulasSubtitle,
        clubFormulasCtaLabel:
          srcObj.clubFormulasCtaLabel ??
          defaultClubFormulasBlock.clubFormulasCtaLabel,
        clubFormulas: fList.map((f, i) =>
          cloneClubFormulaItem(f, i, `${newId}-f-${i}`)
        ),
      };
    } else if (resolved.type === 'pillars') {
      const pil = srcObj.pillars || source.pillars || [];
      newBlock = {
        ...newBlock,
        adminLabel: `Copie Arguments`,
        pillarsTitle: srcObj.pillarsTitle ?? source.pillarsTitle,
        pillars: pil.map((p) => ({ ...p })),
      };
    } else if (resolved.type === 'community_wall') {
      const items =
        srcObj.communityWallItems ||
        DEFAULT_COMMUNITY_WALL_BLOCK.communityWallItems ||
        [];
      newBlock = {
        ...newBlock,
        adminLabel: `Copie Avis & Médias`,
        communityWallEyebrow:
          srcObj.communityWallEyebrow ??
          DEFAULT_COMMUNITY_WALL_BLOCK.communityWallEyebrow,
        communityWallTitle:
          srcObj.communityWallTitle ??
          DEFAULT_COMMUNITY_WALL_BLOCK.communityWallTitle,
        communityWallSubtitle:
          srcObj.communityWallSubtitle ??
          DEFAULT_COMMUNITY_WALL_BLOCK.communityWallSubtitle,
        communityWallAutoScroll: srcObj.communityWallAutoScroll !== false,
        communityWallSpeed: srcObj.communityWallSpeed || 'normal',
        communityWallItems: items.map((it, i) => ({
          ...it,
          id: `${newId}-cw-${i}`,
        })),
      };
    } else if (resolved.type === 'advent') {
      newBlock = {
        ...newBlock,
        adminLabel: `Copie Calendrier Avent`,
        adventBlockBadge:
          srcObj.adventBlockBadge ?? source.adventBlockBadge,
        adventBlockTitle:
          srcObj.adventBlockTitle ?? source.adventBlockTitle,
        adventBlockCtaLabel:
          srcObj.adventBlockCtaLabel ?? source.adventBlockCtaLabel,
        adventDoorSequence: 'scrambled',
      };
    } else if (resolved.type === 'interactive_adventure') {
      const freshAdventureId = `home_adv_${newId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
      newBlock = {
        ...newBlock,
        adminLabel: `Copie Aventure interactive`,
        interactiveAdventureConfig: {
          ...normalizeAdventureConfig(newId, srcObj.interactiveAdventureConfig),
          adventureId: freshAdventureId,
        },
      };
    } else if (resolved.type === 'universes') {
      const cards =
        (Array.isArray(srcObj.universeCards) && srcObj.universeCards.length > 0
          ? srcObj.universeCards
          : DEFAULT_HOME_SETTINGS.universeCards) || [];
      newBlock = {
        ...newBlock,
        adminLabel: `Copie Espaces`,
        spacesTitle: srcObj.spacesTitle ?? source.spacesTitle,
        spacesSubtitle: srcObj.spacesSubtitle ?? source.spacesSubtitle,
        universeCards: cards.map((c, i) =>
          cloneUniverseCardItem(c, i, `${newId}-u-${i}`)
        ),
      };
    }

    const schedBlock = (source.customBlocks || []).find(
      (b) => b.id === HOME_SCHEDULES_BLOCK_ID
    );
    const nextCustomBlocks = schedBlock
      ? [...existingCustom, newBlock, schedBlock]
      : [...existingCustom, newBlock];
    const currentOrder = ensureHomeOrder(source.sectionsOrder, nextCustomBlocks);
    const idx = currentOrder.indexOf(secId);
    const nextOrder = [...currentOrder];
    if (idx >= 0) {
      nextOrder.splice(idx + 1, 0, newId);
    } else {
      nextOrder.push(newId);
    }

    return {
      newBlockId: newId,
      nextSettings: {
        ...source,
        customBlocks: nextCustomBlocks,
        sectionsOrder: nextOrder,
      },
    };
  };

  // Update either top-level draft or a specific customBlock cleanly
  const updateBlock = (
    secId: string,
    updater: (current: Record<string, any>) => Record<string, any>
  ) => {
    setDraft((prev) => {
      if (secId === 'club_formulas') {
        const list = Array.isArray(prev.customBlocks) ? prev.customBlocks : [];
        const exists = list.some((b) => b.id === 'club_formulas');
        const baseBlock =
          list.find((b) => b.id === 'club_formulas') || defaultClubFormulasBlock;
        const updated = {
          ...(updater(baseBlock) as HomeCustomBlock),
          id: 'club_formulas',
          type: 'club_formulas' as const,
        };
        return {
          ...prev,
          customBlocks: exists
            ? list.map((b) => (b.id === 'club_formulas' ? updated : b))
            : [...list, updated],
        };
      }
      if (secId === 'community_wall') {
        const list = Array.isArray(prev.customBlocks) ? prev.customBlocks : [];
        const exists = list.some((b) => b.id === 'community_wall');
        const baseBlock =
          list.find((b) => b.id === 'community_wall') ||
          DEFAULT_COMMUNITY_WALL_BLOCK;
        const updated = {
          ...(updater(baseBlock) as HomeCustomBlock),
          id: 'community_wall',
          type: 'community_wall' as const,
        };
        return {
          ...prev,
          customBlocks: exists
            ? list.map((b) => (b.id === 'community_wall' ? updated : b))
            : [...list, updated],
        };
      }
      if (secId === 'universes') {
        const list = Array.isArray(prev.customBlocks) ? prev.customBlocks : [];
        const exists = list.some((b) => b.id === 'universes');
        const baseBlock = buildMergedCoreUniversesBlock(prev);
        const updated = {
          ...(updater(baseBlock) as HomeCustomBlock),
          id: 'universes',
          type: 'universes' as const,
        };
        return {
          ...prev,
          spacesTitle: updated.spacesTitle,
          spacesSubtitle: updated.spacesSubtitle,
          customBlocks: exists
            ? list.map((b) => (b.id === 'universes' ? updated : b))
            : [...list, updated],
        };
      }
      if (secId === 'interactive_adventure') {
        const list = Array.isArray(prev.customBlocks) ? prev.customBlocks : [];
        const exists = list.some((b) => b.id === 'interactive_adventure');
        const baseBlock: HomeCustomBlock =
          list.find((b) => b.id === 'interactive_adventure') || {
            id: 'interactive_adventure',
            type: 'interactive_adventure',
            interactiveAdventureConfig: normalizeAdventureConfig('interactive_adventure'),
          };
        const updated = {
          ...(updater(baseBlock) as HomeCustomBlock),
          id: 'interactive_adventure',
          type: 'interactive_adventure' as const,
        };
        return {
          ...prev,
          customBlocks: exists
            ? list.map((b) => (b.id === 'interactive_adventure' ? updated : b))
            : [...list, updated],
        };
      }
      if (isCoreSectionId(secId)) {
        return updater(prev) as HomePageSettings;
      }
      return {
        ...prev,
        customBlocks: (prev.customBlocks || []).map((b) =>
          b.id === secId ? (updater(b) as HomeCustomBlock) : b
        ),
      };
    });
  };

  const getBlockFields = (
    secId: string,
    source: HomePageSettings
  ): Record<string, any> => {
    if (secId === 'club_formulas') {
      return (
        (source.customBlocks || []).find((b) => b.id === 'club_formulas') ||
        defaultClubFormulasBlock
      );
    }
    if (secId === 'community_wall') {
      return (
        (source.customBlocks || []).find((b) => b.id === 'community_wall') ||
        DEFAULT_COMMUNITY_WALL_BLOCK
      );
    }
    if (secId === 'interactive_adventure') {
      return (
        (source.customBlocks || []).find((b) => b.id === 'interactive_adventure') || {
          id: 'interactive_adventure',
          type: 'interactive_adventure',
          interactiveAdventureConfig: normalizeAdventureConfig('interactive_adventure'),
        }
      );
    }
    if (secId === 'universes') {
      return buildMergedCoreUniversesBlock(source);
    }
    if (isCoreSectionId(secId)) return source;
    return (
      (source.customBlocks || []).find((b) => b.id === secId) || {}
    );
  };

  // =========================================================================
  // ORDER, DUPLICATE & DELETE HANDLERS (BOTH IN EDITOR AND QUICK LIVE BAR)
  // =========================================================================

  const reorderSectionByIndices = (
    order: string[],
    fromIdx: number,
    toIdx: number
  ): string[] => {
    if (
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= order.length ||
      toIdx >= order.length ||
      fromIdx === toIdx
    ) {
      return order;
    }
    const next = [...order];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    return next;
  };

  const moveSectionUp = (secId: string) => {
    setDraft((prev) => {
      const order = ensureHomeOrder(prev.sectionsOrder, prev.customBlocks);
      const idx = order.indexOf(secId);
      if (idx <= 0) return prev;
      return {
        ...prev,
        sectionsOrder: reorderSectionByIndices(order, idx, idx - 1),
      };
    });
  };

  const moveSectionDown = (secId: string) => {
    setDraft((prev) => {
      const order = ensureHomeOrder(prev.sectionsOrder, prev.customBlocks);
      const idx = order.indexOf(secId);
      if (idx < 0 || idx >= order.length - 1) return prev;
      return {
        ...prev,
        sectionsOrder: reorderSectionByIndices(order, idx, idx + 1),
      };
    });
  };

  const toggleHideSection = (secId: string) => {
    setDraft((prev) => {
      const hidden = new Set(
        ensureHomeHidden(prev.hiddenSections, prev.customBlocks)
      );
      const nextSchedules = { ...extractSectionSchedules(prev) };
      if (hidden.has(secId)) {
        hidden.delete(secId);
        delete nextSchedules[secId];
      } else {
        hidden.add(secId);
        delete nextSchedules[secId];
      }
      return {
        ...prev,
        hiddenSections: Array.from(hidden),
        sectionSchedules: nextSchedules,
      };
    });
  };

  const setSectionVisibilityDraft = (
    secId: string,
    hidden: boolean,
    scheduleMs: number | null
  ) => {
    setDraft((prev) => {
      const nextHidden = new Set(
        ensureHomeHidden(prev.hiddenSections, prev.customBlocks)
      );
      const nextSchedules = { ...extractSectionSchedules(prev) };
      if (!hidden) {
        nextHidden.delete(secId);
        delete nextSchedules[secId];
      } else {
        nextHidden.add(secId);
        if (
          typeof scheduleMs === 'number' &&
          Number.isFinite(scheduleMs) &&
          scheduleMs > 0
        ) {
          nextSchedules[secId] = scheduleMs;
        } else {
          delete nextSchedules[secId];
        }
      }
      return {
        ...prev,
        hiddenSections: Array.from(nextHidden),
        sectionSchedules: nextSchedules,
      };
    });
  };

  const duplicateSectionInDraft = (secId: string) => {
    const result = createDuplicatedBlockFrom(secId, draft);
    if (!result) {
      showToast('Limite atteinte : 11 blocs dupliqués maximum.');
      return;
    }
    setDraft(result.nextSettings);
    setCollapsedEditors((prev) => ({
      ...prev,
      [result.newBlockId]: false,
    }));
    showToast('Bloc dupliqué juste en dessous !');
    setTimeout(() => {
      const el = document.getElementById(`editor-block-${result.newBlockId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  };

  const buildFreshCustomBlockForType = (
    blockType: HomeBaseBlockType,
    newId: string
  ): HomeCustomBlock => {
    const base: HomeCustomBlock = {
      id: newId,
      type: blockType,
      adminLabel: SECTION_META[blockType]?.label || blockType,
    };
    if (blockType === 'hero') {
      return {
        ...base,
        heroEyebrow: DEFAULT_HOME_SETTINGS.heroEyebrow,
        heroTitle: DEFAULT_HOME_SETTINGS.heroTitle,
        heroSubtitle: DEFAULT_HOME_SETTINGS.heroSubtitle,
        heroPrimaryCtaLabel: DEFAULT_HOME_SETTINGS.heroPrimaryCtaLabel,
        heroPrimaryCtaUrl: DEFAULT_HOME_SETTINGS.heroPrimaryCtaUrl,
        heroSecondaryCtaLabel: DEFAULT_HOME_SETTINGS.heroSecondaryCtaLabel,
        heroSecondaryCtaAction: DEFAULT_HOME_SETTINGS.heroSecondaryCtaAction || 'mailclub',
        heroSecondaryCtaUrl: DEFAULT_HOME_SETTINGS.heroSecondaryCtaUrl,
        heroImageUrl: DEFAULT_HOME_SETTINGS.heroImageUrl,
        hideHeroImage: false,
        heroImagePosition: 'right',
      };
    }
    if (blockType === 'vitrine') {
      return {
        ...base,
        vitrineEyebrow: DEFAULT_HOME_SETTINGS.vitrineEyebrow,
        vitrineTitle: DEFAULT_HOME_SETTINGS.vitrineTitle,
        vitrineSubtitle: DEFAULT_HOME_SETTINGS.vitrineSubtitle,
        showGarland: true,
        products: DEFAULT_HOME_SETTINGS.products.map((p, i) => ({
          ...p,
          id: `${newId}-p-${i}`,
        })),
        shopAllLabel: DEFAULT_HOME_SETTINGS.shopAllLabel,
        shopAllUrl: DEFAULT_HOME_SETTINGS.shopAllUrl,
      };
    }
    if (blockType === 'novelties') {
      return {
        ...base,
        noveltiesEyebrow: DEFAULT_HOME_SETTINGS.noveltiesEyebrow,
        noveltiesTitle: DEFAULT_HOME_SETTINGS.noveltiesTitle || 'Nouveautés',
        noveltiesSubtitle: DEFAULT_HOME_SETTINGS.noveltiesSubtitle,
        noveltiesColumns: DEFAULT_HOME_SETTINGS.noveltiesColumns || 4,
        noveltiesMaxItems: DEFAULT_HOME_SETTINGS.noveltiesMaxItems || 4,
        noveltiesCtaLabel: DEFAULT_HOME_SETTINGS.noveltiesCtaLabel,
        noveltiesCtaUrl: DEFAULT_HOME_SETTINGS.noveltiesCtaUrl,
        noveltiesProducts: (DEFAULT_HOME_SETTINGS.noveltiesProducts || []).map((p, i) => ({
          ...p,
          id: `${newId}-n-${i}`,
        })),
      };
    }
    if (blockType === 'club_formulas') {
      return {
        ...base,
        clubFormulasEyebrow: defaultClubFormulasBlock.clubFormulasEyebrow,
        clubFormulasTitle: defaultClubFormulasBlock.clubFormulasTitle,
        clubFormulasSubtitle: defaultClubFormulasBlock.clubFormulasSubtitle,
        clubFormulasCtaLabel: defaultClubFormulasBlock.clubFormulasCtaLabel,
        clubFormulas: (defaultClubFormulasBlock.clubFormulas || []).map((f, i) =>
          cloneClubFormulaItem(f, i, `${newId}-f-${i}`)
        ),
      };
    }
    if (blockType === 'pillars') {
      return {
        ...base,
        pillarsTitle: DEFAULT_HOME_SETTINGS.pillarsTitle,
        pillars: (DEFAULT_HOME_SETTINGS.pillars || []).map((p) => ({ ...p })),
      };
    }
    if (blockType === 'community_wall') {
      return {
        ...base,
        communityWallEyebrow: DEFAULT_COMMUNITY_WALL_BLOCK.communityWallEyebrow,
        communityWallTitle: DEFAULT_COMMUNITY_WALL_BLOCK.communityWallTitle,
        communityWallSubtitle: DEFAULT_COMMUNITY_WALL_BLOCK.communityWallSubtitle,
        communityWallAutoScroll: true,
        communityWallSpeed: 'normal',
        communityWallItems: (DEFAULT_COMMUNITY_WALL_BLOCK.communityWallItems || []).map((it, i) => ({
          ...it,
          id: `${newId}-cw-${i}`,
        })),
      };
    }
    if (blockType === 'advent') {
      return {
        ...base,
        adventBlockBadge: DEFAULT_HOME_SETTINGS.adventBlockBadge,
        adventBlockTitle: DEFAULT_HOME_SETTINGS.adventBlockTitle,
        adventBlockCtaLabel: DEFAULT_HOME_SETTINGS.adventBlockCtaLabel,
        adventDoorSequence: 'sequential',
      };
    }
    if (blockType === 'gift_finder') {
      return {
        ...base,
        adminLabel: 'La Boussole d’Hiver',
      };
    }
    if (blockType === 'interactive_adventure') {
      const freshAdventureId = `home_adv_${newId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
      return {
        ...base,
        adminLabel: SECTION_META.interactive_adventure.label,
        interactiveAdventureConfig: {
          ...normalizeAdventureConfig(newId),
          adventureId: freshAdventureId,
        },
      };
    }
    return {
      ...base,
      spacesTitle: DEFAULT_HOME_SETTINGS.spacesTitle,
      spacesSubtitle: DEFAULT_HOME_SETTINGS.spacesSubtitle,
      universeCards: (DEFAULT_HOME_SETTINGS.universeCards || []).map((c, i) =>
        cloneUniverseCardItem(c, i, `${newId}-u-${i}`)
      ),
    };
  };

  const deleteSectionFromSource = (
    secId: string,
    source: HomePageSettings
  ): HomePageSettings => {
    const existingSchedules = { ...extractSectionSchedules(source) };
    delete existingSchedules[secId];
    const existingDeleted = extractDeletedCoreSections(source.customBlocks);

    let nextDeleted = [...existingDeleted];
    let rawCustom = (source.customBlocks || []).filter(
      (b) => b?.id && b.id !== HOME_SCHEDULES_BLOCK_ID
    );

    if (isCoreSectionId(secId)) {
      if (!nextDeleted.includes(secId)) {
        nextDeleted.push(secId);
      }
      // Remove any custom-block backing for deleted core sections (club_formulas / community_wall / universes)
      rawCustom = rawCustom.filter((b) => b.id !== secId);
    } else {
      rawCustom = rawCustom.filter((b) => b.id !== secId);
    }

    const pageAmbianceId = extractPageAmbianceId(source.customBlocks);
    const postChristmasConfig = extractPostChristmasConfig(source.customBlocks);
    const nextCustom = upsertHomeMetaBlock(
      rawCustom,
      existingSchedules,
      nextDeleted,
      pageAmbianceId,
      postChristmasConfig
    );
    const nextOrder = ensureHomeOrder(source.sectionsOrder, nextCustom).filter(
      (id) => id !== secId
    );
    const nextHidden = ensureHomeHidden(
      source.hiddenSections,
      nextCustom
    ).filter((id) => id !== secId);

    return {
      ...source,
      customBlocks: nextCustom,
      sectionsOrder: nextOrder,
      hiddenSections: nextHidden,
      sectionSchedules: existingSchedules,
    };
  };

  const addOrRecreateBlockInSource = (
    blockType: HomeBaseBlockType,
    source: HomePageSettings
  ): { nextSettings: HomePageSettings; newBlockId: string; recreated: boolean } | null => {
    const existingSchedules = { ...extractSectionSchedules(source) };
    const existingDeleted = extractDeletedCoreSections(source.customBlocks);
    const rawCustom = (source.customBlocks || []).filter(
      (b) => b?.id && b.id !== HOME_SCHEDULES_BLOCK_ID
    );

    // Case 1: Recreate a previously deleted core section
    if (existingDeleted.includes(blockType)) {
      const nextDeleted = existingDeleted.filter((id) => id !== blockType);
      const nextRawCustom = [...rawCustom.filter((b) => b.id !== blockType)];
      let patchedSource: HomePageSettings = { ...source };

      if (blockType === 'club_formulas') {
        nextRawCustom.push({
          ...defaultClubFormulasBlock,
          clubFormulas: (defaultClubFormulasBlock.clubFormulas || []).map((f, idx) =>
            cloneClubFormulaItem(f, idx)
          ),
        });
      } else if (blockType === 'community_wall') {
        nextRawCustom.push({
          ...DEFAULT_COMMUNITY_WALL_BLOCK,
          communityWallItems: (DEFAULT_COMMUNITY_WALL_BLOCK.communityWallItems || []).map((it) => ({
            ...it,
          })),
        });
      } else if (blockType === 'interactive_adventure') {
        nextRawCustom.push({
          id: 'interactive_adventure',
          type: 'interactive_adventure',
          adminLabel: SECTION_META.interactive_adventure.label,
          interactiveAdventureConfig: normalizeAdventureConfig('interactive_adventure'),
        });
      } else if (blockType === 'universes') {
        nextRawCustom.push({
          id: 'universes',
          type: 'universes',
          spacesTitle: DEFAULT_HOME_SETTINGS.spacesTitle,
          spacesSubtitle: DEFAULT_HOME_SETTINGS.spacesSubtitle,
          universeCards: (DEFAULT_HOME_SETTINGS.universeCards || []).map((c, idx) =>
            cloneUniverseCardItem(c, idx)
          ),
        });
      } else if (blockType === 'hero') {
        patchedSource = {
          ...patchedSource,
          heroEyebrow: DEFAULT_HOME_SETTINGS.heroEyebrow,
          heroTitle: DEFAULT_HOME_SETTINGS.heroTitle,
          heroSubtitle: DEFAULT_HOME_SETTINGS.heroSubtitle,
          heroPrimaryCtaLabel: DEFAULT_HOME_SETTINGS.heroPrimaryCtaLabel,
          heroPrimaryCtaUrl: DEFAULT_HOME_SETTINGS.heroPrimaryCtaUrl,
          heroSecondaryCtaLabel: DEFAULT_HOME_SETTINGS.heroSecondaryCtaLabel,
          heroSecondaryCtaAction: DEFAULT_HOME_SETTINGS.heroSecondaryCtaAction,
          heroSecondaryCtaUrl: DEFAULT_HOME_SETTINGS.heroSecondaryCtaUrl,
          heroImageUrl: DEFAULT_HOME_SETTINGS.heroImageUrl,
          hideHeroImage: false,
          heroImagePosition: 'right',
        };
      } else if (blockType === 'vitrine') {
        patchedSource = {
          ...patchedSource,
          vitrineEyebrow: DEFAULT_HOME_SETTINGS.vitrineEyebrow,
          vitrineTitle: DEFAULT_HOME_SETTINGS.vitrineTitle,
          vitrineSubtitle: DEFAULT_HOME_SETTINGS.vitrineSubtitle,
          showGarland: true,
          products: DEFAULT_HOME_SETTINGS.products.map((p) => ({ ...p })),
          shopAllLabel: DEFAULT_HOME_SETTINGS.shopAllLabel,
          shopAllUrl: DEFAULT_HOME_SETTINGS.shopAllUrl,
        };
      } else if (blockType === 'novelties') {
        patchedSource = {
          ...patchedSource,
          noveltiesEyebrow: DEFAULT_HOME_SETTINGS.noveltiesEyebrow,
          noveltiesTitle: DEFAULT_HOME_SETTINGS.noveltiesTitle,
          noveltiesSubtitle: DEFAULT_HOME_SETTINGS.noveltiesSubtitle,
          noveltiesColumns: DEFAULT_HOME_SETTINGS.noveltiesColumns,
          noveltiesMaxItems: DEFAULT_HOME_SETTINGS.noveltiesMaxItems,
          noveltiesCtaLabel: DEFAULT_HOME_SETTINGS.noveltiesCtaLabel,
          noveltiesCtaUrl: DEFAULT_HOME_SETTINGS.noveltiesCtaUrl,
          noveltiesProducts: (DEFAULT_HOME_SETTINGS.noveltiesProducts || []).map((p) => ({ ...p })),
        };
      } else if (blockType === 'advent') {
        patchedSource = {
          ...patchedSource,
          adventBlockBadge: DEFAULT_HOME_SETTINGS.adventBlockBadge,
          adventBlockTitle: DEFAULT_HOME_SETTINGS.adventBlockTitle,
          adventBlockCtaLabel: DEFAULT_HOME_SETTINGS.adventBlockCtaLabel,
          adventDoorSequence: 'sequential',
        };
      } else if (blockType === 'pillars') {
        patchedSource = {
          ...patchedSource,
          pillarsTitle: DEFAULT_HOME_SETTINGS.pillarsTitle,
          pillars: (DEFAULT_HOME_SETTINGS.pillars || []).map((p) => ({ ...p })),
        };
      }

      delete existingSchedules[blockType];
      const pageAmbianceId = extractPageAmbianceId(source.customBlocks);
      const postChristmasConfig = extractPostChristmasConfig(source.customBlocks);
      const nextCustom = upsertHomeMetaBlock(
        nextRawCustom,
        existingSchedules,
        nextDeleted,
        pageAmbianceId,
        postChristmasConfig
      );
      const baseOrder = ensureHomeOrder(source.sectionsOrder, nextCustom).filter(
        (id) => id !== blockType
      );
      const nextOrder = [...baseOrder, blockType];
      const nextHidden = ensureHomeHidden(source.hiddenSections, nextCustom).filter(
        (id) => id !== blockType
      );

      return {
        newBlockId: blockType,
        recreated: true,
        nextSettings: {
          ...patchedSource,
          customBlocks: nextCustom,
          sectionsOrder: nextOrder,
          hiddenSections: nextHidden,
          sectionSchedules: existingSchedules,
        },
      };
    }

    // Case 2: Add a new custom block of this type
    if (rawCustom.length >= 20) {
      return null;
    }
    const newId = `${blockType}-copy-${Date.now()}`;
    const newBlock = buildFreshCustomBlockForType(blockType, newId);
    const pageAmbianceId = extractPageAmbianceId(source.customBlocks);
    const postChristmasConfig = extractPostChristmasConfig(source.customBlocks);
    const nextCustom = upsertHomeMetaBlock(
      [...rawCustom, newBlock],
      existingSchedules,
      existingDeleted,
      pageAmbianceId,
      postChristmasConfig
    );
    const baseOrder = ensureHomeOrder(source.sectionsOrder, nextCustom).filter(
      (id) => id !== newId
    );
    const nextOrder = [...baseOrder, newId];

    return {
      newBlockId: newId,
      recreated: false,
      nextSettings: {
        ...source,
        customBlocks: nextCustom,
        sectionsOrder: nextOrder,
        sectionSchedules: existingSchedules,
      },
    };
  };

  const applyPageAmbianceToSource = (
    source: HomePageSettings,
    nextAmbianceId: string | null,
    overrideCustomList?: CustomSiteAmbiance[]
  ): HomePageSettings => {
    const cleanId = (nextAmbianceId || '').trim();
    const existingSchedules = extractSectionSchedules(source);
    const existingDeleted = extractDeletedCoreSections(source.customBlocks);
    const postChristmasConfig = extractPostChristmasConfig(source.customBlocks);
    const rawCustom = (source.customBlocks || []).filter(
      (b) => b?.id && b.id !== HOME_SCHEDULES_BLOCK_ID
    );
    const nextCustom = upsertHomeMetaBlock(
      rawCustom,
      existingSchedules,
      existingDeleted,
      cleanId,
      postChristmasConfig
    );
    const resolved = resolveAmbianceById(
      cleanId,
      overrideCustomList || bvCustomAmbiances,
      bvGlobalSiteTheme,
      bvActiveCustomAmbiance
    );
    const nextSeasonalTheme: HomeSeasonalTheme =
      resolved.baseTheme === 'classique' ? 'classic' : 'christmas_winter';
    return {
      ...source,
      seasonalTheme: nextSeasonalTheme,
      customBlocks: nextCustom,
    };
  };

  const handleSavePostChristmasConfig = async (
    nextConfig: PostChristmasCalendarConfig
  ) => {
    const applyTo = (src: HomePageSettings): HomePageSettings => {
      const existingSchedules = extractSectionSchedules(src);
      const existingDeleted = extractDeletedCoreSections(src.customBlocks);
      const existingAmbiance = extractPageAmbianceId(src.customBlocks);
      const rawCustom = (src.customBlocks || []).filter(
        (b) => b?.id && b.id !== HOME_SCHEDULES_BLOCK_ID
      );
      return {
        ...src,
        customBlocks: upsertHomeMetaBlock(
          rawCustom,
          existingSchedules,
          existingDeleted,
          existingAmbiance,
          nextConfig
        ),
      };
    };

    if (editMode) {
      setDraft((prev) => applyTo(prev));
      showToast('Calendrier des quinze cachets mis à jour dans le brouillon d’édition !');
      return;
    }

    const base = cloneSettingsForDraft(settings);
    const payload = buildCleanedPayload(applyTo(base));
    await saveAndNotifyCloud(
      payload,
      'Les quinze cachets de Valbrume enregistrés !'
    );
  };

  const handleSelectPageAmbiance = async (
    nextAmbianceId: string | null,
    overrideCustomList?: CustomSiteAmbiance[]
  ) => {
    const cleanId = (nextAmbianceId || '').trim();
    const resolved = resolveAmbianceById(
      cleanId,
      overrideCustomList || bvCustomAmbiances,
      bvGlobalSiteTheme,
      bvActiveCustomAmbiance
    );
    if (editMode) {
      setDraft((prev) => applyPageAmbianceToSource(prev, cleanId, overrideCustomList));
      showToast(
        cleanId
          ? `Ambiance « ${resolved.label} » sélectionnée (cliquez sur Enregistrer pour publier).`
          : `Cette page suivra désormais l’ambiance globale du BV (« ${bvGlobalResolvedAmbiance.label} »).`
      );
      return;
    }
    const base = cloneSettingsForDraft(settings);
    const updated = applyPageAmbianceToSource(base, cleanId, overrideCustomList);
    const payload = buildCleanedPayload(updated);
    await saveAndNotifyCloud(
      payload,
      cleanId
        ? isDraftWorkspace
          ? `Ambiance « ${resolved.label} » appliquée sur ce brouillon uniquement.`
          : `Ambiance « ${resolved.label} » appliquée à cette page.`
        : `Cette page suit maintenant l’ambiance du BV (« ${bvGlobalResolvedAmbiance.label} »).`
    );
  };

  const handleSaveCustomAmbianceFromHome = async (saved: CustomSiteAmbiance) => {
    const exists = bvCustomAmbiances.some((a) => a.id === saved.id);
    const nextList = exists
      ? bvCustomAmbiances.map((a) => (a.id === saved.id ? saved : a))
      : [...bvCustomAmbiances, saved];

    if (onSaveShopSettings) {
      const baseStore = storeSettings || DEFAULT_SHOP_SETTINGS;
      const baseCompany = getEffectiveCompanySettings(baseStore);
      await onSaveShopSettings({
        ...baseStore,
        companySettings: {
          ...baseCompany,
          customAmbiances: nextList,
          activeCustomAmbianceId: baseCompany.activeCustomAmbianceId || '',
        },
        updatedAt: Date.now(),
      });
    }

    if (editMode) {
      setDraft((prev) => applyPageAmbianceToSource(prev, saved.id, nextList));
    } else {
      const base = cloneSettingsForDraft(settings);
      const updated = applyPageAmbianceToSource(base, saved.id, nextList);
      await onSaveSettings(buildCleanedPayload(updated));
    }

    showToast(
      exists
        ? `Ambiance « ${saved.name} » mise à jour ici et dans le BV !`
        : `Nouvelle ambiance « ${saved.name} » créée, appliquée à cette page et ajoutée au BV !`
    );
  };

  const handleDeleteCustomAmbianceFromHome = async (ambianceId: string) => {
    const target = bvCustomAmbiances.find((a) => a.id === ambianceId);
    const nextList = bvCustomAmbiances.filter((a) => a.id !== ambianceId);
    if (onSaveShopSettings) {
      const baseStore = storeSettings || DEFAULT_SHOP_SETTINGS;
      const baseCompany = getEffectiveCompanySettings(baseStore);
      const wasActiveInBV = baseCompany.activeCustomAmbianceId === ambianceId;
      await onSaveShopSettings({
        ...baseStore,
        companySettings: {
          ...baseCompany,
          customAmbiances: nextList,
          activeCustomAmbianceId: wasActiveInBV ? '' : baseCompany.activeCustomAmbianceId || '',
        },
        updatedAt: Date.now(),
      });
    }
    if (activePageAmbianceId === ambianceId || draftPageAmbianceId === ambianceId) {
      await handleSelectPageAmbiance('', nextList);
    }
    showToast(`Ambiance « ${target?.name || 'personnalisée'} » supprimée.`);
  };

  const deleteSectionInDraft = (secId: string) => {
    setDraft((prev) => deleteSectionFromSource(secId, prev));
    showToast('Bloc supprimé du brouillon d’édition.');
  };

  const addOrRecreateBlockInDraft = (blockType: HomeBaseBlockType) => {
    const res = addOrRecreateBlockInSource(blockType, draft);
    if (!res) {
      showToast('Limite maximale de blocs atteinte.', 'warning');
      return;
    }
    setDraft(res.nextSettings);
    setCollapsedEditors((prev) => ({ ...prev, [res.newBlockId]: false }));
    setAddBlockModalMode(null);
    showToast(
      res.recreated
        ? `Bloc « ${SECTION_META[blockType].label} » recréé !`
        : `Nouveau bloc « ${SECTION_META[blockType].label} » ajouté !`
    );
    setTimeout(() => {
      const el = document.getElementById(`editor-block-${res.newBlockId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  };

  // Live Page Quick Admin Actions (save immediately without opening full form!)
  const handleQuickMoveLive = async (secId: string, dir: -1 | 1) => {
    const base = cloneSettingsForDraft(settings);
    const order = ensureHomeOrder(base.sectionsOrder, base.customBlocks);
    const idx = order.indexOf(secId);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= order.length) return;
    const nextOrder = reorderSectionByIndices(order, idx, target);
    const payload = buildCleanedPayload({ ...base, sectionsOrder: nextOrder });
    await saveAndNotifyCloud(payload, 'Emplacement du bloc mis à jour dans le Cloud !');
  };

  const handleQuickDuplicateLive = async (secId: string) => {
    const base = cloneSettingsForDraft(settings);
    const result = createDuplicatedBlockFrom(secId, base);
    if (!result) {
      showToast('Limite atteinte : trop de blocs dupliqués.');
      return;
    }
    const payload = buildCleanedPayload(result.nextSettings);
    await saveAndNotifyCloud(payload, 'Bloc dupliqué juste en dessous et enregistré !');
    setTimeout(() => {
      const el = document.getElementById(`live-block-${result.newBlockId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 100);
  };

  const handleQuickDeleteLive = async (secId: string) => {
    const base = cloneSettingsForDraft(settings);
    const next = deleteSectionFromSource(secId, base);
    const payload = buildCleanedPayload(next);
    await saveAndNotifyCloud(payload, 'Bloc supprimé.');
  };

  const handleQuickAddOrRecreateLive = async (blockType: HomeBaseBlockType) => {
    const base = cloneSettingsForDraft(settings);
    const res = addOrRecreateBlockInSource(blockType, base);
    if (!res) {
      showToast('Limite maximale de blocs atteinte.', 'warning');
      return;
    }
    setAddBlockModalMode(null);
    const payload = buildCleanedPayload(res.nextSettings);
    await saveAndNotifyCloud(
      payload,
      res.recreated
        ? `Bloc « ${SECTION_META[blockType].label} » recréé !`
        : `Nouveau bloc « ${SECTION_META[blockType].label} » ajouté !`
    );
    setTimeout(() => {
      const el = document.getElementById(`live-block-${res.newBlockId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 100);
  };

  const openDisableModalLive = (secId: string) => {
    const schedules = extractSectionSchedules(settings);
    const existingTs = schedules[secId];
    setDisableModalState({
      secId,
      mode: existingTs && existingTs > Date.now() ? 'scheduled' : 'manual',
      datetimeStr: toDateTimeLocalValue(existingTs),
    });
  };

  const handleConfirmDisableLive = async () => {
    if (!disableModalState) return;
    const { secId, mode, datetimeStr } = disableModalState;
    let scheduleMs: number | null = null;
    if (mode === 'scheduled') {
      const parsed = fromDateTimeLocalValue(datetimeStr);
      if (!parsed || parsed <= Date.now()) {
        showToast('Choisis une date et une heure futures.', 'warning');
        return;
      }
      scheduleMs = parsed;
    }
    const base = cloneSettingsForDraft(settings);
    const hidden = new Set(
      ensureHomeHidden(base.hiddenSections, base.customBlocks)
    );
    hidden.add(secId);
    const nextSchedules = { ...extractSectionSchedules(base) };
    if (scheduleMs) {
      nextSchedules[secId] = scheduleMs;
    } else {
      delete nextSchedules[secId];
    }
    const payload = buildCleanedPayload({
      ...base,
      hiddenSections: Array.from(hidden),
      sectionSchedules: nextSchedules,
    });
    setDisableModalState(null);
    setNowMs(Date.now());
    await saveAndNotifyCloud(
      payload,
      scheduleMs
        ? `Bloc masqué pour tous les visiteurs. Réapparition prévue le ${formatFrenchSchedule(
            scheduleMs
          )}.`
        : 'Bloc masqué pour tous les visiteurs (Cloud mis à jour).'
    );
  };

  const handleQuickReactivateLive = async (secId: string) => {
    const base = cloneSettingsForDraft(settings);
    const hidden = new Set(
      ensureHomeHidden(base.hiddenSections, base.customBlocks)
    );
    hidden.delete(secId);
    const nextSchedules = { ...extractSectionSchedules(base) };
    delete nextSchedules[secId];
    const payload = buildCleanedPayload({
      ...base,
      hiddenSections: Array.from(hidden),
      sectionSchedules: nextSchedules,
    });
    setNowMs(Date.now());
    await saveAndNotifyCloud(payload, 'Bloc réactivé sur la page d’accueil !');
  };

  const handleQuickToggleWinterLive = async () => {
    const base = cloneSettingsForDraft(settings);
    const nextTheme: HomeSeasonalTheme =
      (base.seasonalTheme || 'christmas_winter') === 'christmas_winter'
        ? 'classic'
        : 'christmas_winter';
    const payload = buildCleanedPayload({
      ...base,
      seasonalTheme: nextTheme,
    });
    await saveAndNotifyCloud(
      payload,
      nextTheme === 'christmas_winter'
        ? 'Décoration Noël & Hiver activée !'
        : 'Ambiance classique rétablie.'
    );
  };

  // =========================================================================
  // IMAGE UPLOAD HANDLERS (PARAMETERIZED BY BLOCK ID)
  // =========================================================================

  const handleUploadHeroImage = async (
    secId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 1200, 0.84);
      updateBlock(secId, (b) => ({
        ...b,
        heroImageUrl: dataUrl,
        hideHeroImage: false,
      }));
      setBrokenImages((prev) => ({ ...prev, [`hero-${secId}`]: false }));
      showToast('Photo importée.');
    } catch (err) {
      console.error(err);
      showToast('Impossible de traiter cette image.');
    } finally {
      e.target.value = '';
    }
  };

  const handleUploadProductImage = async (
    secId: string,
    index: number,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 900, 0.84);
      updateBlock(secId, (b) => ({
        ...b,
        products: (b.products || []).map((p: HomeFeaturedProduct, idx: number) =>
          idx === index ? { ...p, imageUrl: dataUrl, hideImage: false } : p
        ),
      }));
      setBrokenImages((prev) => ({
        ...prev,
        [`product-${secId}-${index}`]: false,
      }));
      showToast('Photo produit mise à jour.');
    } catch (err) {
      console.error(err);
      showToast('Impossible de traiter cette image.');
    } finally {
      e.target.value = '';
    }
  };

  const buildAutoShopNovelties = (
    maxItems: number = 4,
    fallbackProducts: HomeNoveltyProduct[] = []
  ): HomeNoveltyProduct[] => {
    const activeOnline = (shopProducts || []).filter(
      (p) => p && p.status === 'active' && !p.isGiftCard
    );
    if (activeOnline.length === 0) {
      return fallbackProducts.slice(0, maxItems);
    }

    const nowTs = flashNowMs;
    const sorted = [...activeOnline].sort((a, b) => {
      const aNew = isProductNewActive(a, nowTs) ? 1 : 0;
      const bNew = isProductNewActive(b, nowTs) ? 1 : 0;
      if (bNew !== aNew) return bNew - aNew;

      const aCurr = a.category === 'collections_actuelles' ? 1 : 0;
      const bCurr = b.category === 'collections_actuelles' ? 1 : 0;
      if (bCurr !== aCurr) return bCurr - aCurr;

      const aInStock = getEffectiveProductStock(a) > 0 ? 1 : 0;
      const bInStock = getEffectiveProductStock(b) > 0 ? 1 : 0;
      if (bInStock !== aInStock) return bInStock - aInStock;

      return (b.createdAt || b.updatedAt || 0) - (a.createdAt || a.updatedAt || 0);
    });

    const colorRotation: HomeTagColor[] = ['emerald', 'rose', 'amber', 'teal'];
    const currency = storeSettings?.currency || 'EUR';

    return sorted.slice(0, Math.max(1, maxItems)).map((product, idx) => {
      const { pricing, hasVariablePrices } = resolveProductCardPricing(product, {
        flashSales: storeFlashSales,
        nowMs: nowTs,
      });
      const priceLabel = `${hasVariablePrices ? 'dès ' : ''}${formatPriceCents(
        pricing.finalPriceCents,
        currency
      )}`;
      const cleanDesc =
        product.shortDescription?.trim() ||
        stripHtmlToPlainText(product.description || '').slice(0, 120);

      return {
        id: product.id,
        name: product.name,
        description: cleanDesc,
        priceLabel,
        imageUrl: product.imageUrl || '',
        productUrl: `#produit/${encodeURIComponent(product.slug || product.id)}`,
        ctaLabel: 'Voir le produit',
        tagColor: product.tagColor || colorRotation[idx % colorRotation.length],
        hideImage: !product.imageUrl,
        thumbnailCrop: getShopProductThumbnailCrop(product),
        publishedAt: product.createdAt || product.updatedAt || undefined,
      };
    });
  };

  const applyVitrineProductCrop = async (
    secId: string,
    idx: number,
    nextCrop: ThumbnailCropSettings,
    persistImmediately: boolean
  ) => {
    const patchProducts = (list?: HomeFeaturedProduct[]) =>
      (list || []).map((item, i) =>
        i === idx ? { ...item, thumbnailCrop: nextCrop } : item
      );

    updateBlock(secId, (p) => ({
      ...p,
      products: patchProducts(p.products),
    }));

    if (persistImmediately) {
      const base: HomePageSettings = { ...DEFAULT_HOME_SETTINGS, ...settings };
      let nextBase: HomePageSettings;
      if (isCoreSectionId(secId)) {
        nextBase = { ...base, products: patchProducts(base.products) };
      } else {
        const blocks = Array.isArray(base.customBlocks) ? base.customBlocks : [];
        nextBase = {
          ...base,
          customBlocks: blocks.map((b) =>
            b.id === secId ? { ...b, products: patchProducts(b.products) } : b
          ),
        };
      }
      await onSaveSettings(buildCleanedPayload(nextBase));
      showToast('Cadrage de la miniature enregistré.');
    }
  };

  const applyNoveltyProductCrop = async (
    secId: string,
    item: HomeNoveltyProduct,
    idx: number,
    nextCrop: ThumbnailCropSettings,
    persistImmediately: boolean
  ) => {
    const backingShopProd = (shopProducts || []).find((p) => p.id === item.id);
    if (backingShopProd && onSaveShopProduct) {
      await onSaveShopProduct(withShopProductThumbnailCrop(backingShopProd, nextCrop));
      showToast('Cadrage synchronisé sur la boutique et les nouveautés.');
      return;
    }

    const patchNovelties = (list?: HomeNoveltyProduct[]) =>
      (list || []).map((nov, i) =>
        nov.id === item.id || i === idx ? { ...nov, thumbnailCrop: nextCrop } : nov
      );

    updateBlock(secId, (p) => ({
      ...p,
      noveltiesProducts: patchNovelties(p.noveltiesProducts),
    }));

    if (persistImmediately) {
      const base: HomePageSettings = { ...DEFAULT_HOME_SETTINGS, ...settings };
      let nextBase: HomePageSettings;
      if (isCoreSectionId(secId)) {
        nextBase = {
          ...base,
          noveltiesProducts: patchNovelties(base.noveltiesProducts),
        };
      } else {
        const blocks = Array.isArray(base.customBlocks) ? base.customBlocks : [];
        nextBase = {
          ...base,
          customBlocks: blocks.map((b) =>
            b.id === secId
              ? { ...b, noveltiesProducts: patchNovelties(b.noveltiesProducts) }
              : b
          ),
        };
      }
      await onSaveSettings(buildCleanedPayload(nextBase));
      showToast('Cadrage de la miniature enregistré.');
    }
  };

  const handleUploadClubFormulaImage = async (
    secId: string,
    index: number,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 900, 0.84);
      updateBlock(secId, (b) => ({
        ...b,
        clubFormulas: (
          b.clubFormulas ||
          defaultClubFormulasBlock.clubFormulas ||
          []
        ).map(
          (f: MailClubFormula, idx: number) =>
            idx === index ? { ...f, imageUrl: dataUrl, hideImage: false } : f
        ),
      }));
      setBrokenImages((prev) => ({
        ...prev,
        [`club-${secId}-${index}`]: false,
      }));
      showToast('Photo de la formule mise à jour.');
    } catch (err) {
      console.error(err);
      showToast('Impossible de traiter cette image.');
    } finally {
      e.target.value = '';
    }
  };

  // =========================================================================
  // PUBLIC SECTION RENDERERS
  // =========================================================================

  const renderVitrineSection = (secId: string, blockData: Record<string, any>) => {
    const products: HomeFeaturedProduct[] = blockData.products || [];
    const gridColsClass =
      products.length <= 2
        ? 'grid-cols-1 sm:grid-cols-2 max-w-3xl mx-auto'
        : products.length === 3
        ? 'grid-cols-1 sm:grid-cols-3'
        : 'grid-cols-2 lg:grid-cols-4';
    const swingActive = activeData.enablePriceTagSwing !== false;

    return (
      <section className="scroll-mt-8">
        <div
          className={`relative rounded-[28px] overflow-hidden shadow-md border ${
            isWinter
              ? 'bg-gradient-to-b from-[#FFFFFF] via-[#F9FBFE] to-[#FDF4F2] border-[#D7E1E6]'
              : 'bg-gradient-to-b from-[#FFFDF9] via-[#FFF9F4] to-[#FDF2EE] border-[#EBDAD3]'
          }`}
        >
          {/* BOUTIQUE SCALLOPED AWNING (SEAMLESS SINGLE-PIECE SVG) */}
          <div className="relative w-full select-none" aria-hidden="true">
            <ChaletAwningStrip />

            {blockData.showGarland !== false &&
              (isWinter ? (
                <FestivePineGarland />
              ) : (
                <FestivePineGarland className="opacity-85" />
              ))}
          </div>

          <div className="px-4 sm:px-8 pt-2 pb-2 flex flex-col sm:flex-row sm:items-end justify-between gap-2 text-center sm:text-left relative">
            <div className="space-y-0.5 w-full">
              <DirectText
                value={blockData.vitrineTitle || ''}
                editing={isDirectEditing}
                onChange={(val) => updateBlock(secId, (p) => ({ ...p, vitrineTitle: val }))}
                as="h2"
                placeholder="Titre de la vitrine"
                className={`font-editorial text-xl sm:text-2xl font-bold leading-tight ${
                  isWinter ? 'text-[#21463A]' : 'text-[#6E3B63]'
                }`}
              />
              {(blockData.vitrineSubtitle || isDirectEditing) && (
                <DirectText
                  value={isDirectEditing ? blockData.vitrineSubtitle || '' : tutoieLegacyHomeText(blockData.vitrineSubtitle)}
                  editing={isDirectEditing}
                  onChange={(val) => updateBlock(secId, (p) => ({ ...p, vitrineSubtitle: val }))}
                  as="p"
                  multiline
                  placeholder="Sous-titre de la vitrine…"
                  className="text-sm text-[#5C534A]"
                />
              )}
            </div>
          </div>

          <div className="px-4 sm:px-8 pt-4 sm:pt-6 pb-5 sm:pb-6">
            <div
              className={`grid ${gridColsClass} gap-x-4 sm:gap-x-6 gap-y-6 sm:gap-y-7 items-end`}
            >
              {products.map((product, idx) => {
                const tagStyle = getAlternatingPriceTagStyle(idx, siteTheme);
                const imgKey = `product-${secId}-${idx}`;
                const productImgSrc =
                  !product.hideImage && !brokenImages[imgKey] && product.imageUrl
                    ? product.imageUrl
                    : '';
                const linkProps = getShopLinkProps(product.productUrl, '#boutique');
                const updateVitrineProd = (patch: Partial<HomeFeaturedProduct>) =>
                  updateBlock(secId, (b) => ({
                    ...b,
                    products: (b.products || []).map((p: HomeFeaturedProduct, i: number) =>
                      i === idx ? { ...p, ...patch } : p
                    ),
                  }));

                const CardTag: any = isDirectEditing ? 'div' : 'a';

                return (
                  <CardTag
                    key={product.id || idx}
                    {...(!isDirectEditing ? linkProps : {})}
                    className={`group flex flex-col items-center text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E4D] rounded-2xl transition-transform duration-200 hover:-translate-y-1 ${
                      product.elevated ? 'lg:-translate-y-3' : ''
                    }`}
                  >
                    <div className="relative w-full max-w-[225px] mx-auto px-2">
                      {(product.priceLabel || isDirectEditing) && (
                        <div
                          className={`absolute -top-1 right-3 sm:-top-1 sm:right-3.5 z-20 flex flex-col items-center ${
                            isDirectEditing ? '' : 'pointer-events-none'
                          } ${swingActive && !isDirectEditing ? 'animate-price-tag-swing' : ''}`}
                          style={
                            swingActive && !isDirectEditing
                              ? {
                                  animationDelay: `${(idx % 4) * 0.45}s`,
                                  animationDuration: `${3.1 + (idx % 3) * 0.35}s`,
                                }
                              : undefined
                          }
                        >
                          <span
                            className={`w-2 h-2 rounded-full bg-white border-[1.5px] ${tagStyle.border} shadow-2xs`}
                          />
                          <span
                            className={`w-[1.5px] h-2 -mt-0.5 ${tagStyle.cord}`}
                          />
                          {isDirectEditing ? (
                            <DirectText
                              value={product.priceLabel || ''}
                              editing
                              onChange={(val) => updateVitrineProd({ priceLabel: val })}
                              as="span"
                              placeholder="12,00 €"
                              inputClassName="w-24 text-center !px-1.5 !py-0.5"
                              className={`-mt-0.5 ${tagStyle.bg} border-[1.5px] ${tagStyle.border} ${tagStyle.text} px-2 py-0.5 rounded-lg shadow-sm font-editorial font-bold tabular-nums text-xs whitespace-nowrap`}
                            />
                          ) : (
                            <span
                              className={`-mt-0.5 ${tagStyle.bg} border-[1.5px] ${tagStyle.border} ${tagStyle.text} px-2.5 sm:px-3 py-0.5 rounded-lg shadow-sm font-editorial font-bold tabular-nums text-xs sm:text-sm whitespace-nowrap ${
                                swingActive
                                  ? ''
                                  : 'rotate-[2.5deg] group-hover:rotate-0 transition-transform duration-200'
                              }`}
                            >
                              {product.priceLabel}
                            </span>
                          )}
                        </div>
                      )}

                      <div className="group/img relative aspect-square w-full rounded-2xl overflow-hidden bg-[#F4EBE4] border border-[#EAE0D5] shadow-sm group-hover:shadow-md transition-shadow">
                        {productImgSrc ? (
                          <div className="w-full h-full transition-transform duration-300 group-hover:scale-[1.04]">
                            <img
                              src={getOptimizedProductImageUrl(productImgSrc, 480)}
                              alt={product.name}
                              referrerPolicy="no-referrer"
                              loading="eager"
                              decoding="sync"
                              onError={(e) =>
                                handleOptimizedImageError(e, productImgSrc, () =>
                                  setBrokenImages((prev) => ({
                                    ...prev,
                                    [imgKey]: true,
                                  }))
                                )
                              }
                              style={getThumbnailCropStyle(product.thumbnailCrop)}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        ) : (
                          <GiftCardIllustration />
                        )}

                        {isDirectEditing ? (
                          <div className="absolute bottom-2 inset-x-2 z-20 flex justify-center">
                            <DirectImageControls
                              imageUrl={product.imageUrl || ''}
                              hideImage={Boolean(product.hideImage)}
                              onUploadFile={(file) => {
                                void compressImageFileToDataUrl(file, 900, 0.84).then((dataUrl) => {
                                  updateVitrineProd({ imageUrl: dataUrl, hideImage: false });
                                  setBrokenImages((prev) => ({ ...prev, [imgKey]: false }));
                                });
                              }}
                              onChangeUrl={(url) => updateVitrineProd({ imageUrl: url, hideImage: false })}
                              onToggleHide={(hide) => updateVitrineProd({ hideImage: hide })}
                              onCrop={
                                productImgSrc
                                  ? () =>
                                      setCropModalState({
                                        imageUrl: productImgSrc,
                                        title: product.name,
                                        aspectClassName: 'aspect-square',
                                        aspectLabel: 'Miniature carrée 1:1 (Coup de cœur)',
                                        initialCrop: product.thumbnailCrop,
                                        onSaveCrop: (nextCrop) =>
                                          applyVitrineProductCrop(secId, idx, nextCrop, false),
                                      })
                                  : undefined
                              }
                            />
                          </div>
                        ) : (
                          isAdmin && productImgSrc && (() => {
                            const matchedShopProd = (shopProducts || []).find(
                              (p) =>
                                !p.isGiftCard &&
                                (p.id === product.id ||
                                  (product.productUrl &&
                                    p.slug &&
                                    product.productUrl.includes(`/produit/${p.slug}`)))
                            );
                            return (
                              <div className="absolute bottom-2 right-2 z-20 flex items-center gap-1 opacity-0 group-hover/img:opacity-100 focus-within:opacity-100 transition-opacity duration-150">
                                {matchedShopProd && onSaveShopProduct && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      setQuickEditProduct(matchedShopProd);
                                    }}
                                    className="w-7 h-7 rounded-lg bg-white/95 hover:bg-emerald-50 border border-[#D6CEC2] hover:border-emerald-300 text-[#21463A] hover:text-[#14533D] inline-flex items-center justify-center shadow-sm cursor-pointer transition-colors"
                                    title="Modifier ce produit"
                                    aria-label="Modifier ce produit"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {matchedShopProd && onSaveShopProduct && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      setDraftConfirmProduct(matchedShopProd);
                                    }}
                                    className="w-7 h-7 rounded-lg bg-white/95 hover:bg-amber-50 border border-[#D6CEC2] hover:border-amber-300 text-[#5C534A] hover:text-[#9A5B13] inline-flex items-center justify-center shadow-sm cursor-pointer transition-colors"
                                    title="Passer ce produit en brouillon"
                                    aria-label="Passer ce produit en brouillon"
                                  >
                                    <EyeOff className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setCropModalState({
                                      imageUrl: productImgSrc,
                                      title: product.name,
                                      aspectClassName: 'aspect-square',
                                      aspectLabel: 'Miniature carrée 1:1 (Coup de cœur)',
                                      initialCrop: product.thumbnailCrop,
                                      onSaveCrop: (nextCrop) =>
                                        applyVitrineProductCrop(secId, idx, nextCrop, true),
                                    });
                                  }}
                                  className="w-7 h-7 rounded-lg bg-white/95 hover:bg-white border border-[#D6CEC2] text-[#21463A] hover:text-[#B82E3D] inline-flex items-center justify-center shadow-sm cursor-pointer transition-colors"
                                  title="Recadrer la miniature"
                                  aria-label="Recadrer la miniature"
                                >
                                  <Crop className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            );
                          })()
                        )}
                      </div>
                    </div>

                    <div className="pt-3 px-1 space-y-1 w-full">
                      <DirectText
                        value={product.name || ''}
                        editing={isDirectEditing}
                        onChange={(val) => updateVitrineProd({ name: val })}
                        as="h3"
                        placeholder="Nom de la création"
                        inputClassName="text-center"
                        className={`font-editorial text-[15px] sm:text-[19px] font-bold transition-colors leading-tight ${
                          isWinter
                            ? 'text-[#21463A] group-hover:text-[#B82E3D]'
                            : 'text-[#6E3B63] group-hover:text-[#C83E4D]'
                        }`}
                      />
                      {isDirectEditing ? (
                        <div className="flex justify-center pt-1">
                          <DirectLinkPopoverButton
                            url={product.productUrl || '#boutique'}
                            onChangeUrl={(u) => updateVitrineProd({ productUrl: u })}
                            label="Lien du produit"
                          />
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 pt-0.5 text-sm font-semibold text-[#C83E4D] group-hover:underline">
                          <span>Commander</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </div>
                  </CardTag>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    );
  };

  const renderGiftFinderSection = (compactInPair: boolean = false) => {
    const card = (
      <Suspense fallback={<div className="min-h-[260px] rounded-[26px] bg-white/60 border border-[#E5DDD0]" />}>
        <HomeGiftFinderCard
          homeSettings={settings}
          shopProducts={shopProducts || []}
          currency={storeSettings?.currency || 'EUR'}
          isAdmin={isAdmin}
          onSaveHomeSettings={async (next) => {
            const res = await onSaveSettings(next);
            if (!res || res.cloudSaved !== false) {
              showToast('La Boussole d’Hiver a été enregistrée !', 'success');
            }
            return res;
          }}
          onOpenShopProduct={onOpenShopProduct}
          onSwitchToShop={onSwitchToShop}
          onSwitchToMailClub={onSwitchToMailClub}
        />
      </Suspense>
    );
    if (compactInPair) {
      return <div className="flex-1 h-full">{card}</div>;
    }
    return (
      <section className="scroll-mt-8 py-1">
        <div className="max-w-3xl mx-auto">{card}</div>
      </section>
    );
  };

  const renderAdventSection = (
    blockData: Record<string, any>,
    compactInPair: boolean = false
  ) => {
    const postXmasConfig = extractPostChristmasConfig(activeData.customBlocks);
    if (
      shouldShowPostChristmasCalendar(
        blockData,
        isDraftWorkspace,
        nowMs,
        postXmasConfig
      )
    ) {
      return (
        <div className={compactInPair ? 'flex-1 h-full' : 'scroll-mt-8 py-1'}>
          <Suspense fallback={<div className="min-h-[320px] rounded-[26px] bg-white/60 border border-[#E5DDD0]" />}>
            <PostChristmasCalendarSection
              config={postXmasConfig}
              isAdmin={isAdmin}
              compact={compactInPair}
              nowMs={nowMs}
              catalogProducts={shopProducts || []}
              onSaveConfig={handleSavePostChristmasConfig}
              onOpenProduct={onOpenShopProduct}
              onNavigateInternal={(path) => {
                const p = path.toLowerCase();
                if (p.startsWith('/boutique')) {
                  onSwitchToShop?.();
                } else if (p.startsWith('/mailclub')) {
                  onSwitchToMailClub();
                } else if (p.startsWith('/jeux')) {
                  onSwitchToGames();
                } else if (p.startsWith('/poste')) {
                  onSwitchToPostOffice();
                } else {
                  navigateToPath(path);
                }
              }}
            />
          </Suspense>
        </div>
      );
    }

    const doorsList = scrambledAdventDays;
    const badgeText =
      blockData.adventBlockBadge !== undefined
        ? tutoieLegacyHomeText(blockData.adventBlockBadge)
        : 'CALENDRIER DE L’AVENT';
    const titleText =
      tutoieLegacyHomeText(blockData.adventBlockTitle) ||
      'C’est le calendrier de l’Avent ! Ouvre la boule du jour sur le sapin pour découvrir ta surprise.';

    const starDay =
      doorsList.find((d) => d.day === 24) ||
      sortedAdventDays.find((d) => d.day === 24) ||
      sortedAdventDays[23];
    const ornamentDays = doorsList.filter((d) => d.day !== 24);
    const ornamentRows: AdventDay[][] = [
      ornamentDays.slice(0, 3),
      ornamentDays.slice(3, 7),
      ornamentDays.slice(7, 12),
      ornamentDays.slice(12, 17),
      ornamentDays.slice(17, 23),
    ];
    const ornamentRowOffsets = [0, 3, 7, 12, 17];

    const starAvail = getAdventDayAvailability(starDay);
    const isStarShaking = shakingAdventDay === starDay.day;

    const progressPct = Math.min(100, Math.round((openedAdventCount / 24) * 100));

    return (
      <section className="scroll-mt-8 py-1">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* LEFT SIBLING BLOCK: CALENDRIER DE L'AVENT & SAPIN */}
          <div
            className={`lg:col-span-7 relative rounded-[26px] border shadow-sm overflow-hidden flex flex-col ${
              isNoelTheme
                ? 'bg-gradient-to-br from-[#FFFDF9] via-[#FFF9F4] to-[#F7F1EB] border-2 border-[#EAC8CB]'
                : isWinter
                ? 'bg-gradient-to-br from-[#F3F8FA] via-[#FFFFFF] to-[#EEF5F1] border-[#D4E0DC]'
                : 'bg-gradient-to-br from-[#FFFDF9] via-[#FFF9F4] to-[#F7F1EB] border-[#E5DDD0]'
            }`}
          >
            <CandyCaneRibbonTrim className="shrink-0" />

            {/* Subtle background winter sparkles */}
            <div
              className="absolute inset-0 pointer-events-none opacity-35"
              style={{
                backgroundImage:
                  'radial-gradient(rgba(33,88,71,0.16) 1.2px, transparent 1.2px)',
                backgroundSize: '24px 24px',
              }}
              aria-hidden="true"
            />

            <div className="relative z-10 flex-1 p-4 sm:p-6 flex flex-col justify-between gap-4">
              {/* Compact Top Header + Progress Strip */}
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="space-y-1 text-left flex-1 min-w-0">
                  {(badgeText || isDirectEditing) && (
                    <DirectText
                      value={isDirectEditing ? (blockData.adventBlockBadge ?? 'CALENDRIER DE L’AVENT') : badgeText}
                      editing={isDirectEditing}
                      onChange={(val) => updateBlock('advent', (p) => ({ ...p, adventBlockBadge: val }))}
                      as="p"
                      placeholder="Badge (ex: CALENDRIER DE L’AVENT)"
                      className={`text-[11px] font-bold uppercase tracking-[0.14em] ${
                        isWinter ? 'text-[#215847]' : 'text-[#B5354B]'
                      }`}
                    />
                  )}

                  <DirectText
                    value={isDirectEditing ? (blockData.adventBlockTitle ?? titleText) : titleText}
                    editing={isDirectEditing}
                    onChange={(val) => updateBlock('advent', (p) => ({ ...p, adventBlockTitle: val }))}
                    as="h2"
                    multiline
                    placeholder="Titre du bloc Avent…"
                    className={`font-editorial text-lg sm:text-xl font-bold leading-snug ${
                      isWinter ? 'text-[#21463A]' : 'text-[#1E1B18]'
                    }`}
                  />
                </div>

                <div
                  className={`rounded-xl border px-3 py-2 space-y-1.5 shrink-0 sm:w-44 ${
                    isWinter
                      ? 'bg-white/90 border-[#D4E0DC]'
                      : 'bg-white/90 border-[#E5DDD0]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold tabular-nums text-[#37322D]">
                    <span>Progression</span>
                    <span>
                      <strong className="text-[#B5354B]">{openedAdventCount}</strong>/24
                    </span>
                  </div>
                  <div
                    className={`w-full h-1.5 rounded-full overflow-hidden ${
                      isWinter ? 'bg-[#DCE8E4]' : 'bg-[#EAE2D6]'
                    }`}
                  >
                    <div
                      className="h-full bg-[#215847] rounded-full transition-all duration-300"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Interactive Christmas Tree Centered */}
              <div className="w-full flex flex-col items-center justify-center my-auto">
                {/* Tree Wrapper */}
                <div className="relative z-10 w-full max-w-[485px] mx-auto flex flex-col items-center">
                {/* SVG Layered Evergreen Tree Silhouette Behind Baubles (Star 24 crowns the very top) */}
                <svg
                  viewBox="0 0 640 500"
                  preserveAspectRatio="none"
                  className="absolute inset-x-0 top-0 bottom-0 w-full h-full pointer-events-none select-none drop-shadow-sm"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="tree-trunk-grad" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#5D3A1F" />
                      <stop offset="35%" stopColor="#7D512E" />
                      <stop offset="100%" stopColor="#4A2D16" />
                    </linearGradient>
                  </defs>

                  {/* Snowy Ground Base */}
                  <ellipse cx="320" cy="482" rx="275" ry="15" fill="#D6E7E0" opacity="0.9" />
                  <ellipse cx="320" cy="484" rx="215" ry="9" fill="#C2D9D0" opacity="0.65" />

                  {/* Wooden Tree Trunk */}
                  <rect x="292" y="430" width="56" height="52" rx="8" fill="url(#tree-trunk-grad)" />
                  <rect x="300" y="436" width="10" height="42" rx="3" fill="#92623B" opacity="0.5" />

                  {/* Tier 5 (Bottom-most Widest Bough - Frames 6 baubles cleanly) */}
                  <path
                    d="M320 250 L445 322 L430 327 L535 384 L518 390 L628 442 Q585 458 540 448 Q490 462 435 450 Q380 462 320 452 Q260 462 205 450 Q150 462 100 448 Q55 458 12 442 L122 390 L105 384 L210 327 L195 322 Z"
                    fill="#153F32"
                  />

                  {/* Tier 4 (Frames 5 baubles cleanly) */}
                  <path
                    d="M320 186 L425 252 L410 258 L508 312 L492 318 L590 368 Q546 382 496 372 Q440 386 380 374 Q320 384 260 374 Q200 386 144 372 Q94 382 50 368 L148 318 L132 312 L230 258 L215 252 Z"
                    fill="#1C4E3F"
                  />

                  {/* Tier 3 (Frames 5 baubles cleanly) */}
                  <path
                    d="M320 128 L412 190 L398 196 L486 244 L472 250 L552 296 Q508 308 458 298 Q400 310 320 300 Q240 310 182 298 Q132 308 88 296 L168 250 L154 244 L242 196 L228 190 Z"
                    fill="#225A48"
                  />

                  {/* Tier 2 (Broadened to comfortably frame 4 baubles) */}
                  <path
                    d="M320 78 L402 134 L388 139 L460 182 L446 187 L512 226 Q468 238 418 228 Q366 238 320 230 Q274 238 222 228 Q172 238 128 226 L194 187 L180 182 L252 139 L238 134 Z"
                    fill="#286753"
                  />

                  {/* Tier 1 (Top Bough starts right under Star 24 peak and spreads smoothly to embrace 3 baubles) */}
                  <path
                    d="M320 46 L376 86 L364 90 L424 126 L412 130 L466 164 Q422 176 374 166 Q344 174 320 168 Q296 174 266 166 Q218 176 174 164 L228 130 L216 126 L276 90 L264 86 Z"
                    fill="#2F755E"
                  />

                  {/* Warm Golden Garland Ribbons Across Tree (5 swags behind rows) */}
                  <path
                    d="M206 146 Q320 176 434 146"
                    fill="none"
                    stroke="#DFB342"
                    strokeWidth="2.4"
                    strokeDasharray="5 6"
                    opacity="0.8"
                  />
                  <path
                    d="M158 210 Q320 246 482 210"
                    fill="none"
                    stroke="#DFB342"
                    strokeWidth="2.4"
                    strokeDasharray="5 6"
                    opacity="0.8"
                  />
                  <path
                    d="M116 280 Q320 320 524 280"
                    fill="none"
                    stroke="#DFB342"
                    strokeWidth="2.4"
                    strokeDasharray="5 6"
                    opacity="0.8"
                  />
                  <path
                    d="M78 352 Q320 398 562 352"
                    fill="none"
                    stroke="#DFB342"
                    strokeWidth="2.4"
                    strokeDasharray="5 6"
                    opacity="0.8"
                  />
                  <path
                    d="M38 424 Q320 472 602 424"
                    fill="none"
                    stroke="#DFB342"
                    strokeWidth="2.4"
                    strokeDasharray="5 6"
                    opacity="0.75"
                  />
                </svg>

              {/* DAY 24: GOLDEN TREE TOPPER STAR (Crowning the very top of the tree) */}
              <div className="relative z-20 -mt-1 mb-2 sm:mb-2.5 flex justify-center w-full">
                <button
                  type="button"
                  onClick={() => handleAdventDoorClick(starDay)}
                  title={
                    starAvail.canClick
                      ? 'Ouvrir la case 24 (Étoile de Noël)'
                      : `Patience jusqu’au 24 ${adventMonthLabel}`
                  }
                  className={`group relative w-16 h-16 sm:w-20 sm:h-20 block mx-auto cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB342] rounded-full transition-transform duration-200 ${
                    starAvail.canClick
                      ? 'hover:scale-110 active:scale-95'
                      : 'hover:scale-105'
                  } ${isStarShaking ? 'animate-advent-shake' : ''}`}
                >
                  <svg
                    viewBox="0 0 100 100"
                    className={`w-full h-full block drop-shadow-md transition-all ${
                      starAvail.isToday
                        ? 'drop-shadow-[0_0_14px_rgba(251,225,146,0.95)]'
                        : ''
                    }`}
                    aria-hidden="true"
                  >
                    <defs>
                      <linearGradient
                        id="advent-star-grad"
                        x1="0%"
                        y1="0%"
                        x2="100%"
                        y2="100%"
                      >
                        <stop
                          offset="0%"
                          stopColor={starAvail.isOpened ? '#FFF7DF' : '#FFE484'}
                        />
                        <stop
                          offset="100%"
                          stopColor={starAvail.isOpened ? '#F3C95E' : '#D99E26'}
                        />
                      </linearGradient>
                    </defs>
                    <path
                      d="M50 5 L63 34 L95 37 L70 58 L78 90 L50 73 L22 90 L30 58 L5 37 L37 34 Z"
                      fill="url(#advent-star-grad)"
                      stroke={starAvail.isOpened ? '#C5384B' : '#FFF4C7'}
                      strokeWidth="3.5"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span
                    className={`absolute inset-0 pt-1.5 z-10 font-editorial text-sm sm:text-base font-extrabold tabular-nums leading-none flex flex-col items-center justify-center pointer-events-none ${
                      starAvail.isOpened ? 'text-[#9A2E40]' : 'text-[#6A3B00]'
                    }`}
                  >
                    <span>24</span>
                    {starAvail.isOpened && (
                      <span className="text-[7px] font-bold uppercase tracking-tight leading-none mt-0.5 text-[#C5384B]">
                        Ouvert
                      </span>
                    )}
                  </span>
                </button>
              </div>

              {/* DAYS 1-23: 5 BALANCED ROWS OF HANGING BAUBLES (3, 4, 5, 5, 6) */}
              <div className="relative z-20 w-full flex flex-col items-center gap-2 sm:gap-2.5 md:gap-3 pb-5 sm:pb-7">
                {ornamentRows.map((row, rowIdx) => (
                  <div
                    key={rowIdx}
                    className={`flex items-center justify-center max-w-full ${
                      rowIdx === 0
                        ? 'gap-1.5 min-[380px]:gap-2 sm:gap-3'
                        : rowIdx === 1
                        ? 'gap-1.5 min-[380px]:gap-2 sm:gap-3'
                        : rowIdx === 2
                        ? 'gap-1 min-[360px]:gap-1.5 min-[400px]:gap-2 sm:gap-3'
                        : rowIdx === 3
                        ? 'gap-2 min-[380px]:gap-3 sm:gap-4 md:gap-5'
                        : 'gap-1 min-[360px]:gap-1.5 min-[400px]:gap-2 sm:gap-3 md:gap-4'
                    }`}
                  >
                    {row.map((dayItem, colIdx) => {
                      const avail = getAdventDayAvailability(dayItem);
                      const slotIndex =
                        (ornamentRowOffsets[rowIdx] || 0) + colIdx;
                      const palette =
                        HOME_ADVENT_TILE_STYLES[slotIndex % 24] ||
                        HOME_ADVENT_TILE_STYLES[0];
                      const isShaking = shakingAdventDay === dayItem.day;

                      return (
                        <button
                          key={dayItem.day}
                          type="button"
                          onClick={() => handleAdventDoorClick(dayItem)}
                          title={
                            avail.canClick
                              ? `Ouvrir la boule n° ${dayItem.day}`
                              : `Patience jusqu’au ${dayItem.day} ${adventMonthLabel}`
                          }
                          className={`group relative w-7.5 h-7.5 min-[360px]:w-8 min-[360px]:h-8 min-[390px]:w-8.5 min-[390px]:h-8.5 sm:w-10 sm:h-10 md:w-11 md:h-11 shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FBE192] rounded-full transition-transform duration-150 ${
                            avail.canClick
                              ? 'hover:-translate-y-1 hover:scale-105 active:scale-95'
                              : 'hover:scale-105'
                          } ${isShaking ? 'animate-advent-shake' : ''}`}
                        >
                          {/* Golden Ornament Eyelet Ring & Cap */}
                          <span
                            className="absolute -top-2 sm:-top-2.5 left-1/2 -translate-x-1/2 flex flex-col items-center pointer-events-none z-20 scale-75 sm:scale-100"
                            aria-hidden="true"
                          >
                            <span className="w-2 h-2 rounded-full border-[1.5px] border-[#DFB342] bg-transparent" />
                            <span className="w-3 h-1.5 -mt-0.5 rounded-t-xs bg-[#DFB342] border border-[#B88922]/60 shadow-2xs" />
                          </span>

                          {avail.isOpened ? (
                            /* Opened Cream & Gold Bauble */
                            <span className="w-full h-full rounded-full bg-[#FDF3DF] border-2 border-[#DFB342] shadow-md flex flex-col items-center justify-center relative overflow-hidden">
                              <span
                                className="absolute inset-[2px] sm:inset-[3px] rounded-full border border-dashed border-[#DFB342]/70 pointer-events-none"
                                aria-hidden="true"
                              />
                              <span className="font-editorial text-[11px] min-[380px]:text-xs sm:text-sm font-extrabold text-[#9A2E40] tabular-nums leading-none relative z-10">
                                {dayItem.day}
                              </span>
                              <svg
                                viewBox="0 0 24 24"
                                className="w-2 h-2 sm:w-3 sm:h-3 text-[#D59D2C] mt-0.5 relative z-10"
                                fill="currentColor"
                                aria-hidden="true"
                              >
                                <path d="M12 2L14.3 9.7L22 12L14.3 14.3L12 22L9.7 14.3L2 12L9.7 9.7L12 2Z" />
                              </svg>
                            </span>
                          ) : (
                            /* Festive Glossy Bauble */
                            <span
                              className={`w-full h-full rounded-full flex items-center justify-center relative overflow-hidden shadow-md transition-shadow ${
                                avail.isToday
                                  ? 'ring-2 ring-[#FBE192] shadow-[0_0_14px_rgba(251,225,146,0.85)]'
                                  : 'group-hover:shadow-lg'
                              }`}
                              style={{
                                backgroundColor: palette.bg,
                                color: palette.text,
                                border: '1.5px solid rgba(255,255,255,0.45)',
                              }}
                            >
                              {/* Specular Ornament Shine */}
                              <span
                                className="absolute top-1 left-1.5 sm:top-1.5 sm:left-2 w-2 h-2 sm:w-3 sm:h-3 rounded-full bg-white/40 blur-[0.5px] pointer-events-none"
                                aria-hidden="true"
                              />
                              {/* Inner Delicate Ring */}
                              <span
                                className="absolute inset-[2px] sm:inset-[3px] rounded-full border border-dashed pointer-events-none"
                                style={{ borderColor: palette.stitch }}
                                aria-hidden="true"
                              />
                              <span className="font-editorial text-xs min-[380px]:text-sm sm:text-base md:text-lg font-extrabold leading-none relative z-10 tabular-nums">
                                {dayItem.day}
                              </span>
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
          </div>
          </div>

          {/* RIGHT SIBLING BLOCK: PAS D'IDÉE DE CADEAU ? (QUIZ DE PERSONNALITÉ) */}
          <div className="lg:col-span-5">
            <Suspense fallback={<div className="min-h-[260px] rounded-[26px] bg-white/60 border border-[#E5DDD0]" />}>
              <HomeGiftFinderCard
                homeSettings={settings}
                shopProducts={shopProducts || []}
                currency={storeSettings?.currency || 'EUR'}
                isAdmin={isAdmin}
                onSaveHomeSettings={async (next) => {
                  const res = await onSaveSettings(next);
                  if (!res || res.cloudSaved !== false) {
                    showToast('L’Atelier des Lutins a été enregistré et publié !', 'success');
                  }
                  return res;
                }}
                onOpenShopProduct={onOpenShopProduct}
                onSwitchToShop={onSwitchToShop}
                onSwitchToMailClub={onSwitchToMailClub}
              />
            </Suspense>
          </div>
        </div>
      </section>
    );
  };

  const renderHeroSection = (secId: string, blockData: Record<string, any>) => {
    const imgKey = `hero-${secId}`;
    const heroImgUrl =
      !brokenImages[imgKey] &&
      (blockData.heroImageUrl || (isCoreSectionId(secId) ? DEFAULT_HOME_IMAGES.hero : ''));
    const showHeroImage = !blockData.hideHeroImage && Boolean(heroImgUrl);
    const imageOnLeft = blockData.heroImagePosition === 'left';

    const primaryLinkProps = getShopLinkProps(
      blockData.heroPrimaryCtaUrl || activeData.shopAllUrl,
      '#boutique'
    );
    const secondaryAction = blockData.heroSecondaryCtaAction || 'mailclub';
    const secondaryLabel =
      blockData.heroSecondaryCtaLabel !== undefined
        ? blockData.heroSecondaryCtaLabel
        : 'Rejoindre Le Mail Club';

    const renderSecondaryCta = () => {
      if (secondaryAction === 'none' || !secondaryLabel) return null;
      if (secondaryAction === 'url') {
        return (
          <a
            {...getShopLinkProps(blockData.heroSecondaryCtaUrl, '#boutique')}
            className="px-5 py-3 sm:px-6 sm:py-3.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] text-xs sm:text-sm font-bold rounded-2xl transition-colors inline-flex items-center justify-center gap-2 min-h-[48px] sm:min-h-[52px]"
          >
            <Sparkles className="w-4 h-4 text-[#C83E4D]" />
            <span>{secondaryLabel}</span>
          </a>
        );
      }

      if (secondaryAction === 'games') {
        return (
          <a
            href="/jeux"
            onClick={(e) => {
              e.preventDefault();
              onSwitchToGames();
            }}
            className="px-4 py-2 sm:px-5 sm:py-2.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] text-xs sm:text-sm font-bold rounded-xl transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 min-h-[38px] sm:min-h-[42px]"
          >
            <Gamepad2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#532989]" />
            <span>{secondaryLabel}</span>
          </a>
        );
      }

      if (isDirectEditing) {
        return (
          <div className="px-4 py-2 sm:px-5 sm:py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] text-[#1E1B18] text-xs sm:text-sm font-bold rounded-xl inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-[42px]">
            <Mail className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#C83E4D] shrink-0" />
            <DirectText
              value={secondaryLabel || ''}
              editing
              onChange={(val) => updateBlock(secId, (p) => ({ ...p, heroSecondaryCtaLabel: val }))}
              as="span"
              placeholder="Bouton secondaire…"
              className="text-xs sm:text-sm font-bold text-[#1E1B18]"
            />
            {secondaryAction === 'url' && (
              <DirectLinkPopoverButton
                url={blockData.heroSecondaryCtaUrl || ''}
                onChangeUrl={(u) => updateBlock(secId, (p) => ({ ...p, heroSecondaryCtaUrl: u }))}
                label="Lien secondaire"
              />
            )}
          </div>
        );
      }

      const handleClick =
        secondaryAction === 'poste'
          ? onSwitchToPostOffice
          : secondaryAction === 'advent' && onSwitchToAdvent
          ? onSwitchToAdvent
          : onSwitchToMailClub;

      return (
        <button
          type="button"
          onClick={handleClick}
          className="px-4 py-2 sm:px-5 sm:py-2.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] text-xs sm:text-sm font-bold rounded-xl transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 min-h-[38px] sm:min-h-[42px]"
        >
          <Mail className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#C83E4D]" />
          <span>{secondaryLabel}</span>
        </button>
      );
    };

    const isBlogHeroBlock =
      /blog/i.test(String(blockData.heroTitle || '')) ||
      /blog/i.test(String(blockData.heroPrimaryCtaUrl || '')) ||
      /blog/i.test(String(blockData.heroSecondaryCtaUrl || '')) ||
      /blog/i.test(String(blockData.adminLabel || ''));
    const showTopRibbon = isDraftWorkspace || isBlogHeroBlock;

    return (
      <section
        className={`bg-white border rounded-[26px] overflow-hidden shadow-sm ${
          showTopRibbon
            ? isNoelTheme
              ? 'border-2 border-[#C99A3B]/60'
              : siteTheme === 'hiver'
              ? 'border-[#BFD6E8]'
              : 'border-[#DACAEF]'
            : isWinter
            ? 'border-[#D4E0DC]'
            : 'border-[#E5DDD0]'
        }`}
      >
        {showTopRibbon && <CandyCaneRibbonTrim className="shrink-0" />}
        <div
          className={`grid grid-cols-1 ${
            showHeroImage ? 'md:grid-cols-12 items-stretch' : 'items-center'
          }`}
        >
          {/* TABLET & PC IMAGE COLUMN (IF IMAGE ON LEFT) - ADAPTS TO TEXT BLOCK HEIGHT */}
          {showHeroImage && imageOnLeft && (
            <div className="hidden md:block md:col-span-5 relative group/heroimg">
              <div className="absolute inset-0 p-4 md:p-6 xl:p-8 flex items-center justify-center">
                <AdaptiveHeroImage
                  src={heroImgUrl as string}
                  alt={blockData.heroTitle || 'Sticky & Kawaii'}
                  onError={() =>
                    setBrokenImages((prev) => ({ ...prev, [imgKey]: true }))
                  }
                />
              </div>
              {isDirectEditing && (
                <div className="absolute bottom-3 inset-x-3 z-20 flex justify-center">
                  <DirectImageControls
                    imageUrl={blockData.heroImageUrl || ''}
                    hideImage={Boolean(blockData.hideHeroImage)}
                    onUploadFile={(file) => {
                      void compressImageFileToDataUrl(file, 1200, 0.84).then((dataUrl) => {
                        updateBlock(secId, (b) => ({ ...b, heroImageUrl: dataUrl, hideHeroImage: false }));
                        setBrokenImages((prev) => ({ ...prev, [imgKey]: false }));
                      });
                    }}
                    onChangeUrl={(url) => updateBlock(secId, (b) => ({ ...b, heroImageUrl: url, hideHeroImage: false }))}
                    onResetDefault={
                      isCoreSectionId(secId)
                        ? () => updateBlock(secId, (b) => ({ ...b, heroImageUrl: DEFAULT_HOME_IMAGES.hero, hideHeroImage: false }))
                        : undefined
                    }
                    onToggleHide={(hide) => updateBlock(secId, (b) => ({ ...b, hideHeroImage: hide }))}
                  />
                </div>
              )}
            </div>
          )}

          {/* MAIN CONTENT COLUMN */}
          <div
            className={`${
              showHeroImage ? 'md:col-span-7' : 'w-full'
            } p-5 sm:p-7 md:p-8 xl:p-10 flex flex-col justify-center gap-3.5 sm:gap-4 relative`}
          >
            {isWinter && (
              <HollySprigCorner className="absolute bottom-2 right-2 sm:top-4 sm:bottom-auto sm:right-4 opacity-90" />
            )}

            {isDirectEditing && !showHeroImage && (
              <div>
                <DirectImageControls
                  imageUrl={blockData.heroImageUrl || ''}
                  hideImage={Boolean(blockData.hideHeroImage)}
                  onUploadFile={(file) => {
                    void compressImageFileToDataUrl(file, 1200, 0.84).then((dataUrl) => {
                      updateBlock(secId, (b) => ({ ...b, heroImageUrl: dataUrl, hideHeroImage: false }));
                      setBrokenImages((prev) => ({ ...prev, [imgKey]: false }));
                    });
                  }}
                  onChangeUrl={(url) => updateBlock(secId, (b) => ({ ...b, heroImageUrl: url, hideHeroImage: false }))}
                  onToggleHide={(hide) => updateBlock(secId, (b) => ({ ...b, hideHeroImage: hide }))}
                />
              </div>
            )}

            {/* TITLE: CLEAN MODERN SANS-SERIF, FULL WIDTH WITH PADDING-RIGHT ON TABLET/PC TO AVOID HOLLY CORNER */}
            <DirectText
              value={isDirectEditing ? (blockData.heroTitle || '') : tutoieLegacyHomeText(blockData.heroTitle)}
              editing={isDirectEditing}
              onChange={(val) => updateBlock(secId, (p) => ({ ...p, heroTitle: val }))}
              as="h2"
              multiline
              placeholder="Titre principal de la bannière…"
              className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-black text-slate-900 tracking-tight leading-snug w-full sm:pr-14 md:pr-0"
            />

            {/* MOBILE ONLY: IMAGE PLACED DIRECTLY UNDER TITLE, CLEAN SEAMLESS WHITE */}
            {showHeroImage && (
              <div className="md:hidden w-full my-1 flex flex-col items-center justify-center gap-2">
                <img
                  src={heroImgUrl as string}
                  alt={blockData.heroTitle || 'Sticky & Kawaii'}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setBrokenImages((prev) => ({ ...prev, [imgKey]: true }))
                  }
                  className="w-full max-h-[340px] sm:max-h-[420px] object-contain rounded-xl drop-shadow-sm"
                />
                {isDirectEditing && (
                  <DirectImageControls
                    imageUrl={blockData.heroImageUrl || ''}
                    hideImage={Boolean(blockData.hideHeroImage)}
                    onUploadFile={(file) => {
                      void compressImageFileToDataUrl(file, 1200, 0.84).then((dataUrl) => {
                        updateBlock(secId, (b) => ({ ...b, heroImageUrl: dataUrl, hideHeroImage: false }));
                        setBrokenImages((prev) => ({ ...prev, [imgKey]: false }));
                      });
                    }}
                    onChangeUrl={(url) => updateBlock(secId, (b) => ({ ...b, heroImageUrl: url, hideHeroImage: false }))}
                    onToggleHide={(hide) => updateBlock(secId, (b) => ({ ...b, hideHeroImage: hide }))}
                  />
                )}
              </div>
            )}

            {/* SUBTITLE */}
            {(blockData.heroSubtitle || isDirectEditing) && (
              isDirectEditing ? (
                <DirectText
                  value={blockData.heroSubtitle || ''}
                  editing
                  onChange={(val) => updateBlock(secId, (p) => ({ ...p, heroSubtitle: val }))}
                  as="p"
                  multiline
                  placeholder="Texte de présentation de l'atelier…"
                  className="text-sm sm:text-[15px] lg:text-base text-[#5C534A] leading-relaxed w-full"
                />
              ) : (
                <>
                  {/* Mobile: Stop at the first paragraph */}
                  <div className="md:hidden w-full">
                    <RichTextRenderer
                      content={tutoieLegacyHomeText(
                        blockData.heroSubtitle.split(/\r?\n\s*\r?\n/).filter((p: string) => p.trim())[0] || blockData.heroSubtitle
                      )}
                      paragraphClassName="text-sm text-[#5C534A] leading-relaxed"
                      className="w-full"
                    />
                  </div>

                  {/* Tablet & Desktop: Full text */}
                  <div className="hidden md:block w-full">
                    <RichTextRenderer
                      content={tutoieLegacyHomeText(blockData.heroSubtitle)}
                      paragraphClassName="text-sm sm:text-[15px] lg:text-base text-[#5C534A] leading-relaxed"
                      className="w-full"
                    />
                  </div>
                </>
              )
            )}

            {/* BUTTONS: COMPACT ON SMARTPHONE, NICELY PROPORTIONED ON TABLET/PC WITH CRISP WHITE TEXT */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {(blockData.heroPrimaryCtaLabel || isDirectEditing) && (
                isDirectEditing ? (
                  <div className="inline-flex flex-wrap items-center gap-1.5">
                    <div
                      className={`px-4 py-2 sm:px-5 sm:py-2.5 text-white text-xs sm:text-sm font-bold rounded-xl inline-flex items-center gap-2 shadow-2xs min-h-[38px] sm:min-h-[42px] ${
                        isWinter ? 'bg-[#21463A]' : 'bg-[#1E1B18]'
                      }`}
                    >
                      <ShoppingBag className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-white" />
                      <DirectText
                        value={blockData.heroPrimaryCtaLabel || ''}
                        editing
                        onChange={(val) => updateBlock(secId, (p) => ({ ...p, heroPrimaryCtaLabel: val }))}
                        as="span"
                        placeholder="Bouton principal…"
                        inputClassName="!text-white !bg-white/15 !border-white/50"
                        className="text-white text-xs sm:text-sm font-bold"
                      />
                    </div>
                    <DirectLinkPopoverButton
                      url={blockData.heroPrimaryCtaUrl || activeData.shopAllUrl || '#boutique'}
                      onChangeUrl={(u) => updateBlock(secId, (p) => ({ ...p, heroPrimaryCtaUrl: u }))}
                      label="Lien du bouton principal"
                    />
                  </div>
                ) : (
                  <a
                    {...primaryLinkProps}
                    className={`px-4 py-2 sm:px-6 sm:py-2.5 text-white text-xs sm:text-sm font-bold rounded-xl transition-all inline-flex items-center justify-center gap-2 shadow-2xs hover:shadow-xs min-h-[38px] sm:min-h-[42px] ${
                      isWinter
                        ? 'bg-[#21463A] hover:bg-[#B82E3D]'
                        : 'bg-[#1E1B18] hover:bg-[#C83E4D]'
                    }`}
                  >
                    <ShoppingBag className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-white" />
                    <span className="text-white">{blockData.heroPrimaryCtaLabel}</span>
                    <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-white" />
                  </a>
                )
              )}

              {renderSecondaryCta()}
            </div>
          </div>

          {/* TABLET & PC IMAGE COLUMN (IF IMAGE ON RIGHT) - ADAPTS TO TEXT BLOCK HEIGHT */}
          {showHeroImage && !imageOnLeft && (
            <div className="hidden md:block md:col-span-5 relative group/heroimg">
              <div className="absolute inset-0 p-4 md:p-6 xl:p-8 flex items-center justify-center">
                <AdaptiveHeroImage
                  src={heroImgUrl as string}
                  alt={blockData.heroTitle || 'Sticky & Kawaii'}
                  onError={() =>
                    setBrokenImages((prev) => ({ ...prev, [imgKey]: true }))
                  }
                />
              </div>
              {isDirectEditing && (
                <div className="absolute bottom-3 inset-x-3 z-20 flex justify-center">
                  <DirectImageControls
                    imageUrl={blockData.heroImageUrl || ''}
                    hideImage={Boolean(blockData.hideHeroImage)}
                    onUploadFile={(file) => {
                      void compressImageFileToDataUrl(file, 1200, 0.84).then((dataUrl) => {
                        updateBlock(secId, (b) => ({ ...b, heroImageUrl: dataUrl, hideHeroImage: false }));
                        setBrokenImages((prev) => ({ ...prev, [imgKey]: false }));
                      });
                    }}
                    onChangeUrl={(url) => updateBlock(secId, (b) => ({ ...b, heroImageUrl: url, hideHeroImage: false }))}
                    onResetDefault={
                      isCoreSectionId(secId)
                        ? () => updateBlock(secId, (b) => ({ ...b, heroImageUrl: DEFAULT_HOME_IMAGES.hero, hideHeroImage: false }))
                        : undefined
                    }
                    onToggleHide={(hide) => updateBlock(secId, (b) => ({ ...b, hideHeroImage: hide }))}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    );
  };

  const renderNoveltiesSection = (secId: string, blockData: Record<string, any>) => {
    const cols = blockData.noveltiesColumns || 4;
    const maxItems = Math.max(1, Math.min(12, Number(blockData.noveltiesMaxItems || 4)));
    const novelties: HomeNoveltyProduct[] = buildAutoShopNovelties(
      maxItems,
      blockData.noveltiesProducts || []
    );
    const gridColsClass =
      cols === 2
        ? 'grid-cols-2'
        : cols === 3
        ? 'grid-cols-2 md:grid-cols-3'
        : 'grid-cols-2 lg:grid-cols-4';
    const swingActive = activeData.enablePriceTagSwing !== false;

    return (
      <section
        className={`rounded-[24px] border p-4 sm:p-6 shadow-sm space-y-5 scroll-mt-8 ${
          isWinter
            ? 'bg-gradient-to-b from-[#F3F8F6] via-[#F8FBFA] to-[#EDF4F0] border-[#D4E0DC]'
            : 'bg-gradient-to-b from-[#FCF7F1] to-[#F7EFE6] border-[#E5DDD0]'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5">
          <div className="flex-1 min-w-0 space-y-0.5">
            <DirectText
              value={blockData.noveltiesTitle || 'Les Nouveautés de la boutique'}
              editing={isDirectEditing}
              onChange={(val) => updateBlock(secId, (p) => ({ ...p, noveltiesTitle: val }))}
              as="h2"
              placeholder="Titre des nouveautés"
              className={`font-editorial text-xl sm:text-2xl font-semibold ${
                isWinter ? 'text-[#21463A]' : 'text-[#1E1B18]'
              }`}
            />
            {(blockData.noveltiesSubtitle || isDirectEditing) && (
              <DirectText
                value={isDirectEditing ? (blockData.noveltiesSubtitle || '') : tutoieLegacyHomeText(blockData.noveltiesSubtitle)}
                editing={isDirectEditing}
                onChange={(val) => updateBlock(secId, (p) => ({ ...p, noveltiesSubtitle: val }))}
                as="p"
                multiline
                placeholder="Sous-titre des nouveautés…"
                className="text-sm text-[#5C534A]"
              />
            )}
          </div>
          {(() => {
            const latestReleaseTs = novelties.reduce((maxTs, item) => {
              const linkedSlug = resolveInternalProductSlug(item.productUrl);
              const backingProd = (shopProducts || []).find(
                (p) =>
                  p.id === item.id ||
                  (linkedSlug && (p.slug === linkedSlug || p.id === linkedSlug))
              );
              const ts = Number(backingProd?.createdAt || item.publishedAt || 0);
              return ts > maxTs ? ts : maxTs;
            }, 0);
            if (!latestReleaseTs) return null;
            const formattedLatest = new Date(latestReleaseTs).toLocaleDateString('fr-FR', {
              timeZone: 'Europe/Paris',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            });
            return (
              <p
                className={`text-xs font-semibold tabular-nums inline-flex items-center gap-1.5 shrink-0 ${
                  isWinter ? 'text-[#3A6B5C]' : 'text-[#6E655B]'
                }`}
              >
                <Calendar className="w-3.5 h-3.5 shrink-0 opacity-80" />
                <span>Dernière sortie · {formattedLatest}</span>
              </p>
            );
          })()}
        </div>

        {novelties.length === 0 ? (
          <div className="bg-white border border-[#E5DDD0] rounded-2xl p-6 text-center text-xs sm:text-sm text-[#5C534A]">
            Aucune nouveauté en ligne pour le moment.
          </div>
        ) : (
          <div className={`grid ${gridColsClass} gap-2.5 sm:gap-4 items-stretch pt-1`}>
            {novelties.map((item, idx) => {
              const tagStyle = getAlternatingPriceTagStyle(idx, siteTheme);
              const imgKey = `novelty-${secId}-${idx}`;
              const showPhoto =
                !item.hideImage && !brokenImages[imgKey] && Boolean(item.imageUrl);
              const noveltyLinkProps = getShopLinkProps(
                item.productUrl,
                '#boutique/collections-actuelles'
              );

              return (
                <a
                  key={item.id || idx}
                  {...noveltyLinkProps}
                  className={`group relative bg-white rounded-[22px] shadow-xs hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E4D] ${
                    isNoelTheme
                      ? 'border-2 border-[#EAC8CB] hover:border-[#C62839]'
                      : isWinter
                      ? 'border border-[#D6E0DF] hover:border-[#3A6B5C]/60'
                      : 'border border-[#E5DDD0]'
                  }`}
                >
                  {item.priceLabel && !showPhoto && (
                    <div
                      className={`hidden sm:flex absolute sm:top-3.5 sm:right-3 z-20 flex-col items-center pointer-events-none ${
                        swingActive ? 'animate-price-tag-swing' : ''
                      }`}
                      style={
                        swingActive
                          ? {
                              animationDelay: `${0.25 + (idx % 4) * 0.45}s`,
                              animationDuration: `${3.0 + (idx % 3) * 0.4}s`,
                            }
                          : undefined
                      }
                    >
                      <span
                        className={`w-2 h-2 rounded-full bg-white border-[1.5px] ${tagStyle.border} shadow-2xs`}
                      />
                      <span
                        className={`w-[1.5px] h-1.5 -mt-0.5 ${tagStyle.cord}`}
                      />
                      <span
                        className={`-mt-0.5 ${tagStyle.bg} border-[1.5px] ${tagStyle.border} ${tagStyle.text} px-3 py-1 rounded-lg shadow-sm font-editorial font-bold tabular-nums text-xs sm:text-sm whitespace-nowrap ${
                          swingActive ? '' : 'rotate-[2.5deg]'
                        }`}
                      >
                        {item.priceLabel}
                      </span>
                    </div>
                  )}

                  {/* Full-height inner rounded clip so CandyCaneRibbonTrim curves seamlessly along card corners just like Boutique */}
                  <div
                    className={`relative overflow-hidden flex flex-col flex-1 w-full h-full ${
                      isNoelTheme ? 'rounded-[20px]' : 'rounded-[21px]'
                    }`}
                  >
                    <CandyCaneRibbonTrim className="shrink-0" />

                    {isNoelTheme && (
                      <HollySprigCorner className="top-1 left-1 !w-9 !h-9 z-20" />
                    )}

                    <div className="p-2.5 sm:p-3.5 flex-1 flex flex-col justify-between">
                    <div className="flex-1 flex flex-col">
                      {showPhoto && (
                          <div
                            className={`group/img aspect-square w-full overflow-hidden rounded-xl border relative ${
                              isNoelTheme
                                ? 'bg-[#FAF6F4] border-[#F0E5E2]'
                                : isWinter
                                ? 'bg-[#F3F7FA] border-[#DCE4E8]'
                                : 'bg-[#FAF7F2] border-[#E5DDD0]'
                            }`}
                          >
                            {item.priceLabel && (
                              <div
                                className={`hidden sm:flex absolute top-0 right-3 z-20 flex-col items-center pointer-events-none ${
                                  swingActive ? 'animate-price-tag-swing' : ''
                                }`}
                                style={
                                  swingActive
                                    ? {
                                        animationDelay: `${0.25 + (idx % 4) * 0.45}s`,
                                        animationDuration: `${3.0 + (idx % 3) * 0.4}s`,
                                      }
                                    : undefined
                                }
                              >
                                <span
                                  className={`w-2 h-2 rounded-full bg-white border-[1.5px] ${tagStyle.border} shadow-2xs`}
                                />
                                <span
                                  className={`w-[1.5px] h-2 -mt-0.5 ${tagStyle.cord}`}
                                />
                                <span
                                  className={`-mt-0.5 ${tagStyle.bg} border-[1.5px] ${tagStyle.border} ${tagStyle.text} px-2.5 py-0.5 rounded-lg shadow-sm font-editorial font-bold tabular-nums text-[11.5px] leading-tight whitespace-nowrap ${
                                    swingActive ? '' : 'rotate-[2.5deg]'
                                  }`}
                                >
                                  {item.priceLabel}
                                </span>
                              </div>
                            )}
                            <div className="w-full h-full transition-transform duration-300 group-hover:scale-[1.04]">
                            <img
                              src={getOptimizedProductImageUrl(item.imageUrl, 480)}
                              alt={item.name}
                              referrerPolicy="no-referrer"
                              loading="eager"
                              decoding="sync"
                              fetchPriority="high"
                              onError={(e) =>
                                handleOptimizedImageError(e, item.imageUrl, () =>
                                  setBrokenImages((prev) => ({
                                    ...prev,
                                    [imgKey]: true,
                                  }))
                                )
                              }
                              style={getThumbnailCropStyle(item.thumbnailCrop, {
                                x: 50,
                                y: 25,
                              })}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          {isWinter && (
                            <div
                              className="absolute inset-x-0 bottom-0 h-1.5 bg-gradient-to-t from-white/75 to-transparent pointer-events-none"
                              aria-hidden="true"
                            />
                          )}
                          {isAdmin && item.imageUrl && (() => {
                            const backingShopProd = (shopProducts || []).find(
                              (p) => p.id === item.id && !p.isGiftCard
                            );
                            return (
                              <div className="absolute bottom-2 right-2 z-20 flex items-center gap-1 opacity-0 group-hover/img:opacity-100 focus-within:opacity-100 transition-opacity duration-150">
                                {backingShopProd && onSaveShopProduct && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      setQuickEditProduct(backingShopProd);
                                    }}
                                    className="w-7 h-7 rounded-lg bg-white/95 hover:bg-emerald-50 border border-[#D6CEC2] hover:border-emerald-300 text-[#21463A] hover:text-[#14533D] inline-flex items-center justify-center shadow-sm cursor-pointer transition-colors"
                                    title="Modifier ce produit"
                                    aria-label="Modifier ce produit"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {backingShopProd && onSaveShopProduct && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      setDraftConfirmProduct(backingShopProd);
                                    }}
                                    className="w-7 h-7 rounded-lg bg-white/95 hover:bg-amber-50 border border-[#D6CEC2] hover:border-amber-300 text-[#5C534A] hover:text-[#9A5B13] inline-flex items-center justify-center shadow-sm cursor-pointer transition-colors"
                                    title="Passer ce produit en brouillon"
                                    aria-label="Passer ce produit en brouillon"
                                  >
                                    <EyeOff className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setCropModalState({
                                      imageUrl: item.imageUrl || '',
                                      title: item.name,
                                      aspectClassName: 'aspect-square',
                                      aspectLabel: 'Miniature carrée 1:1 (Boutique & Nouveautés)',
                                      initialCrop: item.thumbnailCrop,
                                      defaultFallbackPosition: { x: 50, y: 25 },
                                      onSaveCrop: (nextCrop) =>
                                        applyNoveltyProductCrop(secId, item, idx, nextCrop, true),
                                    });
                                  }}
                                  className="w-7 h-7 rounded-lg bg-white/95 hover:bg-white border border-[#D6CEC2] text-[#21463A] hover:text-[#B82E3D] inline-flex items-center justify-center shadow-sm cursor-pointer transition-colors"
                                  title="Recadrer la miniature"
                                  aria-label="Recadrer la miniature"
                                >
                                  <Crop className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            );
                          })()}
                          </div>
                      )}

                      <div className={!showPhoto ? 'pt-3 sm:pt-8 pb-2' : 'pt-2 pb-2'}>
                        {(() => {
                          const linkedSlug = resolveInternalProductSlug(item.productUrl);
                          const backingProd = (shopProducts || []).find(
                            (p) =>
                              p.id === item.id ||
                              (linkedSlug && (p.slug === linkedSlug || p.id === linkedSlug))
                          );
                          const releaseTs = Number(
                            backingProd?.createdAt || item.publishedAt || 0
                          );
                          const releaseDateLabel = releaseTs
                            ? new Date(releaseTs).toLocaleDateString('fr-FR', {
                                timeZone: 'Europe/Paris',
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })
                            : '';

                          return (
                            <div className="flex flex-col items-start gap-1">
                              {(item.priceLabel || releaseDateLabel) && (
                                <div className="w-full flex items-center justify-between gap-1.5 flex-wrap">
                                  {item.priceLabel && (
                                    <span
                                      className={`sm:hidden inline-block ${tagStyle.bg} border ${tagStyle.border} ${tagStyle.text} px-1.5 py-0.5 rounded-md font-editorial font-bold tabular-nums text-[10.5px] leading-none whitespace-nowrap`}
                                    >
                                      {item.priceLabel}
                                    </span>
                                  )}
                                  {releaseDateLabel && (
                                    <span
                                      className={`inline-flex items-center gap-1 text-[10.5px] sm:text-[11px] font-semibold tabular-nums leading-tight ${
                                        isWinter ? 'text-[#4B7066]' : 'text-[#7A7065]'
                                      }`}
                                    >
                                      <Calendar className="w-3 h-3 shrink-0 opacity-75" />
                                      <span>Sorti le {releaseDateLabel}</span>
                                    </span>
                                  )}
                                </div>
                              )}
                              <h3
                                className={`w-full font-editorial text-[13px] sm:text-[17px] font-bold transition-colors leading-snug line-clamp-2 min-w-0 ${
                                  isWinter
                                    ? 'text-[#21463A] group-hover:text-[#B82E3D]'
                                    : 'text-[#1E1B18] group-hover:text-[#C83E4D]'
                                }`}
                              >
                                {item.name}
                              </h3>
                            </div>
                          );
                        })()}

                        {(() => {
                          const linkedSlug = resolveInternalProductSlug(item.productUrl);
                          const backingProd = (shopProducts || []).find(
                            (p) =>
                              p.id === item.id ||
                              (linkedSlug &&
                                (p.slug === linkedSlug || p.id === linkedSlug))
                          );
                          if (!backingProd || storeFlashSales.length === 0) return null;
                          const { pricing, hasVariablePrices } = resolveProductCardPricing(
                            backingProd,
                            { flashSales: storeFlashSales, nowMs: flashNowMs }
                          );
                          const activeFs =
                            pricing.promoSource === 'flash_sale' && pricing.flashSale
                              ? pricing.flashSale
                              : undefined;
                          const upcomingFs =
                            !pricing.hasPromo && !pricing.isNewActive
                              ? findUpcomingFlashSaleForProduct(
                                  backingProd,
                                  storeFlashSales,
                                  flashNowMs
                                )
                              : undefined;
                          if (!activeFs && !upcomingFs) return null;
                          return (
                            <div className="mt-2">
                              <ProductCardFlashNotice
                                sale={(activeFs || upcomingFs)!}
                                mode={activeFs ? 'active' : 'upcoming'}
                                nowMs={flashNowMs}
                                currency={storeSettings?.currency || 'EUR'}
                                normalPriceCents={pricing.normalPriceCents}
                                hasVariablePrices={hasVariablePrices}
                              />
                            </div>
                          );
                        })()}
                      </div>
                    </div>

                    <div className="pt-1.5">
                      <span
                        className={`w-full py-1.5 px-2.5 sm:py-2 sm:px-3.5 text-white text-[11px] sm:text-[13px] font-bold rounded-lg sm:rounded-xl transition-colors inline-flex items-center justify-center gap-1 min-h-[30px] sm:min-h-[38px] shadow-2xs ${
                          isNoelTheme
                            ? 'bg-[#C62839] group-hover:bg-[#9E1E2C]'
                            : isWinter
                            ? 'bg-[#21463A] group-hover:bg-[#B82E3D]'
                            : 'bg-[#1E1B18] group-hover:bg-[#C83E4D]'
                        }`}
                      >
                        <span className="truncate sm:hidden">
                          {item.ctaLabel &&
                          !item.ctaLabel.toLowerCase().includes('fiche')
                            ? item.ctaLabel
                            : 'Voir le produit'}
                        </span>
                        <span className="truncate hidden sm:inline">
                          {item.ctaLabel || 'Voir la fiche produit'}
                        </span>
                        <ChevronRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                      </span>
                    </div>
                  </div>
                  </div>
                </a>
              );
            })}
          </div>
        )}

        {(blockData.noveltiesCtaLabel || isDirectEditing) && (
          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            {isDirectEditing ? (
              <>
                <div
                  className={`px-3.5 py-2 bg-white border text-xs font-semibold rounded-xl shadow-2xs inline-flex items-center gap-1.5 min-h-[38px] ${
                    isWinter ? 'border-[#C9D8D3] text-[#21463A]' : 'border-[#D6CEC2] text-[#1E1B18]'
                  }`}
                >
                  <DirectText
                    value={blockData.noveltiesCtaLabel || ''}
                    editing
                    onChange={(val) => updateBlock(secId, (p) => ({ ...p, noveltiesCtaLabel: val }))}
                    as="span"
                    placeholder="Voir toutes les nouveautés…"
                    className="text-xs font-semibold"
                  />
                </div>
                <DirectLinkPopoverButton
                  url={blockData.noveltiesCtaUrl || '#boutique/collections-actuelles'}
                  onChangeUrl={(u) => updateBlock(secId, (p) => ({ ...p, noveltiesCtaUrl: u }))}
                  label="Lien bouton nouveautés"
                />
              </>
            ) : (
              <a
                {...getShopLinkProps(
                  blockData.noveltiesCtaUrl,
                  '#boutique/collections-actuelles'
                )}
                className={`px-3.5 py-2 bg-white hover:bg-[#FAF7F2] border text-xs font-semibold rounded-xl shadow-2xs transition-colors inline-flex items-center gap-1.5 min-h-[38px] ${
                  isWinter
                    ? 'border-[#C9D8D3] text-[#21463A] hover:text-[#B82E3D]'
                    : 'border-[#D6CEC2] text-[#1E1B18] hover:text-[#C83E4D]'
                }`}
              >
                <span>{blockData.noveltiesCtaLabel}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        )}
      </section>
    );
  };

  const renderPillarsSection = (secId: string, blockData: Record<string, any>) => (
    <section
      className={`rounded-[24px] border overflow-hidden shadow-sm px-4 py-5 sm:px-8 sm:py-6 relative ${
        isWinter
          ? 'bg-gradient-to-b from-white via-[#FBFDFC] to-[#F6FAF8] border-[#D4E0DC]'
          : 'bg-gradient-to-b from-white to-[#FDF9F5] border-[#E5DDD0]'
      }`}
    >
      {isWinter && (
        <HollySprigCorner className="absolute top-2.5 right-2.5 opacity-80" />
      )}

      <div className="text-center mb-5">
        <DirectText
          value={blockData.pillarsTitle || 'Pourquoi commander chez Sticky & Kawaii ?'}
          editing={isDirectEditing}
          onChange={(val) => updateBlock(secId, (p) => ({ ...p, pillarsTitle: val }))}
          as="h2"
          placeholder="Titre de la section"
          inputClassName="text-center"
          className={`font-editorial text-xl sm:text-2xl font-bold leading-tight text-balance ${
            isWinter ? 'text-[#21463A]' : 'text-[#1E1B18]'
          }`}
        />
      </div>

      <div
        className={`grid grid-cols-2 md:grid-cols-3 gap-x-3 gap-y-5 md:gap-0 md:divide-x ${
          isWinter ? 'md:divide-[#D9E5E1]' : 'md:divide-[#EAE0D5]'
        }`}
      >
        {(blockData.pillars || []).map((pillar: any, idx: number, arr: any[]) => (
          <article
            key={idx}
            className={`flex flex-col items-center text-center md:px-6 space-y-2 ${
              arr.length % 2 === 1 && idx === arr.length - 1
                ? 'col-span-2 md:col-span-1 max-w-[260px] mx-auto md:max-w-none'
                : ''
            }`}
          >
            <PillarStampArt index={idx} isWinter={isWinter} />
            <div className="space-y-1 w-full">
              <DirectText
                value={pillar.title || ''}
                editing={isDirectEditing}
                onChange={(val) =>
                  updateBlock(secId, (p) => ({
                    ...p,
                    pillars: (p.pillars || []).map((item: any, i: number) =>
                      i === idx ? { ...item, title: val } : item
                    ),
                  }))
                }
                as="h3"
                placeholder="Titre du point fort"
                inputClassName="text-center"
                className={`font-editorial text-sm sm:text-base font-bold leading-snug ${
                  isWinter ? 'text-[#21463A]' : 'text-[#6E3B63]'
                }`}
              />
              <DirectText
                value={isDirectEditing ? (pillar.description || '') : tutoieLegacyHomeText(pillar.description)}
                editing={isDirectEditing}
                onChange={(val) =>
                  updateBlock(secId, (p) => ({
                    ...p,
                    pillars: (p.pillars || []).map((item: any, i: number) =>
                      i === idx ? { ...item, description: val } : item
                    ),
                  }))
                }
                as="p"
                multiline
                placeholder="Description courte…"
                inputClassName="text-center"
                className="text-xs sm:text-sm text-[#5C534A] leading-relaxed"
              />
            </div>
          </article>
        ))}
      </div>
    </section>
  );

  const getUniverseCardStyle = (themeColor?: HomeUniverseCard['themeColor']) => {
    if (themeColor === 'pine') {
      return {
        btnClass: 'bg-[#215847] hover:bg-[#173F33]',
        mobileIconClass: 'text-[#FBE192]',
        desktopIconBoxClass:
          'bg-[#EEF6F3] border border-[#CBE0D8] text-[#215847]',
        popupEyebrowClass: 'text-[#215847]',
        bannerKind: 'poste' as const,
        icon: 'mail' as const,
        mobileIcon: 'gift' as const,
      };
    }
    if (themeColor === 'violet') {
      return {
        btnClass: 'bg-[#532989] hover:bg-[#3E1D68]',
        mobileIconClass: 'text-[#FBE192]',
        desktopIconBoxClass:
          'bg-[#F4EFFB] border border-[#DDD0F2] text-[#532989]',
        popupEyebrowClass: 'text-[#532989]',
        bannerKind: 'games' as const,
        icon: 'games' as const,
        mobileIcon: 'games' as const,
      };
    }
    return {
      btnClass: 'bg-[#B82E3D] hover:bg-[#992330]',
      mobileIconClass: 'text-[#FDF3DF]',
      desktopIconBoxClass:
        'bg-[#FDF2F4] border border-[#F3D2D8] text-[#B82E3D]',
      popupEyebrowClass: 'text-[#B82E3D]',
      bannerKind: 'mailclub' as const,
      icon: 'sparkles' as const,
      mobileIcon: 'mail' as const,
    };
  };

  const triggerUniverseCardAction = (card: HomeUniverseCard) => {
    if (card.action === 'poste') {
      onSwitchToPostOffice();
    } else if (card.action === 'games') {
      onSwitchToGames();
    } else if (card.action === 'advent' && onSwitchToAdvent) {
      onSwitchToAdvent();
    } else {
      onSwitchToMailClub();
    }
  };

  const renderUniversesSection = (secId: string, blockData: Record<string, any>) => {
    const cards: HomeUniverseCard[] =
      Array.isArray(blockData.universeCards) &&
      blockData.universeCards.length > 0
        ? blockData.universeCards
        : DEFAULT_HOME_SETTINGS.universeCards || [];

    const updateCard = (idx: number, patch: Partial<HomeUniverseCard>) => {
      updateBlock(secId, (prev) => {
        const list =
          Array.isArray(prev.universeCards) && prev.universeCards.length > 0
            ? prev.universeCards
            : cards;
        return {
          ...prev,
          universeCards: list.map((c: HomeUniverseCard, i: number) =>
            i === idx ? { ...c, ...patch } : c
          ),
        };
      });
    };

    const mobileGridClass =
      cards.length === 1
        ? 'grid-cols-1 max-w-xs mx-auto'
        : cards.length === 2
        ? 'grid-cols-2'
        : 'grid-cols-3';

    const desktopGridClass =
      cards.length === 1
        ? 'md:grid-cols-1 max-w-md mx-auto'
        : cards.length === 2
        ? 'md:grid-cols-2'
        : 'md:grid-cols-3';

    return (
      <section
        className={`rounded-[24px] border px-5 py-5 sm:px-7 sm:py-6 shadow-xs space-y-4 ${
          isWinter
            ? 'bg-gradient-to-b from-white via-[#FBFDFC] to-[#F6FAF8] border-[#D4E0DC]'
            : 'bg-white border-[#E5DDD0]'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div className="w-full space-y-0.5">
            <DirectText
              value={
                isDirectEditing
                  ? blockData.spacesTitle || 'Prolonge la magie en ligne'
                  : tutoieLegacyHomeText(blockData.spacesTitle) || 'Prolonge la magie en ligne'
              }
              editing={isDirectEditing}
              onChange={(val) => updateBlock(secId, (p) => ({ ...p, spacesTitle: val }))}
              as="h2"
              placeholder="Titre des univers"
              className={`font-editorial text-xl sm:text-2xl font-bold leading-tight ${
                isWinter ? 'text-[#21463A]' : 'text-[#1E1B18]'
              }`}
            />
            {(blockData.spacesSubtitle || isDirectEditing) && (
              <DirectText
                value={
                  isDirectEditing
                    ? blockData.spacesSubtitle || ''
                    : tutoieLegacyHomeText(blockData.spacesSubtitle)
                }
                editing={isDirectEditing}
                onChange={(val) => updateBlock(secId, (p) => ({ ...p, spacesSubtitle: val }))}
                as="p"
                multiline
                placeholder="Sous-titre des univers…"
                className="text-sm text-[#5C534A]"
              />
            )}
          </div>
        </div>

        {/* Mobile (< md): compact buttons opening configurable detail popup */}
        <div className={`${isDirectEditing ? 'hidden' : 'grid md:hidden'} ${mobileGridClass} gap-2`}>
          {cards.map((card, idx) => {
            const st = getUniverseCardStyle(card.themeColor);
            return (
              <button
                key={card.id || idx}
                type="button"
                onClick={() => setActiveUniversePopup(card)}
                className={`group w-full px-2 py-2.5 ${st.btnClass} text-white rounded-2xl shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col items-center justify-center gap-1.5 text-center min-h-[56px]`}
              >
                <span className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  {st.mobileIcon === 'gift' ? (
                    <Gift className={`w-4 h-4 ${st.mobileIconClass}`} />
                  ) : st.mobileIcon === 'games' ? (
                    <Gamepad2 className={`w-4 h-4 ${st.mobileIconClass}`} />
                  ) : (
                    <Mail className={`w-4 h-4 ${st.mobileIconClass}`} />
                  )}
                </span>
                <span className="font-editorial text-[11px] font-bold leading-tight text-balance">
                  {card.title}
                </span>
              </button>
            );
          })}
        </div>

        {/* Tablet & Desktop (md+) & always shown in Direct Edit Mode: full configurable cards */}
        <div className={`${isDirectEditing ? 'grid grid-cols-1' : 'hidden md:grid'} ${desktopGridClass} gap-4 lg:gap-5 items-stretch`}>
          {cards.map((card, idx) => {
            const st = getUniverseCardStyle(card.themeColor);
            const isBlogCard =
              /blog/i.test(String(card.title || '')) ||
              /blog/i.test(String(card.customUrl || ''));
            const showCardRibbon = isDraftWorkspace || isBlogCard;
            return (
              <article
                key={card.id || idx}
                className={`bg-white border rounded-2xl overflow-hidden flex flex-col justify-between shadow-2xs ${
                  showCardRibbon
                    ? isNoelTheme
                      ? 'border-2 border-[#C99A3B]/60'
                      : siteTheme === 'hiver'
                      ? 'border-[#BFD6E8]'
                      : 'border-[#DACAEF]'
                    : isWinter
                    ? 'border-[#D4E0DC]'
                    : 'border-[#E5DDD0]'
                }`}
              >
                {showCardRibbon && <CandyCaneRibbonTrim className="shrink-0" />}
                <div className="p-4 lg:p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <span
                      className={`w-10 h-10 rounded-xl ${st.desktopIconBoxClass} flex items-center justify-center`}
                    >
                      {st.icon === 'mail' ? (
                        <Mail className="w-4 h-4" />
                      ) : st.icon === 'games' ? (
                        <Gamepad2 className="w-4 h-4" />
                      ) : (
                        <Sparkles className="w-4 h-4" />
                      )}
                    </span>
                    <DirectText
                      value={card.title || ''}
                      editing={isDirectEditing}
                      onChange={(val) => updateCard(idx, { title: val })}
                      as="h3"
                      placeholder="Nom de la carte"
                      className="font-editorial text-base lg:text-lg font-bold text-[#1E1B18] leading-snug"
                    />
                    {(card.description || isDirectEditing) && (
                      <DirectText
                        value={card.description || ''}
                        editing={isDirectEditing}
                        onChange={(val) => updateCard(idx, { description: val })}
                        as="p"
                        multiline
                        placeholder="Courte description…"
                        className="text-[13px] lg:text-sm text-[#5C534A] leading-relaxed"
                      />
                    )}
                  </div>

                  {isDirectEditing ? (
                    <div className="space-y-2">
                      <div
                        className={`w-full py-2 px-3 ${st.btnClass} text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-1.5 min-h-[40px]`}
                      >
                        <DirectText
                          value={card.ctaLabel || 'Découvrir'}
                          editing
                          onChange={(val) => updateCard(idx, { ctaLabel: val })}
                          as="span"
                          placeholder="Découvrir"
                          inputClassName="!text-white !bg-white/15 !border-white/50 text-center"
                          className="text-sm font-semibold text-white"
                        />
                      </div>
                      {card.action === 'url' && (
                        <DirectLinkPopoverButton
                          url={card.customUrl || ''}
                          onChangeUrl={(u) => updateCard(idx, { customUrl: u })}
                          label="Lien de la carte"
                        />
                      )}
                    </div>
                  ) : card.action === 'url' ? (
                    <a
                      {...getShopLinkProps(card.customUrl, '#boutique')}
                      className={`w-full py-2.5 px-3 lg:px-4 ${st.btnClass} text-white text-sm font-semibold rounded-xl transition-colors inline-flex items-center justify-center gap-1.5 min-h-[40px]`}
                    >
                      <span>{card.ctaLabel || 'Découvrir'}</span>
                      <ChevronRight className="w-4 h-4 shrink-0" />
                    </a>
                  ) : card.action === 'games' ? (
                    <a
                      href="/jeux"
                      onClick={(e) => {
                        e.preventDefault();
                        triggerUniverseCardAction(card);
                      }}
                      className={`w-full py-2.5 px-3 lg:px-4 ${st.btnClass} text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 min-h-[40px]`}
                    >
                      <span>{card.ctaLabel || 'Découvrir'}</span>
                      <ChevronRight className="w-4 h-4 shrink-0" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => triggerUniverseCardAction(card)}
                      className={`w-full py-2.5 px-3 lg:px-4 ${st.btnClass} text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 min-h-[40px]`}
                    >
                      <span>{card.ctaLabel || 'Découvrir'}</span>
                      <ChevronRight className="w-4 h-4 shrink-0" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>
    );
  };

  const renderClubFormulasSection = (
    secId: string,
    blockData: Record<string, any>
  ) => {
    const baseMailClub = mailClubSettings || DEFAULT_MAIL_CLUB_SETTINGS;
    const sourceFormulas =
      isDirectEditing && draftMailClubFormulas
        ? draftMailClubFormulas
        : baseMailClub.formulas || [];
    const blockFormulas: MailClubFormula[] = Array.isArray(blockData.clubFormulas)
      ? blockData.clubFormulas
      : [];
    const effectiveMailClub: MailClubPageSettings = {
      ...baseMailClub,
      formulas: sourceFormulas.map((f, idx) => {
        const blockF = blockFormulas[idx];
        const hasMailClubImg = Boolean(f.imageUrl && f.imageUrl.trim());
        const hasBlockImg = Boolean(blockF?.imageUrl && blockF.imageUrl.trim());
        if (!hasMailClubImg && hasBlockImg && !f.noPopupImage) {
          return { ...f, imageUrl: blockF.imageUrl };
        }
        return f;
      }),
    };

    const hasHeader =
      isDirectEditing ||
      Boolean(
        blockData.clubFormulasEyebrow ||
          blockData.clubFormulasTitle ||
          blockData.clubFormulasSubtitle ||
          blockData.clubFormulasCtaLabel
      );

    return (
      <section
        className={`relative rounded-3xl sm:rounded-[28px] overflow-hidden scroll-mt-8 ${
          isNoelTheme
            ? 'bg-gradient-to-b from-[#FCF6EC] via-[#FFFDF9] to-[#F3F8F5] border-2 border-[#C99A3B]/60 shadow-[0_14px_34px_rgba(33,70,58,0.10)]'
            : isWinter
            ? 'bg-gradient-to-b from-[#F4F9F7] via-[#FFFFFF] to-[#EDF4F0] border border-[#D4E0DC] shadow-sm'
            : 'bg-gradient-to-b from-[#FCF7F1] to-[#F7EFE6] border border-[#E5DDD0] shadow-sm'
        }`}
      >
        {isNoelTheme && <ChaletAwningStrip />}
        {isNoelTheme && (
          <>
            <HollySprigCorner className="top-12 sm:top-14 right-3 sm:right-5 opacity-95 z-10" />
            <HollySprigCorner className="bottom-2.5 left-3 opacity-75 -scale-x-100 z-10" />
          </>
        )}

        <div className="px-3 py-4 sm:px-7 sm:py-7 lg:px-9 lg:py-8 space-y-5 sm:space-y-6 relative z-10">
          {hasHeader && (
            <div className="space-y-1.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pr-8 sm:pr-10">
                <div className="min-w-0 space-y-0.5 flex-1">
                  {(blockData.clubFormulasEyebrow || isDirectEditing) && (
                    <DirectText
                      value={blockData.clubFormulasEyebrow || ''}
                      editing={isDirectEditing}
                      onChange={(val) =>
                        updateBlock(secId, (p) => ({ ...p, clubFormulasEyebrow: val }))
                      }
                      as="p"
                      placeholder="Sur-titre des formules…"
                      className={`text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.07em] ${
                        isNoelTheme
                          ? 'text-[#B82E3D]'
                          : isWinter
                          ? 'text-[#21463A]'
                          : 'text-[#B5354B]'
                      }`}
                    />
                  )}
                  {(blockData.clubFormulasTitle || isDirectEditing) && (
                    <DirectText
                      value={blockData.clubFormulasTitle || ''}
                      editing={isDirectEditing}
                      onChange={(val) =>
                        updateBlock(secId, (p) => ({ ...p, clubFormulasTitle: val }))
                      }
                      as="h2"
                      placeholder="Titre de la section…"
                      className={`font-editorial text-2xl sm:text-[28px] font-bold leading-tight ${
                        isNoelTheme
                          ? 'text-[#1D3B31]'
                          : isWinter
                          ? 'text-[#21463A]'
                          : 'text-[#1E1B18]'
                      }`}
                    />
                  )}
                </div>

                {(blockData.clubFormulasCtaLabel || isDirectEditing) && (
                  <div className="shrink-0">
                    {isDirectEditing ? (
                      <div
                        className={`px-4 py-2 text-[13px] font-bold rounded-full shadow-2xs inline-flex items-center gap-1.5 min-h-[38px] ${
                          isNoelTheme
                            ? 'bg-[#B82E3D] text-[#FAF6EE] border border-[#F3D27A]/60 shadow-sm'
                            : isWinter
                            ? 'bg-white border border-[#C9D8D3] text-[#21463A]'
                            : 'bg-white border border-[#D6CEC2] text-[#1E1B18]'
                        }`}
                      >
                        <DirectText
                          value={blockData.clubFormulasCtaLabel || ''}
                          editing
                          onChange={(val) =>
                            updateBlock(secId, (p) => ({ ...p, clubFormulasCtaLabel: val }))
                          }
                          as="span"
                          placeholder="Bouton…"
                          inputClassName={isNoelTheme ? '!text-white !bg-white/15 !border-white/50' : ''}
                          className="text-[13px] font-bold"
                        />
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={onSwitchToMailClub}
                        className={`px-4 py-2 text-[13px] font-bold rounded-full shadow-2xs transition-colors inline-flex items-center gap-1.5 min-h-[38px] cursor-pointer ${
                          isNoelTheme
                            ? 'bg-[#B82E3D] hover:bg-[#9E2431] text-[#FAF6EE] border border-[#F3D27A]/60 shadow-sm'
                            : isWinter
                            ? 'bg-white hover:bg-[#FAF7F2] border border-[#C9D8D3] text-[#21463A] hover:text-[#B82E3D]'
                            : 'bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] text-[#1E1B18] hover:text-[#C83E4D]'
                        }`}
                      >
                        <span>{blockData.clubFormulasCtaLabel}</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {(blockData.clubFormulasSubtitle || isDirectEditing) && (
                <DirectText
                  value={blockData.clubFormulasSubtitle || ''}
                  editing={isDirectEditing}
                  onChange={(val) =>
                    updateBlock(secId, (p) => ({ ...p, clubFormulasSubtitle: val }))
                  }
                  as="p"
                  multiline
                  placeholder="Sous-titre de présentation…"
                  className="w-full text-sm text-[#5C534A] leading-relaxed"
                />
              )}
            </div>
          )}

          <div className="space-y-4">
            <MailClubFormulasGrid
              mailClubSettings={effectiveMailClub}
              storeSettings={storeSettings}
              isAdmin={isAdmin}
              editMode={isDirectEditing}
              onPatchFormula={
                isDirectEditing
                  ? (formulaId, formulaIndex, patch) => {
                      setMailClubFormulasDirty(true);
                      setDraftMailClubFormulas((prev) => {
                        const list = prev || (baseMailClub.formulas || []);
                        return list.map((f, i) =>
                          f.id === formulaId || i === formulaIndex ? { ...f, ...patch } : f
                        );
                      });
                    }
                  : undefined
              }
              onUpdateFormulaImage={
                onSaveMailClubSettings
                  ? async (formulaId, formulaIndex, nextImageUrl) => {
                      const nextFormulas = (baseMailClub.formulas || []).map((f, i) =>
                        f.id === formulaId || i === formulaIndex
                          ? {
                              ...f,
                              imageUrl: nextImageUrl,
                              hideImage: !nextImageUrl,
                              noPopupImage: !nextImageUrl,
                              thumbnailCrop: nextImageUrl ? f.thumbnailCrop : undefined,
                            }
                          : f
                      );
                      await onSaveMailClubSettings({
                        ...baseMailClub,
                        formulas: nextFormulas,
                        updatedAt: Date.now(),
                      });
                    }
                  : undefined
              }
              onUpdateFormulaCrop={
                onSaveMailClubSettings
                  ? async (formulaId, formulaIndex, nextCrop) => {
                      const nextFormulas = (baseMailClub.formulas || []).map((f, i) =>
                        f.id === formulaId || i === formulaIndex
                          ? { ...f, thumbnailCrop: nextCrop }
                          : f
                      );
                      await onSaveMailClubSettings({
                        ...baseMailClub,
                        formulas: nextFormulas,
                        updatedAt: Date.now(),
                      });
                    }
                  : undefined
              }
              onSubscribeFormula={onSubscribeFormula}
            />

            {!isDirectEditing && (
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onSwitchToMailClub}
                  className="w-full sm:w-auto px-6 py-3 rounded-full bg-[#21463A] hover:bg-[#19352C] text-white text-xs sm:text-sm font-bold shadow-sm transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Voir le contenu détaillé et les anciennes éditions</span>
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </button>

                {publicEditionsData?.currentEdition &&
                  (publicEditionsData.currentEdition.availabilityVoyageur.canPurchase ||
                    publicEditionsData.currentEdition.availabilityResident.canPurchase) && (
                    <button
                      type="button"
                      onClick={() => {
                        if (typeof window !== 'undefined') {
                          window.history.pushState({}, '', '/mailclub#edition-du-mois');
                        }
                        onSwitchToMailClub();
                        setTimeout(() => {
                          document
                            .getElementById('edition-du-mois')
                            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }, 200);
                      }}
                      className="w-full sm:w-auto px-5 py-2.5 rounded-full bg-white hover:bg-[#FAF6EE] border border-[#21463A]/35 text-xs font-bold text-[#21463A] hover:text-[#B82E3D] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>
                        L’édition de{' '}
                        {formatEditionMonthLabel(
                          publicEditionsData.currentEdition.monthKey,
                          false
                        )}{' '}
                        à l’unité
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  )}
              </div>
            )}
          </div>
        </div>
      </section>
    );
  };

  const renderPublicSection = (secId: string, compactInPair: boolean = false) => {
    const resolved = resolveBlockTypeAndData(secId, activeData);
    if (!resolved) return null;
    const blockData = resolved.customBlock || activeData;

    switch (resolved.type) {
      case 'vitrine':
        return renderVitrineSection(secId, blockData);
      case 'advent':
        return renderAdventSection(blockData, compactInPair);
      case 'gift_finder':
        return renderGiftFinderSection(compactInPair);
      case 'interactive_adventure': {
        const advCfg: HomeInteractiveAdventureConfig =
          resolved.customBlock?.interactiveAdventureConfig ||
          normalizeAdventureConfig(secId);
        return (
          <HomeInteractiveAdventureSection
            secId={secId}
            config={advCfg}
            shopProducts={shopProducts || []}
            storeSettings={storeSettings}
            currency={storeSettings?.currency || 'EUR'}
            nowMs={nowMs}
            isAdmin={isAdmin}
            isDraftWorkspace={isDraftWorkspace}
            editMode={isDirectEditing}
            onUpdateConfigDirect={
              isDirectEditing
                ? (updater) =>
                    updateBlock(secId, (prev) => ({
                      ...prev,
                      interactiveAdventureConfig: updater(
                        prev.interactiveAdventureConfig ||
                          normalizeAdventureConfig(secId)
                      ),
                    }))
                : undefined
            }
            onQuickSaveConfig={async (nextCfg) => {
              const list = Array.isArray(settings.customBlocks)
                ? settings.customBlocks
                : [];
              const exists = list.some((b) => b.id === secId);
              const nextBlocks: HomeCustomBlock[] = exists
                ? list.map((b) =>
                    b.id === secId
                      ? {
                          ...b,
                          type: 'interactive_adventure',
                          interactiveAdventureConfig: nextCfg,
                        }
                      : b
                  )
                : [
                    ...list,
                    {
                      id: secId,
                      type: 'interactive_adventure',
                      adminLabel:
                        nextCfg.title?.trim() ||
                        SECTION_META.interactive_adventure.label,
                      interactiveAdventureConfig: nextCfg,
                    },
                  ];
              const nextSettings = buildCleanedPayload({
                ...settings,
                customBlocks: nextBlocks,
              });
              const res = await onSaveSettings(nextSettings);
              if (!res || res.cloudSaved !== false) {
                showToast('L’Aventure interactive a été enregistrée !', 'success');
              }
            }}
            onAddBoxToCart={onAddBoxToCart}
            onOpenCart={onOpenCart}
          />
        );
      }
      case 'novelties':
        return renderNoveltiesSection(secId, blockData);
      case 'club_formulas':
        return renderClubFormulasSection(secId, blockData);
      case 'hero':
        return renderHeroSection(secId, blockData);
      case 'pillars':
        return renderPillarsSection(secId, blockData);
      case 'community_wall': {
        const wallData = resolved.customBlock || DEFAULT_COMMUNITY_WALL_BLOCK;
        return (
          <Suspense fallback={null}>
            <HomeCommunityWallSection
              eyebrow={
                wallData.communityWallEyebrow ??
                DEFAULT_COMMUNITY_WALL_BLOCK.communityWallEyebrow
              }
              title={
                wallData.communityWallTitle ??
                DEFAULT_COMMUNITY_WALL_BLOCK.communityWallTitle
              }
              subtitle={
                wallData.communityWallSubtitle ??
                DEFAULT_COMMUNITY_WALL_BLOCK.communityWallSubtitle
              }
              autoScroll={wallData.communityWallAutoScroll !== false}
              speed={wallData.communityWallSpeed || 'normal'}
              items={
                Array.isArray(wallData.communityWallItems) &&
                wallData.communityWallItems.length > 0
                  ? wallData.communityWallItems
                  : DEFAULT_COMMUNITY_WALL_BLOCK.communityWallItems || []
              }
              isWinter={isWinter}
              isAdmin={isAdmin}
              editMode={isDirectEditing}
              onUpdateField={(field, val) =>
                updateBlock(secId, (p) => ({ ...p, [field]: val }))
              }
              onEditSection={() => startEditing(secId)}
            />
          </Suspense>
        );
      }
      case 'universes':
        return renderUniversesSection(secId, blockData);
      default:
        return null;
    }
  };

  // =========================================================================
  // PARAMETERIZED ADMIN EDITORS (WORK FOR BOTH ORIGINAL & DUPLICATED BLOCKS)
  // =========================================================================

  const renderVitrineEditor = (secId: string) => {
    const b = getBlockFields(secId, draft);
    const products: HomeFeaturedProduct[] = b.products || [];

    const addVitrineProduct = () => {
      if (products.length >= 12) return;
      const colorRotation: HomeTagColor[] = ['emerald', 'rose', 'teal', 'amber'];
      const nextColor = colorRotation[products.length % colorRotation.length];
      updateBlock(secId, (prev) => ({
        ...prev,
        products: [
          ...(prev.products || []),
          {
            id: `prod-${Date.now()}`,
            name: 'Nouvelle création',
            subtitle: 'Courte description gourmande',
            priceLabel: '12,00 €',
            imageUrl: DEFAULT_HOME_IMAGES.product1,
            productUrl: '#boutique',
            tagColor: nextColor,
            elevated: false,
          },
        ],
      }));
    };

    const removeVitrineProduct = (index: number) => {
      if (products.length <= 1) return;
      updateBlock(secId, (prev) => ({
        ...prev,
        products: (prev.products || []).filter((_: any, i: number) => i !== index),
      }));
    };

    const moveVitrineProduct = (index: number, dir: -1 | 1) => {
      const target = index + dir;
      if (target < 0 || target >= products.length) return;
      updateBlock(secId, (prev) => {
        const next = [...(prev.products || [])];
        [next[index], next[target]] = [next[target], next[index]];
        return { ...prev, products: next };
      });
    };

    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#37322D] mb-1">
              Sur-titre de la vitrine
            </label>
            <input
              type="text"
              value={b.vitrineEyebrow || ''}
              onChange={(e) =>
                updateBlock(secId, (p) => ({
                  ...p,
                  vitrineEyebrow: e.target.value,
                }))
              }
              className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#37322D] mb-1">
              Titre principal de la vitrine
            </label>
            <input
              type="text"
              value={b.vitrineTitle || ''}
              onChange={(e) =>
                updateBlock(secId, (p) => ({
                  ...p,
                  vitrineTitle: e.target.value,
                }))
              }
              className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm font-semibold text-[#1E1B18]"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-[#37322D] mb-1">
              Sous-titre
            </label>
            <input
              type="text"
              value={b.vitrineSubtitle || ''}
              onChange={(e) =>
                updateBlock(secId, (p) => ({
                  ...p,
                  vitrineSubtitle: e.target.value,
                }))
              }
              className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#37322D] mb-1">
              Bouton « Voir toute la boutique »
            </label>
            <input
              type="text"
              value={b.shopAllLabel || ''}
              onChange={(e) =>
                updateBlock(secId, (p) => ({
                  ...p,
                  shopAllLabel: e.target.value,
                }))
              }
              className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#37322D] mb-1">
              Lien du bouton boutique (ouvre en parent)
            </label>
            <input
              type="url"
              value={b.shopAllUrl || ''}
              onChange={(e) =>
                updateBlock(secId, (p) => ({
                  ...p,
                  shopAllUrl: e.target.value,
                }))
              }
              placeholder="#boutique"
              className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-postal-mono text-[#1E1B18]"
            />
          </div>
          <div className="md:col-span-2 flex flex-wrap gap-5">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#37322D] cursor-pointer">
              <input
                type="checkbox"
                checked={b.showGarland !== false}
                onChange={(e) =>
                  updateBlock(secId, (p) => ({
                    ...p,
                    showGarland: e.target.checked,
                  }))
                }
                className="w-4 h-4 rounded accent-[#C83E4D]"
              />
              <span>Afficher la guirlande décorative sous l’auvent rayé</span>
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#37322D] cursor-pointer">
              <input
                type="checkbox"
                checked={draft.enablePriceTagSwing !== false}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    enablePriceTagSwing: e.target.checked,
                  }))
                }
                className="w-4 h-4 rounded accent-[#C83E4D]"
              />
              <span>Effet de balancier sur les étiquettes prix</span>
            </label>
          </div>
        </div>

        <div className="space-y-4 pt-3 border-t border-[#E5DDD0]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-[#1E1B18] flex items-center gap-1.5">
                <Tag className="w-4 h-4 text-[#C83E4D]" />
                <span>Produits phares sur les étagères ({products.length})</span>
              </h4>
              <p className="text-xs text-[#6E655B]">
                Chaque fiche s’ouvrira automatiquement en <strong>_parent</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={addVitrineProduct}
              disabled={products.length >= 12}
              className="px-3.5 py-2 bg-[#C83E4D] hover:bg-[#A9313F] disabled:opacity-40 text-white text-xs font-semibold rounded-xl cursor-pointer inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Ajouter un produit</span>
            </button>
          </div>

          <div className="space-y-4">
            {products.map((product, idx) => (
              <div
                key={product.id || idx}
                className="p-4 sm:p-5 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E5DDD0]">
                  <span className="text-xs font-bold text-[#C83E4D]">
                    Produit #{idx + 1} · {product.name || 'Sans nom'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveVitrineProduct(idx, -1)}
                      className="p-1.5 bg-white hover:bg-stone-100 disabled:opacity-30 border border-[#D6CEC2] rounded-lg text-[#37322D] cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === products.length - 1}
                      onClick={() => moveVitrineProduct(idx, 1)}
                      className="p-1.5 bg-white hover:bg-stone-100 disabled:opacity-30 border border-[#D6CEC2] rounded-lg text-[#37322D] cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    {products.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeVitrineProduct(idx)}
                        className="p-1.5 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg text-[#C83E4D] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                  <div className="lg:col-span-4 space-y-2">
                    <div className="aspect-square w-full max-w-[180px] rounded-xl overflow-hidden border border-[#D6CEC2] bg-white">
                      {!product.hideImage && product.imageUrl ? (
                        <img
                          src={product.imageUrl}
                          alt={product.name}
                          referrerPolicy="no-referrer"
                          style={getThumbnailCropStyle(product.thumbnailCrop)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <GiftCardIllustration />
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <label className="px-3 py-1.5 bg-[#1E1B18] hover:bg-[#C83E4D] text-white text-[11px] font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1.5">
                        <ImagePlus className="w-3.5 h-3.5" />
                        <span>Photo</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleUploadProductImage(secId, idx, e)}
                          className="sr-only"
                        />
                      </label>
                      {!product.hideImage && product.imageUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setCropModalState({
                              imageUrl: product.imageUrl || '',
                              title: product.name || 'Coup de cœur',
                              aspectClassName: 'aspect-square',
                              aspectLabel: 'Miniature carrée 1:1 (Coup de cœur)',
                              initialCrop: product.thumbnailCrop,
                              onSaveCrop: (nextCrop) =>
                                applyVitrineProductCrop(secId, idx, nextCrop, false),
                            })
                          }
                          className="px-2.5 py-1.5 bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] text-[#21463A] text-[11px] font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1"
                        >
                          <Crop className="w-3 h-3" />
                          <span>Recadrer</span>
                        </button>
                      )}
                      {product.imageUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            updateBlock(secId, (p) => ({
                              ...p,
                              products: (p.products || []).map(
                                (item: HomeFeaturedProduct, i: number) =>
                                  i === idx
                                    ? { ...item, imageUrl: '', hideImage: false }
                                    : item
                              ),
                            }))
                          }
                          className="px-2.5 py-1.5 bg-white hover:bg-rose-50 border border-[#D6CEC2] text-[#C83E4D] text-[11px] font-semibold rounded-lg cursor-pointer"
                        >
                          Visuel carte-cadeau
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                        Nom du produit *
                      </label>
                      <input
                        type="text"
                        value={product.name}
                        onChange={(e) =>
                          updateBlock(secId, (p) => ({
                            ...p,
                            products: (p.products || []).map(
                              (item: HomeFeaturedProduct, i: number) =>
                                i === idx ? { ...item, name: e.target.value } : item
                            ),
                          }))
                        }
                        className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                        Prix affiché sur l’étiquette *
                      </label>
                      <input
                        type="text"
                        value={product.priceLabel}
                        onChange={(e) =>
                          updateBlock(secId, (p) => ({
                            ...p,
                            products: (p.products || []).map(
                              (item: HomeFeaturedProduct, i: number) =>
                                i === idx
                                  ? { ...item, priceLabel: e.target.value }
                                  : item
                            ),
                          }))
                        }
                        className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs font-bold text-[#C83E4D]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                        Petite description sous le nom
                      </label>
                      <input
                        type="text"
                        value={product.subtitle}
                        onChange={(e) =>
                          updateBlock(secId, (p) => ({
                            ...p,
                            products: (p.products || []).map(
                              (item: HomeFeaturedProduct, i: number) =>
                                i === idx
                                  ? { ...item, subtitle: e.target.value }
                                  : item
                            ),
                          }))
                        }
                        className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                        Lien vers la fiche produit (_parent) *
                      </label>
                      <input
                        type="url"
                        value={product.productUrl}
                        onChange={(e) =>
                          updateBlock(secId, (p) => ({
                            ...p,
                            products: (p.products || []).map(
                              (item: HomeFeaturedProduct, i: number) =>
                                i === idx
                                  ? { ...item, productUrl: e.target.value }
                                  : item
                            ),
                          }))
                        }
                        className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs font-postal-mono text-[#1E1B18]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                        Couleur de l’étiquette prix
                      </label>
                      <select
                        value={product.tagColor || 'emerald'}
                        onChange={(e) =>
                          updateBlock(secId, (p) => ({
                            ...p,
                            products: (p.products || []).map(
                              (item: HomeFeaturedProduct, i: number) =>
                                i === idx
                                  ? {
                                      ...item,
                                      tagColor: e.target.value as HomeTagColor,
                                    }
                                  : item
                            ),
                          }))
                        }
                        className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18]"
                      >
                        {Object.entries(TAG_COLOR_STYLES).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-end pb-1.5">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#37322D] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(product.elevated)}
                          onChange={(e) =>
                            updateBlock(secId, (p) => ({
                              ...p,
                              products: (p.products || []).map(
                                (item: HomeFeaturedProduct, i: number) =>
                                  i === idx
                                    ? { ...item, elevated: e.target.checked }
                                    : item
                              ),
                            }))
                          }
                          className="w-4 h-4 rounded accent-[#C83E4D]"
                        />
                        <span>Étagère surélevée (mise en avant)</span>
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  const renderNoveltiesEditor = (secId: string) => {
    const b = getBlockFields(secId, draft);
    const maxItems = Math.max(
      1,
      Math.min(12, Number(b.noveltiesMaxItems || 4))
    );
    const autoPreviewList = buildAutoShopNovelties(
      maxItems,
      b.noveltiesProducts || []
    );
    const hasLiveShopCatalog =
      (shopProducts || []).filter((p) => p && p.status === 'active' && !p.isGiftCard)
        .length > 0;

    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#37322D] mb-1">
              Sur-titre du bloc
            </label>
            <input
              type="text"
              value={b.noveltiesEyebrow || ''}
              onChange={(e) =>
                updateBlock(secId, (p) => ({
                  ...p,
                  noveltiesEyebrow: e.target.value,
                }))
              }
              className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#37322D] mb-1">
              Titre du bloc
            </label>
            <input
              type="text"
              value={b.noveltiesTitle || ''}
              onChange={(e) =>
                updateBlock(secId, (p) => ({
                  ...p,
                  noveltiesTitle: e.target.value,
                }))
              }
              className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm font-semibold text-[#1E1B18]"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-[#37322D] mb-1">
              Sous-titre d’accroche
            </label>
            <input
              type="text"
              value={b.noveltiesSubtitle || ''}
              onChange={(e) =>
                updateBlock(secId, (p) => ({
                  ...p,
                  noveltiesSubtitle: e.target.value,
                }))
              }
              className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#37322D] mb-1">
              Texte du bouton « Voir tout » (optionnel)
            </label>
            <input
              type="text"
              value={b.noveltiesCtaLabel || ''}
              onChange={(e) =>
                updateBlock(secId, (p) => ({
                  ...p,
                  noveltiesCtaLabel: e.target.value,
                }))
              }
              className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#37322D] mb-1">
              Lien du bouton « Voir tout »
            </label>
            <input
              type="text"
              value={b.noveltiesCtaUrl || ''}
              onChange={(e) =>
                updateBlock(secId, (p) => ({
                  ...p,
                  noveltiesCtaUrl: e.target.value,
                }))
              }
              className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-postal-mono text-[#1E1B18]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#37322D] mb-1">
              Colonnes sur ordinateur
            </label>
            <select
              value={b.noveltiesColumns || 4}
              onChange={(e) =>
                updateBlock(secId, (p) => ({
                  ...p,
                  noveltiesColumns: Number(e.target.value) as 2 | 3 | 4,
                }))
              }
              className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18]"
            >
              <option value={2}>2 colonnes (Grandes cartes)</option>
              <option value={3}>3 colonnes</option>
              <option value={4}>4 colonnes sur ordinateur (Recommandé)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#37322D] mb-1">
              Nombre de nouveautés affichées automatiquement
            </label>
            <select
              value={maxItems}
              onChange={(e) =>
                updateBlock(secId, (p) => ({
                  ...p,
                  noveltiesMaxItems: Number(e.target.value),
                }))
              }
              className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18]"
            >
              <option value={2}>2 produits</option>
              <option value={3}>3 produits</option>
              <option value={4}>4 produits (Recommandé)</option>
              <option value={6}>6 produits</option>
              <option value={8}>8 produits</option>
            </select>
          </div>
          <div className="md:col-span-2 flex items-center pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#37322D] cursor-pointer">
              <input
                type="checkbox"
                checked={draft.enablePriceTagSwing !== false}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    enablePriceTagSwing: e.target.checked,
                  }))
                }
                className="w-4 h-4 rounded accent-[#C83E4D]"
              />
              <span>Activer le balancier sur les étiquettes prix</span>
            </label>
          </div>
        </div>

        <div className="space-y-4 pt-3 border-t border-[#E5DDD0]">
          <div className="p-4 sm:p-5 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1 max-w-2xl">
              <h4 className="text-sm font-bold text-[#1E1B18] flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#C83E4D]" />
                <span>Synchronisation automatique avec la boutique en ligne</span>
              </h4>
              <p className="text-xs text-[#5C534A] leading-relaxed">
                Ce bloc récupère automatiquement tes {maxItems} dernières nouveautés actives en
                ligne (badge Nouveauté, collections actuelles et derniers ajouts). Chaque carte
                ouvre directement sa fiche produit en boutique.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (onOpenShopBV) {
                  onOpenShopBV();
                } else if (typeof (window as any).__onOpenShop === 'function') {
                  (window as any).__onOpenShop('collections_actuelles');
                }
              }}
              className="px-3.5 py-2 bg-[#1E1B18] hover:bg-[#C83E4D] text-white text-xs font-semibold rounded-xl cursor-pointer inline-flex items-center gap-1.5 transition-colors shrink-0"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Gérer les produits</span>
            </button>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-[#6E655B]">
              <span className="font-semibold text-[#37322D]">
                Aperçu automatique ({autoPreviewList.length} produit{autoPreviewList.length > 1 ? 's' : ''})
              </span>
              <span>
                {hasLiveShopCatalog
                  ? 'Synchronisé avec le catalogue actif'
                  : 'Catalogue vide : affichage de secours'}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {autoPreviewList.map((item, idx) => (
                <div
                  key={item.id || idx}
                  className="bg-white border border-[#E5DDD0] rounded-xl p-2.5 flex flex-col gap-2"
                >
                  {item.imageUrl && !item.hideImage ? (
                    <div className="group/img relative aspect-square w-full rounded-lg overflow-hidden bg-[#FAF7F2] border border-[#EEE7DC]">
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        style={getThumbnailCropStyle(item.thumbnailCrop, { x: 50, y: 25 })}
                        className="w-full h-full object-cover"
                      />
                      {(() => {
                        const backingShopProd = (shopProducts || []).find(
                          (p) => p.id === item.id && !p.isGiftCard
                        );
                        return (
                          <div className="absolute bottom-1.5 right-1.5 flex items-center gap-1 opacity-0 group-hover/img:opacity-100 focus-within:opacity-100 transition-opacity duration-150">
                            {backingShopProd && onSaveShopProduct && (
                              <button
                                type="button"
                                onClick={() => setQuickEditProduct(backingShopProd)}
                                className="w-7 h-7 rounded-md bg-white/95 hover:bg-emerald-50 border border-[#D6CEC2] hover:border-emerald-300 text-[#21463A] hover:text-[#14533D] inline-flex items-center justify-center shadow-xs cursor-pointer transition-colors"
                                title="Modifier ce produit"
                                aria-label="Modifier ce produit"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setCropModalState({
                                  imageUrl: item.imageUrl || '',
                                  title: item.name,
                                  aspectClassName: 'aspect-square',
                                  aspectLabel: 'Miniature carrée 1:1 (Boutique & Nouveautés)',
                                  initialCrop: item.thumbnailCrop,
                                  defaultFallbackPosition: { x: 50, y: 25 },
                                  onSaveCrop: (nextCrop) =>
                                    applyNoveltyProductCrop(secId, item, idx, nextCrop, true),
                                })
                              }
                              className="w-7 h-7 rounded-md bg-white/95 hover:bg-white border border-[#D6CEC2] text-[#21463A] hover:text-[#B82E3D] inline-flex items-center justify-center shadow-xs cursor-pointer transition-colors"
                              title="Recadrer la miniature"
                              aria-label="Recadrer la miniature"
                            >
                              <Crop className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })()}
                    </div>
                  ) : (
                    <div className="aspect-square w-full rounded-lg bg-[#FAF7F2] border border-dashed border-[#D6CEC2] flex items-center justify-center text-[10px] text-[#6E655B]">
                      Sans image
                    </div>
                  )}
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-semibold text-[#1E1B18] truncate">
                      {item.name}
                    </div>
                    <div className="text-[11px] font-bold text-[#C83E4D]">
                      {item.priceLabel}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderHeroEditor = (secId: string) => {
    const b = getBlockFields(secId, draft);
    const secondaryAction = b.heroSecondaryCtaAction || 'mailclub';

    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-3">
          <div>
            <label className="block text-xs font-semibold text-[#37322D] mb-1">
              Titre principal
            </label>
            <input
              type="text"
              value={b.heroTitle || ''}
              onChange={(e) =>
                updateBlock(secId, (p) => ({ ...p, heroTitle: e.target.value }))
              }
              className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm font-semibold text-[#1E1B18]"
            />
          </div>
          <div>
            <Suspense fallback={null}>
              <RichTextEditor
                label="Texte de présentation (paragraphes, gras, souligné, listes)"
                value={b.heroSubtitle || ''}
                onChange={(val) =>
                  updateBlock(secId, (p) => ({
                    ...p,
                    heroSubtitle: val,
                  }))
                }
                rows={5}
                placeholder="Rédige ou colle ton texte ici... Deux retours à la ligne créent un paragraphe. Utilise la barre d'outils pour le gras (**), le souligné (<u>), l'italique (*) ou les listes !"
              />
            </Suspense>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#37322D] mb-1">
                Texte du bouton principal (noir)
              </label>
              <input
                type="text"
                value={b.heroPrimaryCtaLabel || ''}
                onChange={(e) =>
                  updateBlock(secId, (p) => ({
                    ...p,
                    heroPrimaryCtaLabel: e.target.value,
                  }))
                }
                placeholder="Laisser vide pour masquer"
                className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#37322D] mb-1">
                Lien du bouton principal (_parent)
              </label>
              <input
                type="url"
                value={b.heroPrimaryCtaUrl ?? b.shopAllUrl ?? ''}
                onChange={(e) =>
                  updateBlock(secId, (p) => ({
                    ...p,
                    heroPrimaryCtaUrl: e.target.value,
                  }))
                }
                placeholder="#boutique"
                className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-postal-mono text-[#1E1B18]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#37322D] mb-1">
                Action du 2ᵉ bouton
              </label>
              <select
                value={secondaryAction}
                onChange={(e) =>
                  updateBlock(secId, (p) => ({
                    ...p,
                    heroSecondaryCtaAction: e.target.value,
                  }))
                }
                className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18]"
              >
                <option value="mailclub">Ouvrir Le Mail Club</option>
                <option value="poste">Ouvrir le Bureau de Poste</option>
                <option value="games">Ouvrir le Salon des Jeux</option>
                <option value="advent">Ouvrir le Calendrier de l’Avent</option>
                <option value="url">Lien boutique personnalisé (_parent)</option>
                <option value="none">Masquer ce bouton</option>
              </select>
            </div>
            {secondaryAction !== 'none' && (
              <div>
                <label className="block text-xs font-semibold text-[#37322D] mb-1">
                  Texte du 2ᵉ bouton
                </label>
                <input
                  type="text"
                  value={b.heroSecondaryCtaLabel ?? 'Rejoindre Le Mail Club'}
                  onChange={(e) =>
                    updateBlock(secId, (p) => ({
                      ...p,
                      heroSecondaryCtaLabel: e.target.value,
                    }))
                  }
                  className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18]"
                />
              </div>
            )}
            {secondaryAction === 'url' && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#37322D] mb-1">
                  Lien du 2ᵉ bouton (_parent)
                </label>
                <input
                  type="url"
                  value={b.heroSecondaryCtaUrl || ''}
                  onChange={(e) =>
                    updateBlock(secId, (p) => ({
                      ...p,
                      heroSecondaryCtaUrl: e.target.value,
                    }))
                  }
                  placeholder="https://stickyandkawaii.eu/..."
                  className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-postal-mono text-[#1E1B18]"
                />
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <label className="block text-xs font-semibold text-[#37322D]">
              Photo du bloc
            </label>
            <select
              value={b.heroImagePosition || 'right'}
              onChange={(e) =>
                updateBlock(secId, (p) => ({
                  ...p,
                  heroImagePosition: e.target.value as 'right' | 'left',
                }))
              }
              className="px-2.5 py-1 bg-[#FAF7F2] border border-[#D6CEC2] rounded-lg text-[11px] font-semibold text-[#1E1B18]"
            >
              <option value="right">Photo à droite</option>
              <option value="left">Photo à gauche</option>
            </select>
          </div>

          {b.hideHeroImage ? (
            <div className="h-44 rounded-xl border border-dashed border-[#D6CEC2] bg-[#FAF7F2] flex flex-col items-center justify-center p-4 text-center space-y-2">
              <EyeOff className="w-6 h-6 text-[#A8A29E]" />
              <p className="text-xs font-semibold text-[#37322D]">
                Image masquée
              </p>
              <p className="text-[11px] text-[#6E655B]">
                Le texte s’affiche automatiquement sur toute la largeur.
              </p>
            </div>
          ) : (
            <div className="h-44 rounded-xl overflow-hidden border border-[#E5DDD0] bg-[#FAF7F2]">
              <img
                src={b.heroImageUrl || DEFAULT_HOME_IMAGES.hero}
                alt="Aperçu bloc"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <label className="px-3 py-1.5 bg-[#1E1B18] hover:bg-[#C83E4D] text-white text-xs font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1.5">
              <ImagePlus className="w-3.5 h-3.5" />
              <span>Importer une photo</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleUploadHeroImage(secId, e)}
                className="sr-only"
              />
            </label>
            <button
              type="button"
              onClick={() =>
                updateBlock(secId, (p) => ({
                  ...p,
                  hideHeroImage: !p.hideHeroImage,
                }))
              }
              className="px-3 py-1.5 bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] text-[#37322D] text-xs font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1.5"
            >
              {b.hideHeroImage ? (
                <>
                  <Eye className="w-3.5 h-3.5" />
                  <span>Réafficher l’image</span>
                </>
              ) : (
                <>
                  <Trash2 className="w-3.5 h-3.5 text-[#C83E4D]" />
                  <span>Supprimer l’image</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderPillarsEditor = (secId: string) => {
    const b = getBlockFields(secId, draft);
    return (
      <div className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-[#37322D] mb-1">
            Titre de la section
          </label>
          <input
            type="text"
            value={b.pillarsTitle || ''}
            onChange={(e) =>
              updateBlock(secId, (p) => ({ ...p, pillarsTitle: e.target.value }))
            }
            className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm font-semibold text-[#1E1B18]"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(b.pillars || []).map((pillar: any, idx: number) => (
            <div
              key={idx}
              className="p-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl space-y-2.5"
            >
              <input
                type="text"
                value={pillar.title}
                onChange={(e) =>
                  updateBlock(secId, (p) => ({
                    ...p,
                    pillars: (p.pillars || []).map((item: any, i: number) =>
                      i === idx ? { ...item, title: e.target.value } : item
                    ),
                  }))
                }
                className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-lg text-xs font-semibold text-[#1E1B18]"
              />
              <textarea
                rows={3}
                value={pillar.description}
                onChange={(e) =>
                  updateBlock(secId, (p) => ({
                    ...p,
                    pillars: (p.pillars || []).map((item: any, i: number) =>
                      i === idx
                        ? { ...item, description: e.target.value }
                        : item
                    ),
                  }))
                }
                className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-lg text-xs text-[#5C534A]"
              />
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderAdventEditor = (secId: string) => {
    const b = getBlockFields(secId, draft);
    const currentMode: 'auto' | 'post_christmas' | 'christmas_advent' =
      b.adventCalendarMode === 'post_christmas' || b.adventCalendarMode === 'christmas_advent'
        ? b.adventCalendarMode
        : 'auto';
    const postXmasShown = shouldShowPostChristmasCalendar(
      b,
      isDraftWorkspace,
      nowMs,
      extractPostChristmasConfig(draft.customBlocks)
    );
    const modeSelector = (
      <div className="p-3.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl space-y-2">
        <label className="block text-xs font-semibold text-[#37322D]">
          Calendrier affiché dans ce bloc
        </label>
        <div className="flex flex-wrap gap-2">
          {[
            {
              id: 'auto' as const,
              label: 'Auto (Avent 1–24 déc., puis Les quinze cachets à partir du 25 déc.)',
            },
            {
              id: 'post_christmas' as const,
              label: 'Les quinze cachets de Valbrume (26 déc.–9 janv.)',
            },
            {
              id: 'christmas_advent' as const,
              label: 'Calendrier de l’Avent (boules 1 à 24)',
            },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() =>
                updateBlock(secId, (p) => ({ ...p, adventCalendarMode: opt.id }))
              }
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                currentMode === opt.id
                  ? 'bg-[#21463A] border-[#21463A] text-white'
                  : 'bg-white border-[#D6CEC2] text-[#37322D] hover:border-[#21463A]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    );

    if (postXmasShown) {
      return (
        <div className="space-y-3">
          {modeSelector}
          <div className="p-4 bg-[#EEF6F3] border border-[#D4E0DC] rounded-xl space-y-2 text-xs text-[#21463A]">
            <p className="font-bold">
              Les quinze cachets de Valbrume (du 26 décembre au 9 janvier)
            </p>
            <p className="text-[#4E463E] leading-relaxed">
              Tu peux modifier l’en-tête, le registre et chacune des 15 enveloppes directement sur la carte du calendrier (boutons « En-tête », « Registre & JSON » ou l’icône crayon sur chaque enveloppe).
            </p>
          </div>
        </div>
      );
    }
    return (
      <div className="space-y-4">
        {modeSelector}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#37322D] mb-1">
              Badge en haut de la carte (rouge)
            </label>
            <input
              type="text"
              value={
                b.adventBlockBadge !== undefined
                  ? tutoieLegacyHomeText(b.adventBlockBadge)
                  : 'CALENDRIER DE L’AVENT'
              }
              onChange={(e) =>
                updateBlock(secId, (p) => ({
                  ...p,
                  adventBlockBadge: e.target.value,
                }))
              }
              className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#37322D] mb-1">
              Ordre des boules sur le sapin
            </label>
            <div className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#21463A]">
              Boules 1 à 23 mélangées sur le sapin · le 24 reste dans l’étoile en haut
            </div>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-[#37322D] mb-1">
              Message d’invitation sur la carte rouge
            </label>
            <input
              type="text"
              value={
                b.adventBlockTitle !== undefined
                  ? tutoieLegacyHomeText(b.adventBlockTitle)
                  : 'C’est le calendrier de l’Avent ! Ouvre la boule du jour sur le sapin pour découvrir ta surprise.'
              }
              onChange={(e) =>
                updateBlock(secId, (p) => ({
                  ...p,
                  adventBlockTitle: e.target.value,
                }))
              }
              className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm font-semibold text-[#1E1B18]"
            />
          </div>
        </div>

        {onSwitchToAdvent && (
          <div className="p-3.5 bg-[#F4F8F6] border border-[#D4E0DC] rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#21463A] font-medium flex items-center gap-1.5">
              <Calendar className="w-4 h-4 shrink-0" />
              <span>
                Les surprises des 24 cases et les dates se configurent dans la sous-app Calendrier de l’Avent.
              </span>
            </span>
            <button
              type="button"
              onClick={onSwitchToAdvent}
              className="px-3 py-1.5 bg-[#21463A] hover:bg-[#19372D] text-white font-semibold rounded-lg cursor-pointer"
            >
              Configurer les 24 cases
            </button>
          </div>
        )}
      </div>
    );
  };

  const renderClubFormulasEditor = (secId: string) => {
    const b = getBlockFields(secId, draft);
    const defaultList = defaultClubFormulasBlock.clubFormulas || [];
    const formulas: MailClubFormula[] =
      Array.isArray(b.clubFormulas) && b.clubFormulas.length > 0
        ? b.clubFormulas
        : defaultList;

    const updateFormulaItem = (
      index: number,
      patch: Partial<MailClubFormula>
    ) => {
      updateBlock(secId, (prev) => {
        const list =
          Array.isArray(prev.clubFormulas) && prev.clubFormulas.length > 0
            ? prev.clubFormulas
            : defaultList;
        return {
          ...prev,
          clubFormulas: list.map((f: MailClubFormula, i: number) =>
            i === index ? { ...f, ...patch } : f
          ),
        };
      });
    };

    const addFormulaItem = () => {
      if (formulas.length >= 4) return;
      updateBlock(secId, (prev) => {
        const list =
          Array.isArray(prev.clubFormulas) && prev.clubFormulas.length > 0
            ? prev.clubFormulas
            : defaultList;
        const nextTheme = list.length % 2 === 0 ? 'crimson' : 'pine';
        return {
          ...prev,
          clubFormulas: [
            ...list,
            {
              id: `club-formula-${Date.now()}`,
              colorTheme: nextTheme,
              giftTagLabel: 'À offrir ou à s’offrir',
              badge: `0${list.length + 1} · NOUVELLE FORMULE`,
              name: 'Nouvelle formule du club',
              description:
                'Décris en une ou deux phrases ce que contient cette formule mensuelle.',
              imageUrl:
                nextTheme === 'crimson'
                  ? DEFAULT_MAIL_CLUB_IMAGES.formula1
                  : DEFAULT_MAIL_CLUB_IMAGES.formula2,
              subscriptionBadge: 'ABONNEMENT',
              priceLabel: '14,90 € / mois',
              billingNote: 'Un nouveau courrier chaque mois',
              ctaLabel: "Je m'abonne",
              ctaUrl: 'https://www.patreon.com/c/Stickyandkawaii62',
              oneShotBadge: 'SANS ABONNEMENT',
              oneShotOptions: [{ label: 'À l’unité', price: '14,90 €' }],
              oneShotNote: '',
              oneShotCtaLabel: 'Je choisis',
              oneShotCtaUrl: '#boutique',
              contents: [],
              highlighted: false,
              hideImage: false,
            },
          ],
        };
      });
    };

    const removeFormulaItem = (index: number) => {
      if (formulas.length <= 1) return;
      updateBlock(secId, (prev) => {
        const list =
          Array.isArray(prev.clubFormulas) && prev.clubFormulas.length > 0
            ? prev.clubFormulas
            : defaultList;
        return {
          ...prev,
          clubFormulas: list.filter((_: MailClubFormula, i: number) => i !== index),
        };
      });
    };

    const syncFromMailClubPage = () => {
      updateBlock(secId, (prev) => ({
        ...prev,
        clubFormulas: inheritedClubFormulas.map((f, idx) =>
          cloneClubFormulaItem(f, idx)
        ),
      }));
      showToast('Formules importées depuis ta page Mail Club !');
    };

    return (
      <div className="space-y-5">
        <div className="p-3.5 bg-[#F4F8F6] border border-[#D4E0DC] rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-[#21463A] font-medium">
            Personnalise chaque carte (couleurs, bandeau cadeau, offre abonnement et achat sans abonnement).
          </span>
          <button
            type="button"
            onClick={syncFromMailClubPage}
            className="px-3 py-1.5 bg-[#21463A] hover:bg-[#19372D] text-white font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Importer depuis la page Mail Club</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#37322D] mb-1">
              Sur-titre section (optionnel)
            </label>
            <input
              type="text"
              value={b.clubFormulasEyebrow || ''}
              onChange={(e) =>
                updateBlock(secId, (p) => ({
                  ...p,
                  clubFormulasEyebrow: e.target.value,
                }))
              }
              className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#37322D] mb-1">
              Bouton vers la page Mail Club (laisser vide pour masquer)
            </label>
            <input
              type="text"
              value={b.clubFormulasCtaLabel ?? 'Découvrir tout le Mail Club'}
              onChange={(e) =>
                updateBlock(secId, (p) => ({
                  ...p,
                  clubFormulasCtaLabel: e.target.value,
                }))
              }
              className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#37322D] mb-1">
              Titre de la section (laisser vide pour masquer)
            </label>
            <input
              type="text"
              value={b.clubFormulasTitle ?? 'Les deux formules du club du mois'}
              onChange={(e) =>
                updateBlock(secId, (p) => ({
                  ...p,
                  clubFormulasTitle: e.target.value,
                }))
              }
              className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm font-semibold text-[#1E1B18]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#37322D] mb-1">
              Sous-titre (optionnel)
            </label>
            <input
              type="text"
              value={b.clubFormulasSubtitle || ''}
              onChange={(e) =>
                updateBlock(secId, (p) => ({
                  ...p,
                  clubFormulasSubtitle: e.target.value,
                }))
              }
              className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EFEAE1]">
          <span className="text-xs font-bold text-[#1E1B18]">
            Cartes formules ({formulas.length})
          </span>
          {formulas.length < 4 && (
            <button
              type="button"
              onClick={addFormulaItem}
              className="px-3 py-1.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] text-xs font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Ajouter une formule</span>
            </button>
          )}
        </div>

        <div className="space-y-4">
          {formulas.map((formula, idx) => {
            const defaultImg =
              idx % 2 === 0
                ? DEFAULT_MAIL_CLUB_IMAGES.formula1
                : DEFAULT_MAIL_CLUB_IMAGES.formula2;
            const previewSrc = formula.imageUrl || defaultImg;
            const activeTheme: 'crimson' | 'pine' =
              formula.colorTheme || (idx % 2 === 0 ? 'crimson' : 'pine');
            const fallbackOneShotOptions =
              idx % 2 === 0
                ? [{ label: 'À l’unité', price: '12,00 €' }]
                : [{ label: 'À l’unité', price: '16,00 €' }];
            const oneShotList = Array.isArray(formula.oneShotOptions)
              ? formula.oneShotOptions
              : fallbackOneShotOptions;

            return (
              <div
                key={formula.id || idx}
                className="p-4 sm:p-5 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#1E1B18]">
                    Carte #{idx + 1} · {formula.name || 'Sans nom'}
                  </span>
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="inline-flex items-center gap-1.5 text-xs">
                      <span className="font-semibold text-[#5C534A]">
                        Couleur :
                      </span>
                      <select
                        value={activeTheme}
                        onChange={(e) =>
                          updateFormulaItem(idx, {
                            colorTheme: e.target.value as 'crimson' | 'pine',
                          })
                        }
                        className="px-2.5 py-1 bg-white border border-[#D6CEC2] rounded-lg text-xs font-semibold text-[#1E1B18]"
                      >
                        <option value="crimson">Framboise / Noël rose</option>
                        <option value="pine">Vert sapin</option>
                      </select>
                    </div>
                    {formulas.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeFormulaItem(idx)}
                        className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-[#C83E4D] border border-rose-200 rounded-lg text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Retirer</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                  <div className="lg:col-span-4 space-y-2.5">
                    {!formula.hideImage && previewSrc && (
                      <div className="aspect-[16/10] w-full max-w-[240px] rounded-xl overflow-hidden border border-[#D6CEC2] bg-white">
                        <img
                          src={previewSrc}
                          alt={formula.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] text-xs font-semibold rounded-lg cursor-pointer">
                        <ImagePlus className="w-3.5 h-3.5 text-[#C83E4D]" />
                        <span>Importer une photo</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) =>
                            handleUploadClubFormulaImage(secId, idx, e)
                          }
                          className="hidden"
                        />
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#5C534A] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(formula.hideImage)}
                          onChange={(e) =>
                            updateFormulaItem(idx, {
                              hideImage: e.target.checked,
                            })
                          }
                          className="w-3.5 h-3.5 rounded accent-[#C83E4D]"
                        />
                        <span>Masquer photo</span>
                      </label>
                    </div>
                    <input
                      type="url"
                      placeholder="ou URL de l’image..."
                      value={formula.imageUrl || ''}
                      onChange={(e) =>
                        updateFormulaItem(idx, { imageUrl: e.target.value })
                      }
                      className="w-full px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-lg text-[11px] font-postal-mono text-[#1E1B18]"
                    />
                    <div>
                      <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                        Étiquette suspendue (vide = masquée)
                      </label>
                      <input
                        type="text"
                        value={
                          formula.giftTagLabel !== undefined
                            ? formula.giftTagLabel
                            : 'À offrir ou à s’offrir'
                        }
                        onChange={(e) =>
                          updateFormulaItem(idx, {
                            giftTagLabel: e.target.value,
                          })
                        }
                        className="w-full px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-lg text-xs text-[#1E1B18]"
                      />
                    </div>
                  </div>

                  <div className="lg:col-span-8 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                          Sur-titre / numéro
                        </label>
                        <input
                          type="text"
                          value={formula.badge || ''}
                          onChange={(e) =>
                            updateFormulaItem(idx, { badge: e.target.value })
                          }
                          className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                          Nom de la formule *
                        </label>
                        <input
                          type="text"
                          value={formula.name}
                          onChange={(e) =>
                            updateFormulaItem(idx, { name: e.target.value })
                          }
                          className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18]"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                          Description courte
                        </label>
                        <textarea
                          rows={2}
                          value={formula.description}
                          onChange={(e) =>
                            updateFormulaItem(idx, {
                              description: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {/* Left editor sub-box: Abonnement */}
                      <div className="p-3.5 bg-white border border-[#E5DDD0] rounded-xl space-y-2.5">
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#B5354B]">
                          Encadré 1 · Abonnement
                        </p>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                            Badge haut
                          </label>
                          <input
                            type="text"
                            value={
                              formula.subscriptionBadge !== undefined
                                ? formula.subscriptionBadge
                                : 'ABONNEMENT'
                            }
                            onChange={(e) =>
                              updateFormulaItem(idx, {
                                subscriptionBadge: e.target.value,
                              })
                            }
                            className="w-full px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-lg text-xs text-[#1E1B18]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                            Prix mensuel (ex: 11,90 € / mois)
                          </label>
                          <input
                            type="text"
                            value={formula.priceLabel}
                            onChange={(e) =>
                              updateFormulaItem(idx, {
                                priceLabel: e.target.value,
                              })
                            }
                            className="w-full px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-lg text-xs font-bold text-[#B5354B]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                            Texte sous le prix
                          </label>
                          <input
                            type="text"
                            value={formula.billingNote || ''}
                            onChange={(e) =>
                              updateFormulaItem(idx, {
                                billingNote: e.target.value,
                              })
                            }
                            className="w-full px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-lg text-xs text-[#1E1B18]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                            Texte bouton abonnement
                          </label>
                          <input
                            type="text"
                            value={formula.ctaLabel}
                            onChange={(e) =>
                              updateFormulaItem(idx, {
                                ctaLabel: e.target.value,
                              })
                            }
                            className="w-full px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-lg text-xs font-semibold text-[#1E1B18]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                            Mode d’abonnement
                          </label>
                          <select
                            value={formula.billingMode || 'sumup_recurring'}
                            onChange={(e) =>
                              updateFormulaItem(idx, {
                                billingMode: e.target.value as 'sumup_recurring' | 'external',
                              })
                            }
                            className="w-full px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-lg text-xs font-semibold text-[#1E1B18]"
                          >
                            <option value="sumup_recurring">Paiement mensuel SumUp sur le site</option>
                            <option value="external">Lien externe (Patreon, etc.)</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                            Lien abonnement (si mode externe)
                          </label>
                          <input
                            type="url"
                            value={formula.ctaUrl}
                            onChange={(e) =>
                              updateFormulaItem(idx, {
                                ctaUrl: e.target.value,
                              })
                            }
                            className="w-full px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-lg text-xs font-postal-mono text-[#1E1B18]"
                          />
                        </div>
                      </div>

                      {/* Right editor sub-box: Sans Abonnement */}
                      <div className="p-3.5 bg-white border border-dashed border-[#DFB34C] rounded-xl space-y-2.5">
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#5C464A]">
                          Encadré 2 · Sans abonnement
                        </p>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                            Titre haut
                          </label>
                          <input
                            type="text"
                            value={
                              formula.oneShotBadge !== undefined
                                ? formula.oneShotBadge
                                : 'SANS ABONNEMENT'
                            }
                            onChange={(e) =>
                              updateFormulaItem(idx, {
                                oneShotBadge: e.target.value,
                              })
                            }
                            className="w-full px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-lg text-xs text-[#1E1B18]"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <label className="text-[11px] font-semibold text-[#37322D]">
                              Tarifs ({oneShotList.length})
                            </label>
                            <button
                              type="button"
                              onClick={() =>
                                updateFormulaItem(idx, {
                                  oneShotOptions: [
                                    ...oneShotList,
                                    { label: 'Nouvelle option', price: '0,00 €' },
                                  ],
                                })
                              }
                              className="px-2 py-0.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] text-[10px] font-semibold rounded-md cursor-pointer inline-flex items-center gap-1"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Tarif</span>
                            </button>
                          </div>
                          {oneShotList.map((opt, optIdx) => (
                            <div key={optIdx} className="flex items-center gap-1.5">
                              <input
                                type="text"
                                placeholder="Libellé (ex: À l’unité)"
                                value={opt.label}
                                onChange={(e) =>
                                  updateFormulaItem(idx, {
                                    oneShotOptions: oneShotList.map((o, i) =>
                                      i === optIdx
                                        ? { ...o, label: e.target.value }
                                        : o
                                    ),
                                  })
                                }
                                className="flex-1 min-w-0 px-2.5 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-lg text-xs text-[#1E1B18]"
                              />
                              <input
                                type="text"
                                placeholder="Prix"
                                value={opt.price}
                                onChange={(e) =>
                                  updateFormulaItem(idx, {
                                    oneShotOptions: oneShotList.map((o, i) =>
                                      i === optIdx
                                        ? { ...o, price: e.target.value }
                                        : o
                                    ),
                                  })
                                }
                                className="w-24 px-2.5 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-lg text-xs font-bold text-[#1E1B18]"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  updateFormulaItem(idx, {
                                    oneShotOptions: oneShotList.filter(
                                      (_, i) => i !== optIdx
                                    ),
                                  })
                                }
                                className="p-1 text-[#C83E4D] hover:bg-rose-50 rounded-md cursor-pointer"
                                aria-label="Supprimer ce tarif"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                            Note courte sous les prix (optionnelle)
                          </label>
                          <input
                            type="text"
                            value={
                              formula.oneShotNote !== undefined
                                ? formula.oneShotNote
                                : idx % 2 === 1
                                ? 'L’enquête de décembre seule'
                                : ''
                            }
                            onChange={(e) =>
                              updateFormulaItem(idx, {
                                oneShotNote: e.target.value,
                              })
                            }
                            className="w-full px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-lg text-xs text-[#1E1B18]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                            Texte bouton achat sans abonnement
                          </label>
                          <input
                            type="text"
                            value={
                              formula.oneShotCtaLabel ||
                              (idx % 2 === 0 ? 'Je choisis' : 'Je l’achète')
                            }
                            onChange={(e) =>
                              updateFormulaItem(idx, {
                                oneShotCtaLabel: e.target.value,
                              })
                            }
                            className="w-full px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-lg text-xs font-semibold text-[#1E1B18]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                            Lien achat boutique (URL)
                          </label>
                          <input
                            type="url"
                            value={formula.oneShotCtaUrl || formula.ctaUrl}
                            onChange={(e) =>
                              updateFormulaItem(idx, {
                                oneShotCtaUrl: e.target.value,
                              })
                            }
                            className="w-full px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-lg text-xs font-postal-mono text-[#1E1B18]"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderUniversesEditor = (secId: string) => {
    const b = getBlockFields(secId, draft);
    const cards: HomeUniverseCard[] =
      Array.isArray(b.universeCards) && b.universeCards.length > 0
        ? b.universeCards
        : (DEFAULT_HOME_SETTINGS.universeCards || []).map((c, i) =>
            cloneUniverseCardItem(c, i)
          );

    const updateCards = (nextCards: HomeUniverseCard[]) => {
      updateBlock(secId, (prev) => ({
        ...prev,
        universeCards: nextCards,
      }));
    };

    const updateCardItem = (
      index: number,
      patch: Partial<HomeUniverseCard>
    ) => {
      updateCards(
        cards.map((card, i) => (i === index ? { ...card, ...patch } : card))
      );
    };

    const moveCardItem = (index: number, dir: -1 | 1) => {
      const target = index + dir;
      if (target < 0 || target >= cards.length) return;
      const next = [...cards];
      [next[index], next[target]] = [next[target], next[index]];
      updateCards(next);
    };

    const addCardItem = () => {
      if (cards.length >= 6) return;
      const palette: HomeUniverseCard['themeColor'][] = [
        'crimson',
        'pine',
        'violet',
      ];
      const nextColor = palette[cards.length % palette.length];
      updateCards([
        ...cards,
        {
          id: `univ-${Date.now()}`,
          title: 'Nouvel espace',
          description:
            'Décris cet espace ou ce lien complémentaire à découvrir.',
          ctaLabel: 'Découvrir',
          action: 'url',
          customUrl: 'https://stickyandkawaii.eu',
          themeColor: nextColor,
          popupEyebrow: 'Espace atelier',
        },
      ]);
    };

    const removeCardItem = (index: number) => {
      if (cards.length <= 1) return;
      updateCards(cards.filter((_, i) => i !== index));
    };

    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#37322D] mb-1">
              Titre de la section
            </label>
            <input
              type="text"
              value={b.spacesTitle || ''}
              onChange={(e) =>
                updateBlock(secId, (p) => ({
                  ...p,
                  spacesTitle: e.target.value,
                }))
              }
              className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm font-semibold text-[#1E1B18]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#37322D] mb-1">
              Sous-titre
            </label>
            <input
              type="text"
              value={b.spacesSubtitle || ''}
              onChange={(e) =>
                updateBlock(secId, (p) => ({
                  ...p,
                  spacesSubtitle: e.target.value,
                }))
              }
              className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18]"
            />
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#5C534A]">
              Cartes des espaces ({cards.length}/6)
            </h4>
            {cards.length < 6 && (
              <button
                type="button"
                onClick={addCardItem}
                className="px-3 py-1.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18] cursor-pointer inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5 text-[#C83E4D]" />
                <span>Ajouter un espace</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {cards.map((card, idx) => (
              <div
                key={card.id || idx}
                className="p-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl space-y-3"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#E5DDD0] pb-2">
                  <span className="text-xs font-bold text-[#1E1B18]">
                    Espace n° {idx + 1} · {card.title || 'Sans titre'}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveCardItem(idx, -1)}
                      className="p-1 bg-white border border-stone-200 rounded-lg disabled:opacity-30 cursor-pointer"
                      title="Déplacer avant"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === cards.length - 1}
                      onClick={() => moveCardItem(idx, 1)}
                      className="p-1 bg-white border border-stone-200 rounded-lg disabled:opacity-30 cursor-pointer"
                      title="Déplacer après"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    {cards.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeCardItem(idx)}
                        className="p-1 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[#C83E4D] rounded-lg cursor-pointer"
                        title="Supprimer cet espace"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                      Titre de la carte
                    </label>
                    <input
                      type="text"
                      value={card.title}
                      onChange={(e) =>
                        updateCardItem(idx, { title: e.target.value })
                      }
                      className="w-full px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-lg text-xs font-semibold text-[#1E1B18]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                      Texte du bouton
                    </label>
                    <input
                      type="text"
                      value={card.ctaLabel}
                      onChange={(e) =>
                        updateCardItem(idx, { ctaLabel: e.target.value })
                      }
                      className="w-full px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-lg text-xs font-semibold text-[#1E1B18]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                    Description (carte &amp; popup mobile)
                  </label>
                  <textarea
                    rows={2}
                    value={card.description}
                    onChange={(e) =>
                      updateCardItem(idx, { description: e.target.value })
                    }
                    className="w-full px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-lg text-xs text-[#1E1B18]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                      Destination au clic
                    </label>
                    <select
                      value={card.action}
                      onChange={(e) =>
                        updateCardItem(idx, {
                          action: e.target.value as HomeUniverseCard['action'],
                        })
                      }
                      className="w-full px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-lg text-xs font-semibold text-[#1E1B18]"
                    >
                      <option value="mailclub">Le Mail Club Mensuel</option>
                      <option value="poste">Bureau de Poste Virtuel</option>
                      <option value="games">Salon des Jeux en ligne</option>
                      <option value="advent">Calendrier de l’Avent</option>
                      <option value="url">Lien personnalisé (URL)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                      Sur-titre popup mobile
                    </label>
                    <input
                      type="text"
                      value={card.popupEyebrow || ''}
                      onChange={(e) =>
                        updateCardItem(idx, { popupEyebrow: e.target.value })
                      }
                      placeholder="Ex : Courrier créatif..."
                      className="w-full px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-lg text-xs text-[#1E1B18]"
                    />
                  </div>
                </div>

                {card.action === 'url' && (
                  <div>
                    <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                      Lien URL de destination
                    </label>
                    <input
                      type="url"
                      value={card.customUrl || ''}
                      onChange={(e) =>
                        updateCardItem(idx, { customUrl: e.target.value })
                      }
                      placeholder="https://stickyandkawaii.eu/..."
                      className="w-full px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-lg text-xs font-postal-mono text-[#1E1B18]"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-semibold text-[#37322D] mb-1.5">
                    Couleur de la carte
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    {(
                      [
                        {
                          id: 'crimson',
                          label: 'Rouge framboise',
                          swatch: 'bg-[#B82E3D]',
                        },
                        {
                          id: 'pine',
                          label: 'Vert sapin',
                          swatch: 'bg-[#215847]',
                        },
                        {
                          id: 'violet',
                          label: 'Violet atelier',
                          swatch: 'bg-[#532989]',
                        },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          updateCardItem(idx, { themeColor: opt.id })
                        }
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
                          card.themeColor === opt.id
                            ? 'bg-white border-[#1E1B18] text-[#1E1B18] shadow-2xs ring-1 ring-[#1E1B18]'
                            : 'bg-white/60 border-[#D6CEC2] text-[#5C534A]'
                        }`}
                      >
                        <span
                          className={`w-2.5 h-2.5 rounded-full ${opt.swatch}`}
                        />
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  const visibleActiveOrder = activeOrder.filter(
    (secId) =>
      !isSectionCurrentlyHidden(secId, activeHiddenSet, activeSchedules, nowMs)
  );

  const disabledBlocksForAdminBar = isAdmin
    ? activeOrder
        .filter((secId) =>
          isSectionCurrentlyHidden(
            secId,
            activeHiddenSet,
            activeSchedules,
            nowMs
          )
        )
        .map((secId) => ({
          secId,
          info: resolveBlockTypeAndData(secId, activeData),
          scheduleTs: activeSchedules[secId],
        }))
        .filter((item) => Boolean(item.info))
    : [];

  const currentPickerAmbianceId = editMode ? draftPageAmbianceId : activePageAmbianceId;

  return (
    <ScopedSiteThemeProvider theme={hasScopedPageAmbiance ? effectivePageAmbiance.baseTheme : null}>
    <div
      data-sk-scope-theme={
        hasScopedPageAmbiance
          ? effectivePageAmbiance.isCustom
            ? 'custom'
            : effectivePageAmbiance.baseTheme
          : undefined
      }
      style={scopedCssVars}
      className={`min-h-screen font-postal-sans text-[#1E1B18] flex flex-col overflow-x-clip relative ${
        hasScopedPageAmbiance ? 'sk-ambiance-scope ' : ''
      }${
        siteTheme === 'classique'
          ? 'sk-themed-page-bg bg-[#FAF6FE]'
          : isWinter
          ? 'sk-themed-page-bg bg-gradient-to-b from-[#EDF4F8] via-[#FAF6F4] to-[#F6EFE9]'
          : 'sk-themed-page-bg bg-[#FAF6FE]'
      }`}
    >
      <OfficialShopHeader
        currentUserEmail={currentUserEmail}
        isSubscriber={isSubscriber}
        onOpenHome={() => {
          setEditMode(false);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenMailClub={onSwitchToMailClub}
        onOpenGames={onSwitchToGames}
        onOpenPostOffice={onSwitchToPostOffice}
        onOpenAdvent={onSwitchToAdvent}
        onOpenShopBV={onOpenShopBV}
      />

      {toastMsg && (
        <div
          className={`fixed bottom-5 right-5 z-50 max-w-md px-4 py-3 rounded-xl text-xs font-semibold shadow-lg flex items-center gap-2 animate-fade-in ${
            toastTone === 'warning'
              ? 'bg-amber-950 text-amber-50 border border-amber-400'
              : 'bg-[#1E1B18] text-white'
          }`}
        >
          {toastTone === 'warning' ? (
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toastMsg}</span>
        </div>
      )}

      {/* SOUS-MENU ÉDITORIAL UNIFIÉ (ACCUEIL & BV / BROUILLON PRIVÉ) */}
      <div
        className={`w-full border-b font-postal-sans z-30 ${
          isDraftWorkspace
            ? 'bg-[#FFF9EC] border-[#E7C992]'
            : 'bg-white/95 border-[#D4E0DC]'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-3 lg:py-3.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-x-3 gap-y-2.5 lg:gap-6">
          <div className="min-w-0 flex-1 lg:flex-initial">
            {isDraftWorkspace ? (
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                <span className="inline-flex items-center gap-1.5 font-editorial text-base sm:text-lg font-bold text-[#7A4409]">
                  <Lock className="w-4 h-4 text-[#B46914] shrink-0" />
                  <span>Nouvel accueil · Brouillon privé</span>
                </span>
                <span className="text-xs text-[#7A5928]">
                  Visible uniquement par toi · Indépendant de l’accueil actuel
                </span>
              </div>
            ) : (
              <span className="font-editorial text-base sm:text-lg font-semibold text-[#21463A] truncate block">
                Accueil
              </span>
            )}
          </div>

          <div className="shrink-0 order-2 lg:order-3 flex flex-wrap items-center gap-2">
            {isAdmin && isDraftWorkspace && onSwitchToLiveHome && (
              <button
                type="button"
                onClick={onSwitchToLiveHome}
                className="px-3 py-1.5 bg-white hover:bg-[#FAF3E3] border border-[#DFC799] text-[#5C3A0B] text-xs font-semibold rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                <span>Accueil actuel (public)</span>
              </button>
            )}

            {isAdmin && !editMode && (
              <>
                <DirectEditToggleButton
                  editing={false}
                  onClick={() => startEditing()}
                  label="Modifier la page"
                />
                {isDraftWorkspace && onResetDraftFromLive && (
                  <button
                    type="button"
                    onClick={() => setDraftActionConfirm('reset_from_live')}
                    className="px-3 py-1.5 bg-white hover:bg-[#FAF3E3] border border-[#DFC799] text-[#5C3A0B] text-xs font-semibold rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                    title="Remplacer ce brouillon par une copie fraîche de la page d'accueil actuelle"
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                    <span>Recopier l’actuelle</span>
                  </button>
                )}
                {isDraftWorkspace && onPublishDraftToLive && (
                  <button
                    type="button"
                    onClick={() => setDraftActionConfirm('publish_to_live')}
                    className="px-3 py-1.5 bg-[#21463A] hover:bg-[#17332A] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shadow-2xs"
                    title="Remplacer la page d'accueil publique par ce brouillon"
                  >
                    <UploadCloud className="w-3.5 h-3.5 shrink-0" />
                    <span>Publier en officiel</span>
                  </button>
                )}
              </>
            )}

            {isAdmin && !editMode && (
              <>
                {!isDraftWorkspace && onOpenHomeDraft && (
                  <button
                    type="button"
                    onClick={onOpenHomeDraft}
                    className="px-3 py-1.5 sm:py-2 bg-[#FFF9EC] hover:bg-[#FBF0D9] border border-[#E2C282] text-[#7A4409] text-xs font-semibold rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    title="Ouvrir ton doublon privé pour préparer la nouvelle page d'accueil sans modifier l'actuelle"
                  >
                    <Lock className="w-3.5 h-3.5 text-[#B46914] shrink-0" />
                    <span>Nouvel accueil (Brouillon)</span>
                  </button>
                )}
                <AdminBvButton
                  onClick={() => {
                    if (onOpenShopBV) {
                      onOpenShopBV();
                    } else if (typeof (window as any).__onOpenShopBV === 'function') {
                      (window as any).__onOpenShopBV();
                    } else {
                      navigateToPath('/bv');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                  }}
                />
              </>
            )}

            {isAdmin && editMode && (
              <DirectEditToggleButton
                editing
                onClick={cancelEditing}
                cancelLabel="Quitter l’édition"
              />
            )}
          </div>
        </div>
      </div>

      {isAdmin && editMode && (
        <DirectPageToolbar
          pageLabel={isDraftWorkspace ? 'Nouvel accueil (Brouillon privé)' : 'Page d’accueil'}
          isSaving={isSaving}
          saveLabel={isDraftWorkspace ? 'Enregistrer ce brouillon' : 'Enregistrer et publier'}
          onSave={handleDirectSave}
          onCancel={cancelEditing}
          extraActions={
            <>
              <button
                type="button"
                onClick={() => setAddBlockModalMode('editor')}
                className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-semibold rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 text-[#F3D27A]" />
                <span>Ajouter un bloc</span>
              </button>
              <button
                type="button"
                onClick={() => setShowAmbianceBar((s) => !s)}
                className={`px-3 py-1.5 border text-xs font-semibold rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                  showAmbianceBar
                    ? 'bg-[#C99A3B] text-[#1E1B18] border-[#C99A3B]'
                    : 'bg-white/10 hover:bg-white/20 text-white border-white/20'
                }`}
              >
                <Palette className="w-3.5 h-3.5" />
                <span>Ambiance</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewDraft((p) => !p)}
                className={`px-3 py-1.5 border text-xs font-semibold rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                  previewDraft
                    ? 'bg-[#532989] text-white border-[#8A5EB0]'
                    : 'bg-white/10 hover:bg-white/20 text-white border-white/20'
                }`}
              >
                {previewDraft ? <Edit3 className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{previewDraft ? 'Retour édition' : 'Aperçu visiteur'}</span>
              </button>
            </>
          }
        />
      )}

      {isAdmin && ((isDraftWorkspace && !editMode) || (isDirectEditing && showAmbianceBar)) && (
        <div className="w-full bg-white/95 border-b border-[#E5DDD0] z-30">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-bold text-[#21463A] inline-flex items-center gap-1.5 mr-1">
                <Palette className="w-3.5 h-3.5 shrink-0" />
                <span>Ambiance de la page :</span>
              </span>

              <button
                type="button"
                onClick={() => handleSelectPageAmbiance('')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer inline-flex items-center gap-1 ${
                  !currentPickerAmbianceId
                    ? 'bg-[#1E1B18] text-white border-[#1E1B18] shadow-2xs'
                    : 'bg-[#FAF7F2] text-[#37322D] border-[#D6CEC2] hover:bg-white'
                }`}
                title={`Suivre automatiquement le thème actif du BV (${bvGlobalResolvedAmbiance.label})`}
              >
                <span>Suivre le BV ({bvGlobalResolvedAmbiance.shortLabel})</span>
              </button>

              {allBvAmbiances.map((amb) => {
                const isSelected = currentPickerAmbianceId === amb.id;
                return (
                  <div
                    key={amb.id}
                    className={`inline-flex items-center rounded-lg border transition-all ${
                      isSelected
                        ? 'bg-[#21463A] text-white border-[#21463A] shadow-2xs'
                        : 'bg-[#FAF7F2] text-[#1E1B18] border-[#D6CEC2] hover:bg-white'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectPageAmbiance(amb.id)}
                      className={`${
                        amb.isCustom ? 'pl-2 pr-1' : 'px-2.5'
                      } py-1 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1.5`}
                    >
                      <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                        {amb.previewSwatches.slice(0, 2).map((hex) => (
                          <span
                            key={hex}
                            className="w-2.5 h-2.5 rounded-full border border-white/60"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </span>
                      <span>{amb.iconEmoji}</span>
                      <span>{amb.shortLabel}</span>
                    </button>
                    {amb.isCustom && amb.custom && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCustomAmbiance(amb.custom!);
                          setAmbianceModalOpen(true);
                        }}
                        className={`pr-2 pl-0.5 py-1 cursor-pointer ${
                          isSelected
                            ? 'text-white/80 hover:text-white'
                            : 'text-[#6E655B] hover:text-[#1E1B18]'
                        }`}
                        title={`Modifier l’ambiance « ${amb.label} »`}
                        aria-label={`Modifier l’ambiance ${amb.label}`}
                      >
                        <Edit3 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setEditingCustomAmbiance(null);
                  setAmbianceModalOpen(true);
                }}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold border border-dashed border-[#8A5EB0] bg-[#FAF6FE] hover:bg-[#F1E7FB] text-[#5D3B82] transition-colors cursor-pointer inline-flex items-center gap-1"
              >
                <Plus className="w-3 h-3" />
                <span>Créer une ambiance</span>
              </button>
            </div>
            <span className="text-[11px] text-[#6E655B]">
              Toute ambiance créée est partagée avec le BV
            </span>
          </div>
        </div>
      )}

      {isWinter && <FestivePineGarland />}

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-5 sm:py-7 space-y-6 sm:space-y-8 relative z-30">
        {isSettingsLoading && !editMode ? (
          <div className="space-y-6 sm:space-y-8 animate-pulse" aria-busy="true">
            <div className="h-[420px] sm:h-[480px] rounded-[28px] bg-white/75 border border-[#D4E0DC]" />
            <div className="h-[260px] rounded-[28px] bg-white/65 border border-[#D4E0DC]" />
          </div>
        ) : (
          <div className="space-y-6 sm:space-y-8">
            {isDirectEditing && disabledBlocksForAdminBar.length > 0 && (
              <div className="px-3 py-2 bg-white/95 border border-[#E5DDD0] rounded-xl flex flex-wrap items-center gap-1.5 text-[11px] shadow-2xs">
                <span className="font-semibold text-[#5C534A] inline-flex items-center gap-1 mr-1">
                  <EyeOff className="w-3 h-3 text-[#8E8478]" />
                  <span>Blocs masqués ({disabledBlocksForAdminBar.length}) :</span>
                </span>
                {disabledBlocksForAdminBar.map(({ secId, info, scheduleTs }) => (
                  <span
                    key={secId}
                    className="inline-flex items-center gap-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-md px-2 py-0.5 text-[11px]"
                  >
                    <span className="font-semibold text-[#1E1B18]">{info?.label}</span>
                    {scheduleTs && (
                      <span className="text-[#6E655B]">
                        ({formatFrenchSchedule(scheduleTs)})
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setSectionVisibilityDraft(secId, false, null)}
                      className="text-emerald-700 hover:underline font-bold cursor-pointer"
                    >
                      Réactiver
                    </button>
                  </span>
                ))}
              </div>
            )}

            {!isDraftWorkspace && calaisMarketBanner.visible && (
              <section
                aria-label={
                  siteTheme === 'hiver'
                    ? 'Marché d’hiver à Calais Cœur de Vie'
                    : siteTheme === 'classique'
                    ? 'Marché créatif à Calais Cœur de Vie'
                    : 'Marché de Noël à Calais Cœur de Vie'
                }
                className={`relative overflow-hidden rounded-[22px] border shadow-xs ${
                  siteTheme === 'hiver'
                    ? 'border-[#BDD5E6] bg-gradient-to-r from-[#FFFFFF] via-[#F2F8FC] to-[#E6F1F9]'
                    : siteTheme === 'classique'
                    ? 'border-[#D8C5ED] bg-gradient-to-r from-[#FFFFFF] via-[#FAF7FE] to-[#F2E9FB]'
                    : 'border-[#DFC799] bg-gradient-to-r from-[#FFFDF9] via-[#FDF7EC] to-[#F7EFE0]'
                }`}
              >
                <div
                  className={`h-1 w-full bg-gradient-to-r ${
                    siteTheme === 'hiver'
                      ? 'from-[#1F4A66] via-[#5B95BC] to-[#98CBE8]'
                      : siteTheme === 'classique'
                      ? 'from-[#5D3B82] via-[#8A5EB0] to-[#C2A3E3]'
                      : 'from-[#21463A] via-[#C99A3B] to-[#B82E3D]'
                  }`}
                  aria-hidden="true"
                />
                <div className="px-5 sm:px-7 py-4 sm:py-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 lg:gap-7">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <p
                      className={`text-[11px] sm:text-xs font-bold uppercase tracking-[0.14em] flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums ${
                        siteTheme === 'hiver'
                          ? 'text-[#3D7195]'
                          : siteTheme === 'classique'
                          ? 'text-[#734998]'
                          : 'text-[#B82E3D]'
                      }`}
                    >
                      <span>
                        {siteTheme === 'hiver'
                          ? 'Marché d’hiver'
                          : siteTheme === 'classique'
                          ? 'Marché créatif'
                          : 'Marché de Noël'}
                      </span>
                      <span
                        className={
                          siteTheme === 'hiver'
                            ? 'text-[#6BA3C8]'
                            : siteTheme === 'classique'
                            ? 'text-[#B896D8]'
                            : 'text-[#C99A3B]'
                        }
                        aria-hidden="true"
                      >
                        ·
                      </span>
                      <span
                        className={
                          siteTheme === 'hiver'
                            ? 'text-[#1F4A66]'
                            : siteTheme === 'classique'
                            ? 'text-[#5D3B82]'
                            : 'text-[#21463A]'
                        }
                      >
                        {calaisMarketBanner.scheduleTag}
                      </span>
                    </p>
                    <h2
                      className={`font-editorial text-lg sm:text-xl lg:text-[22px] font-bold leading-snug ${
                        siteTheme === 'hiver'
                          ? 'text-[#1F4A66]'
                          : siteTheme === 'classique'
                          ? 'text-[#5D3B82]'
                          : 'text-[#1D3B31]'
                      }`}
                    >
                      {calaisMarketBanner.headline}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#4D443C] leading-relaxed max-w-3xl">
                      Viens me retrouver sur place pour découvrir et acheter mes créations, mais aussi{' '}
                      <strong className="font-semibold text-[#1E1B18]">
                        {siteTheme === 'hiver'
                          ? 'composer ton propre coffret d’hiver'
                          : siteTheme === 'classique'
                          ? 'composer ton propre coffret cadeau'
                          : 'composer ton propre coffret de Noël'}
                      </strong>{' '}
                      selon tes envies !
                    </p>
                  </div>

                  <div
                    className={`border-t lg:border-t-0 lg:border-l pt-3 lg:pt-0 lg:pl-6 shrink-0 flex flex-col sm:flex-row lg:flex-col gap-2.5 sm:gap-5 lg:gap-2 text-xs sm:text-[13px] text-[#2B2622] ${
                      siteTheme === 'hiver'
                        ? 'border-[#C4D9E8]'
                        : siteTheme === 'classique'
                        ? 'border-[#DFD1EF]'
                        : 'border-[#E6D6B8]'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <Calendar
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          siteTheme === 'hiver'
                            ? 'text-[#3D7195]'
                            : siteTheme === 'classique'
                            ? 'text-[#734998]'
                            : 'text-[#B82E3D]'
                        }`}
                      />
                      <div className="tabular-nums leading-tight">
                        <span className="font-bold text-[#1E1B18]">19 &amp; 20 décembre</span>
                        <span className="text-[#6E645A]"> · 10h à 18h</span>
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <MapPin
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          siteTheme === 'hiver'
                            ? 'text-[#1F4A66]'
                            : siteTheme === 'classique'
                            ? 'text-[#5D3B82]'
                            : 'text-[#21463A]'
                        }`}
                      />
                      <div className="tabular-nums leading-tight">
                        <span className="font-bold text-[#1E1B18]">Calais Cœur de Vie</span>
                        <span className="text-[#6E645A]"> · Calais (62100)</span>
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <Gift
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          siteTheme === 'hiver'
                            ? 'text-[#4E82A6]'
                            : siteTheme === 'classique'
                            ? 'text-[#8A5EB0]'
                            : 'text-[#B87C1E]'
                        }`}
                      />
                      <div className="leading-tight text-[#4D443C]">
                        {siteTheme === 'hiver'
                          ? 'Créations & coffrets d’hiver à composer'
                          : siteTheme === 'classique'
                          ? 'Créations & coffrets à composer'
                          : 'Créations & coffrets de Noël à composer'}
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {(() => {
              const renderManagedBlock = (
                secId: string,
                compactInPair: boolean = false,
                extraClass: string = ''
              ) => {
                const info = resolveBlockTypeAndData(secId, activeData);
                const fullIndex = activeOrder.indexOf(secId);
                const sectionNode = renderPublicSection(secId, compactInPair);
                if (!sectionNode) return null;

                if (!isDirectEditing || !info) {
                  return (
                    <div
                      id={`live-block-${secId}`}
                      key={secId}
                      className={`${compactInPair ? 'flex flex-col gap-2' : 'space-y-2'} scroll-mt-8 ${extraClass}`}
                    >
                      {sectionNode}
                    </div>
                  );
                }

                const settingsPanel = (
                  <div className="space-y-4">
                    {info.type === 'vitrine' && renderVitrineEditor(secId)}
                    {info.type === 'advent' && renderAdventEditor(secId)}
                    {info.type === 'gift_finder' && (
                      <div className="p-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl text-xs text-[#5C534A] leading-relaxed">
                        <strong className="text-[#1E1B18]">La Boussole d’Hiver</strong> est un bloc indépendant : tu peux le déplacer, le masquer ou le supprimer librement, et modifier ses questions / créations conseillées via le bouton « Configurer » directement sur la carte.
                      </div>
                    )}
                    {info.type === 'novelties' && renderNoveltiesEditor(secId)}
                    {info.type === 'club_formulas' && renderClubFormulasEditor(secId)}
                    {info.type === 'hero' && renderHeroEditor(secId)}
                    {info.type === 'pillars' && renderPillarsEditor(secId)}
                    {info.type === 'community_wall' && (
                      <Suspense fallback={null}>
                        <HomeCommunityWallEditor
                          blockData={getBlockFields(secId, draft)}
                          onChange={(updater) => updateBlock(secId, updater)}
                        />
                      </Suspense>
                    )}
                    {info.type === 'interactive_adventure' && (
                      <HomeInteractiveAdventureEditor
                        secId={secId}
                        config={
                          (getBlockFields(secId, draft).interactiveAdventureConfig ||
                            normalizeAdventureConfig(secId)) as HomeInteractiveAdventureConfig
                        }
                        allProducts={shopProducts || []}
                        storeSettings={storeSettings}
                        currency={storeSettings?.currency || 'EUR'}
                        onChange={(updater) =>
                          updateBlock(secId, (prev) => ({
                            ...prev,
                            interactiveAdventureConfig: updater(
                              prev.interactiveAdventureConfig ||
                                normalizeAdventureConfig(secId)
                            ),
                          }))
                        }
                        standalonePrivateSave
                      />
                    )}
                    {info.type === 'universes' && renderUniversesEditor(secId)}
                  </div>
                );

                return (
                  <div
                    id={`live-block-${secId}`}
                    key={secId}
                    className={`scroll-mt-16 ${extraClass}`}
                  >
                    <DirectSectionFrame
                      editing
                      label={`Bloc ${fullIndex + 1}/${activeOrder.length} · ${info.label}`}
                      canMoveUp={fullIndex > 0}
                      canMoveDown={fullIndex < activeOrder.length - 1}
                      onMoveUp={() => moveSectionUp(secId)}
                      onMoveDown={() => moveSectionDown(secId)}
                      onHide={() => toggleHideSection(secId)}
                      onDelete={() =>
                        setDeleteBlockConfirm({
                          secId,
                          label: info.label,
                          isEditor: true,
                        })
                      }
                      settingsOpen={Boolean(openBlockSettings[secId])}
                      onOpenSettings={() =>
                        setOpenBlockSettings((prev) => ({
                          ...prev,
                          [secId]: !prev[secId],
                        }))
                      }
                      extraToolbarControls={
                        <button
                          type="button"
                          onClick={() => duplicateSectionInDraft(secId)}
                          className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          title="Dupliquer ce bloc juste en dessous"
                        >
                          <Copy className="w-3 h-3 text-[#F3D27A]" />
                          <span>Dupliquer</span>
                        </button>
                      }
                      settingsPanel={settingsPanel}
                    >
                      {sectionNode}
                    </DirectSectionFrame>
                  </div>
                );
              };

              const nodes: React.ReactNode[] = [];
              for (let i = 0; i < visibleActiveOrder.length; i += 1) {
                const secId = visibleActiveOrder[i];
                const nextId = visibleActiveOrder[i + 1];
                const curInfo = resolveBlockTypeAndData(secId, activeData);
                const nextInfo = nextId
                  ? resolveBlockTypeAndData(nextId, activeData)
                  : null;
                const isAdventPostXmas =
                  curInfo && nextInfo &&
                  ((curInfo.type === 'advent' &&
                    nextInfo.type === 'gift_finder' &&
                    shouldShowPostChristmasCalendar(
                      curInfo.isDuplicate && curInfo.customBlock
                        ? curInfo.customBlock
                        : activeData,
                      isDraftWorkspace,
                      nowMs,
                      extractPostChristmasConfig(activeData.customBlocks)
                    )) ||
                    (curInfo.type === 'gift_finder' &&
                      nextInfo.type === 'advent' &&
                      shouldShowPostChristmasCalendar(
                        nextInfo.isDuplicate && nextInfo.customBlock
                          ? nextInfo.customBlock
                          : activeData,
                        isDraftWorkspace,
                        nowMs,
                        extractPostChristmasConfig(activeData.customBlocks)
                      )));
                const isPairedRow = Boolean(!isDirectEditing && isAdventPostXmas);

                if (isPairedRow && nextId) {
                  const firstColClass =
                    curInfo.type === 'advent' ? 'lg:col-span-7' : 'lg:col-span-5';
                  const secondColClass =
                    nextInfo.type === 'advent' ? 'lg:col-span-7' : 'lg:col-span-5';
                  nodes.push(
                    <div
                      key={`pair-${secId}-${nextId}`}
                      className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
                    >
                      {renderManagedBlock(secId, true, firstColClass)}
                      {renderManagedBlock(nextId, true, secondColClass)}
                    </div>
                  );
                  i += 1;
                } else {
                  nodes.push(renderManagedBlock(secId, false));
                }
              }
              return nodes;
            })()}

            {isAdmin && !previewDraft && visibleActiveOrder.length === 0 && (
              <div className="bg-white/95 border border-dashed border-[#D6CEC2] rounded-2xl p-8 sm:p-10 text-center space-y-3">
                <p className="font-editorial text-xl font-bold text-[#1E1B18]">
                  Page vierge prête à composer
                </p>
                <p className="text-xs sm:text-sm text-[#5C534A] max-w-md mx-auto">
                  Tous les blocs ont été supprimés ou masqués. Ajoute ou recrée les blocs de ton choix ci-dessous.
                </p>
                <button
                  type="button"
                  onClick={() => setAddBlockModalMode(isDirectEditing ? 'editor' : 'live')}
                  className="px-4 py-2.5 bg-[#21463A] hover:bg-[#17332A] text-white text-xs font-semibold rounded-xl cursor-pointer inline-flex items-center gap-1.5 shadow-2xs"
                >
                  <Plus className="w-4 h-4" />
                  <span>Ajouter / recréer un bloc</span>
                </button>
              </div>
            )}

            {isDirectEditing && visibleActiveOrder.length > 0 && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() => setAddBlockModalMode('editor')}
                  className="px-4 py-2 bg-white hover:bg-[#F4F8F6] border border-[#C6D8D1] text-[#21463A] text-xs font-semibold rounded-xl cursor-pointer inline-flex items-center gap-1.5 shadow-2xs transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Ajouter / recréer un bloc</span>
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      <Footer />
      <ScrollToTopButton />

      {selectedAdventDayItem && (
        <Suspense fallback={null}>
          <AdventDayModal
            dayItem={selectedAdventDayItem}
            monthLabel={adventMonthLabel}
            isAdmin={isAdmin}
            isSubscriber={isSubscriber}
            currentUserEmail={currentUserEmail}
            isEarlyAdminPreview={
              isAdmin &&
              !getAdventDayAvailability(selectedAdventDayItem).canVisitorOpen
            }
            games={games}
            canGoPrev={selectedAdventNavIndex > 0}
            canGoNext={
              selectedAdventNavIndex >= 0 &&
              selectedAdventNavIndex < openableAdventDaysForNav.length - 1
            }
            onPrev={() => {
              if (selectedAdventNavIndex > 0) {
                setSelectedAdventDayNum(
                  openableAdventDaysForNav[selectedAdventNavIndex - 1]
                );
              }
            }}
            onNext={() => {
              if (
                selectedAdventNavIndex >= 0 &&
                selectedAdventNavIndex < openableAdventDaysForNav.length - 1
              ) {
                setSelectedAdventDayNum(
                  openableAdventDaysForNav[selectedAdventNavIndex + 1]
                );
              }
            }}
            onClose={() => setSelectedAdventDayNum(null)}
            onEditDay={
              isAdmin && onSaveAdventDay
                ? (item) => {
                    setSelectedAdventDayNum(null);
                    setEditingAdventDay(item);
                  }
                : undefined
            }
            onPlayGame={onPlayGame}
            onOpenLoginModal={onOpenLoginModal}
          />
        </Suspense>
      )}

      {isAdmin && editingAdventDay && onSaveAdventDay && (
        <Suspense fallback={null}>
          <AdventDayEditor
            dayItem={editingAdventDay}
            allDays={sortedAdventDays}
            games={games}
            onSelectDayToEdit={(dayNum) => {
              const found = sortedAdventDays.find((d) => d.day === dayNum);
              if (found) setEditingAdventDay(found);
            }}
            onSave={async (updated, opts) => {
              await onSaveAdventDay(updated);
              if (opts?.keepOpenAndGoToDay) {
                const nextFound = sortedAdventDays.find(
                  (d) => d.day === opts.keepOpenAndGoToDay
                );
                setEditingAdventDay(nextFound || null);
              } else {
                setEditingAdventDay(null);
              }
            }}
            onCancel={() => setEditingAdventDay(null)}
          />
        </Suspense>
      )}

      {patienceAdventDay && (
        <Suspense fallback={null}>
          <AdventPatienceModal
            dayNum={patienceAdventDay.day}
            monthLabel={adventMonthLabel}
            targetYear={adventTargetYear}
            targetMonthIndex={adventTargetMonthIndex}
            isDraft={Boolean(patienceAdventDay.isDraft)}
            itemNoun="boule"
            onClose={() => setPatienceAdventDay(null)}
          />
        </Suspense>
      )}

      {deleteBlockConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#1E1B18]/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDeleteBlockConfirm(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white border border-[#E5DDD0] rounded-2xl p-5 sm:p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#EFEAE1] pb-3">
              <div className="space-y-1">
                <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">
                  Supprimer ce bloc ?
                </h3>
                <p className="text-xs font-semibold text-[#C83E4D]">
                  {deleteBlockConfirm.label}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeleteBlockConfirm(null)}
                className="p-1 text-[#8E8478] hover:text-[#1E1B18] cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#5C534A] leading-relaxed">
              Ce bloc sera retiré de la page (il n’apparaîtra pas non plus dans les blocs masqués). Tu pourras le recréer à tout moment via « Ajouter / recréer un bloc ».
              {isDraftWorkspace && (
                <span className="block mt-1.5 font-semibold text-[#7A4409]">
                  La page d’accueil publique actuelle reste intacte.
                </span>
              )}
            </p>
            <div className="flex justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setDeleteBlockConfirm(null)}
                className="px-4 py-2 bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] text-[#37322D] text-xs font-semibold rounded-xl cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = deleteBlockConfirm;
                  setDeleteBlockConfirm(null);
                  if (target.isEditor) {
                    deleteSectionInDraft(target.secId);
                  } else {
                    await handleQuickDeleteLive(target.secId);
                  }
                }}
                className="px-4 py-2 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-semibold rounded-xl cursor-pointer inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Oui, supprimer</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {addBlockModalMode && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#1E1B18]/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setAddBlockModalMode(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[85dvh] bg-white border border-[#E5DDD0] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#EFEAE1] px-5 sm:px-6 py-4">
              <div className="space-y-0.5">
                <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">
                  Ajouter ou recréer un bloc
                </h3>
                <p className="text-xs text-[#5C534A]">
                  Choisis le type de bloc à ajouter en bas de cette page (tu pourras ensuite le déplacer et le personnaliser).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddBlockModalMode(null)}
                className="p-1 text-[#8E8478] hover:text-[#1E1B18] cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(() => {
                const refSettings = addBlockModalMode === 'editor' ? draft : settings;
                const deletedCoreSet = new Set(
                  extractDeletedCoreSections(refSettings.customBlocks)
                );
                const availableCoreTypes = isDraftWorkspace
                  ? CORE_SECTION_IDS
                  : CORE_SECTION_IDS.filter((t) => t !== 'gift_finder');
                return availableCoreTypes.map((blockType) => {
                  const meta = getSectionMeta(blockType);
                  const isDeletedCore = deletedCoreSet.has(blockType);
                  return (
                    <button
                      key={blockType}
                      type="button"
                      onClick={() => {
                        if (addBlockModalMode === 'editor') {
                          addOrRecreateBlockInDraft(blockType);
                        } else {
                          void handleQuickAddOrRecreateLive(blockType);
                        }
                      }}
                      className="text-left p-3.5 rounded-xl border border-[#E5DDD0] hover:border-[#21463A] hover:bg-[#FAF7F2] transition-colors cursor-pointer flex flex-col justify-between gap-2.5"
                    >
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-editorial text-sm font-bold text-[#1E1B18] leading-snug">
                            {meta.label}
                          </span>
                          <span
                            className={`shrink-0 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                              isDeletedCore
                                ? 'bg-[#E1F3EB] text-[#1E5643]'
                                : 'bg-[#F4EFE6] text-[#5C534A]'
                            }`}
                          >
                            {isDeletedCore ? 'Recréer' : 'Ajouter'}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#5C534A] leading-relaxed">
                          {meta.description}
                        </p>
                      </div>
                    </button>
                  );
                });
              })()}
            </div>
          </div>
        </div>
      )}

      {isDraftWorkspace && draftActionConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#1E1B18]/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => {
            if (!draftActionBusy) setDraftActionConfirm(null);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white border border-[#E5DDD0] rounded-2xl p-5 sm:p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#EFEAE1] pb-3">
              <div className="space-y-1">
                <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">
                  {draftActionConfirm === 'publish_to_live'
                    ? 'Publier ce brouillon en accueil officiel ?'
                    : 'Recopier la page d’accueil actuelle ?'}
                </h3>
                <p className="text-xs text-[#5C534A] leading-relaxed">
                  {draftActionConfirm === 'publish_to_live'
                    ? 'La page d’accueil publique visible par tous tes visiteurs sera remplacée par le contenu de ce brouillon privé.'
                    : 'Le contenu de ce brouillon privé sera remplacé par une copie fraîche de ta page d’accueil actuelle. La page publique ne sera pas modifiée.'}
                </p>
              </div>
              <button
                type="button"
                disabled={draftActionBusy}
                onClick={() => setDraftActionConfirm(null)}
                className="p-1 text-[#8E8478] hover:text-[#1E1B18] cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={draftActionBusy}
                onClick={() => setDraftActionConfirm(null)}
                className="px-4 py-2 bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] text-[#37322D] text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-50"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={draftActionBusy}
                onClick={async () => {
                  setDraftActionBusy(true);
                  try {
                    if (draftActionConfirm === 'reset_from_live' && onResetDraftFromLive) {
                      const res = await onResetDraftFromLive();
                      if (res && typeof res === 'object' && res.cloudSaved === false) {
                        showToast(
                          res.error || 'Brouillon recopié localement uniquement.',
                          'warning'
                        );
                      } else {
                        showToast(
                          'Brouillon mis à jour avec une copie fraîche de l’accueil actuel.',
                          'success'
                        );
                      }
                    } else if (draftActionConfirm === 'publish_to_live' && onPublishDraftToLive) {
                      const res = await onPublishDraftToLive();
                      if (res && typeof res === 'object' && res.cloudSaved === false) {
                        showToast(
                          res.error || 'Échec de la publication Cloud : vérifie ta connexion Admin.',
                          'warning'
                        );
                      } else {
                        showToast(
                          'Nouvelle page d’accueil publiée en officiel !',
                          'success'
                        );
                      }
                    }
                    setDraftActionConfirm(null);
                  } finally {
                    setDraftActionBusy(false);
                  }
                }}
                className={`px-4 py-2 text-white text-xs font-semibold rounded-xl cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50 ${
                  draftActionConfirm === 'publish_to_live'
                    ? 'bg-[#21463A] hover:bg-[#17332A]'
                    : 'bg-[#B46914] hover:bg-[#8F520E]'
                }`}
              >
                {draftActionBusy
                  ? 'En cours...'
                  : draftActionConfirm === 'publish_to_live'
                  ? 'Oui, publier en officiel'
                  : 'Oui, recopier l’actuelle'}
              </button>
            </div>
          </div>
        </div>
      )}

      {disableModalState && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#1E1B18]/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDisableModalState(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white border border-[#E5DDD0] rounded-2xl p-5 sm:p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#EFEAE1] pb-3">
              <div>
                <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">
                  Désactiver ce bloc
                </h3>
                <p className="text-xs text-[#6E655B]">
                  {
                    resolveBlockTypeAndData(disableModalState.secId, activeData)
                      ?.label
                  }
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDisableModalState(null)}
                className="p-1.5 rounded-lg hover:bg-stone-100 text-[#5C534A] cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() =>
                  setDisableModalState((prev) =>
                    prev ? { ...prev, mode: 'manual' } : prev
                  )
                }
                className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer space-y-1 ${
                  disableModalState.mode === 'manual'
                    ? 'border-[#1E1B18] bg-[#FAF7F2] ring-1 ring-[#1E1B18]'
                    : 'border-[#E5DDD0] bg-white hover:bg-[#FAF7F2]/60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#1E1B18]">
                    Réapparition manuelle uniquement
                  </span>
                  <span
                    className={`w-3.5 h-3.5 rounded-full border ${
                      disableModalState.mode === 'manual'
                        ? 'bg-[#1E1B18] border-[#1E1B18]'
                        : 'border-[#A8A29E]'
                    }`}
                  />
                </div>
                <p className="text-[11px] text-[#5C534A]">
                  Le bloc disparaît tout de suite et restera masqué jusqu’à ce que tu le réactives manuellement.
                </p>
              </button>

              <button
                type="button"
                onClick={() =>
                  setDisableModalState((prev) =>
                    prev ? { ...prev, mode: 'scheduled' } : prev
                  )
                }
                className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer space-y-1 ${
                  disableModalState.mode === 'scheduled'
                    ? 'border-[#21463A] bg-[#F4F8F6] ring-1 ring-[#21463A]'
                    : 'border-[#E5DDD0] bg-white hover:bg-[#FAF7F2]/60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#21463A] inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Réapparition automatique à une date et heure</span>
                  </span>
                  <span
                    className={`w-3.5 h-3.5 rounded-full border ${
                      disableModalState.mode === 'scheduled'
                        ? 'bg-[#21463A] border-[#21463A]'
                        : 'border-[#A8A29E]'
                    }`}
                  />
                </div>
                <p className="text-[11px] text-[#5C534A]">
                  Le bloc disparaît maintenant et réapparaîtra tout seul au moment programmé.
                </p>
              </button>

              {disableModalState.mode === 'scheduled' && (
                <div className="p-3 bg-[#F4F8F6] border border-[#D4E0DC] rounded-xl space-y-1.5">
                  <label className="block text-[11px] font-bold text-[#21463A]">
                    Date et heure de réapparition :
                  </label>
                  <input
                    type="datetime-local"
                    value={disableModalState.datetimeStr}
                    onChange={(e) =>
                      setDisableModalState((prev) =>
                        prev ? { ...prev, datetimeStr: e.target.value } : prev
                      )
                    }
                    className="w-full px-3 py-2 bg-white border border-[#C9D8D3] rounded-lg text-xs font-semibold text-[#1E1B18]"
                  />
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#EFEAE1]">
              <button
                type="button"
                onClick={() => setDisableModalState(null)}
                className="px-4 py-2 bg-white hover:bg-stone-100 border border-[#D6CEC2] text-xs font-semibold text-[#37322D] rounded-xl cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleConfirmDisableLive}
                className="px-4 py-2 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-bold rounded-xl cursor-pointer inline-flex items-center gap-1.5"
              >
                <EyeOff className="w-3.5 h-3.5" />
                <span>Confirmer la désactivation</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {activeUniversePopup && (() => {
        const st = getUniverseCardStyle(activeUniversePopup.themeColor);
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="universe-popup-title"
            className="fixed inset-0 z-50 bg-[#1E1B18]/65 backdrop-blur-xs flex items-center justify-center p-4 cursor-pointer"
            onClick={() => setActiveUniversePopup(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-md max-h-[88dvh] rounded-[24px] border-2 border-[#DFD5C5] bg-white shadow-2xl flex flex-col overflow-hidden cursor-default animate-advent-unwrap"
            >
              <button
                type="button"
                onClick={() => setActiveUniversePopup(null)}
                aria-label="Fermer"
                className="absolute top-3 right-3 z-20 p-2 rounded-full bg-white/90 hover:bg-white border border-[#E5DDD0] text-[#1E1B18] shadow-sm cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>

              <UniverseSceneBanner kind={st.bannerKind} isWinter={isWinter} />

              <div className="p-4 sm:p-6 space-y-2.5 text-center overflow-y-auto overscroll-contain">
                {activeUniversePopup.popupEyebrow && (
                  <p className={`text-[11px] sm:text-xs font-semibold ${st.popupEyebrowClass}`}>
                    {activeUniversePopup.popupEyebrow}
                  </p>
                )}
                <h3
                  id="universe-popup-title"
                  className="font-editorial text-lg sm:text-xl font-bold text-[#1E1B18]"
                >
                  {activeUniversePopup.title}
                </h3>
                {activeUniversePopup.description && (
                  <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed">
                    {activeUniversePopup.description}
                  </p>
                )}
                <div className="pt-2">
                  {activeUniversePopup.action === 'url' ? (
                    <a
                      {...getShopLinkProps(activeUniversePopup.customUrl, '#boutique', () =>
                        setActiveUniversePopup(null)
                      )}
                      className={`w-full py-2.5 px-5 ${st.btnClass} text-white text-sm font-semibold rounded-xl transition-colors inline-flex items-center justify-center gap-2 min-h-[44px]`}
                    >
                      <span>{activeUniversePopup.ctaLabel || 'Découvrir'}</span>
                      <ChevronRight className="w-4 h-4" />
                    </a>
                  ) : activeUniversePopup.action === 'games' ? (
                    <a
                      href="/jeux"
                      onClick={(e) => {
                        e.preventDefault();
                        const chosen = activeUniversePopup;
                        setActiveUniversePopup(null);
                        triggerUniverseCardAction(chosen);
                      }}
                      className={`w-full py-2.5 px-5 ${st.btnClass} text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer inline-flex items-center justify-center gap-2 min-h-[44px]`}
                    >
                      <span>{activeUniversePopup.ctaLabel || 'Découvrir'}</span>
                      <ChevronRight className="w-4 h-4" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        const chosen = activeUniversePopup;
                        setActiveUniversePopup(null);
                        triggerUniverseCardAction(chosen);
                      }}
                      className={`w-full py-2.5 px-5 ${st.btnClass} text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer inline-flex items-center justify-center gap-2 min-h-[44px]`}
                    >
                      <span>{activeUniversePopup.ctaLabel || 'Découvrir'}</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}
      {cropModalState && (
        <Suspense fallback={null}>
          <ThumbnailCropModal
            isOpen={Boolean(cropModalState)}
            imageUrl={cropModalState.imageUrl || ''}
            title={cropModalState.title || 'Recadrer la miniature'}
            aspectClassName={cropModalState.aspectClassName || 'aspect-square'}
            aspectLabel={cropModalState.aspectLabel || 'Miniature carrée 1:1'}
            initialCrop={cropModalState.initialCrop}
            defaultFallbackPosition={cropModalState.defaultFallbackPosition}
            onClose={() => setCropModalState(null)}
            onSave={async (nextCrop) => {
              await cropModalState.onSaveCrop(nextCrop);
            }}
          />
        </Suspense>
      )}
      {draftConfirmProduct && (
        <Suspense fallback={null}>
          <ProductDraftConfirmModal
            product={draftConfirmProduct}
            onClose={() => setDraftConfirmProduct(null)}
            onConfirm={async (prod) => {
              if (!onSaveShopProduct) return;
              await onSaveShopProduct({
                ...prod,
                status: 'draft',
                updatedAt: Date.now(),
              });
              showToast(`« ${prod.name} » passé en brouillon.`);
            }}
          />
        </Suspense>
      )}
      {quickEditProduct && (
        <Suspense fallback={null}>
          <ProductQuickEditModal
            product={quickEditProduct}
            allProducts={shopProducts || []}
            currency={storeSettings?.currency || 'EUR'}
            onClose={() => setQuickEditProduct(null)}
            onOpenInBV={
              isAdmin
                ? (prod) => {
                    if (onOpenProductInBV) {
                      onOpenProductInBV(prod.id);
                    } else if (typeof (window as any).__onOpenShopProductInBV === 'function') {
                      (window as any).__onOpenShopProductInBV(prod.id);
                    } else {
                      onOpenShopBV?.();
                    }
                  }
                : undefined
            }
            onSave={async (updated) => {
              if (!onSaveShopProduct) return;
              await onSaveShopProduct(updated);
              showToast(`« ${updated.name} » mis à jour.`);
            }}
          />
        </Suspense>
      )}
      {ambianceModalOpen && (
        <Suspense fallback={null}>
          <AmbianceCreatorModal
            isOpen={ambianceModalOpen}
            initialAmbiance={editingCustomAmbiance}
            contextHint={
              isDraftWorkspace
                ? 'Appliquée uniquement à ce nouvel accueil (sans changer l’accueil actuel) et ajoutée automatiquement dans les choix du BV.'
                : 'Appliquée à cette page d’accueil et ajoutée automatiquement dans les choix du BV.'
            }
            onClose={() => {
              setAmbianceModalOpen(false);
              setEditingCustomAmbiance(null);
            }}
            onSave={handleSaveCustomAmbianceFromHome}
            onDelete={handleDeleteCustomAmbianceFromHome}
          />
        </Suspense>
      )}
    </div>
    </ScopedSiteThemeProvider>
  );
};
