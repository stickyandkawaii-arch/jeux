import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  Play,
  KeyRound,
  Heart,
  ExternalLink,
  Mail,
  Calendar,
  Search,
  Lock,
  UserPlus,
  LogIn,
  ChevronRight,
  X,
  Gamepad2,
  ShieldCheck,
} from 'lucide-react';
import {
  AdventureItem,
  AdventureProgressEntry,
  GameItem,
  PlayerScore,
  ShopStoreSettings,
} from '../types';
import { collectAdventureGameIdSet, isGameVisibleInCatalog } from '../utils/adventureEngine';
import { AdventuresShowcaseSection } from './common/AdventuresShowcaseSection';
import { AdventureCatalogCard } from './common/AdventureCatalogCard';
import { InProgressAdventuresSection } from './SaveStatusAndResumeModals';
import { LoginScreen } from './SubscriberViews';
import { OfficialShopHeader } from './OfficialShopHeader';
import { Footer } from './Footer';
import { ScrollToTopButton } from './ScrollToTopButton';
import { MailClubPromoCard } from './common/MailClubPromoCard';
import { StaticGameViewer } from './StaticGameViewer';
import { CarteAtelier } from './CarteAtelier';
import {
  STATIC_GAME_ITEMS,
  getStaticGameVisualKey,
  isStaticLocalGame,
  matchesStaticGameSearch,
} from '../data/staticGamesRegistry';
import { navigateToPath } from '../utils/appRouter';
import {
  CHRISTMAS_PAGE_BG,
  ChaletAwningStrip,
  FestivePineGarland,
  HollySprigCorner,
} from './common/ChristmasThemeDecor';
import {
  DirectEditToggleButton,
  DirectPageToolbar,
  DirectText,
} from './common/DirectEditPrimitives';
import { GameThumbnailVignette, GameCard } from './GameCard';
import { getGameCategory, isAdminEmail } from '../utils/categoriesAndUrls';
import { getThemeUiTokens, useSiteTheme } from '../utils/siteTheme';

interface VisitorPortalViewProps {
  games?: GameItem[];
  adventures?: AdventureItem[];
  adventureProgressMap?: Record<string, AdventureProgressEntry>;
  onLogin: (email: string, isNewAccount?: boolean, firstName?: string) => void;
  onPlayGame?: (game: GameItem) => void;
  onOpenAdventure?: (adventure: AdventureItem) => void;
  onPlayCode?: (code: string) => Promise<{ success: boolean; error?: string }> | void;
  onOpenHome?: () => void;
  onOpenMailClub?: () => void;
  onOpenPostOffice?: () => void;
  onOpenAdvent?: () => void;
  onOpenAccount?: () => void;
  onManualCloudSync?: () => Promise<void>;
  onManualCloudRestore?: () => Promise<void>;
  isSyncingCloud?: boolean;
  isRestoringCloud?: boolean;
  lastSyncTime?: number | null;
  gamesCount?: number;
  scores?: PlayerScore[];
  currentUserEmail?: string | null;
  settings?: ShopStoreSettings;
  onSaveSettings?: (next: ShopStoreSettings) => Promise<void> | void;
  onExitPreview?: () => void;
  initialDirectEditing?: boolean;
}

export const VisitorPortalView: React.FC<VisitorPortalViewProps> = ({
  games = [],
  adventures = [],
  adventureProgressMap = {},
  onLogin,
  onPlayGame,
  onOpenAdventure,
  onPlayCode,
  onOpenHome,
  onOpenMailClub,
  onOpenPostOffice,
  onOpenAdvent,
  onOpenAccount,
  scores = [],
  currentUserEmail,
  settings,
  onSaveSettings,
  onExitPreview,
  initialDirectEditing = false,
}) => {
  const isAdmin = Boolean(currentUserEmail && isAdminEmail(currentUserEmail));
  const siteTheme = useSiteTheme();
  const tokens = getThemeUiTokens(siteTheme);
  const heroLeftGradient =
    siteTheme === 'hiver'
      ? 'from-[#F0F7FC] to-white'
      : siteTheme === 'classique'
      ? 'from-[#F7F2FC] to-white'
      : 'from-[#FAF6EE] to-white';

  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('signup');
  const [lockedModalGame, setLockedModalGame] = useState<GameItem | null>(null);

  const defaultGamesCopy = useMemo(
    () => ({
      eyebrow: settings?.gamesPageCopy?.eyebrow || tokens.salonDefaultBadge,
      heroTitle:
        settings?.gamesPageCopy?.heroTitle ||
        'Des jeux illustrés & casse-têtes à découvrir en ligne.',
      heroSubtitle:
        settings?.gamesPageCopy?.heroSubtitle ||
        'Lance librement les jeux ouverts à tous, ou rejoins le Mail Club Sticky pour débloquer les créations mensuelles exclusives et retrouver tes parties sur ton compte.',
      browseButtonLabel: settings?.gamesPageCopy?.browseButtonLabel || 'Parcourir le catalogue',
      mailClubButtonLabel:
        settings?.gamesPageCopy?.mailClubButtonLabel || 'Découvrir le Mail Club Sticky',
      adventuresTitle: settings?.gamesPageCopy?.adventuresTitle || 'Aventures interactives',
      adventuresDescription:
        settings?.gamesPageCopy?.adventuresDescription ||
        'Ici, découvre toutes les aventures que j’ai créées. Ce sont des jeux qui suivent une suite pour mener à une ou plusieurs solutions, et qui suivent une histoire.',
    }),
    [settings?.gamesPageCopy, tokens.salonDefaultBadge]
  );

  const [isDirectEditing, setIsDirectEditing] = useState(Boolean(isAdmin && initialDirectEditing));
  const [isSavingCopy, setIsSavingCopy] = useState(false);
  const [gamesDraft, setGamesDraft] = useState(defaultGamesCopy);

  useEffect(() => {
    if (!isDirectEditing) {
      setGamesDraft(defaultGamesCopy);
    }
  }, [defaultGamesCopy, isDirectEditing]);

  const activeCopy = isDirectEditing ? gamesDraft : defaultGamesCopy;

  const handleSaveGamesCopy = async () => {
    if (!settings || !onSaveSettings) return;
    setIsSavingCopy(true);
    try {
      await onSaveSettings({
        ...settings,
        gamesPageCopy: {
          ...(settings.gamesPageCopy || {}),
          ...gamesDraft,
        },
        updatedAt: Date.now(),
      });
      setIsDirectEditing(false);
    } finally {
      setIsSavingCopy(false);
    }
  };

  const [gameCodeInput, setGameCodeInput] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [isCheckingCode, setIsCheckingCode] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Toutes');
  const [activeStaticGame, setActiveStaticGame] = useState<GameItem | null>(null);
  const [accessFilter, setAccessFilter] = useState<'all' | 'free' | 'club'>('all');

  const codeSectionRef = useRef<HTMLDivElement>(null);

  const isPublicGame = (g: GameItem) =>
    g.accessType === 'public' ||
    String(g.accessType || '').toLowerCase() === 'public' ||
    Boolean((g as any).isPublic);

  const isFeaturedGame = (g: GameItem) =>
    Boolean(g.featuredInHome && (g.featuredInHome as any) !== 'false');

  const adventureGameIds = useMemo(
    () => collectAdventureGameIdSet(adventures),
    [adventures]
  );

  // Published adventures available to visitors, sorted newest first
  const publishedAdventures = useMemo(() => {
    return (adventures || [])
      .filter((a) => a && !a.isDraft)
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }, [adventures]);

  const isPublicAdventure = (a: AdventureItem) => !a.accessType || a.accessType === 'public';

  // Published games visible in main catalog (excluding adventure games), plus local static games
  const publishedGames = useMemo(() => {
    const dynamic = (games || []).filter(
      (g) => g && !g.isDraft && isGameVisibleInCatalog(g, adventureGameIds)
    );
    return [...dynamic, ...STATIC_GAME_ITEMS].sort(
      (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
    );
  }, [games, adventureGameIds]);

  const publicGames = useMemo(() => publishedGames.filter(isPublicGame), [publishedGames]);
  const clubGamesCount = publishedGames.length - publicGames.length;
  const publicAdventuresCount = useMemo(
    () => publishedAdventures.filter(isPublicAdventure).length,
    [publishedAdventures]
  );
  const clubAdventuresCount = publishedAdventures.length - publicAdventuresCount;

  const availableCategories = useMemo(() => {
    const cats = new Set<string>();
    if (publishedAdventures.length > 0) cats.add('Aventures');
    publishedGames.forEach((g) => cats.add(getGameCategory(g)));
    return ['Toutes', ...Array.from(cats)];
  }, [publishedGames, publishedAdventures]);

  const spotlightGame = useMemo(() => {
    const dynamicPublic = publicGames.filter((g) => !isStaticLocalGame(g));
    const featuredPublic = dynamicPublic.find(isFeaturedGame);
    if (featuredPublic) return featuredPublic;
    if (dynamicPublic[0]) return dynamicPublic[0];
    const dynamicAll = publishedGames.filter((g) => !isStaticLocalGame(g));
    const featuredAny = dynamicAll.find(isFeaturedGame);
    return featuredAny || dynamicAll[0] || publicGames[0] || publishedGames[0] || null;
  }, [publicGames, publishedGames]);

  const spotlightIsPublic = spotlightGame ? isPublicGame(spotlightGame) : false;

  const filteredAdventures = useMemo(() => {
    if (!onOpenAdventure) return [];
    const q = searchQuery.trim().toLowerCase();
    return publishedAdventures.filter((adv) => {
      const isPublic = isPublicAdventure(adv);
      if (accessFilter === 'free' && !isPublic) return false;
      if (accessFilter === 'club' && isPublic) return false;

      if (selectedCategory !== 'Toutes' && selectedCategory !== 'Aventures') {
        return false;
      }

      if (q) {
        const matchesTitle = adv.title.toLowerCase().includes(q);
        const matchesDesc = (adv.description || '').toLowerCase().includes(q);
        const matchesTag = 'aventure'.includes(q) || 'enquête'.includes(q);
        if (!matchesTitle && !matchesDesc && !matchesTag) return false;
      }

      return true;
    });
  }, [publishedAdventures, onOpenAdventure, accessFilter, selectedCategory, searchQuery]);

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publishedGames.filter((game) => {
      const isPublic = isPublicGame(game);
      if (accessFilter === 'free' && !isPublic) return false;
      if (accessFilter === 'club' && isPublic) return false;

      if (selectedCategory !== 'Toutes' && getGameCategory(game) !== selectedCategory) {
        return false;
      }

      if (q) {
        if (isStaticLocalGame(game)) {
          if (!matchesStaticGameSearch(game, q)) return false;
        } else {
          const matchesTitle = game.title.toLowerCase().includes(q);
          const matchesDesc = (game.description || '').toLowerCase().includes(q);
          const matchesCode = (game.shortCode || '').toLowerCase().includes(q);
          if (!matchesTitle && !matchesDesc && !matchesCode) return false;
        }
      }

      return true;
    });
  }, [publishedGames, accessFilter, selectedCategory, searchQuery]);

  const totalFilteredCatalogItems = filteredAdventures.length + filteredGames.length;

  const handleOpenAuth = (mode: 'login' | 'signup') => {
    setLockedModalGame(null);
    setAuthMode(mode);
    setShowAuthModal(true);
  };

  const handleLaunchCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = gameCodeInput.trim();
    if (!clean) return;
    setCodeError(null);
    setIsCheckingCode(true);

    try {
      if (onPlayCode) {
        const res = await onPlayCode(clean);
        if (res && !res.success) {
          setCodeError(
            res.error || 'Code non reconnu. Vérifie le code indiqué sur ton courrier Mail Club Sticky.'
          );
        } else {
          setLockedModalGame(null);
        }
      } else {
        navigateToPath(`/jeu/${encodeURIComponent(clean)}`);
      }
    } finally {
      setIsCheckingCode(false);
    }
  };

  const handleLaunchGame = (game: GameItem) => {
    if (isStaticLocalGame(game)) {
      setActiveStaticGame(game);
      return;
    }
    if (isPublicGame(game)) {
      if (onPlayGame) {
        onPlayGame(game);
      } else {
        navigateToPath(`/jeu/${encodeURIComponent(game.shortCode || game.id.replace('game-', ''))}`);
      }
    } else {
      setCodeError(null);
      setLockedModalGame(game);
    }
  };

  return (
    <div className={`min-h-screen ${CHRISTMAS_PAGE_BG} text-[#1E1B18] font-postal-sans flex flex-col justify-between select-none`}>
      {/* 1. EN-TÊTE BOUTIQUE */}
      <OfficialShopHeader
        currentUserEmail={currentUserEmail || undefined}
        onOpenHome={onOpenHome}
        onOpenMailClub={onOpenMailClub}
        onOpenPostOffice={onOpenPostOffice}
        onOpenAdvent={onOpenAdvent}
        onOpenAccount={onOpenAccount}
      />

      {/* SOUS-MENU ÉDITORIAL UNIFIÉ (SALON DES JEUX / BUREAU DE POSTE / MON COMPTE) */}
      <div className="w-full bg-white/95 border-b border-[#D4E0DC] font-postal-sans">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-3 lg:py-3.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-x-3 gap-y-2.5 lg:gap-8">
          <span className="font-editorial text-base sm:text-lg font-semibold text-[#21463A] truncate min-w-0 flex-1 lg:flex-initial lg:shrink-0">
            Salon des Jeux
          </span>

          <div className="shrink-0 order-2 lg:order-3 flex items-center gap-2">
            {isAdmin && onSaveSettings && settings && (
              <DirectEditToggleButton
                editing={isDirectEditing}
                onClick={() => {
                  if (isDirectEditing) {
                    setGamesDraft(defaultGamesCopy);
                    setIsDirectEditing(false);
                  } else {
                    setGamesDraft(defaultGamesCopy);
                    setIsDirectEditing(true);
                  }
                }}
              />
            )}
            {onExitPreview && (
              <button
                type="button"
                onClick={onExitPreview}
                className="px-3 sm:px-4 py-1.5 sm:py-2 bg-[#532989] hover:bg-[#411E6E] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#F3D27A]" />
                <span>Studio Admin</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (onOpenAccount) {
                  onOpenAccount();
                } else if (typeof (window as any).__onOpenAccount === 'function') {
                  (window as any).__onOpenAccount();
                } else {
                  handleOpenAuth('login');
                }
              }}
              className="px-3 sm:px-4 py-1.5 sm:py-2 bg-[#21463A] hover:bg-[#B82E3D] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Mon Compte
            </button>
          </div>

          <nav className="order-3 lg:order-2 w-full lg:w-auto lg:flex-1 lg:min-w-0 flex flex-wrap lg:flex-nowrap items-center justify-start lg:justify-center gap-x-4 gap-y-2 sm:gap-x-6 pt-2.5 lg:pt-0 border-t border-[#D4E0DC]/70 lg:border-t-0 lg:overflow-x-auto no-scrollbar text-xs sm:text-sm font-medium text-[#5C534A]">
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="whitespace-nowrap shrink-0 cursor-pointer py-0.5 text-[#B82E3D] font-semibold border-b-2 border-[#B82E3D]"
            >
              Catalogue &amp; Jeux
            </button>

            {adventures.some((a) => !a.isDraft) && (
              <button
                type="button"
                onClick={() =>
                  document.getElementById('catalogue-aventures')?.scrollIntoView({ behavior: 'smooth' })
                }
                className="whitespace-nowrap shrink-0 cursor-pointer py-0.5 hover:text-[#21463A] font-semibold transition-colors"
              >
                Aventures
              </button>
            )}

            {onOpenPostOffice && (
              <button
                type="button"
                onClick={onOpenPostOffice}
                className="whitespace-nowrap shrink-0 cursor-pointer py-0.5 hover:text-[#21463A] flex items-center gap-1.5 transition-colors"
              >
                <Mail className="w-3.5 h-3.5 shrink-0" />
                <span>Bureau de Poste</span>
              </button>
            )}
          </nav>
        </div>
      </div>

      {isAdmin && isDirectEditing && (
        <DirectPageToolbar
          pageLabel="Salon des Jeux (Vue publique)"
          isSaving={isSavingCopy}
          onSave={handleSaveGamesCopy}
          onCancel={() => {
            setGamesDraft(defaultGamesCopy);
            setIsDirectEditing(false);
          }}
          extraActions={
            onExitPreview ? (
              <button
                type="button"
                onClick={onExitPreview}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#F3D27A] border border-white/20 text-xs font-semibold cursor-pointer"
              >
                Retour Studio Admin
              </button>
            ) : undefined
          }
        />
      )}

      <FestivePineGarland />

      {/* 2. CONTENU PRINCIPAL */}
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-8 my-6 sm:my-10 space-y-10 flex-1">
        <MailClubPromoCard
          context="games"
          isSubscriber={false}
          onOpenMailClub={onOpenMailClub}
        />

        {/* HERO ÉDITORIAL & JEU À LA UNE — CHALET DE NOËL */}
        <section className={`relative grid grid-cols-1 lg:grid-cols-12 items-stretch bg-[#FAF6EE] rounded-[28px] overflow-hidden shadow-[0_14px_34px_rgba(33,70,58,0.10)] ${isDirectEditing ? 'border-2 border-[#C83E4D]' : 'border-2 border-[#C99A3B]/50'}`}>
          {/* Christmas Chalet Striped Awning (transparent scallops over card backgrounds) */}
          <div className="absolute top-0 inset-x-0 z-20 pointer-events-none">
            <ChaletAwningStrip />
          </div>
          <HollySprigCorner className="top-12 sm:top-14 right-4 opacity-85 z-10" />
          <div className={`lg:col-span-7 px-6 pb-6 pt-14 sm:px-10 sm:pb-10 sm:pt-16 lg:px-12 lg:pb-12 lg:pt-16 flex flex-col justify-between gap-8 bg-gradient-to-b ${heroLeftGradient}`}>
            <div className="space-y-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#21463A] text-[#FAF6EE] border border-[#C99A3B]/50 text-xs font-bold shadow-2xs">
                <span>{tokens.themeEmoji}</span>
                <DirectText
                  as="span"
                  editing={isDirectEditing}
                  value={activeCopy.eyebrow}
                  onChange={(val) => setGamesDraft((d) => ({ ...d, eyebrow: val }))}
                  inputClassName="!text-[#1E1B18] !bg-white/95"
                />
              </span>
              <DirectText
                as="h1"
                editing={isDirectEditing}
                value={activeCopy.heroTitle}
                onChange={(val) => setGamesDraft((d) => ({ ...d, heroTitle: val }))}
                className="font-editorial text-2xl sm:text-4xl lg:text-[40px] font-semibold text-[#1D3B31] leading-tight text-balance"
              />
              <DirectText
                as="p"
                multiline
                editing={isDirectEditing}
                value={activeCopy.heroSubtitle}
                onChange={(val) => setGamesDraft((d) => ({ ...d, heroSubtitle: val }))}
                className="text-sm sm:text-base text-[#5C534A] leading-relaxed"
              />

              <div className="flex flex-wrap items-center gap-3 pt-2">
                {isDirectEditing ? (
                  <div className="px-4 py-2 bg-[#C83E4D] text-white text-xs sm:text-sm font-semibold rounded-xl inline-flex items-center gap-2">
                    <DirectText
                      as="span"
                      editing={true}
                      value={activeCopy.browseButtonLabel}
                      onChange={(val) => setGamesDraft((d) => ({ ...d, browseButtonLabel: val }))}
                      inputClassName="!text-[#1E1B18] !bg-white/95"
                    />
                    <span className="text-white/90 text-xs">
                      ({publishedGames.length + publishedAdventures.length})
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      document.getElementById('catalogue-jeux')?.scrollIntoView({ behavior: 'smooth' })
                    }
                    className="px-5 py-2.5 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs sm:text-sm font-semibold rounded-xl transition-colors cursor-pointer inline-flex items-center gap-2"
                  >
                    <span>
                      {activeCopy.browseButtonLabel} ({publishedGames.length + publishedAdventures.length})
                    </span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                )}

                {isDirectEditing ? (
                  <div className="px-4 py-2 bg-[#FAF7F2] border border-[#D6CEC2] text-[#1E1B18] text-xs sm:text-sm font-semibold rounded-xl inline-flex items-center gap-2">
                    <Heart className="w-4 h-4 text-[#C83E4D] shrink-0" />
                    <DirectText
                      as="span"
                      editing={true}
                      value={activeCopy.mailClubButtonLabel}
                      onChange={(val) => setGamesDraft((d) => ({ ...d, mailClubButtonLabel: val }))}
                    />
                  </div>
                ) : onOpenMailClub ? (
                  <button
                    type="button"
                    onClick={onOpenMailClub}
                    className="px-4 py-2.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] text-xs sm:text-sm font-semibold rounded-xl transition-colors cursor-pointer inline-flex items-center gap-2"
                  >
                    <Heart className="w-4 h-4 text-[#C83E4D]" />
                    <span>{activeCopy.mailClubButtonLabel}</span>
                  </button>
                ) : (
                  <a
                    href="https://www.patreon.com/c/Stickyandkawaii62"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] text-xs sm:text-sm font-semibold rounded-xl transition-colors inline-flex items-center gap-2"
                  >
                    <Heart className="w-4 h-4 text-[#C83E4D]" />
                    <span>{activeCopy.mailClubButtonLabel}</span>
                    <ExternalLink className="w-3.5 h-3.5 text-[#5C534A]" />
                  </a>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-3.5 pt-5 border-t border-[#E5DDD0]">
              <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl px-3.5 py-3">
                <div className="text-lg sm:text-xl font-semibold text-[#1E1B18] tabular-nums">
                  {publishedGames.length}
                </div>
                <div className="text-[11px] sm:text-xs text-[#5C534A] font-medium">
                  Jeu{publishedGames.length > 1 ? 'x' : ''} actif{publishedGames.length > 1 ? 's' : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  document
                    .getElementById(publishedAdventures.length > 0 ? 'catalogue-aventures' : 'catalogue-jeux')
                    ?.scrollIntoView({ behavior: 'smooth' })
                }
                className="bg-[#EEF6F3] hover:bg-[#E2EFEA] border border-[#21463A]/25 rounded-xl px-3.5 py-3 text-left transition-colors cursor-pointer"
              >
                <div className="text-lg sm:text-xl font-semibold text-[#21463A] tabular-nums">
                  {publishedAdventures.length}
                </div>
                <div className="text-[11px] sm:text-xs text-[#21463A] font-semibold">
                  Aventure{publishedAdventures.length > 1 ? 's' : ''} dispo{publishedAdventures.length > 1 ? 's' : ''}
                </div>
              </button>
              <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl px-3.5 py-3">
                <div className="text-lg sm:text-xl font-semibold text-[#1B4332] tabular-nums">
                  {publicGames.length + publicAdventuresCount}
                </div>
                <div className="text-[11px] sm:text-xs text-[#5C534A] font-medium">
                  Accès gratuit
                </div>
              </div>
              <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl px-3.5 py-3">
                <div className="text-lg sm:text-xl font-semibold text-[#C83E4D] tabular-nums">
                  {clubGamesCount + clubAdventuresCount}
                </div>
                <div className="text-[11px] sm:text-xs text-[#5C534A] font-medium">
                  Mail Club Sticky
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#FAF7F2] border-t lg:border-t-0 lg:border-l border-[#E5DDD0] p-6 sm:p-8 lg:px-10 lg:pb-10 lg:pt-16 flex flex-col justify-between gap-5">
            {spotlightGame ? (
              <>
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span
                      className={`font-semibold ${
                        spotlightIsPublic ? 'text-[#1B4332]' : 'text-[#8F2432]'
                      }`}
                    >
                      {spotlightIsPublic ? 'À la une · Gratuit' : 'À l’affiche · Mail Club Sticky'}
                    </span>
                    <span className="text-[#5C534A]">{getGameCategory(spotlightGame)}</span>
                  </div>

                  <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-[#1E1B18] leading-snug">
                    {spotlightGame.title}
                  </h2>

                  {spotlightIsPublic ? (
                    <div
                      className="cursor-pointer"
                      onClick={() => handleLaunchGame(spotlightGame)}
                    >
                      <GameThumbnailVignette game={spotlightGame} />
                    </div>
                  ) : (
                    <div
                      className="relative overflow-hidden rounded-xl cursor-pointer"
                      onClick={() => handleLaunchGame(spotlightGame)}
                    >
                      <div className="filter blur-[1.5px] opacity-70 select-none pointer-events-none">
                        <GameThumbnailVignette game={spotlightGame} />
                      </div>
                      <div className="absolute inset-0 bg-[#1E1B18]/20 rounded-xl flex items-center justify-center p-3">
                        <div className="inline-flex items-center gap-1.5 bg-white border border-[#E5DDD0] text-[#1E1B18] px-3 py-1.5 rounded-lg text-xs font-semibold shadow-2xs">
                          <Lock className="w-3.5 h-3.5 text-[#C83E4D]" />
                          <span>Membre Mail Club Sticky ou code courrier</span>
                        </div>
                      </div>
                    </div>
                  )}

                  <p className="text-xs sm:text-sm text-[#5C534A] line-clamp-2 leading-relaxed">
                    {spotlightGame.description}
                  </p>
                </div>

                {spotlightIsPublic ? (
                  <button
                    type="button"
                    onClick={() => handleLaunchGame(spotlightGame)}
                    className="w-full py-3 px-5 bg-[#1E1B18] hover:bg-[#37322D] text-white font-semibold rounded-xl text-xs sm:text-sm transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Jouer gratuitement maintenant</span>
                  </button>
                ) : (
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleLaunchGame(spotlightGame)}
                      className="flex-1 py-3 px-4 bg-[#C83E4D] hover:bg-[#A9313F] text-white font-semibold rounded-xl text-xs sm:text-sm transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                    >
                      <KeyRound className="w-4 h-4" />
                      <span>Débloquer ce jeu</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenAuth('login')}
                      className="py-3 px-4 bg-white hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] font-semibold rounded-xl text-xs sm:text-sm transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
                    >
                      <LogIn className="w-4 h-4 text-[#C83E4D]" />
                      <span>Me connecter</span>
                    </button>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-[#21463A]">
                    Accès membre & Code Courrier
                  </p>
                  <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-[#1E1B18] leading-snug">
                    Débloquer une création par code
                  </h2>
                  <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed">
                    Saisis le code imprimé sur ta lettre mensuelle du Mail Club Sticky ou connecte-toi à ton compte membre.
                  </p>
                </div>

                <div className="space-y-3">
                  <form onSubmit={handleLaunchCode} className="flex gap-2">
                    <input
                      type="text"
                      value={gameCodeInput}
                      onChange={(e) => {
                        setGameCodeInput(e.target.value);
                        if (codeError) setCodeError(null);
                      }}
                      placeholder="Code du jeu (ex: 178868)"
                      className="flex-1 bg-white border border-[#D6CEC2] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#1E1B18] placeholder:text-[#8A8177] focus:outline-none focus:border-[#21463A] font-postal-mono uppercase"
                    />
                    <button
                      type="submit"
                      disabled={!gameCodeInput.trim() || isCheckingCode}
                      className="py-2.5 px-4 bg-[#21463A] hover:bg-[#B82E3D] disabled:opacity-50 text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {isCheckingCode ? '...' : 'Ouvrir'}
                    </button>
                  </form>

                  <button
                    type="button"
                    onClick={() => handleOpenAuth('login')}
                    className="w-full py-2.5 px-4 bg-[#1E1B18] hover:bg-[#37322D] text-white font-semibold rounded-xl text-xs sm:text-sm transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Me connecter à mon compte</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </section>

        {/* SECTION AVENTURES EN COURS & AVENTURES INTERACTIVES */}
        {onOpenAdventure && (
          <>
            <InProgressAdventuresSection
              adventures={adventures}
              progressMap={adventureProgressMap}
              ownerKey="guest"
              onOpenAdventure={onOpenAdventure}
            />
            <AdventuresShowcaseSection
              adventures={adventures}
              progressMap={adventureProgressMap}
              isSubscriber={false}
              isLoggedIn={false}
              onOpenAdventure={onOpenAdventure}
              editing={isDirectEditing}
              title={activeCopy.adventuresTitle}
              description={activeCopy.adventuresDescription}
              onChangeTitle={(val) => setGamesDraft((d) => ({ ...d, adventuresTitle: val }))}
              onChangeDescription={(val) => setGamesDraft((d) => ({ ...d, adventuresDescription: val }))}
            />
          </>
        )}

        {/* SECTION CATALOGUE AVEC RECHERCHE ET FILTRES FONCTIONNELS */}
        <section id="catalogue-jeux" className="space-y-5">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
            <div>
              <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1E1B18]">
                Catalogue des jeux
              </h2>
              <p className="text-xs sm:text-sm text-[#5C534A] mt-1">
                {publicGames.length} jeu{publicGames.length > 1 ? 'x' : ''} ouvert{publicGames.length > 1 ? 's' : ''} à tous
                {publishedAdventures.length > 0 && (
                  <> · {publishedAdventures.length} aventure{publishedAdventures.length > 1 ? 's' : ''} interactive{publishedAdventures.length > 1 ? 's' : ''}</>
                )}
                {clubGamesCount > 0 && (
                  <> · {clubGamesCount} création{clubGamesCount > 1 ? 's' : ''} Mail Club Sticky</>
                )}
              </p>
            </div>
          </div>

          {/* BARRE DE FILTRES ÉDITORIALE */}
          <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4 space-y-3 shadow-2xs">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              {/* Filtres d'accès — sur une seule ligne */}
              <div className="grid grid-cols-3 sm:inline-flex items-center gap-1.5 sm:gap-2 w-full sm:w-auto">
                {[
                  { id: 'all', label: `Tous (${publishedGames.length + publishedAdventures.length})` },
                  { id: 'free', label: `Gratuits (${publicGames.length + publicAdventuresCount})` },
                  {
                    id: 'club',
                    label: `Club (${clubGamesCount + clubAdventuresCount})`,
                    desktopLabel: `Mail Club Sticky (${clubGamesCount + clubAdventuresCount})`,
                  },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setAccessFilter(tab.id as any)}
                    className={`justify-center px-2 sm:px-3.5 py-2 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer tabular-nums whitespace-nowrap min-w-0 truncate ${
                      accessFilter === tab.id
                        ? 'bg-[#1E1B18] text-white'
                        : 'bg-[#FAF7F2] hover:bg-[#EFEAE1] text-[#5C534A] border border-[#E5DDD0]'
                    }`}
                  >
                    {'desktopLabel' in tab ? (
                      <>
                        <span className="sm:hidden">{tab.label}</span>
                        <span className="hidden sm:inline">{tab.desktopLabel}</span>
                      </>
                    ) : (
                      tab.label
                    )}
                  </button>
                ))}
              </div>

              {/* Catégorie + Recherche */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 lg:justify-end">
                {availableCategories.length > 2 && (
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    aria-label="Filtrer par catégorie"
                    className="bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl px-3.5 py-2 text-xs font-semibold text-[#1E1B18] focus:outline-none focus:border-[#21463A] cursor-pointer"
                  >
                    {availableCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat === 'Toutes' ? 'Toutes les catégories' : cat}
                      </option>
                    ))}
                  </select>
                )}

                <div className="relative flex-1 min-w-0">
                  <Search className="w-4 h-4 text-[#8A8177] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Rechercher un jeu ou un mot-clé..."
                    className="w-full bg-[#FAF7F2] border border-[#D6CEC2] focus:bg-white rounded-xl pl-9.5 pr-8 py-2 text-xs font-medium text-[#1E1B18] placeholder:text-[#8A8177] focus:outline-none focus:border-[#21463A]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Effacer la recherche"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8A8177] hover:text-[#1E1B18] p-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* GRILLE DE JEUX & AVENTURES */}
          {totalFilteredCatalogItems === 0 ? (
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-10 text-center space-y-3">
              <Gamepad2 className="w-10 h-10 text-[#C9BCAF] mx-auto" />
              <p className="font-editorial text-lg font-semibold text-[#1E1B18]">
                Aucun jeu ne correspond à ta recherche
              </p>
              <p className="text-xs text-[#5C534A]">
                Modifie les filtres ou réinitialise la recherche pour afficher tout le catalogue.
              </p>
              <button
                type="button"
                onClick={() => {
                  setAccessFilter('all');
                  setSelectedCategory('Toutes');
                  setSearchQuery('');
                }}
                className="px-4 py-2 bg-[#1E1B18] hover:bg-[#37322D] text-white text-xs font-semibold rounded-lg cursor-pointer transition-colors"
              >
                Tout afficher
              </button>
            </div>
          ) : totalFilteredCatalogItems === 1 ? (
            filteredAdventures.length === 1 && onOpenAdventure ? (
              <AdventureCatalogCard
                key={`adv-${filteredAdventures[0].id}`}
                adventure={filteredAdventures[0]}
                progress={adventureProgressMap[filteredAdventures[0].id]}
                layout="horizontal"
                isLocked={!isPublicAdventure(filteredAdventures[0])}
                onOpenAdventure={onOpenAdventure}
              />
            ) : isStaticLocalGame(filteredGames[0]) && getStaticGameVisualKey(filteredGames[0]) ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                <CarteAtelier
                  key={filteredGames[0].id}
                  visuel={getStaticGameVisualKey(filteredGames[0])!}
                  onPlay={() => setActiveStaticGame(filteredGames[0])}
                />
              </div>
            ) : (
              <GameCard
                key={filteredGames[0].id}
                game={filteredGames[0]}
                layout="horizontal"
                isLocked={!isStaticLocalGame(filteredGames[0]) && !isPublicGame(filteredGames[0])}
                onPlay={() => {
                  if (isStaticLocalGame(filteredGames[0])) {
                    setActiveStaticGame(filteredGames[0]);
                  } else {
                    handleLaunchGame(filteredGames[0]);
                  }
                }}
                onLockedClick={() => handleLaunchGame(filteredGames[0])}
                onOpenMailClub={onOpenMailClub}
                patreonUrl="https://www.patreon.com/c/Stickyandkawaii62"
                scores={isStaticLocalGame(filteredGames[0]) ? [] : scores}
              />
            )
          ) : (
            <div
              className={`grid gap-5 ${
                totalFilteredCatalogItems === 2
                  ? 'grid-cols-1 md:grid-cols-2'
                  : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
              }`}
            >
              {onOpenAdventure &&
                filteredAdventures.map((adv) => (
                  <AdventureCatalogCard
                    key={`adv-${adv.id}`}
                    adventure={adv}
                    progress={adventureProgressMap[adv.id]}
                    isLocked={!isPublicAdventure(adv)}
                    onOpenAdventure={onOpenAdventure}
                  />
                ))}
              {filteredGames.map((game) => {
                const isStatic = isStaticLocalGame(game);
                const visualKey = isStatic ? getStaticGameVisualKey(game) : null;
                if (isStatic && visualKey) {
                  return (
                    <CarteAtelier
                      key={game.id}
                      visuel={visualKey}
                      onPlay={() => setActiveStaticGame(game)}
                    />
                  );
                }
                const isPublic = isStatic || isPublicGame(game);
                return (
                  <GameCard
                    key={game.id}
                    game={game}
                    isLocked={!isPublic}
                    onPlay={() => {
                      if (isStatic) {
                        setActiveStaticGame(game);
                      } else {
                        handleLaunchGame(game);
                      }
                    }}
                    onLockedClick={() => handleLaunchGame(game)}
                    onOpenMailClub={onOpenMailClub}
                    patreonUrl="https://www.patreon.com/c/Stickyandkawaii62"
                    scores={isStatic ? [] : scores}
                  />
                );
              })}
            </div>
          )}
        </section>

        {/* SECTION 3 : COMPTE JOUEUR GRATUIT vs MAIL CLUB STICKY */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          {/* CARTE 1 : COMPTE JOUEUR GRATUIT */}
          <div className="bg-white border border-[#E5DDD0] rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6 shadow-2xs">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="w-11 h-11 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] flex items-center justify-center text-[#1E1B18]">
                  <UserPlus className="w-5 h-5" />
                </div>
                <span className="text-xs font-semibold text-[#1B4332]">100% Gratuit</span>
              </div>

              <div>
                <h3 className="font-editorial text-xl font-semibold text-[#1E1B18]">
                  Compte Joueur Gratuit
                </h3>
                <p className="text-xs sm:text-sm text-[#5C534A] mt-1.5 leading-relaxed">
                  Crée ton espace personnel en quelques secondes pour garder tes scores et retrouver tes jeux préférés sur tous tes appareils.
                </p>
              </div>

              <ul className="space-y-2.5 text-xs sm:text-sm text-[#1E1B18]">
                <li className="flex items-start gap-2.5">
                  <span className="text-[#1B4332] font-bold">✓</span>
                  <span>Accès direct à tous les jeux publics du Salon</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="text-[#1B4332] font-bold">✓</span>
                  <span>Historique des scores et mise en favoris en un clic</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="text-[#1B4332] font-bold">✓</span>
                  <span>Sauvegarde des jeux débloqués via un code courrier</span>
                </li>
              </ul>
            </div>

            <div className="space-y-3 pt-4 border-t border-[#E5DDD0]">
              <button
                type="button"
                onClick={() => handleOpenAuth('signup')}
                className="w-full py-3 px-5 bg-[#1E1B18] hover:bg-[#37322D] text-white rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <UserPlus className="w-4 h-4" />
                <span>Créer mon compte joueur</span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenAuth('login')}
                className="w-full py-2.5 px-4 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] rounded-xl text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <LogIn className="w-3.5 h-3.5 text-[#C83E4D]" />
                <span>Déjà un compte ? Me connecter</span>
              </button>
            </div>
          </div>

          {/* CARTE 2 : LE MAIL CLUB STICKY & CODE COURRIER */}
          <div
            ref={codeSectionRef}
            id="espace-codes-comptes"
            className="bg-white border border-[#E5DDD0] rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6 shadow-2xs"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="w-11 h-11 rounded-xl bg-[#FAF4EA] border border-[#DFC9AE] flex items-center justify-center text-[#C83E4D]">
                  <Heart className="w-5 h-5" />
                </div>
                <span className="text-xs font-semibold text-[#C83E4D]">Abonnement mensuel</span>
              </div>

              <div>
                <h3 className="font-editorial text-xl font-semibold text-[#1E1B18]">
                  Le Mail Club Sticky
                </h3>
                <p className="text-xs sm:text-sm text-[#5C534A] mt-1.5 leading-relaxed">
                  Pour accéder à l’ensemble des jeux exclusifs, il faut être membre du{' '}
                  <strong className="font-semibold text-[#1E1B18]">Mail Club Sticky</strong>. Chaque mois,
                  tu reçois ta lettre illustrée dans ta boîte aux lettres et les accès complets en ligne.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                {onOpenMailClub && (
                  <button
                    type="button"
                    onClick={onOpenMailClub}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#C83E4D] hover:bg-[#A9313F] text-white font-semibold rounded-xl text-xs transition-colors cursor-pointer"
                  >
                    <span>Découvrir le Mail Club Sticky</span>
                  </button>
                )}

                <a
                  href="https://www.patreon.com/c/Stickyandkawaii62"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${
                    onOpenMailClub
                      ? 'bg-[#FAF7F2] hover:bg-[#EFEAE1] text-[#1E1B18] border border-[#D6CEC2]'
                      : 'w-full bg-[#C83E4D] hover:bg-[#A9313F] text-white'
                  } inline-flex items-center justify-center gap-1.5 py-2.5 px-4 font-semibold rounded-xl text-xs transition-colors`}
                >
                  <span>Rejoindre sur Patreon</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                {onOpenPostOffice && (
                  <button
                    type="button"
                    onClick={onOpenPostOffice}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#FAF4EA] hover:bg-[#F3E7D4] text-[#8F2432] border border-[#DFC9AE] font-semibold rounded-xl text-xs transition-colors cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Bureau de Poste</span>
                  </button>
                )}

                {onOpenAdvent && (
                  <button
                    type="button"
                    onClick={onOpenAdvent}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#F2F7F4] hover:bg-[#E4EFE8] text-[#1B4332] border border-[#B6D0C0] font-semibold rounded-xl text-xs transition-colors cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Calendrier de l’Avent</span>
                  </button>
                )}
              </div>
            </div>

            {/* DÉBLOQUER PAR CODE */}
            <div className="pt-4 border-t border-[#E5DDD0] space-y-2.5">
              <label
                htmlFor="visitor-code-input"
                className="block text-xs font-semibold text-[#1E1B18] flex items-center gap-1.5"
              >
                <KeyRound className="w-3.5 h-3.5 text-[#21463A]" />
                <span>Tu as un code reçu dans ton courrier Mail Club Sticky ?</span>
              </label>

              <form onSubmit={handleLaunchCode} className="flex gap-2">
                <input
                  id="visitor-code-input"
                  type="text"
                  value={gameCodeInput}
                  onChange={(e) => {
                    setGameCodeInput(e.target.value);
                    if (codeError) setCodeError(null);
                  }}
                  placeholder="Code du jeu (ex: 178868)"
                  className="flex-1 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#1E1B18] placeholder:text-[#8A8177] focus:outline-none focus:border-[#21463A] font-postal-mono uppercase"
                />
                <button
                  type="submit"
                  disabled={!gameCodeInput.trim() || isCheckingCode}
                  className="py-2.5 px-4 bg-[#21463A] hover:bg-[#B82E3D] disabled:opacity-50 text-white rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <span>{isCheckingCode ? 'Vérification...' : 'Ouvrir'}</span>
                </button>
              </form>

              {codeError && (
                <div className="p-2.5 bg-[#FFF5F5] border border-[#F5C2C7] text-[#991B1B] text-xs rounded-xl font-medium">
                  {codeError}
                </div>
              )}
            </div>
          </div>
        </section>
      </main>

      {activeStaticGame && (
        <StaticGameViewer
          game={activeStaticGame}
          onClose={() => setActiveStaticGame(null)}
        />
      )}

      {/* 3. PIED DE PAGE */}
      <Footer onAdminClick={() => handleOpenAuth('login')} />

      {/* BOUTON REVENIR EN HAUT */}
      <ScrollToTopButton />

      {/* MODAL DE CONNEXION / INSCRIPTION */}
      {showAuthModal && (
        <div
          className="fixed inset-0 bg-[#1E1B18]/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in cursor-pointer"
          onClick={() => setShowAuthModal(false)}
        >
          <div className="w-full max-w-md cursor-default" onClick={(e) => e.stopPropagation()}>
            <LoginScreen
              initialMode={authMode}
              onLogin={(email, isNewAccount, firstName) => {
                setShowAuthModal(false);
                onLogin(email, isNewAccount, firstName);
              }}
              onClose={() => setShowAuthModal(false)}
            />
          </div>
        </div>
      )}

      {/* MODAL D'ACCÈS MAIL CLUB STICKY (AU CLIC SUR UN JEU RÉSERVÉ) */}
      {lockedModalGame && (
        <div
          className="fixed inset-0 bg-[#1E1B18]/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in cursor-pointer"
          onClick={() => setLockedModalGame(null)}
        >
          <div
            className="bg-white border border-[#E5DDD0] rounded-2xl max-w-md w-full p-6 sm:p-7 shadow-xl space-y-5 cursor-default relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLockedModalGame(null)}
              className="absolute top-4 right-4 w-8 h-8 rounded-lg bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#E5DDD0] text-[#5C534A] hover:text-[#1E1B18] flex items-center justify-center cursor-pointer"
              aria-label="Fermer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="space-y-2 pr-8">
              <p className="text-xs font-semibold text-[#C83E4D]">
                Réservé au Mail Club Sticky
              </p>
              <h3 className="font-editorial text-xl font-semibold text-[#1E1B18]">
                {lockedModalGame.title}
              </h3>
              <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed">
                Ce jeu est réservé aux membres du Mail Club Sticky. Connecte-toi avec ton compte membre ou saisis le code reçu dans ton courrier.
              </p>
            </div>

            <form onSubmit={handleLaunchCode} className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-4 space-y-2.5">
              <label className="block text-xs font-semibold text-[#1E1B18]">
                Tu as le code de ce jeu ?
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={gameCodeInput}
                  onChange={(e) => {
                    setGameCodeInput(e.target.value);
                    if (codeError) setCodeError(null);
                  }}
                  placeholder="Ex: 178868"
                  className="flex-1 bg-white border border-[#D6CEC2] rounded-lg px-3 py-2 text-xs font-semibold text-[#1E1B18] font-postal-mono uppercase focus:outline-none focus:border-[#21463A]"
                />
                <button
                  type="submit"
                  disabled={!gameCodeInput.trim() || isCheckingCode}
                  className="px-4 py-2 bg-[#21463A] hover:bg-[#B82E3D] disabled:opacity-50 text-white rounded-lg text-xs font-semibold cursor-pointer"
                >
                  {isCheckingCode ? '...' : 'Ouvrir'}
                </button>
              </div>
              {codeError && (
                <p className="text-xs text-[#991B1B] font-medium">{codeError}</p>
              )}
            </form>

            <div className="space-y-2.5">
              {onOpenMailClub ? (
                <button
                  type="button"
                  onClick={() => {
                    setLockedModalGame(null);
                    onOpenMailClub();
                  }}
                  className="w-full py-3 bg-[#C83E4D] hover:bg-[#A9313F] text-white rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                >
                  Découvrir le Mail Club Sticky
                </button>
              ) : (
                <a
                  href="https://www.patreon.com/c/Stickyandkawaii62"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3 bg-[#C83E4D] hover:bg-[#A9313F] text-white rounded-xl text-xs sm:text-sm font-semibold transition-colors flex items-center justify-center gap-2"
                >
                  <span>Rejoindre le Mail Club Sticky</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              )}

              <button
                type="button"
                onClick={() => handleOpenAuth('login')}
                className="w-full py-2.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] rounded-xl text-xs font-semibold transition-colors cursor-pointer"
              >
                Déjà membre ? Me connecter
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
