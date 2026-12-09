import React, { useEffect, useMemo, useRef, useState } from 'react';
import { triggerAdventSnowBurst } from '../../utils/confetti';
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
} from 'lucide-react';
import {
  AdventCalendarSettings,
  AdventDay,
  GameItem,
  HomeBaseBlockType,
  HomeCustomBlock,
  HomeFeaturedProduct,
  HomeNoveltyProduct,
  HomePageSettings,
  HomeSeasonalTheme,
  HomeSectionId,
  HomeTagColor,
  HomeUniverseCard,
  MailClubFormula,
  MailClubPageSettings,
} from '../../types';
import {
  DEFAULT_CLUB_FORMULAS_BLOCK,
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
import { OfficialShopHeader } from '../OfficialShopHeader';
import { Footer } from '../Footer';
import { ScrollToTopButton } from '../ScrollToTopButton';
import { AdventDayModal } from '../advent/AdventDayModal';
import { AdventDayEditor } from '../advent/AdventDayEditor';
import { AdventPatienceModal } from '../advent/AdventPatienceModal';
import { RichTextEditor } from '../common/RichTextEditor';
import { RichTextRenderer } from '../common/RichTextRenderer';
import { isAdminEmail } from '../../utils/categoriesAndUrls';
import { compressImageFileToDataUrl } from '../../utils/imageUpload';

interface HomePageProps {
  settings: HomePageSettings;
  isSettingsLoading?: boolean;
  mailClubSettings?: MailClubPageSettings;
  currentUserEmail: string;
  isSubscriber: boolean;
  adventDays?: AdventDay[];
  adventSettings?: AdventCalendarSettings;
  adventOpenedDays?: number[];
  games?: GameItem[];
  onOpenAdventDay?: (dayItem: AdventDay) => void;
  onSaveAdventDay?: (dayItem: AdventDay) => Promise<void> | void;
  onPlayGame?: (game: GameItem) => void;
  onSaveSettings: (settings: HomePageSettings) => Promise<void> | void;
  onSwitchToGames: () => void;
  onSwitchToPostOffice: () => void;
  onSwitchToMailClub: () => void;
  onSwitchToAdvent?: () => void;
  onSwitchToShop?: () => void;
  onOpenShopBV?: () => void;
  onOpenLoginModal: () => void;
}

const CORE_SECTION_IDS: HomeBaseBlockType[] = [
  'vitrine',
  'advent',
  'novelties',
  'club_formulas',
  'hero',
  'pillars',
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
  if (b.universeCards !== undefined || b.spacesTitle !== undefined) return 'universes';
  return null;
};

const ensureHomeOrder = (
  rawOrder?: HomeSectionId[],
  customBlocks?: HomeCustomBlock[]
): HomeSectionId[] => {
  const realCustomBlocks = (customBlocks || []).filter(
    (b) => b?.id && b.id !== HOME_SCHEDULES_BLOCK_ID && inferCustomBlockType(b) !== null
  );
  const validIds = new Set<string>([
    ...DEFAULT_HOME_SECTION_ORDER,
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

  DEFAULT_HOME_SECTION_ORDER.forEach((id) => {
    if (!seen.has(id)) {
      seen.add(id);
      if (id === 'club_formulas') {
        const pillarsIdx = res.indexOf('pillars');
        if (pillarsIdx >= 0) {
          res.splice(pillarsIdx, 0, id);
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

const ensureHomeHidden = (
  rawHidden?: HomeSectionId[],
  customBlocks?: HomeCustomBlock[]
): HomeSectionId[] => {
  if (!Array.isArray(rawHidden)) return [];
  const validIds = new Set<string>([
    ...DEFAULT_HOME_SECTION_ORDER,
    ...(customBlocks || [])
      .filter((b) => b?.id && b.id !== HOME_SCHEDULES_BLOCK_ID && inferCustomBlockType(b) !== null)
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

const LEGACY_VOUVOIEMENT_HOME_MAP: Record<string, string> = {
  'Des créations papier douces et joyeuses, dessinées à l’atelier pour illuminer votre quotidien.':
    'Des créations papier douces et joyeuses, dessinées à l’atelier pour illuminer ton quotidien.',
  'Cliquez sur une création pour ouvrir directement sa fiche produit et commander.':
    'Clique sur une création pour ouvrir directement sa fiche produit et commander.',
  'Découvrez nos dernières planches de stickers, papeterie illustrée et pochettes surprises tout juste arrivées en boutique.':
    'Découvre nos dernières planches de stickers, papeterie illustrée et pochettes surprises tout juste arrivées en boutique.',
  'Une planche illustrée aux détails dorés pour décorer vos lettres, carnets et colis avec charme.':
    'Une planche illustrée aux détails dorés pour décorer tes lettres, carnets et colis avec charme.',
  'Prolongez les fêtes avec sept enveloppes illustrées remplies de papeterie surprise à ouvrir chaque jour.':
    'Prolonge les fêtes avec sept enveloppes illustrées remplies de papeterie surprise à ouvrir chaque jour.',
  'Ouvrez la case du jour pour découvrir votre petit rituel.':
    'Ouvre la case du jour pour découvrir ton petit rituel.',
  'Ouvrez la boule du jour pour découvrir votre petit rituel.':
    'Ouvre la boule du jour pour découvrir ton petit rituel.',
  'Vos commandes sont emballées avec du papier de soie, des petites attentions et beaucoup de soin pour un vrai plaisir à l’ouverture.':
    'Tes commandes sont emballées avec du papier de soie, des petites attentions et beaucoup de soin pour un vrai plaisir à l’ouverture.',
  'Expédition soignée depuis la France vers votre boîte aux lettres, plus des bonus interactifs en ligne à débloquer.':
    'Expédition soignée depuis la France vers ta boîte aux lettres, plus des bonus interactifs en ligne à débloquer.',
  'Prolongez la magie en ligne': 'Prolonge la magie en ligne',
  'En plus de nos créations papier, découvrez le courrier mensuel du Mail Club, le Bureau de Poste Virtuel et le Salon des Jeux.':
    'En plus de nos créations papier, découvre le courrier mensuel du Mail Club, le Bureau de Poste Virtuel et le Salon des Jeux.',
};

const tutoieLegacyHomeText = (value?: string): string => {
  if (!value) return '';
  return LEGACY_VOUVOIEMENT_HOME_MAP[value] || value;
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
      'Calendrier interactif directement ouvrable depuis l’accueil avec sa carte douceur du jour.',
  },
  novelties: {
    label: 'Les Nouveautés de la boutique',
    description:
      'Bloc entièrement configurable pour présenter tes nouveautés, prix en balancier, descriptions et fiches produits.',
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

const FestivePineGarland: React.FC = () => (
  <svg
    viewBox="0 0 1200 68"
    preserveAspectRatio="none"
    className="w-full h-8 sm:h-10 block pointer-events-none -mt-1"
    aria-hidden="true"
  >
    {/* Deep evergreen pine swags */}
    <path
      d="M 0 10 Q 150 48 300 14 Q 450 48 600 14 Q 750 48 900 14 Q 1050 48 1200 10"
      fill="none"
      stroke="#234F3E"
      strokeWidth="9"
      strokeLinecap="round"
    />
    <path
      d="M 0 10 Q 150 48 300 14 Q 450 48 600 14 Q 750 48 900 14 Q 1050 48 1200 10"
      fill="none"
      stroke="#3A755E"
      strokeWidth="4.5"
      strokeDasharray="6 8"
      strokeLinecap="round"
    />
    {/* Warm fairy-light wire */}
    <path
      d="M 10 14 Q 150 56 300 18 Q 450 56 600 18 Q 750 56 900 18 Q 1050 56 1190 14"
      fill="none"
      stroke="#C99A3B"
      strokeWidth="1.4"
      opacity="0.7"
    />
    {/* Twinkling golden fairy lights */}
    {[75, 150, 225, 375, 450, 525, 675, 750, 825, 975, 1050, 1125].map((cx, i) => {
      const cy = i % 3 === 1 ? 39 : 30;
      return (
        <g
          key={cx}
          className="animate-festive-twinkle"
          style={{ animationDelay: `${(i % 4) * 0.6}s` }}
        >
          <circle cx={cx} cy={cy} r="8" fill="#FBE192" opacity="0.35" />
          <circle cx={cx} cy={cy} r="3.8" fill="#F7C95C" />
        </g>
      );
    })}
    {/* Crimson holly berries & ornaments at swag crests */}
    {[300, 600, 900].map((cx) => (
      <g key={`crest-${cx}`}>
        <circle cx={cx - 5} cy="16" r="4" fill="#C83E4D" />
        <circle cx={cx + 5} cy="16" r="4" fill="#C83E4D" />
        <circle cx={cx} cy="21" r="4.2" fill="#A92E3C" />
        {/* Delicate hanging snowflake star */}
        <line x1={cx} y1="24" x2={cx} y2="42" stroke="#D1A64D" strokeWidth="1.5" />
        <circle cx={cx} cy="45" r="4.5" fill="#FBF2DE" stroke="#C83E4D" strokeWidth="1.5" />
      </g>
    ))}
  </svg>
);

const HollySprigCorner: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 64 64"
    className={`w-12 h-12 pointer-events-none select-none ${className}`}
    aria-hidden="true"
  >
    <path
      d="M12 46 C14 30, 24 20, 40 16 C32 28, 28 38, 12 46 Z"
      fill="#2E6450"
      opacity="0.9"
    />
    <path
      d="M20 48 C28 34, 42 30, 56 34 C44 44, 34 48, 20 48 Z"
      fill="#3D7B63"
      opacity="0.9"
    />
    <circle cx="17" cy="45" r="4.2" fill="#C83E4D" />
    <circle cx="24" cy="42" r="3.8" fill="#B32D3C" />
    <circle cx="20" cy="49" r="3.6" fill="#D94F5E" />
    <circle cx="16" cy="43.5" r="1.1" fill="#FCE7EA" />
  </svg>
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

const ClubFormulaTopDecor: React.FC<{ theme: 'crimson' | 'pine' }> = ({
  theme,
}) => {
  const isCrimson = theme === 'crimson';
  return (
    <>
      {/* White scalloped snow ridge sitting along the gold card border */}
      <svg
        viewBox="0 0 420 22"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none select-none absolute -top-[8px] left-5 right-5 w-[calc(100%-2.5rem)] h-[18px] z-10 drop-shadow-[0_2px_2px_rgba(195,212,208,0.6)]"
      >
        <path
          d="M0 14 Q28 4 62 11 Q96 17 132 8 Q170 2 210 7 Q250 2 288 8 Q324 17 358 11 Q392 4 420 14 L420 19 Q360 15 300 18 Q210 14 120 18 Q60 15 0 19 Z"
          fill="#FFFFFF"
        />
      </svg>

      {/* Festive ribbon bow perched on top of the snow */}
      <svg
        viewBox="0 0 96 64"
        aria-hidden="true"
        className="pointer-events-none select-none absolute -top-[24px] left-1/2 -translate-x-1/2 w-[66px] sm:w-[74px] h-auto z-20 drop-shadow-[0_3px_4px_rgba(92,54,48,0.16)]"
      >
        {!isCrimson && (
          <path
            d="M14 4 L16 9 L21 11 L16 13 L14 18 L12 13 L7 11 L12 9 Z"
            fill="#E7BE52"
          />
        )}
        {/* Ribbon tails */}
        <path
          d="M44 27 L32 56 L40 50 L45 57 L48 28 Z"
          fill={isCrimson ? '#C33F56' : '#2E6A50'}
        />
        <path
          d="M52 27 L64 56 L56 50 L51 57 L48 28 Z"
          fill={isCrimson ? '#B23349' : '#245842'}
        />
        {/* Left bow loop */}
        <path
          d="M46 23 C33 10 15 11 16 24 C17 35 34 33 46 25 Z"
          fill={isCrimson ? '#DC526A' : '#3C7E61'}
        />
        <path
          d="M42 23 C33 15 23 16 23 23 C23 28 33 27 42 24 Z"
          fill={isCrimson ? '#EC7287' : '#539879'}
          opacity="0.6"
        />
        {/* Right bow loop */}
        <path
          d="M50 23 C63 10 81 11 80 24 C79 35 62 33 50 25 Z"
          fill={isCrimson ? '#DC526A' : '#3C7E61'}
        />
        <path
          d="M54 23 C63 15 73 16 73 23 C73 28 63 27 54 24 Z"
          fill={isCrimson ? '#EC7287' : '#539879'}
          opacity="0.6"
        />
        {/* Center knot */}
        <rect
          x="42"
          y="17"
          width="12"
          height="13"
          rx="5"
          fill={isCrimson ? '#B5354B' : '#E7BE52'}
        />
        {!isCrimson && (
          <rect x="44.5" y="19.5" width="7" height="8" rx="3" fill="#2A614A" />
        )}
      </svg>
    </>
  );
};

export const HomePage: React.FC<HomePageProps> = ({
  settings,
  isSettingsLoading = false,
  mailClubSettings,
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
  onSwitchToGames,
  onSwitchToPostOffice,
  onSwitchToMailClub,
  onSwitchToAdvent,
  onSwitchToShop,
  onOpenShopBV,
  onOpenLoginModal,
}) => {
  const isAdmin = isAdminEmail(currentUserEmail);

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
      decoded.includes('/nouveautes') ||
      decoded.includes('collections-actuelles')
    ) {
      return 'collections_actuelles';
    }
    if (
      decoded === '#boutique/anciennes-collections' ||
      decoded.includes('ancienne-collection') ||
      decoded.includes('anciennes-collections')
    ) {
      return 'anciennes_collections';
    }
    if (
      decoded === '#boutique/hors-collections' ||
      decoded.includes('hors-collections')
    ) {
      return 'hors_collections';
    }
    if (
      decoded === '#boutique' ||
      decoded === '/produits' ||
      /^https?:\/\/(www\.)?stickyandkawaii\.eu\/?(produits\/?|shop\/?)?$/i.test(decoded) ||
      /stickyandkawaii\.sumupstore\.com/i.test(decoded)
    ) {
      return 'all';
    }
    return null;
  };

  const normalizeShopHref = (rawUrl: string | undefined, fallback: string) => {
    const trimmed = (rawUrl || '').trim();
    const candidate = trimmed || fallback;
    const internalTab = resolveInternalShopTab(candidate);
    if (internalTab === 'cart') return '#panier';
    if (internalTab === 'collections_actuelles') return '#boutique/collections-actuelles';
    if (internalTab === 'anciennes_collections') return '#boutique/anciennes-collections';
    if (internalTab === 'hors_collections') return '#boutique/hors-collections';
    if (internalTab === 'all') return '#boutique';
    if (/^https?:\/\//i.test(candidate) || candidate.startsWith('#')) return candidate;
    if (candidate.startsWith('/')) return `#${candidate.replace(/^\/+/, '')}`;
    return `https://${candidate}`;
  };

  const getShopLinkProps = (
    rawUrl: string | undefined,
    fallback: string,
    extraOnClick?: () => void
  ) => {
    const href = normalizeShopHref(rawUrl, fallback);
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
            window.location.hash = href;
          }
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
  const [isSaving, setIsSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [collapsedEditors, setCollapsedEditors] = useState<
    Record<string, boolean>
  >({});
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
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

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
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
    const base: HomePageSettings =
      editMode && previewDraft
        ? draft
        : { ...DEFAULT_HOME_SETTINGS, ...settings };
    const baseCustom = Array.isArray(base.customBlocks)
      ? base.customBlocks
      : [];
    if (!baseCustom.some((b) => b.id === 'club_formulas')) {
      return {
        ...base,
        customBlocks: [...baseCustom, defaultClubFormulasBlock],
      };
    }
    return base;
  }, [editMode, previewDraft, draft, settings, defaultClubFormulasBlock]);

  const activeSeasonalTheme: HomeSeasonalTheme =
    activeData.seasonalTheme || 'christmas_winter';
  const isWinter = activeSeasonalTheme === 'christmas_winter';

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

  // Automatic wake-up timer so scheduled blocks appear live when their date & time arrive
  useEffect(() => {
    const currentNow = Date.now();
    const upcomingTimestamps = Array.from(activeHiddenSet)
      .map((secId) => activeSchedules[secId])
      .filter(
        (ts): ts is number =>
          typeof ts === 'number' && Number.isFinite(ts) && ts > currentNow
      );
    if (upcomingTimestamps.length === 0) return;

    const soonest = Math.min(...upcomingTimestamps);
    const delayMs = Math.min(Math.max(soonest - currentNow + 250, 1000), 60000);
    const timer = window.setTimeout(() => {
      setNowMs(Date.now());
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [activeHiddenSet, activeSchedules, nowMs]);

  const draftCustomBlocks = draft.customBlocks || [];
  const draftOrder = ensureHomeOrder(draft.sectionsOrder, draftCustomBlocks);
  const draftHiddenSet = new Set(
    ensureHomeHidden(draft.hiddenSections, draftCustomBlocks)
  );
  const draftSchedules = extractSectionSchedules(draft);

  const cloneSettingsForDraft = (src: HomePageSettings): HomePageSettings => {
    const extractedSchedules = extractSectionSchedules(src);
    const customBlocks: HomeCustomBlock[] = Array.isArray(src.customBlocks)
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
            universeCards: b.universeCards
              ? b.universeCards.map((c, idx) => cloneUniverseCardItem(c, idx))
              : undefined,
          }))
      : [];

    if (!customBlocks.some((b) => b.id === 'club_formulas')) {
      customBlocks.push({
        ...defaultClubFormulasBlock,
        clubFormulas: (defaultClubFormulasBlock.clubFormulas || []).map(
          (f, idx) => cloneClubFormulaItem(f, idx)
        ),
      });
    }

    return {
      ...DEFAULT_HOME_SETTINGS,
      ...src,
      seasonalTheme: src.seasonalTheme || 'christmas_winter',
      showSnowfall: false,
      enablePriceTagSwing: src.enablePriceTagSwing !== false,
      noveltiesColumns: src.noveltiesColumns || 4,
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
        const el = document.getElementById(`editor-block-${focusSecId}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 90);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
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

    const rawCustomList = Array.isArray(raw.customBlocks)
      ? raw.customBlocks.filter((b) => b?.id && b.id !== HOME_SCHEDULES_BLOCK_ID)
      : [];
    const customWithClub = rawCustomList.some((b) => b.id === 'club_formulas')
      ? rawCustomList
      : [...rawCustomList, defaultClubFormulasBlock];

    const cleanedCustomBlocks: HomeCustomBlock[] = customWithClub.map((b) => ({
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

    if (Object.keys(cleanedSchedules).length > 0) {
      cleanedCustomBlocks.push({
        id: HOME_SCHEDULES_BLOCK_ID,
        type: 'hero',
        adminLabel: HOME_SCHEDULES_BLOCK_ID,
        sectionSchedules: cleanedSchedules,
      });
    }

    const coreUnivBlock = cleanedCustomBlocks.find((b) => b.id === 'universes');
    const payload: HomePageSettings = {
      ...raw,
      seasonalTheme: raw.seasonalTheme || 'christmas_winter',
      showSnowfall: false,
      enablePriceTagSwing: raw.enablePriceTagSwing !== false,
      noveltiesColumns: raw.noveltiesColumns || 4,
      spacesTitle: coreUnivBlock?.spacesTitle ?? raw.spacesTitle,
      spacesSubtitle: coreUnivBlock?.spacesSubtitle ?? raw.spacesSubtitle,
      products:
        cleanedProducts.length > 0
          ? cleanedProducts
          : DEFAULT_HOME_SETTINGS.products,
      noveltiesProducts: cleanedNovelties,
      customBlocks: cleanedCustomBlocks,
      sectionsOrder: ensureHomeOrder(raw.sectionsOrder, cleanedCustomBlocks),
      hiddenSections: cleanedHidden,
      updatedAt: Date.now(),
    };
    // Keep top-level keys strictly within Firestore home_settings allowlist
    delete (payload as Partial<HomePageSettings>).sectionSchedules;
    delete (payload as Partial<HomePageSettings>).universeCards;
    return payload;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const payload = buildCleanedPayload(draft);
      await onSaveSettings(payload);
      setEditMode(false);
      setPreviewDraft(false);
      showToast('La page d’accueil a bien été enregistrée.');
    } finally {
      setIsSaving(false);
    }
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
    if (secId === 'universes') {
      return {
        type: 'universes',
        isDuplicate: false,
        customBlock: buildMergedCoreUniversesBlock(source),
        label: SECTION_META.universes.label,
      };
    }
    if (isCoreSectionId(secId)) {
      const coreMeta = SECTION_META[secId];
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

  const deleteDuplicateInDraft = (secId: string) => {
    if (isCoreSectionId(secId)) return;
    setDraft((prev) => {
      const nextCustom = (prev.customBlocks || []).filter(
        (b) => b.id !== secId
      );
      const nextOrder = ensureHomeOrder(prev.sectionsOrder, nextCustom).filter(
        (id) => id !== secId
      );
      const nextHidden = ensureHomeHidden(
        prev.hiddenSections,
        nextCustom
      ).filter((id) => id !== secId);
      const nextSchedules = { ...extractSectionSchedules(prev) };
      delete nextSchedules[secId];
      return {
        ...prev,
        customBlocks: nextCustom,
        sectionsOrder: nextOrder,
        hiddenSections: nextHidden,
        sectionSchedules: nextSchedules,
      };
    });
    showToast('Copie supprimée.');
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
    await onSaveSettings(payload);
    showToast('Emplacement du bloc mis à jour !');
  };

  const handleQuickDuplicateLive = async (secId: string) => {
    const base = cloneSettingsForDraft(settings);
    const result = createDuplicatedBlockFrom(secId, base);
    if (!result) {
      showToast('Limite atteinte : 11 blocs dupliqués maximum.');
      return;
    }
    const payload = buildCleanedPayload(result.nextSettings);
    await onSaveSettings(payload);
    showToast('Bloc dupliqué juste en dessous !');
    setTimeout(() => {
      const el = document.getElementById(`live-block-${result.newBlockId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 100);
  };

  const handleQuickDeleteLive = async (secId: string) => {
    if (isCoreSectionId(secId)) return;
    const base = cloneSettingsForDraft(settings);
    const nextCustom = (base.customBlocks || []).filter((b) => b.id !== secId);
    const nextOrder = ensureHomeOrder(base.sectionsOrder, nextCustom).filter(
      (id) => id !== secId
    );
    const nextHidden = ensureHomeHidden(
      base.hiddenSections,
      nextCustom
    ).filter((id) => id !== secId);
    const nextSchedules = { ...extractSectionSchedules(base) };
    delete nextSchedules[secId];
    const payload = buildCleanedPayload({
      ...base,
      customBlocks: nextCustom,
      sectionsOrder: nextOrder,
      hiddenSections: nextHidden,
      sectionSchedules: nextSchedules,
    });
    await onSaveSettings(payload);
    showToast('Copie du bloc supprimée.');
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
        showToast('Choisis une date et une heure futures.');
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
    await onSaveSettings(payload);
    setDisableModalState(null);
    setNowMs(Date.now());
    showToast(
      scheduleMs
        ? `Bloc désactivé. Réapparition prévue le ${formatFrenchSchedule(
            scheduleMs
          )}.`
        : 'Bloc désactivé manuellement.'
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
    await onSaveSettings(payload);
    setNowMs(Date.now());
    showToast('Bloc réactivé sur la page d’accueil !');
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
    await onSaveSettings(payload);
    showToast(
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

  const handleUploadNoveltyImage = async (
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
        noveltiesProducts: (b.noveltiesProducts || []).map(
          (p: HomeNoveltyProduct, idx: number) =>
            idx === index ? { ...p, imageUrl: dataUrl, hideImage: false } : p
        ),
      }));
      setBrokenImages((prev) => ({
        ...prev,
        [`novelty-${secId}-${index}`]: false,
      }));
      showToast('Photo de nouveauté mise à jour.');
    } catch (err) {
      console.error(err);
      showToast('Impossible de traiter cette image.');
    } finally {
      e.target.value = '';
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
          {/* BOUTIQUE SCALLOPED AWNING */}
          <div className="relative w-full select-none" aria-hidden="true">
            <div
              className="h-7 sm:h-9 w-full"
              style={{
                background: isWinter
                  ? 'repeating-linear-gradient(90deg, #B82E3D 0px, #B82E3D 34px, #FBF4E4 34px, #FBF4E4 68px)'
                  : 'repeating-linear-gradient(90deg, #C83E4D 0px, #C83E4D 34px, #FBF2DE 34px, #FBF2DE 68px)',
              }}
            />
            <div
              className="h-3.5 sm:h-4 w-full overflow-hidden flex"
              style={{ marginTop: '-1px' }}
            >
              <div
                className="w-full h-full"
                style={{
                  backgroundImage: isWinter
                    ? 'radial-gradient(circle at 17px 0, #B82E3D 17px, transparent 17.5px), radial-gradient(circle at 51px 0, #FBF4E4 17px, transparent 17.5px)'
                    : 'radial-gradient(circle at 17px 0, #C83E4D 17px, transparent 17.5px), radial-gradient(circle at 51px 0, #FBF2DE 17px, transparent 17.5px)',
                  backgroundSize: '68px 16px',
                  backgroundRepeat: 'repeat-x',
                }}
              />
            </div>

            {blockData.showGarland !== false &&
              (isWinter ? (
                <FestivePineGarland />
              ) : (
                <svg
                  viewBox="0 0 1200 44"
                  preserveAspectRatio="none"
                  className="w-full h-6 sm:h-8 block pointer-events-none"
                >
                  <path
                    d="M 18 6 Q 160 32 300 10 Q 450 32 600 10 Q 750 32 900 10 Q 1040 32 1182 6"
                    fill="none"
                    stroke="#3A6B5C"
                    strokeWidth="2"
                  />
                  <circle cx="160" cy="21" r="5" fill="#E6A5B0" />
                  <circle cx="300" cy="11" r="4.5" fill="#E3BC67" />
                  <circle cx="450" cy="21" r="5.5" fill="#3A6B5C" />
                  <circle cx="600" cy="11" r="4.5" fill="#E6A5B0" />
                  <circle cx="750" cy="21" r="5" fill="#E3BC67" />
                  <circle cx="900" cy="11" r="5.5" fill="#3A6B5C" />
                  <circle cx="1040" cy="21" r="4.5" fill="#E6A5B0" />
                </svg>
              ))}
          </div>

          <div className="px-4 sm:px-8 pt-2 pb-2 flex flex-col sm:flex-row sm:items-end justify-between gap-2 text-center sm:text-left relative">
            <div className="space-y-0.5 w-full">
              <h2
                className={`font-editorial text-xl sm:text-2xl font-bold leading-tight ${
                  isWinter ? 'text-[#21463A]' : 'text-[#6E3B63]'
                }`}
              >
                {blockData.vitrineTitle}
              </h2>
              {blockData.vitrineSubtitle && (
                <p className="text-sm text-[#5C534A]">
                  {tutoieLegacyHomeText(blockData.vitrineSubtitle)}
                </p>
              )}
            </div>
          </div>

          <div className="px-4 sm:px-8 pt-4 sm:pt-6 pb-5 sm:pb-6">
            <div
              className={`grid ${gridColsClass} gap-x-4 sm:gap-x-6 gap-y-6 sm:gap-y-7 items-end`}
            >
              {products.map((product, idx) => {
                const tagStyle =
                  TAG_COLOR_STYLES[product.tagColor || 'emerald'] ||
                  TAG_COLOR_STYLES.emerald;
                const imgKey = `product-${secId}-${idx}`;
                const productImgSrc =
                  !product.hideImage && !brokenImages[imgKey] && product.imageUrl
                    ? product.imageUrl
                    : '';
                const linkProps = getShopLinkProps(product.productUrl, '#boutique');

                return (
                  <a
                    key={product.id || idx}
                    {...linkProps}
                    className={`group flex flex-col items-center text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E4D] rounded-2xl transition-transform duration-200 hover:-translate-y-1 ${
                      product.elevated ? 'lg:-translate-y-3' : ''
                    }`}
                  >
                    <div className="relative w-full max-w-[225px] mx-auto px-2">
                      {product.priceLabel && (
                        <div
                          className={`absolute top-0 right-5 sm:right-6 -mt-[3px] z-20 flex flex-col items-center pointer-events-none ${
                            swingActive ? 'animate-price-tag-swing' : ''
                          }`}
                          style={
                            swingActive
                              ? {
                                  animationDelay: `${(idx % 4) * 0.45}s`,
                                  animationDuration: `${3.1 + (idx % 3) * 0.35}s`,
                                }
                              : undefined
                          }
                        >
                          <span
                            className={`w-2 h-2 rounded-full bg-white border-2 ${tagStyle.border} shadow-2xs`}
                          />
                          <span
                            className={`w-[2px] h-1.5 sm:h-2 -mt-0.5 ${tagStyle.cord}`}
                          />
                          <span
                            className={`-mt-0.5 bg-white border-2 ${tagStyle.border} ${tagStyle.text} px-3 sm:px-3.5 py-0.5 sm:py-1 rounded-xl shadow-md font-editorial font-bold tabular-nums text-sm sm:text-base whitespace-nowrap ${
                              swingActive
                                ? ''
                                : 'rotate-[3deg] group-hover:rotate-0 transition-transform duration-200'
                            }`}
                          >
                            {product.priceLabel}
                          </span>
                        </div>
                      )}

                      <div className="aspect-square w-full rounded-2xl overflow-hidden bg-[#F4EBE4] border border-[#EAE0D5] shadow-sm group-hover:shadow-md transition-shadow">
                        {productImgSrc ? (
                          <img
                            src={productImgSrc}
                            alt={product.name}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setBrokenImages((prev) => ({
                                ...prev,
                                [imgKey]: true,
                              }))
                            }
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                          />
                        ) : (
                          <GiftCardIllustration />
                        )}
                      </div>
                    </div>

                    <div className="pt-3 px-1 space-y-0.5">
                      <h3
                        className={`font-editorial text-[15px] sm:text-[19px] font-bold transition-colors leading-tight ${
                          isWinter
                            ? 'text-[#21463A] group-hover:text-[#B82E3D]'
                            : 'text-[#6E3B63] group-hover:text-[#C83E4D]'
                        }`}
                      >
                        {product.name}
                      </h3>
                      {product.subtitle && (
                        <p className="text-sm font-medium text-[#3A6B5C] leading-snug">
                          {product.subtitle}
                        </p>
                      )}
                      <span className="inline-flex items-center gap-1 pt-0.5 text-sm font-semibold text-[#C83E4D] group-hover:underline">
                        <span>Commander</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </a>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    );
  };

  const renderAdventSection = (blockData: Record<string, any>) => {
    const doorsList = scrambledAdventDays;
    const badgeText = blockData.adventBlockBadge || 'LA DOUCEUR DU JOUR';
    const titleText =
      tutoieLegacyHomeText(blockData.adventBlockTitle) ||
      'Ouvre la boule du jour pour découvrir ton petit rituel.';

    const starDay =
      doorsList.find((d) => d.day === 24) ||
      sortedAdventDays.find((d) => d.day === 24) ||
      sortedAdventDays[23];
    const ornamentDays = doorsList.filter((d) => d.day !== 24);
    const ornamentRows: AdventDay[][] = [
      ornamentDays.slice(0, 2),
      ornamentDays.slice(2, 5),
      ornamentDays.slice(5, 10),
      ornamentDays.slice(10, 16),
      ornamentDays.slice(16, 23),
    ];
    const ornamentRowOffsets = [0, 2, 5, 10, 16];

    const starAvail = getAdventDayAvailability(starDay);
    const isStarShaking = shakingAdventDay === starDay.day;

    return (
      <section className="scroll-mt-8 py-2">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] xl:grid-cols-[1fr_340px] gap-6 lg:gap-10 items-center">
          {/* LEFT: ILLUSTRATED CHRISTMAS TREE WITH STAR (24) & BAUBLES (1-23) */}
          <div
            className={`relative rounded-[28px] border px-2 py-5 sm:px-8 sm:py-8 shadow-sm overflow-hidden flex flex-col items-center justify-center ${
              isWinter
                ? 'bg-gradient-to-b from-[#F3F8FA] via-[#FFFFFF] to-[#EEF5F1] border-[#D4E0DC]'
                : 'bg-gradient-to-b from-[#FFFDF9] via-[#FFF9F4] to-[#F7F1EB] border-[#E5DDD0]'
            }`}
          >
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

            {/* Tree Wrapper */}
            <div className="relative z-10 w-full max-w-[660px] mx-auto flex flex-col items-center">
              {/* SVG Layered Evergreen Tree Silhouette Behind Baubles */}
              <svg
                viewBox="0 0 640 460"
                preserveAspectRatio="none"
                className="absolute inset-x-0 top-6 bottom-0 w-full h-[calc(100%-1.5rem)] pointer-events-none select-none drop-shadow-sm"
                aria-hidden="true"
              >
                {/* Snowy Ground Base */}
                <ellipse cx="320" cy="442" rx="235" ry="15" fill="#DCEAE3" opacity="0.8" />
                {/* Wooden Tree Trunk */}
                <rect x="292" y="388" width="56" height="52" rx="8" fill="#7D5338" />
                <rect x="300" y="392" width="12" height="44" rx="4" fill="#926447" opacity="0.5" />

                {/* Tier 4 (Bottom Widest Bough) */}
                <path
                  d="M320 205 L595 398 Q560 412 520 404 Q465 418 415 406 Q365 418 320 408 Q275 418 225 406 Q175 418 120 404 Q80 412 45 398 Z"
                  fill="#1C4D3E"
                />
                {/* Tier 3 */}
                <path
                  d="M320 135 L535 316 Q495 328 455 320 Q400 332 355 322 Q320 330 285 322 Q240 332 185 320 Q145 328 105 316 Z"
                  fill="#215847"
                />
                {/* Tier 2 */}
                <path
                  d="M320 70 L465 224 Q425 236 385 228 Q350 236 320 229 Q290 236 255 228 Q215 236 175 224 Z"
                  fill="#266450"
                />
                {/* Tier 1 (Top Bough) */}
                <path
                  d="M320 12 L405 130 Q365 140 320 133 Q275 140 235 130 Z"
                  fill="#2C705A"
                />

                {/* Warm Golden Garland Ribbons Across Tree */}
                <path
                  d="M250 112 Q320 142 390 112"
                  fill="none"
                  stroke="#DFB342"
                  strokeWidth="2.2"
                  strokeDasharray="5 6"
                  opacity="0.7"
                />
                <path
                  d="M195 206 Q320 245 445 206"
                  fill="none"
                  stroke="#DFB342"
                  strokeWidth="2.2"
                  strokeDasharray="5 6"
                  opacity="0.7"
                />
                <path
                  d="M135 298 Q320 344 505 298"
                  fill="none"
                  stroke="#DFB342"
                  strokeWidth="2.2"
                  strokeDasharray="5 6"
                  opacity="0.7"
                />
                <path
                  d="M78 386 Q320 426 562 386"
                  fill="none"
                  stroke="#DFB342"
                  strokeWidth="2.2"
                  strokeDasharray="5 6"
                  opacity="0.65"
                />
              </svg>

              {/* DAY 24: GOLDEN TREE TOPPER STAR */}
              <div className="relative z-20 mb-2 sm:mb-3 flex justify-center w-full">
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

              {/* DAYS 1-23: 5 WIDENING ROWS OF HANGING BAUBLES */}
              <div className="relative z-20 w-full flex flex-col items-center gap-3.5 sm:gap-5 md:gap-6 pb-7 sm:pb-11">
                {ornamentRows.map((row, rowIdx) => (
                  <div
                    key={rowIdx}
                    className="flex items-center justify-center gap-1.5 min-[380px]:gap-2 sm:gap-5 md:gap-6 max-w-full"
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
                          className={`group relative w-8 h-8 min-[380px]:w-9 min-[380px]:h-9 sm:w-11 sm:h-11 md:w-12 md:h-12 shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FBE192] rounded-full transition-transform duration-150 ${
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

          {/* RIGHT: CRIMSON COMPANION CARD */}
          <div className="relative bg-[#B5354B] text-white rounded-[24px] px-6 py-7 sm:px-7 sm:py-8 shadow-md flex flex-col items-center justify-center text-center space-y-3.5">
            {/* Holly sprig & golden berries crown */}
            <svg
              viewBox="0 0 84 44"
              className="w-16 h-9 absolute -top-4 left-1/2 -translate-x-1/2 pointer-events-none select-none drop-shadow-xs"
              aria-hidden="true"
            >
              <path
                d="M42 26 C32 10, 14 8, 6 18 C18 24, 28 30, 42 26 Z"
                fill="#2E6450"
              />
              <path
                d="M42 26 C52 10, 70 8, 78 18 C66 24, 56 30, 42 26 Z"
                fill="#3C7B65"
              />
              <circle cx="38" cy="28" r="4.5" fill="#E3B346" />
              <circle cx="46" cy="28" r="4.5" fill="#D59D2C" />
              <circle cx="42" cy="23" r="4.8" fill="#F4C752" />
            </svg>

            {badgeText && (
              <span className="inline-block bg-[#FDF3DF] text-[#215847] px-3.5 py-1 rounded-full text-[10px] sm:text-[11px] font-extrabold tracking-widest uppercase shadow-2xs">
                {badgeText}
              </span>
            )}

            <h3 className="font-editorial text-lg sm:text-[21px] font-bold leading-snug text-white text-balance">
              {titleText}
            </h3>

            <p className="text-xs sm:text-sm font-semibold italic text-[#F8D06B]">
              {openedAdventCount} / 24 douceurs ouvertes
            </p>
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
            href="https://jeux.stickyandkawaii.eu/"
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

    return (
      <section
        className={`bg-white border rounded-[28px] overflow-hidden shadow-2xs ${
          isWinter ? 'border-[#D4E0DC]' : 'border-[#E5DDD0]'
        }`}
      >
        <div
          className={`grid grid-cols-1 ${
            showHeroImage ? 'md:grid-cols-12 items-stretch' : 'items-center'
          }`}
        >
          {/* TABLET & PC IMAGE COLUMN (IF IMAGE ON LEFT) - ADAPTS TO TEXT BLOCK HEIGHT */}
          {showHeroImage && imageOnLeft && (
            <div className="hidden md:block md:col-span-5 relative">
              <div className="absolute inset-0 p-4 md:p-6 xl:p-8 flex items-center justify-center">
                <AdaptiveHeroImage
                  src={heroImgUrl as string}
                  alt={blockData.heroTitle || 'Sticky & Kawaii'}
                  onError={() =>
                    setBrokenImages((prev) => ({ ...prev, [imgKey]: true }))
                  }
                />
              </div>
            </div>
          )}

          {/* MAIN CONTENT COLUMN */}
          <div
            className={`${
              showHeroImage ? 'md:col-span-7' : 'w-full'
            } p-5 sm:p-7 md:p-8 xl:p-10 flex flex-col justify-center gap-3.5 sm:gap-4 relative`}
          >
            {isWinter && (
              <HollySprigCorner className="absolute top-3 right-3 sm:top-5 sm:right-5 opacity-90" />
            )}

            {/* TITLE: CLEAN MODERN SANS-SERIF, FULL WIDTH WITH PADDING-RIGHT ON MOBILE TO AVOID HOLLY CORNER */}
            <h2 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-black text-slate-900 tracking-tight leading-snug w-full pr-14 sm:pr-16 md:pr-0">
              {tutoieLegacyHomeText(blockData.heroTitle)}
            </h2>

            {/* MOBILE ONLY: IMAGE PLACED DIRECTLY UNDER TITLE, CLEAN SEAMLESS WHITE */}
            {showHeroImage && (
              <div className="md:hidden w-full my-1 flex items-center justify-center">
                <img
                  src={heroImgUrl as string}
                  alt={blockData.heroTitle || 'Sticky & Kawaii'}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setBrokenImages((prev) => ({ ...prev, [imgKey]: true }))
                  }
                  className="w-full max-h-[340px] sm:max-h-[420px] object-contain rounded-xl drop-shadow-sm"
                />
              </div>
            )}

            {/* SUBTITLE: RICH PARAGRAPHS, BOLD, UNDERLINE, LISTS */}
            {blockData.heroSubtitle && (
              <RichTextRenderer
                content={tutoieLegacyHomeText(blockData.heroSubtitle)}
                paragraphClassName="text-sm sm:text-[15px] lg:text-base text-[#5C534A] leading-relaxed"
                className="w-full"
              />
            )}

            {/* BUTTONS: COMPACT ON SMARTPHONE, NICELY PROPORTIONED ON TABLET/PC WITH CRISP WHITE TEXT */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {blockData.heroPrimaryCtaLabel && (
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
              )}

              {renderSecondaryCta()}
            </div>
          </div>

          {/* TABLET & PC IMAGE COLUMN (IF IMAGE ON RIGHT) - ADAPTS TO TEXT BLOCK HEIGHT */}
          {showHeroImage && !imageOnLeft && (
            <div className="hidden md:block md:col-span-5 relative">
              <div className="absolute inset-0 p-4 md:p-6 xl:p-8 flex items-center justify-center">
                <AdaptiveHeroImage
                  src={heroImgUrl as string}
                  alt={blockData.heroTitle || 'Sticky & Kawaii'}
                  onError={() =>
                    setBrokenImages((prev) => ({ ...prev, [imgKey]: true }))
                  }
                />
              </div>
            </div>
          )}
        </div>
      </section>
    );
  };

  const renderNoveltiesSection = (secId: string, blockData: Record<string, any>) => {
    const novelties: HomeNoveltyProduct[] = blockData.noveltiesProducts || [];
    const cols = blockData.noveltiesColumns || 4;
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
            <h2
              className={`font-editorial text-xl sm:text-2xl font-semibold ${
                isWinter ? 'text-[#21463A]' : 'text-[#1E1B18]'
              }`}
            >
              {blockData.noveltiesTitle || 'Les Nouveautés de la boutique'}
            </h2>
            {blockData.noveltiesSubtitle && (
              <p className="text-sm text-[#5C534A]">
                {tutoieLegacyHomeText(blockData.noveltiesSubtitle)}
              </p>
            )}
          </div>

          {blockData.noveltiesCtaLabel && (
            <div className="shrink-0">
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
            </div>
          )}
        </div>

        {novelties.length === 0 ? (
          <div className="bg-white border border-[#E5DDD0] rounded-2xl p-6 text-center text-xs sm:text-sm text-[#5C534A]">
            Aucun produit configuré dans ce bloc pour le moment.
          </div>
        ) : (
          <div className={`grid ${gridColsClass} gap-3 sm:gap-4 items-stretch pt-1`}>
            {novelties.map((item, idx) => {
              const tagStyle =
                TAG_COLOR_STYLES[item.tagColor || 'rose'] ||
                TAG_COLOR_STYLES.rose;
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
                  className={`group relative bg-white border rounded-2xl shadow-2xs hover:shadow-md transition-all flex flex-col justify-between focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E4D] ${
                    isWinter
                      ? 'border-[#D6E0DF] hover:border-[#3A6B5C]/60'
                      : 'border-[#E5DDD0]'
                  }`}
                >
                  {item.priceLabel && (
                    <div
                      className={`absolute top-0 right-3 sm:right-4 -mt-[3px] z-20 flex flex-col items-center pointer-events-none ${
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
                        className={`w-2 h-2 rounded-full bg-white border-2 ${tagStyle.border} shadow-2xs`}
                      />
                      <span
                        className={`w-[2px] h-1.5 sm:h-2 -mt-0.5 ${tagStyle.cord}`}
                      />
                      <span
                        className={`-mt-0.5 bg-white border-2 ${tagStyle.border} ${tagStyle.text} px-2.5 sm:px-3.5 py-0.5 sm:py-1 rounded-xl shadow-md font-editorial font-bold tabular-nums text-xs sm:text-sm whitespace-nowrap ${
                          swingActive ? '' : 'rotate-[3deg]'
                        }`}
                      >
                        {item.priceLabel}
                      </span>
                    </div>
                  )}

                  <div>
                    {showPhoto && (
                      <div
                        className={`aspect-[16/10] w-full overflow-hidden rounded-t-2xl border-b relative ${
                          isWinter
                            ? 'bg-[#F3F7FA] border-[#DCE4E8]'
                            : 'bg-[#FAF7F2] border-[#E5DDD0]'
                        }`}
                      >
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenImages((prev) => ({
                              ...prev,
                              [imgKey]: true,
                            }))
                          }
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                        />
                        {isWinter && (
                          <div
                            className="absolute inset-x-0 bottom-0 h-1.5 bg-gradient-to-t from-white/75 to-transparent pointer-events-none"
                            aria-hidden="true"
                          />
                        )}
                      </div>
                    )}

                    <div className={`p-2.5 sm:p-4 space-y-1 sm:space-y-1.5 ${!showPhoto ? 'pt-10 sm:pt-11' : ''}`}>
                      <h3
                        className={`font-editorial text-[13px] sm:text-[17px] font-semibold transition-colors leading-snug line-clamp-2 ${
                          isWinter
                            ? 'text-[#21463A] group-hover:text-[#B82E3D]'
                            : 'text-[#1E1B18] group-hover:text-[#C83E4D]'
                        }`}
                      >
                        {item.name}
                      </h3>
                      {item.description && (
                        <p className="hidden sm:block text-sm text-[#5C534A] leading-relaxed line-clamp-2">
                          {tutoieLegacyHomeText(item.description)}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="px-2.5 pb-2.5 sm:px-4 sm:pb-4 pt-1">
                    <span
                      className={`w-full py-2 px-2.5 sm:px-3.5 text-white text-xs sm:text-[13px] font-semibold rounded-xl transition-colors inline-flex items-center justify-center gap-1 min-h-[36px] sm:min-h-[38px] ${
                        isWinter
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
                      <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                    </span>
                  </div>
                </a>
              );
            })}
          </div>
        )}
      </section>
    );
  };

  const renderPillarsSection = (blockData: Record<string, any>) => (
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
        <h2
          className={`font-editorial text-xl sm:text-2xl font-bold leading-tight text-balance ${
            isWinter ? 'text-[#21463A]' : 'text-[#1E1B18]'
          }`}
        >
          {blockData.pillarsTitle ||
            'Pourquoi commander chez Sticky & Kawaii ?'}
        </h2>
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
              <h3
                className={`font-editorial text-sm sm:text-base font-bold leading-snug ${
                  isWinter ? 'text-[#21463A]' : 'text-[#6E3B63]'
                }`}
              >
                {pillar.title}
              </h3>
              <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed">
                {tutoieLegacyHomeText(pillar.description)}
              </p>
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

  const renderUniversesSection = (blockData: Record<string, any>) => {
    const cards: HomeUniverseCard[] =
      Array.isArray(blockData.universeCards) &&
      blockData.universeCards.length > 0
        ? blockData.universeCards
        : DEFAULT_HOME_SETTINGS.universeCards || [];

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
            <h2
              className={`font-editorial text-xl sm:text-2xl font-bold leading-tight ${
                isWinter ? 'text-[#21463A]' : 'text-[#1E1B18]'
              }`}
            >
              {tutoieLegacyHomeText(blockData.spacesTitle) ||
                'Prolonge la magie en ligne'}
            </h2>
            {blockData.spacesSubtitle && (
              <p className="text-sm text-[#5C534A]">
                {tutoieLegacyHomeText(blockData.spacesSubtitle)}
              </p>
            )}
          </div>
        </div>

        {/* Mobile (< md): compact buttons opening configurable detail popup */}
        <div className={`grid md:hidden ${mobileGridClass} gap-2`}>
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

        {/* Tablet & Desktop (md+): full configurable cards */}
        <div className={`hidden md:grid ${desktopGridClass} gap-4 lg:gap-5 items-stretch`}>
          {cards.map((card, idx) => {
            const st = getUniverseCardStyle(card.themeColor);
            return (
              <article
                key={card.id || idx}
                className={`bg-white border rounded-2xl p-4 lg:p-5 flex flex-col justify-between gap-4 shadow-2xs ${
                  isWinter ? 'border-[#D4E0DC]' : 'border-[#E5DDD0]'
                }`}
              >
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
                  <h3 className="font-editorial text-base lg:text-lg font-bold text-[#1E1B18] leading-snug">
                    {card.title}
                  </h3>
                  {card.description && (
                    <p className="text-[13px] lg:text-sm text-[#5C534A] leading-relaxed">
                      {card.description}
                    </p>
                  )}
                </div>

                {card.action === 'url' ? (
                  <a
                    {...getShopLinkProps(card.customUrl, '#boutique')}
                    className={`w-full py-2.5 px-3 lg:px-4 ${st.btnClass} text-white text-sm font-semibold rounded-xl transition-colors inline-flex items-center justify-center gap-1.5 min-h-[40px]`}
                  >
                    <span>{card.ctaLabel || 'Découvrir'}</span>
                    <ChevronRight className="w-4 h-4 shrink-0" />
                  </a>
                ) : card.action === 'games' ? (
                  <a
                    href="https://jeux.stickyandkawaii.eu/"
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
              </article>
            );
          })}
        </div>
      </section>
    );
  };

  const splitClubPriceParts = (rawPrice: string) => {
    const trimmed = (rawPrice || '').trim();
    const slashIdx = trimmed.indexOf('/');
    if (slashIdx > 0) {
      return {
        main: trimmed.slice(0, slashIdx).trim(),
        period: trimmed.slice(slashIdx).trim(),
      };
    }
    return { main: trimmed, period: '' };
  };

  const renderClubFormulasSection = (
    secId: string,
    blockData: Record<string, any>
  ) => {
    const formulas: MailClubFormula[] =
      Array.isArray(blockData.clubFormulas) && blockData.clubFormulas.length > 0
        ? blockData.clubFormulas
        : defaultClubFormulasBlock.clubFormulas || [];

    const hasHeader = Boolean(
      blockData.clubFormulasEyebrow ||
        blockData.clubFormulasTitle ||
        blockData.clubFormulasSubtitle ||
        blockData.clubFormulasCtaLabel
    );

    return (
      <section
        className={`relative rounded-[28px] border px-4 py-6 sm:px-8 sm:py-8 lg:px-10 lg:py-9 space-y-6 sm:space-y-7 shadow-sm overflow-hidden scroll-mt-8 ${
          isWinter
            ? 'bg-gradient-to-b from-[#F4F9F7] via-[#FFFFFF] to-[#EDF4F0] border-[#D4E0DC]'
            : 'bg-gradient-to-b from-[#FCF7F1] to-[#F7EFE6] border-[#E5DDD0]'
        }`}
      >
        {hasHeader && (
          <div className="relative z-10 space-y-1.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="min-w-0 space-y-0.5">
                {blockData.clubFormulasEyebrow && (
                  <p
                    className={`text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.07em] ${
                      isWinter ? 'text-[#21463A]' : 'text-[#B5354B]'
                    }`}
                  >
                    {blockData.clubFormulasEyebrow}
                  </p>
                )}
                {blockData.clubFormulasTitle && (
                  <h2
                    className={`font-editorial text-2xl sm:text-[28px] font-bold leading-tight ${
                      isWinter ? 'text-[#21463A]' : 'text-[#1E1B18]'
                    }`}
                  >
                    {blockData.clubFormulasTitle}
                  </h2>
                )}
              </div>

              {blockData.clubFormulasCtaLabel && (
                <div className="shrink-0">
                  <button
                    type="button"
                    onClick={onSwitchToMailClub}
                    className={`px-4 py-2 bg-white hover:bg-[#FAF7F2] border text-[13px] font-bold rounded-full shadow-2xs transition-colors inline-flex items-center gap-1.5 min-h-[38px] cursor-pointer ${
                      isWinter
                        ? 'border-[#C9D8D3] text-[#21463A] hover:text-[#B82E3D]'
                        : 'border-[#D6CEC2] text-[#1E1B18] hover:text-[#C83E4D]'
                    }`}
                  >
                    <span>{blockData.clubFormulasCtaLabel}</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {blockData.clubFormulasSubtitle && (
              <p className="w-full text-sm text-[#5C534A] leading-relaxed">
                {blockData.clubFormulasSubtitle}
              </p>
            )}
          </div>
        )}

        <div
          className={`relative z-10 grid grid-cols-1 ${
            formulas.length > 1 ? 'lg:grid-cols-2' : 'max-w-2xl mx-auto'
          } gap-8 sm:gap-7 lg:gap-8 pt-3 items-stretch`}
        >
          {formulas.map((formula, idx) => {
            const defaultImg =
              idx % 2 === 0
                ? DEFAULT_MAIL_CLUB_IMAGES.formula1
                : DEFAULT_MAIL_CLUB_IMAGES.formula2;
            const imgKey = `club-${secId}-${idx}`;
            const imgSrc =
              !formula.hideImage &&
              !brokenImages[imgKey] &&
              (formula.imageUrl || defaultImg);

            const cardTheme: 'crimson' | 'pine' =
              formula.colorTheme || (idx % 2 === 0 ? 'crimson' : 'pine');
            const isCrimson = cardTheme === 'crimson';

            const giftTagText =
              formula.giftTagLabel !== undefined
                ? formula.giftTagLabel
                : 'À offrir ou à s’offrir';
            const subBadgeText =
              formula.subscriptionBadge !== undefined
                ? formula.subscriptionBadge
                : 'ABONNEMENT';
            const oneShotBadgeText =
              formula.oneShotBadge !== undefined
                ? formula.oneShotBadge
                : 'SANS ABONNEMENT';

            const fallbackOneShotOptions =
              idx % 2 === 0
                ? [
                    { label: 'À l’unité', price: '11,90 €' },
                    { label: 'Pack 3 mois', price: '32,90 €' },
                  ]
                : [{ label: 'À l’unité', price: '15,90 €' }];
            const oneShotOptions = Array.isArray(formula.oneShotOptions)
              ? formula.oneShotOptions
              : fallbackOneShotOptions;

            const oneShotNote =
              formula.oneShotNote !== undefined
                ? formula.oneShotNote
                : idx % 2 === 1
                ? 'L’enquête de décembre seule'
                : '';

            const oneShotCtaLabel =
              formula.oneShotCtaLabel ||
              (idx % 2 === 0 ? 'Je choisis' : 'Je l’achète');
            const subLinkProps = getShopLinkProps(formula.ctaUrl, '#boutique');
            const oneShotLinkProps = getShopLinkProps(
              formula.oneShotCtaUrl || formula.ctaUrl,
              '#boutique'
            );
            const priceParts = splitClubPriceParts(formula.priceLabel);

            return (
              <article
                key={formula.id || idx}
                className="relative bg-white rounded-[28px] border-[2.5px] border-[#DFB34C] shadow-[0_10px_28px_rgba(128,82,62,0.08)] pt-6 sm:pt-7 px-5 sm:px-6 pb-5 sm:pb-6 flex flex-col justify-between"
              >
                <ClubFormulaTopDecor theme={cardTheme} />

                <div>
                  {imgSrc && (
                    <div className="aspect-[16/10] w-full rounded-2xl overflow-hidden relative bg-[#FAF7F2]">
                      <img
                        src={imgSrc}
                        alt={formula.name}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenImages((prev) => ({
                            ...prev,
                            [imgKey]: true,
                          }))
                        }
                        className="w-full h-full object-cover transition-transform duration-300 hover:scale-[1.03]"
                      />
                      {giftTagText && (
                        <div className="absolute top-0 right-3.5 sm:right-4 flex flex-col items-center z-10 pointer-events-none select-none">
                          <span
                            className={`w-[1.5px] h-3 sm:h-3.5 ${
                              isCrimson ? 'bg-[#B5354B]' : 'bg-[#2C6850]'
                            }`}
                          />
                          <span
                            className={`px-3 py-1 rounded-xl bg-white border-[1.5px] italic font-semibold text-xs sm:text-[13px] shadow-xs whitespace-nowrap ${
                              isCrimson
                                ? 'border-[#B5354B] text-[#9E2D40]'
                                : 'border-[#2C6850] text-[#245A44]'
                            }`}
                          >
                            {giftTagText}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {!imgSrc && giftTagText && (
                    <div className="mb-3 flex justify-end">
                      <span
                        className={`px-3 py-1 rounded-xl bg-white border-[1.5px] italic font-semibold text-xs whitespace-nowrap ${
                          isCrimson
                            ? 'border-[#B5354B] text-[#9E2D40]'
                            : 'border-[#2C6850] text-[#245A44]'
                        }`}
                      >
                        {giftTagText}
                      </span>
                    </div>
                  )}

                  <div className={`${imgSrc ? 'mt-4' : ''} space-y-1.5`}>
                    {formula.badge && (
                      <p
                        className={`text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.06em] ${
                          isCrimson ? 'text-[#B5354B]' : 'text-[#2C6850]'
                        }`}
                      >
                        {formula.badge}
                      </p>
                    )}

                    <h3 className="font-editorial text-2xl sm:text-[28px] font-bold text-[#4A272E] leading-tight">
                      {formula.name}
                    </h3>

                    {formula.description && (
                      <p className="text-[13px] sm:text-sm text-[#6B5458] leading-relaxed">
                        {formula.description}
                      </p>
                    )}
                  </div>
                </div>

                {/* Two side-by-side purchase panels */}
                <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-stretch">
                  {/* Left: Abonnement */}
                  <div
                    className={`rounded-2xl p-4 flex flex-col justify-between gap-3.5 ${
                      isCrimson ? 'bg-[#FCECEE]' : 'bg-[#E8F4EE]'
                    }`}
                  >
                    <div>
                      {subBadgeText && (
                        <span
                          className={`inline-flex items-center px-3 py-1 rounded-full bg-white text-[10px] font-extrabold uppercase tracking-[0.06em] shadow-[0_1px_2px_rgba(0,0,0,0.04)] ${
                            isCrimson ? 'text-[#B5354B]' : 'text-[#2C6850]'
                          }`}
                        >
                          {subBadgeText}
                        </span>
                      )}

                      <div className="mt-3 flex flex-wrap items-baseline gap-1">
                        <span
                          className={`font-editorial text-2xl sm:text-[26px] font-extrabold tabular-nums leading-none ${
                            isCrimson ? 'text-[#B5354B]' : 'text-[#2C6850]'
                          }`}
                        >
                          {priceParts.main}
                        </span>
                        {priceParts.period && (
                          <span className="text-xs font-semibold text-[#5E474C]">
                            {priceParts.period}
                          </span>
                        )}
                      </div>

                      {formula.billingNote && (
                        <p className="mt-1.5 text-xs text-[#6B5458] leading-snug">
                          {formula.billingNote}
                        </p>
                      )}
                    </div>

                    <a
                      {...subLinkProps}
                      className={`w-full py-2.5 px-4 rounded-full text-xs sm:text-[13px] font-bold text-white text-center inline-flex items-center justify-center transition-all min-h-[40px] ${
                        isCrimson
                          ? 'bg-[#B5354B] hover:bg-[#9E2B3F] shadow-[0_3px_0_#8B2235]'
                          : 'bg-[#306A52] hover:bg-[#255541] shadow-[0_3px_0_#1D4434]'
                      }`}
                    >
                      {formula.ctaLabel || "Je m'abonne"}
                    </a>
                  </div>

                  {/* Right: Sans Abonnement */}
                  <div className="rounded-2xl p-4 bg-white border-2 border-dashed border-[#DFB34C] flex flex-col justify-between gap-3.5">
                    <div>
                      {oneShotBadgeText && (
                        <p className="text-[10px] font-extrabold uppercase tracking-[0.06em] text-[#5C464A] text-center">
                          {oneShotBadgeText}
                        </p>
                      )}

                      {oneShotOptions.length > 0 && (
                        <div className="mt-3 space-y-2">
                          {oneShotOptions.map((opt, optIdx) => (
                            <div
                              key={optIdx}
                              className="flex items-baseline justify-between gap-2"
                            >
                              <span className="text-xs sm:text-[13px] font-bold text-[#5C464A] leading-tight">
                                {opt.label}
                              </span>
                              <span className="font-editorial text-base sm:text-[17px] font-extrabold text-[#4A272E] tabular-nums shrink-0 leading-none">
                                {opt.price}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {oneShotNote && (
                        <p className="mt-2 text-[11px] sm:text-xs text-[#7B6569] leading-snug">
                          {oneShotNote}
                        </p>
                      )}
                    </div>

                    <a
                      {...oneShotLinkProps}
                      className={`w-full py-2.5 px-4 rounded-full bg-white text-xs sm:text-[13px] font-bold text-center inline-flex items-center justify-center border-2 transition-colors min-h-[40px] ${
                        isCrimson
                          ? 'border-[#EEB9C2] text-[#B5354B] hover:bg-[#FCECEE] hover:border-[#B5354B]'
                          : 'border-[#BBE0CE] text-[#2C6850] hover:bg-[#E8F4EE] hover:border-[#2C6850]'
                      }`}
                    >
                      {oneShotCtaLabel}
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    );
  };

  const renderPublicSection = (secId: string) => {
    const resolved = resolveBlockTypeAndData(secId, activeData);
    if (!resolved) return null;
    const blockData = resolved.customBlock || activeData;

    switch (resolved.type) {
      case 'vitrine':
        return renderVitrineSection(secId, blockData);
      case 'advent':
        return renderAdventSection(blockData);
      case 'novelties':
        return renderNoveltiesSection(secId, blockData);
      case 'club_formulas':
        return renderClubFormulasSection(secId, blockData);
      case 'hero':
        return renderHeroSection(secId, blockData);
      case 'pillars':
        return renderPillarsSection(blockData);
      case 'universes':
        return renderUniversesSection(blockData);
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
    const novelties: HomeNoveltyProduct[] = b.noveltiesProducts || [];

    const addNovItem = () => {
      if (novelties.length >= 12) return;
      const colorRotation: HomeTagColor[] = ['rose', 'emerald', 'amber', 'teal'];
      const nextColor = colorRotation[novelties.length % colorRotation.length];
      updateBlock(secId, (prev) => ({
        ...prev,
        noveltiesProducts: [
          ...(prev.noveltiesProducts || []),
          {
            id: `nov-${Date.now()}`,
            name: 'Nouvelle création de l’atelier',
            description:
              'Décris en une phrase cette nouveauté pour donner envie de la commander.',
            priceLabel: '9,90 €',
            imageUrl: DEFAULT_HOME_IMAGES.product2,
            productUrl: '#boutique/collections-actuelles',
            ctaLabel: 'Voir la fiche produit',
            tagColor: nextColor,
            hideImage: false,
          },
        ],
      }));
    };

    const removeNovItem = (index: number) => {
      if (novelties.length <= 1) return;
      updateBlock(secId, (prev) => ({
        ...prev,
        noveltiesProducts: (prev.noveltiesProducts || []).filter(
          (_: any, i: number) => i !== index
        ),
      }));
    };

    const moveNovItem = (index: number, dir: -1 | 1) => {
      const target = index + dir;
      if (target < 0 || target >= novelties.length) return;
      updateBlock(secId, (prev) => {
        const next = [...(prev.noveltiesProducts || [])];
        [next[index], next[target]] = [next[target], next[index]];
        return { ...prev, noveltiesProducts: next };
      });
    };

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
              Lien du bouton « Voir tout » (en _parent)
            </label>
            <input
              type="url"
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
          <div className="flex items-end pb-1.5">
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
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-[#1E1B18] flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#C83E4D]" />
                <span>Produits présentés ({novelties.length})</span>
              </h4>
              <p className="text-xs text-[#6E655B]">
                Chaque carte et son bouton ouvrent la fiche produit directement en <strong>_parent</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={addNovItem}
              disabled={novelties.length >= 12}
              className="px-3.5 py-2 bg-[#C83E4D] hover:bg-[#A9313F] disabled:opacity-40 text-white text-xs font-semibold rounded-xl cursor-pointer inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Ajouter un produit</span>
            </button>
          </div>

          <div className="space-y-4">
            {novelties.map((item, idx) => (
              <div
                key={item.id || idx}
                className="p-4 sm:p-5 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E5DDD0]">
                  <span className="text-xs font-bold text-[#C83E4D]">
                    Produit #{idx + 1} · {item.name || 'Sans nom'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveNovItem(idx, -1)}
                      className="p-1.5 bg-white hover:bg-stone-100 disabled:opacity-30 border border-[#D6CEC2] rounded-lg text-[#37322D] cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === novelties.length - 1}
                      onClick={() => moveNovItem(idx, 1)}
                      className="p-1.5 bg-white hover:bg-stone-100 disabled:opacity-30 border border-[#D6CEC2] rounded-lg text-[#37322D] cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    {novelties.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeNovItem(idx)}
                        className="p-1.5 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg text-[#C83E4D] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                  <div className="lg:col-span-4 space-y-2.5">
                    {!item.hideImage && item.imageUrl ? (
                      <div className="aspect-[4/3] w-full max-w-[220px] rounded-xl overflow-hidden border border-[#D6CEC2] bg-white">
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="aspect-[4/3] w-full max-w-[220px] rounded-xl border border-dashed border-[#D6CEC2] bg-white flex flex-col items-center justify-center p-3 text-center text-[11px] text-[#6E655B]">
                        <EyeOff className="w-5 h-5 text-[#A8A29E] mb-1" />
                        <span>{item.hideImage ? 'Photo masquée' : 'Aucune photo'}</span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-1.5">
                      <label className="px-3 py-1.5 bg-[#1E1B18] hover:bg-[#C83E4D] text-white text-[11px] font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1.5">
                        <ImagePlus className="w-3.5 h-3.5" />
                        <span>Importer photo</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleUploadNoveltyImage(secId, idx, e)}
                          className="sr-only"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          updateBlock(secId, (p) => ({
                            ...p,
                            noveltiesProducts: (p.noveltiesProducts || []).map(
                              (prod: HomeNoveltyProduct, i: number) =>
                                i === idx
                                  ? { ...prod, hideImage: !prod.hideImage }
                                  : prod
                            ),
                          }))
                        }
                        className="px-2.5 py-1.5 bg-white hover:bg-stone-100 border border-[#D6CEC2] text-[#37322D] text-[11px] font-semibold rounded-lg cursor-pointer"
                      >
                        {item.hideImage ? 'Afficher photo' : 'Masquer photo'}
                      </button>
                    </div>

                    <div>
                      <label className="block text-[10px] font-semibold text-[#6E655B] mb-1">
                        Ou coller une URL d’image
                      </label>
                      <input
                        type="url"
                        value={item.imageUrl || ''}
                        placeholder="https://..."
                        onChange={(e) =>
                          updateBlock(secId, (p) => ({
                            ...p,
                            noveltiesProducts: (p.noveltiesProducts || []).map(
                              (prod: HomeNoveltyProduct, i: number) =>
                                i === idx
                                  ? {
                                      ...prod,
                                      imageUrl: e.target.value,
                                      hideImage: false,
                                    }
                                  : prod
                            ),
                          }))
                        }
                        className="w-full px-2.5 py-1.5 bg-white border border-[#D6CEC2] rounded-lg text-[11px] font-postal-mono text-[#1E1B18]"
                      />
                    </div>
                  </div>

                  <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                        Nom du produit *
                      </label>
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) =>
                          updateBlock(secId, (p) => ({
                            ...p,
                            noveltiesProducts: (p.noveltiesProducts || []).map(
                              (prod: HomeNoveltyProduct, i: number) =>
                                i === idx ? { ...prod, name: e.target.value } : prod
                            ),
                          }))
                        }
                        className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                        Prix sur l’étiquette
                      </label>
                      <input
                        type="text"
                        value={item.priceLabel}
                        onChange={(e) =>
                          updateBlock(secId, (p) => ({
                            ...p,
                            noveltiesProducts: (p.noveltiesProducts || []).map(
                              (prod: HomeNoveltyProduct, i: number) =>
                                i === idx
                                  ? { ...prod, priceLabel: e.target.value }
                                  : prod
                            ),
                          }))
                        }
                        className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs font-bold text-[#C83E4D]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                        Couleur de l’étiquette prix
                      </label>
                      <select
                        value={item.tagColor || 'rose'}
                        onChange={(e) =>
                          updateBlock(secId, (p) => ({
                            ...p,
                            noveltiesProducts: (p.noveltiesProducts || []).map(
                              (prod: HomeNoveltyProduct, i: number) =>
                                i === idx
                                  ? {
                                      ...prod,
                                      tagColor: e.target.value as HomeTagColor,
                                    }
                                  : prod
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
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                        Description courte
                      </label>
                      <textarea
                        rows={2}
                        value={item.description}
                        onChange={(e) =>
                          updateBlock(secId, (p) => ({
                            ...p,
                            noveltiesProducts: (p.noveltiesProducts || []).map(
                              (prod: HomeNoveltyProduct, i: number) =>
                                i === idx
                                  ? { ...prod, description: e.target.value }
                                  : prod
                            ),
                          }))
                        }
                        className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                        Lien vers la fiche produit (_parent) *
                      </label>
                      <input
                        type="url"
                        value={item.productUrl}
                        onChange={(e) =>
                          updateBlock(secId, (p) => ({
                            ...p,
                            noveltiesProducts: (p.noveltiesProducts || []).map(
                              (prod: HomeNoveltyProduct, i: number) =>
                                i === idx
                                  ? { ...prod, productUrl: e.target.value }
                                  : prod
                            ),
                          }))
                        }
                        className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs font-postal-mono text-[#1E1B18]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                        Texte du bouton sur la carte
                      </label>
                      <input
                        type="text"
                        value={item.ctaLabel || ''}
                        onChange={(e) =>
                          updateBlock(secId, (p) => ({
                            ...p,
                            noveltiesProducts: (p.noveltiesProducts || []).map(
                              (prod: HomeNoveltyProduct, i: number) =>
                                i === idx
                                  ? { ...prod, ctaLabel: e.target.value }
                                  : prod
                            ),
                          }))
                        }
                        className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18]"
                      />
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
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#37322D] mb-1">
              Badge en haut de la carte (rouge)
            </label>
            <input
              type="text"
              value={b.adventBlockBadge ?? 'LA DOUCEUR DU JOUR'}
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
                b.adventBlockTitle ??
                'Ouvre la boule du jour pour découvrir ton petit rituel.'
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
                ? [
                    { label: 'À l’unité', price: '11,90 €' },
                    { label: 'Pack 3 mois', price: '32,90 €' },
                  ]
                : [{ label: 'À l’unité', price: '15,90 €' }];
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
                            Lien abonnement (URL)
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

  return (
    <div
      className={`min-h-screen font-postal-sans text-[#1E1B18] flex flex-col overflow-x-clip relative ${
        isWinter
          ? 'bg-gradient-to-b from-[#EDF4F8] via-[#FAF6F4] to-[#F6EFE9]'
          : 'bg-[#F5EEFE]'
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
      />

      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#1E1B18] text-white px-4 py-3 rounded-xl text-xs font-semibold shadow-lg flex items-center gap-2 animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* ADMIN ACTION BAR */}
      {isAdmin && (
        <div className="bg-[#FAF7F2] border-b border-[#E5DDD0] relative z-30">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-2.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-semibold text-[#5C534A] inline-flex items-center gap-1.5">
                <Gift className="w-3.5 h-3.5 text-[#C83E4D]" />
                <span>Administration · Page d’accueil Boutique (#accueil)</span>
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {editMode ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setPreviewDraft((p) => !p)}
                      className="px-3 py-1.5 bg-white hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#37322D] text-xs font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1.5"
                    >
                      {previewDraft ? (
                        <>
                          <Edit3 className="w-3.5 h-3.5 text-[#C83E4D]" />
                          <span>Retour éditeur</span>
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5 text-[#532989]" />
                          <span>Aperçu avant enregistrement</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditMode(false);
                        setPreviewDraft(false);
                      }}
                      className="px-3 py-1.5 bg-white hover:bg-stone-100 border border-[#D6CEC2] text-[#37322D] text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      Annuler
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleQuickToggleWinterLive}
                      className={`px-3 py-1.5 border text-xs font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                        isWinter
                          ? 'bg-[#21463A] hover:bg-[#19372D] border-[#21463A] text-white'
                          : 'bg-white hover:bg-[#EFEAE1] border-[#D6CEC2] text-[#37322D]'
                      }`}
                    >
                      <Snowflake className="w-3.5 h-3.5" />
                      <span>
                        {isWinter
                          ? 'Déco : Noël & Hiver (active)'
                          : 'Activer déco Noël & Hiver'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => startEditing()}
                      className="px-3.5 py-1.5 bg-[#1E1B18] hover:bg-[#C83E4D] text-white text-xs font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Personnaliser &amp; réorganiser la page</span>
                    </button>
                    {onSwitchToShop && (
                      <button
                        type="button"
                        onClick={onSwitchToShop}
                        className="px-3 py-1.5 bg-white hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#37322D] text-xs font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <ShoppingBag className="w-3.5 h-3.5 text-[#C83E4D]" />
                        <span>Boutique (aperçu)</span>
                      </button>
                    )}
                    {onOpenShopBV && (
                      <button
                        type="button"
                        onClick={onOpenShopBV}
                        className="px-3 py-1.5 bg-[#532989] hover:bg-[#411E6E] text-white text-xs font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <span>Bureau Admin (BV)</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {!editMode && disabledBlocksForAdminBar.length > 0 && (
              <div className="p-2.5 bg-amber-50/90 border border-amber-200 rounded-xl flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold text-amber-900 inline-flex items-center gap-1.5 mr-1">
                  <EyeOff className="w-3.5 h-3.5 text-amber-700" />
                  <span>
                    Blocs désactivés ({disabledBlocksForAdminBar.length}) :
                  </span>
                </span>
                {disabledBlocksForAdminBar.map(
                  ({ secId, info, scheduleTs }) => (
                    <div
                      key={secId}
                      className="flex flex-wrap items-center gap-1.5 bg-white border border-amber-300 rounded-lg px-2.5 py-1 text-[11px]"
                    >
                      <span className="font-bold text-[#1E1B18]">
                        {info?.label}
                      </span>
                      <span className="text-amber-800 inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>
                          {scheduleTs
                            ? `Prévu le ${formatFrenchSchedule(scheduleTs)}`
                            : 'Réapparition manuelle'}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => openDisableModalLive(secId)}
                        className="px-2 py-0.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded text-[#37322D] font-semibold cursor-pointer"
                      >
                        Programmer
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickReactivateLive(secId)}
                        className="px-2 py-0.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-bold cursor-pointer inline-flex items-center gap-1"
                      >
                        <Eye className="w-3 h-3" />
                        <span>Réactiver</span>
                      </button>
                    </div>
                  )
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {isWinter && <FestivePineGarland />}

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-5 sm:py-7 space-y-6 sm:space-y-8 relative z-30">
        {editMode && !previewDraft ? (
          <form onSubmit={handleSave} className="space-y-6">
            {/* CLEAN AMBIANCE TOGGLE CARD */}
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4 sm:p-5 shadow-2xs">
              <div className="p-3.5 bg-[#F4F8F6] border border-[#D4E0DC] rounded-xl flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs font-bold text-[#21463A] inline-flex items-center gap-1.5">
                    <TreePine className="w-4 h-4" />
                    <span>Ambiance de la page :</span>
                  </span>
                  <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#D6CEC2] rounded-lg">
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          seasonalTheme: 'christmas_winter',
                        }))
                      }
                      className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                        (draft.seasonalTheme || 'christmas_winter') ===
                        'christmas_winter'
                          ? 'bg-[#21463A] text-white'
                          : 'text-[#5C534A] hover:text-[#1E1B18]'
                      }`}
                    >
                      <Snowflake className="w-3.5 h-3.5" />
                      <span>Noël &amp; Hiver</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({ ...p, seasonalTheme: 'classic' }))
                      }
                      className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                        draft.seasonalTheme === 'classic'
                          ? 'bg-[#1E1B18] text-white'
                          : 'text-[#5C534A] hover:text-[#1E1B18]'
                      }`}
                    >
                      Classique
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* DYNAMIC ORDERED SECTION EDITORS */}
            {draftOrder.map((secId, index) => {
              const info = resolveBlockTypeAndData(secId, draft);
              if (!info) return null;
              const baseMeta = SECTION_META[info.type];
              if (!baseMeta) return null;
              const isHidden = draftHiddenSet.has(secId);
              const scheduleTs = draftSchedules[secId];
              const isCollapsed = Boolean(collapsedEditors[secId]);

              return (
                <section
                  id={`editor-block-${secId}`}
                  key={secId}
                  className={`bg-white border rounded-2xl p-5 sm:p-7 space-y-5 shadow-2xs scroll-mt-6 ${
                    isHidden
                      ? 'border-amber-300 bg-amber-50/10'
                      : info.isDuplicate
                      ? 'border-[#C4B5FD]'
                      : 'border-[#E5DDD0]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEAE1] pb-4">
                    <div className="space-y-0.5">
                      <h3 className="font-editorial text-lg font-semibold text-[#1E1B18]">
                        {index + 1}. {info.label}
                      </h3>
                      <p className="text-xs text-[#6E655B]">
                        {baseMeta.description}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => moveSectionUp(secId)}
                        className="p-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-lg disabled:opacity-30 cursor-pointer"
                        title="Monter ce bloc"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={index === draftOrder.length - 1}
                        onClick={() => moveSectionDown(secId)}
                        className="p-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-lg disabled:opacity-30 cursor-pointer"
                        title="Descendre ce bloc"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicateSectionInDraft(secId)}
                        className="px-3 py-1.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-lg text-xs font-semibold text-[#1E1B18] cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Copy className="w-3.5 h-3.5 text-[#532989]" />
                        <span>Dupliquer</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleHideSection(secId)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 ${
                          isHidden
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            : 'bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900'
                        }`}
                      >
                        {isHidden ? (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            <span>Réactiver</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>Désactiver</span>
                          </>
                        )}
                      </button>
                      {info.isDuplicate && (
                        <button
                          type="button"
                          onClick={() => deleteDuplicateInDraft(secId)}
                          className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg text-xs font-semibold text-[#C83E4D] cursor-pointer inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Supprimer</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setCollapsedEditors((p) => ({
                            ...p,
                            [secId]: !p[secId],
                          }))
                        }
                        className="px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-lg text-xs font-semibold text-[#37322D] cursor-pointer inline-flex items-center gap-1"
                      >
                        {isCollapsed ? (
                          <>
                            <ChevronDown className="w-3.5 h-3.5" />
                            <span>Déplier</span>
                          </>
                        ) : (
                          <>
                            <ChevronUp className="w-3.5 h-3.5" />
                            <span>Replier</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {isHidden && (
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 space-y-3 text-xs text-amber-900">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 font-bold">
                          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                          <span>
                            Ce bloc est actuellement désactivé pour les visiteurs.
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setSectionVisibilityDraft(secId, false, null)
                          }
                          className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold cursor-pointer inline-flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Réactiver maintenant</span>
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setSectionVisibilityDraft(secId, true, null)
                          }
                          className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                            !scheduleTs
                              ? 'bg-[#1E1B18] border-[#1E1B18] text-white'
                              : 'bg-white border-amber-300 text-amber-900'
                          }`}
                        >
                          Réapparition manuelle uniquement
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSectionVisibilityDraft(
                              secId,
                              true,
                              scheduleTs || defaultTomorrowMorningMs()
                            )
                          }
                          className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
                            Boolean(scheduleTs)
                              ? 'bg-[#21463A] border-[#21463A] text-white'
                              : 'bg-white border-amber-300 text-amber-900'
                          }`}
                        >
                          <Clock className="w-3.5 h-3.5" />
                          <span>Réapparition automatique à une date &amp; heure précise</span>
                        </button>
                      </div>

                      {Boolean(scheduleTs) && (
                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          <input
                            type="datetime-local"
                            value={toDateTimeLocalValue(scheduleTs)}
                            onChange={(e) => {
                              const parsed = fromDateTimeLocalValue(
                                e.target.value
                              );
                              if (parsed) {
                                setSectionVisibilityDraft(secId, true, parsed);
                              }
                            }}
                            className="px-3 py-1.5 bg-white border border-amber-300 rounded-lg text-xs font-semibold text-[#1E1B18]"
                          />
                          <span className="text-[11px] font-semibold text-amber-800">
                            Le bloc réapparaîtra tout seul le{' '}
                            {formatFrenchSchedule(scheduleTs)}.
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {!isCollapsed && (
                    <div>
                      {info.type === 'vitrine' && renderVitrineEditor(secId)}
                      {info.type === 'advent' && renderAdventEditor(secId)}
                      {info.type === 'novelties' && renderNoveltiesEditor(secId)}
                      {info.type === 'club_formulas' &&
                        renderClubFormulasEditor(secId)}
                      {info.type === 'hero' && renderHeroEditor(secId)}
                      {info.type === 'pillars' && renderPillarsEditor(secId)}
                      {info.type === 'universes' && renderUniversesEditor(secId)}
                    </div>
                  )}
                </section>
              );
            })}

            <div className="flex justify-end gap-3 pb-4">
              <button
                type="button"
                onClick={() => setEditMode(false)}
                className="px-5 py-2.5 bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] text-[#37322D] text-xs font-semibold rounded-xl cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-6 py-2.5 bg-[#C83E4D] hover:bg-[#A9313F] disabled:opacity-60 text-white text-xs font-semibold rounded-xl cursor-pointer inline-flex items-center gap-2 shadow-2xs"
              >
                <Save className="w-4 h-4" />
                <span>
                  {isSaving
                    ? 'Enregistrement...'
                    : 'Enregistrer la page d’accueil'}
                </span>
              </button>
            </div>
          </form>
        ) : isSettingsLoading ? (
          <div className="space-y-6 sm:space-y-8 animate-pulse" aria-busy="true">
            <div className="h-[420px] sm:h-[480px] rounded-[28px] bg-white/75 border border-[#D4E0DC]" />
            <div className="h-[260px] rounded-[28px] bg-white/65 border border-[#D4E0DC]" />
          </div>
        ) : (
          <div className="space-y-6 sm:space-y-8">
            {visibleActiveOrder.map((secId) => {
              const info = resolveBlockTypeAndData(secId, activeData);
              const fullIndex = activeOrder.indexOf(secId);

              return (
                <div
                  id={`live-block-${secId}`}
                  key={secId}
                  className="space-y-2 scroll-mt-8"
                >
                  {isAdmin && !previewDraft && info && (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-white/85 backdrop-blur-xs border border-[#E5DDD0] rounded-xl text-[11px]">
                      <span className="font-semibold text-[#5C534A] truncate">
                        Bloc {fullIndex + 1}/{activeOrder.length} · {info.label}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={fullIndex <= 0}
                          onClick={() => handleQuickMoveLive(secId, -1)}
                          className="px-2 py-1 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-lg text-[#1E1B18] disabled:opacity-30 cursor-pointer inline-flex items-center gap-1 font-semibold"
                          title="Monter ce bloc"
                        >
                          <ArrowUp className="w-3 h-3" />
                          <span className="hidden sm:inline">Monter</span>
                        </button>
                        <button
                          type="button"
                          disabled={fullIndex >= activeOrder.length - 1}
                          onClick={() => handleQuickMoveLive(secId, 1)}
                          className="px-2 py-1 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-lg text-[#1E1B18] disabled:opacity-30 cursor-pointer inline-flex items-center gap-1 font-semibold"
                          title="Descendre ce bloc"
                        >
                          <ArrowDown className="w-3 h-3" />
                          <span className="hidden sm:inline">Descendre</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickDuplicateLive(secId)}
                          className="px-2.5 py-1 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-lg text-[#532989] cursor-pointer inline-flex items-center gap-1 font-semibold"
                          title="Dupliquer ce bloc"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Dupliquer</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openDisableModalLive(secId)}
                          className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 border border-amber-300 rounded-lg text-amber-900 cursor-pointer inline-flex items-center gap-1 font-semibold"
                          title="Désactiver ce bloc (manuellement ou avec date de réapparition)"
                        >
                          <EyeOff className="w-3 h-3" />
                          <span>Désactiver</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditing(secId)}
                          className="px-2.5 py-1 bg-[#1E1B18] hover:bg-[#C83E4D] text-white rounded-lg cursor-pointer inline-flex items-center gap-1 font-semibold"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Modifier</span>
                        </button>
                        {info.isDuplicate && (
                          <button
                            type="button"
                            onClick={() => handleQuickDeleteLive(secId)}
                            className="p-1 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg text-[#C83E4D] cursor-pointer"
                            title="Supprimer cette copie"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {renderPublicSection(secId)}
                </div>
              );
            })}
          </div>
        )}
      </main>

      <Footer />
      <ScrollToTopButton />

      {selectedAdventDayItem && (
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
      )}

      {isAdmin && editingAdventDay && onSaveAdventDay && (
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
      )}

      {patienceAdventDay && (
        <AdventPatienceModal
          dayNum={patienceAdventDay.day}
          monthLabel={adventMonthLabel}
          targetYear={adventTargetYear}
          targetMonthIndex={adventTargetMonthIndex}
          isDraft={Boolean(patienceAdventDay.isDraft)}
          itemNoun="boule"
          onClose={() => setPatienceAdventDay(null)}
        />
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
                  Le bloc disparaît tout de suite et restera masqué jusqu’à ce que vous le réactiviez manuellement.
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
              className="relative w-full max-w-md rounded-[28px] border-2 border-[#DFD5C5] bg-white shadow-2xl overflow-hidden cursor-default animate-advent-unwrap"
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

              <div className="p-6 space-y-3 text-center">
                {activeUniversePopup.popupEyebrow && (
                  <p className={`text-xs font-semibold ${st.popupEyebrowClass}`}>
                    {activeUniversePopup.popupEyebrow}
                  </p>
                )}
                <h3
                  id="universe-popup-title"
                  className="font-editorial text-2xl font-bold text-[#1E1B18]"
                >
                  {activeUniversePopup.title}
                </h3>
                {activeUniversePopup.description && (
                  <p className="text-sm text-[#5C534A] leading-relaxed">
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
                      href="https://jeux.stickyandkawaii.eu/"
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
    </div>
  );
};
