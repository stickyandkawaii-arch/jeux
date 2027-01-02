import React, { Suspense, useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  GameItem,
  PlayerScore,
  GameType,
  UploadedImage,
  GameCategory,
  PostInteraction,
  PostInteractionLog,
  PostOfficeSettings,
  AdventDay,
  AdventCalendarSettings,
  AdventOpenLog,
  MailClubFormula,
  MailClubPageSettings,
  HomePageSettings,
  ContactPageSettings,
  ShopProduct,
  ShopPromoCode,
  ShopStoreSettings,
  ShopOrder,
  ShopCartItem,
  ShopWishlistItem,
  ShopLegalPageSlug,
  ShopCustomerProfile,
  ShopNewsletterSubscriber,
  ShopSubscription,
  ShopSubscriptionPlanType,
  ShopSupportTicket,
  ShopReturnCase,
  AdventureItem,
  AdventureProgressEntry,
  AdventureStep,
  GuestMergeCandidateSummary,
} from './types';
import { DEFAULT_GAMES } from './data/defaultGames';
import { DEFAULT_POST_INTERACTIONS, DEFAULT_POST_OFFICE_SETTINGS } from './data/defaultPostInteractions';
import { DEFAULT_ADVENT_DAYS, DEFAULT_ADVENT_SETTINGS } from './data/defaultAdventDays';
import { DEFAULT_MAIL_CLUB_SETTINGS } from './data/defaultMailClubSettings';
import { getAuthHeaders } from './utils/archiveRewardsClient';
import {
  collectAdventureGameIdSet,
  deleteAdventureFromFirestore,
  deleteAdventureProgressInFirestore,
  fetchAdventuresFromFirestore,
  isGameInAdventureSet,
  isGameVisibleInCatalog,
  loadAdventuresFromStorage,
  loadAllAdventureProgress,
  markAdventureStepCompletedInMap,
  mergeAdventureProgressMaps,
  pushAdventureProgressToFirestore,
  resetAdventureProgressInMap,
  saveAllAdventureProgress,
  saveAdventuresToStorage,
  saveAdventureToFirestore,
  syncAdventureProgressItemsWithCatalog,
  touchAdventurePlayProgressInMap,
  unlockStepPasswordInMap,
} from './utils/adventureEngine';
import {
  applyGuestMergeSelection,
  deleteAllAdventureStepSaves,
  detectGuestMergeCandidates,
  syncCloudSavesForUser,
} from './utils/universalSaveEngine';
import { GuestMergeRecoveryModal } from './components/SaveStatusAndResumeModals';
import { AdventureCatalogCard } from './components/common/AdventureCatalogCard';
import { DEFAULT_HOME_SETTINGS } from './data/defaultHomeSettings';
import { DEFAULT_CONTACT_SETTINGS } from './data/defaultContactSettings';
import { ShopSlideCartDrawer } from './components/shop/ShopSlideCartDrawer';
import { GIFT_CARD_PRODUCT_ID, withGiftCardProduct } from './data/giftCardProduct';
import type { ShopBVTab } from './components/shop/ShopAdminBV';
import { lazyWithRetry } from './utils/lazyWithRetry';

import { MailClubPromoCard } from './components/common/MailClubPromoCard';
// Shared route/component chunk loaders so we can both lazy-load and silently prefetch them in background
const loadHomePage = () => import('./components/home/HomePage');
const loadHeader = () => import('./components/Header');
const loadGameCard = () => import('./components/GameCard');
const loadGameCreator = () => import('./components/GameCreator');
const loadGeneratorHub = () => import('./components/GeneratorHub');
const loadImageUploader = () => import('./components/ImageUploader');
const loadSharedImageViewer = () => import('./components/SharedImageViewer');
const loadSubscriberStatsModal = () => import('./components/SubscriberStatsModal');
const loadSingleGamePortal = () => import('./components/SingleGamePortal');
const loadMemberDashboardView = () => import('./components/MemberDashboardView');
const loadVisitorPortalView = () => import('./components/VisitorPortalView');
const loadSubscriberViews = () => import('./components/SubscriberViews');
const loadPostOfficePortal = () => import('./components/postoffice/PostOfficePortal');
const loadAdventCalendarPortal = () => import('./components/advent/AdventCalendarPortal');
const loadMailClubPage = () => import('./components/mailclub/MailClubPage');
const loadContactPage = () => import('./components/contact/ContactPage');
const loadShopPortal = () => import('./components/shop/ShopPortal');
const loadSantaWishlistModal = () => import('./components/shop/SantaWishlistModal');
const loadMailClubSubscribeModal = () => import('./components/shop/MailClubSubscribeModal');
const loadBlogPortal = () => import('./blog/App');
const loadShopFaqPage = () => import('./components/shop/ShopFaqPage');
const loadCustomerViews = () => import('./components/shop/CustomerServiceAndAccountViews');
const loadAdminChangelogModal = () => import('./components/AdminChangelogModal');
const loadAdventureManager = () => import('./components/AdventureManager');
const loadAdventurePortalView = () => import('./components/AdventurePortalView');
const loadValbrumeMapPortal = () => import('./components/valbrume/ValbrumeMapPortal');

// Route-level & modal-level code splitting with automatic retry on transient module fetch errors
const HomePage = lazyWithRetry(() => loadHomePage().then((m) => ({ default: m.HomePage })));
const Header = lazyWithRetry(() => loadHeader().then((m) => ({ default: m.Header })));
const GameCard = lazyWithRetry(() => loadGameCard().then((m) => ({ default: m.GameCard })));
const GameCreator = lazyWithRetry(() => loadGameCreator().then((m) => ({ default: m.GameCreator })));
const GeneratorHub = lazyWithRetry(() => loadGeneratorHub().then((m) => ({ default: m.GeneratorHub })));
const ImageUploader = lazyWithRetry(() => loadImageUploader().then((m) => ({ default: m.ImageUploader })));
const SharedImageViewer = lazyWithRetry(() => loadSharedImageViewer().then((m) => ({ default: m.SharedImageViewer })));
const SubscriberStatsModal = lazyWithRetry(() => loadSubscriberStatsModal().then((m) => ({ default: m.SubscriberStatsModal })));
const SingleGamePortal = lazyWithRetry(() => loadSingleGamePortal().then((m) => ({ default: m.SingleGamePortal })));
const MemberDashboardView = lazyWithRetry(() => loadMemberDashboardView().then((m) => ({ default: m.MemberDashboardView })));
const VisitorPortalView = lazyWithRetry(() => loadVisitorPortalView().then((m) => ({ default: m.VisitorPortalView })));
const LoginScreen = lazyWithRetry(() => loadSubscriberViews().then((m) => ({ default: m.LoginScreen })));
const PostOfficePortal = lazyWithRetry(() => loadPostOfficePortal().then((m) => ({ default: m.PostOfficePortal })));
const AdventCalendarPortal = lazyWithRetry(() => loadAdventCalendarPortal().then((m) => ({ default: m.AdventCalendarPortal })));
const MailClubPage = lazyWithRetry(() => loadMailClubPage().then((m) => ({ default: m.MailClubPage })));
const ContactPage = lazyWithRetry(() => loadContactPage().then((m) => ({ default: m.ContactPage })));
const ShopPortal = lazyWithRetry(() => loadShopPortal().then((m) => ({ default: m.ShopPortal })));
const SantaWishlistModal = lazyWithRetry(() => loadSantaWishlistModal().then((m) => ({ default: m.SantaWishlistModal })));
const MailClubSubscribeModal = lazyWithRetry(() => loadMailClubSubscribeModal().then((m) => ({ default: m.MailClubSubscribeModal })));
const BlogPortal = lazyWithRetry(() => loadBlogPortal().then((m) => ({ default: m.BlogPortal })));
const ShopFaqPage = lazyWithRetry(() => loadShopFaqPage().then((m) => ({ default: m.ShopFaqPage })));
const CustomerAccountView = lazyWithRetry(() => loadCustomerViews().then((m) => ({ default: m.CustomerAccountView })));
const LegalPageView = lazyWithRetry(() => loadCustomerViews().then((m) => ({ default: m.LegalPageView })));
const NewsletterPageView = lazyWithRetry(() => loadCustomerViews().then((m) => ({ default: m.NewsletterPageView })));
const OrderTrackingView = lazyWithRetry(() => loadCustomerViews().then((m) => ({ default: m.OrderTrackingView })));
const RetractionPageView = lazyWithRetry(() => loadCustomerViews().then((m) => ({ default: m.RetractionPageView })));
const AdminChangelogModal = lazyWithRetry(() => loadAdminChangelogModal().then((m) => ({ default: m.AdminChangelogModal })));
const AdventureManager = lazyWithRetry(() => loadAdventureManager().then((m) => ({ default: m.AdventureManager })));
const AdventurePortalView = lazyWithRetry(() => loadAdventurePortalView().then((m) => ({ default: m.AdventurePortalView })));
const ValbrumeMapPortal = lazyWithRetry(() => loadValbrumeMapPortal().then((m) => ({ default: m.ValbrumeMapPortal })));
import {
  deleteShopCart,
  deleteShopCustomer,
  deleteShopNewsletterSubscriber,
  deleteShopSubscription,
  deleteShopTicket,
  loadShopCustomers,
  loadShopNewsletter,
  loadShopOrdersForUser,
  loadShopReturnCases,
  loadShopSubscriptions,
  loadShopTickets,
  saveShopCustomer,
  saveShopNewsletterSubscriber,
  saveShopReturnCase,
  saveShopSubscription,
  saveShopTicket,
  sendShopTemplateEmail,
} from './utils/shopDataService';
import {
  creditOrderLoyalty,
  fetchCloudLoyaltyAccounts,
  getLoyaltyDocId,
  removeLoyaltyAccountByEmail,
} from './utils/loyaltyService';
import { formatParisDateTime } from './utils/shopPricingEngine';
import {
  normalizeFormulaVoyageurWording,
  replaceVisiteurWithVoyageur,
} from './utils/mailClubEdition';
import {
  DEFAULT_SHOP_PRODUCTS,
  DEFAULT_SHOP_SETTINGS,
  upgradeLegacyDefaultShippingIfNeeded,
} from './data/defaultShopSettings';
import {
  addUniqueCaseInsensitive,
  hasPendingSubCategoriesData,
  migrateSubCategoriesToCollections,
} from './utils/shopCollectionMigration';
import {
  migrateExistingTattooProducts,
  syncProductFormatsRegistry,
} from './utils/illustrationVariants';
import { broadcastFaqSettingsUpdate, resolveFaqSettings } from './data/defaultFaqContent';
import { OfficialShopHeader } from './components/OfficialShopHeader';
import { getGameCategory, isAdminEmail, getCustomSlugs } from './utils/categoriesAndUrls';
import {
  resolveAppRoute,
  navigateToMainHome,
  navigateToGamesSalon,
  navigateToPath,
  convertLegacyHashToCleanPath,
  getCanonicalPathForRoute,
  getGamesSalonPath,
  ROUTE_CHANGED_EVENT,
  ShopTabRoute,
  SubAppRoute,
} from './utils/appRouter';
import { db, collection, doc, setDoc, deleteDoc, getDoc, getDocs, updateDoc, onSnapshot, query, where, limit, handleFirestoreError, OperationType, auth, onAuthStateChanged, deserializeFromFirestore, sanitizeForFirestore } from './firebase';
import { deepCompressEmbeddedImages, inspectEmbeddedImages } from './utils/imageUpload';
import {
  fetchFreshHomeSettingsFromCloud,
  fetchHomeDraftSettingsFromCloud,
  saveHomeSettingsToCloud,
  saveHomeDraftSettingsToCloud,
  HomeCloudSaveResult,
} from './utils/homeSettingsCloud';
import { idbGet, idbSet } from './utils/shopIdbCache';
import {
  dedupeAndSortShopProducts,
  extractHomeCriticalImageUrls,
  extractShopCriticalImageUrls,
  fetchActiveShopProductsViaRest,
  fetchBlogSyncViaRestAndCache,
  fetchFastShopSettingsViaRest,
  fetchFirestoreDocViaRest,
  getHydratedBootSnapshot,
  getOptimizedProductImageUrl,
  getPrimaryProductImage,
  preloadImagesAndDecode,
  fetchPublicSnapshotFromServer,
  invalidateServerPublicSnapshot,
  preloadImagesInBackground,
} from './utils/fastBootstrapAndPreload';
import { BVCloudBackupSnapshotData } from './utils/bvCloudBackupService';
import { performCloudSync, restoreFromCloud, getCurrentScheduledSlot, getLastSyncTime, LAST_SYNC_SLOT_KEY, isSampleGame, isGameDeleted, addDeletedGameId, unmarkDeletedGameId, exportToJsonBackup, importFromJsonFile } from './services/cloudSync';
import { isSameGameIdentity, mergeImportedGamesNoDuplicates } from './utils/gameImportDedupe';
import { Footer } from './components/Footer';
import { StaticGameViewer } from './components/StaticGameViewer';
import { CarteAtelier } from './components/CarteAtelier';
import {
  STATIC_GAME_ITEMS,
  getStaticGameVisualKey,
  isStaticLocalGame,
  matchesStaticGameSearch,
} from './data/staticGamesRegistry';
import { ScrollToTopButton } from './components/ScrollToTopButton';
import {
  CHRISTMAS_PAGE_BG,
  ChaletAwningStrip,
  HollySprigCorner,
} from './components/common/ChristmasThemeDecor';
import {
  DirectEditToggleButton,
  DirectPageToolbar,
  DirectText,
} from './components/common/DirectEditPrimitives';
import {
  applySiteAmbianceToDom,
  getActiveCustomAmbianceFromSettings,
  getActiveSiteTheme,
  getThemeUiTokens,
} from './utils/siteTheme';
import {
  arrayBufferToBase64,
  inferMimeType,
  isUnexpectedHtmlResponse,
  saveRewardFileToFirestore,
} from './utils/rewardFiles';
import {
  isValidGaMeasurementId,
  subscribeGaConsentChanges,
  syncGoogleAnalyticsTag,
  trackGaPageView,
} from './utils/googleAnalyticsTag';

import { Play, Trophy, Sparkles, CheckCircle2, User, Gamepad2, PlusCircle, Search, BookOpen, Brain, Puzzle, HelpCircle, LayoutGrid, LogOut, Cloud, RefreshCw, Check, Heart, Crown, Filter, ChevronDown, Users, Upload, Download, FileJson, Compass } from 'lucide-react';

// Fallback Game for Gazette 178868
const GAZETTE_178868_GAME: GameItem = {
  id: 'game-178868',
  shortCode: '178868',
  title: 'Le Puzzle Sticky & Kawaii',
  description: 'Reconstitue le puzzle coulissant interactif Sticky & Kawaii !',
  gameType: 'slidingpuzzle' as GameType,
  category: 'Logique' as GameCategory,
  creatorName: 'Sticky & Kawaii',
  themeColor: 'rose',
  createdAt: 1726488000000,
  updatedAt: 1726488000000,
  isDraft: false,
  data: {
    gridSize: 3,
    imageUrl: "/assets/logo.png",
    items: ["1", "2", "3", "4", "5", "6", "7", "8"]
  },
  settings: { allowRetry: true, showLeaderboard: true },
  stats: { playsCount: 0, completionsCount: 0 }
};



function loadInitialAdventDays(): AdventDay[] {
  const map = new Map<number, AdventDay>();
  for (const def of DEFAULT_ADVENT_DAYS) {
    map.set(def.day, def);
  }
  try {
    const saved = localStorage.getItem('mailclub_advent_days');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && typeof item.day === 'number' && item.day >= 1 && item.day <= 24) {
            const existing = map.get(item.day);
            if (!existing || (item.updatedAt || 0) >= (existing.updatedAt || 0)) {
              map.set(item.day, item);
            }
          }
        }
      }
    }
  } catch (e) {}
  return Array.from(map.values()).sort((a, b) => a.day - b.day);
}

function getDeletedPostIds(): string[] {
  try {
    const raw = localStorage.getItem('mailclub_deleted_post_ids');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map((s) => String(s).toLowerCase().trim());
    }
  } catch (e) {}
  return [];
}

function addDeletedPostIds(ids: string[]) {
  try {
    const existing = getDeletedPostIds();
    const merged = Array.from(new Set([...existing, ...ids.map((s) => String(s).toLowerCase().trim())]));
    localStorage.setItem('mailclub_deleted_post_ids', JSON.stringify(merged));
  } catch (e) {}
}

function loadInitialPostInteractions(): PostInteraction[] {
  const deleted = new Set(getDeletedPostIds());
  const map = new Map<string, PostInteraction>();

  for (const def of DEFAULT_POST_INTERACTIONS) {
    if (!deleted.has(def.id.toLowerCase()) && !deleted.has(def.shortCode.toLowerCase())) {
      map.set(def.id, def);
    }
  }

  try {
    const saved = localStorage.getItem('mailclub_post_interactions');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (!item || !item.id) continue;
          const idLow = String(item.id).toLowerCase().trim();
          const codeLow = String(item.shortCode || '').toLowerCase().trim();
          if (deleted.has(idLow) || (codeLow && deleted.has(codeLow))) continue;
          const existing = map.get(item.id);
          if (!existing || (item.updatedAt || item.createdAt || 0) >= (existing.updatedAt || existing.createdAt || 0)) {
            map.set(item.id, item);
          }
        }
      }
    }
  } catch (e) {}

  return Array.from(map.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

function resolvePostInteractionSynchronously(codeOrId: string, list: PostInteraction[]): PostInteraction | null {
  if (!codeOrId) return null;
  const clean = codeOrId.trim().toLowerCase();
  return (
    list.find(
      (i) =>
        i.id.toLowerCase() === clean ||
        (i.shortCode && i.shortCode.toLowerCase() === clean)
    ) || null
  );
}



function resolveGameSynchronously(codeOrId: string, payloadStr: string, currentGames: GameItem[], _allowGenericFallback: boolean = false): GameItem | null {
  if (!codeOrId) return null;

  // 1. Try to decode payload if present
  if (payloadStr) {
    try {
      const decodedJson = decodeURIComponent(escape(atob(decodeURIComponent(payloadStr))));
      const parsed = JSON.parse(decodedJson);
      if (parsed && parsed.t) {
        return {
          id: codeOrId.startsWith('game-') ? codeOrId : `game-${codeOrId}`,
          shortCode: codeOrId,
          title: parsed.t,
          description: parsed.d || "Jeu exclusif partagé par Sticky & Kawaii !",
          gameType: parsed.gt || 'wordsearch',
          category: parsed.c || 'Mots',
          creatorName: 'KarineCréa',
          themeColor: 'rose',
          createdAt: Date.now(),
          data: parsed.da || {},
          settings: { allowRetry: true, showLeaderboard: true },
          stats: { playsCount: 1, completionsCount: 1 }
        };
      }
    } catch (e) {}
  }

  // 1.5 Check custom alias / slug
  try {
    const customSlugs = getCustomSlugs();
    const cleanKey = codeOrId.toLowerCase().trim();
    if (customSlugs[cleanKey] && customSlugs[cleanKey] !== codeOrId) {
      const target = customSlugs[cleanKey];
      const directFound = currentGames.find(g => g.id === target || g.shortCode === target || g.id.replace(/^game-/, '') === target);
      if (directFound) return directFound;
    }
  } catch (e) {}

  // 2. Search in current games (case-insensitive)
  const cleanLookup = codeOrId.trim().toLowerCase();
  const cleanNoPrefix = cleanLookup.replace(/^game-/, '');
  const matchesLookup = (g: GameItem) => {
    const gId = String(g.id || '').toLowerCase();
    const gShort = String(g.shortCode || '').toLowerCase();
    const gNoPrefix = gId.replace(/^game-/, '');
    return (
      gId === cleanLookup ||
      gId === `game-${cleanNoPrefix}` ||
      (Boolean(gShort) && (gShort === cleanLookup || gShort === cleanNoPrefix)) ||
      gNoPrefix === cleanNoPrefix ||
      (cleanLookup === '178868' && (gId === 'game-178868' || gShort === '178868'))
    );
  };

  const found = currentGames.find(matchesLookup);
  if (found) return found;

  // 3. Search in localStorage
  try {
    const saved = localStorage.getItem('gamecraft_games');
    if (saved) {
      const parsed: GameItem[] = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        const localFound = parsed.find(matchesLookup);
        if (localFound) return localFound;
      }
    }
  } catch (e) {}

  // 3.5 Search in DEFAULT_GAMES (strict exact ID / shortCode match only — never fuzzy substring matches)
  const defaultFound = DEFAULT_GAMES.find(g =>
    g.id.toLowerCase() === cleanLookup ||
    (g.shortCode && g.shortCode.toLowerCase() === cleanLookup) ||
    g.id.replace(/^game-/, '').toLowerCase() === cleanLookup
  );
  if (defaultFound) return defaultFound;

  // 4. Default fallback for Gazette 178868 only
  if (cleanLookup === '178868' || cleanLookup === 'game-178868') {
    return GAZETTE_178868_GAME;
  }

  // Never fabricate a demo sliding puzzle for unknown or still-loading games
  return null;
}

function sanitizeGameItem(g: GameItem): GameItem {
  if (!g) return g;
  const canonicalDef = DEFAULT_GAMES.find(d => d.id === g.id || (d.shortCode && d.shortCode === g.shortCode));
  const isMaelleWordsearch = g.id === 'game-344015' || 
    (g.title && g.title.toLowerCase().includes('récolte de maelle')) ||
    (g.title && g.title.toLowerCase().includes('recolte de maelle'));
    
  if (isMaelleWordsearch) {
    const defaultData = canonicalDef?.data || DEFAULT_GAMES[0].data;
    const hasValidWords = g.data && Array.isArray(g.data.words) && g.data.words.length > 0;
    return {
      ...g,
      title: "Mots mêlés de la grande récolte de Maelle",
      gameType: 'wordsearch',
      category: 'Mots',
      data: hasValidWords ? g.data : defaultData
    };
  }

  // General heuristic: if the title explicitly mentions "mots mêlés" or "mots meles" but gameType was saved as something else
  if (g.title && (g.title.toLowerCase().includes('mots mêlés') || g.title.toLowerCase().includes('mots meles')) && g.gameType !== 'wordsearch') {
    return {
      ...g,
      gameType: 'wordsearch',
      category: 'Mots',
      data: (g.data && Array.isArray(g.data.words)) ? g.data : { words: ["SEPTEMBRE", "RECOLTE", "AUTOMNE"] }
    };
  }

  return g;
}

export default function App() {
  const [showChangelogModal, setShowChangelogModal] = useState(false);
  const [subApp, setSubApp] = useState<SubAppRoute>(() => resolveAppRoute().subApp);
  const [shopTab, setShopTab] = useState<ShopTabRoute>(() => resolveAppRoute().shopTab || 'all');
  const [bvOpenRequest, setBvOpenRequest] = useState<{
    tab?: ShopBVTab;
    productId?: string | null;
    nonce: number;
  } | null>(null);
  const [selectedShopProductSlug, setSelectedShopProductSlug] = useState<string | null>(() => resolveAppRoute().productSlug || null);
  const [activeLegalSlug, setActiveLegalSlug] = useState<ShopLegalPageSlug>(() => resolveAppRoute().legalSlug || 'mentions-legales');
  const [activeBlogSlug, setActiveBlogSlug] = useState<string | null>(() => resolveAppRoute().blogSlug || null);
  const [shopCustomers, setShopCustomers] = useState<ShopCustomerProfile[]>([]);
  const [shopNewsletter, setShopNewsletter] = useState<ShopNewsletterSubscriber[]>([]);
  const [shopSupportTickets, setShopSupportTickets] = useState<ShopSupportTicket[]>([]);
  const [shopReturnCases, setShopReturnCases] = useState<ShopReturnCase[]>([]);
  const [shopSubscriptions, setShopSubscriptions] = useState<ShopSubscription[]>([]);
  const [subscribeModalState, setSubscribeModalState] = useState<{
    formula: MailClubFormula;
    initialPlan?: ShopSubscriptionPlanType;
    editionId?: string;
    editionMonthKey?: string;
  } | null>(null);

  // Global site-wide right-click protection (anti clic droit) & image drag protection
  useEffect(() => {
    const isEditableTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
    };
    const handleContextMenu = (e: MouseEvent) => {
      if (isEditableTarget(e.target)) return;
      e.preventDefault();
    };
    const handleDragStart = (e: DragEvent) => {
      if (e.target instanceof HTMLImageElement) {
        e.preventDefault();
      }
    };
    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('dragstart', handleDragStart);
    return () => {
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('dragstart', handleDragStart);
    };
  }, []);
  const [games, setGames] = useState<GameItem[]>(() => {
    const map = new Map<string, GameItem>();

    // 1. Always include DEFAULT_GAMES first (unless deleted)
    for (const def of DEFAULT_GAMES) {
      if (!isSampleGame(def) && !isGameDeleted(def)) {
        map.set(def.id, def);
      }
    }

    // 2. Load saved local games (overriding default games so user edits like isDraft take precedence)
    const saved = localStorage.getItem('gamecraft_games');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          parsed
            .map(sanitizeGameItem)
            .forEach(item => {
              if (item && item.id && !isSampleGame(item) && !isGameDeleted(item)) {
                const existing = map.get(item.id);
                if (!existing) {
                  map.set(item.id, item);
                } else {
                  const localTime = item.updatedAt || item.createdAt || 0;
                  const defTime = existing.updatedAt || existing.createdAt || 0;
                  if (localTime >= defTime) {
                    map.set(item.id, { ...existing, ...item });
                  } else {
                    map.set(item.id, { ...item, ...existing });
                  }
                }
              }
            });
        }
      } catch (e) {}
    }

    return Array.from(map.values())
      .map(sanitizeGameItem)
      .filter(g => !isSampleGame(g) && !isGameDeleted(g))
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  });

  const [isFirebaseAuthed, setIsFirebaseAuthed] = useState(false);

  const [scores, setScores] = useState<PlayerScore[]>(() => {
    const defaultInitialScores: PlayerScore[] = [
      {
        id: "score-1790107698522-ieb02",
        gameId: "game-178868",
        playerName: "stickyandkawaii@gmail.com",
        score: 50,
        maxScore: 100,
        timeSpentSeconds: 123,
        completedAt: 1790107698522,
        moves: 176,
        isSubscriber: true
      },
      {
        id: "score-1790107425628-ffx6m",
        gameId: "game-178868",
        playerName: "stickyandkawaii@gmail.com",
        score: 50,
        maxScore: 100,
        timeSpentSeconds: 64,
        completedAt: 1790107425628,
        moves: 90,
        isSubscriber: true
      },
      {
        id: "score-1789761768806-4ecdm",
        gameId: "game-178868",
        playerName: "stickyandkawaii@gmail.com",
        score: 51,
        maxScore: 100,
        timeSpentSeconds: 58,
        completedAt: 1789761768806,
        moves: 76,
        isSubscriber: true
      },
      {
        id: "score-1789741081129-myny1",
        gameId: "game-178868",
        playerName: "talaetleschats07@gmail.com",
        score: 50,
        maxScore: 100,
        timeSpentSeconds: 247,
        completedAt: 1789741081129,
        moves: 178,
        isSubscriber: true
      }
    ];

    try {
      const saved = localStorage.getItem('gamecraft_scores');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const map = new Map<string, PlayerScore>();
          defaultInitialScores.forEach(s => map.set(s.id, s));
          parsed.forEach(s => { if (s && s.id) map.set(s.id, s); });
          return Array.from(map.values());
        }
      }
    } catch (e) {}
    return defaultInitialScores;
  });

  const [activeTab, setActiveTab] = useState<'games' | 'create' | 'adventures' | 'stats' | 'dashboard' | 'generator' | 'uploader'>('games');
  const [adventures, setAdventures] = useState<AdventureItem[]>(() => loadAdventuresFromStorage());
  const [adventureProgressMap, setAdventureProgressMap] = useState<Record<string, AdventureProgressEntry>>(() => {
    try {
      const initialEmail = localStorage.getItem('gazette_user_email') || auth.currentUser?.email || '';
      return loadAllAdventureProgress(initialEmail);
    } catch {
      return loadAllAdventureProgress('guest');
    }
  });
  const [guestMergeSummary, setGuestMergeSummary] = useState<GuestMergeCandidateSummary | null>(null);
  const [activeAdventureId, setActiveAdventureId] = useState<string | null>(() => {
    try {
      const raw = sessionStorage.getItem('sticky_active_adventure_ctx');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.adventureId === 'string') return parsed.adventureId;
      }
    } catch {}
    return null;
  });
  const [activeAdventureStepId, setActiveAdventureStepId] = useState<string | null>(() => {
    try {
      const raw = sessionStorage.getItem('sticky_active_adventure_ctx');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.stepId === 'string') return parsed.stepId;
      }
    } catch {}
    return null;
  });
  const [viewingAdventurePortalId, setViewingAdventurePortalId] = useState<string | null>(() => {
    try {
      const route = resolveAppRoute();
      if (!route.gameCode) {
        const saved = sessionStorage.getItem('sticky_viewing_adventure_id');
        if (saved) return saved;
      }
    } catch {}
    return null;
  });

  // Never let games actively referenced by any adventure remain trapped in local deleted_game_ids
  useEffect(() => {
    for (const adv of adventures) {
      for (const step of adv.steps || []) {
        if (step.gameId) unmarkDeletedGameId(step.gameId);
      }
    }
  }, [adventures]);

  // Sync adventures from Firestore lazily (only when visiting Games / single game / BV, at most once)
  const loadedAdventuresRef = useRef(false);
  useEffect(() => {
    const needsAdventures =
      subApp === 'games' ||
      (subApp === 'shop' && shopTab === 'bv') ||
      Boolean(resolveAppRoute().gameCode);
    if (!needsAdventures || loadedAdventuresRef.current) return;
    loadedAdventuresRef.current = true;
    let active = true;
    fetchAdventuresFromFirestore()
      .then((cloudAdvs) => {
        if (!active || cloudAdvs.length === 0) return;
        cloudAdvs.forEach((a) => {
          (a.steps || []).forEach((s) => {
            if (s.gameId) unmarkDeletedGameId(s.gameId);
          });
        });
        setAdventures((prev) => {
          const map = new Map<string, AdventureItem>();
          prev.forEach((a) => map.set(a.id, a));
          cloudAdvs.forEach((a) => {
            const existing = map.get(a.id);
            if (!existing || (a.updatedAt || a.createdAt || 0) >= (existing.updatedAt || existing.createdAt || 0)) {
              map.set(a.id, a);
            }
          });
          const merged = Array.from(map.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
          saveAdventuresToStorage(merged);
          return merged;
        });
      })
      .catch(() => {
        loadedAdventuresRef.current = false;
      });
    return () => {
      active = false;
    };
  }, [subApp, shopTab]);

  const [selectedCategoryFilters, setSelectedCategoryFilters] = useState<string[]>(['Toutes']);
  const [selectedGameTypeFilter, setSelectedGameTypeFilter] = useState<string>('all');
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sharedImageViewing, setSharedImageViewing] = useState<UploadedImage | null>(null);

  const [selectedMemberStats, setSelectedMemberStats] = useState<string | null>(null);
  const [selectedGameForStats, setSelectedGameForStats] = useState<GameItem | null>(null);
  const [activeStaticGame, setActiveStaticGame] = useState<GameItem | null>(null);
  const [editingGame, setEditingGame] = useState<GameItem | null>(null);
  const [isAdminDirectEditingGames, setIsAdminDirectEditingGames] = useState(false);
  const [isSavingGamesCopy, setIsSavingGamesCopy] = useState(false);
  const [previewVisitorGames, setPreviewVisitorGames] = useState(false);
  const [adminGamesCopyDraft, setAdminGamesCopyDraft] = useState({
    adminTitle: 'Studio Créateur · Salon des Jeux',
    adminSubtitle:
      'Gère tes jeux illustrés, modifie les paramètres ou copie les liens publics pour tes publications et courriers du Mail Club Sticky.',
  });
  const [allSubscribers, setAllSubscribers] = useState<{ email: string; lastActive?: number; unlockedGameIds?: string[]; role?: string; isSubscriber?: boolean; firstName?: string; deleteRequested?: boolean; deleteRequestedAt?: number }[]>(() => {
    try {
      const saved = localStorage.getItem('gamecraft_subscribers');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {}
    return [
      { email: "talaetleschats07@gmail.com", firstName: "Tala", role: "subscriber", isSubscriber: true, unlockedGameIds: ["game-178868"], lastActive: 1789741081129, createdAt: 1789741081129 },
      { email: "stickyandkawaii@gmail.com", firstName: "Sticky & Kawaii", role: "admin", isSubscriber: true, unlockedGameIds: ["game-178868"], lastActive: Date.now(), createdAt: 1789741081129 },
      { email: "karinecrea@gmail.com", firstName: "Karine", role: "admin", isSubscriber: true, unlockedGameIds: [], lastActive: Date.now(), createdAt: 1789741081129 },
      { email: "karinecrea62@gmail.com", firstName: "Karine", role: "admin", isSubscriber: true, unlockedGameIds: [], lastActive: Date.now(), createdAt: 1789741081129 }
    ];
  });
  const [favorites, setFavorites] = useState<string[]>([]);

  // Synchronize allSubscribers to localStorage whenever changed
  useEffect(() => {
    try {
      localStorage.setItem('gamecraft_subscribers', JSON.stringify(allSubscribers));
    } catch (e) {}
  }, [allSubscribers]);

  const [currentUserEmail, setCurrentUserEmail] = useState<string>(() => {
    try {
      return localStorage.getItem('gazette_user_email') || auth.currentUser?.email || '';
    } catch (e) {
      return auth.currentUser?.email || '';
    }
  });

  // Sync subscriber's cloud adventureProgress + universal saves & detect guest merge candidates on login / reconnect
  useEffect(() => {
    if (!currentUserEmail || !currentUserEmail.includes('@')) {
      setAdventureProgressMap(loadAllAdventureProgress('guest'));
      setGuestMergeSummary(null);
      return;
    }
    let active = true;
    const cleanEmail = currentUserEmail.trim().toLowerCase();
    setAdventureProgressMap(loadAllAdventureProgress(cleanEmail));

    const runCloudSyncAndMergeCheck = () => {
      if (!active || !isFirebaseAuthed) return;
      const authedEmail = (auth.currentUser?.email || '').trim().toLowerCase();
      if (
        !authedEmail ||
        (authedEmail !== cleanEmail && !isAdminEmail(authedEmail))
      ) {
        return;
      }
      getDoc(doc(db, 'subscribers', cleanEmail))
        .then((snap) => {
          if (!active || !snap.exists()) return;
          const data = deserializeFromFirestore(snap.data()) as any;
          if (data && data.adventureProgress && typeof data.adventureProgress === 'object') {
            setAdventureProgressMap((prev) => {
              const merged = mergeAdventureProgressMaps(prev, data.adventureProgress);
              saveAllAdventureProgress(merged, cleanEmail);
              return merged;
            });
          }
        })
        .catch(() => {});

      void syncCloudSavesForUser(cleanEmail);
      detectGuestMergeCandidates(cleanEmail)
        .then((summary) => {
          if (active && summary) {
            setGuestMergeSummary(summary);
          }
        })
        .catch(() => {});
    };

    runCloudSyncAndMergeCheck();

    const handleOnline = () => {
      void syncCloudSavesForUser(cleanEmail);
    };
    window.addEventListener('online', handleOnline);

    return () => {
      active = false;
      window.removeEventListener('online', handleOnline);
    };
  }, [currentUserEmail, isFirebaseAuthed]);

  // Refresh already-obtained inventory items whenever an adventure is updated, without losing progression
  useEffect(() => {
    if (!adventures || adventures.length === 0) return;
    setAdventureProgressMap((prev) => {
      const { nextMap, changed } = syncAdventureProgressItemsWithCatalog(prev, adventures);
      if (!changed) return prev;
      saveAllAdventureProgress(nextMap, currentUserEmail);
      if (currentUserEmail && currentUserEmail.includes('@')) {
        pushAdventureProgressToFirestore(currentUserEmail, nextMap).catch(() => {});
      }
      return nextMap;
    });
  }, [adventures, currentUserEmail]);

  // Hydrate shop CRM, newsletter, support tickets, return cases & Mail Club subscriptions lazily
  // Only reads Firestore when authenticated AND on a view that actually displays these records (BV for admin, Account/MailClub/Checkout for customers).
  const loadedShopCrmScopeRef = useRef<string>('');
  useEffect(() => {
    if (!isFirebaseAuthed) return;
    const cleanEmail = (auth.currentUser?.email || currentUserEmail || '').trim().toLowerCase();
    if (!cleanEmail) return;
    const isAdminUser = isAdminEmail(cleanEmail);
    const needsAdminBvCrm = isAdminUser && subApp === 'shop' && shopTab === 'bv';
    const needsAdminValbrumeSubs =
      isAdminUser && (subApp === 'valbrume' || subApp === 'account' || subApp === 'mailclub');
    const needsCustomerCrm =
      !isAdminUser &&
      (subApp === 'account' ||
        subApp === 'mailclub' ||
        subApp === 'valbrume' ||
        (subApp === 'shop' && (shopTab === 'checkout' || shopTab === 'cart')));
    if (!needsAdminBvCrm && !needsAdminValbrumeSubs && !needsCustomerCrm) return;

    const scopeKey = `${cleanEmail}:${needsAdminBvCrm ? 'bv' : needsAdminValbrumeSubs ? 'admin_subs' : 'customer'}`;
    if (loadedShopCrmScopeRef.current === scopeKey) return;
    loadedShopCrmScopeRef.current = scopeKey;

    let active = true;
    const promises = needsAdminBvCrm
      ? Promise.all([
          loadShopCustomers(),
          loadShopNewsletter(),
          loadShopTickets(),
          loadShopReturnCases(),
          loadShopSubscriptions(),
        ])
      : needsAdminValbrumeSubs
      ? Promise.all([
          Promise.resolve([] as ShopCustomerProfile[]),
          Promise.resolve([] as ShopNewsletterSubscriber[]),
          Promise.resolve([] as ShopSupportTicket[]),
          Promise.resolve([] as ShopReturnCase[]),
          loadShopSubscriptions(),
        ])
      : Promise.all([
          loadShopCustomers(),
          Promise.resolve([] as ShopNewsletterSubscriber[]),
          Promise.resolve([] as ShopSupportTicket[]),
          Promise.resolve([] as ShopReturnCase[]),
          loadShopSubscriptions(),
        ]);

    promises.then(([custs, news, tkts, rets, subs]) => {
      if (!active) return;
      if (custs.length > 0) {
        setShopCustomers((prev) => {
          const map = new Map<string, ShopCustomerProfile>();
          prev.forEach((x) => { if (x?.id) map.set(x.id, x); });
          custs.forEach((x) => {
            if (x?.id) {
              const cur = map.get(x.id);
              if (!cur || (x.updatedAt || x.createdAt || 0) >= (cur.updatedAt || cur.createdAt || 0)) {
                map.set(x.id, x);
              }
            }
          });
          return Array.from(map.values());
        });
      }
      if (news.length > 0) {
        setShopNewsletter((prev) => {
          const map = new Map<string, ShopNewsletterSubscriber>();
          prev.forEach((x) => { if (x?.id) map.set(x.id, x); });
          news.forEach((x) => {
            if (x?.id) {
              const cur = map.get(x.id);
              if (!cur || (x.updatedAt || x.consentedAt || 0) >= (cur.updatedAt || cur.consentedAt || 0)) {
                map.set(x.id, x);
              }
            }
          });
          return Array.from(map.values());
        });
      }
      if (tkts.length > 0) {
        setShopSupportTickets((prev) => {
          const map = new Map<string, ShopSupportTicket>();
          prev.forEach((x) => { if (x?.id) map.set(x.id, x); });
          tkts.forEach((x) => {
            if (x?.id) {
              const cur = map.get(x.id);
              if (!cur || (x.updatedAt || x.createdAt || 0) >= (cur.updatedAt || cur.createdAt || 0)) {
                map.set(x.id, x);
              }
            }
          });
          return Array.from(map.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        });
      }
      if (rets.length > 0) {
        setShopReturnCases((prev) => {
          const map = new Map<string, ShopReturnCase>();
          prev.forEach((x) => { if (x?.id) map.set(x.id, x); });
          rets.forEach((x) => {
            if (x?.id) {
              const cur = map.get(x.id);
              if (!cur || (x.updatedAt || x.createdAt || 0) >= (cur.updatedAt || cur.createdAt || 0)) {
                map.set(x.id, x);
              }
            }
          });
          return Array.from(map.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        });
      }
      if (subs.length > 0) {
        setShopSubscriptions((prev) => {
          const map = new Map<string, ShopSubscription>();
          prev.forEach((x) => { if (x?.id) map.set(x.id, x); });
          subs.forEach((x) => {
            if (x?.id) {
              const cur = map.get(x.id);
              if (!cur || (x.updatedAt || x.createdAt || 0) >= (cur.updatedAt || cur.createdAt || 0)) {
                map.set(x.id, x);
              }
            }
          });
          const merged = Array.from(map.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
          try { localStorage.setItem('sticky_shop_subscriptions', JSON.stringify(merged)); } catch (e) {}
          return merged;
        });
      }
    });
    return () => {
      active = false;
    };
  }, [isFirebaseAuthed, currentUserEmail, subApp, shopTab]);

  const [userFirstName, setUserFirstName] = useState<string>('');
  const [hasCheckedName, setHasCheckedName] = useState(false);

  const [unlockedGameIds, setUnlockedGameIds] = useState<string[]>(() => {
    try {
      const email = localStorage.getItem('gazette_user_email');
      if (email) {
        const saved = localStorage.getItem(`gazette_unlocked_${email.trim().toLowerCase()}`);
        return saved ? JSON.parse(saved) : [];
      }
    } catch (e) {}
    return [];
  });

  const isGameReleased = (g: GameItem): boolean => {
    if (g.isDraft) return false;
    if (!g.releaseDate) return true;
    try {
      const now = new Date();
      const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      return todayStr >= g.releaseDate;
    } catch (e) {
      return true;
    }
  };

  const isUserSubscriber = (email: string): boolean => {
    if (!email) return false;
    const clean = email.trim().toLowerCase();
    
    // Whitelist specific known subscribers and admin
    if (isAdminEmail(clean)) return true;
    if (clean === 'talaetleschats07@gmail.com') return true;
    if (clean === 'stickyandkawaii@gmail.com') return true;
    if (clean === 'karinecrea@gmail.com') return true;

    // Check direct active Mail Club SumUp subscriptions
    if (
      shopSubscriptions.some(
        (s) =>
          (s.customerEmail || s.customer?.email || '').trim().toLowerCase() === clean &&
          s.status === 'active'
      )
    ) {
      return true;
    }

    // Check allSubscribers (usually populated for admins)
    const sub = allSubscribers.find(s => s.email.trim().toLowerCase() === clean);
    if (sub && (
      (sub as any).role === 'subscriber' || 
      (sub as any).role === 'admin' || 
      (sub as any).isSubscriber === true || 
      (sub as any).isSubscriber === 'true'
    )) return true;

    // Check localStorage (for local persistence)
    try {
      const raw = localStorage.getItem('gazette_registered_users');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const found = parsed.find((u: any) => u.email?.trim().toLowerCase() === clean);
          if (found && (found.role === 'subscriber' || found.role === 'admin')) return true;
        } else if (typeof parsed === 'object' && parsed[clean]) {
          if (parsed[clean] === 'subscriber' || parsed[clean] === 'admin') return true;
        }
      }
    } catch (e) {}
    return false;
  };

  // INITIALIZE playingGame SYNCHRONOUSLY SO URLS LIKE #g=178868 RENDER THE GAME IMMEDIATELY!
  const [playingGame, setPlayingGame] = useState<GameItem | null>(() => {
    const urlCode = resolveAppRoute().gameCode;
    if (urlCode) {
      return resolveGameSynchronously(urlCode.code, urlCode.payload, games, false);
    }
    return null;
  });
  const [resolvingGameCode, setResolvingGameCode] = useState<string | null>(() => {
    const urlCode = resolveAppRoute().gameCode;
    if (!urlCode) return null;
    const syncMatch = resolveGameSynchronously(urlCode.code, urlCode.payload, games, false);
    return syncMatch ? null : urlCode.code;
  });

  // If the URL points to /jeu/:code and games finish loading from cloud/server, resolve immediately
  useEffect(() => {
    if (!resolvingGameCode || playingGame) return;
    const matched = resolveGameSynchronously(resolvingGameCode, '', games, false);
    if (matched) {
      setPlayingGame(matched);
      setResolvingGameCode(null);
    }
  }, [games, resolvingGameCode, playingGame]);

  // BUREAU DE POSTE VIRTUEL & CALENDRIER DE L'AVENT SUB-APPLICATIONS STATE
  const [postInteractions, setPostInteractions] = useState<PostInteraction[]>(() =>
    loadInitialPostInteractions()
  );
  const [postLogs, setPostLogs] = useState<PostInteractionLog[]>(() => {
    try {
      const saved = localStorage.getItem('mailclub_post_logs');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return [];
  });
  const [activePostInteraction, setActivePostInteraction] = useState<PostInteraction | null>(() => {
    const route = resolveAppRoute();
    if (route.subApp === 'poste' && route.postCode) {
      return resolvePostInteractionSynchronously(route.postCode, loadInitialPostInteractions());
    }
    return null;
  });
  const [showPostLoginModal, setShowPostLoginModal] = useState(false);
  const [postSettings, setPostSettings] = useState<PostOfficeSettings>(() => {
    try {
      const saved = localStorage.getItem('mailclub_post_settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return { ...DEFAULT_POST_OFFICE_SETTINGS, ...parsed };
        }
      }
    } catch (e) {}
    return DEFAULT_POST_OFFICE_SETTINGS;
  });

  const normalizeMailClubSettingsData = (s: MailClubPageSettings): MailClubPageSettings => ({
    ...s,
    heroEyebrow: replaceVisiteurWithVoyageur(s.heroEyebrow),
    heroTitle: replaceVisiteurWithVoyageur(s.heroTitle),
    heroSubtitle: replaceVisiteurWithVoyageur(s.heroSubtitle),
    whatIsTitle: replaceVisiteurWithVoyageur(s.whatIsTitle),
    whatIsText: replaceVisiteurWithVoyageur(s.whatIsText),
    principleTitle: replaceVisiteurWithVoyageur(s.principleTitle),
    principleSubtitle: replaceVisiteurWithVoyageur(s.principleSubtitle),
    principleSteps: Array.isArray(s.principleSteps)
      ? s.principleSteps.map((step) => ({
          ...step,
          title: replaceVisiteurWithVoyageur(step.title),
          description: replaceVisiteurWithVoyageur(step.description),
        }))
      : s.principleSteps,
    formulasTitle: replaceVisiteurWithVoyageur(s.formulasTitle),
    formulasSubtitle: replaceVisiteurWithVoyageur(s.formulasSubtitle),
    spacesTitle: replaceVisiteurWithVoyageur(s.spacesTitle),
    spacesSubtitle: replaceVisiteurWithVoyageur(s.spacesSubtitle),
    formulas: Array.isArray(s.formulas)
      ? s.formulas.map((f) => normalizeFormulaVoyageurWording(f))
      : s.formulas,
  });

  const normalizeHomeSettingsData = (s: HomePageSettings): HomePageSettings => ({
    ...s,
    customBlocks: Array.isArray(s.customBlocks)
      ? s.customBlocks.map((b) => ({
          ...b,
          ...(typeof b?.clubFormulasEyebrow === 'string'
            ? { clubFormulasEyebrow: replaceVisiteurWithVoyageur(b.clubFormulasEyebrow) }
            : {}),
          ...(typeof b?.clubFormulasTitle === 'string'
            ? { clubFormulasTitle: replaceVisiteurWithVoyageur(b.clubFormulasTitle) }
            : {}),
          ...(typeof b?.clubFormulasSubtitle === 'string'
            ? { clubFormulasSubtitle: replaceVisiteurWithVoyageur(b.clubFormulasSubtitle) }
            : {}),
          ...(typeof b?.clubFormulasCtaLabel === 'string'
            ? { clubFormulasCtaLabel: replaceVisiteurWithVoyageur(b.clubFormulasCtaLabel) }
            : {}),
          ...(Array.isArray(b?.clubFormulas)
            ? {
                clubFormulas: b.clubFormulas.map((f) => normalizeFormulaVoyageurWording(f)),
              }
            : {}),
        }))
      : s.customBlocks,
  });

  const [mailClubSettings, setMailClubSettings] = useState<MailClubPageSettings>(() => {
    try {
      const saved = localStorage.getItem('mailclub_page_settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return normalizeMailClubSettingsData({ ...DEFAULT_MAIL_CLUB_SETTINGS, ...parsed });
        }
      }
    } catch (e) {}
    return DEFAULT_MAIL_CLUB_SETTINGS;
  });

  const handleSaveMailClubSettings = async (nextSettings: MailClubPageSettings) => {
    const baseWithTs: MailClubPageSettings = normalizeMailClubSettingsData({
      ...nextSettings,
      updatedAt: Date.now(),
    });
    const slimmed = await deepCompressEmbeddedImages(baseWithTs, {
      maxDimension: 820,
      quality: 0.74,
    }).catch(() => ({ data: baseWithTs, changed: false, savedBytes: 0, compressedCount: 0 }));
    const withTs = slimmed.data;
    setMailClubSettings(withTs);
    try {
      localStorage.setItem('mailclub_page_settings', JSON.stringify(withTs));
    } catch (e) {}
    try {
      await fetch('/api/mailclub-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings: withTs }),
      });
    } catch (e) {}
    if (isFirebaseAuthed) {
      try {
        await setDoc(doc(db, 'mail_club_settings', 'default'), sanitizeForFirestore(withTs), { merge: true });
        void invalidateServerPublicSnapshot(() => auth.currentUser?.getIdToken());
      } catch (e) {
        console.warn("Could not save mail_club_settings to Firestore:", e);
      }
    }
  };

  const [homeSettings, setHomeSettings] = useState<HomePageSettings>(() => {
    try {
      const boot = getHydratedBootSnapshot();
      if (boot?.homeSettings && typeof boot.homeSettings === 'object') {
        const chosen = normalizeHomeSettingsData({ ...DEFAULT_HOME_SETTINGS, ...boot.homeSettings });
        try { localStorage.setItem('mailclub_home_settings', JSON.stringify(chosen)); } catch {}
        return chosen;
      }
      const saved = localStorage.getItem('mailclub_home_settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return normalizeHomeSettingsData({ ...DEFAULT_HOME_SETTINGS, ...parsed });
        }
      }
    } catch (e) {}
    return DEFAULT_HOME_SETTINGS;
  });

  const [isHomeSettingsHydrated, setIsHomeSettingsHydrated] = useState<boolean>(() => {
    try {
      if (getHydratedBootSnapshot()?.homeSettings) return true;
      const saved = localStorage.getItem('mailclub_home_settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object' && Number(parsed.updatedAt) > 0) {
          return true;
        }
      }
    } catch (e) {}
    return false;
  });

  // Admin-only duplicate homepage ("Nouvel accueil" private workspace) — 100% isolated from live homeSettings
  const [homeDraftSettings, setHomeDraftSettings] = useState<HomePageSettings | null>(() => {
    try {
      const saved = localStorage.getItem('mailclub_home_draft_v2_settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return normalizeHomeSettingsData({ ...DEFAULT_HOME_SETTINGS, ...parsed });
        }
      }
    } catch (e) {}
    return null;
  });
  const [isHomeDraftLoading, setIsHomeDraftLoading] = useState<boolean>(false);

  // Track whether the browser has genuine published site data (from Edge/Server cache, Firestore, or localStorage)
  // Prevents ever showing hardcoded demo defaults (9€/16€ Mail Club, unhidden sections, empty shop) during an outage
  const [hasRealSiteData, setHasRealSiteData] = useState<boolean>(() => {
    try {
      if (getHydratedBootSnapshot()?.homeSettings || getHydratedBootSnapshot()?.shopSettings) return true;
      if (localStorage.getItem('sk_has_real_cloud_data') === '1') {
        const rawHome = localStorage.getItem('mailclub_home_settings');
        const rawShop = localStorage.getItem('sticky_shop_settings');
        if (rawHome || rawShop) return true;
      }
      const rawHome = localStorage.getItem('mailclub_home_settings');
      if (rawHome) {
        const parsed = JSON.parse(rawHome);
        if (parsed && typeof parsed === 'object' && Number(parsed.updatedAt) > 0) return true;
      }
    } catch {}
    return false;
  });
  const [isSiteBootstrapDone, setIsSiteBootstrapDone] = useState<boolean>(() => {
    try {
      if (getHydratedBootSnapshot()?.homeSettings) return true;
      if (localStorage.getItem('sk_has_real_cloud_data') === '1' && localStorage.getItem('mailclub_home_settings')) {
        return true;
      }
      const rawHome = localStorage.getItem('mailclub_home_settings');
      if (rawHome) {
        const parsed = JSON.parse(rawHome);
        if (parsed && typeof parsed === 'object' && Number(parsed.updatedAt) > 0) return true;
      }
    } catch {}
    return false;
  });

  // Never block rendering behind any loading screen or blank veil; used purely to schedule background prefetching right after first paint
  const [isInitialAppReady, setIsInitialAppReady] = useState<boolean>(true);
  const hasStartedBgPrefetchRef = useRef<boolean>(false);
  const bootLoadedCloudRef = useRef<{
    homeSettings: boolean;
    shopSettings: boolean;
    shopActiveProducts: boolean;
    mailclub: boolean;
    contact: boolean;
    adventSettings: boolean;
  }>({
    homeSettings: false,
    shopSettings: false,
    shopActiveProducts: false,
    mailclub: false,
    contact: false,
    adventSettings: false,
  });

  // Silent live sync on mount: consumes shared Edge/Server snapshot FIRST (0 Firestore reads per visitor!)
  useEffect(() => {
    let active = true;
    const hardCapTimer = window.setTimeout(() => {
      if (active) {
        setIsHomeSettingsHydrated(true);
        setIsSiteBootstrapDone(true);
      }
    }, 2500);

    const bootstrapFirstPage = async () => {
      const initRoute = resolveAppRoute();

      // 1. Preload the landing route's JS chunk immediately so it never flashes a Suspense spinner
      const initialChunkPromise: Promise<unknown> = (() => {
        if (initRoute.isImageHash) return loadSharedImageViewer().catch(() => null);
        if (initRoute.gameCode) return loadSingleGamePortal().catch(() => null);
        switch (initRoute.subApp) {
          case 'shop':
            return loadShopPortal().catch(() => null);
          case 'blog':
            return loadBlogPortal().catch(() => null);
          case 'mailclub':
            return loadMailClubPage().catch(() => null);
          case 'avent':
            return loadAdventCalendarPortal().catch(() => null);
          case 'poste':
            return loadPostOfficePortal().catch(() => null);
          case 'contact':
            return loadContactPage().catch(() => null);
          case 'faq':
            return loadShopFaqPage().catch(() => null);
          case 'legal':
          case 'retraction':
          case 'tracking':
          case 'newsletter':
          case 'account':
            return loadCustomerViews().catch(() => null);
          case 'games':
            return Promise.all([
              loadVisitorPortalView().catch(() => null),
              loadMemberDashboardView().catch(() => null),
              loadHeader().catch(() => null),
            ]);
          case 'home':
          default:
            return loadHomePage().catch(() => null);
        }
      })();

      // 2. Route-aware + 5-minute TTL client cache to protect Firestore read quotas on F5 / quick reloads
      const BOOT_TTL_MS = 5 * 60 * 1000;
      const isFreshTtl = (ttlKey: string, dataKey?: string): boolean => {
        try {
          const ts = Number(localStorage.getItem(ttlKey) || '0');
          if (!ts || Date.now() - ts >= BOOT_TTL_MS) return false;
          if (dataKey && !localStorage.getItem(dataKey)) return false;
          return true;
        } catch {
          return false;
        }
      };
      const stampTtl = (ttlKey: string) => {
        try {
          localStorage.setItem(ttlKey, String(Date.now()));
        } catch {}
      };

      const cachedProds = await idbGet<ShopProduct[]>('sticky_shop_products').catch(() => null);
      if (!active) return;

      const hasLocalShopProducts = Boolean(
        (Array.isArray(cachedProds) && cachedProds.length > 0) ||
          (() => {
            try {
              const raw = localStorage.getItem('sticky_shop_products');
              if (!raw) return false;
              const arr = JSON.parse(raw);
              return Array.isArray(arr) && arr.length > 0;
            } catch {
              return false;
            }
          })()
      );

      const routeNeedsHome =
        initRoute.subApp === 'home' || (initRoute.subApp === 'shop' && initRoute.shopTab === 'bv');
      const routeNeedsProducts = initRoute.subApp === 'home' || initRoute.subApp === 'shop';

      const homeCacheFresh = isFreshTtl('sk_ttl_home_settings', 'mailclub_home_settings');
      const shopSetCacheFresh = isFreshTtl('sk_ttl_shop_settings', 'sticky_shop_settings');
      const prodsCacheFresh = hasLocalShopProducts && isFreshTtl('sk_ttl_shop_products');
      const mailClubCacheFresh = isFreshTtl('sk_ttl_mailclub_settings', 'mailclub_page_settings');
      const contactCacheFresh = isFreshTtl('sk_ttl_contact_settings', 'sticky_contact_settings');
      const adventCacheFresh = isFreshTtl('sk_ttl_advent_settings', 'mailclub_advent_settings');

      if (homeCacheFresh) bootLoadedCloudRef.current.homeSettings = true;
      if (shopSetCacheFresh) bootLoadedCloudRef.current.shopSettings = true;
      if (prodsCacheFresh) bootLoadedCloudRef.current.shopActiveProducts = true;
      if (mailClubCacheFresh) bootLoadedCloudRef.current.mailclub = true;
      if (contactCacheFresh) bootLoadedCloudRef.current.contact = true;
      if (adventCacheFresh) bootLoadedCloudRef.current.adventSettings = true;

      const allCoreCachesFresh =
        hasRealSiteData &&
        homeCacheFresh &&
        shopSetCacheFresh &&
        prodsCacheFresh &&
        (initRoute.subApp !== 'mailclub' || mailClubCacheFresh) &&
        (initRoute.subApp !== 'contact' || contactCacheFresh) &&
        (initRoute.subApp !== 'avent' || adventCacheFresh);

      let fsHome: HomePageSettings | null = null;
      let fsShopSettings: ShopStoreSettings | null = null;
      let fsActiveProducts: ShopProduct[] | null = null;
      let fsMailClub: MailClubPageSettings | null = null;
      let fsContact: ContactPageSettings | null = null;
      let fsAdventSettings: AdventCalendarSettings | null = null;

      // 2a. Reuse already-hydrated <head> early boot data first; only call /api/public-snapshot if missing
      const earlyHydrated = getHydratedBootSnapshot();
      let serverSnap = null;
      if (earlyHydrated?.homeSettings || earlyHydrated?.shopSettings || (earlyHydrated?.shopProducts && earlyHydrated.shopProducts.length > 0)) {
        fsHome = earlyHydrated.homeSettings || null;
        fsShopSettings = earlyHydrated.shopSettings || null;
        fsActiveProducts = earlyHydrated.shopProducts || null;
      } else if (!allCoreCachesFresh) {
        serverSnap = await fetchPublicSnapshotFromServer(3500).catch(() => null);
      }

      if (serverSnap && serverSnap.ok) {
        fsHome = (serverSnap.homeSettings as HomePageSettings | null) || null;
        fsShopSettings = (serverSnap.shopSettings as ShopStoreSettings | null) || null;
        fsActiveProducts = Array.isArray(serverSnap.shopProducts) ? serverSnap.shopProducts : null;
        fsMailClub = (serverSnap.mailClubSettings as MailClubPageSettings | null) || null;
        fsContact = (serverSnap.contactSettings as ContactPageSettings | null) || null;
        fsAdventSettings = (serverSnap.adventSettings as AdventCalendarSettings | null) || null;
      }

      const hasHydratedCore = Boolean(fsHome || fsShopSettings || (Array.isArray(fsActiveProducts) && fsActiveProducts.length > 0));
      const needDirectFallback = !allCoreCachesFresh && !serverSnap?.ok && !hasHydratedCore;
      const [
        fbHome,
        fbShopSettings,
        fbActiveProducts,
        blogSyncRes,
        fbMailClub,
        fbContact,
        fbAdventSettings,
      ] = await Promise.all([
        needDirectFallback && routeNeedsHome && !homeCacheFresh
          ? fetchFreshHomeSettingsFromCloud().catch(() => null)
          : Promise.resolve(null),
        needDirectFallback && !shopSetCacheFresh
          ? fetchFastShopSettingsViaRest(7000).catch(() => null)
          : Promise.resolve(null),
        needDirectFallback && routeNeedsProducts && !prodsCacheFresh
          ? fetchActiveShopProductsViaRest(7500).catch(() => null)
          : Promise.resolve(null),
        initRoute.subApp === 'blog' ? fetchBlogSyncViaRestAndCache(7000).catch(() => null) : Promise.resolve(null),
        needDirectFallback && initRoute.subApp === 'mailclub' && !mailClubCacheFresh
          ? fetchFirestoreDocViaRest<MailClubPageSettings>('mail_club_settings', 'default', { timeoutMs: 7000 }).catch(() => null)
          : Promise.resolve(null),
        needDirectFallback && initRoute.subApp === 'contact' && !contactCacheFresh
          ? fetchFirestoreDocViaRest<ContactPageSettings>('contact_settings', 'default', { timeoutMs: 7000 }).catch(() => null)
          : Promise.resolve(null),
        needDirectFallback && initRoute.subApp === 'avent' && !adventCacheFresh
          ? fetchFirestoreDocViaRest<AdventCalendarSettings>('advent_settings', 'global', { timeoutMs: 7000 }).catch(() => null)
          : Promise.resolve(null),
      ]);

      if (!fsHome && fbHome) fsHome = fbHome;
      if (!fsShopSettings && fbShopSettings) fsShopSettings = fbShopSettings;
      if (!fsActiveProducts && fbActiveProducts) fsActiveProducts = fbActiveProducts;
      if (!fsMailClub && fbMailClub) fsMailClub = fbMailClub;
      if (!fsContact && fbContact) fsContact = fbContact;
      if (!fsAdventSettings && fbAdventSettings) fsAdventSettings = fbAdventSettings;

      if (!active) return;

      const gotRealRemoteData = Boolean(
        fsHome ||
          fsShopSettings ||
          (Array.isArray(fsActiveProducts) && fsActiveProducts.length > 0) ||
          fsMailClub
      );
      if (gotRealRemoteData) {
        try {
          localStorage.setItem('sk_has_real_cloud_data', '1');
        } catch {}
        setHasRealSiteData(true);
      }

      // 3. Apply site theme & shop settings FIRST so the exact themed logo & palette paint on frame 1
      if (fsShopSettings) {
        bootLoadedCloudRef.current.shopSettings = true;
        stampTtl('sk_ttl_shop_settings');
        setShopSettings((prev) => {
          const chosen =
            (fsShopSettings.updatedAt || 0) >= (prev.updatedAt || 0)
              ? upgradeLegacyDefaultShippingIfNeeded({ ...DEFAULT_SHOP_SETTINGS, ...fsShopSettings })
              : prev;
          applySiteAmbianceToDom(
            chosen.siteTheme || 'noel',
            getActiveCustomAmbianceFromSettings(chosen)
          );
          try {
            localStorage.setItem('sticky_shop_settings', JSON.stringify(chosen));
          } catch {}
          return chosen;
        });
      }

      // 4. Resolve & apply Home settings
      let resolvedHome = homeSettings;
      if (fsHome) {
        bootLoadedCloudRef.current.homeSettings = true;
        stampTtl('sk_ttl_home_settings');
        setHomeSettings((prev) => {
          const chosen =
            (fsHome.updatedAt || 0) >= (prev.updatedAt || 0)
              ? normalizeHomeSettingsData({ ...DEFAULT_HOME_SETTINGS, ...fsHome })
              : prev;
          resolvedHome = chosen;
          try {
            localStorage.setItem('mailclub_home_settings', JSON.stringify(chosen));
          } catch {}
          return chosen;
        });
        if ((fsHome.updatedAt || 0) >= (homeSettings.updatedAt || 0)) {
          resolvedHome = normalizeHomeSettingsData({ ...DEFAULT_HOME_SETTINGS, ...fsHome });
        }
      }

      // 5. Resolve & apply Shop products (live REST wins over IndexedDB fallback)
      let resolvedProducts: ShopProduct[] = shopProducts;
      if (Array.isArray(fsActiveProducts) && fsActiveProducts.length > 0) {
        bootLoadedCloudRef.current.shopActiveProducts = true;
        stampTtl('sk_ttl_shop_products');
        const cleanedProds = dedupeAndSortShopProducts(fsActiveProducts);
        resolvedProducts = cleanedProds;
        setShopProducts(cleanedProds);
        idbSet('sticky_shop_products', cleanedProds).catch(() => {});
        try {
          localStorage.setItem('sticky_shop_products', JSON.stringify(cleanedProds));
        } catch {}
      } else if (Array.isArray(cachedProds) && cachedProds.length > 0) {
        resolvedProducts = cachedProds;
        setShopProducts((prev) => {
          const isOnlyDefaults =
            prev.length === DEFAULT_SHOP_PRODUCTS.length &&
            prev.every((p, i) => p.id === DEFAULT_SHOP_PRODUCTS[i]?.id);
          return isOnlyDefaults ? cachedProds : prev;
        });
      }

      // 6. Apply route-specific settings immediately if fetched
      let resolvedMailClub = mailClubSettings;
      if (fsMailClub) {
        bootLoadedCloudRef.current.mailclub = true;
        stampTtl('sk_ttl_mailclub_settings');
        resolvedMailClub = normalizeMailClubSettingsData({ ...DEFAULT_MAIL_CLUB_SETTINGS, ...fsMailClub });
        setMailClubSettings((prev) => {
          const chosen =
            (fsMailClub.updatedAt || 0) >= (prev.updatedAt || 0)
              ? normalizeMailClubSettingsData({ ...DEFAULT_MAIL_CLUB_SETTINGS, ...fsMailClub })
              : prev;
          try {
            localStorage.setItem('mailclub_page_settings', JSON.stringify(chosen));
          } catch {}
          return chosen;
        });
      }
      if (fsContact) {
        bootLoadedCloudRef.current.contact = true;
        stampTtl('sk_ttl_contact_settings');
        setContactSettings((prev) => {
          const chosen =
            (fsContact.updatedAt || 0) >= (prev.updatedAt || 0)
              ? { ...DEFAULT_CONTACT_SETTINGS, ...fsContact }
              : prev;
          try {
            localStorage.setItem('sticky_contact_settings', JSON.stringify(chosen));
          } catch {}
          return chosen;
        });
      }
      if (fsAdventSettings) {
        bootLoadedCloudRef.current.adventSettings = true;
        stampTtl('sk_ttl_advent_settings');
        setAdventSettings((prev) => {
          const chosen =
            (fsAdventSettings.updatedAt || 0) >= (prev.updatedAt || 0)
              ? { ...DEFAULT_ADVENT_SETTINGS, ...fsAdventSettings }
              : prev;
          try {
            localStorage.setItem('mailclub_advent_settings', JSON.stringify(chosen));
          } catch {}
          return chosen;
        });
      }

      // 7. Decode critical above-the-fold images for the landing page AND ensure landing JS chunk is ready
      const criticalImageUrls: string[] = (() => {
        switch (initRoute.subApp) {
          case 'home':
            return extractHomeCriticalImageUrls(resolvedHome, resolvedProducts);
          case 'shop':
            return extractShopCriticalImageUrls(resolvedProducts, initRoute.productSlug);
          case 'blog':
            return (blogSyncRes?.articles || [])
              .slice(0, 4)
              .map((a) => a.coverImage || a.imageUrl || '')
              .filter(Boolean);
          case 'mailclub':
            return [resolvedMailClub?.heroImageUrl || ''].filter(Boolean);
          default:
            return [];
        }
      })();

      await initialChunkPromise;

      if (!active) return;
      window.clearTimeout(hardCapTimer);
      setIsHomeSettingsHydrated(true);
      setIsSiteBootstrapDone(true);
      setIsInitialAppReady(true);

      // Warm critical images non-blockingly so initial paint and interactivity are never delayed
      if (criticalImageUrls.length > 0) {
        void preloadImagesAndDecode(criticalImageUrls, 1200).catch(() => {});
      }

      // Background check for local dev /api/home-settings without blocking reveal
      fetch('/api/home-settings')
        .then(async (r) => {
          const ct = r.headers.get('content-type') || '';
          if (!r.ok || ct.includes('text/html')) return null;
          return await r.json();
        })
        .then((apiData) => {
          const candidate = apiData?.settings as HomePageSettings | undefined;
          if (!candidate || !active) return;
          try {
            localStorage.setItem('sk_has_real_cloud_data', '1');
          } catch {}
          setHasRealSiteData(true);
          setHomeSettings((prev) => {
            const chosen =
              (candidate.updatedAt || 0) >= (prev.updatedAt || 0)
                ? normalizeHomeSettingsData({ ...DEFAULT_HOME_SETTINGS, ...candidate })
                : prev;
            try {
              localStorage.setItem('mailclub_home_settings', JSON.stringify(chosen));
            } catch {}
            return chosen;
          });
        })
        .catch(() => null);
    };

    bootstrapFirstPage().catch(() => {
      if (active) {
        window.clearTimeout(hardCapTimer);
        setIsHomeSettingsHydrated(true);
        setIsSiteBootstrapDone(true);
        setIsInitialAppReady(true);
      }
    });

    return () => {
      active = false;
      window.clearTimeout(hardCapTimer);
    };
  }, []);

  // Silent background prefetcher: right after the first page is revealed, preload all
  // other visitor-facing page chunks, blog articles, and product/article images into cache
  // so navigating to any other page feels instant (admin-only chunks stay excluded).
  const latestCatalogForPrefetchRef = useRef<{
    products: ShopProduct[];
    homeHero: string;
    mailClubHero: string;
  }>({ products: [], homeHero: '', mailClubHero: '' });

  useEffect(() => {
    if (!isInitialAppReady || hasStartedBgPrefetchRef.current) return;

    let cancelled = false;
    const schedule = (fn: () => void, delayMs: number) => {
      return window.setTimeout(() => {
        if (cancelled) return;
        if (typeof (window as any).requestIdleCallback === 'function') {
          (window as any).requestIdleCallback(
            () => {
              if (!cancelled) fn();
            },
            { timeout: 1500 }
          );
        } else {
          fn();
        }
      }, delayMs);
    };

    // Respect data-saver & slow mobile connections; avoid flooding bandwidth right after load
    const navConn = (typeof navigator !== 'undefined' ? (navigator as any).connection : null) || null;
    if (navConn?.saveData || navConn?.effectiveType === '2g' || navConn?.effectiveType === 'slow-2g') {
      hasStartedBgPrefetchRef.current = true;
      return;
    }

    const timers: number[] = [];

    // Wave 1 (+350ms idle): warm the lightest and most-clicked visitor navigation pages immediately
    // (pure JS chunks, zero Firestore reads) so clicking Me contacter / Boutique / Mail Club / FAQ is instant.
    timers.push(
      schedule(() => {
        hasStartedBgPrefetchRef.current = true;
        loadContactPage().catch(() => null);
        loadShopFaqPage().catch(() => null);
        loadMailClubPage().catch(() => null);
        loadShopPortal().catch(() => null);
      }, 350)
    );

    // Wave 2 (+1200ms idle): warm remaining visitor pages (Blog, Mon compte/légal, Valbrume, Poste, Avent)
    timers.push(
      schedule(() => {
        loadBlogPortal().catch(() => null);
        loadCustomerViews().catch(() => null);
        loadValbrumeMapPortal().catch(() => null);
        loadPostOfficePortal().catch(() => null);
        loadAdventCalendarPortal().catch(() => null);
      }, 1200)
    );

    // Wave 3 (+2500ms idle): preload up to 6 active product thumbnails without competing with first paint
    timers.push(
      schedule(() => {
        const snap = latestCatalogForPrefetchRef.current;
        const activeProdImages = (snap.products || [])
          .filter((p) => p && p.status === 'active' && !p.isGiftCard)
          .slice(0, 6)
          .map((p) => getOptimizedProductImageUrl(getPrimaryProductImage(p), 480))
          .filter(Boolean);

        preloadImagesInBackground(activeProdImages, 3);
      }, 2500)
    );

    return () => {
      cancelled = true;
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [isInitialAppReady]);

  const handleSaveHomeSettings = async (
    nextSettings: HomePageSettings
  ): Promise<HomeCloudSaveResult> => {
    const withTs: HomePageSettings = normalizeHomeSettingsData({
      ...nextSettings,
      updatedAt: Date.now(),
    });
    setHomeSettings(withTs);
    setIsHomeSettingsHydrated(true);
    try {
      localStorage.setItem('mailclub_home_settings', JSON.stringify(withTs));
      localStorage.setItem('sk_ttl_home_settings', String(Date.now()));
    } catch (e) {}
    try {
      await fetch('/api/home-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings: withTs }),
      });
    } catch (e) {}
    const cloudResult = await saveHomeSettingsToCloud(withTs);
    if (!cloudResult.cloudSaved) {
      console.warn('Could not save home_settings to Firestore:', cloudResult.error);
    } else {
      void invalidateServerPublicSnapshot(() => auth.currentUser?.getIdToken());
    }
    return cloudResult;
  };

  // Load admin-only duplicate homepage from Firestore (home_settings/draft_v2) & dev server when admin opens it
  useEffect(() => {
    if (subApp !== 'home_draft') return;
    if (!isAdminEmail(currentUserEmail)) return;

    let cancelled = false;
    setIsHomeDraftLoading(true);

    (async () => {
      try {
        const [cloudDraft, apiDraft] = await Promise.all([
          fetchHomeDraftSettingsFromCloud().catch(() => null),
          fetch('/api/home-draft-settings')
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => (d?.settings && typeof d.settings === 'object' ? (d.settings as HomePageSettings) : null))
            .catch(() => null),
        ]);
        if (cancelled) return;

        const candidates: HomePageSettings[] = [];
        if (cloudDraft && typeof cloudDraft === 'object') candidates.push(cloudDraft);
        if (apiDraft && typeof apiDraft === 'object') candidates.push(apiDraft);

        setHomeDraftSettings((prev) => {
          let best: HomePageSettings | null = prev;
          for (const cand of candidates) {
            if (!best || (cand.updatedAt || 0) >= (best.updatedAt || 0)) {
              best = normalizeHomeSettingsData({ ...DEFAULT_HOME_SETTINGS, ...cand });
            }
          }
          if (best) {
            try {
              localStorage.setItem('mailclub_home_draft_v2_settings', JSON.stringify(best));
            } catch {}
            return best;
          }
          // First time opening the draft: initialize with an independent deep clone of current live homeSettings
          const cloned = normalizeHomeSettingsData(
            JSON.parse(JSON.stringify({ ...DEFAULT_HOME_SETTINGS, ...homeSettings }))
          );
          try {
            localStorage.setItem('mailclub_home_draft_v2_settings', JSON.stringify(cloned));
          } catch {}
          return cloned;
        });
      } finally {
        if (!cancelled) setIsHomeDraftLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [subApp, currentUserEmail]);

  const handleSaveHomeDraftSettings = async (
    nextSettings: HomePageSettings
  ): Promise<HomeCloudSaveResult> => {
    const withTs: HomePageSettings = normalizeHomeSettingsData({
      ...nextSettings,
      updatedAt: Date.now(),
    });
    setHomeDraftSettings(withTs);
    try {
      localStorage.setItem('mailclub_home_draft_v2_settings', JSON.stringify(withTs));
    } catch (e) {}
    try {
      await fetch('/api/home-draft-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings: withTs }),
      });
    } catch (e) {}
    const cloudResult = await saveHomeDraftSettingsToCloud(withTs);
    if (!cloudResult.cloudSaved) {
      console.warn('Could not save home_settings/draft_v2 to Firestore:', cloudResult.error);
    }
    return cloudResult;
  };

  const handleResetHomeDraftFromLive = async (): Promise<HomeCloudSaveResult> => {
    const cloned: HomePageSettings = normalizeHomeSettingsData(
      JSON.parse(JSON.stringify({ ...DEFAULT_HOME_SETTINGS, ...homeSettings }))
    );
    return handleSaveHomeDraftSettings(cloned);
  };

  const handlePublishHomeDraftToLive = async (): Promise<HomeCloudSaveResult> => {
    const source = homeDraftSettings || homeSettings;
    const cloned: HomePageSettings = normalizeHomeSettingsData(
      JSON.parse(JSON.stringify({ ...DEFAULT_HOME_SETTINGS, ...source }))
    );
    return handleSaveHomeSettings(cloned);
  };

  const [contactSettings, setContactSettings] = useState<ContactPageSettings>(() => {
    try {
      const saved = localStorage.getItem('sticky_contact_settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return { ...DEFAULT_CONTACT_SETTINGS, ...parsed };
        }
      }
    } catch (e) {}
    return DEFAULT_CONTACT_SETTINGS;
  });

  const handleSaveContactSettings = async (nextSettings: ContactPageSettings) => {
    const baseWithTs: ContactPageSettings = {
      ...DEFAULT_CONTACT_SETTINGS,
      ...nextSettings,
      updatedAt: Date.now(),
    };
    const slimmed = await deepCompressEmbeddedImages(baseWithTs, {
      maxDimension: 820,
      quality: 0.74,
    }).catch(() => ({ data: baseWithTs, changed: false, savedBytes: 0, compressedCount: 0 }));
    const withTs = slimmed.data;
    setContactSettings(withTs);
    try {
      localStorage.setItem('sticky_contact_settings', JSON.stringify(withTs));
    } catch (e) {}
    try {
      await fetch('/api/contact-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings: withTs }),
      });
    } catch (e) {}
    if (isFirebaseAuthed) {
      try {
        await setDoc(doc(db, 'contact_settings', 'default'), sanitizeForFirestore(withTs), { merge: true });
        void invalidateServerPublicSnapshot(() => auth.currentUser?.getIdToken());
      } catch (e) {
        console.warn("Could not save contact_settings to Firestore:", e);
      }
    }
  };

  // E-COMMERCE SHOP & SUMUP BV STATE
  const [shopProducts, setShopProducts] = useState<ShopProduct[]>(() => {
    try {
      const boot = getHydratedBootSnapshot();
      if (Array.isArray(boot?.shopProducts) && boot.shopProducts.length > 0) {
        try { localStorage.setItem('sticky_shop_products', JSON.stringify(boot.shopProducts)); } catch {}
        return boot.shopProducts;
      }
      const savedProds = localStorage.getItem('sticky_shop_products');
      const savedSet = localStorage.getItem('sticky_shop_settings');
      if (savedProds) {
        const parsedProds = JSON.parse(savedProds);
        if (Array.isArray(parsedProds)) {
          const parsedSet = savedSet ? JSON.parse(savedSet) : null;
          const baseSet: ShopStoreSettings =
            parsedSet && typeof parsedSet === 'object'
              ? upgradeLegacyDefaultShippingIfNeeded({ ...DEFAULT_SHOP_SETTINGS, ...parsedSet })
              : DEFAULT_SHOP_SETTINGS;
          if (
            !baseSet.subCategoriesMigratedToCollectionsAt ||
            hasPendingSubCategoriesData(parsedProds, baseSet)
          ) {
            const mig = migrateSubCategoriesToCollections({
              products: parsedProds,
              settings: baseSet,
              bumpUpdatedAt: false,
            });
            if (mig.migrated) {
              try {
                localStorage.setItem('sticky_shop_products', JSON.stringify(mig.products));
                if (parsedSet && typeof parsedSet === 'object') {
                  localStorage.setItem('sticky_shop_settings', JSON.stringify(mig.settings));
                }
              } catch (e) {}
              return mig.products;
            }
          }
          return parsedProds;
        }
      }
    } catch (e) {}
    return DEFAULT_SHOP_PRODUCTS;
  });

  latestCatalogForPrefetchRef.current = {
    products: shopProducts,
    homeHero: homeSettings?.heroImageUrl || '',
    mailClubHero: mailClubSettings?.heroImageUrl || '',
  };

  const [shopSettings, setShopSettings] = useState<ShopStoreSettings>(() => {
    try {
      const boot = getHydratedBootSnapshot();
      if (boot?.shopSettings && typeof boot.shopSettings === 'object') {
        const merged = upgradeLegacyDefaultShippingIfNeeded({
          ...DEFAULT_SHOP_SETTINGS,
          ...boot.shopSettings,
        });
        applySiteAmbianceToDom(
          merged.siteTheme || 'noel',
          getActiveCustomAmbianceFromSettings(merged)
        );
        try { localStorage.setItem('sticky_shop_settings', JSON.stringify(merged)); } catch {}
        return merged;
      }
      const saved = localStorage.getItem('sticky_shop_settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          let merged = upgradeLegacyDefaultShippingIfNeeded({
            ...DEFAULT_SHOP_SETTINGS,
            ...parsed,
          });
          const savedProds = localStorage.getItem('sticky_shop_products');
          const parsedProds = savedProds ? JSON.parse(savedProds) : [];
          const prodsArray = Array.isArray(parsedProds) ? parsedProds : [];
          if (
            !merged.subCategoriesMigratedToCollectionsAt ||
            hasPendingSubCategoriesData(prodsArray, merged)
          ) {
            const mig = migrateSubCategoriesToCollections({
              products: prodsArray,
              settings: merged,
              bumpUpdatedAt: false,
            });
            if (mig.migrated) {
              merged = mig.settings;
              try {
                localStorage.setItem('sticky_shop_settings', JSON.stringify(merged));
                if (Array.isArray(parsedProds)) {
                  localStorage.setItem('sticky_shop_products', JSON.stringify(mig.products));
                }
              } catch (e) {}
            }
          }
          applySiteAmbianceToDom(
            merged.siteTheme || 'noel',
            getActiveCustomAmbianceFromSettings(merged)
          );
          return merged;
        }
      }
    } catch (e) {}
    const preservedTheme = getActiveSiteTheme();
    applySiteAmbianceToDom(preservedTheme, null);
    return { ...DEFAULT_SHOP_SETTINGS, siteTheme: preservedTheme };
  });

  useEffect(() => {
    applySiteAmbianceToDom(
      shopSettings.siteTheme || 'noel',
      getActiveCustomAmbianceFromSettings(shopSettings)
    );
  }, [
    shopSettings.siteTheme,
    shopSettings.companySettings?.activeCustomAmbianceId,
    shopSettings.companySettings?.customAmbiances,
  ]);

  const [shopOrders, setShopOrders] = useState<ShopOrder[]>(() => {
    try {
      const saved = localStorage.getItem('sticky_shop_orders');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return [];
  });

  const [shopCart, setShopCart] = useState<ShopCartItem[]>(() => {
    try {
      const saved = localStorage.getItem('sticky_shop_cart');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem('sticky_shop_cart', JSON.stringify(shopCart));
      const count = shopCart.reduce(
        (sum, item) => sum + Math.max(0, Number(item?.quantity) || 0),
        0
      );
      window.dispatchEvent(new CustomEvent('sk-cart-updated', { detail: { count } }));
    } catch (e) {}
  }, [shopCart]);

  const [shopWishlist, setShopWishlist] = useState<ShopWishlistItem[]>(() => {
    try {
      const saved = localStorage.getItem('sticky_shop_wishlist');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem('sticky_shop_wishlist', JSON.stringify(shopWishlist));
    } catch (e) {}
  }, [shopWishlist]);

  const [isGlobalCartDrawerOpen, setIsGlobalCartDrawerOpen] = useState<boolean>(false);
  const [globalLastAddedProductId, setGlobalLastAddedProductId] = useState<string | null>(null);
  const [isGlobalSantaWishlistOpen, setIsGlobalSantaWishlistOpen] = useState<boolean>(false);
  const shopProductsWithGiftCard = useMemo(
    () => withGiftCardProduct(shopProducts),
    [shopProducts]
  );

  useEffect(() => {
    if (subApp === 'shop') {
      setIsGlobalCartDrawerOpen(false);
      return;
    }
    const handleOpenSlideCart = () => setIsGlobalCartDrawerOpen(true);
    (window as any).__onOpenSlideCart = handleOpenSlideCart;
    window.addEventListener('sk-open-slide-cart', handleOpenSlideCart);
    return () => {
      if ((window as any).__onOpenSlideCart === handleOpenSlideCart) {
        delete (window as any).__onOpenSlideCart;
      }
      window.removeEventListener('sk-open-slide-cart', handleOpenSlideCart);
    };
  }, [subApp]);
  const [adventDays, setAdventDays] = useState<AdventDay[]>(() => loadInitialAdventDays());
  const [adventSettings, setAdventSettings] = useState<AdventCalendarSettings>(() => {
    try {
      const saved = localStorage.getItem('mailclub_advent_settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return { ...DEFAULT_ADVENT_SETTINGS, ...parsed };
        }
      }
    } catch (e) {}
    return DEFAULT_ADVENT_SETTINGS;
  });
  const [adventLogs, setAdventLogs] = useState<AdventOpenLog[]>(() => {
    try {
      const saved = localStorage.getItem('mailclub_advent_logs');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return [];
  });
  const [openedAdventDays, setOpenedAdventDays] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem('mailclub_advent_opened_2026');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((n) => typeof n === 'number' && n >= 1 && n <= 24);
        }
      }
    } catch (e) {}
    return [];
  });
  const [activeAdventDayNum, setActiveAdventDayNum] = useState<number | null>(() => {
    const route = resolveAppRoute();
    return route.subApp === 'avent' ? route.adventDay : null;
  });

  const postInteractionsRef = useRef<PostInteraction[]>(postInteractions);
  useEffect(() => {
    postInteractionsRef.current = postInteractions;
  }, [postInteractions]);

  useEffect(() => {
    if (shopSettings?.faqSettings) {
      broadcastFaqSettingsUpdate(resolveFaqSettings(shopSettings));
    }
  }, [shopSettings?.faqSettings]);

  useEffect(() => {
    let nextTitle = 'Sticky & Kawaii — Papeterie illustrée, stickers & Mail Club';
    if (subApp === 'poste') {
      nextTitle = activePostInteraction?.title
        ? `${activePostInteraction.title} · Bureau de Poste - Sticky & Kawaii`
        : 'Bureau de Poste - Sticky & Kawaii';
    } else if (subApp === 'avent') {
      nextTitle = activeAdventDayNum
        ? `Jour ${activeAdventDayNum} · Calendrier de l’Avent - Sticky & Kawaii`
        : 'Calendrier de l’Avent - Sticky & Kawaii';
    } else if (subApp === 'mailclub') {
      nextTitle = 'Le Mail Club - Sticky & Kawaii';
    } else if (subApp === 'home') {
      nextTitle = 'Boutique & Accueil - Sticky & Kawaii';
    } else if (subApp === 'home_draft') {
      nextTitle = isAdminEmail(currentUserEmail)
        ? 'Nouvel accueil (Brouillon privé) - Sticky & Kawaii'
        : 'Boutique & Accueil - Sticky & Kawaii';
    } else if (subApp === 'contact') {
      nextTitle = 'Contactez-moi - Sticky & Kawaii';
    } else if (subApp === 'blog') {
      nextTitle = 'Le Blog - Sticky & Kawaii';
    } else if (subApp === 'faq') {
      nextTitle = 'FAQ · Questions fréquentes - Sticky & Kawaii';
    } else if (subApp === 'valbrume') {
      nextTitle = 'Plan de Valbrume · Club Sticky - Sticky & Kawaii';
    } else if (subApp === 'legal') {
      nextTitle = 'Informations légales - Sticky & Kawaii';
    } else if (subApp === 'retraction') {
      nextTitle = 'Exercer mon droit de rétractation - Sticky & Kawaii';
    } else if (subApp === 'tracking') {
      nextTitle = 'Suivre ma commande - Sticky & Kawaii';
    } else if (subApp === 'newsletter') {
      nextTitle = 'Newsletter - Sticky & Kawaii';
    } else if (subApp === 'account') {
      nextTitle = 'Mon espace client - Sticky & Kawaii';
    } else if (subApp === 'shop') {
      if (shopTab === 'bv') nextTitle = 'Bureau Admin (BV) · Boutique - Sticky & Kawaii';
      else if (shopTab === 'cart') nextTitle = 'Mon Panier · Boutique - Sticky & Kawaii';
      else if (shopTab === 'checkout') nextTitle = 'Validation de commande · Boutique - Sticky & Kawaii';
      else nextTitle = 'Boutique - Sticky & Kawaii';
    } else if (playingGame?.title) {
      nextTitle = `${playingGame.title} · Sticky & Kawaii`;
    }
    document.title = nextTitle;

    if (subApp !== 'home_draft') {
      const gaPath = `/${subApp}${subApp === 'shop' && shopTab ? `/${shopTab}` : ''}`;
      trackGaPageView(gaPath, nextTitle, shopSettings.googleAnalytics, currentUserEmail);
    }
  }, [subApp, shopTab, playingGame, activePostInteraction, activeAdventDayNum, shopSettings.googleAnalytics, currentUserEmail]);

  useEffect(() => {
    const runSync = () => {
      syncGoogleAnalyticsTag(shopSettings.googleAnalytics, currentUserEmail);
    };
    runSync();
    return subscribeGaConsentChanges(runSync);
  }, [shopSettings.googleAnalytics, currentUserEmail]);

  useEffect(() => {
    try {
      if (currentUserEmail) {
        localStorage.setItem('gazette_user_email', currentUserEmail);
      } else {
        localStorage.removeItem('gazette_user_email');
      }
    } catch (e) {}
  }, [currentUserEmail]);

  // Helper to get unlocked games for a member
  const getUserUnlockedGameIds = (email: string): string[] => {
    if (!email) return [];
    try {
      const saved = localStorage.getItem(`gazette_unlocked_${email.trim().toLowerCase()}`);
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  };

  const unlockGameForUser = async (email: string, gameId: string) => {
    if (!email || !gameId) return;
    try {
      const cleanEmail = email.trim().toLowerCase();
      const current = getUserUnlockedGameIds(cleanEmail);
      if (!current.includes(gameId)) {
        const updated = [...current, gameId];
        localStorage.setItem(`gazette_unlocked_${cleanEmail}`, JSON.stringify(updated));
        setUnlockedGameIds(updated);

        // Save to Firestore Cloud if authenticated
        if (isFirebaseAuthed) {
          try {
            await setDoc(doc(db, 'subscribers', cleanEmail), {
              email: cleanEmail,
              unlockedGameIds: updated,
              lastActive: Date.now()
            }, { merge: true });
          } catch (e: any) {
             if (e.code === 'permission-denied') {
               console.warn("Permission denied for unlocking game in cloud (silent)");
             } else {
               handleFirestoreError(e, OperationType.UPDATE, `subscribers/${cleanEmail}`);
             }
          }
        }
      } else {
        setUnlockedGameIds(current);
      }
    } catch (e) {}
  };

  const handleSaveFirstName = async (name: string) => {
    if (!currentUserEmail) return;
    const cleanEmail = currentUserEmail.trim().toLowerCase();
    try {
      setUserFirstName(name);
      localStorage.setItem(`gazette_user_first_name_${cleanEmail}`, name);
      
      // Save to cloud if authed
      if (isFirebaseAuthed) {
        await setDoc(doc(db, 'subscribers', cleanEmail), {
          email: cleanEmail,
          firstName: name,
          lastActive: Date.now()
        }, { merge: true });
      }

      // Update local allSubscribers state
      setAllSubscribers(prev => prev.map(s => s.email === cleanEmail ? { ...s, firstName: name } : s));
    } catch (e) {
      console.error("Error saving first name:", e);
    }
  };

  const handleUnlockWithCode = async (code: string): Promise<{ success: boolean; game?: GameItem; error?: string }> => {
    const clean = code.trim().replace(/^#?g=/, '');
    if (!clean) {
      return { success: false, error: "Saisis un code de jeu." };
    }

    // 1. Check local games synchronously (strict: never fabricate a fake game)
    const found = resolveGameSynchronously(clean, '', games, false);
    if (found && (!found.isDraft || isAdminEmail(currentUserEmail))) {
      if (currentUserEmail) {
        await unlockGameForUser(currentUserEmail, found.id);
      }
      return { success: true, game: found };
    }

    // 2. Fetch from Firestore if not in local array
    try {
      let latestGame: GameItem | null = null;
      const directId = clean.startsWith('game-') ? clean : `game-${clean}`;
      const docSnap = await getDoc(doc(db, 'games', directId));
      if (docSnap.exists()) {
        latestGame = { id: docSnap.id, ...deserializeFromFirestore(docSnap.data()) } as GameItem;
      } else {
        const q = query(collection(db, 'games'), where('shortCode', '==', clean));
        const querySnap = await getDocs(q);
        if (!querySnap.empty) {
          latestGame = { id: querySnap.docs[0].id, ...deserializeFromFirestore(querySnap.docs[0].data()) } as GameItem;
        }
      }
      if (latestGame && (!latestGame.isDraft || isAdminEmail(currentUserEmail))) {
        setGames(prev => prev.some(g => g.id === latestGame!.id) ? prev : [...prev, latestGame!]);
        if (currentUserEmail) {
          await unlockGameForUser(currentUserEmail, latestGame.id);
        }
        return { success: true, game: latestGame };
      }
    } catch (e) {
      console.error("Error finding game by code:", e);
    }

    return { success: false, error: "Code non reconnu. Vérifie le code indiqué sur ton courrier Mail Club Sticky." };
  };

  // Sync user unlocks from Firestore when logging in
  useEffect(() => {
    if (!currentUserEmail) {
      setUnlockedGameIds([]);
      setUserFirstName('');
      setHasCheckedName(false);
      return;
    }
    const cleanEmail = currentUserEmail.trim().toLowerCase();
    
    // Initial check from LocalStorage
    const savedName = localStorage.getItem(`gazette_user_first_name_${cleanEmail}`);
    if (savedName) {
      setUserFirstName(savedName);
      setHasCheckedName(true);
    } else {
      setUserFirstName('');
      setHasCheckedName(false);
    }

    const initialLocal = getUserUnlockedGameIds(cleanEmail);
    setUnlockedGameIds(initialLocal);
    
    // Save/Ensure subscriber document exists in cloud — throttled to once per 24h per user to protect Firestore write quota
    if (isFirebaseAuthed) {
      const lastActiveKey = `sk_sub_last_active_${cleanEmail}`;
      let shouldTouchLastActive = true;
      try {
        const lastTouch = Number(localStorage.getItem(lastActiveKey) || '0');
        if (lastTouch > 0 && Date.now() - lastTouch < 24 * 60 * 60 * 1000) {
          shouldTouchLastActive = false;
        }
      } catch {}
      if (shouldTouchLastActive) {
        try {
          localStorage.setItem(lastActiveKey, String(Date.now()));
        } catch {}
        setDoc(doc(db, 'subscribers', cleanEmail), {
          email: cleanEmail,
          lastActive: Date.now()
        }, { merge: true })
          .then(() => {
            setAllSubscribers(prev => {
              if (prev.some(s => s.email === cleanEmail)) {
                return prev.map(s => s.email === cleanEmail ? { ...s, lastActive: Date.now() } : s);
              }
              return [...prev, { email: cleanEmail, lastActive: Date.now(), unlockedGameIds: [] }];
            });
          })
          .catch((err) => {
            if (err.code === 'permission-denied') {
              console.warn("Permission denied for initial subscriber save (silent)");
            } else {
              console.error("Error saving subscriber to Firestore:", err);
            }
          });
      }
    }

    const authedEmailForSub = (auth.currentUser?.email || '').trim().toLowerCase();
    const canReadSubscriberDoc =
      isFirebaseAuthed &&
      Boolean(authedEmailForSub) &&
      (authedEmailForSub === cleanEmail || isAdminEmail(authedEmailForSub));

    if (!canReadSubscriberDoc) {
      setHasCheckedName(true);
      return;
    }

    // 10-minute session cache for subscriber profile lookup (0 reads on F5 while signed in)
    const subProfileTsKey = `sk_sub_profile_ts_${cleanEmail}`;
    try {
      const lastSubFetch = Number(sessionStorage.getItem(subProfileTsKey) || '0');
      if (lastSubFetch > 0 && Date.now() - lastSubFetch < 10 * 60 * 1000) {
        setHasCheckedName(true);
        return;
      }
    } catch {}

    getDoc(doc(db, 'subscribers', cleanEmail))
      .then((docSnap) => {
        try {
          sessionStorage.setItem(subProfileTsKey, String(Date.now()));
        } catch {}
        if (docSnap.exists()) {
          const data = docSnap.data();
          if (data?.firstName) {
            setUserFirstName(data.firstName);
            localStorage.setItem(`gazette_user_first_name_${cleanEmail}`, data.firstName);
          } else {
            setUserFirstName('');
            localStorage.removeItem(`gazette_user_first_name_${cleanEmail}`);
          }
          if (data?.unlockedGameIds && Array.isArray(data.unlockedGameIds)) {
            const localUnlocked = getUserUnlockedGameIds(cleanEmail);
            const combined = Array.from(new Set([...localUnlocked, ...data.unlockedGameIds]));
            setUnlockedGameIds(combined);
            try {
              localStorage.setItem(`gazette_unlocked_${cleanEmail}`, JSON.stringify(combined));
            } catch (e) {}
          }
          if (data?.favorites && Array.isArray(data.favorites)) {
            setFavorites(data.favorites);
          } else {
            setFavorites([]);
          }
          setAllSubscribers(prev => {
            const exists = prev.some(s => s.email.trim().toLowerCase() === cleanEmail);
            const mergedEntry = {
              email: cleanEmail,
              ...(data?.firstName ? { firstName: data.firstName } : {}),
              ...(data?.role !== undefined ? { role: data.role } : {}),
              ...(data?.isSubscriber !== undefined ? { isSubscriber: data.isSubscriber } : {}),
              ...(data?.unlockedGameIds ? { unlockedGameIds: data.unlockedGameIds } : {}),
              ...(data?.deleteRequested !== undefined ? { deleteRequested: data.deleteRequested } : {}),
              lastActive: data?.lastActive || Date.now(),
            };
            if (exists) {
              return prev.map(s => s.email.trim().toLowerCase() === cleanEmail ? { ...s, ...mergedEntry } : s);
            }
            return [...prev, mergedEntry];
          });
        } else {
          setFavorites([]);
        }
        setHasCheckedName(true);
      })
      .catch(e => {
        console.warn("Could not fetch cloud subscriber:", e);
        setHasCheckedName(true);
      });
  }, [currentUserEmail, isFirebaseAuthed]);

  useEffect(() => {
    if (playingGame && currentUserEmail) {
      unlockGameForUser(currentUserEmail, playingGame.id);
    }
  }, [playingGame, currentUserEmail]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setIsFirebaseAuthed(!!user);
      if (user && user.email) {
        const clean = user.email.trim().toLowerCase();
        setCurrentUserEmail((prev) => {
          if (prev !== clean) {
            try {
              localStorage.setItem('gazette_user_email', clean);
            } catch (e) {}
            return clean;
          }
          return prev;
        });
      }
    });
    return () => unsubscribe();
  }, []);

  const mergeCloudGamesWithLocal = useCallback((cloudList: GameItem[], currentList: GameItem[]): GameItem[] => {
    const map = new Map<string, GameItem>();

    // 1. Always include DEFAULT_GAMES first (unless deleted)
    for (const def of DEFAULT_GAMES) {
      if (!isSampleGame(def) && !isGameDeleted(def)) {
        map.set(def.id, def);
      }
    }

    // 2. Add current local list
    if (currentList && currentList.length > 0) {
      for (const localGame of currentList) {
        if (!isSampleGame(localGame) && !isGameDeleted(localGame)) {
          map.set(localGame.id, localGame);
        }
      }
    }

    // 3. Add cloud list: cloud list is authoritative from the server, unless local has a strictly newer edit timestamp
    if (cloudList && cloudList.length > 0) {
      for (const cloudGame of cloudList) {
        if (!isSampleGame(cloudGame) && !isGameDeleted(cloudGame)) {
          const existing = map.get(cloudGame.id);
          if (!existing) {
            map.set(cloudGame.id, cloudGame);
          } else {
            const cloudTime = cloudGame.updatedAt || cloudGame.createdAt || 0;
            const localTime = existing.updatedAt || existing.createdAt || 0;
            if (cloudTime >= localTime) {
              map.set(cloudGame.id, { ...existing, ...cloudGame });
            } else {
              map.set(cloudGame.id, { ...cloudGame, ...existing });
            }
          }
        }
      }
    }

    return Array.from(map.values())
      .map(sanitizeGameItem)
      .filter(g => !isSampleGame(g) && !isGameDeleted(g))
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }, [currentUserEmail, isFirebaseAuthed]);

  const loadedCloudScopesRef = useRef<{
    games: boolean;
    post: boolean;
    advent: boolean;
    mailclub: boolean;
    contact: boolean;
    shopPublic: boolean;
    shopAdminFull: boolean;
    adminGameData: boolean;
    adminShopData: boolean;
    userPrivateEmail: string;
  }>({
    games: false,
    post: false,
    advent: false,
    mailclub: false,
    contact: false,
    shopPublic: false,
    shopAdminFull: false,
    adminGameData: false,
    adminShopData: false,
    userPrivateEmail: '',
  });
  const apiAvailableRef = useRef<boolean | null>(null);

  // LAZY ROUTE-SCOPED CLOUD FETCH: Only reads the Firestore collections actually needed by the active page,
  // never duplicates reads already satisfied by bootstrapFirstPage, and bounds every collection query with limit().
  useEffect(() => {
    if (!isInitialAppReady) return;
    let isMounted = true;

    const fetchApiJson = async (url: string): Promise<any | null> => {
      if (apiAvailableRef.current === false) return null;
      try {
        const res = await fetch(url);
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || ct.includes('text/html')) {
          if (res.status === 404 || ct.includes('text/html')) {
            apiAvailableRef.current = false;
          }
          return null;
        }
        apiAvailableRef.current = true;
        return await res.json();
      } catch {
        return null;
      }
    };

    const loadCloudData = async () => {
      try {
        const isAdmin = Boolean(currentUserEmail && isAdminEmail(currentUserEmail));
        const scopes = loadedCloudScopesRef.current;
        const isBvView = subApp === 'shop' && shopTab === 'bv';
        const needsGames =
          subApp === 'games' ||
          subApp === 'avent' ||
          subApp === 'poste' ||
          isBvView ||
          Boolean(playingGame) ||
          Boolean(resolvingGameCode);
        const needsPost = subApp === 'poste' || subApp === 'mailclub' || subApp === 'account' || isBvView;
        const needsAdvent = subApp === 'avent' || isBvView;
        const needsMailClub =
          !bootLoadedCloudRef.current.mailclub &&
          (subApp === 'mailclub' || isBvView);
        const needsContact =
          !bootLoadedCloudRef.current.contact &&
          (subApp === 'contact' || isBvView);
        const needsAdminFullShop = isAdmin && isFirebaseAuthed && isBvView;
        const needsPublicShopFallback =
          !needsAdminFullShop &&
          !bootLoadedCloudRef.current.shopActiveProducts &&
          (subApp === 'shop' || subApp === 'home');
        const needsHomeSettings =
          !bootLoadedCloudRef.current.homeSettings &&
          (subApp === 'home' || isBvView);

        const tasks: Promise<void>[] = [];

        if (needsHomeSettings) {
          bootLoadedCloudRef.current.homeSettings = true;
          tasks.push((async () => {
            const fsHome = await fetchFreshHomeSettingsFromCloud().catch(() => null);
            if (!isMounted || !fsHome) return;
            try {
              localStorage.setItem('sk_ttl_home_settings', String(Date.now()));
            } catch {}
            setHomeSettings((prev) => {
              const chosen =
                (fsHome.updatedAt || 0) >= (prev.updatedAt || 0)
                  ? normalizeHomeSettingsData({ ...DEFAULT_HOME_SETTINGS, ...fsHome })
                  : prev;
              try {
                localStorage.setItem('mailclub_home_settings', JSON.stringify(chosen));
              } catch {}
              return chosen;
            });
          })());
        }

        // 1. Games (lazy, bounded)
        if (needsGames && !scopes.games) {
          scopes.games = true;
          tasks.push((async () => {
            if (!isMounted) return;
            const [dataServer, gamesSnap] = await Promise.all([
              fetchApiJson('/api/games'),
              getDocs(query(collection(db, 'games'), limit(200))).catch(() => null),
            ]);
            const existingMap = new Map<string, GameItem>();
            if (dataServer && Array.isArray(dataServer.games)) {
              dataServer.games.forEach((g: GameItem) => {
                if (g && g.id && !isSampleGame(g)) {
                  existingMap.set(g.id, g);
                }
              });
            }
            if (gamesSnap && !gamesSnap.empty) {
              gamesSnap.docs.forEach(d => {
                const gData = deserializeFromFirestore(d.data()) as GameItem;
                if (gData && gData.id && !isSampleGame(gData)) {
                  const existing = existingMap.get(gData.id);
                  if (!existing) {
                    existingMap.set(gData.id, gData);
                  } else {
                    const fsTime = gData.updatedAt || gData.createdAt || 0;
                    const serverTime = existing.updatedAt || existing.createdAt || 0;
                    const isDraftResolved = fsTime > serverTime
                      ? (gData.isDraft !== undefined ? gData.isDraft : existing.isDraft)
                      : (existing.isDraft !== undefined ? existing.isDraft : gData.isDraft);
                    if (fsTime >= serverTime) {
                      existingMap.set(gData.id, { ...existing, ...gData, isDraft: isDraftResolved });
                    } else {
                      existingMap.set(gData.id, { ...gData, ...existing, isDraft: isDraftResolved });
                    }
                  }
                }
              });
            }
            const cloudGamesList = Array.from(existingMap.values());
            if (cloudGamesList.length > 0 && isMounted) {
              setGames(prevGames => {
                const merged = mergeCloudGamesWithLocal(cloudGamesList, prevGames);
                try { localStorage.setItem('gamecraft_games', JSON.stringify(merged)); } catch (e) {}
                return merged;
              });
            }
          })());

          // 2. Server Subscribers (local API only, 0 Firestore reads)
          tasks.push((async () => {
            if (!isMounted) return;
            const dataSubs = await fetchApiJson('/api/subscribers');
            if (dataSubs && Array.isArray(dataSubs.subscribers) && dataSubs.subscribers.length > 0 && isMounted) {
              setAllSubscribers(prev => {
                const subMap = new Map<string, any>();
                prev.forEach(s => { if (s && s.email) subMap.set(s.email.trim().toLowerCase(), s); });
                dataSubs.subscribers.forEach((s: any) => {
                  if (s && s.email) {
                    const key = s.email.trim().toLowerCase();
                    const existing = subMap.get(key);
                    subMap.set(key, existing ? { ...existing, ...s } : s);
                  }
                });
                return Array.from(subMap.values());
              });
            }
          })());

          // 3. Server Scores (local API only, 0 Firestore reads)
          tasks.push((async () => {
            if (!isMounted) return;
            const dataScores = await fetchApiJson('/api/scores');
            if (dataScores && Array.isArray(dataScores.scores) && dataScores.scores.length > 0 && isMounted) {
              setScores(prev => {
                const scoreMap = new Map<string, PlayerScore>();
                prev.forEach(s => { if (s && s.id) scoreMap.set(s.id, s); });
                dataScores.scores.forEach((s: PlayerScore) => {
                  if (s && s.id) scoreMap.set(s.id, s);
                });
                const mergedScores = Array.from(scoreMap.values());
                mergedScores.sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0));
                try { localStorage.setItem('gamecraft_scores', JSON.stringify(mergedScores)); } catch (e) {}
                return mergedScores;
              });
            }
          })());
        }

        // 4. Bureau de Poste (lazy, bounded)
        if (needsPost && !scopes.post) {
          scopes.post = true;
          tasks.push((async () => {
            if (!isMounted) return;
            const deletedSet = new Set(getDeletedPostIds());
            const postMap = new Map<string, PostInteraction>();
            DEFAULT_POST_INTERACTIONS.forEach((def) => {
              if (!deletedSet.has(def.id.toLowerCase()) && !deletedSet.has(def.shortCode.toLowerCase())) {
                postMap.set(def.id, def);
              }
            });

            const [dataPost, fsPostSnap, dataLogs, dataSettings] = await Promise.all([
              fetchApiJson('/api/post-interactions'),
              getDocs(query(collection(db, 'post_interactions'), limit(150))).catch(() => null),
              fetchApiJson('/api/post-logs'),
              fetchApiJson('/api/post-settings'),
            ]);

            let hasServerPosts = false;
            if (dataPost) {
              const serverDeletedSet = new Set<string>(
                Array.isArray(dataPost.deletedIds)
                  ? dataPost.deletedIds.map((dId: string) => String(dId || '').toLowerCase().trim()).filter(Boolean)
                  : []
              );

              if (Array.isArray(dataPost.interactions)) {
                // Remove from local deleted cache any interaction actively present on the server
                const activeOnServer = new Set<string>();
                dataPost.interactions.forEach((item: PostInteraction) => {
                  if (!item || !item.id) return;
                  const idLow = String(item.id).toLowerCase().trim();
                  const codeLow = String(item.shortCode || '').toLowerCase().trim();
                  if (!serverDeletedSet.has(idLow)) activeOnServer.add(idLow);
                  if (codeLow && !serverDeletedSet.has(codeLow)) activeOnServer.add(codeLow);
                });
                if (activeOnServer.size > 0) {
                  const nextLocalDeleted = Array.from(deletedSet).filter((d) => !activeOnServer.has(d));
                  if (nextLocalDeleted.length !== deletedSet.size) {
                    deletedSet.clear();
                    nextLocalDeleted.forEach((d) => deletedSet.add(d));
                    try { localStorage.setItem('mailclub_deleted_post_ids', JSON.stringify(nextLocalDeleted)); } catch (e) {}
                  }
                }
              }

              if (serverDeletedSet.size > 0) {
                addDeletedPostIds(Array.from(serverDeletedSet));
                serverDeletedSet.forEach((clean) => {
                  deletedSet.add(clean);
                  for (const [k, v] of postMap.entries()) {
                    if (v.id.toLowerCase() === clean || String(v.shortCode || '').toLowerCase() === clean) {
                      postMap.delete(k);
                    }
                  }
                });
              }

              if (Array.isArray(dataPost.interactions)) {
                hasServerPosts = true;
                dataPost.interactions.forEach((item: PostInteraction) => {
                  if (!item || !item.id) return;
                  if (deletedSet.has(item.id.toLowerCase()) || deletedSet.has(String(item.shortCode || '').toLowerCase())) return;
                  const existing = postMap.get(item.id);
                  if (!existing || (item.updatedAt || item.createdAt || 0) >= (existing.updatedAt || existing.createdAt || 0)) {
                    postMap.set(item.id, item);
                  }
                });
              }
            }

            if (fsPostSnap && !fsPostSnap.empty) {
              fsPostSnap.docs.forEach((d) => {
                const pData = deserializeFromFirestore(d.data()) as PostInteraction;
                if (!pData || !pData.id) return;
                if (deletedSet.has(pData.id.toLowerCase()) || deletedSet.has(String(pData.shortCode || '').toLowerCase())) return;
                const existing = postMap.get(pData.id);
                if (!existing) {
                  postMap.set(pData.id, pData);
                } else if ((pData.updatedAt || pData.createdAt || 0) > (existing.updatedAt || existing.createdAt || 0)) {
                  postMap.set(pData.id, { ...pData, stats: pData.stats || existing.stats });
                }
              });
            }

            if (isMounted && (postMap.size > 0 || hasServerPosts || deletedSet.size > 0)) {
              setPostInteractions((prev) => {
                const mergedMap = new Map<string, PostInteraction>();
                postMap.forEach((v, k) => mergedMap.set(k, v));
                prev.forEach((localItem) => {
                  if (deletedSet.has(localItem.id.toLowerCase())) return;
                  if (hasServerPosts && !mergedMap.has(localItem.id)) return;
                  const existing = mergedMap.get(localItem.id);
                  if (!existing || (localItem.updatedAt || 0) > (existing.updatedAt || 0)) {
                    mergedMap.set(localItem.id, localItem);
                  }
                });
                const mergedList = Array.from(mergedMap.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
                try { localStorage.setItem('mailclub_post_interactions', JSON.stringify(mergedList)); } catch (e) {}
                const route = resolveAppRoute();
                if (route.subApp === 'poste' && route.postCode) {
                  const foundActive = resolvePostInteractionSynchronously(route.postCode, mergedList);
                  if (foundActive) setActivePostInteraction(foundActive);
                }
                return mergedList;
              });
            }

            if (dataLogs && Array.isArray(dataLogs.logs) && isMounted) {
              setPostLogs((prev) => {
                const logMap = new Map<string, PostInteractionLog>();
                prev.forEach((l) => { if (l && l.id) logMap.set(l.id, l); });
                dataLogs.logs.forEach((l: PostInteractionLog) => { if (l && l.id) logMap.set(l.id, l); });
                const sortedLogs = Array.from(logMap.values()).sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0));
                try { localStorage.setItem('mailclub_post_logs', JSON.stringify(sortedLogs)); } catch (e) {}
                return sortedLogs;
              });
            }

            if (dataSettings?.settings && isMounted) {
              setPostSettings((prev) => {
                const serverTime = dataSettings.settings.updatedAt || 0;
                const localTime = prev.updatedAt || 0;
                const chosen =
                  serverTime >= localTime
                    ? { ...DEFAULT_POST_OFFICE_SETTINGS, ...dataSettings.settings }
                    : prev;
                try { localStorage.setItem('mailclub_post_settings', JSON.stringify(chosen)); } catch (e) {}
                return chosen;
              });
            }
          })());
        }

        // 5. Calendrier de l'Avent (lazy, bounded)
        if (needsAdvent && !scopes.advent) {
          scopes.advent = true;
          tasks.push((async () => {
            const adventMap = new Map<number, AdventDay>();
            DEFAULT_ADVENT_DAYS.forEach((d) => adventMap.set(d.day, d));

            const [dataAdvDays, fsAdvSnap, dataAdvSet, fsSetSnap, dataAdvLogs] = await Promise.all([
              fetchApiJson('/api/advent-days'),
              getDocs(query(collection(db, 'advent_days'), limit(30))).catch(() => null),
              fetchApiJson('/api/advent-settings'),
              bootLoadedCloudRef.current.adventSettings
                ? Promise.resolve(null)
                : getDoc(doc(db, 'advent_settings', 'global')).catch(() => null),
              fetchApiJson('/api/advent-logs'),
            ]);

            if (dataAdvDays && Array.isArray(dataAdvDays.days)) {
              dataAdvDays.days.forEach((d: AdventDay) => {
                if (d && typeof d.day === 'number' && d.day >= 1 && d.day <= 24) {
                  const existing = adventMap.get(d.day);
                  if (!existing || (d.updatedAt || 0) >= (existing.updatedAt || 0)) {
                    adventMap.set(d.day, d);
                  }
                }
              });
            }

            if (fsAdvSnap && !fsAdvSnap.empty) {
              fsAdvSnap.docs.forEach((docSnap) => {
                const aData = deserializeFromFirestore(docSnap.data()) as AdventDay;
                if (aData && typeof aData.day === 'number' && aData.day >= 1 && aData.day <= 24) {
                  const existing = adventMap.get(aData.day);
                  if (!existing || (aData.updatedAt || 0) >= (existing.updatedAt || 0)) {
                    adventMap.set(aData.day, aData);
                  }
                }
              });
            }

            if (isMounted && adventMap.size > 0) {
              setAdventDays((prev) => {
                const merged = new Map<number, AdventDay>();
                adventMap.forEach((v, k) => merged.set(k, v));
                prev.forEach((localDay) => {
                  const existing = merged.get(localDay.day);
                  if (!existing || (localDay.updatedAt || 0) > (existing.updatedAt || 0)) {
                    merged.set(localDay.day, localDay);
                  }
                });
                const list = Array.from(merged.values()).sort((a, b) => a.day - b.day);
                try { localStorage.setItem('mailclub_advent_days', JSON.stringify(list)); } catch (e) {}
                return list;
              });
            }

            let remoteAdvSettings: AdventCalendarSettings | null = dataAdvSet?.settings || null;
            if (fsSetSnap && fsSetSnap.exists()) {
              const fsSet = deserializeFromFirestore(fsSetSnap.data()) as AdventCalendarSettings;
              if (!remoteAdvSettings || (fsSet.updatedAt || 0) >= (remoteAdvSettings.updatedAt || 0)) {
                remoteAdvSettings = fsSet;
              }
            }
            if (isMounted && remoteAdvSettings) {
              setAdventSettings((prev) => {
                const chosen =
                  (remoteAdvSettings!.updatedAt || 0) >= (prev.updatedAt || 0)
                    ? { ...DEFAULT_ADVENT_SETTINGS, ...remoteAdvSettings }
                    : prev;
                try { localStorage.setItem('mailclub_advent_settings', JSON.stringify(chosen)); } catch (e) {}
                return chosen;
              });
            }

            if (dataAdvLogs && Array.isArray(dataAdvLogs.logs) && dataAdvLogs.logs.length > 0 && isMounted) {
              setAdventLogs((prev) => {
                const merged = new Map<string, AdventOpenLog>();
                prev.forEach((l) => { if (l && l.id) merged.set(l.id, l); });
                dataAdvLogs.logs.forEach((l: AdventOpenLog) => { if (l && l.id) merged.set(l.id, l); });
                const sorted = Array.from(merged.values()).sort((a, b) => (b.openedAt || 0) - (a.openedAt || 0));
                try { localStorage.setItem('mailclub_advent_logs', JSON.stringify(sorted)); } catch (e) {}
                return sorted;
              });
            }
          })());
        }

        // 5b. Mail Club page settings sync (lazy, only if not already loaded by bootstrap)
        if (needsMailClub && !scopes.mailclub) {
          scopes.mailclub = true;
          tasks.push((async () => {
            const [dataMailClub, fsMailClubSnap] = await Promise.all([
              fetchApiJson('/api/mailclub-settings'),
              getDoc(doc(db, 'mail_club_settings', 'default')).catch(() => null),
            ]);
            let remoteSettings: MailClubPageSettings | null = dataMailClub?.settings || null;
            if (fsMailClubSnap && fsMailClubSnap.exists()) {
              const fsData = deserializeFromFirestore(fsMailClubSnap.data()) as MailClubPageSettings;
              if (fsData && (fsData.updatedAt || 0) >= (remoteSettings?.updatedAt || 0)) {
                remoteSettings = fsData;
              }
            }
            if (remoteSettings && isMounted) {
              setMailClubSettings((prev) => {
                const chosen = (remoteSettings!.updatedAt || 0) >= (prev.updatedAt || 0)
                  ? normalizeMailClubSettingsData({ ...DEFAULT_MAIL_CLUB_SETTINGS, ...remoteSettings })
                  : prev;
                try { localStorage.setItem('mailclub_page_settings', JSON.stringify(chosen)); } catch (e) {}
                return chosen;
              });
            }
          })());
        }

        // 5c. Storefront Home page settings are already fetched fresh in the high-priority mount effect above.

        // 5d. Contact page settings sync (lazy, only if not already loaded by bootstrap)
        if (needsContact && !scopes.contact) {
          scopes.contact = true;
          tasks.push((async () => {
            if (!isMounted) return;
            const [dataContact, fsContactSnap] = await Promise.all([
              fetchApiJson('/api/contact-settings'),
              getDoc(doc(db, 'contact_settings', 'default')).catch(() => null),
            ]);
            let remoteContact: ContactPageSettings | null = dataContact?.settings || null;
            if (fsContactSnap && fsContactSnap.exists()) {
              const fsData = deserializeFromFirestore(fsContactSnap.data()) as ContactPageSettings;
              if (fsData && (fsData.updatedAt || 0) >= (remoteContact?.updatedAt || 0)) {
                remoteContact = fsData;
              }
            }
            if (remoteContact && isMounted) {
              setContactSettings((prev) => {
                const chosen = (remoteContact!.updatedAt || 0) >= (prev.updatedAt || 0)
                  ? { ...DEFAULT_CONTACT_SETTINGS, ...remoteContact }
                  : prev;
                try { localStorage.setItem('sticky_contact_settings', JSON.stringify(chosen)); } catch (e) {}
                return chosen;
              });
            }
          })());
        }

        // 5e. E-Commerce Shop products & settings sync
        // Skip duplicate Firestore reads if bootstrapFirstPage already loaded public catalog & settings;
        // load full catalog (including drafts/archived) once when Admin opens BV.
        const shouldRunShopSync =
          (needsAdminFullShop && !scopes.shopAdminFull) ||
          (needsPublicShopFallback && !scopes.shopPublic);

        if (shouldRunShopSync) {
          if (needsAdminFullShop) scopes.shopAdminFull = true;
          else scopes.shopPublic = true;

          tasks.push((async () => {
            const productsQuery =
              needsAdminFullShop
                ? getDocs(query(collection(db, 'shop_products'), limit(300))).catch(() => null)
                : getDocs(query(collection(db, 'shop_products'), where('status', '==', 'active'), limit(300))).catch(() => null);

            const [dataProds, fsProdsSnap, dataShopSet, fsShopSetSnap] = await Promise.all([
              fetchApiJson('/api/shop/products'),
              productsQuery,
              fetchApiJson('/api/shop/settings'),
              bootLoadedCloudRef.current.shopSettings && !needsAdminFullShop
                ? Promise.resolve(null)
                : getDoc(doc(db, 'shop_settings', 'default')).catch(() => null),
            ]);

          const prodMap = new Map<string, ShopProduct>();
          if (dataProds && Array.isArray(dataProds.products)) {
            dataProds.products.forEach((p: ShopProduct) => {
              if (p && p.id) prodMap.set(p.id, p);
            });
          }
          if (fsProdsSnap && !fsProdsSnap.empty) {
            fsProdsSnap.docs.forEach((d) => {
              const pData = deserializeFromFirestore(d.data()) as ShopProduct;
              if (pData && pData.id) {
                const existing = prodMap.get(pData.id);
                if (!existing || (pData.updatedAt || 0) >= (existing.updatedAt || 0)) {
                  prodMap.set(pData.id, pData);
                }
              }
            });
          }
          const apiShopSet: ShopStoreSettings | null = dataShopSet?.settings || null;
          let remoteShopSet: ShopStoreSettings | null = apiShopSet;
          let fsShopSet: ShopStoreSettings | null = null;
          if (fsShopSetSnap && fsShopSetSnap.exists()) {
            const fsData = deserializeFromFirestore(fsShopSetSnap.data()) as ShopStoreSettings;
            fsShopSet = fsData;
            if (fsData && (fsData.updatedAt || 0) >= (remoteShopSet?.updatedAt || 0)) {
              remoteShopSet = fsData;
            }
          }

          const hasApiOrFsMigration = Boolean(
            apiShopSet?.subCategoriesMigratedToCollectionsAt &&
              fsShopSet?.subCategoriesMigratedToCollectionsAt
          );
          const hasAnyCloudMigrationFlag = Boolean(
            apiShopSet?.subCategoriesMigratedToCollectionsAt ||
              fsShopSet?.subCategoriesMigratedToCollectionsAt
          );
          let localProductsBeforeCloud: ShopProduct[] = [];
          let localSettingsBeforeCloud: ShopStoreSettings | null = null;
          try {
            const rawLP = localStorage.getItem('sticky_shop_products');
            if (rawLP) {
              const parsedLP = JSON.parse(rawLP);
              if (Array.isArray(parsedLP)) localProductsBeforeCloud = parsedLP;
            }
            const rawLS = localStorage.getItem('sticky_shop_settings');
            if (rawLS) {
              const parsedLS = JSON.parse(rawLS);
              if (parsedLS && typeof parsedLS === 'object') localSettingsBeforeCloud = parsedLS;
            }
          } catch (e) {}

          const localProdById = new Map<string, ShopProduct>();
          const localProdByName = new Map<string, ShopProduct>();
          localProductsBeforeCloud.forEach((lp) => {
            if (!lp) return;
            if (lp.id) localProdById.set(lp.id, lp);
            const lk = (lp.name || '').trim().toLowerCase();
            if (lk) localProdByName.set(lk, lp);
          });

          const locallyRecoveredProductIds: string[] = [];
          let resolvedProductsList: ShopProduct[] = localProductsBeforeCloud;

          if (isMounted && prodMap.size > 0) {
            // Deduplicate by normalized product name: keep the newest / richest version (with variants/price)
            const byNameMap = new Map<string, ShopProduct>();
            const staleIdsToDelete: string[] = [];
            Array.from(prodMap.values()).forEach((prod) => {
              const key = (prod.name || '').trim().toLowerCase() || prod.id;
              const prev = byNameMap.get(key);
              if (!prev) {
                byNameMap.set(key, prod);
              } else {
                const prevScore =
                  ((prev.variants?.length || 0) > 0 ? 10000000000000 : 0) +
                  (prev.priceCents > 0 ? 1000000000000 : 0) +
                  (prev.updatedAt || prev.createdAt || 0);
                const prodScore =
                  ((prod.variants?.length || 0) > 0 ? 10000000000000 : 0) +
                  (prod.priceCents > 0 ? 1000000000000 : 0) +
                  (prod.updatedAt || prod.createdAt || 0);
                if (prodScore >= prevScore) {
                  if (prev.id !== prod.id) staleIdsToDelete.push(prev.id);
                  byNameMap.set(key, prod);
                } else {
                  if (prod.id !== prev.id) staleIdsToDelete.push(prod.id);
                }
              }
            });
            resolvedProductsList = Array.from(byNameMap.values())
              .map((prod) => {
                if (!(prod.collectionName || '').trim() && !(prod.subCategory || '').trim()) {
                  const localMatch =
                    localProdById.get(prod.id) ||
                    localProdByName.get((prod.name || '').trim().toLowerCase());
                  const localCol = (localMatch?.collectionName || '').trim();
                  const localSub = (localMatch?.subCategory || '').trim();
                  if (localCol && !hasAnyCloudMigrationFlag) {
                    locallyRecoveredProductIds.push(prod.id);
                    return { ...prod, collectionName: localCol };
                  }
                  if (localSub) {
                    locallyRecoveredProductIds.push(prod.id);
                    return { ...prod, subCategory: localSub };
                  }
                }
                return prod;
              })
              .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));

            if (staleIdsToDelete.length > 0 && isAdmin && isFirebaseAuthed) {
              Promise.all(
                staleIdsToDelete.map((oldId) =>
                  deleteDoc(doc(db, 'shop_products', oldId)).catch(() => null)
                )
              ).catch(() => null);
              fetch('/api/shop/products', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ products: resolvedProductsList }),
              }).catch(() => null);
            }
          }

          let chosenSettingsForCloud: ShopStoreSettings | null = null;
          if (remoteShopSet && isMounted) {
            // Merge promo codes (including server-issued gift card codes) from both server JSON & Firestore
            const mergedPromoMap = new Map<string, ShopPromoCode>();
            const ingestPromos = (list?: ShopPromoCode[]) => {
              if (!Array.isArray(list)) return;
              list.forEach((p) => {
                if (!p || !p.code) return;
                const k = p.code.trim().toUpperCase();
                const existing = mergedPromoMap.get(k);
                if (!existing) {
                  mergedPromoMap.set(k, p);
                } else {
                  mergedPromoMap.set(k, {
                    ...existing,
                    ...p,
                    usedCount: Math.max(Number(existing.usedCount || 0), Number(p.usedCount || 0)),
                  });
                }
              });
            };
            ingestPromos(fsShopSet?.promoCodes);
            ingestPromos(apiShopSet?.promoCodes);
            const mergedPromos = Array.from(mergedPromoMap.values());

            const apiGa = apiShopSet?.googleAnalytics;
            const fsGa = fsShopSet?.googleAnalytics;
            const mergedGa =
              (apiGa?.updatedAt || 0) >= (fsGa?.updatedAt || 0)
                ? apiGa || fsGa
                : fsGa || apiGa;

            const baseChosen =
              (remoteShopSet.updatedAt || 0) >= (localSettingsBeforeCloud?.updatedAt || 0)
                ? upgradeLegacyDefaultShippingIfNeeded({
                    ...DEFAULT_SHOP_SETTINGS,
                    ...remoteShopSet,
                  })
                : upgradeLegacyDefaultShippingIfNeeded({
                    ...DEFAULT_SHOP_SETTINGS,
                    ...localSettingsBeforeCloud,
                  });
            chosenSettingsForCloud = {
              ...baseChosen,
              promoCodes: mergedPromos.length > 0 ? mergedPromos : baseChosen.promoCodes || [],
              ...(mergedGa || localSettingsBeforeCloud?.googleAnalytics
                ? {
                    googleAnalytics:
                      (mergedGa?.updatedAt || 0) >=
                      (localSettingsBeforeCloud?.googleAnalytics?.updatedAt || 0)
                        ? mergedGa || localSettingsBeforeCloud?.googleAnalytics
                        : localSettingsBeforeCloud?.googleAnalytics || mergedGa,
                  }
                : {}),
            };
          } else if (!hasAnyCloudMigrationFlag && localSettingsBeforeCloud && isMounted) {
            chosenSettingsForCloud = upgradeLegacyDefaultShippingIfNeeded({
              ...DEFAULT_SHOP_SETTINGS,
              ...localSettingsBeforeCloud,
            });
          }

          const hasResidualSubCatsAnywhere =
            hasPendingSubCategoriesData(resolvedProductsList, chosenSettingsForCloud) ||
            hasPendingSubCategoriesData(localProductsBeforeCloud, localSettingsBeforeCloud) ||
            hasPendingSubCategoriesData([], apiShopSet) ||
            hasPendingSubCategoriesData([], fsShopSet);

          const needsCloudOrFsMigration =
            !hasApiOrFsMigration || hasResidualSubCatsAnywhere || locallyRecoveredProductIds.length > 0;

          const tattooMigResult = migrateExistingTattooProducts(resolvedProductsList);
          const productsWithTattooMode = tattooMigResult.products;

          if (needsCloudOrFsMigration && chosenSettingsForCloud && isMounted) {
            const combinedCols: string[] = [];
            (chosenSettingsForCloud.customCategories || []).forEach((c) =>
              addUniqueCaseInsensitive(combinedCols, c)
            );
            (apiShopSet?.customCategories || []).forEach((c) =>
              addUniqueCaseInsensitive(combinedCols, c)
            );
            (fsShopSet?.customCategories || []).forEach((c) =>
              addUniqueCaseInsensitive(combinedCols, c)
            );
            if (!hasAnyCloudMigrationFlag) {
              (localSettingsBeforeCloud?.customCategories || []).forEach((c) =>
                addUniqueCaseInsensitive(combinedCols, c)
              );
            }

            const combinedSubs: string[] = [];
            (chosenSettingsForCloud.customSubCategories || []).forEach((s) =>
              addUniqueCaseInsensitive(combinedSubs, s)
            );
            (apiShopSet?.customSubCategories || []).forEach((s) =>
              addUniqueCaseInsensitive(combinedSubs, s)
            );
            (fsShopSet?.customSubCategories || []).forEach((s) =>
              addUniqueCaseInsensitive(combinedSubs, s)
            );
            (localSettingsBeforeCloud?.customSubCategories || []).forEach((s) =>
              addUniqueCaseInsensitive(combinedSubs, s)
            );

            const preparedForMigration: ShopStoreSettings = {
              ...chosenSettingsForCloud,
              customCategories: combinedCols,
              customSubCategories: combinedSubs,
            };
            delete preparedForMigration.subCategoriesMigratedToCollectionsAt;

            const migResult = migrateSubCategoriesToCollections({
              products: productsWithTattooMode,
              settings: preparedForMigration,
            });

            if (productsWithTattooMode.length > 0 || prodMap.size > 0) {
              setShopProducts(migResult.products);
              try {
                localStorage.setItem('sticky_shop_products', JSON.stringify(migResult.products));
              } catch (e) {}
              idbSet('sticky_shop_products', migResult.products).catch(() => null);
            }
            setShopSettings(migResult.settings);
            try {
              localStorage.setItem('sticky_shop_settings', JSON.stringify(migResult.settings));
            } catch (e) {}

            if (isAdmin && (migResult.migrated || tattooMigResult.changedProductIds.length > 0)) {
              const idsToSync = Array.from(
                new Set([
                  ...migResult.changedProductIds,
                  ...tattooMigResult.changedProductIds,
                  ...locallyRecoveredProductIds,
                ])
              );
              const needsApiSync =
                !apiShopSet?.subCategoriesMigratedToCollectionsAt ||
                hasPendingSubCategoriesData([], apiShopSet) ||
                idsToSync.length > 0;
              if (needsApiSync) {
                if (idsToSync.length > 0 && migResult.products.length > 0) {
                  fetch('/api/shop/products', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ products: migResult.products }),
                  }).catch(() => null);
                }
                fetch('/api/shop/settings', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ settings: migResult.settings }),
                }).catch(() => null);
              }

              if (isFirebaseAuthed) {
                const fsNeedsSettingsSync =
                  !fsShopSet?.subCategoriesMigratedToCollectionsAt ||
                  hasPendingSubCategoriesData([], fsShopSet) ||
                  migResult.convertedNamesCount > 0 ||
                  locallyRecoveredProductIds.length > 0;
                const fsProdDocsMap = new Map<string, ShopProduct>();
                if (fsProdsSnap && !fsProdsSnap.empty) {
                  fsProdsSnap.docs.forEach((d) => {
                    const p = deserializeFromFirestore(d.data()) as ShopProduct;
                    if (p?.id) fsProdDocsMap.set(p.id, p);
                  });
                }
                const fsProductIdsNeedingSync = new Set<string>(idsToSync);
                migResult.products.forEach((mp) => {
                  const fsP = fsProdDocsMap.get(mp.id);
                  if (
                    fsP &&
                    ('subCategory' in fsP ||
                      (mp.collectionName || '') !== (fsP.collectionName || '') ||
                      (mp.variantMode || '') !== (fsP.variantMode || ''))
                  ) {
                    fsProductIdsNeedingSync.add(mp.id);
                  }
                });

                fsProductIdsNeedingSync.forEach((pid) => {
                  const pObj = migResult.products.find((it) => it.id === pid);
                  if (pObj) {
                    setDoc(doc(db, 'shop_products', pid), sanitizeForFirestore(pObj)).catch(() => null);
                  }
                });
                if (fsNeedsSettingsSync) {
                  saveShopSettingsToFirestoreSafe(migResult.settings).catch(() => null);
                }
              }
            }
          } else {
            if (isMounted && (prodMap.size > 0 || (dataProds && Array.isArray(dataProds.products)))) {
              setShopProducts(productsWithTattooMode);
              try {
                localStorage.setItem('sticky_shop_products', JSON.stringify(productsWithTattooMode));
              } catch (e) {}
              idbSet('sticky_shop_products', productsWithTattooMode).catch(() => null);

              if (isAdmin && tattooMigResult.changedProductIds.length > 0) {
                if (productsWithTattooMode.length > 0) {
                  fetch('/api/shop/products', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ products: productsWithTattooMode }),
                  }).catch(() => null);
                }
                if (isFirebaseAuthed) {
                  tattooMigResult.changedProductIds.forEach((pid) => {
                    const pObj = productsWithTattooMode.find((it) => it.id === pid);
                    if (pObj) {
                      setDoc(doc(db, 'shop_products', pid), sanitizeForFirestore(pObj)).catch(() => null);
                    }
                  });
                }
              }
            }
            if (chosenSettingsForCloud && isMounted) {
              setShopSettings(chosenSettingsForCloud);
              try {
                localStorage.setItem('sticky_shop_settings', JSON.stringify(chosenSettingsForCloud));
              } catch (e) {}
            }
          }
          })());
        }

        // 5f. Hydrate authenticated customer's own loyalty, orders & subscriptions lazily (only on Account/MailClub/Cart/Checkout)
        if (isFirebaseAuthed && !isAdmin) {
          const authedEmail = (auth.currentUser?.email || currentUserEmail || '').trim().toLowerCase();
          const needsCustomerPrivate =
            subApp === 'account' ||
            subApp === 'mailclub' ||
            subApp === 'valbrume' ||
            (subApp === 'shop' && (shopTab === 'checkout' || shopTab === 'cart'));
          if (authedEmail && needsCustomerPrivate && scopes.userPrivateEmail !== authedEmail) {
            scopes.userPrivateEmail = authedEmail;
            tasks.push(fetchCloudLoyaltyAccounts().then(() => undefined).catch(() => undefined));
            tasks.push((async () => {
              const [userOrders, userSubs] = await Promise.all([
                loadShopOrdersForUser(authedEmail).catch(() => []),
                loadShopSubscriptions().catch(() => []),
              ]);
              if (isMounted && userOrders.length > 0) {
                setShopOrders((prev) => {
                  const map = new Map<string, ShopOrder>();
                  prev.forEach((o) => { if (o?.id) map.set(o.id, o); });
                  userOrders.forEach((o) => {
                    if (!o?.id) return;
                    const existing = map.get(o.id);
                    if (!existing || (o.updatedAt || o.createdAt || 0) >= (existing.updatedAt || existing.createdAt || 0)) {
                      map.set(o.id, o);
                    }
                  });
                  const sorted = Array.from(map.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
                  try { localStorage.setItem('sticky_shop_orders', JSON.stringify(sorted)); } catch (e) {}
                  return sorted;
                });
              }
              if (isMounted && userSubs.length > 0) {
                setShopSubscriptions((prev) => {
                  const map = new Map<string, ShopSubscription>();
                  prev.forEach((s) => { if (s?.id) map.set(s.id, s); });
                  userSubs.forEach((s) => {
                    if (!s?.id) return;
                    const existing = map.get(s.id);
                    if (!existing || Number(s.updatedAt || 0) >= Number(existing.updatedAt || 0)) {
                      map.set(s.id, s);
                    }
                  });
                  const merged = Array.from(map.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
                  try { localStorage.setItem('sticky_shop_subscriptions', JSON.stringify(merged)); } catch (e) {}
                  return merged;
                });
              }
            })());
          }
        }

        // 6a. Admin-only Games/Advent logs & subscribers (only when Admin opens Games, Avent, or BV)
        if (isAdmin && isFirebaseAuthed && !scopes.adminGameData && (subApp === 'games' || subApp === 'avent' || isBvView)) {
          scopes.adminGameData = true;
          tasks.push((async () => {
            const [playsSnap, subSnap, fsLogsSnap] = await Promise.all([
              getDocs(query(collection(db, 'plays'), limit(250))).catch(() => null),
              getDocs(query(collection(db, 'subscribers'), limit(250))).catch(() => null),
              getDocs(query(collection(db, 'advent_logs'), limit(250))).catch(() => null),
            ]);

            if (playsSnap && !playsSnap.empty && isMounted) {
              const cloudScores = playsSnap.docs.map(d => d.data() as PlayerScore);
              cloudScores.sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0));
              setScores(cloudScores);
              try { localStorage.setItem('gamecraft_scores', JSON.stringify(cloudScores)); } catch (e) {}
            }

            if (subSnap && !subSnap.empty && isMounted) {
              const firestoreSubs = subSnap.docs.map(d => ({
                email: d.id,
                ...d.data()
              })) as any[];
              setAllSubscribers(prev => {
                const subMap = new Map<string, any>();
                prev.forEach(s => { if (s && s.email) subMap.set(s.email.trim().toLowerCase(), s); });
                firestoreSubs.forEach(s => {
                  if (s && s.email) {
                    const key = s.email.trim().toLowerCase();
                    const existing = subMap.get(key);
                    subMap.set(key, existing ? { ...existing, ...s } : s);
                  }
                });
                const merged = Array.from(subMap.values());
                try { localStorage.setItem('gamecraft_subscribers', JSON.stringify(merged)); } catch (e) {}
                return merged;
              });
            }

            if (fsLogsSnap && !fsLogsSnap.empty && isMounted) {
              setAdventLogs((prev) => {
                const merged = new Map<string, AdventOpenLog>();
                prev.forEach((l) => { if (l && l.id) merged.set(l.id, l); });
                fsLogsSnap.docs.forEach((d) => {
                  const lData = deserializeFromFirestore(d.data()) as AdventOpenLog;
                  if (lData && lData.id) merged.set(lData.id, lData);
                });
                const sorted = Array.from(merged.values()).sort((a, b) => (b.openedAt || 0) - (a.openedAt || 0));
                try { localStorage.setItem('mailclub_advent_logs', JSON.stringify(sorted)); } catch (e) {}
                return sorted;
              });
            }
          })());
        }

        // 6b. Admin-only Shop orders & loyalty (only when Admin opens BV)
        if (isAdmin && isFirebaseAuthed && isBvView && !scopes.adminShopData) {
          scopes.adminShopData = true;
          tasks.push(fetchCloudLoyaltyAccounts().then(() => undefined).catch(() => undefined));
          tasks.push((async () => {
            const [dataOrders, fsOrdersSnap] = await Promise.all([
              fetchApiJson('/api/shop/orders'),
              getDocs(query(collection(db, 'shop_orders'), limit(250))).catch(() => null),
            ]);

            if (isMounted) {
              const ordMap = new Map<string, ShopOrder>();
              if (dataOrders && Array.isArray(dataOrders.orders)) {
                dataOrders.orders.forEach((o: ShopOrder) => {
                  if (o && o.id) ordMap.set(o.id, o);
                });
              }
              if (fsOrdersSnap && !fsOrdersSnap.empty) {
                fsOrdersSnap.docs.forEach((d) => {
                  const oData = deserializeFromFirestore(d.data()) as ShopOrder;
                  if (oData && oData.id) {
                    const existing = ordMap.get(oData.id);
                    if (!existing || (oData.updatedAt || oData.createdAt) >= (existing.updatedAt || existing.createdAt)) {
                      ordMap.set(oData.id, oData);
                    }
                  }
                });
              }
              if (ordMap.size > 0) {
                const sortedOrders = Array.from(ordMap.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
                setShopOrders(sortedOrders);
                try { localStorage.setItem('sticky_shop_orders', JSON.stringify(sortedOrders)); } catch (e) {}
              }
            }
          })());
        }

        if (tasks.length > 0) {
          await Promise.allSettled(tasks);
        }
      } catch (e) {
        console.warn("Error loading cloud data:", e);
      }
    };

    loadCloudData();

    return () => { isMounted = false; };
  }, [isInitialAppReady, isFirebaseAuthed, currentUserEmail, subApp, shopTab, Boolean(playingGame), Boolean(resolvingGameCode)]);

  useEffect(() => {
    const cleanGames = games.filter(g => !isSampleGame(g));
    localStorage.setItem('gamecraft_games', JSON.stringify(cleanGames));
  }, [games]);

  useEffect(() => {
    localStorage.setItem('gamecraft_scores', JSON.stringify(scores));
  }, [scores]);

  // Ensure default admin accounts exist locally (no redundant Firestore collection scan)
  useEffect(() => {
    try {
      // Ensure default admin accounts exist without erasing subscriber accounts
      const savedUsers = localStorage.getItem('gazette_registered_users');
      let accounts: Record<string, string> = {
        'stickyandkawaii@gmail.com': 'admin',
        'karinecrea@gmail.com': 'admin',
        'karinecrea62@gmail.com': 'admin'
      };
      if (savedUsers) {
        try {
          const parsed = JSON.parse(savedUsers);
          if (parsed && typeof parsed === 'object') {
            accounts = { ...accounts, ...parsed };
          }
        } catch (e) {}
      }
      localStorage.setItem('gazette_registered_users', JSON.stringify(accounts));
    } catch (e) {}
  }, []);

  // One-time automatic migration: ensure all standalone games except Gazette Septembre 2026 are marked as drafts
  useEffect(() => {
    const migrationApplied = localStorage.getItem('gazette_draft_migration_sept2026_v4');
    if (!migrationApplied && games.length > 0) {
      localStorage.setItem('gazette_draft_migration_sept2026_v4', 'true');
      const updatedGames = games.map(game => {
        // Never alter adventure_only games during standalone catalog migration
        if (game.visibility === 'adventure_only') return game;
        const isGazette = 
          game.id === 'game-178868' || 
          game.shortCode === '178868' || 
          game.title.toLowerCase().trim() === "gazette septembre 2026" ||
          game.title.toLowerCase().trim() === "gazette septembre 2025" ||
          game.title.toLowerCase().includes("gazette septembre");

        if (isGazette) {
          return {
            ...game,
            title: "Gazette Septembre 2026",
            description: "Édition spéciale de la Gazette de Septembre 2026 ! Reconstitue le puzzle coulissant interactif en déplaçant les pièces.",
            isDraft: false,
            updatedAt: Date.now()
          };
        }
        return { ...game, isDraft: true, updatedAt: Date.now() };
      });
      setGames(updatedGames);
      try {
        localStorage.setItem('gamecraft_games', JSON.stringify(updatedGames));
      } catch (e) {}

      // Synchronize to Firestore if Admin AND Authenticated
      if (isFirebaseAuthed) {
        updatedGames.forEach(async (g) => {
          try {
            await setDoc(doc(db, 'games', g.id), { 
              isDraft: g.isDraft, 
              title: g.title, 
              description: g.description, 
              updatedAt: g.updatedAt 
            }, { merge: true });
          } catch (e) {}
        });
      }
    }
  }, [games.length, isFirebaseAuthed, currentUserEmail]);

  const handleResetAllStats = () => {
    if (window.confirm("Es-tu sûr(e) de vouloir réinitialiser toutes les statistiques de jeux, scores et parties jouées à zéro ?")) {
      setScores([]);
      localStorage.setItem('gamecraft_scores', JSON.stringify([]));
      setGames(prev => prev.map(g => ({
        ...g,
        stats: {
          playsCount: 0,
          completionsCount: 0,
          averageScore: 0
        }
      })));
      localStorage.setItem('gamecraft_games', JSON.stringify(games.map(g => ({
        ...g,
        stats: {
          playsCount: 0,
          completionsCount: 0,
          averageScore: 0
        }
      }))));
      setSelectedMemberStats(null);
    }
  };

  // Prevent unwanted shortcuts/source inspection
  useEffect(() => {
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'PrintScreen' ||
        (e.ctrlKey && (e.key === 'p' || e.key === 's' || e.key === 'u' || e.key === 'i')) ||
        (e.ctrlKey && e.shiftKey && (e.key === 'I' || e.key === 'J' || e.key === 'C')) ||
        e.key === 'F12'
      ) {
        e.preventDefault();
      }
    };

    window.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('contextmenu', handleContextMenu);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Cloud Sync State
  const [lastSyncTime, setLastSyncTime] = useState<number | null>(() => getLastSyncTime());
  const [isSyncingCloud, setIsSyncingCloud] = useState<boolean>(false);
  const [isRestoringCloud, setIsRestoringCloud] = useState<boolean>(false);
  const [syncToast, setSyncToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [loginSuccessToast, setLoginSuccessToast] = useState<string | null>(null);

  // Manual Cloud Sync triggered by Admin
  const handleManualCloudSync = async () => {
    if (isSyncingCloud || isRestoringCloud) return;
    setIsSyncingCloud(true);
    try {
      const result = await performCloudSync(games, scores, allSubscribers);
      setGames(result.games);
      setScores(result.scores);
      if (result.subscribers && result.subscribers.length > 0) {
        setAllSubscribers(result.subscribers);
      }
      setLastSyncTime(result.timestamp);
      setSyncToast({ message: `☁️ Sauvegarde Cloud réussie : ${result.syncedGamesCount} jeux, ${result.syncedScoresCount} scores et ${result.syncedSubscribersCount || 0} abonnés synchronisés !`, type: 'success' });
      setTimeout(() => setSyncToast(null), 4000);
    } catch (e) {
      console.error("Manual cloud sync error:", e);
      setSyncToast({ message: '⚠️ Échec de la sauvegarde Cloud. Vérifiez la connexion.', type: 'error' });
      setTimeout(() => setSyncToast(null), 4000);
    } finally {
      setIsSyncingCloud(false);
    }
  };

  // Manual Cloud Restore triggered by Admin
  const handleManualCloudRestore = async () => {
    if (isRestoringCloud || isSyncingCloud) return;
    setIsRestoringCloud(true);
    try {
      const result = await restoreFromCloud();
      if (result.games && result.games.length > 0) {
        const sortedGames = [...result.games].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setGames(sortedGames);
        try {
          localStorage.setItem('gamecraft_games', JSON.stringify(sortedGames));
        } catch (e) {}
      }
      setScores(result.scores);
      if (result.subscribers && result.subscribers.length > 0) {
        setAllSubscribers(result.subscribers);
      }
      setLastSyncTime(result.timestamp);
      setSyncToast({
        message: `☁️ Restauration réussie : ${result.games.length} jeux, ${result.scores.length} scores et ${result.subscribers?.length || 0} abonnés restaurés depuis le Cloud !`,
        type: 'success'
      });
      setTimeout(() => setSyncToast(null), 4000);
    } catch (e) {
      console.error("Manual cloud restore error:", e);
      setSyncToast({ message: '⚠️ Échec de la restauration depuis le Cloud.', type: 'error' });
      setTimeout(() => setSyncToast(null), 4000);
    } finally {
      setIsRestoringCloud(false);
    }
  };

  // JSON Export for Admin
  const handleExportJson = () => {
    try {
      exportToJsonBackup(games, scores, allSubscribers);
      setSyncToast({ message: '📥 Sauvegarde JSON téléchargée avec succès (jeux, scores & abonnés) !', type: 'success' });
      setTimeout(() => setSyncToast(null), 4000);
    } catch (e: any) {
      setSyncToast({ message: `⚠️ Erreur d'exportation : ${e.message}`, type: 'error' });
      setTimeout(() => setSyncToast(null), 4000);
    }
  };

  const handleExportAllGamesJson = () => {
    try {
      const dataStr = JSON.stringify({ version: 2, exportedAt: Date.now(), games }, null, 2);
      const blob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tous-les-jeux-salon-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setSyncToast({ message: `📥 Export JSON de tous les jeux réussi (${games.length} jeux de tous types) !`, type: 'success' });
      setTimeout(() => setSyncToast(null), 4000);
    } catch (e: any) {
      setSyncToast({ message: `⚠️ Erreur d'export : ${e.message}`, type: 'error' });
      setTimeout(() => setSyncToast(null), 4000);
    }
  };

  const handleImportAllGamesJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const importedGames = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.games)
          ? parsed.games
          : parsed && typeof parsed === 'object' && (parsed.title || parsed.gameType || parsed.data)
            ? [parsed]
            : null;
      if (!importedGames || !Array.isArray(importedGames)) {
        alert("Format JSON invalide : le fichier doit contenir un tableau de jeux, un jeu unique ou une propriété 'games'.");
        return;
      }
      const mazeWarnings: string[] = [];
      const hasMazeImport = importedGames.some((g: any) => g && g.gameType === 'maze');
      const mazeValidator = hasMazeImport
        ? (await import('./utils/mazeEngine')).parseAndValidateMazeData
        : null;
      const normalizedImported = importedGames.map((g: any) => {
        if (g && g.gameType === 'maze' && mazeValidator) {
          const check = mazeValidator(g.data);
          if (check.status === 'invalid') {
            mazeWarnings.push(
              `Labyrinthe « ${g.title || g.id || 'Sans titre'} » incomplet : ${check.errors.join(' ')}`
            );
          } else if (check.status === 'adapted' && check.warnings.length > 0) {
            mazeWarnings.push(
              `Labyrinthe « ${g.title || g.id || 'Sans titre'} » adapté : ${check.warnings.join(' ')}`
            );
          }
        }
        return g;
      });

      const mergeResult = mergeImportedGamesNoDuplicates(gamesRef.current, normalizedImported);
      const changedGames = [...mergeResult.added, ...mergeResult.updated];

      if (changedGames.length > 0) {
        changedGames.forEach((g) => unmarkDeletedGameId(g.id, g.shortCode));
        setGames(mergeResult.merged);
        try {
          localStorage.setItem('gamecraft_games', JSON.stringify(mergeResult.merged));
        } catch (e) {}

        if (isFirebaseAuthed) {
          for (const g of changedGames) {
            if (g && g.id) {
              await setDoc(doc(db, 'games', g.id), g, { merge: true }).catch(() => {});
            }
          }
        }
        await Promise.allSettled(
          changedGames.map((g) =>
            fetch('/api/games', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(g),
            }).catch(() => {})
          )
        );
      }

      const parts: string[] = [];
      if (mergeResult.added.length > 0) {
        parts.push(`${mergeResult.added.length} nouveau(x) jeu(x) ajouté(s)`);
      }
      if (mergeResult.updated.length > 0) {
        parts.push(`${mergeResult.updated.length} jeu(x) mis à jour`);
      }
      if (mergeResult.totalDuplicatesAvoided > 0) {
        parts.push(`${mergeResult.totalDuplicatesAvoided} doublon(s) ignoré(s)`);
      }
      const conflictHint =
        mergeResult.titleConflicts.length > 0
          ? ` (déjà présent : « ${mergeResult.titleConflicts.slice(0, 2).join(' », « ')} »${mergeResult.titleConflicts.length > 2 ? '…' : ''})`
          : '';

      const summaryMessage =
        changedGames.length === 0 && mergeResult.totalDuplicatesAvoided > 0
          ? `ℹ️ Aucun jeu ajouté : ${mergeResult.totalDuplicatesAvoided} doublon(s) déjà présent(s) ignoré(s)${conflictHint}.`
          : changedGames.length === 0
            ? `ℹ️ Aucun jeu valide à importer dans ce fichier.`
            : `${mazeWarnings.length > 0 ? '⚠️' : '🎉'} ${parts.join(', ')}${conflictHint}${mazeWarnings.length > 0 ? `. ${mazeWarnings[0]}` : ' — aucun doublon créé !'}`;

      setSyncToast({
        message: summaryMessage,
        type: mazeWarnings.length > 0 ? 'error' : 'success',
      });
      setTimeout(() => setSyncToast(null), mazeWarnings.length > 0 || mergeResult.totalDuplicatesAvoided > 0 ? 7000 : 4000);
    } catch (err: any) {
      setSyncToast({ message: `⚠️ Erreur lors de l'import : ${err.message}`, type: 'error' });
      setTimeout(() => setSyncToast(null), 5000);
    }
  };

  const handleExportAllGameTemplatesJson = async () => {
    try {
      const { GAME_TEMPLATES_SPECIFICATION } = await import('./utils/gameTemplatesSpecification');
      const dataStr = JSON.stringify(GAME_TEMPLATES_SPECIFICATION, null, 2);
      const blob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `specification_${GAME_TEMPLATES_SPECIFICATION.totalModels}_modeles_jeux_sticky_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setSyncToast({ message: `📥 Fichier de spécification des ${GAME_TEMPLATES_SPECIFICATION.totalModels} modèles de jeux téléchargé avec succès !`, type: 'success' });
      setTimeout(() => setSyncToast(null), 4000);
    } catch (e: any) {
      setSyncToast({ message: `⚠️ Erreur d'export des modèles : ${e.message}`, type: 'error' });
      setTimeout(() => setSyncToast(null), 4000);
    }
  };

  // JSON Import for Admin
  const handleImportJson = async (file: File) => {
    try {
      const result = await importFromJsonFile(file);
      if (result.games && result.games.length > 0) {
        setGames(result.games);
      }
      if (result.scores && result.scores.length > 0) {
        setScores(result.scores);
      }
      if (result.subscribers && result.subscribers.length > 0) {
        setAllSubscribers(result.subscribers);
      }
      setLastSyncTime(Date.now());
      const dupSuffix =
        result.duplicatesRemoved && result.duplicatesRemoved > 0
          ? ` (${result.duplicatesRemoved} doublon(s) retiré(s))`
          : '';
      setSyncToast({
        message: `🎉 Importation réussie : ${result.gamesCount} jeux${dupSuffix}, ${result.scoresCount} scores et ${result.subscribersCount || 0} abonnés restaurés !`,
        type: 'success'
      });
      setTimeout(() => setSyncToast(null), 5000);
    } catch (e: any) {
      console.error("JSON import error:", e);
      setSyncToast({ message: `⚠️ Échec de l'importation JSON : ${e.message}`, type: 'error' });
      setTimeout(() => setSyncToast(null), 4500);
      throw e;
    }
  };

  // Scheduled local server backup (2 times per day: 12h & 00h) — never bulk-rewrites Firestore!
  useEffect(() => {
    const checkAndRunScheduledSync = async () => {
      const now = new Date();
      const { slotId } = getCurrentScheduledSlot(now);
      const lastSlot = localStorage.getItem(LAST_SYNC_SLOT_KEY);

      if (lastSlot !== slotId) {
        // Mark slot immediately before awaiting so concurrent ticks never re-trigger
        try { localStorage.setItem(LAST_SYNC_SLOT_KEY, slotId); } catch {}
        if (currentUserEmail && isAdminEmail(currentUserEmail)) {
          try {
            const cleanGames = games.filter(g => !isSampleGame(g) && !isGameDeleted(g));
            await fetch('/api/backup/save', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ games: cleanGames, scores, subscribers: allSubscribers })
            });
            const ts = Date.now();
            setLastSyncTime(ts);
            try { localStorage.setItem('gamecraft_last_cloud_sync', String(ts)); } catch {}
          } catch (e) {
            console.warn("[CloudSync] Erreur lors de la sauvegarde serveur planifiée :", e);
          }
        }
      }
    };

    checkAndRunScheduledSync();
    const interval = setInterval(checkAndRunScheduledSync, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [currentUserEmail]);

  const toggleFavorite = async (gameId: string) => {
    if (!currentUserEmail) return;
    const newFavorites = favorites.includes(gameId)
      ? favorites.filter(id => id !== gameId)
      : [...favorites, gameId];
    
    setFavorites(newFavorites);
    
    // Only sync to cloud if authenticated with Firebase
    if (isFirebaseAuthed && currentUserEmail) {
      try {
          await updateDoc(doc(db, 'subscribers', currentUserEmail.toLowerCase()), { favorites: newFavorites });
      } catch (e: any) {
          if (e.code === 'permission-denied') {
            handleFirestoreError(e, OperationType.UPDATE, `subscribers/${currentUserEmail.toLowerCase()}`);
          }
          console.error("Error updating favorites:", e);
      }
    }
  };

  const gamesRef = useRef<GameItem[]>(games);
  useEffect(() => {
    gamesRef.current = games;
  }, [games]);

  // Clean URL & legacy hash routing handler (zero "#" in address bar for SEO)
  useEffect(() => {
    const syncSeoCanonical = (resolvedRoute: ReturnType<typeof resolveAppRoute>) => {
      try {
        // Product pages manage their own canonical via shopSeo
        if (resolvedRoute.subApp === 'shop' && resolvedRoute.shopTab === 'product') return;
        const canonicalPath = getCanonicalPathForRoute(resolvedRoute);
        const normalizedPath = canonicalPath === '/accueil' ? '/' : canonicalPath;
        const canonicalUrl = `https://stickyandkawaii.eu${normalizedPath === '/' ? '/' : normalizedPath}`;
        let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
        if (!link) {
          link = document.createElement('link');
          link.rel = 'canonical';
          document.head.appendChild(link);
        }
        link.href = canonicalUrl;

        const ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
        if (ogUrl) ogUrl.content = canonicalUrl;
      } catch {}
    };

    const handleRouteChange = async () => {
      const hash = window.location.hash || '';
      const search = window.location.search || '';
      const pathname = window.location.pathname || '/';

      const resolved = resolveAppRoute();

      // Auto-upgrade legacy # URLs (bookmarks, old emails) into clean SEO pathnames
      if (hash && hash !== '#') {
        const cleanUpgrade = convertLegacyHashToCleanPath();
        if (cleanUpgrade) {
          try {
            window.history.replaceState(null, '', cleanUpgrade);
          } catch {}
        }
      }

      syncSeoCanonical(resolved);

      try {
        if (window.parent && window.parent !== window) {
          window.parent.postMessage({ type: 'sticky_route_sync', path: window.location.pathname }, '*');
        }
      } catch (e) {}

      // 0. Handle Bureau de Poste Virtuel URLs (#poste, #p=JANVIER, #poste/JANVIER)
      if (resolved.subApp === 'poste') {
        React.startTransition(() => {
          setSharedImageViewing(null);
          setPlayingGame(null);
          setActiveAdventDayNum(null);
          setSubApp('poste');
        });
        if (resolved.postCode) {
          const foundLocal = resolvePostInteractionSynchronously(resolved.postCode, postInteractionsRef.current);
          setActivePostInteraction(foundLocal);
          if (!foundLocal) {
            try {
              const res = await fetch('/api/post-interactions');
              if (res.ok) {
                const data = await res.json();
                if (data && Array.isArray(data.interactions)) {
                  const foundRemote = resolvePostInteractionSynchronously(resolved.postCode, data.interactions);
                  if (foundRemote) setActivePostInteraction(foundRemote);
                }
              }
            } catch (e) {}
          }
        } else {
          setActivePostInteraction(null);
        }
        return;
      }

      // 0b. Handle Calendrier de l'Avent URLs (#avent, #avent/1, /avent, ?avent)
      if (resolved.subApp === 'avent') {
        React.startTransition(() => {
          setSharedImageViewing(null);
          setPlayingGame(null);
          setActivePostInteraction(null);
          setActiveAdventDayNum(resolved.adventDay);
          setSubApp('avent');
        });
        return;
      }

      // 0c. Handle Mail Club presentation URLs (#mailclub, /mailclub, ?mailclub)
      if (resolved.subApp === 'mailclub') {
        React.startTransition(() => {
          setSharedImageViewing(null);
          setPlayingGame(null);
          setActivePostInteraction(null);
          setActiveAdventDayNum(null);
          setSubApp('mailclub');
        });
        return;
      }

      // 0d. Handle Storefront Home Page URLs (stickyandkawaii.eu/, www.stickyandkawaii.eu/, /accueil, #accueil)
      if (resolved.subApp === 'home' || resolved.subApp === 'home_draft') {
        React.startTransition(() => {
          setSharedImageViewing(null);
          setPlayingGame(null);
          setActivePostInteraction(null);
          setActiveAdventDayNum(null);
          setSubApp(resolved.subApp);
        });
        return;
      }

      // 0e. Handle Contactez-moi Page URLs (#contact, /contact, ?contact)
      if (resolved.subApp === 'contact') {
        React.startTransition(() => {
          setSharedImageViewing(null);
          setPlayingGame(null);
          setActivePostInteraction(null);
          setActiveAdventDayNum(null);
          setSubApp('contact');
        });
        return;
      }

      // 0e2. Handle Imported Blog URLs (#blog, #blog/:slug, /blog)
      if (resolved.subApp === 'blog') {
        React.startTransition(() => {
          setSharedImageViewing(null);
          setPlayingGame(null);
          setActivePostInteraction(null);
          setActiveAdventDayNum(null);
          setActiveBlogSlug(resolved.blogSlug || null);
          setSubApp('blog');
        });
        return;
      }

      // 0e3. Handle FAQ Page URLs (#faq, /faq)
      if (resolved.subApp === 'faq') {
        React.startTransition(() => {
          setSharedImageViewing(null);
          setPlayingGame(null);
          setActivePostInteraction(null);
          setActiveAdventDayNum(null);
          setSubApp('faq');
        });
        return;
      }

      // 0e4. Handle Plan de Valbrume URLs (/valbrume, /plan-valbrume, /plan-de-valbrume)
      if (resolved.subApp === 'valbrume') {
        React.startTransition(() => {
          setSharedImageViewing(null);
          setPlayingGame(null);
          setActivePostInteraction(null);
          setActiveAdventDayNum(null);
          setSubApp('valbrume');
        });
        return;
      }

      if (
        resolved.subApp === 'legal' ||
        resolved.subApp === 'retraction' ||
        resolved.subApp === 'tracking' ||
        resolved.subApp === 'newsletter' ||
        resolved.subApp === 'account'
      ) {
        React.startTransition(() => {
          setSharedImageViewing(null);
          setPlayingGame(null);
          setActivePostInteraction(null);
          setActiveAdventDayNum(null);
          if (resolved.legalSlug) setActiveLegalSlug(resolved.legalSlug);
          setSubApp(resolved.subApp);
        });
        return;
      }

      // 0f. Handle Integrated E-Commerce Shop & Admin BV URLs (#boutique, #panier, #commande, #bv)
      if (resolved.subApp === 'shop') {
        React.startTransition(() => {
          setSharedImageViewing(null);
          setPlayingGame(null);
          setActivePostInteraction(null);
          setActiveAdventDayNum(null);
          setShopTab(resolved.shopTab || 'all');
          setSelectedShopProductSlug(resolved.productSlug || null);
          setSubApp('shop');
        });
        return;
      }

      React.startTransition(() => {
        setSubApp('games');
        setActivePostInteraction(null);
        setActiveAdventDayNum(null);
      });

      // 1. Handle Shortened Image URL
      if (resolved.isImageHash) {
        const pathMatch = pathname.match(/^\/img\/([^/?#]+)/i);
        const shortId =
          (pathMatch ? decodeURIComponent(pathMatch[1]) : '') ||
          hash.replace('#i=', '').replace('#img=', '').replace('#i_', '') ||
          new URLSearchParams(search).get('i') ||
          '';
        if (shortId) {
          try {
            const savedImgs = localStorage.getItem('sticky_uploaded_images');
            if (savedImgs) {
              const parsed = JSON.parse(savedImgs);
              const foundImg = parsed.find((i: UploadedImage) => i.shortId === shortId || i.id === shortId);
              if (foundImg) {
                setSharedImageViewing(foundImg);
                setPlayingGame(null);
              } else {
                setSharedImageViewing(null);
              }
            }
          } catch (e) {
            console.error(e);
          }
        }
        return; // Important: Don't fall through to game processing!
      } else {
        setSharedImageViewing(null);
      }

      // 2. Handle Game Direct URL
      const urlCode = resolved.gameCode;
      if (urlCode) {
        // Optimistic local resolve (strict — never fabricate a demo sliding puzzle)
        const found = resolveGameSynchronously(urlCode.code, urlCode.payload, gamesRef.current, false);
        if (found) {
          setResolvingGameCode(null);
          if (currentUserEmail) {
            unlockGameForUser(currentUserEmail, found.id);
          }
          setPlayingGame(found);
        } else {
          setResolvingGameCode(urlCode.code);
        }

        // ASYNC CLOUD & SERVER FETCH TO ENSURE WE HAVE THE REAL, LATEST VERSION
        const code = urlCode.code;
        try {
          let latestGame: GameItem | null = null;
          const directId = code.startsWith('game-') ? code : `game-${code}`;

          // 1. Try Firestore by canonical doc ID
          const docSnap = await getDoc(doc(db, 'games', directId)).catch(() => null);
          if (docSnap && docSnap.exists()) {
            latestGame = { id: docSnap.id, ...deserializeFromFirestore(docSnap.data()) } as GameItem;
          }
          // 2. Try Firestore by raw code as doc ID
          if (!latestGame && directId !== code) {
            const rawSnap = await getDoc(doc(db, 'games', code)).catch(() => null);
            if (rawSnap && rawSnap.exists()) {
              latestGame = { id: rawSnap.id, ...deserializeFromFirestore(rawSnap.data()) } as GameItem;
            }
          }
          // 3. Try Firestore by shortCode (exact and uppercase)
          if (!latestGame) {
            const q = query(collection(db, 'games'), where('shortCode', '==', code));
            const querySnap = await getDocs(q).catch(() => null);
            if (querySnap && !querySnap.empty) {
              const d = querySnap.docs[0];
              latestGame = { id: d.id, ...deserializeFromFirestore(d.data()) } as GameItem;
            } else if (code.toUpperCase() !== code) {
              const qUp = query(collection(db, 'games'), where('shortCode', '==', code.toUpperCase()));
              const querySnapUp = await getDocs(qUp).catch(() => null);
              if (querySnapUp && !querySnapUp.empty) {
                const d = querySnapUp.docs[0];
                latestGame = { id: d.id, ...deserializeFromFirestore(d.data()) } as GameItem;
              }
            }
          }
          // 4. Fallback to server API /api/games/:codeOrId
          if (!latestGame) {
            try {
              const res = await fetch(`/api/games/${encodeURIComponent(code)}`);
              if (res.ok) {
                const json = await res.json();
                if (json?.success && json.game) {
                  latestGame = json.game as GameItem;
                }
              }
            } catch {}
          }

          if (latestGame) {
            unmarkDeletedGameId(latestGame.id, latestGame.shortCode);
            const localTime = found ? (found.updatedAt || found.createdAt || 0) : 0;
            const cloudTime = latestGame.updatedAt || latestGame.createdAt || 0;
            const localHasEmptyData = !found?.data || Object.keys(found.data).length === 0;

            if (!found || localHasEmptyData || cloudTime >= localTime) {
              if (currentUserEmail) {
                unlockGameForUser(currentUserEmail, latestGame.id);
              }
              setPlayingGame(latestGame);

              // Also update the local games array silently so it persists
              setGames(prev => {
                const updated = [...prev];
                const idx = updated.findIndex(g => g.id === latestGame!.id);
                if (idx >= 0) {
                  updated[idx] = latestGame!;
                } else {
                  updated.unshift(latestGame!);
                }
                return updated;
              });
            }
          } else if (!found) {
            if (code !== '178868' && code !== 'game-178868') {
              setPlayingGame(null);
            }
          }
        } catch (err: any) {
          if (err?.message?.includes('offline') || err?.code === 'unavailable') {
            console.warn("Cloud sync unavailable (offline). Using local data.");
          } else {
            console.error("Error fetching latest game from cloud:", err);
          }
        } finally {
          setResolvingGameCode((curr) => (curr === code ? null : curr));
        }
      } else {
        setResolvingGameCode(null);
        setPlayingGame(null);
      }
    };

    handleRouteChange();
    window.addEventListener('hashchange', handleRouteChange);
    window.addEventListener('popstate', handleRouteChange);
    window.addEventListener(ROUTE_CHANGED_EVENT, handleRouteChange);
    return () => {
      window.removeEventListener('hashchange', handleRouteChange);
      window.removeEventListener('popstate', handleRouteChange);
      window.removeEventListener(ROUTE_CHANGED_EVENT, handleRouteChange);
    };
  }, [currentUserEmail]);

  const triggerImmediateCloudSync = async (
    targetGames: GameItem[],
    deletedGameId?: string
  ) => {
    const cleanGames = targetGames
      .filter(g => !isSampleGame(g) && !isGameDeleted(g))
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    // 1. If a game was deleted, notify server & Firestore single-doc delete (never bulk-rewrite all games/scores/subscribers!)
    if (deletedGameId) {
      try {
        await fetch(`/api/games/${encodeURIComponent(deletedGameId)}`, { method: 'DELETE' });
      } catch (e) {}
      if (isFirebaseAuthed && currentUserEmail && isAdminEmail(currentUserEmail)) {
        try {
          await deleteDoc(doc(db, 'games', deletedGameId));
        } catch (e) {}
      }
    }

    // 2. Direct local server backup (0 Firestore quota cost; individual game doc was already written by handleSaveOrUpdateGame)
    try {
      await fetch('/api/backup/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          games: cleanGames,
          scores,
          subscribers: allSubscribers
        })
      });
    } catch (e) {
      console.warn("Immediate server save error:", e);
    }

    const nowTs = Date.now();
    setLastSyncTime(nowTs);
    try { localStorage.setItem('gamecraft_last_cloud_sync', String(nowTs)); } catch {}
    setSyncToast({
      message: '☁️ Jeu sauvegardé dans le Cloud !',
      type: 'success'
    });
    setTimeout(() => setSyncToast(null), 2600);
  };

  const handleSaveOrUpdateGame = async (savedGame: GameItem) => {
    unmarkDeletedGameId(savedGame.id, savedGame.shortCode);
    const baseGame: GameItem = {
      ...savedGame,
      createdAt: savedGame.createdAt || Date.now(),
      updatedAt: Date.now()
    } as any;
    const slimmed = await deepCompressEmbeddedImages(baseGame, {
      maxDimension: 800,
      quality: 0.72,
    }).catch(() => ({ data: baseGame, changed: false, savedBytes: 0, compressedCount: 0 }));
    const gameWithTimestamp: GameItem = slimmed.data;

    const matchedExisting = gamesRef.current.find((g) => isSameGameIdentity(g, gameWithTimestamp));
    const canonicalGameToSave: GameItem = matchedExisting
      ? {
          ...gameWithTimestamp,
          id: matchedExisting.id,
          createdAt: matchedExisting.createdAt || gameWithTimestamp.createdAt,
        }
      : gameWithTimestamp;

    let updatedSortedList: GameItem[] = [];
    setGames(prev => {
      const existingIdx = prev.findIndex(g => isSameGameIdentity(g, canonicalGameToSave));
      let updatedList: GameItem[];
      if (existingIdx >= 0) {
        const canonicalExisting = prev[existingIdx];
        const mergedGame = {
          ...canonicalGameToSave,
          id: canonicalExisting.id,
          createdAt: canonicalExisting.createdAt || canonicalGameToSave.createdAt,
        };
        updatedList = prev.map((g, idx) => (idx === existingIdx ? mergedGame : g));
      } else {
        updatedList = [canonicalGameToSave, ...prev];
      }
      const sorted = updatedList.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      updatedSortedList = sorted;
      try {
        localStorage.setItem('gamecraft_games', JSON.stringify(sorted));
      } catch (e) {}
      return sorted;
    });

    setEditingGame(null);
    setActiveTab('games');

    // Immediate single-doc sync to Firestore if Admin AND Authenticated
    if (isFirebaseAuthed && currentUserEmail && isAdminEmail(currentUserEmail)) {
      try {
        await setDoc(doc(db, 'games', canonicalGameToSave.id), canonicalGameToSave);
      } catch (e: any) {
        handleFirestoreError(e, OperationType.UPDATE, `games/${canonicalGameToSave.id}`);
        console.warn("Could not save game to Firestore:", e);
      }
    }

    // Direct sync to local server API
    try {
      await fetch('/api/games', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(canonicalGameToSave)
      });
    } catch (e) {
      console.warn("Could not sync game to server:", e);
    }

    // Update local server backup without bulk-rewriting Firestore
    triggerImmediateCloudSync(updatedSortedList.length > 0 ? updatedSortedList : [canonicalGameToSave, ...games]);
  };

  // ==========================================
  // ADVENTURES HANDLERS (CRUD, IMPORT, PLAYER PROGRESS)
  // ==========================================
  const handleSaveAdventure = async (savedAdventure: AdventureItem) => {
    const now = Date.now();
    const withTimestamps: AdventureItem = {
      ...savedAdventure,
      createdAt: savedAdventure.createdAt || now,
      updatedAt: now,
    };

    // Ensure every game referenced in this adventure is strictly marked 'adventure_only'
    // so adventure games only appear inside the adventure and never in "Tous les jeux".
    const stepGameIds = collectAdventureGameIdSet([withTimestamps]);
    const gamesToUpdate: GameItem[] = [];
    if (stepGameIds.size > 0) {
      const nextGames = gamesRef.current.map((g) => {
        if (isGameInAdventureSet(g, stepGameIds) && g.visibility !== 'adventure_only') {
          const updatedGame: GameItem = {
            ...g,
            visibility: 'adventure_only',
            updatedAt: now,
          };
          gamesToUpdate.push(updatedGame);
          return updatedGame;
        }
        return g;
      });
      if (gamesToUpdate.length > 0) {
        setGames(nextGames);
        try {
          localStorage.setItem('gamecraft_games', JSON.stringify(nextGames));
        } catch (e) {}
        if (isFirebaseAuthed && currentUserEmail && isAdminEmail(currentUserEmail)) {
          await Promise.allSettled(
            gamesToUpdate.map(async (g) => {
              try {
                await setDoc(doc(db, 'games', g.id), g);
              } catch (e) {
                console.warn('Could not update adventure_only visibility in Firestore:', g.id, e);
              }
            })
          );
        }
        await Promise.allSettled(
          gamesToUpdate.map(async (g) => {
            try {
              await fetch('/api/games', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(g),
              });
            } catch {}
          })
        );
        triggerImmediateCloudSync(nextGames);
      }
    }

    setAdventures((prev) => {
      const exists = prev.some((a) => a.id === withTimestamps.id);
      const next = exists
        ? prev.map((a) => (a.id === withTimestamps.id ? withTimestamps : a))
        : [withTimestamps, ...prev];
      const sorted = next.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      saveAdventuresToStorage(sorted);
      return sorted;
    });
    if (isFirebaseAuthed && currentUserEmail && isAdminEmail(currentUserEmail)) {
      try {
        await saveAdventureToFirestore(withTimestamps);
      } catch (e) {
        console.warn('Could not save adventure to Firestore:', e);
      }
    }
    setSyncToast({
      message: `🗺️ Aventure « ${withTimestamps.title} » enregistrée !`,
      type: 'success',
    });
    setTimeout(() => setSyncToast(null), 3200);
  };

  const handleDeleteAdventure = async (adventureId: string) => {
    setAdventures((prev) => {
      const next = prev.filter((a) => a.id !== adventureId);
      saveAdventuresToStorage(next);
      return next;
    });
    if (viewingAdventurePortalId === adventureId) setViewingAdventurePortalId(null);
    if (activeAdventureId === adventureId) {
      setActiveAdventureId(null);
      setActiveAdventureStepId(null);
    }
    if (isFirebaseAuthed && currentUserEmail && isAdminEmail(currentUserEmail)) {
      try {
        await deleteAdventureFromFirestore(adventureId);
      } catch (e) {
        console.warn('Could not delete adventure from Firestore:', e);
      }
    }
  };

  const handleImportAdventureBundle = async (
    importedAdventure: AdventureItem,
    embeddedGames: GameItem[]
  ) => {
    const now = Date.now();
    const stampedGames = embeddedGames.map((g, idx) => {
      // Explicitly unmark any previously-deleted ID/shortCode so re-imports are NEVER filtered out
      unmarkDeletedGameId(g.id, g.shortCode);
      return {
        ...g,
        isDraft: g.isDraft ?? false,
        visibility: 'adventure_only',
        createdAt: g.createdAt || now - idx,
        updatedAt: now,
      } as GameItem;
    });

    // Also unmark every step.gameId referenced by the adventure
    (importedAdventure.steps || []).forEach((s) => {
      if (s.gameId) unmarkDeletedGameId(s.gameId);
    });

    // Compute deterministic merged games list synchronously from gamesRef so immediate cloud sync has all games
    const mergedMap = new Map<string, GameItem>();
    gamesRef.current.forEach((g) => mergedMap.set(g.id, g));
    stampedGames.forEach((g) => mergedMap.set(g.id, g));
    const nextGamesList = Array.from(mergedMap.values()).sort(
      (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
    );

    setGames(nextGamesList);
    try {
      localStorage.setItem('gamecraft_games', JSON.stringify(nextGamesList));
    } catch (e) {}

    // Save every embedded game (including adventure_only) to Firestore & local server
    if (isFirebaseAuthed && currentUserEmail && isAdminEmail(currentUserEmail)) {
      await Promise.allSettled(
        stampedGames.map(async (g) => {
          try {
            await setDoc(doc(db, 'games', g.id), g);
          } catch (e) {
            console.warn('Could not save imported adventure game to Firestore:', g.id, e);
          }
        })
      );
    }
    await Promise.allSettled(
      stampedGames.map(async (g) => {
        try {
          await fetch('/api/games', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(g),
          });
        } catch (e) {}
      })
    );

    await handleSaveAdventure(importedAdventure);
    if (nextGamesList.length > 0) {
      triggerImmediateCloudSync(nextGamesList);
    }
  };

  const handleOpenAdventure = (adventureOrId: AdventureItem | string) => {
    const id = typeof adventureOrId === 'string' ? adventureOrId : adventureOrId.id;
    setPlayingGame(null);
    setActiveAdventureId(id);
    setActiveAdventureStepId(null);
    setViewingAdventurePortalId(id);
    try {
      sessionStorage.setItem('sticky_viewing_adventure_id', id);
      sessionStorage.removeItem('sticky_active_adventure_ctx');
    } catch {}
    navigateToPath(getGamesSalonPath(), { silent: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePlayAdventureStep = (
    adventure: AdventureItem,
    step: AdventureStep,
    game: GameItem
  ) => {
    setViewingAdventurePortalId(null);
    setActiveAdventureId(adventure.id);
    setActiveAdventureStepId(step.id);
    setPlayingGame(game);
    try {
      sessionStorage.setItem(
        'sticky_active_adventure_ctx',
        JSON.stringify({ adventureId: adventure.id, stepId: step.id, gameId: game.id })
      );
      sessionStorage.setItem('sticky_viewing_adventure_id', adventure.id);
    } catch {}
    navigateToPath(`/jeu/${encodeURIComponent(game.shortCode || game.id.replace(/^game-/, ''))}`, {
      silent: true,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateToGame = (
    targetGame: GameItem,
    adventureCtx?: { adventureId: string; stepId?: string }
  ) => {
    if (adventureCtx) {
      setActiveAdventureId(adventureCtx.adventureId);
      setActiveAdventureStepId(adventureCtx.stepId || null);
      try {
        sessionStorage.setItem(
          'sticky_active_adventure_ctx',
          JSON.stringify({
            adventureId: adventureCtx.adventureId,
            stepId: adventureCtx.stepId || null,
            gameId: targetGame.id,
          })
        );
      } catch {}
    } else {
      setActiveAdventureId(null);
      setActiveAdventureStepId(null);
      try {
        sessionStorage.removeItem('sticky_active_adventure_ctx');
      } catch {}
    }
    setViewingAdventurePortalId(null);
    setPlayingGame(targetGame);
    navigateToPath(
      `/jeu/${encodeURIComponent(targetGame.shortCode || targetGame.id.replace(/^game-/, ''))}`,
      { silent: true }
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTouchAdventurePlay = (
    adventureId: string,
    stepId: string | undefined,
    deltaSeconds: number
  ) => {
    const adv = adventures.find((a) => a.id === adventureId);
    if (!adv) return;
    setAdventureProgressMap((prev) => {
      const nextMap = touchAdventurePlayProgressInMap(
        prev,
        adv,
        stepId,
        deltaSeconds,
        currentUserEmail
      );
      if (currentUserEmail && currentUserEmail.includes('@')) {
        pushAdventureProgressToFirestore(currentUserEmail, nextMap).catch(() => {});
      }
      return nextMap;
    });
  };

  const handleAdventureStepCompleted = (
    adventureId: string,
    stepId: string,
    gameId: string,
    chosenBranchId?: string,
    reachedEndingId?: string
  ) => {
    const adv = adventures.find((a) => a.id === adventureId);
    if (!adv) return;
    setAdventureProgressMap((prev) => {
      const nextMap = markAdventureStepCompletedInMap(prev, adv, stepId, gameId, {
        chosenBranchId,
        reachedEndingId,
        ownerKey: currentUserEmail,
      });
      if (currentUserEmail && currentUserEmail.includes('@')) {
        pushAdventureProgressToFirestore(currentUserEmail, nextMap).catch(() => {});
      }
      return nextMap;
    });
  };

  const handleUnlockAdventureStepPassword = (
    adventureId: string,
    stepId: string,
    password: string
  ): boolean => {
    const adv = adventures.find((a) => a.id === adventureId);
    if (!adv) return false;
    let isSuccess = false;
    setAdventureProgressMap((prev) => {
      const res = unlockStepPasswordInMap(prev, adv, stepId, password, currentUserEmail);
      isSuccess = res.success;
      if (res.success && currentUserEmail && currentUserEmail.includes('@')) {
        pushAdventureProgressToFirestore(currentUserEmail, res.nextMap).catch(() => {});
      }
      return res.nextMap;
    });
    return isSuccess;
  };

  const handleResetAdventureProgress = async (adventureId: string) => {
    const adv = adventures.find((a) => a.id === adventureId);
    try {
      sessionStorage.removeItem('sticky_active_adventure_ctx');
      sessionStorage.removeItem('sticky_direct_next_step_game_id');
    } catch {}
    if (activeAdventureId === adventureId) {
      setActiveAdventureStepId(null);
    }
    const deleteSavesPromise = deleteAllAdventureStepSaves(
      currentUserEmail,
      adventureId,
      adv?.steps
    );
    setAdventureProgressMap((prev) =>
      resetAdventureProgressInMap(prev, adventureId, currentUserEmail)
    );
    await deleteSavesPromise;
    if (currentUserEmail && currentUserEmail.includes('@')) {
      await deleteAdventureProgressInFirestore(currentUserEmail, adventureId);
    }
  };

  const handleEditGame = (game: GameItem) => {
    setEditingGame(game);
    setPlayingGame(null);
    setViewingAdventurePortalId(null);
    navigateToPath(getGamesSalonPath(), { silent: true });
    setActiveTab('create');
    window.scrollTo({ top: 0, behavior: 'instant' as any });
  };

  const handleDeleteGame = async (gameId: string) => {
    addDeletedGameId(gameId);
    const deletedShortCode = gameId.replace('game-', '');

    let remainingGames: GameItem[] = [];
    setGames(prev => {
      const updated = prev.filter(g => g.id !== gameId && g.shortCode !== deletedShortCode && g.id !== `game-${deletedShortCode}`);
      remainingGames = updated.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      try {
        localStorage.setItem('gamecraft_games', JSON.stringify(remainingGames));
      } catch (e) {}
      return remainingGames;
    });

    setScores(prev => {
      const updated = prev.filter(s => s.gameId !== gameId && s.gameId !== deletedShortCode && s.gameId !== `game-${deletedShortCode}`);
      try {
        localStorage.setItem('gamecraft_scores', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });

    // Immediate delete in Firestore if Admin AND Authenticated
    if (isFirebaseAuthed && currentUserEmail && isAdminEmail(currentUserEmail)) {
      try {
        await deleteDoc(doc(db, 'games', gameId));
        await deleteDoc(doc(db, 'games', deletedShortCode)).catch(() => {});
      } catch (e: any) {
        handleFirestoreError(e, OperationType.DELETE, `games/${gameId}`);
        console.warn("Could not delete game from Firestore:", e);
      }
    }

    // Direct delete on server API
    try {
      await fetch(`/api/games/${encodeURIComponent(gameId)}`, { method: 'DELETE' });
    } catch (e) {
      console.warn("Could not delete game on server:", e);
    }

    // Trigger immediate cloud sync on deletion
    triggerImmediateCloudSync(remainingGames, gameId);
  };

  const handleToggleDraft = async (gameToToggle: GameItem) => {
    const newDraftStatus = !gameToToggle.isDraft;
    const updatedGame = { ...gameToToggle, isDraft: newDraftStatus, updatedAt: Date.now() };
    const updatedGames = games.map(g => 
      g.id === gameToToggle.id ? updatedGame : g
    ).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    setGames(updatedGames);
    try {
      localStorage.setItem('gamecraft_games', JSON.stringify(updatedGames));
    } catch (e) {}

    // Direct sync to local server API
    try {
      await fetch('/api/games', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedGame)
      });
    } catch (e) {
      console.warn("Could not save game to server API:", e);
    }

    // Update in Firestore if Admin AND Authenticated
    if (isFirebaseAuthed && currentUserEmail && isAdminEmail(currentUserEmail)) {
      try {
        await setDoc(doc(db, 'games', gameToToggle.id), updatedGame, { merge: true });
      } catch (e) {
        console.warn("Could not update draft status in Firestore:", e);
      }
    }

    // Immediate Cloud Sync
    triggerImmediateCloudSync(updatedGames);
  };

  const handleToggleClubAccess = async (gameToToggle: GameItem) => {
    const isCurrentlyClub = Boolean(gameToToggle.isClubGame || gameToToggle.accessType === 'members');
    const updatedGame: GameItem = { 
      ...gameToToggle, 
      isClubGame: !isCurrentlyClub,
      accessType: gameToToggle.accessType === 'members' ? 'public' : (gameToToggle.accessType || 'public'),
      updatedAt: Date.now() 
    };
    const updatedGames = games.map(g => 
      g.id === gameToToggle.id ? updatedGame : g
    ).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    setGames(updatedGames);
    if (playingGame && playingGame.id === gameToToggle.id) {
      setPlayingGame(updatedGame);
    }
    try {
      localStorage.setItem('gamecraft_games', JSON.stringify(updatedGames));
    } catch (e) {}

    try {
      await fetch('/api/games', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedGame)
      });
    } catch (e) {
      console.warn("Could not save game to server API:", e);
    }

    if (isFirebaseAuthed && currentUserEmail && isAdminEmail(currentUserEmail)) {
      try {
        await setDoc(doc(db, 'games', gameToToggle.id), updatedGame, { merge: true });
      } catch (e) {
        console.warn("Could not update access type in Firestore:", e);
      }
    }

    // Immediate Cloud Sync
    triggerImmediateCloudSync(updatedGames);
  };

  const handleToggleAccessType = async (gameToToggle: GameItem) => {
    const isPublic = gameToToggle.accessType === 'public' || (!gameToToggle.accessType && !gameToToggle.isClubGame);
    const newAccess: 'public' | 'subscribers' = isPublic ? 'subscribers' : 'public';
    const updatedGame: GameItem = { 
      ...gameToToggle, 
      accessType: newAccess, 
      updatedAt: Date.now() 
    };
    const updatedGames = games.map(g => 
      g.id === gameToToggle.id ? updatedGame : g
    ).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    setGames(updatedGames);
    if (playingGame && playingGame.id === gameToToggle.id) {
      setPlayingGame(updatedGame);
    }
    try {
      localStorage.setItem('gamecraft_games', JSON.stringify(updatedGames));
    } catch (e) {}

    try {
      await fetch('/api/games', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedGame)
      });
    } catch (e) {
      console.warn("Could not save game to server API:", e);
    }

    if (isFirebaseAuthed && currentUserEmail && isAdminEmail(currentUserEmail)) {
      try {
        await setDoc(doc(db, 'games', gameToToggle.id), updatedGame, { merge: true });
      } catch (e) {
        console.warn("Could not update access type in Firestore:", e);
      }
    }

    // Immediate Cloud Sync
    triggerImmediateCloudSync(updatedGames);
  };

  const handleBulkDraft = async () => {
    if (!confirm("Veux-tu vraiment passer tous les jeux actuels en BROUILLON (sauf 'Gazette Septembre 2026') ?")) return;
    
    try {
      const updatedGames = games.map(game => {
        const isGazette = 
          game.id === 'game-178868' || 
          game.shortCode === '178868' || 
          game.title.toLowerCase().trim() === "gazette septembre 2026" ||
          game.title.toLowerCase().trim() === "gazette septembre 2025" ||
          game.title.toLowerCase().includes("gazette septembre");

        if (isGazette) {
          return {
            ...game,
            title: "Gazette Septembre 2026",
            description: "Édition spéciale de la Gazette de Septembre 2026 ! Reconstitue le puzzle coulissant interactif en déplaçant les pièces.",
            isDraft: false,
            updatedAt: Date.now()
          };
        }
        return { ...game, isDraft: true, updatedAt: Date.now() };
      }).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

      // Update in local state & localStorage
      setGames(updatedGames);
      try {
        localStorage.setItem('gamecraft_games', JSON.stringify(updatedGames));
      } catch (e) {}

      // Update in Firestore if Admin AND Authenticated
      if (isFirebaseAuthed && currentUserEmail && isAdminEmail(currentUserEmail)) {
        const promises = updatedGames.map(async (game) => {
          try {
            await setDoc(doc(db, 'games', game.id), { 
              isDraft: game.isDraft, 
              title: game.title, 
              description: game.description,
              updatedAt: game.updatedAt 
            }, { merge: true });
          } catch (e) {}
        });
        await Promise.all(promises);
      }

      // Immediate Cloud Sync
      triggerImmediateCloudSync(updatedGames);

      alert("Opération terminée avec succès ! Tous les jeux sont désormais en brouillon, sauf 'Gazette Septembre 2026'.");
    } catch (err: any) {
      alert("Erreur lors de l'opération : " + err.message);
    }
  };

  const handleGameComplete = (score: number, maxScore: number, timeSpent: number, moves?: number) => {
    if (!playingGame) return;

    const isGuest = !currentUserEmail;
    const isSub = isUserSubscriber(currentUserEmail);
    const resolvedPlayerName = currentUserEmail 
      ? currentUserEmail 
      : (userFirstName ? `Invité (${userFirstName})` : 'Invité');

    const newScoreRecord: PlayerScore = {
      id: 'score-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
      gameId: playingGame.id,
      playerName: resolvedPlayerName,
      score,
      maxScore,
      timeSpentSeconds: timeSpent,
      completedAt: Date.now(),
      moves,
      isGuest,
      isSubscriber: isSub
    };

    setScores(prev => {
      const updated = [newScoreRecord, ...prev];
      try {
        localStorage.setItem('gamecraft_scores', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });

    // Send score immediately to server for persistence
    try {
      fetch('/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ score: newScoreRecord })
      }).catch(() => {});
    } catch (e) {}

    const updatedGame = {
      ...playingGame,
      stats: {
        ...playingGame.stats,
        playsCount: (playingGame.stats?.playsCount || 0) + 1,
        completionsCount: (playingGame.stats?.completionsCount || 0) + 1
      },
      updatedAt: Date.now()
    };

    setGames(prev => {
      const updated = prev.map(g => g.id === playingGame.id ? updatedGame : g);
      try {
        localStorage.setItem('gamecraft_games', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
  };

  // ==========================================
  // BUREAU DE POSTE VIRTUEL HANDLERS & VIEW 0
  // ==========================================
  const handleSavePostInteraction = async (saved: PostInteraction) => {
    const baseWithTs: PostInteraction = {
      ...saved,
      createdAt: saved.createdAt || Date.now(),
      updatedAt: Date.now(),
    };
    const slimmed = await deepCompressEmbeddedImages(baseWithTs, {
      maxDimension: 820,
      quality: 0.74,
    }).catch(() => ({ data: baseWithTs, changed: false, savedBytes: 0, compressedCount: 0 }));
    const withTs = slimmed.data;

    setPostInteractions((prev) => {
      const exists = prev.some((i) => i.id === withTs.id);
      const next = exists
        ? prev.map((i) => (i.id === withTs.id ? withTs : i))
        : [withTs, ...prev];
      const sorted = next.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      try {
        localStorage.setItem('mailclub_post_interactions', JSON.stringify(sorted));
      } catch (e) {}
      return sorted;
    });

    if (activePostInteraction?.id === withTs.id) {
      setActivePostInteraction(withTs);
    }

    try {
      await fetch('/api/post-interactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ interaction: withTs }),
      });
    } catch (e) {}

    if (isFirebaseAuthed && currentUserEmail && isAdminEmail(currentUserEmail)) {
      try {
        await setDoc(doc(db, 'post_interactions', withTs.id), withTs);
      } catch (e) {
        console.warn('Firestore post_interaction save error:', e);
      }
    }
  };

  // Migrate legacy /api/reward-files/ attachments only when Admin visits Bureau de Poste (zero full-collection Firestore scans)
  const migratedRewardIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (subApp !== 'poste') return;
    if (!isFirebaseAuthed || !currentUserEmail || !isAdminEmail(currentUserEmail)) return;
    let cancelled = false;

    const migrateLegacyRewardFiles = async () => {
      for (const interaction of postInteractions) {
        if (cancelled) return;
        const rp = interaction.resultPage;
        if (
          rp?.rewardFileUrl &&
          rp.rewardFileUrl.startsWith('/api/reward-files/') &&
          !rp.rewardFileId &&
          !migratedRewardIdsRef.current.has(interaction.id)
        ) {
          migratedRewardIdsRef.current.add(interaction.id);
          try {
            const res = await fetch(rp.rewardFileUrl, { credentials: 'include' });
            if (!res.ok) continue;
            const contentType = res.headers.get('content-type');
            const buf = await res.arrayBuffer();
            const bytes = new Uint8Array(buf);
            const fileName = rp.rewardFileName || 'recompense-mail-club';
            if (isUnexpectedHtmlResponse(bytes, contentType, fileName)) continue;

            const mimeType = inferMimeType(fileName, contentType || undefined);
            const base64 = arrayBufferToBase64(buf);
            const fileId = await saveRewardFileToFirestore(
              fileName,
              mimeType,
              base64,
              buf.byteLength
            );
            if (!cancelled && fileId) {
              await handleSavePostInteraction({
                ...interaction,
                resultPage: {
                  ...rp,
                  rewardFileId: fileId,
                  rewardFileMimeType: mimeType,
                },
              });
            }
          } catch (e) {
            console.warn('Reward file cloud backup deferred:', e);
          }
        }
      }
    };

    migrateLegacyRewardFiles();
    return () => {
      cancelled = true;
    };
  }, [subApp, isFirebaseAuthed, currentUserEmail, postInteractions]);

  const handleDeletePostInteraction = async (id: string) => {
    const target = postInteractions.find((i) => i.id === id);
    addDeletedPostIds(target?.shortCode ? [id, target.shortCode] : [id]);

    setPostInteractions((prev) => {
      const next = prev.filter((i) => i.id !== id);
      try {
        localStorage.setItem('mailclub_post_interactions', JSON.stringify(next));
      } catch (e) {}
      return next;
    });

    if (activePostInteraction?.id === id) {
      setActivePostInteraction(null);
      navigateToPath('/poste', { silent: true });
    }

    try {
      await fetch(`/api/post-interactions/${encodeURIComponent(id)}`, { method: 'DELETE' });
    } catch (e) {}

    if (isFirebaseAuthed && currentUserEmail && isAdminEmail(currentUserEmail)) {
      try {
        await deleteDoc(doc(db, 'post_interactions', id));
      } catch (e) {}
    }
  };

  const handleTogglePostDraft = async (interaction: PostInteraction) => {
    await handleSavePostInteraction({
      ...interaction,
      isDraft: !interaction.isDraft,
      updatedAt: Date.now(),
    });
  };

  const handleRecordPostUnlock = async (interaction: PostInteraction, enteredCode: string) => {
    const logRecord: PostInteractionLog = {
      id: `plog-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      interactionId: interaction.id,
      interactionTitle: interaction.title,
      visitorEmail: currentUserEmail || (userFirstName ? `Invité (${userFirstName})` : 'Visiteur anonyme'),
      enteredCode: enteredCode || '',
      completedAt: Date.now(),
    };

    setPostLogs((prev) => {
      const next = [logRecord, ...prev];
      try {
        localStorage.setItem('mailclub_post_logs', JSON.stringify(next));
      } catch (e) {}
      return next;
    });

    setPostInteractions((prev) => {
      const next = prev.map((item) =>
        item.id === interaction.id
          ? {
              ...item,
              stats: {
                visitsCount: item.stats?.visitsCount || 0,
                unlocksCount: (item.stats?.unlocksCount || 0) + 1,
              },
            }
          : item
      );
      try {
        localStorage.setItem('mailclub_post_interactions', JSON.stringify(next));
      } catch (e) {}
      return next;
    });

    try {
      const authHeaders = await getAuthHeaders({ 'Content-Type': 'application/json' });
      await fetch('/api/post-logs', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ log: logRecord }),
      });
    } catch (e) {}

    if (isFirebaseAuthed) {
      try {
        await setDoc(doc(db, 'post_logs', logRecord.id), logRecord);
      } catch (e) {}
    }
  };

  const handleSavePostSettings = async (nextSettings: PostOfficeSettings) => {
    const withTs: PostOfficeSettings = {
      ...DEFAULT_POST_OFFICE_SETTINGS,
      ...nextSettings,
      updatedAt: Date.now(),
    };
    setPostSettings(withTs);
    try {
      localStorage.setItem('mailclub_post_settings', JSON.stringify(withTs));
    } catch (e) {}

    try {
      await fetch('/api/post-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings: withTs }),
      });
    } catch (e) {}
  };

  const handleOpenMailClub = () => {
    React.startTransition(() => {
      setPlayingGame(null);
      setSharedImageViewing(null);
      setActivePostInteraction(null);
      setActiveAdventDayNum(null);
      setSubApp('mailclub');
    });
    navigateToPath('/mailclub', { silent: true });
    window.scrollTo({ top: 0, behavior: 'instant' as any });
  };

  const handleOpenPostOffice = () => {
    React.startTransition(() => {
      setPlayingGame(null);
      setSharedImageViewing(null);
      setActivePostInteraction(null);
      setActiveAdventDayNum(null);
      setSubApp('poste');
    });
    navigateToPath('/poste', { silent: true });
    window.scrollTo({ top: 0, behavior: 'instant' as any });
  };

  const handleOpenAdvent = () => {
    React.startTransition(() => {
      setPlayingGame(null);
      setSharedImageViewing(null);
      setActivePostInteraction(null);
      setActiveAdventDayNum(null);
      setSubApp('avent');
    });
    navigateToPath('/avent', { silent: true });
    window.scrollTo({ top: 0, behavior: 'instant' as any });
  };

  const handleOpenHome = () => {
    navigateToMainHome(() => {
      React.startTransition(() => {
        setPlayingGame(null);
        setSharedImageViewing(null);
        setActivePostInteraction(null);
        setActiveAdventDayNum(null);
        setSubApp('home');
      });
      window.scrollTo({ top: 0, behavior: 'instant' as any });
    });
  };

  const handleOpenHomeDraft = () => {
    if (!isAdminEmail(currentUserEmail)) {
      handleOpenHome();
      return;
    }
    React.startTransition(() => {
      setPlayingGame(null);
      setSharedImageViewing(null);
      setActivePostInteraction(null);
      setActiveAdventDayNum(null);
      setSubApp('home_draft');
    });
    navigateToPath('/accueil-brouillon', { silent: true });
    window.scrollTo({ top: 0, behavior: 'instant' as any });
  };

  const handleOpenGames = () => {
    navigateToGamesSalon(() => {
      React.startTransition(() => {
        setPlayingGame(null);
        setSharedImageViewing(null);
        setActivePostInteraction(null);
        setActiveAdventDayNum(null);
        setViewingAdventurePortalId(null);
        setActiveAdventureId(null);
        setActiveAdventureStepId(null);
        setEditingGame(null);
        setActiveTab('games');
        try {
          sessionStorage.removeItem('sticky_viewing_adventure_id');
          sessionStorage.removeItem('sticky_active_adventure_ctx');
        } catch {}
        setSubApp('games');
      });
      window.scrollTo({ top: 0, behavior: 'instant' as any });
    });
  };

  const handleOpenContact = () => {
    React.startTransition(() => {
      setPlayingGame(null);
      setSharedImageViewing(null);
      setActivePostInteraction(null);
      setActiveAdventDayNum(null);
      setSubApp('contact');
    });
    navigateToPath('/contact', { silent: true });
    window.scrollTo({ top: 0, behavior: 'instant' as any });
  };

  const handleOpenBlog = (slug: string | null = null) => {
    React.startTransition(() => {
      setPlayingGame(null);
      setSharedImageViewing(null);
      setActivePostInteraction(null);
      setActiveAdventDayNum(null);
      setActiveBlogSlug(slug);
      setSubApp('blog');
    });
    navigateToPath(slug ? `/blog/${encodeURIComponent(slug)}` : '/blog', { silent: true });
    window.scrollTo({ top: 0, behavior: 'instant' as any });
  };

  const handleOpenFaq = () => {
    React.startTransition(() => {
      setPlayingGame(null);
      setSharedImageViewing(null);
      setActivePostInteraction(null);
      setActiveAdventDayNum(null);
      setSubApp('faq');
    });
    navigateToPath('/faq', { silent: true });
    window.scrollTo({ top: 0, behavior: 'instant' as any });
  };

  const handleChangeShopTab = (nextTab: ShopTabRoute, productSlug: string | null = null) => {
    React.startTransition(() => {
      setPlayingGame(null);
      setSharedImageViewing(null);
      setActivePostInteraction(null);
      setActiveAdventDayNum(null);
      setShopTab(nextTab);
      setSelectedShopProductSlug(productSlug);
      setSubApp('shop');
    });

    if (nextTab === 'bv') navigateToPath('/bv', { silent: true });
    else if (nextTab === 'cart') navigateToPath('/panier', { silent: true });
    else if (nextTab === 'checkout') navigateToPath('/commande', { silent: true });
    else if (nextTab === 'product' && productSlug) navigateToPath(`/produit/${encodeURIComponent(productSlug)}`, { silent: true });
    else if (nextTab === 'collections_actuelles') navigateToPath('/boutique/collections-actuelles', { silent: true });
    else if (nextTab === 'anciennes_collections') navigateToPath('/boutique/anciennes-collections', { silent: true });
    else if (nextTab === 'hors_collections') navigateToPath('/boutique/hors-collections', { silent: true });
    else navigateToPath('/boutique', { silent: true });

    window.scrollTo({ top: 0, behavior: 'instant' as any });
  };

  const handleOpenShop = (tab: ShopTabRoute = 'all') => handleChangeShopTab(tab, null);
  const handleOpenShopBV = (tab: ShopBVTab = 'orders') => {
    setBvOpenRequest({ tab, productId: null, nonce: Date.now() });
    handleChangeShopTab('bv', null);
  };
  const handleOpenShopProductInBV = (productId: string) => {
    setBvOpenRequest({ tab: 'products', productId, nonce: Date.now() });
    handleChangeShopTab('bv', null);
  };

  const handleOpenLegalPage = (slug: ShopLegalPageSlug) => {
    React.startTransition(() => {
      setPlayingGame(null);
      setSharedImageViewing(null);
      setActivePostInteraction(null);
      setActiveAdventDayNum(null);
      setActiveLegalSlug(slug);
      setSubApp('legal');
    });
    navigateToPath(`/${slug}`, { silent: true });
    window.scrollTo({ top: 0, behavior: 'instant' as any });
  };

  const handleOpenRetraction = () => {
    React.startTransition(() => {
      setPlayingGame(null);
      setSharedImageViewing(null);
      setActivePostInteraction(null);
      setActiveAdventDayNum(null);
      setSubApp('retraction');
    });
    navigateToPath('/retractation', { silent: true });
    window.scrollTo({ top: 0, behavior: 'instant' as any });
  };

  const handleOpenTracking = () => {
    React.startTransition(() => {
      setPlayingGame(null);
      setSharedImageViewing(null);
      setActivePostInteraction(null);
      setActiveAdventDayNum(null);
      setSubApp('tracking');
    });
    navigateToPath('/suivi-commande', { silent: true });
    window.scrollTo({ top: 0, behavior: 'instant' as any });
  };

  const handleOpenNewsletter = () => {
    React.startTransition(() => {
      setPlayingGame(null);
      setSharedImageViewing(null);
      setActivePostInteraction(null);
      setActiveAdventDayNum(null);
      setSubApp('newsletter');
    });
    navigateToPath('/newsletter', { silent: true });
    window.scrollTo({ top: 0, behavior: 'instant' as any });
  };

  const handleOpenAccount = () => {
    React.startTransition(() => {
      setPlayingGame(null);
      setSharedImageViewing(null);
      setActivePostInteraction(null);
      setActiveAdventDayNum(null);
      setSubApp('account');
    });
    navigateToPath('/mon-compte', { silent: true });
    window.scrollTo({ top: 0, behavior: 'instant' as any });
  };

  const handleSaveShopCustomer = async (customer: ShopCustomerProfile) => {
    setShopCustomers((prev) =>
      prev.some((c) => c.id === customer.id)
        ? prev.map((c) => (c.id === customer.id ? customer : c))
        : [customer, ...prev]
    );
    const cleanCustEmail = (customer.email || '').trim().toLowerCase();
    const displayFirst = (customer.firstName || customer.fullName || '').trim();
    if (
      cleanCustEmail &&
      currentUserEmail &&
      cleanCustEmail === currentUserEmail.trim().toLowerCase() &&
      displayFirst
    ) {
      setUserFirstName(displayFirst);
      try {
        localStorage.setItem(`gazette_user_first_name_${cleanCustEmail}`, displayFirst);
      } catch (e) {}
    }
    await saveShopCustomer(customer);
  };

  const handleDeleteShopCustomerData = async (
    email: string,
    profile?: ShopCustomerProfile
  ): Promise<{ emailSent: boolean; error?: string }> => {
    const normEmail = (email || '').trim().toLowerCase();
    if (!normEmail) return { emailSent: false, error: 'Adresse e-mail manquante.' };
    if (isAdminEmail(normEmail)) {
      return { emailSent: false, error: 'Impossible de supprimer un compte administrateur.' };
    }

    const displayName =
      profile?.fullName ||
      `${profile?.firstName || ''} ${profile?.lastName || ''}`.trim() ||
      normEmail.split('@')[0];

    // 1. Send customizable RGPD deletion confirmation email to the customer
    let emailSent = false;
    try {
      const mailRes = await sendShopTemplateEmail({
        settings: shopSettings,
        templateKey: 'account_deleted_customer',
        to: normEmail,
        variables: {
          nom: displayName,
          email: normEmail,
          date_suppression: formatParisDateTime(Date.now()),
          boutique: shopSettings.storeName || 'Sticky & Kawaii',
        },
      });
      emailSent = Boolean(mailRes?.sent);
    } catch (e) {
      console.warn('RGPD confirmation email notice:', e);
    }

    // 2. Purge server-side JSON stores
    try {
      await fetch('/api/shop/customers/purge-by-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: normEmail,
          adminEmail: currentUserEmail,
        }),
      });
    } catch (e) {}

    // 3. Unsubscribe from Brevo newsletter list if active
    try {
      await fetch('/api/shop/newsletter-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normEmail, unsubscribed: true }),
      });
    } catch (e) {}

    // 4. Delete from Firestore & local state (customers, newsletter, carts, loyalty, subscribers)
    const matchingCusts = shopCustomers.filter((c) => c.email.trim().toLowerCase() === normEmail);
    const custIds = new Set<string>([
      ...matchingCusts.map((c) => c.id),
      ...(profile?.id ? [profile.id] : []),
      `cust_${normEmail.replace(/[^a-z0-9]/g, '_')}`,
    ]);
    await Promise.allSettled(Array.from(custIds).map((id) => deleteShopCustomer(id)));

    const matchingNews = shopNewsletter.filter((s) => s.email.trim().toLowerCase() === normEmail);
    const newsIds = new Set<string>([
      ...matchingNews.map((s) => s.id),
      `nl_${normEmail.replace(/[^a-z0-9]/g, '_')}`,
    ]);
    await Promise.allSettled(Array.from(newsIds).map((id) => deleteShopNewsletterSubscriber(id)));

    const cartId = `cart-${normEmail.replace(/[^a-z0-9]/g, '_')}`;
    await deleteShopCart(cartId).catch(() => {});

    try {
      removeLoyaltyAccountByEmail(normEmail);
    } catch (e) {}

    if (isFirebaseAuthed && isAdminEmail(currentUserEmail)) {
      await Promise.allSettled([
        deleteDoc(doc(db, 'subscribers', normEmail)),
        deleteDoc(doc(db, 'shop_loyalty', getLoyaltyDocId(normEmail))),
      ]);
    }

    setShopCustomers((prev) => prev.filter((c) => c.email.trim().toLowerCase() !== normEmail));
    setShopNewsletter((prev) => prev.filter((s) => s.email.trim().toLowerCase() !== normEmail));
    setAllSubscribers((prev) => prev.filter((s) => (s.email || '').trim().toLowerCase() !== normEmail));

    return { emailSent };
  };

  const handleGiftCardCodesIssued = (promoCodes: ShopPromoCode[]) => {
    if (!Array.isArray(promoCodes) || promoCodes.length === 0) return;
    setShopSettings((prev) => {
      const next: ShopStoreSettings = {
        ...prev,
        promoCodes,
        updatedAt: Date.now(),
      };
      try {
        localStorage.setItem('sticky_shop_settings', JSON.stringify(next));
      } catch (e) {}
      if (isFirebaseAuthed && isAdminEmail(currentUserEmail)) {
        setDoc(doc(db, 'shop_settings', 'default'), sanitizeForFirestore(next), { merge: true }).catch(() => {});
      }
      return next;
    });
  };

  const handleSaveShopNewsletter = async (sub: ShopNewsletterSubscriber) => {
    setShopNewsletter((prev) =>
      prev.some((s) => s.id === sub.id)
        ? prev.map((s) => (s.id === sub.id ? sub : s))
        : [sub, ...prev]
    );
    await saveShopNewsletterSubscriber(sub);
  };

  const handleSaveShopTicket = async (ticket: ShopSupportTicket) => {
    setShopSupportTickets((prev) =>
      prev.some((t) => t.id === ticket.id)
        ? prev.map((t) => (t.id === ticket.id ? ticket : t))
        : [ticket, ...prev]
    );
    await saveShopTicket(ticket);
  };

  const handleDeleteShopTicket = async (ticketId: string) => {
    setShopSupportTickets((prev) => prev.filter((t) => t.id !== ticketId));
    await deleteShopTicket(ticketId);
  };

  const handleSaveShopReturnCase = async (rc: ShopReturnCase) => {
    setShopReturnCases((prev) =>
      prev.some((r) => r.id === rc.id)
        ? prev.map((r) => (r.id === rc.id ? rc : r))
        : [rc, ...prev]
    );
    await saveShopReturnCase(rc);
  };

  const syncSubscriberAccessFromSubscription = async (
    sub: ShopSubscription,
    allNextSubs: ShopSubscription[]
  ) => {
    const cleanEmail = (sub.customerEmail || sub.customer?.email || '').trim().toLowerCase();
    if (!cleanEmail) return;
    const fullName = sub.customer?.fullName || '';
    const firstName = fullName.split(' ')[0] || fullName || cleanEmail.split('@')[0];
    const hasAnyActive =
      sub.status === 'active' ||
      allNextSubs.some(
        (s) =>
          s.id !== sub.id &&
          (s.customerEmail || s.customer?.email || '').trim().toLowerCase() === cleanEmail &&
          s.status === 'active'
      );

    setAllSubscribers((prev) => {
      const existing = prev.find((u) => u.email.trim().toLowerCase() === cleanEmail);
      if (existing) {
        const keepAdmin = existing.role === 'admin' || isAdminEmail(cleanEmail);
        return prev.map((u) =>
          u.email.trim().toLowerCase() === cleanEmail
            ? {
                ...u,
                firstName: u.firstName || firstName,
                role: keepAdmin ? 'admin' : hasAnyActive ? 'subscriber' : 'user',
                isSubscriber: keepAdmin ? true : hasAnyActive,
                lastActive: Date.now(),
              }
            : u
        );
      }
      if (!hasAnyActive) return prev;
      return [
        ...prev,
        {
          email: cleanEmail,
          firstName,
          role: isAdminEmail(cleanEmail) ? 'admin' : 'subscriber',
          isSubscriber: true,
          unlockedGameIds: [],
          lastActive: Date.now(),
        },
      ];
    });

    try {
      const existing = allSubscribers.find((u) => u.email.trim().toLowerCase() === cleanEmail);
      const keepAdmin = existing?.role === 'admin' || isAdminEmail(cleanEmail);
      const subscriberPayload = {
        email: cleanEmail,
        firstName: existing?.firstName || firstName,
        role: keepAdmin ? 'admin' : hasAnyActive ? 'subscriber' : 'user',
        isSubscriber: keepAdmin ? true : hasAnyActive,
        unlockedGameIds: existing?.unlockedGameIds || [],
        lastActive: Date.now(),
      };
      await fetch('/api/subscribers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscriber: subscriberPayload }),
      }).catch(() => {});

      if (
        isFirebaseAuthed &&
        (isAdminEmail(currentUserEmail) || currentUserEmail.trim().toLowerCase() === cleanEmail)
      ) {
        await setDoc(doc(db, 'subscribers', cleanEmail), subscriberPayload, { merge: true }).catch(
          () => {}
        );
      }
    } catch {}
  };

  const handleSaveShopSubscription = async (sub: ShopSubscription) => {
    const cleanSub: ShopSubscription = { ...sub };
    if (
      Object.prototype.hasOwnProperty.call(sub, 'valbrumeBuildingId') &&
      !sub.valbrumeBuildingId
    ) {
      delete cleanSub.valbrumeBuildingId;
      delete cleanSub.valbrumeAddress;
      delete cleanSub.valbrumeAssignedAt;
    }
    const exists = shopSubscriptions.some((s) => s.id === cleanSub.id);
    const nextList = exists
      ? shopSubscriptions.map((s) => (s.id === cleanSub.id ? cleanSub : s))
      : [cleanSub, ...shopSubscriptions];
    setShopSubscriptions(nextList);
    try {
      localStorage.setItem('sticky_shop_subscriptions', JSON.stringify(nextList));
    } catch {}
    await saveShopSubscription(sub);
    await syncSubscriberAccessFromSubscription(cleanSub, nextList);

    const cleanEmail = (sub.customerEmail || sub.customer?.email || '').trim().toLowerCase();
    if (cleanEmail) {
      const existingCust = shopCustomers.find((c) => c.email.toLowerCase() === cleanEmail);
      await handleSaveShopCustomer({
        ...(existingCust || {
          id: `cust_${cleanEmail.replace(/[^a-z0-9]/g, '_')}`,
          email: cleanEmail,
          createdAt: Date.now(),
        }),
        fullName: sub.customer.fullName || existingCust?.fullName || cleanEmail,
        phone: sub.customer.phone || existingCust?.phone,
        shippingAddress: sub.customer,
        updatedAt: Date.now(),
      });
      if (!currentUserEmail && sub.status === 'active') {
        setCurrentUserEmail(cleanEmail);
        try {
          localStorage.setItem('gazette_user_email', cleanEmail);
          const fn = sub.customer.fullName?.split(' ')[0];
          if (fn) {
            setUserFirstName(fn);
            localStorage.setItem(`gazette_user_first_name_${cleanEmail}`, fn);
          }
        } catch {}
      }
    }
  };

  const handleDeleteShopSubscription = async (subId: string) => {
    setShopSubscriptions((prev) => prev.filter((s) => s.id !== subId));
    await deleteShopSubscription(subId);
  };

  const handleReloadShopSubscriptions = async () => {
    const subs = await loadShopSubscriptions();
    setShopSubscriptions(subs);
  };

  const handleRequestOrderCancellation = async (order: ShopOrder) => {
    const now = Date.now();
    await handleUpdateShopOrder(order.id, {
      fulfillmentStatus: 'cancellation_requested',
      cancellationRequestedAt: now,
    });
    const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
    const cancelCase: ShopReturnCase = {
      id: `can_${now}_${suffix.toLowerCase()}`,
      reference: `ANN-${new Date(now).getFullYear()}${String(new Date(now).getMonth() + 1).padStart(2, '0')}-${suffix}`,
      caseType: 'cancellation',
      status: 'annulation_en_cours',
      orderId: order.id,
      orderNumber: order.orderNumber,
      customerName: order.customer.fullName,
      customerEmail: order.customer.email,
      selectedItems: order.items.map((i) => ({
        productId: i.productId,
        variantId: i.variantId,
        name: i.name,
        quantity: i.quantity,
        unitPriceCents: i.unitPriceCents,
      })),
      comment: 'Demande d’annulation avant expédition effectuée depuis le suivi de commande.',
      history: [
        {
          status: 'annulation_en_cours',
          note: 'Demande d’annulation enregistrée par le client avant expédition.',
          at: now,
          by: 'Client',
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    await handleSaveShopReturnCase(cancelCase);
  };

  const sanitizePublicProductForStorefront = (product: ShopProduct): ShopProduct => {
    const cleanProd = stripUndefinedFields(product);
    if (cleanProd.boxConfig && typeof cleanProd.boxConfig === 'object') {
      const {
        minContentValueCents: _min,
        maxContentValueCents: _max,
        ...publicBoxConfig
      } = cleanProd.boxConfig as any;
      return {
        ...cleanProd,
        boxConfig: publicBoxConfig,
      };
    }
    return cleanProd;
  };

  const syncFormatsInSettingsIfNeeded = async (nextProducts: ShopProduct[]) => {
    const prevFormats = shopSettings.productFormats || [];
    const nextFormats = syncProductFormatsRegistry(nextProducts, prevFormats);
    if (JSON.stringify(prevFormats) === JSON.stringify(nextFormats)) return;
    const nextSettings: ShopStoreSettings = stripUndefinedFields({
      ...shopSettings,
      productFormats: nextFormats,
      updatedAt: Date.now(),
    });
    setShopSettings(nextSettings);
    try { localStorage.setItem('sticky_shop_settings', JSON.stringify(nextSettings)); } catch (e) {}
    try {
      await fetch('/api/shop/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings: nextSettings }),
      });
    } catch (e) {}
    if ((isFirebaseAuthed || Boolean(auth.currentUser)) && isAdminEmail(currentUserEmail)) {
      await saveShopSettingsToFirestoreSafe(nextSettings);
    }
  };

  const handleSyncServerProducts = async (nextProducts: ShopProduct[]) => {
    const sanitizedList = (Array.isArray(nextProducts) ? nextProducts : []).map(
      sanitizePublicProductForStorefront
    );
    setShopProducts(sanitizedList);
    try { localStorage.setItem('sticky_shop_products', JSON.stringify(sanitizedList)); } catch (e) {}
    idbSet('sticky_shop_products', sanitizedList).catch(() => null);
    await syncFormatsInSettingsIfNeeded(sanitizedList);
  };

  const handleSaveShopProduct = async (product: ShopProduct) => {
    const baseProd = sanitizePublicProductForStorefront({ ...product, updatedAt: Date.now() });
    const slimmed = await deepCompressEmbeddedImages(baseProd, {
      maxDimension: 820,
      quality: 0.74,
    }).catch(() => ({ data: baseProd, changed: false, savedBytes: 0, compressedCount: 0 }));
    const cleanProd = slimmed.data;
    const existingIdx = shopProducts.findIndex((p) => p.id === cleanProd.id);
    const computedNext =
      existingIdx >= 0
        ? shopProducts.map((p, i) => (i === existingIdx ? cleanProd : p))
        : [cleanProd, ...shopProducts];

    setShopProducts((prev) => {
      const idx = prev.findIndex((p) => p.id === cleanProd.id);
      const next = idx >= 0 ? prev.map((p, i) => (i === idx ? cleanProd : p)) : [cleanProd, ...prev];
      try {
        localStorage.setItem('sticky_shop_products', JSON.stringify(next));
        localStorage.setItem('sk_ttl_shop_products', String(Date.now()));
      } catch (e) {}
      idbSet('sticky_shop_products', next).catch(() => null);
      return next;
    });
    try {
      await fetch('/api/shop/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ product: cleanProd }),
      });
    } catch (e) {}
    if ((isFirebaseAuthed || Boolean(auth.currentUser)) && isAdminEmail(currentUserEmail)) {
      try {
        await setDoc(doc(db, 'shop_products', cleanProd.id), sanitizeForFirestore(cleanProd));
        void invalidateServerPublicSnapshot(() => auth.currentUser?.getIdToken());
      } catch (e) {
        console.warn('Could not save shop_product to Firestore:', e);
      }
    }
    await syncFormatsInSettingsIfNeeded(computedNext);
  };

  const handleBulkImportShopProducts = async (items: ShopProduct[]) => {
    if (!Array.isArray(items) || items.length === 0) return;
    const now = Date.now();
    // Deduplicate incoming items by normalized name and overwrite the entire product database
    const byName = new Map<string, ShopProduct>();
    items.forEach((it, idx) => {
      const clean = sanitizePublicProductForStorefront({
        ...it,
        createdAt: it.createdAt || now - idx,
        updatedAt: now,
      });
      const key = (clean.name || '').trim().toLowerCase() || clean.id;
      byName.set(key, clean);
    });
    const replacedList = Array.from(byName.values());
    const newIdSet = new Set(replacedList.map((p) => p.id));

    setShopProducts(replacedList);
    try {
      localStorage.setItem('sticky_shop_products', JSON.stringify(replacedList));
    } catch (e) {}
    idbSet('sticky_shop_products', replacedList).catch(() => null);

    try {
      await fetch('/api/shop/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ products: replacedList }),
      });
    } catch (e) {}

    if ((isFirebaseAuthed || Boolean(auth.currentUser)) && isAdminEmail(currentUserEmail)) {
      try {
        const existingSnap = await getDocs(collection(db, 'shop_products'));
        const deletePromises = existingSnap.docs
          .filter((d) => !newIdSet.has(d.id))
          .map((d) => deleteDoc(doc(db, 'shop_products', d.id)).catch(() => null));
        await Promise.all(deletePromises);

        await Promise.all(
          replacedList.map((prod) =>
            setDoc(doc(db, 'shop_products', prod.id), sanitizeForFirestore(prod))
          )
        );
      } catch (e) {
        console.warn('Firestore bulk import shop_products notice:', e);
      }
    }
    await syncFormatsInSettingsIfNeeded(replacedList);
  };

  const handleDeleteShopProduct = async (productId: string) => {
    const computedNext = shopProducts.filter((p) => p.id !== productId);
    setShopProducts((prev) => {
      const next = prev.filter((p) => p.id !== productId);
      try { localStorage.setItem('sticky_shop_products', JSON.stringify(next)); } catch (e) {}
      idbSet('sticky_shop_products', next).catch(() => null);
      return next;
    });
    try {
      await fetch(`/api/shop/products/${encodeURIComponent(productId)}`, { method: 'DELETE' });
    } catch (e) {}
    if ((isFirebaseAuthed || Boolean(auth.currentUser)) && isAdminEmail(currentUserEmail)) {
      try {
        await deleteDoc(doc(db, 'shop_products', productId));
        void invalidateServerPublicSnapshot(() => auth.currentUser?.getIdToken());
      } catch (e) {}
    }
    await syncFormatsInSettingsIfNeeded(computedNext);
  };

  const handleRestoreFromCloudBackup = async (
    snapshot: BVCloudBackupSnapshotData,
    onProgress?: (percent: number, label: string) => void
  ) => {
    const hasCloud = Boolean(auth.currentUser);

    onProgress?.(10, 'Synchronisation de la page d’accueil…');
    if (snapshot.homeSettings) {
      await handleSaveHomeSettings(snapshot.homeSettings);
    }

    onProgress?.(25, 'Synchronisation des paramètres boutique & Mail Club…');
    if (snapshot.shopSettings) {
      await handleSaveShopSettings(snapshot.shopSettings);
    }
    if (snapshot.mailClubSettings) {
      await handleSaveMailClubSettings(snapshot.mailClubSettings);
    }
    if (snapshot.contactSettings) {
      await handleSaveContactSettings(snapshot.contactSettings);
    }

    onProgress?.(45, `Synchronisation des produits (${snapshot.products?.length || 0})…`);
    if (Array.isArray(snapshot.products) && snapshot.products.length > 0) {
      await handleBulkImportShopProducts(snapshot.products);
    }

    onProgress?.(70, 'Synchronisation des commandes, clients & abonnements…');
    if (Array.isArray(snapshot.orders)) {
      setShopOrders(snapshot.orders);
      try {
        localStorage.setItem('sticky_shop_orders', JSON.stringify(snapshot.orders));
      } catch (e) {}
      if (hasCloud) {
        await Promise.all(
          snapshot.orders.map((ord) =>
            setDoc(doc(db, 'shop_orders', ord.id), sanitizeForFirestore(ord)).catch(() => null)
          )
        );
      }
    }

    if (Array.isArray(snapshot.customers)) {
      setShopCustomers(snapshot.customers);
      try {
        localStorage.setItem('sticky_shop_customers', JSON.stringify(snapshot.customers));
      } catch (e) {}
      if (hasCloud) {
        await Promise.all(
          snapshot.customers.map((c) => saveShopCustomer(c).catch(() => null))
        );
      }
    }

    if (Array.isArray(snapshot.newsletterSubscribers)) {
      setShopNewsletter(snapshot.newsletterSubscribers);
      try {
        localStorage.setItem('sticky_shop_newsletter', JSON.stringify(snapshot.newsletterSubscribers));
      } catch (e) {}
      if (hasCloud) {
        await Promise.all(
          snapshot.newsletterSubscribers.map((sub) =>
            saveShopNewsletterSubscriber(sub).catch(() => null)
          )
        );
      }
    }

    if (Array.isArray(snapshot.subscriptions)) {
      setShopSubscriptions(snapshot.subscriptions);
      try {
        localStorage.setItem('sticky_shop_subscriptions', JSON.stringify(snapshot.subscriptions));
      } catch (e) {}
      if (hasCloud) {
        await Promise.all(
          snapshot.subscriptions.map((sub) => saveShopSubscription(sub).catch(() => null))
        );
      }
    }

    onProgress?.(90, 'Synchronisation SAV & retours…');
    if (Array.isArray(snapshot.supportTickets)) {
      setShopSupportTickets(snapshot.supportTickets);
      try {
        localStorage.setItem('sticky_shop_tickets', JSON.stringify(snapshot.supportTickets));
      } catch (e) {}
      if (hasCloud) {
        await Promise.all(
          snapshot.supportTickets.map((t) => saveShopTicket(t).catch(() => null))
        );
      }
    }

    if (Array.isArray(snapshot.returnCases)) {
      setShopReturnCases(snapshot.returnCases);
      try {
        localStorage.setItem('sticky_shop_returns', JSON.stringify(snapshot.returnCases));
      } catch (e) {}
      if (hasCloud) {
        await Promise.all(
          snapshot.returnCases.map((rc) => saveShopReturnCase(rc).catch(() => null))
        );
      }
    }

    onProgress?.(100, 'Synchronisation Cloud complète terminée !');
  };

  const saveShopSettingsToFirestoreSafe = async (settingsPayload: ShopStoreSettings) => {
    const slimmed = await deepCompressEmbeddedImages(settingsPayload, {
      maxDimension: 800,
      quality: 0.72,
    }).catch(() => ({ data: settingsPayload, changed: false, savedBytes: 0, compressedCount: 0 }));
    const payload = slimmed.data;
    try {
      await setDoc(doc(db, 'shop_settings', 'default'), sanitizeForFirestore(payload), { merge: true });
      void invalidateServerPublicSnapshot(() => auth.currentUser?.getIdToken());
      return;
    } catch {
      try {
        const {
          customSubCategories: _cs,
          subCategoriesMigratedToCollectionsAt: _sm,
          ...withoutMigrationKeys
        } = payload;
        await setDoc(doc(db, 'shop_settings', 'default'), sanitizeForFirestore(withoutMigrationKeys), { merge: true });
        void invalidateServerPublicSnapshot(() => auth.currentUser?.getIdToken());
        return;
      } catch {
        try {
          const {
            loyaltySettings: _l,
            reviewSettings: _r,
            googleAnalytics: _g,
            inactiveCustomerReminderSettings: _ic,
            birthdayEmailSettings: _be,
            faqSettings: _fq,
            customSubCategories: _cs,
            subCategoriesMigratedToCollectionsAt: _sm,
            ...coreSettings
          } = payload;
          await setDoc(doc(db, 'shop_settings', 'default'), sanitizeForFirestore(coreSettings), { merge: true });
          void invalidateServerPublicSnapshot(() => auth.currentUser?.getIdToken());
        } catch (innerErr) {
          console.warn('Could not save shop_settings to Firestore:', innerErr);
        }
      }
    }
  };

  // Compute total embedded image weight across all Firestore site documents (only when BV is open)
  const allDocsWeightStats = useMemo(() => {
    if (!(subApp === 'shop' && shopTab === 'bv')) return undefined;
    const homeStats = inspectEmbeddedImages(homeSettings);
    const shopSetStats = inspectEmbeddedImages(shopSettings);
    const mailClubStats = inspectEmbeddedImages(mailClubSettings);
    const contactStats = inspectEmbeddedImages(contactSettings);
    const productsStats = inspectEmbeddedImages(shopProducts);
    const gamesStats = inspectEmbeddedImages(games);
    const postStats = inspectEmbeddedImages(postInteractions);
    const adventStats = inspectEmbeddedImages(adventDays);
    return {
      totalBytes:
        homeStats.totalBytes +
        shopSetStats.totalBytes +
        mailClubStats.totalBytes +
        contactStats.totalBytes +
        productsStats.totalBytes +
        gamesStats.totalBytes +
        postStats.totalBytes +
        adventStats.totalBytes,
      totalImages:
        homeStats.count +
        shopSetStats.count +
        mailClubStats.count +
        contactStats.count +
        productsStats.count +
        gamesStats.count +
        postStats.count +
        adventStats.count,
      heavyImages:
        homeStats.heavyCount +
        shopSetStats.heavyCount +
        mailClubStats.heavyCount +
        contactStats.heavyCount +
        productsStats.heavyCount +
        gamesStats.heavyCount +
        postStats.heavyCount +
        adventStats.heavyCount,
      breakdown: {
        homeBytes: homeStats.totalBytes,
        settingsBytes: shopSetStats.totalBytes + mailClubStats.totalBytes + contactStats.totalBytes,
        productsBytes: productsStats.totalBytes,
        gamesAndClubBytes: gamesStats.totalBytes + postStats.totalBytes + adventStats.totalBytes,
      },
    };
  }, [subApp, shopTab, homeSettings, shopSettings, mailClubSettings, contactSettings, shopProducts, games, postInteractions, adventDays]);

  // 1-click Firestore Document Slimming across ALL site collections (writes ONLY documents that actually shrank!)
  const handleOptimizeAllFirestoreDocs = async (
    onProgress?: (done: number, total: number, label: string, savedBytes: number) => void
  ): Promise<{ updatedDocsCount: number; savedBytes: number; details: string[] }> => {
    const opts = { maxDimension: 760, quality: 0.7, minBytesToCompress: 18 * 1024 };
    const totalSteps =
      4 +
      shopProducts.length +
      games.length +
      postInteractions.length +
      adventDays.length;
    let done = 0;
    let savedBytes = 0;
    let updatedDocsCount = 0;
    const details: string[] = [];

    const tick = (label: string) => {
      done += 1;
      onProgress?.(done, Math.max(1, totalSteps), label, savedBytes);
    };

    // 1. Page d'accueil
    const homeRes = await deepCompressEmbeddedImages(homeSettings, opts);
    if (homeRes.changed && homeRes.savedBytes > 0) {
      await handleSaveHomeSettings(homeRes.data);
      savedBytes += homeRes.savedBytes;
      updatedDocsCount += 1;
      details.push('Page d’accueil');
    }
    tick('Page d’accueil');

    // 2. Réglages boutique
    const shopSetRes = await deepCompressEmbeddedImages(shopSettings, opts);
    if (shopSetRes.changed && shopSetRes.savedBytes > 0) {
      await handleSaveShopSettings(shopSetRes.data);
      savedBytes += shopSetRes.savedBytes;
      updatedDocsCount += 1;
      details.push('Réglages boutique');
    }
    tick('Réglages boutique');

    // 3. Page Mail Club
    const mailClubRes = await deepCompressEmbeddedImages(mailClubSettings, opts);
    if (mailClubRes.changed && mailClubRes.savedBytes > 0) {
      await handleSaveMailClubSettings(mailClubRes.data);
      savedBytes += mailClubRes.savedBytes;
      updatedDocsCount += 1;
      details.push('Page Mail Club');
    }
    tick('Page Mail Club');

    // 4. Page Contact
    const contactRes = await deepCompressEmbeddedImages(contactSettings, opts);
    if (contactRes.changed && contactRes.savedBytes > 0) {
      await handleSaveContactSettings(contactRes.data);
      savedBytes += contactRes.savedBytes;
      updatedDocsCount += 1;
      details.push('Page Contact');
    }
    tick('Page Contact');

    // 5. Fiches produits
    let prodUpdated = 0;
    for (const prod of shopProducts) {
      const res = await deepCompressEmbeddedImages(prod, opts);
      if (res.changed && res.savedBytes > 0) {
        await handleSaveShopProduct(res.data);
        savedBytes += res.savedBytes;
        updatedDocsCount += 1;
        prodUpdated += 1;
      }
      tick(`Produit : ${prod.name || prod.id}`);
    }
    if (prodUpdated > 0) details.push(`${prodUpdated} produit${prodUpdated > 1 ? 's' : ''}`);

    // 6. Jeux
    let gamesUpdated = 0;
    for (const game of games) {
      const res = await deepCompressEmbeddedImages(game, opts);
      if (res.changed && res.savedBytes > 0) {
        const nextGame = { ...res.data, updatedAt: Date.now() };
        setGames((prev) => {
          const next = prev.map((g) => (g.id === nextGame.id ? nextGame : g));
          try { localStorage.setItem('gamecraft_games', JSON.stringify(next)); } catch {}
          return next;
        });
        if (isFirebaseAuthed && isAdminEmail(currentUserEmail)) {
          await setDoc(doc(db, 'games', nextGame.id), nextGame).catch(() => null);
        }
        savedBytes += res.savedBytes;
        updatedDocsCount += 1;
        gamesUpdated += 1;
      }
      tick(`Jeu : ${game.title || game.id}`);
    }
    if (gamesUpdated > 0) details.push(`${gamesUpdated} jeu${gamesUpdated > 1 ? 'x' : ''}`);

    // 7. Bureau de Poste
    let postUpdated = 0;
    for (const inter of postInteractions) {
      const res = await deepCompressEmbeddedImages(inter, opts);
      if (res.changed && res.savedBytes > 0) {
        await handleSavePostInteraction(res.data);
        savedBytes += res.savedBytes;
        updatedDocsCount += 1;
        postUpdated += 1;
      }
      tick(`Bureau de Poste : ${inter.title || inter.id}`);
    }
    if (postUpdated > 0) details.push(`${postUpdated} courrier${postUpdated > 1 ? 's' : ''} Poste`);

    // 8. Calendrier de l'Avent
    let adventUpdated = 0;
    for (const day of adventDays) {
      const res = await deepCompressEmbeddedImages(day, opts);
      if (res.changed && res.savedBytes > 0) {
        await handleSaveAdventDay(res.data);
        savedBytes += res.savedBytes;
        updatedDocsCount += 1;
        adventUpdated += 1;
      }
      tick(`Avent jour ${day.day}`);
    }
    if (adventUpdated > 0) details.push(`${adventUpdated} case${adventUpdated > 1 ? 's' : ''} Avent`);

    return { updatedDocsCount, savedBytes, details };
  };

  const handleSaveShopSettings = async (next: ShopStoreSettings) => {
    const incomingCompany = next.companySettings;
    const prevCompany = shopSettings.companySettings;
    const mergedCompanySettings =
      incomingCompany || prevCompany
        ? {
            ...(prevCompany || {}),
            ...(incomingCompany || {}),
            ...(incomingCompany && 'customAmbiances' in incomingCompany
              ? { customAmbiances: incomingCompany.customAmbiances }
              : prevCompany?.customAmbiances
              ? { customAmbiances: prevCompany.customAmbiances }
              : {}),
            ...(incomingCompany && 'activeCustomAmbianceId' in incomingCompany
              ? { activeCustomAmbianceId: incomingCompany.activeCustomAmbianceId }
              : prevCompany?.activeCustomAmbianceId
              ? { activeCustomAmbianceId: prevCompany.activeCustomAmbianceId }
              : {}),
          }
        : undefined;

    const withTs: ShopStoreSettings = stripUndefinedFields({
      ...DEFAULT_SHOP_SETTINGS,
      ...next,
      ...(mergedCompanySettings ? { companySettings: mergedCompanySettings as any } : {}),
      updatedAt: Date.now(),
    });
    setShopSettings(withTs);
    applySiteAmbianceToDom(
      withTs.siteTheme || 'noel',
      getActiveCustomAmbianceFromSettings(withTs)
    );
    try {
      localStorage.setItem('sticky_shop_settings', JSON.stringify(withTs));
      localStorage.setItem('sk_ttl_shop_settings', String(Date.now()));
    } catch (e) {}
    try {
      await fetch('/api/shop/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings: withTs }),
      });
    } catch (e) {}
    if (isFirebaseAuthed && isAdminEmail(currentUserEmail)) {
      await saveShopSettingsToFirestoreSafe(withTs);
    }
  };

  const handleAddToShopCart = (productId: string, variantId?: string, quantity: number = 1) => {
    const qtyAdd = Math.max(1, Math.round(quantity));
    setShopCart((prev) => {
      const idx = prev.findIndex(
        (it) =>
          !it.cartLineId &&
          !it.boxSelection &&
          it.productId === productId &&
          (it.variantId || '') === (variantId || '')
      );
      if (idx >= 0) {
        return prev.map((it, i) =>
          i === idx ? { ...it, quantity: it.quantity + qtyAdd } : it
        );
      }
      return [...prev, { productId, ...(variantId ? { variantId } : {}), quantity: qtyAdd }];
    });
  };

  const handleAddBoxToShopCart = (boxItem: ShopCartItem, replaceCartLineId?: string) => {
    const guaranteedLineId =
      boxItem.cartLineId || `boxline_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const normalizedItem: ShopCartItem = {
      ...boxItem,
      cartLineId: guaranteedLineId,
      quantity: Math.max(1, Math.round(boxItem.quantity || 1)),
    };
    setShopCart((prev) => {
      if (replaceCartLineId) {
        const idx = prev.findIndex((it) => it.cartLineId === replaceCartLineId);
        if (idx >= 0) {
          return prev.map((it, i) => (i === idx ? normalizedItem : it));
        }
      }
      return [...prev, normalizedItem];
    });
  };

  const handleUpdateShopCartQty = (
    productId: string,
    variantId: string | undefined,
    quantity: number,
    cartLineId?: string
  ) => {
    const safeQty = Math.max(1, Math.round(quantity));
    setShopCart((prev) =>
      prev.map((it) => {
        if (cartLineId) {
          return it.cartLineId === cartLineId ? { ...it, quantity: safeQty } : it;
        }
        return !it.cartLineId &&
          it.productId === productId &&
          (it.variantId || '') === (variantId || '')
          ? { ...it, quantity: safeQty }
          : it;
      })
    );
  };

  const handleRemoveFromShopCart = (
    productId: string,
    variantId: string | undefined,
    cartLineId?: string
  ) => {
    setShopCart((prev) =>
      prev.filter((it) => {
        if (cartLineId) {
          return it.cartLineId !== cartLineId;
        }
        return !(
          !it.cartLineId &&
          it.productId === productId &&
          (it.variantId || '') === (variantId || '')
        );
      })
    );
  };

  const handleToggleShopWishlist = (productId: string, variantId?: string) => {
    setShopWishlist((prev) => {
      const exists = prev.some(
        (it) => it.productId === productId && (it.variantId || '') === (variantId || '')
      );
      if (exists) {
        return prev.filter(
          (it) => !(it.productId === productId && (it.variantId || '') === (variantId || ''))
        );
      }
      return [...prev, { productId, ...(variantId ? { variantId } : {}), addedAt: Date.now() }];
    });
  };

  const handleRemoveFromShopWishlist = (productId: string, variantId?: string) => {
    setShopWishlist((prev) =>
      prev.filter(
        (it) => !(it.productId === productId && (it.variantId || '') === (variantId || ''))
      )
    );
  };

  const handleAddCartToShopWishlist = () => {
    setShopWishlist((prev) => {
      const next = [...prev];
      const now = Date.now();
      shopCart.forEach((c) => {
        const exists = next.some(
          (w) => w.productId === c.productId && (w.variantId || '') === (c.variantId || '')
        );
        if (!exists) {
          next.push({
            productId: c.productId,
            ...(c.variantId ? { variantId: c.variantId } : {}),
            addedAt: now,
          });
        }
      });
      return next;
    });
  };

  const handleOrderConfirmed = async (
    confirmedOrder: ShopOrder,
    updatedProductsFromServer?: ShopProduct[]
  ) => {
    const cleanOrder = stripUndefinedFields(confirmedOrder);
    // 1. Store locally for BV / immediate display
    setShopOrders((prev) => {
      const next = prev.some((o) => o.id === cleanOrder.id) ? prev : [cleanOrder, ...prev];
      try { localStorage.setItem('sticky_shop_orders', JSON.stringify(next)); } catch (e) {}
      return next;
    });

    // 2. Store in Firestore shop_orders (works even on static Cloudflare Workers)
    try {
      await setDoc(doc(db, 'shop_orders', cleanOrder.id), sanitizeForFirestore(cleanOrder));
    } catch (e) {
      console.warn('Firestore shop_orders create notice:', e);
    }

    // 3. Synchronize product stocks without overwriting server-side atomic deductions
    if (Array.isArray(updatedProductsFromServer) && updatedProductsFromServer.length > 0) {
      const sanitizedServerProducts = updatedProductsFromServer.map(
        sanitizePublicProductForStorefront
      );
      setShopProducts(sanitizedServerProducts);
      try { localStorage.setItem('sticky_shop_products', JSON.stringify(sanitizedServerProducts)); } catch (e) {}
      idbSet('sticky_shop_products', sanitizedServerProducts).catch(() => null);
      if ((isFirebaseAuthed || Boolean(auth.currentUser)) && isAdminEmail(currentUserEmail)) {
        Promise.all(
          sanitizedServerProducts.map((prod) =>
            setDoc(doc(db, 'shop_products', prod.id), sanitizeForFirestore(prod)).catch(() => null)
          )
        ).catch(() => null);
      }
    } else if (!cleanOrder.isTestOrder && cleanOrder.boxStockDeducted) {
      try {
        const res = await fetch('/api/shop/products');
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data?.products) && data.products.length > 0) {
            const freshList = data.products.map(sanitizePublicProductForStorefront);
            setShopProducts(freshList);
            try { localStorage.setItem('sticky_shop_products', JSON.stringify(freshList)); } catch (e) {}
            idbSet('sticky_shop_products', freshList).catch(() => null);
          }
        }
      } catch (e) {}
    } else if (!cleanOrder.isTestOrder) {
      const updatedProducts = shopProducts.map((prod) => {
        const ordered = (cleanOrder.items || []).filter((it) => it.productId === prod.id);
        if (ordered.length === 0) return prod;
        let nextProd = { ...prod };
        ordered.forEach((it) => {
          const qty = Math.max(1, Number(it.quantity || 1));
          if (it.variantId && Array.isArray(nextProd.variants)) {
            nextProd.variants = nextProd.variants.map((v) =>
              v.id === it.variantId ? { ...v, stock: Math.max(0, Number(v.stock || 0) - qty) } : v
            );
            nextProd.stock = nextProd.variants.reduce((acc, v) => acc + Math.max(0, v.stock), 0);
          } else {
            nextProd.stock = Math.max(0, Number(nextProd.stock || 0) - qty);
          }
        });
        nextProd.updatedAt = Date.now();
        return sanitizePublicProductForStorefront(nextProd);
      });
      setShopProducts(updatedProducts);
      try { localStorage.setItem('sticky_shop_products', JSON.stringify(updatedProducts)); } catch (e) {}
      idbSet('sticky_shop_products', updatedProducts).catch(() => null);
      try {
        await fetch('/api/shop/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ products: updatedProducts }),
        });
      } catch (e) {}
    }

    // 4. Increment promo / gift card usage locally and on server
    if (cleanOrder.promoCode) {
      const nextPromos = (shopSettings.promoCodes || []).map((p) =>
        p.code.toUpperCase() === cleanOrder.promoCode!.toUpperCase()
          ? { ...p, usedCount: (p.usedCount || 0) + 1 }
          : p
      );
      const nextSettings = { ...shopSettings, promoCodes: nextPromos, updatedAt: Date.now() };
      setShopSettings(nextSettings);
      try { localStorage.setItem('sticky_shop_settings', JSON.stringify(nextSettings)); } catch (e) {}
      try {
        await fetch('/api/shop/promo-codes/consume', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: cleanOrder.promoCode,
            orderId: cleanOrder.id,
            orderNumber: cleanOrder.orderNumber,
            customerEmail: cleanOrder.customer.email,
            discountCents: cleanOrder.discountCents || 0,
          }),
        });
      } catch (e) {}
      if (isFirebaseAuthed && isAdminEmail(currentUserEmail)) {
        setDoc(doc(db, 'shop_settings', 'default'), sanitizeForFirestore(nextSettings), { merge: true }).catch(() => {});
      }
    }

    // 5. Clear cart
    setShopCart([]);
    try { localStorage.removeItem('sticky_shop_cart'); } catch (e) {}
  };

  const handleUpdateShopOrder = async (orderId: string, updates: Partial<ShopOrder>) => {
    const now = Date.now();
    let updatedFull: ShopOrder | null = null;
    setShopOrders((prev) => {
      const next = prev.map((o) => {
        if (o.id !== orderId) return o;
        updatedFull = stripUndefinedFields({ ...o, ...updates, updatedAt: now });
        return updatedFull;
      });
      try { localStorage.setItem('sticky_shop_orders', JSON.stringify(next)); } catch (e) {}
      return next;
    });
    try {
      await fetch(`/api/shop/orders/${encodeURIComponent(orderId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
    } catch (e) {}
    if (isFirebaseAuthed && isAdminEmail(currentUserEmail) && updatedFull) {
      try {
        await setDoc(doc(db, 'shop_orders', orderId), sanitizeForFirestore(updatedFull), { merge: true });
      } catch (e) {
        console.warn('Could not update shop_orders in Firestore:', e);
      }
    }
  };

  const handleDeleteShopOrder = async (orderId: string) => {
    setShopOrders((prev) => {
      const next = prev.filter((o) => o.id !== orderId);
      try { localStorage.setItem('sticky_shop_orders', JSON.stringify(next)); } catch (e) {}
      return next;
    });
    try {
      await fetch(`/api/shop/orders/${encodeURIComponent(orderId)}`, {
        method: 'DELETE',
      });
    } catch (e) {}
    if (isFirebaseAuthed && isAdminEmail(currentUserEmail)) {
      try {
        await deleteDoc(doc(db, 'shop_orders', orderId));
      } catch (e) {
        console.warn('Could not delete shop_orders from Firestore:', e);
      }
    }
  };

  // Expose global navigators for Header & Footer components
  if (typeof window !== 'undefined') {
    (window as any).__onOpenMailClub = handleOpenMailClub;
    (window as any).__onOpenPostOffice = handleOpenPostOffice;
    (window as any).__onOpenAdvent = handleOpenAdvent;
    (window as any).__onOpenHome = handleOpenHome;
    (window as any).__onOpenGames = handleOpenGames;
    (window as any).__onOpenContact = handleOpenContact;
    (window as any).__onOpenShop = handleOpenShop;
    (window as any).__onOpenShopBV = handleOpenShopBV;
    (window as any).__onOpenShopProductInBV = handleOpenShopProductInBV;
    (window as any).__onOpenLegalPage = handleOpenLegalPage;
    (window as any).__onOpenRetraction = handleOpenRetraction;
    (window as any).__onOpenTracking = handleOpenTracking;
    (window as any).__onOpenNewsletter = handleOpenNewsletter;
    (window as any).__onOpenAccount = handleOpenAccount;
    (window as any).__onOpenBlog = () => handleOpenBlog(null);
    (window as any).__onOpenFaq = handleOpenFaq;
    (window as any).__onOpenGiftCard = () => {
      (window as any).__pendingOpenGiftCard = true;
      handleOpenShop('all');
      window.dispatchEvent(new Event('sk-open-gift-card'));
    };
    (window as any).__skPrefetchRoute = (route: string) => {
      switch (route) {
        case 'contact':
          loadContactPage().catch(() => null);
          break;
        case 'shop':
          loadShopPortal().catch(() => null);
          break;
        case 'mailclub':
          loadMailClubPage().catch(() => null);
          break;
        case 'blog':
          loadBlogPortal().catch(() => null);
          break;
        case 'faq':
          loadShopFaqPage().catch(() => null);
          break;
        case 'valbrume':
          loadValbrumeMapPortal().catch(() => null);
          break;
        case 'home':
          loadHomePage().catch(() => null);
          break;
        case 'poste':
          loadPostOfficePortal().catch(() => null);
          break;
        case 'avent':
          loadAdventCalendarPortal().catch(() => null);
          break;
        case 'account':
        case 'legal':
        case 'tracking':
        case 'retraction':
        case 'newsletter':
          loadCustomerViews().catch(() => null);
          break;
        default:
          break;
      }
    };
  }

  const stripUndefinedFields = <T extends Record<string, any>>(obj: T): T => {
    const clean: Record<string, any> = {};
    Object.entries(obj).forEach(([k, v]) => {
      if (v !== undefined) clean[k] = v;
    });
    return clean as T;
  };

  const handleSaveAdventDay = async (dayItem: AdventDay) => {
    const baseWithTs: AdventDay = stripUndefinedFields({
      ...dayItem,
      updatedAt: Date.now(),
    });
    const slimmed = await deepCompressEmbeddedImages(baseWithTs, {
      maxDimension: 820,
      quality: 0.74,
    }).catch(() => ({ data: baseWithTs, changed: false, savedBytes: 0, compressedCount: 0 }));
    const withTs = slimmed.data;

    setAdventDays((prev) => {
      const exists = prev.some((d) => d.day === withTs.day);
      const next = exists
        ? prev.map((d) => (d.day === withTs.day ? withTs : d))
        : [...prev, withTs];
      const sorted = next.sort((a, b) => a.day - b.day);
      try {
        localStorage.setItem('mailclub_advent_days', JSON.stringify(sorted));
      } catch (e) {}
      return sorted;
    });

    try {
      await fetch('/api/advent-days', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dayItem: withTs }),
      });
    } catch (e) {}

    if (isFirebaseAuthed && currentUserEmail && isAdminEmail(currentUserEmail)) {
      try {
        await setDoc(doc(db, 'advent_days', withTs.id), withTs);
      } catch (e) {
        console.warn('Firestore advent_days save error:', e);
      }
    }
  };

  const handleSaveAdventSettings = async (nextSettings: AdventCalendarSettings) => {
    const withTs: AdventCalendarSettings = stripUndefinedFields({
      ...DEFAULT_ADVENT_SETTINGS,
      ...nextSettings,
      updatedAt: Date.now(),
    });
    setAdventSettings(withTs);
    try {
      localStorage.setItem('mailclub_advent_settings', JSON.stringify(withTs));
    } catch (e) {}

    try {
      await fetch('/api/advent-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings: withTs }),
      });
    } catch (e) {}

    if (isFirebaseAuthed && currentUserEmail && isAdminEmail(currentUserEmail)) {
      try {
        await setDoc(doc(db, 'advent_settings', 'global'), withTs);
        void invalidateServerPublicSnapshot(() => auth.currentUser?.getIdToken());
      } catch (e) {
        console.warn('Firestore advent_settings save error:', e);
      }
    }
  };

  const handleImportAdventDays = async (
    importedDays: AdventDay[],
    settingsPatch?: Partial<AdventCalendarSettings>
  ) => {
    const nowTs = Date.now();
    const cleaned = importedDays
      .filter((d) => d && d.day >= 1 && d.day <= 24)
      .map((d) =>
        stripUndefinedFields({
          ...d,
          id: d.id || `day-${d.day}`,
          updatedAt: nowTs,
        })
      );

    if (cleaned.length === 0) return;

    setAdventDays((prev) => {
      const byDay = new Map<number, AdventDay>();
      prev.forEach((item) => {
        if (item && item.day >= 1 && item.day <= 24) {
          byDay.set(item.day, item);
        }
      });
      cleaned.forEach((item) => {
        byDay.set(item.day, item);
      });
      const sorted = Array.from(byDay.values()).sort((a, b) => a.day - b.day);
      try {
        localStorage.setItem('mailclub_advent_days', JSON.stringify(sorted));
      } catch (e) {}
      return sorted;
    });

    try {
      await fetch('/api/advent-days/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ days: cleaned }),
      });
    } catch (e) {}

    if (isFirebaseAuthed && currentUserEmail && isAdminEmail(currentUserEmail)) {
      try {
        await Promise.all(
          cleaned.map((dayItem) => setDoc(doc(db, 'advent_days', dayItem.id), dayItem))
        );
      } catch (e) {
        console.warn('Firestore bulk advent_days save error:', e);
      }
    }

    if (settingsPatch && Object.keys(settingsPatch).length > 0) {
      await handleSaveAdventSettings({
        ...adventSettings,
        ...settingsPatch,
      });
    }
  };

  const handleRecordAdventOpen = async (dayItem: AdventDay) => {
    const now = new Date();
    const todayKey =
      now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
    const targetYear = adventSettings.year || 2026;
    const targetMonth = adventSettings.month || 12;
    const doorKey = targetYear * 10000 + targetMonth * 100 + dayItem.day;
    if (adventSettings.unlockMode !== 'preview_all' && todayKey < doorKey) {
      return;
    }

    const alreadyOpened = openedAdventDays.includes(dayItem.day);
    if (alreadyOpened) return;

    const nextOpened = Array.from(new Set([...openedAdventDays, dayItem.day])).sort((a, b) => a - b);
    setOpenedAdventDays(nextOpened);
    try {
      localStorage.setItem('mailclub_advent_opened_2026', JSON.stringify(nextOpened));
    } catch (e) {}

    const logRecord: AdventOpenLog = stripUndefinedFields({
      id: `alog-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      day: dayItem.day,
      dayTitle: dayItem.title,
      visitorEmail: currentUserEmail || (userFirstName ? `Invité (${userFirstName})` : 'Visiteur anonyme'),
      openedAt: Date.now(),
    });

    setAdventLogs((prev) => {
      const next = [logRecord, ...prev];
      try {
        localStorage.setItem('mailclub_advent_logs', JSON.stringify(next));
      } catch (e) {}
      return next;
    });

    try {
      await fetch('/api/advent-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ log: logRecord }),
      });
    } catch (e) {}

    try {
      await setDoc(doc(db, 'advent_logs', logRecord.id), logRecord);
    } catch (e) {}
  };

  const renderGlobalCartDrawer = () => {
    const matchedCust = currentUserEmail
      ? shopCustomers.find((c) => c.email.toLowerCase() === currentUserEmail.toLowerCase())
      : undefined;
    const customerFirstName =
      matchedCust?.firstName?.trim() ||
      matchedCust?.fullName?.trim().split(/\s+/)[0] ||
      userFirstName ||
      '';

    return (
      <>
        <ShopSlideCartDrawer
          isOpen={isGlobalCartDrawerOpen}
          cart={shopCart}
          wishlist={shopWishlist}
          products={shopProductsWithGiftCard}
          settings={shopSettings}
          lastAddedProductId={globalLastAddedProductId}
          hideFloatingHandle={false}
          onOpen={() => setIsGlobalCartDrawerOpen(true)}
          onClose={() => setIsGlobalCartDrawerOpen(false)}
          onAddToCart={(productId, variantId, qty) => {
            handleAddToShopCart(productId, variantId, qty);
            setGlobalLastAddedProductId(productId);
            setIsGlobalCartDrawerOpen(true);
          }}
          onUpdateQty={handleUpdateShopCartQty}
          onRemoveItem={handleRemoveFromShopCart}
          onEditBoxCartItem={(cartItem) => {
            setIsGlobalCartDrawerOpen(false);
            const targetProd = shopProductsWithGiftCard.find((p) => p.id === cartItem.productId);
            if (targetProd) {
              (window as any).__pendingEditBoxCartItem = cartItem;
              handleChangeShopTab('product', targetProd.slug || targetProd.id);
            }
          }}
          onToggleWishlist={handleToggleShopWishlist}
          onAddCartToWishlist={handleAddCartToShopWishlist}
          onRemoveFromWishlist={handleRemoveFromShopWishlist}
          onOpenSantaWishlist={() => {
            if (shopWishlist.length === 0 && shopCart.length > 0) {
              handleAddCartToShopWishlist();
            }
            setIsGlobalCartDrawerOpen(false);
            setIsGlobalSantaWishlistOpen(true);
          }}
          onSelectProduct={(prod) => {
            setIsGlobalCartDrawerOpen(false);
            if (prod.isGiftCard || prod.id === GIFT_CARD_PRODUCT_ID) {
              (window as any).__pendingOpenGiftCard = true;
              handleOpenShop('all');
              return;
            }
            handleChangeShopTab('product', prod.slug || prod.id);
          }}
          onOpenFullCart={() => {
            setIsGlobalCartDrawerOpen(false);
            handleOpenShop('cart');
          }}
          onProceedToCheckout={() => {
            setIsGlobalCartDrawerOpen(false);
            handleOpenShop('checkout');
          }}
        />
        {isGlobalSantaWishlistOpen && (
          <Suspense fallback={null}>
            <SantaWishlistModal
              isOpen={isGlobalSantaWishlistOpen}
              wishlist={shopWishlist}
              cart={shopCart}
              products={shopProductsWithGiftCard}
              settings={shopSettings}
              defaultFirstName={customerFirstName}
              defaultEmail={currentUserEmail}
              initialRecipientType="other"
              onClose={() => setIsGlobalSantaWishlistOpen(false)}
              onRemoveWishlistItem={(productId, variantId) =>
                handleRemoveFromShopWishlist(productId, variantId)
              }
              onAddCartToWishlist={handleAddCartToShopWishlist}
              onMoveWishlistToCart={(productId, variantId) => {
                handleAddToShopCart(productId, variantId, 1);
              }}
            />
          </Suspense>
        )}
        {guestMergeSummary && currentUserEmail && (
          <GuestMergeRecoveryModal
            summary={guestMergeSummary}
            userEmail={currentUserEmail}
            onSelectMode={async (mode) => {
              const res = await applyGuestMergeSelection(
                currentUserEmail,
                mode,
                adventureProgressMap
              );
              setAdventureProgressMap(res.mergedAdventureMap);
              setGuestMergeSummary(null);
            }}
            onClose={() => setGuestMergeSummary(null)}
          />
        )}
      </>
    );
  };

  // Fail-closed storefront shield: NEVER show hardcoded demo defaults (9€/16€ Mail Club,
  // unhidden modules, empty catalog) to public visitors if neither Edge/Server cache nor Firestore
  // nor localStorage has real published site data. Admins can always log in to bypass.
  const isProtectedPublicStorefrontRoute =
    subApp === 'home' ||
    subApp === 'shop' ||
    subApp === 'mailclub' ||
    subApp === 'contact' ||
    subApp === 'avent';
  const isAuthedAdminBypass = Boolean(currentUserEmail && isAdminEmail(currentUserEmail));

  if (isProtectedPublicStorefrontRoute && !hasRealSiteData && !isAuthedAdminBypass) {
    if (!isSiteBootstrapDone) {
      return (
        <div className="min-h-screen bg-[#FAF7F2] flex flex-col items-center justify-center p-6 text-center">
          <div className="w-10 h-10 rounded-full border-2 border-[#E5DDD0] border-t-[#B82E3D] animate-spin mb-4" />
          <p className="font-editorial text-lg font-bold text-[#1D3B31]">Sticky &amp; Kawaii</p>
          <p className="text-xs text-[#6E6258] mt-1">Chargement de l’atelier…</p>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-[#FAF7F2] flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-md w-full bg-white border border-[#E5DDD0] rounded-3xl p-8 shadow-sm space-y-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#B82E3D]">
            Sticky &amp; Kawaii
          </p>
          <h1 className="font-editorial text-2xl font-bold text-[#1D3B31]">
            L’atelier fait une courte pause technique
          </h1>
          <p className="text-sm text-[#5C534A] leading-relaxed">
            Notre boutique, nos créations illustrées et le Mail Club reviennent d’ici quelques instants.
            Merci beaucoup pour ta patience !
          </p>
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full sm:w-auto px-5 py-2.5 rounded-full bg-[#B82E3D] hover:bg-[#9E2432] text-white text-xs font-bold transition-colors cursor-pointer"
            >
              Actualiser la page
            </button>
            <a
              href="mailto:contact@stickyandkawaii.eu"
              className="w-full sm:w-auto px-5 py-2.5 rounded-full bg-[#FAF7F2] hover:bg-[#EFEAE1] text-[#1D3B31] border border-[#E5DDD0] text-xs font-semibold transition-colors"
            >
              Nous écrire
            </a>
          </div>
          <div className="pt-4 border-t border-[#F0E9DE]">
            <button
              type="button"
              onClick={() => setShowPostLoginModal(true)}
              className="text-[11px] text-[#8A7E72] hover:text-[#1D3B31] underline cursor-pointer"
            >
              Accès administratrice
            </button>
          </div>
        </div>

        {showPostLoginModal && (
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 cursor-pointer"
            onClick={() => setShowPostLoginModal(false)}
          >
            <div className="w-full max-w-md cursor-default" onClick={(e) => e.stopPropagation()}>
              <Suspense fallback={null}>
                <LoginScreen
                  initialMode="login"
                  onLogin={(email, _isNew, firstName) => {
                    const cleanEmail = email.trim().toLowerCase();
                    setCurrentUserEmail(cleanEmail);
                    try {
                      localStorage.setItem('gazette_user_email', cleanEmail);
                      if (firstName) {
                        setUserFirstName(firstName);
                        localStorage.setItem(`gazette_user_first_name_${cleanEmail}`, firstName);
                      }
                    } catch {}
                    setShowPostLoginModal(false);
                  }}
                  onClose={() => setShowPostLoginModal(false)}
                />
              </Suspense>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (subApp === 'avent') {
    return (
      <>
        <AdventCalendarPortal
          days={adventDays}
          settings={adventSettings}
          logs={adventLogs}
          openedDays={openedAdventDays}
          games={games}
          currentUserEmail={currentUserEmail}
          isSubscriber={isUserSubscriber(currentUserEmail)}
          initialSelectedDay={activeAdventDayNum}
          onSelectDayHash={(day) => {
            setActiveAdventDayNum(day);
            navigateToPath(day ? `/avent/${day}` : '/avent', { silent: true });
          }}
          onOpenDay={handleRecordAdventOpen}
          onSaveDay={handleSaveAdventDay}
          onImportDays={handleImportAdventDays}
          onSaveSettings={handleSaveAdventSettings}
          onSwitchToGames={handleOpenGames}
          onSwitchToPostOffice={handleOpenPostOffice}
          onSwitchToMailClub={handleOpenMailClub}
          onOpenLoginModal={() => setShowPostLoginModal(true)}
          onPlayGame={(game) => {
            setActiveAdventDayNum(null);
            setSubApp('games');
            setPlayingGame(game);
            navigateToPath(`/jeu/${encodeURIComponent(game.shortCode || game.id.replace('game-', ''))}`, { silent: true });
          }}
        />
        {renderGlobalCartDrawer()}
        {showPostLoginModal && (
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 cursor-pointer"
            onClick={() => setShowPostLoginModal(false)}
          >
            <div
              className="w-full max-w-md cursor-default"
              onClick={(e) => e.stopPropagation()}
            >
              <Suspense fallback={null}>
                <LoginScreen
                  initialMode="login"
                  onLogin={(email, _isNew, firstName) => {
                    const cleanEmail = email.trim().toLowerCase();
                    setCurrentUserEmail(cleanEmail);
                    try {
                      localStorage.setItem('gazette_user_email', cleanEmail);
                      if (firstName) {
                        setUserFirstName(firstName);
                        localStorage.setItem(`gazette_user_first_name_${cleanEmail}`, firstName);
                      }
                    } catch (e) {}
                    setShowPostLoginModal(false);
                  }}
                  onClose={() => setShowPostLoginModal(false)}
                />
              </Suspense>
            </div>
          </div>
        )}
      </>
    );
  }

  const renderSubscribeModal = () => {
    if (!subscribeModalState) return null;
    const cleanEmail = (auth.currentUser?.email || currentUserEmail || '').trim().toLowerCase();
    const matchedCust = cleanEmail
      ? shopCustomers.find((c) => c.email.toLowerCase() === cleanEmail)
      : undefined;
    return (
      <Suspense fallback={null}>
        <MailClubSubscribeModal
          formula={subscribeModalState.formula}
          initialPlanType={subscribeModalState.initialPlan}
          editionId={subscribeModalState.editionId}
          editionMonthKey={subscribeModalState.editionMonthKey}
          mailClubSettings={mailClubSettings}
          settings={shopSettings}
          prefillEmail={cleanEmail}
          prefillCustomer={matchedCust?.shippingAddress}
          userUid={auth.currentUser?.uid}
          onClose={() => setSubscribeModalState(null)}
          onSubscriptionCreated={handleSaveShopSubscription}
          onSaveCustomerProfile={handleSaveShopCustomer}
          onNavigateToAccount={() => {
            setSubscribeModalState(null);
            handleOpenAccount();
          }}
          onNavigateToPostOffice={() => {
            setSubscribeModalState(null);
            handleOpenPostOffice();
          }}
          onNavigateToGames={() => {
            setSubscribeModalState(null);
            handleOpenGames();
          }}
          onOpenLegalPage={(slug) => {
            setSubscribeModalState(null);
            handleOpenLegalPage(slug);
          }}
        />
      </Suspense>
    );
  };

  if (subApp === 'mailclub') {
    return (
      <>
        <MailClubPage
          settings={mailClubSettings}
          storeSettings={shopSettings}
          currentUserEmail={currentUserEmail}
          isSubscriber={isUserSubscriber(currentUserEmail)}
          onSaveSettings={handleSaveMailClubSettings}
          onSwitchToGames={handleOpenGames}
          onSwitchToPostOffice={handleOpenPostOffice}
          onSwitchToAccount={handleOpenAccount}
          onSwitchToAdvent={handleOpenAdvent}
          onOpenLoginModal={() => setShowPostLoginModal(true)}
          onSubscribeFormula={(formula, initialPlan, editionContext) =>
            setSubscribeModalState({
              formula,
              initialPlan,
              editionId: editionContext?.editionId,
              editionMonthKey: editionContext?.editionMonthKey,
            })
          }
        />
        {renderSubscribeModal()}
        {renderGlobalCartDrawer()}
      </>
    );
  }

  if (subApp === 'valbrume') {
    return (
      <>
        <Suspense
          fallback={
            <div className="min-h-screen flex items-center justify-center bg-[#F6F1E5] text-[#5F5347] text-sm font-medium">
              Chargement du plan de Valbrume…
            </div>
          }
        >
          <ValbrumeMapPortal
            currentUserEmail={currentUserEmail}
            isSubscriber={isUserSubscriber(currentUserEmail)}
            subscriptions={shopSubscriptions}
            onSaveSubscription={handleSaveShopSubscription}
            onOpenMailClub={handleOpenMailClub}
            onOpenGames={handleOpenGames}
            onOpenPostOffice={handleOpenPostOffice}
            onOpenAdvent={handleOpenAdvent}
            onOpenHome={handleOpenHome}
            onOpenContact={handleOpenContact}
            onOpenShop={handleOpenShop}
            onOpenShopBV={() => handleOpenShop('bv')}
            onOpenBlog={handleOpenBlog}
            onOpenFaq={handleOpenFaq}
            onOpenAccount={handleOpenAccount}
          />
        </Suspense>
        {renderGlobalCartDrawer()}
      </>
    );
  }

  if (subApp === 'home' || subApp === 'home_draft') {
    const isAdminForHome = isAdminEmail(currentUserEmail);
    const isPrivateDraftActive = subApp === 'home_draft' && isAdminForHome;
    const effectiveHomeSettings = isPrivateDraftActive
      ? homeDraftSettings || homeSettings
      : homeSettings;

    return (
      <>
        <Suspense
          fallback={
            <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center p-6">
              <div className="w-8 h-8 rounded-full border-2 border-[#E5DDD0] border-t-[#B82E3D] animate-spin" />
            </div>
          }
        >
          <HomePage
          key={isPrivateDraftActive ? 'home-draft-workspace' : 'home-live-public'}
          isDraftWorkspace={isPrivateDraftActive}
          settings={effectiveHomeSettings}
          isSettingsLoading={
            isPrivateDraftActive
              ? isHomeDraftLoading && !homeDraftSettings
              : !isHomeSettingsHydrated
          }
          mailClubSettings={mailClubSettings}
          storeSettings={shopSettings}
          shopProducts={shopProducts}
          currentUserEmail={currentUserEmail}
          isSubscriber={isUserSubscriber(currentUserEmail)}
          adventDays={adventDays}
          adventSettings={adventSettings}
          adventOpenedDays={openedAdventDays}
          games={games}
          onOpenAdventDay={handleRecordAdventOpen}
          onSaveAdventDay={isPrivateDraftActive ? undefined : handleSaveAdventDay}
          onPlayGame={(game) => {
            setSubApp('games');
            setPlayingGame(game);
            navigateToPath(`/jeu/${encodeURIComponent(game.shortCode || game.id.replace('game-', ''))}`, { silent: true });
          }}
          onSaveSettings={
            isPrivateDraftActive ? handleSaveHomeDraftSettings : handleSaveHomeSettings
          }
          onSaveShopSettings={handleSaveShopSettings}
          onSaveMailClubSettings={isPrivateDraftActive ? undefined : handleSaveMailClubSettings}
          onSaveShopProduct={isPrivateDraftActive ? undefined : handleSaveShopProduct}
          onSwitchToGames={handleOpenGames}
          onSwitchToPostOffice={handleOpenPostOffice}
          onSwitchToMailClub={handleOpenMailClub}
          onSwitchToAdvent={handleOpenAdvent}
          onSwitchToShop={() => handleOpenShop('all')}
          onOpenShopProduct={(slugOrId) => handleChangeShopTab('product', slugOrId)}
          onAddBoxToCart={(boxItem, replaceLineId) => {
            handleAddBoxToShopCart(boxItem, replaceLineId);
            setGlobalLastAddedProductId(boxItem.productId);
            setIsGlobalCartDrawerOpen(true);
          }}
          onOpenCart={() => setIsGlobalCartDrawerOpen(true)}
          onOpenShopBV={handleOpenShopBV}
          onOpenProductInBV={handleOpenShopProductInBV}
          onOpenHomeDraft={isAdminForHome && !isPrivateDraftActive ? handleOpenHomeDraft : undefined}
          onSwitchToLiveHome={isPrivateDraftActive ? handleOpenHome : undefined}
          onResetDraftFromLive={isPrivateDraftActive ? handleResetHomeDraftFromLive : undefined}
          onPublishDraftToLive={isPrivateDraftActive ? handlePublishHomeDraftToLive : undefined}
          onOpenLoginModal={() => setShowPostLoginModal(true)}
          onSubscribeFormula={(formula, initialPlan, editionContext) =>
            setSubscribeModalState({
              formula,
              initialPlan,
              editionId: editionContext?.editionId,
              editionMonthKey: editionContext?.editionMonthKey,
            })
          }
          />
        </Suspense>
        {renderSubscribeModal()}
        {renderGlobalCartDrawer()}
        {showPostLoginModal && (
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 cursor-pointer"
            onClick={() => setShowPostLoginModal(false)}
          >
            <div
              className="w-full max-w-md cursor-default"
              onClick={(e) => e.stopPropagation()}
            >
              <Suspense fallback={null}>
                <LoginScreen
                  initialMode="login"
                  onLogin={(email, _isNew, firstName) => {
                    const cleanEmail = email.trim().toLowerCase();
                    setCurrentUserEmail(cleanEmail);
                    try {
                      localStorage.setItem('gazette_user_email', cleanEmail);
                      if (firstName) {
                        setUserFirstName(firstName);
                        localStorage.setItem(`gazette_user_first_name_${cleanEmail}`, firstName);
                      }
                    } catch (e) {}
                    setShowPostLoginModal(false);
                  }}
                  onClose={() => setShowPostLoginModal(false)}
                />
              </Suspense>
            </div>
          </div>
        )}
      </>
    );
  }

  if (subApp === 'contact') {
    return (
      <>
        <ContactPage
          currentUserEmail={currentUserEmail}
          isSubscriber={isUserSubscriber(currentUserEmail)}
          settings={contactSettings}
          shopSettings={shopSettings}
          onSaveSettings={handleSaveContactSettings}
          onCreateSupportTicket={handleSaveShopTicket}
          onOpenRetraction={handleOpenRetraction}
          onOpenTracking={handleOpenTracking}
          onSwitchToHome={handleOpenHome}
          onSwitchToMailClub={handleOpenMailClub}
          onSwitchToPostOffice={handleOpenPostOffice}
          onSwitchToGames={handleOpenGames}
          onSwitchToAdvent={handleOpenAdvent}
        />
        {renderGlobalCartDrawer()}
      </>
    );
  }

  if (subApp === 'blog') {
    return (
      <>
        <BlogPortal
          currentUserEmail={currentUserEmail}
          isSubscriber={isUserSubscriber(currentUserEmail)}
          initialArticleSlug={activeBlogSlug}
          settings={shopSettings}
          onSaveSettings={handleSaveShopSettings}
          onSwitchToHome={handleOpenHome}
          onSwitchToShop={(tab) => handleOpenShop(tab || 'all')}
          onSwitchToMailClub={handleOpenMailClub}
          onSwitchToPostOffice={handleOpenPostOffice}
          onSwitchToGames={handleOpenGames}
          onSwitchToAdvent={handleOpenAdvent}
          onSwitchToContact={handleOpenContact}
        />
        {renderGlobalCartDrawer()}
      </>
    );
  }

  if (subApp === 'faq') {
    return (
      <>
        <ShopFaqPage
          settings={shopSettings}
          currentUserEmail={currentUserEmail}
          isSubscriber={isUserSubscriber(currentUserEmail)}
          onSaveSettings={handleSaveShopSettings}
          onSwitchToHome={handleOpenHome}
          onSwitchToShop={(tab) => handleOpenShop(tab || 'all')}
          onSwitchToMailClub={handleOpenMailClub}
          onSwitchToPostOffice={handleOpenPostOffice}
          onSwitchToGames={handleOpenGames}
          onSwitchToAdvent={handleOpenAdvent}
          onSwitchToContact={handleOpenContact}
          onSwitchToBlog={() => handleOpenBlog(null)}
          onSwitchToAccount={handleOpenAccount}
          onOpenAdminFaq={() => handleOpenShopBV('faq')}
        />
        {renderGlobalCartDrawer()}
      </>
    );
  }

  if (subApp === 'legal') {
    return (
      <>
        <LegalPageView
          slug={activeLegalSlug}
          settings={shopSettings}
          currentUserEmail={currentUserEmail}
          isSubscriber={isUserSubscriber(currentUserEmail)}
          onSaveSettings={handleSaveShopSettings}
          onSelectLegalSlug={handleOpenLegalPage}
          onOpenShopBV={handleOpenShopBV}
          onOpenRetraction={handleOpenRetraction}
          onSwitchToHome={handleOpenHome}
          onSwitchToMailClub={handleOpenMailClub}
          onSwitchToPostOffice={handleOpenPostOffice}
          onSwitchToGames={handleOpenGames}
          onSwitchToAdvent={handleOpenAdvent}
          onSwitchToContact={handleOpenContact}
          onSwitchToShop={() => handleOpenShop('all')}
        />
        {renderGlobalCartDrawer()}
      </>
    );
  }

  if (subApp === 'retraction') {
    return (
      <>
        <RetractionPageView
          orders={shopOrders}
          settings={shopSettings}
          currentUserEmail={currentUserEmail}
          isSubscriber={isUserSubscriber(currentUserEmail)}
          onSaveSettings={handleSaveShopSettings}
          onCreateReturnCase={handleSaveShopReturnCase}
          onUpdateOrder={handleUpdateShopOrder}
          onSwitchToHome={handleOpenHome}
          onSwitchToMailClub={handleOpenMailClub}
          onSwitchToPostOffice={handleOpenPostOffice}
          onSwitchToGames={handleOpenGames}
          onSwitchToAdvent={handleOpenAdvent}
          onSwitchToContact={handleOpenContact}
          onSwitchToShop={() => handleOpenShop('all')}
        />
        {renderGlobalCartDrawer()}
      </>
    );
  }

  if (subApp === 'tracking') {
    return (
      <>
        <OrderTrackingView
          orders={shopOrders}
          settings={shopSettings}
          currentUserEmail={currentUserEmail}
          isSubscriber={isUserSubscriber(currentUserEmail)}
          onSaveSettings={handleSaveShopSettings}
          onRequestCancellation={handleRequestOrderCancellation}
          onOpenRetraction={handleOpenRetraction}
          onSwitchToHome={handleOpenHome}
          onSwitchToMailClub={handleOpenMailClub}
          onSwitchToPostOffice={handleOpenPostOffice}
          onSwitchToGames={handleOpenGames}
          onSwitchToAdvent={handleOpenAdvent}
          onSwitchToContact={handleOpenContact}
          onSwitchToShop={() => handleOpenShop('all')}
        />
        {renderGlobalCartDrawer()}
      </>
    );
  }

  if (subApp === 'newsletter') {
    return (
      <>
        <NewsletterPageView
          subscribers={shopNewsletter}
          settings={shopSettings}
          currentUserEmail={currentUserEmail}
          isSubscriber={isUserSubscriber(currentUserEmail)}
          onSaveSettings={handleSaveShopSettings}
          onSaveSubscriber={handleSaveShopNewsletter}
          onSwitchToHome={handleOpenHome}
          onSwitchToMailClub={handleOpenMailClub}
          onSwitchToPostOffice={handleOpenPostOffice}
          onSwitchToGames={handleOpenGames}
          onSwitchToAdvent={handleOpenAdvent}
          onSwitchToContact={handleOpenContact}
          onSwitchToShop={() => handleOpenShop('all')}
        />
        {renderGlobalCartDrawer()}
      </>
    );
  }

  if (subApp === 'account') {
    return (
      <>
        <CustomerAccountView
          orders={shopOrders}
          subscriptions={shopSubscriptions}
          shopSettings={shopSettings}
          customers={shopCustomers}
          newsletterSubscribers={shopNewsletter}
          completedPostLogs={postLogs.filter(
            (l) =>
              Boolean(currentUserEmail) &&
              (l.visitorEmail || '').trim().toLowerCase() === currentUserEmail.trim().toLowerCase()
          )}
          currentUserEmail={currentUserEmail}
          isSubscriber={isUserSubscriber(currentUserEmail)}
          onSaveCustomer={handleSaveShopCustomer}
          onSaveSubscription={handleSaveShopSubscription}
          onSaveNewsletterSubscriber={handleSaveShopNewsletter}
          onRequestCancellation={handleRequestOrderCancellation}
          onOpenRetraction={handleOpenRetraction}
          onSwitchToHome={handleOpenHome}
          onSwitchToMailClub={handleOpenMailClub}
          onSwitchToPostOffice={handleOpenPostOffice}
          onSwitchToGames={handleOpenGames}
          onSwitchToAdvent={handleOpenAdvent}
          onSwitchToContact={handleOpenContact}
          onSwitchToShop={() => handleOpenShop('all')}
        />
        {renderGlobalCartDrawer()}
      </>
    );
  }

  if (subApp === 'shop') {
    return (
      <ShopPortal
        products={shopProducts}
        settings={shopSettings}
        homeSettings={homeSettings}
        contactSettings={contactSettings}
        mailClubSettings={mailClubSettings}
        orders={shopOrders}
        subscriptions={shopSubscriptions}
        customers={shopCustomers}
        newsletterSubscribers={shopNewsletter}
        supportTickets={shopSupportTickets}
        returnCases={shopReturnCases}
        cart={shopCart}
        wishlist={shopWishlist}
        activeTab={shopTab}
        selectedProductSlug={selectedShopProductSlug}
        currentUserEmail={currentUserEmail}
        isSubscriber={isUserSubscriber(currentUserEmail)}
        isFirebaseAuthed={isFirebaseAuthed}
        isWinterTheme={(shopSettings.siteTheme || 'noel') !== 'classique'}
        bvOpenRequest={bvOpenRequest}
        onChangeTab={handleChangeShopTab}
        onAddToCart={handleAddToShopCart}
        onAddBoxToCart={handleAddBoxToShopCart}
        onUpdateCartQty={handleUpdateShopCartQty}
        onRemoveFromCart={handleRemoveFromShopCart}
        onToggleWishlist={handleToggleShopWishlist}
        onAddCartToWishlist={handleAddCartToShopWishlist}
        onRemoveFromWishlist={handleRemoveFromShopWishlist}
        onOrderConfirmed={async (ord, updatedProds) => {
          await handleOrderConfirmed(ord, updatedProds);
          try { creditOrderLoyalty(ord, shopSettings.loyaltySettings); } catch (e) {}
          const cleanEmail = ord.customer.email.trim().toLowerCase();
          if (cleanEmail) {
            const existing = shopCustomers.find((c) => c.email.toLowerCase() === cleanEmail);
            const rawParts = (ord.customer.fullName || existing?.fullName || '').trim().split(/\s+/);
            const firstName = existing?.firstName || (rawParts.length > 1 ? rawParts[0] : (ord.customer.fullName || ''));
            const lastName = existing?.lastName || (rawParts.length > 1 ? rawParts.slice(1).join(' ') : '');
            await handleSaveShopCustomer({
              ...(existing || {
                id: `cust_${cleanEmail.replace(/[^a-z0-9]/g, '_')}`,
                email: cleanEmail,
                createdAt: Date.now(),
              }),
              firstName,
              lastName,
              fullName: ord.customer.fullName || existing?.fullName || cleanEmail,
              phone: ord.customer.phone || existing?.phone,
              shippingAddress: ord.customer,
              updatedAt: Date.now(),
            });
          }
        }}
        onSaveProduct={handleSaveShopProduct}
        onBulkImportProducts={handleBulkImportShopProducts}
        onDeleteProduct={handleDeleteShopProduct}
        onSyncServerProducts={handleSyncServerProducts}
        onSaveSettings={handleSaveShopSettings}
        onUpdateOrder={handleUpdateShopOrder}
        onDeleteOrder={handleDeleteShopOrder}
        onSaveSubscription={handleSaveShopSubscription}
        onDeleteSubscription={handleDeleteShopSubscription}
        onReloadSubscriptions={handleReloadShopSubscriptions}
        onSaveCustomer={handleSaveShopCustomer}
        onDeleteCustomerData={handleDeleteShopCustomerData}
        onGiftCardCodesIssued={handleGiftCardCodesIssued}
        onSaveNewsletterSubscriber={handleSaveShopNewsletter}
        onSaveSupportTicket={handleSaveShopTicket}
        onDeleteSupportTicket={handleDeleteShopTicket}
        onSaveReturnCase={handleSaveShopReturnCase}
        onRestoreFromCloudBackup={handleRestoreFromCloudBackup}
        allDocsWeightStats={allDocsWeightStats}
        onOptimizeAllFirestoreDocs={handleOptimizeAllFirestoreDocs}
        lastSyncTime={lastSyncTime}
        isSyncingCloud={isSyncingCloud}
        isRestoringCloud={isRestoringCloud}
        onManualCloudSync={handleManualCloudSync}
        onManualCloudRestore={handleManualCloudRestore}
        onExportGamesJson={handleExportJson}
        onImportGamesJson={handleImportJson}
        onOpenAccount={handleOpenAccount}
        onOpenTracking={handleOpenTracking}
        onOpenRetraction={handleOpenRetraction}
        onOpenLegalPage={handleOpenLegalPage}
        onSwitchToHome={handleOpenHome}
        onSwitchToMailClub={handleOpenMailClub}
        onSwitchToPostOffice={handleOpenPostOffice}
        onSwitchToGames={handleOpenGames}
        onSwitchToAdvent={handleOpenAdvent}
        onSwitchToContact={handleOpenContact}
      />
    );
  }

  if (subApp === 'poste') {
    return (
      <>
        <PostOfficePortal
          interactions={postInteractions}
          logs={postLogs}
          settings={postSettings}
          currentUserEmail={currentUserEmail}
          isSubscriber={isUserSubscriber(currentUserEmail)}
          isResidentSubscriber={(() => {
            const clean = (currentUserEmail || '').trim().toLowerCase();
            if (!clean) return false;
            if (isAdminEmail(clean)) return true;
            return shopSubscriptions.some((s) => {
              const subEmail = (s.customerEmail || s.customer?.email || '').trim().toLowerCase();
              if (subEmail !== clean || s.status !== 'active') return false;
              const hay = `${s.formulaId || ''} ${s.formulaName || ''}`.toLowerCase();
              return (
                hay.includes('résident') ||
                hay.includes('resident') ||
                hay.includes('mousquetaire') ||
                hay.includes('2')
              );
            });
          })()}
          activeInteraction={activePostInteraction}
          onSelectInteraction={(item) => {
            setActivePostInteraction(item);
            if (item) {
              navigateToPath(`/poste/${encodeURIComponent(item.shortCode || item.id)}`, { silent: true });
            } else {
              navigateToPath('/poste', { silent: true });
            }
          }}
          onSaveInteraction={handleSavePostInteraction}
          onDeleteInteraction={handleDeletePostInteraction}
          onToggleDraft={handleTogglePostDraft}
          onRecordUnlock={handleRecordPostUnlock}
          onSaveSettings={handleSavePostSettings}
          onSwitchToGames={handleOpenGames}
          onSwitchToMailClub={handleOpenMailClub}
          onSwitchToAdvent={handleOpenAdvent}
          onOpenLoginModal={() => setShowPostLoginModal(true)}
        />
        {renderGlobalCartDrawer()}
        {showPostLoginModal && (
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 cursor-pointer"
            onClick={() => setShowPostLoginModal(false)}
          >
            <div
              className="w-full max-w-md cursor-default"
              onClick={(e) => e.stopPropagation()}
            >
              <Suspense fallback={null}>
                <LoginScreen
                  initialMode="login"
                  onLogin={(email, _isNew, firstName) => {
                    const cleanEmail = email.trim().toLowerCase();
                    setCurrentUserEmail(cleanEmail);
                    try {
                      localStorage.setItem('gazette_user_email', cleanEmail);
                      if (firstName) {
                        setUserFirstName(firstName);
                        localStorage.setItem(`gazette_user_first_name_${cleanEmail}`, firstName);
                      }
                    } catch (e) {}
                    setShowPostLoginModal(false);
                  }}
                  onClose={() => setShowPostLoginModal(false)}
                />
              </Suspense>
            </div>
          </div>
        )}
      </>
    );
  }

  // ==========================================
  // VIEW 1: DIRECT SINGLE GAME PORTAL (FOR GUEST OR MEMBER WITH DIRECT LINK)
  // ==========================================
  if (!playingGame && resolvingGameCode) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-[#EDF4F8] via-[#FAF6F4] to-[#F6EFE9] flex flex-col items-center justify-center p-6 text-center select-none font-sans">
        <div className="bg-white/95 px-8 py-7 rounded-3xl border border-[#EFE2D5] shadow-md max-w-sm w-full">
          <div className="w-10 h-10 mx-auto mb-3 rounded-full border-3 border-[#E6B84D]/30 border-t-[#1D5E46] animate-spin" />
          <h2 className="text-base font-black text-[#173E34] mb-1">Chargement de ton étape…</h2>
          <p className="text-xs text-[#6B5A4D] font-medium">
            Récupération du véritable jeu en cours.
          </p>
        </div>
      </div>
    );
  }

  if (playingGame) {
    const isReleased = isGameReleased(playingGame);
    const isAdmin = currentUserEmail && isAdminEmail(currentUserEmail);

    // Resolve active adventure context even after a full browser refresh on /jeu/:code
    const matchesStepGame = (stepGameId: string, g: GameItem) => {
      if (!stepGameId || !g) return false;
      const a = stepGameId.trim().toLowerCase();
      const b = String(g.id || '').trim().toLowerCase();
      const s = String(g.shortCode || '').trim().toLowerCase();
      return a === b || a === s || a.replace(/^game-/, '') === b.replace(/^game-/, '');
    };
    const explicitActiveAdventure = activeAdventureId
      ? adventures.find(
          (a) =>
            a.id === activeAdventureId &&
            a.steps.some((s) => matchesStepGame(s.gameId, playingGame))
        ) || null
      : null;
    const inferredActiveAdventure =
      explicitActiveAdventure ||
      adventures.find((a) => a.steps.some((s) => matchesStepGame(s.gameId, playingGame))) ||
      null;
    const currentActiveAdventure = inferredActiveAdventure;
    const resolvedActiveStepId =
      currentActiveAdventure && activeAdventureStepId && currentActiveAdventure.steps.some((s) => s.id === activeAdventureStepId && matchesStepGame(s.gameId, playingGame))
        ? activeAdventureStepId
        : currentActiveAdventure?.steps.find((s) => matchesStepGame(s.gameId, playingGame))?.id || null;

    const isInsidePublishedAdventure = Boolean(currentActiveAdventure && !currentActiveAdventure.isDraft);

    // If game is in draft (and not part of a published adventure), only admins can view and play it
    if (playingGame.isDraft && !isAdmin && !isInsidePublishedAdventure) {
      return (
        <div className="min-h-screen bg-gradient-to-b from-[#EDF4F8] via-[#FAF6F4] to-[#F6EFE9] flex flex-col items-center justify-center p-6 text-center select-none font-sans">
          <div className="bg-white p-8 rounded-3xl border border-[#FFE3E8] shadow-md max-w-sm w-full">
            <span className="text-4xl mb-3 inline-block">📝</span>
            <h2 className="text-lg font-black text-slate-800 mb-2">Jeu en cours de préparation</h2>
            <p className="text-xs text-slate-600 font-medium mb-5 leading-relaxed">
              Ce jeu est actuellement en mode brouillon (réservé à l'équipe de rédaction). Reviens très vite pour découvrir sa publication officielle !
            </p>
            <button
              onClick={() => {
                setPlayingGame(null);
                navigateToPath(getGamesSalonPath(), { silent: true });
              }}
              className="text-xs font-bold text-white bg-[#FF758F] hover:bg-[#FF5277] px-5 py-2.5 rounded-xl transition-colors cursor-pointer shadow-2xs"
            >
              Retour à l'accueil
            </button>
          </div>
        </div>
      );
    }

    if (!isReleased && !isAdmin && !isInsidePublishedAdventure) {
      return (
        <div className="min-h-screen bg-stone-50 flex flex-col items-center justify-center p-6 text-center">
          <div className="bg-white p-8 rounded-3xl border border-stone-200 shadow-xs max-w-sm w-full">
            <span className="text-4xl mb-3 inline-block">📅</span>
            <h2 className="text-lg font-black text-slate-800 mb-2">Jeu bientôt disponible !</h2>
            <p className="text-xs text-slate-600 font-medium mb-5 leading-relaxed">
              Ce jeu est planifié pour être publié automatiquement le <span className="font-bold text-purple-700">{playingGame.releaseDate}</span>. Reviens à cette date pour y jouer !
            </p>
            <button
              onClick={() => {
                setPlayingGame(null);
                navigateToPath(getGamesSalonPath(), { silent: true });
              }}
              className="text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 px-4 py-2 rounded-xl transition-colors cursor-pointer"
            >
              Retour à l'accueil
            </button>
          </div>
        </div>
      );
    }

    const isUnlocked = unlockedGameIds.includes(playingGame.id);
    return (
      <>
        <SingleGamePortal
        game={playingGame}
        currentUserEmail={currentUserEmail}
        isSubscriber={isUserSubscriber(currentUserEmail)}
        isUnlocked={isUnlocked}
        isAdmin={Boolean(isAdmin)}
        allGames={games}
        adventures={adventures}
        allAdventureProgress={adventureProgressMap}
        activeAdventure={currentActiveAdventure}
        activeAdventureStepId={resolvedActiveStepId}
        onLoginOrRegister={(email, isNewAccount, firstName) => {
          const cleanEmail = email.trim().toLowerCase();
          setCurrentUserEmail(cleanEmail);
          setLoginSuccessToast(`Bienvenue, ${firstName || cleanEmail.split('@')[0]} !`);
          setTimeout(() => setLoginSuccessToast(null), 5000);
          try {
            localStorage.setItem('gazette_user_email', cleanEmail);
          } catch (e) {}
          if (firstName) {
            setUserFirstName(firstName);
            localStorage.setItem(`gazette_user_first_name_${cleanEmail}`, firstName);
          }
          if (isNewAccount) {
            setAllSubscribers(prev => {
              if (prev.some(s => s.email.trim().toLowerCase() === cleanEmail)) return prev;
              return [...prev, { email: cleanEmail, role: 'member', isSubscriber: false, lastActive: Date.now(), unlockedGameIds: [], ...(firstName ? { firstName } : {}) }];
            });
          }
          const isPublic = playingGame.accessType === 'public' || Boolean((playingGame as any).isPublic);
          if (isPublic || isUserSubscriber(cleanEmail)) {
            unlockGameForUser(cleanEmail, playingGame.id);
          }
        }}
        onLogout={() => {
          setCurrentUserEmail('');
          setUserFirstName('');
          localStorage.removeItem('gazette_user_email');
          localStorage.removeItem('gazette_user_first_name');
        }}
        onGameCompleted={(score, maxScore, timeSpent, moves) => {
          handleGameComplete(score, maxScore, timeSpent, moves);
        }}
        onUnlockGameWithCode={handleUnlockWithCode}
        onOpenMemberDashboard={() => {
          setPlayingGame(null);
          setViewingAdventurePortalId(null);
          navigateToPath('/dashboard', { silent: true });
        }}
        onBackToPortal={() => {
          setPlayingGame(null);
          setActiveAdventureId(null);
          setActiveAdventureStepId(null);
          navigateToPath(getGamesSalonPath(), { silent: true });
        }}
        onNavigateToGame={handleNavigateToGame}
        onOpenAdventure={handleOpenAdventure}
        onAdventureStepCompleted={handleAdventureStepCompleted}
        onUnlockAdventureStepPassword={handleUnlockAdventureStepPassword}
        onTouchAdventurePlay={handleTouchAdventurePlay}
        scores={scores}
        userFirstName={userFirstName}
        onToggleClubAccess={handleToggleClubAccess}
      />
      {guestMergeSummary && currentUserEmail && (
        <GuestMergeRecoveryModal
          summary={guestMergeSummary}
          userEmail={currentUserEmail}
          onSelectMode={async (mode) => {
            const res = await applyGuestMergeSelection(
              currentUserEmail,
              mode,
              adventureProgressMap
            );
            setAdventureProgressMap(res.mergedAdventureMap);
            setGuestMergeSummary(null);
          }}
          onClose={() => setGuestMergeSummary(null)}
        />
      )}
    </>
    );
  }

  // ==========================================
  // VIEW 1B: IMMERSIVE ADVENTURE PORTAL VIEW
  // ==========================================
  if (viewingAdventurePortalId) {
    const activeAdv = adventures.find((a) => a.id === viewingAdventurePortalId);
    if (activeAdv) {
      const playerCompletedGameIds = Array.from(
        new Set([
          ...scores
            .filter(
              (s) =>
                !currentUserEmail ||
                s.playerName.trim().toLowerCase() === currentUserEmail.trim().toLowerCase()
            )
            .map((s) => s.gameId),
          ...(Object.values(adventureProgressMap) as AdventureProgressEntry[]).flatMap((p) => p.completedGameIds || []),
        ])
      );
      return (
        <>
          <AdventurePortalView
            adventure={activeAdv}
            allGames={games}
            progress={adventureProgressMap[activeAdv.id] || null}
            currentUserEmail={currentUserEmail}
            isSubscriber={isUserSubscriber(currentUserEmail)}
            isAdmin={Boolean(currentUserEmail && isAdminEmail(currentUserEmail))}
            completedGameIds={playerCompletedGameIds}
            onBack={() => {
              setViewingAdventurePortalId(null);
              try {
                sessionStorage.removeItem('sticky_viewing_adventure_id');
                sessionStorage.removeItem('sticky_active_adventure_ctx');
              } catch {}
              navigateToPath(getGamesSalonPath(), { silent: true });
            }}
            onPlayStep={handlePlayAdventureStep}
            onUnlockStepPassword={handleUnlockAdventureStepPassword}
            onResetAdventure={handleResetAdventureProgress}
            onRecoveredGames={(recovered) => {
              if (!recovered || recovered.length === 0) return;
              recovered.forEach((g) => unmarkDeletedGameId(g.id, g.shortCode));
              setGames((prev) => {
                const map = new Map<string, GameItem>();
                prev.forEach((g) => map.set(g.id, g));
                let changed = false;
                recovered.forEach((g) => {
                  const existing = map.get(g.id);
                  if (!existing || (g.updatedAt || g.createdAt || 0) > (existing.updatedAt || existing.createdAt || 0)) {
                    map.set(g.id, g);
                    changed = true;
                  }
                });
                if (!changed) return prev;
                const next = Array.from(map.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
                try { localStorage.setItem('gamecraft_games', JSON.stringify(next)); } catch {}
                return next;
              });
            }}
          />
          {renderGlobalCartDrawer()}
        </>
      );
    }
  }

  // ==========================================
  // VIEW 2: SHARED IMAGE VIEWER
  // ==========================================
  if (sharedImageViewing) {
    return (
      <SharedImageViewer
        image={sharedImageViewing}
        onBackToApp={() => {
          setSharedImageViewing(null);
          navigateToPath(getGamesSalonPath(), { silent: true });
        }}
      />
    );
  }

  const handleUpdateAccount = async (newFirstName: string, newEmail: string): Promise<{ success: boolean; error?: string }> => {
    if (!currentUserEmail) return { success: false, error: "Non connecté" };
    const oldEmail = currentUserEmail.trim().toLowerCase();
    const cleanNewEmail = newEmail.trim().toLowerCase();

    try {
      // 1. Check if the email is already in use by another subscriber
      if (cleanNewEmail !== oldEmail) {
        const docSnap = await getDoc(doc(db, 'subscribers', cleanNewEmail)).catch(() => null);
        if (docSnap && docSnap.exists()) {
          return { success: false, error: "Cette adresse e-mail est déjà utilisée par un autre membre." };
        }
      }

      // 2. Fetch the old subscriber document to get unlockedGameIds and stats
      const oldDocSnap = await getDoc(doc(db, 'subscribers', oldEmail)).catch(() => null);
      let unlockedIds: string[] = [];
      let deleteRequested = false;
      let deleteRequestedAt = null;

      if (oldDocSnap && oldDocSnap.exists()) {
        const oldData = oldDocSnap.data();
        unlockedIds = oldData?.unlockedGameIds || [];
        deleteRequested = oldData?.deleteRequested || false;
        deleteRequestedAt = oldData?.deleteRequestedAt || null;
      }

      const subscriberPayload = {
        email: cleanNewEmail,
        firstName: newFirstName,
        unlockedGameIds: unlockedIds,
        lastActive: Date.now(),
        deleteRequested,
        deleteRequestedAt
      };

      // 3. Save to server API
      try {
        await fetch('/api/subscribers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ subscriber: subscriberPayload })
        });
        if (cleanNewEmail !== oldEmail) {
          await fetch(`/api/subscribers/${encodeURIComponent(oldEmail)}`, { method: 'DELETE' });
        }
      } catch (e) {}

      // 4. Create or Update the new subscriber document in Firestore if authenticated
      if (isFirebaseAuthed) {
        await setDoc(doc(db, 'subscribers', cleanNewEmail), subscriberPayload, { merge: true }).catch(() => {});
        if (cleanNewEmail !== oldEmail) {
          await deleteDoc(doc(db, 'subscribers', oldEmail)).catch(() => {});
        }
      }

      setUserFirstName(newFirstName);
      localStorage.setItem(`gazette_user_first_name_${cleanNewEmail}`, newFirstName);
      if (cleanNewEmail !== oldEmail) {
        localStorage.removeItem(`gazette_user_first_name_${oldEmail}`);
        const oldLocalUnlocked = localStorage.getItem(`gazette_unlocked_${oldEmail}`);
        if (oldLocalUnlocked) {
          localStorage.setItem(`gazette_unlocked_${cleanNewEmail}`, oldLocalUnlocked);
          localStorage.removeItem(`gazette_unlocked_${oldEmail}`);
        }
      }

      // 5. Update local allSubscribers state
      setAllSubscribers(prev => {
        const withoutOld = prev.filter(s => s.email.trim().toLowerCase() !== oldEmail);
        const exists = withoutOld.some(s => s.email.trim().toLowerCase() === cleanNewEmail);
        if (exists) {
          return withoutOld.map(s => s.email.trim().toLowerCase() === cleanNewEmail ? { ...s, firstName: newFirstName, lastActive: Date.now() } : s);
        }
        return [...withoutOld, { email: cleanNewEmail, firstName: newFirstName, unlockedGameIds: unlockedIds, lastActive: Date.now(), deleteRequested, deleteRequestedAt }];
      });

      // 6. Update currentUserEmail if it changed
      if (cleanNewEmail !== oldEmail) {
        setCurrentUserEmail(cleanNewEmail);
      }

      return { success: true };
    } catch (err: any) {
      console.error("Error updating account:", err);
      return { success: false, error: err.message || "Erreur de connexion lors de la mise à jour." };
    }
  };

  const handleRequestDeletion = async (): Promise<{ success: boolean; error?: string }> => {
    if (!currentUserEmail) return { success: false, error: "Non connecté" };
    const cleanEmail = currentUserEmail.trim().toLowerCase();

    try {
      // 1. Fetch current subscriber to get first name
      const docSnap = await getDoc(doc(db, 'subscribers', cleanEmail)).catch(() => null);
      const subData = docSnap && docSnap.exists() ? docSnap.data() : null;
      const firstName = subData?.firstName || userFirstName || cleanEmail.split('@')[0];

      // 2. Mark deletion request in Firestore and server
      if (isFirebaseAuthed) {
        await setDoc(doc(db, 'subscribers', cleanEmail), {
          deleteRequested: true,
          deleteRequestedAt: Date.now()
        }, { merge: true }).catch(() => {});
      }

      try {
        await fetch('/api/subscribers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            subscriber: {
              email: cleanEmail,
              firstName,
              deleteRequested: true,
              deleteRequestedAt: Date.now()
            }
          })
        });
      } catch (e) {}

      // 3. Send email to admin via Express API route /api/request-deletion
      try {
        await fetch('/api/request-deletion', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: cleanEmail,
            firstName
          })
        });
      } catch (emailErr) {
        console.warn("Failed to notify admin via email:", emailErr);
      }

      // 4. Update local state
      setAllSubscribers(prev => prev.map(s => s.email.trim().toLowerCase() === cleanEmail ? { ...s, deleteRequested: true, deleteRequestedAt: Date.now() } : s));

      return { success: true };
    } catch (err: any) {
      console.error("Error requesting deletion:", err);
      return { success: false, error: err.message || "Erreur lors de l'envoi de la demande." };
    }
  };

  const handleDeleteSubscriber = async (memberEmail: string) => {
    if (!window.confirm(`Veux-tu vraiment supprimer définitivement le compte de ${memberEmail} et toutes ses données d'inscription ? Cette action est irréversible.`)) {
      return;
    }
    try {
      const cleanEmail = memberEmail.trim().toLowerCase();
      // 1. Delete from Server
      try {
        await fetch(`/api/subscribers/${encodeURIComponent(cleanEmail)}`, { method: 'DELETE' });
      } catch (e) {}

      // 2. Delete from Firestore if Admin AND Authenticated
      if (isFirebaseAuthed && currentUserEmail && isAdminEmail(currentUserEmail)) {
        await deleteDoc(doc(db, 'subscribers', cleanEmail)).catch(() => {});
      }
      
      // 3. Update local state
      setAllSubscribers(prev => {
        const next = prev.filter(s => s.email.trim().toLowerCase() !== cleanEmail);
        try { localStorage.setItem('gamecraft_subscribers', JSON.stringify(next)); } catch (e) {}
        return next;
      });
      
      // Reset selected view if we were looking at them
      if (selectedMemberStats?.trim().toLowerCase() === cleanEmail) {
        setSelectedMemberStats(null);
      }
      
      alert(`Le compte de ${memberEmail} a été supprimé avec succès.`);
    } catch (err: any) {
      alert(`Erreur lors de la suppression : ${err.message}`);
    }
  };

  const handleToggleSubscriberAccess = async (memberEmail: string) => {
    try {
      const cleanEmail = memberEmail.trim().toLowerCase();
      const sub = allSubscribers.find(s => s.email.trim().toLowerCase() === cleanEmail);
      const currentlySub = sub && ((sub as any).role === 'subscriber' || (sub as any).isSubscriber);
      const newRole = currentlySub ? 'member' : 'subscriber';
      const newIsSub = !currentlySub;

      const updatedSub = {
        ...(sub || { email: cleanEmail }),
        email: cleanEmail,
        role: newRole,
        isSubscriber: newIsSub,
        lastActive: Date.now()
      };

      // 1. Update on Server
      try {
        await fetch('/api/subscribers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ subscriber: updatedSub })
        });
      } catch (e) {}

      // 2. Update in Firestore if Admin AND Authenticated
      if (isFirebaseAuthed && currentUserEmail && isAdminEmail(currentUserEmail)) {
        await setDoc(doc(db, 'subscribers', cleanEmail), {
          role: newRole,
          isSubscriber: newIsSub
        }, { merge: true }).catch(() => {});
      }

      // 3. Update local state
      setAllSubscribers(prev => {
        const next = prev.map(s => 
          s.email.trim().toLowerCase() === cleanEmail 
            ? { ...s, role: newRole, isSubscriber: newIsSub } 
            : s
        );
        try { localStorage.setItem('gamecraft_subscribers', JSON.stringify(next)); } catch (e) {}
        return next;
      });

      alert(`L'accès abonné a été ${newIsSub ? 'activé' : 'désactivé'} avec succès pour ${memberEmail}.`);
    } catch (err: any) {
      alert(`Erreur lors de la modification de l'accès : ${err.message}`);
    }
  };

  // ==========================================
  // VIEW 3: MEMBER DASHBOARD (NON-ADMIN MEMBER)
  // ==========================================
  if (currentUserEmail && !isAdminEmail(currentUserEmail)) {
    const isSub = isUserSubscriber(currentUserEmail);
    const releasedGames = games.filter(isGameReleased);
    const unlockedGames = isSub ? releasedGames : releasedGames.filter(g => 
      g.accessType === 'public' ||
      (g as any).isPublic ||
      unlockedGameIds.includes(g.id) || 
      scores.some(s => s.gameId === g.id && (s.playerName === currentUserEmail || s.playerName === currentUserEmail.split('@')[0]))
    );
    const foundSub = allSubscribers.find(s => s.email.trim().toLowerCase() === currentUserEmail.trim().toLowerCase());
    const currentSubscriber = foundSub || {
      email: currentUserEmail,
      firstName: userFirstName,
      isSubscriber: isSub,
      role: isSub ? 'subscriber' : 'guest'
    };

    const allAdvIds = collectAdventureGameIdSet(adventures);
    const catalogReleasedGames = releasedGames.filter((g) => isGameVisibleInCatalog(g, allAdvIds));
    return (
      <>
        <MemberDashboardView
        currentUserEmail={currentUserEmail}
        subscriber={currentSubscriber}
        allGames={catalogReleasedGames}
        adventures={adventures.filter((a) => !a.isDraft)}
        adventureProgressMap={adventureProgressMap}
        unlockedGames={unlockedGames.filter((g) => isGameVisibleInCatalog(g, allAdvIds))}
        scores={scores}
        favorites={favorites}
        onToggleFavorite={toggleFavorite}
        isSubscriber={isSub}
        onPlayGame={(game) => {
          setActiveAdventureId(null);
          setActiveAdventureStepId(null);
          setPlayingGame(game);
          navigateToPath(`/jeu/${encodeURIComponent(game.shortCode || game.id.replace('game-', ''))}`, { silent: true });
        }}
        onOpenAdventure={handleOpenAdventure}
        onUnlockGameWithCode={handleUnlockWithCode}
        onLogout={() => {
          setCurrentUserEmail('');
          setUserFirstName('');
          localStorage.removeItem('gazette_user_email');
          // No need to remove name per user so they don't have to re-enter it if they log back in
          navigateToPath(getGamesSalonPath(), { silent: true });
        }}
        onUpdateAccount={handleUpdateAccount}
        onRequestDeletion={handleRequestDeletion}
        onOpenAccount={handleOpenAccount}
        onOpenHome={handleOpenHome}
        onOpenMailClub={handleOpenMailClub}
        onOpenPostOffice={handleOpenPostOffice}
        onOpenAdvent={handleOpenAdvent}
      />
      {renderGlobalCartDrawer()}
    </>
    );
  }

  // ==========================================
  // VIEW 4: UNAUTHENTICATED VISITOR PORTAL (ROOT URL)
  // ==========================================
  if (!currentUserEmail) {
    const allAdvIds = collectAdventureGameIdSet(adventures);
    const releasedGames = games.filter((g) => isGameReleased(g) && isGameVisibleInCatalog(g, allAdvIds));
    return (
      <>
        <VisitorPortalView
        games={releasedGames}
        adventures={adventures.filter((a) => !a.isDraft)}
        adventureProgressMap={adventureProgressMap}
        scores={scores}
        onLogin={(email, isNewAccount, firstName) => {
          const cleanEmail = email.trim().toLowerCase();
          setCurrentUserEmail(cleanEmail);
          setLoginSuccessToast(`Bienvenue, ${firstName || cleanEmail.split('@')[0]} ! Ravie de te retrouver au Salon des Jeux.`);
          setTimeout(() => setLoginSuccessToast(null), 5000);
          try {
            localStorage.setItem('gazette_user_email', cleanEmail);
          } catch (e) {}
          if (firstName) {
            setUserFirstName(firstName);
            localStorage.setItem(`gazette_user_first_name_${cleanEmail}`, firstName);
          }

          const existingSub = allSubscribers.find(s => s.email.trim().toLowerCase() === cleanEmail);
          const dataToSave: any = {
            email: cleanEmail,
            lastActive: Date.now(),
            ...(firstName ? { firstName } : {}),
            ...(!existingSub && isNewAccount ? { role: 'member', isSubscriber: false } : {})
          };

          // Always push to Server API immediately without clobbering existing Mail Club access
          fetch('/api/subscribers', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ subscriber: dataToSave })
          }).catch(() => {});

          if (isFirebaseAuthed) {
            setDoc(doc(db, 'subscribers', cleanEmail), dataToSave, { merge: true }).catch(() => {});
          }

          setAllSubscribers(prev => {
            if (prev.some(s => s.email.trim().toLowerCase() === cleanEmail)) {
              return prev.map(s => s.email.trim().toLowerCase() === cleanEmail ? { ...s, lastActive: Date.now(), ...(firstName ? { firstName } : {}) } : s);
            }
            return [...prev, { email: cleanEmail, role: 'member', isSubscriber: false, lastActive: Date.now(), unlockedGameIds: [], ...(firstName ? { firstName } : {}) }];
          });
        }}
        onPlayGame={(game) => {
          setActiveAdventureId(null);
          setActiveAdventureStepId(null);
          setPlayingGame(game);
          navigateToPath(`/jeu/${encodeURIComponent(game.shortCode || game.id.replace('game-', ''))}`, { silent: true });
        }}
        onOpenAdventure={handleOpenAdventure}
        onPlayCode={async (code) => {
          const res = await handleUnlockWithCode(code);
          if (res.success && res.game) {
            setActiveAdventureId(null);
            setActiveAdventureStepId(null);
            setPlayingGame(res.game);
            navigateToPath(`/jeu/${encodeURIComponent(res.game.shortCode || res.game.id.replace('game-', ''))}`, { silent: true });
            return { success: true };
          }
          return {
            success: false,
            error: res.error || "Code non reconnu. Vérifie les caractères inscrits sur ton courrier."
          };
        }}
        onOpenHome={handleOpenHome}
        onOpenMailClub={handleOpenMailClub}
        onOpenPostOffice={handleOpenPostOffice}
        onOpenAdvent={handleOpenAdvent}
        onOpenAccount={handleOpenAccount}
        onManualCloudSync={handleManualCloudSync}
        onManualCloudRestore={handleManualCloudRestore}
        isSyncingCloud={isSyncingCloud}
        isRestoringCloud={isRestoringCloud}
        lastSyncTime={lastSyncTime}
        gamesCount={releasedGames.length}
      />
      {renderGlobalCartDrawer()}
    </>
    );
  }

  // ==========================================
  // VIEW 5: ADMIN CREATOR STUDIO (STICKY & KAWAII / KARINECREA ONLY)
  // ==========================================
  const allAdventureGameIds = collectAdventureGameIdSet(adventures);
  const standaloneCatalogGames = games.filter((g) => isGameVisibleInCatalog(g, allAdventureGameIds));

  if (previewVisitorGames) {
    const releasedForVisitorPreview = games.filter(
      (g) => isGameReleased(g) && isGameVisibleInCatalog(g, allAdventureGameIds)
    );
    return (
      <>
        <VisitorPortalView
          games={releasedForVisitorPreview}
          adventures={adventures.filter((a) => !a.isDraft)}
          adventureProgressMap={adventureProgressMap}
          scores={scores}
          currentUserEmail={currentUserEmail}
          settings={shopSettings}
          onSaveSettings={handleSaveShopSettings}
          initialDirectEditing={true}
          onExitPreview={() => setPreviewVisitorGames(false)}
          onLogin={() => {}}
          onPlayGame={(game) => {
            setActiveAdventureId(null);
            setActiveAdventureStepId(null);
            setPlayingGame(game);
            navigateToPath(`/jeu/${encodeURIComponent(game.shortCode || game.id.replace('game-', ''))}`, { silent: true });
          }}
          onOpenAdventure={handleOpenAdventure}
          onPlayCode={async (code) => {
            const res = await handleUnlockWithCode(code);
            if (res.success && res.game) {
              setActiveAdventureId(null);
              setActiveAdventureStepId(null);
              setPlayingGame(res.game);
              navigateToPath(`/jeu/${encodeURIComponent(res.game.shortCode || res.game.id.replace('game-', ''))}`, { silent: true });
              return { success: true };
            }
            return {
              success: false,
              error: res.error || "Code non reconnu. Vérifie les caractères inscrits sur ton courrier."
            };
          }}
          onOpenHome={handleOpenHome}
          onOpenMailClub={handleOpenMailClub}
          onOpenPostOffice={handleOpenPostOffice}
          onOpenAdvent={handleOpenAdvent}
          onOpenAccount={handleOpenAccount}
          gamesCount={releasedForVisitorPreview.length}
        />
        {renderGlobalCartDrawer()}
      </>
    );
  }

  const studioTokens = getThemeUiTokens(shopSettings.siteTheme || getActiveSiteTheme());
  const studioStatCard1Grad =
    studioTokens.theme === 'hiver'
      ? 'from-[#F0F7FC] via-[#FAFDFE] to-[#E6F1F9]'
      : studioTokens.theme === 'classique'
      ? 'from-[#F7F2FC] via-[#FDFBFE] to-[#EFE7F8]'
      : 'from-[#FAF6EE] via-[#FDFBF7] to-[#EEF6F3]';
  const studioStatCard2Grad =
    studioTokens.theme === 'hiver'
      ? 'from-[#EBF4FA] via-[#F5FAFD] to-[#F0F7FC]'
      : studioTokens.theme === 'classique'
      ? 'from-[#EFE7F8] via-[#F9F5FD] to-[#F7F2FC]'
      : 'from-[#EEF6F3] via-[#F7FBF9] to-[#FAF6EE]';
  const studioStatCard3Grad =
    studioTokens.theme === 'hiver'
      ? 'from-[#F4F9FD] via-[#FFFFFF] to-[#E9F2F8]'
      : studioTokens.theme === 'classique'
      ? 'from-[#F9F5FD] via-[#FFFFFF] to-[#EFE7F8]'
      : 'from-[#FDF8F4] via-[#FFF9F6] to-[#FAF0EC]';
  const studioHeaderGrad =
    studioTokens.theme === 'hiver'
      ? 'from-[#F0F7FC] via-[#F8FCFF] to-[#E6F1F9]'
      : studioTokens.theme === 'classique'
      ? 'from-[#F7F2FC] via-[#FCF9FF] to-[#EFE7F8]'
      : 'from-[#FAF6EE] via-[#FDFBF6] to-[#F5EFE2]';

  const savedAdminGamesCopy = {
    adminTitle: shopSettings.gamesPageCopy?.adminTitle || 'Studio Créateur · Salon des Jeux',
    adminSubtitle:
      shopSettings.gamesPageCopy?.adminSubtitle ||
      'Gère tes jeux illustrés, modifie les paramètres ou copie les liens publics pour tes publications et courriers du Mail Club Sticky.',
  };

  const activeAdminGamesCopy = isAdminDirectEditingGames ? adminGamesCopyDraft : savedAdminGamesCopy;

  const handleSaveAdminGamesCopy = async () => {
    setIsSavingGamesCopy(true);
    try {
      await handleSaveShopSettings({
        ...shopSettings,
        gamesPageCopy: {
          ...(shopSettings.gamesPageCopy || {}),
          ...adminGamesCopyDraft,
        },
        updatedAt: Date.now(),
      });
      setIsAdminDirectEditingGames(false);
    } finally {
      setIsSavingGamesCopy(false);
    }
  };

  return (
    <>
      <div className={`min-h-screen w-full ${CHRISTMAS_PAGE_BG} font-postal-sans text-[#1E1B18] flex flex-col select-none`}>
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        gamesCount={standaloneCatalogGames.length}
        adventuresCount={adventures.length}
        currentUserEmail={currentUserEmail}
        setCurrentUserEmail={setCurrentUserEmail}
        onSwitchToPostOffice={handleOpenPostOffice}
        onSwitchToAdvent={handleOpenAdvent}
        onSwitchToMailClub={handleOpenMailClub}
        onSwitchToHome={handleOpenHome}
        onOpenChangelog={() => setShowChangelogModal(true)}
        onManualCloudSync={handleManualCloudSync}
        onManualCloudRestore={handleManualCloudRestore}
        isSyncingCloud={isSyncingCloud}
        isRestoringCloud={isRestoringCloud}
        lastSyncTime={lastSyncTime}
        extraAdminButton={
          <DirectEditToggleButton
            editing={isAdminDirectEditingGames}
            onClick={() => {
              if (activeTab !== 'games') {
                setActiveTab('games');
              }
              if (isAdminDirectEditingGames) {
                setAdminGamesCopyDraft(savedAdminGamesCopy);
                setIsAdminDirectEditingGames(false);
              } else {
                setAdminGamesCopyDraft(savedAdminGamesCopy);
                setIsAdminDirectEditingGames(true);
              }
            }}
          />
        }
      />

      {isAdminDirectEditingGames && (
        <DirectPageToolbar
          pageLabel="Salon des Jeux (Studio Admin)"
          isSaving={isSavingGamesCopy}
          onSave={handleSaveAdminGamesCopy}
          onCancel={() => {
            setAdminGamesCopyDraft(savedAdminGamesCopy);
            setIsAdminDirectEditingGames(false);
          }}
          extraActions={
            <button
              type="button"
              onClick={() => {
                setIsAdminDirectEditingGames(false);
                setPreviewVisitorGames(true);
              }}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#F3D27A] border border-white/20 text-xs font-semibold cursor-pointer"
            >
              Éditer la vue visiteur
            </button>
          }
        />
      )}

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-6 md:py-8 space-y-8 transition-all">
        {activeTab === 'create' ? (
          <GameCreator
            initialGame={editingGame}
            allGames={games}
            onSaveGame={handleSaveOrUpdateGame}
            onPreviewGame={(previewGame) => {
              setPlayingGame(previewGame);
            }}
            onCancel={() => {
              setEditingGame(null);
              setActiveTab('games');
            }}
            allSubscribers={allSubscribers}
          />
        ) : activeTab === 'adventures' ? (
          <AdventureManager
            adventures={adventures}
            allGames={games}
            onSaveAdventure={handleSaveAdventure}
            onDeleteAdventure={handleDeleteAdventure}
            onImportAdventureBundle={handleImportAdventureBundle}
            onOpenAdventurePreview={(advId) => handleOpenAdventure(advId)}
            onExportAdventureSpecs={() => {
              void import('./utils/adventureSpecification').then((m) =>
                m.downloadAdventureSpecificationJson()
              );
            }}
          />
        ) : activeTab === 'uploader' ? (
          <ImageUploader />
        ) : activeTab === 'generator' ? (
          <GeneratorHub 
            games={games} 
            onPlayGame={(g) => setPlayingGame(g)} 
            onSaveGame={handleSaveOrUpdateGame}
          />
        ) : activeTab === 'stats' ? (
          <div className="space-y-6 max-w-7xl mx-auto">
            <div className="relative bg-white border-2 border-[#C99A3B]/45 rounded-3xl p-6 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 overflow-hidden">
              <HollySprigCorner className="top-3 right-3 opacity-85" />
              <div className="pr-14">
                <p className="text-xs font-bold uppercase tracking-wider text-[#B82E3D] mb-1">
                  Salon des Jeux · Studio Admin
                </p>
                <h2 className="font-editorial text-2xl font-bold text-[#1D3B31]">Statistiques Globales • Studio Admin</h2>
                <p className="text-[#5C534A] text-sm mt-1 font-medium">Suis l'engagement et les scores de tes abonnés sur l'ensemble de tes jeux.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={handleResetAllStats}
                  className="px-4 py-2 bg-[#FDF2F3] hover:bg-[#FCE4E7] text-[#B82E3D] border border-[#B82E3D]/30 rounded-2xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer shadow-2xs"
                  title="Remettre tous les compteurs de jeux, scores et parties jouées à 0"
                >
                  <span>🗑️ Réinitialiser les statistiques à zéro</span>
                </button>
              </div>
            </div>

            {(() => {
              // Only include scores for games that currently exist (exclude deleted games)
              const existingGameIds = new Set(games.map(g => g.id));
              const existingShortCodes = new Set(games.map(g => g.shortCode).filter(Boolean));
              const activeScores = scores.filter(s => {
                if (!s || !s.gameId) return false;
                const cleanId = s.gameId;
                const shortId = cleanId.replace('game-', '');
                return existingGameIds.has(cleanId) || existingGameIds.has(`game-${cleanId}`) || existingShortCodes.has(cleanId) || existingShortCodes.has(shortId);
              });

              return (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-4">
                    <div className="bg-white p-3 sm:p-5 rounded-2xl sm:rounded-3xl border border-[#C99A3B]/45 shadow-2xs">
                      <p className="text-[10px] sm:text-xs font-extrabold text-[#21463A] uppercase tracking-wider mb-0.5 sm:mb-1 truncate">Jeux Actifs</p>
                      <div className="flex items-baseline gap-1.5 sm:gap-2">
                        <span className="text-2xl sm:text-3xl font-extrabold text-[#1D3B31] tabular-nums">{games.length}</span>
                        <span className="text-[11px] sm:text-xs text-[#21463A] font-bold truncate">Jeux {studioTokens.themeEmoji}</span>
                      </div>
                    </div>
                    <div className="bg-white p-3 sm:p-5 rounded-2xl sm:rounded-3xl border border-[#C99A3B]/45 shadow-2xs">
                      <p className="text-[10px] sm:text-xs font-extrabold text-[#9A6F18] uppercase tracking-wider mb-0.5 sm:mb-1 truncate">Parties Abonnés</p>
                      <div className="flex items-baseline gap-1.5 sm:gap-2">
                        <span className="text-2xl sm:text-3xl font-extrabold text-[#7D5710] tabular-nums">
                          {activeScores.filter(s => s.isSubscriber || (!s.isGuest && s.playerName && s.playerName.includes('@'))).length}
                        </span>
                        <span className="text-[11px] sm:text-xs text-[#9A6F18] font-bold truncate">👑 Abonnés</span>
                      </div>
                    </div>
                    <div className="bg-white p-3 sm:p-5 rounded-2xl sm:rounded-3xl border border-[#C99A3B]/45 shadow-2xs">
                      <p className="text-[10px] sm:text-xs font-extrabold text-[#21463A] uppercase tracking-wider mb-0.5 sm:mb-1 truncate">Non-Membres</p>
                      <div className="flex items-baseline gap-1.5 sm:gap-2">
                        <span className="text-2xl sm:text-3xl font-extrabold text-[#1D3B31] tabular-nums">
                          {activeScores.filter(s => s.isGuest || !s.isSubscriber || (s.playerName && (s.playerName.toLowerCase().startsWith('invité') || s.playerName.toLowerCase().startsWith('invite') || !s.playerName.includes('@')))).length}
                        </span>
                        <span className="text-[11px] sm:text-xs text-[#21463A] font-bold truncate">👤 Voyageurs</span>
                      </div>
                    </div>
                    <div className="bg-white p-3 sm:p-5 rounded-2xl sm:rounded-3xl border border-[#C99A3B]/45 shadow-2xs">
                      <p className="text-[10px] sm:text-xs font-extrabold text-[#B82E3D] uppercase tracking-wider mb-0.5 sm:mb-1 truncate">Total Parties</p>
                      <div className="flex items-baseline gap-1.5 sm:gap-2">
                        <span className="text-2xl sm:text-3xl font-extrabold text-[#B82E3D] tabular-nums">{activeScores.length}</span>
                        <span className="text-[11px] sm:text-xs text-[#B82E3D] font-bold truncate">Total ✨</span>
                      </div>
                    </div>
                  </div>

                  {!selectedMemberStats ? (
                    <div className="bg-white border border-[#C99A3B]/45 rounded-3xl shadow-2xs p-6 space-y-6">
                      <div>
                        <h3 className="font-editorial font-bold text-[#1D3B31] text-lg flex items-center gap-2">
                          <span>Membres Mail Club, Comptes gratuits &amp; Voyageurs</span>
                        </h3>
                        <p className="text-xs text-[#5C534A] font-medium mt-1">Consulte les détails des parties jouées par tes abonnés ainsi que par les voyageurs non membres.</p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                        {(() => {
                          const allEmails = new Set<string>();
                          const allGuests = new Set<string>();
                          
                          allSubscribers.forEach(s => {
                            if (s.email) {
                              const email = s.email.trim().toLowerCase();
                              if (!isAdminEmail(email)) {
                                allEmails.add(email);
                              }
                            }
                          });
                          
                          activeScores.forEach(s => {
                            if (s.playerName) {
                              const name = s.playerName.trim();
                              if (name.includes('@')) {
                                const email = name.toLowerCase();
                                if (!isAdminEmail(email)) {
                                  allEmails.add(email);
                                }
                              } else if (name.toLowerCase() !== 'admin') {
                                allGuests.add(name);
                              }
                            }
                          });

                          const memberList = Array.from(allEmails);
                          const guestList = Array.from(allGuests);

                          const anonymousGuestScores = activeScores.filter(s => s.isGuest || !s.isSubscriber || (s.playerName && (s.playerName.toLowerCase().startsWith('invité') || s.playerName.toLowerCase().startsWith('invite') || !s.playerName.includes('@'))));

                          if (memberList.length === 0 && guestList.length === 0 && anonymousGuestScores.length === 0) {
                            return (
                              <p className="text-sm text-[#6B7672] col-span-full py-4 text-center font-medium">Aucun membre ni joueur n'est encore enregistré.</p>
                            );
                          }

                          return [
                            ...memberList.map(member => {
                              const memberScores = activeScores.filter(s => s.playerName && s.playerName.trim().toLowerCase() === member);
                              const subData = allSubscribers.find(s => s.email.trim().toLowerCase() === member);
                              const isDeleteRequested = !!subData?.deleteRequested;
                              const hasFirstName = subData?.firstName;
                              return (
                                <button
                                  key={member}
                                  onClick={() => setSelectedMemberStats(member)}
                                  className={`p-4 rounded-2xl font-bold transition-all text-center shadow-2xs cursor-pointer border flex flex-col justify-center min-h-[115px] relative overflow-hidden ${
                                    isDeleteRequested 
                                      ? 'bg-rose-50 border-rose-200 hover:bg-rose-100/80 text-rose-950 animate-pulse' 
                                      : 'bg-[#FAF6EE] border-[#C99A3B]/40 hover:bg-[#F3EDE0] text-[#1D3B31]'
                                  }`}
                                >
                                  <div className="text-[10px] font-black uppercase tracking-widest mb-1.5 flex items-center gap-1 justify-center">
                                    {isDeleteRequested ? (
                                      <span className="text-rose-600 font-extrabold">🚨 Suppression Demandée</span>
                                    ) : (subData && ((subData as any).role === 'subscriber' || (subData as any).isSubscriber)) ? (
                                      <span className="text-[#B82E3D] font-extrabold flex items-center gap-0.5">👑 Mail Club Sticky</span>
                                    ) : (
                                      <span className="text-[#5C534A]">Compte gratuit</span>
                                    )}
                                  </div>
                                  <div className="text-xs font-extrabold truncate max-w-full text-[#1D3B31]" title={member}>
                                    {hasFirstName ? `${hasFirstName} (${member})` : member}
                                  </div>
                                  <div className={`text-[10px] font-bold mt-2 px-2 py-0.5 rounded-full inline-block ${
                                    isDeleteRequested ? 'bg-rose-200 text-rose-800' : 'bg-[#EEF6F3] text-[#21463A] border border-[#21463A]/20'
                                  }`}>
                                    {memberScores.length} {memberScores.length === 1 ? 'partie' : 'parties'}
                                  </div>
                                </button>
                              );
                            }),
                            // Card for all Non-Member Visitors / Guests
                            ...(anonymousGuestScores.length > 0 ? [(
                              <button
                                key="guests-all"
                                onClick={() => setSelectedMemberStats('__GUESTS_ALL__')}
                                className="p-4 bg-[#EEF6F3] hover:bg-[#E2EFEA] text-[#1D3B31] rounded-2xl font-bold transition-colors text-center shadow-2xs cursor-pointer border border-[#21463A]/25 flex flex-col justify-center min-h-[115px]"
                              >
                                <div className="text-[10px] text-[#21463A] font-black uppercase tracking-widest mb-1.5 flex items-center gap-1 justify-center">
                                  👤 Non-Membres & Invités
                                </div>
                                <div className="text-xs font-extrabold truncate max-w-full text-[#1D3B31]" title="Tous les voyageurs sans compte">
                                  Joueurs Voyageurs
                                </div>
                                <div className="text-[10px] font-bold mt-2 bg-white text-[#21463A] border border-[#21463A]/20 px-2 py-0.5 rounded-full inline-block">
                                  {anonymousGuestScores.length} {anonymousGuestScores.length === 1 ? 'partie' : 'parties'}
                                </div>
                              </button>
                            )] : []),
                            ...guestList.filter(g => g.toLowerCase() !== 'invité' && g.toLowerCase() !== 'guest').map(guest => {
                              const guestScores = activeScores.filter(s => s.playerName && s.playerName.trim().toLowerCase() === guest.toLowerCase());
                              return (
                                <button
                                  key={guest}
                                  onClick={() => setSelectedMemberStats(guest)}
                                  className="p-4 bg-stone-50 hover:bg-stone-100 text-stone-800 rounded-2xl font-bold transition-colors text-center shadow-2xs cursor-pointer border border-stone-200 flex flex-col justify-center min-h-[110px]"
                                >
                                  <div className="text-[10px] text-slate-500 font-black uppercase tracking-widest mb-1.5 flex items-center gap-1 justify-center">👤 Invité Prénom</div>
                                  <div className="text-xs font-extrabold truncate max-w-full text-slate-800" title={guest}>{guest}</div>
                                  <div className="text-[10px] text-slate-500 font-bold mt-2 bg-stone-200/60 px-2 py-0.5 rounded-full inline-block">
                                    {guestScores.length} {guestScores.length === 1 ? 'partie' : 'parties'}
                                  </div>
                                </button>
                              );
                            })
                          ];
                        })()}
                      </div>
                    </div>
                  ) : (
                    <div className="bg-white border border-[#C99A3B]/45 rounded-3xl shadow-2xs p-6">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                        <div>
                          <h3 className="font-editorial font-bold text-[#1D3B31] text-lg flex items-center gap-2">
                            Activité de <span className="text-[#B82E3D]">{selectedMemberStats === '__GUESTS_ALL__' ? 'Non-Membres & Invités' : selectedMemberStats}</span>
                          </h3>
                          {(() => {
                            if (selectedMemberStats === '__GUESTS_ALL__') {
                              return (
                                <p className="text-xs text-[#5C534A] font-medium mt-1">
                                  Historique des parties jouées librement par les voyageurs sans compte.
                                </p>
                              );
                            }
                            const sub = allSubscribers.find(s => s.email.trim().toLowerCase() === selectedMemberStats.trim().toLowerCase());
                            if (sub) {
                              return (
                                <div className="flex flex-wrap items-center gap-2 mt-1.5">
                                  {sub.firstName && (
                                    <span className="text-xs font-bold text-[#1D3B31] bg-[#FAF6EE] px-2 py-0.5 rounded-lg border border-[#C99A3B]/40">
                                      Prénom : {sub.firstName}
                                    </span>
                                  )}
                                  {((sub as any).role === 'subscriber' || (sub as any).isSubscriber) && (
                                    <span className="text-xs font-black text-[#9A6F18] bg-[#FAF6EE] px-2.5 py-0.5 rounded-lg border border-[#C99A3B]/50 inline-flex items-center gap-1 shadow-2xs">
                                      👑 Accès Abonné Actif (Tous les jeux débloqués)
                                    </span>
                                  )}
                                  {sub.deleteRequested && (
                                    <span className="text-xs font-black text-rose-700 bg-rose-50 px-2.5 py-0.5 rounded-lg border border-rose-200 animate-pulse">
                                      🚨 Suppression Demandée
                                    </span>
                                  )}
                                </div>
                              );
                            }
                            return null;
                          })()}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {(() => {
                            if (selectedMemberStats === '__GUESTS_ALL__') return null;
                            const sub = allSubscribers.find(s => s.email.trim().toLowerCase() === selectedMemberStats.trim().toLowerCase());
                            if (!sub) return null;
                            const isSub = (sub as any).role === 'subscriber' || (sub as any).isSubscriber;
                            return (
                              <>
                                <button
                                  onClick={() => handleToggleSubscriberAccess(selectedMemberStats)}
                                  className={`text-xs font-black px-3 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1 shadow-2xs border ${
                                    isSub 
                                      ? 'bg-amber-50 hover:bg-amber-600 text-amber-700 hover:text-white border-amber-200 hover:border-transparent' 
                                      : 'bg-[#EEF6F3] hover:bg-[#21463A] text-[#21463A] hover:text-white border-[#21463A]/30 hover:border-transparent'
                                  }`}
                                >
                                  {isSub ? "🔓 Retirer l'accès Abonné" : "👑 Activer l'accès Abonné"}
                                </button>
                                <button
                                  onClick={() => handleDeleteSubscriber(selectedMemberStats)}
                                  className="text-xs font-black text-rose-600 hover:text-white bg-rose-50 hover:bg-rose-600 border border-rose-200 hover:border-transparent px-3 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1 shadow-2xs"
                                >
                                  🗑️ Supprimer le compte
                                </button>
                              </>
                            );
                          })()}
                          <button 
                            onClick={() => setSelectedMemberStats(null)} 
                            className="text-xs font-bold text-[#1D3B31] hover:text-[#FAF6EE] bg-[#FAF6EE] hover:bg-[#21463A] px-3 py-1.5 rounded-xl transition-colors cursor-pointer border border-[#C99A3B]/45"
                          >
                            Retour aux membres
                          </button>
                        </div>
                      </div>
                      <div className="space-y-3">
                        {Object.entries(
                          activeScores.filter(s => {
                            if (selectedMemberStats === '__GUESTS_ALL__') {
                              return s.isGuest || !s.isSubscriber || (s.playerName && (s.playerName.toLowerCase().startsWith('invité') || s.playerName.toLowerCase().startsWith('invite') || !s.playerName.includes('@')));
                            }
                            return s.playerName && s.playerName.trim().toLowerCase() === selectedMemberStats.trim().toLowerCase();
                          }).reduce((acc, s) => {
                            if (!acc[s.gameId]) acc[s.gameId] = { plays: 0, score: 0, maxScore: 0, date: 0 };
                            acc[s.gameId].plays++;
                            acc[s.gameId].score += s.score;
                            acc[s.gameId].maxScore += s.maxScore;
                            acc[s.gameId].date = Math.max(acc[s.gameId].date, s.completedAt);
                            return acc;
                          }, {} as Record<string, { plays: number, score: number, maxScore: number, date: number }>)
                        ).sort((a: any, b: any) => b[1].date - a[1].date).map(([gameId, data]: [string, any]) => {
                          const game = games.find(g => g.id === gameId || g.shortCode === gameId || g.id === `game-${gameId}`);
                          if (!game) return null;
                          const rate = data.maxScore > 0 ? Math.round((data.score / data.maxScore) * 100) : 0;
                          return (
                            <div key={gameId} className="p-4 bg-[#FAF6EE] rounded-2xl border border-[#C99A3B]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                              <div>
                                <div className="font-bold text-[#1D3B31] text-base">{game.title}</div>
                                <div className="text-xs text-[#5C534A] font-medium mt-1">
                                  Joué <span className="font-bold text-[#B82E3D]">{data.plays} fois</span> • Dernier essai : {new Date(data.date).toLocaleDateString()}
                                </div>
                              </div>
                              <div className="text-left sm:text-right">
                                <div className="text-[10px] uppercase tracking-wider font-extrabold text-[#6B7672] mb-0.5">Taux de réussite global</div>
                                <div className={`font-black text-xl ${rate >= 75 ? 'text-[#21463A]' : rate >= 40 ? 'text-[#B82E3D]' : 'text-[#5C534A]'}`}>
                                  {rate}%
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        ) : (
          <div className="space-y-6 max-w-7xl mx-auto">
            <MailClubPromoCard
              context="games"
              isSubscriber={false}
              onOpenMailClub={handleOpenMailClub}
            />

            {/* TOP SUMMARY STATS */}
            {(() => {
              const publishedAdventuresCount = adventures.filter((a) => !a.isDraft).length;
              return (
                <div className="grid grid-cols-3 gap-2 sm:gap-4">
                  <div className={`relative bg-gradient-to-br ${studioStatCard1Grad} p-2.5 sm:p-4 rounded-xl sm:rounded-2xl border border-[#C99A3B]/50 shadow-2xs overflow-hidden`}>
                    <HollySprigCorner className="hidden sm:block top-2 right-2 !w-7 !h-7 opacity-80" />
                    <p className="text-[9px] sm:text-[11px] font-extrabold text-[#21463A] uppercase tracking-wide leading-tight truncate">
                      <span className="sm:hidden">Jeux actifs</span>
                      <span className="hidden sm:inline">Jeux Actifs ({standaloneCatalogGames.length})</span>
                    </p>
                    <div className="flex flex-col sm:flex-row sm:items-baseline gap-0 sm:gap-2 mt-0.5 sm:mt-1">
                      <span className="font-editorial text-xl sm:text-2xl font-extrabold text-[#1D3B31] tabular-nums leading-tight">
                        {standaloneCatalogGames.length}
                      </span>
                      <span className="text-[10px] sm:text-xs text-[#21463A] font-bold truncate">
                        Prêts à jouer
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('adventures')}
                    className={`relative bg-gradient-to-br ${studioStatCard2Grad} hover:border-[#21463A] p-2.5 sm:p-4 rounded-xl sm:rounded-2xl border border-[#21463A]/40 shadow-2xs overflow-hidden text-left transition-colors cursor-pointer`}
                  >
                    <HollySprigCorner className="hidden sm:block top-2 right-2 !w-7 !h-7 opacity-80" />
                    <p className="text-[9px] sm:text-[11px] font-extrabold text-[#21463A] uppercase tracking-wide leading-tight truncate">
                      <span className="sm:hidden">Aventures</span>
                      <span className="hidden sm:inline">Aventures Disponibles ({publishedAdventuresCount})</span>
                    </p>
                    <div className="flex flex-col sm:flex-row sm:items-baseline gap-0 sm:gap-2 mt-0.5 sm:mt-1">
                      <span className="font-editorial text-xl sm:text-2xl font-extrabold text-[#21463A] tabular-nums leading-tight">
                        {publishedAdventuresCount}
                      </span>
                      <span className="text-[10px] sm:text-xs text-[#21463A] font-bold truncate">
                        <span className="sm:hidden">
                          {adventures.length > publishedAdventuresCount
                            ? `/${adventures.length} au total`
                            : 'Parcours'}
                        </span>
                        <span className="hidden sm:inline">
                          {adventures.length > publishedAdventuresCount
                            ? `En ligne (${adventures.length} au total)`
                            : 'Parcours & enquêtes'}
                        </span>
                      </span>
                    </div>
                  </button>
                  <div className={`relative bg-gradient-to-br ${studioStatCard3Grad} p-2.5 sm:p-4 rounded-xl sm:rounded-2xl border border-[#C99A3B]/50 shadow-2xs overflow-hidden`}>
                    <HollySprigCorner className="hidden sm:block top-2 right-2 !w-7 !h-7 opacity-80" />
                    <p className="text-[9px] sm:text-[11px] font-extrabold text-[#B82E3D] uppercase tracking-wide leading-tight truncate">
                      <span className="sm:hidden">Parties</span>
                      <span className="hidden sm:inline">Parties Totales</span>
                    </p>
                    <div className="flex flex-col sm:flex-row sm:items-baseline gap-0 sm:gap-2 mt-0.5 sm:mt-1">
                      <span className="font-editorial text-xl sm:text-2xl font-extrabold text-[#B82E3D] tabular-nums leading-tight">
                        {scores.length}
                      </span>
                      <span className="text-[10px] sm:text-xs text-[#8E202C] font-bold truncate">
                        Jouées
                      </span>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* MAIN GAMES LIST CARD */}
            <div className="relative bg-white border-2 border-[#C99A3B]/50 rounded-[28px] shadow-[0_14px_34px_rgba(33,70,58,0.10)] overflow-hidden">
              <div className={`relative bg-gradient-to-b ${studioHeaderGrad} border-b border-[#C99A3B]/35`}>
                <ChaletAwningStrip />

                <HollySprigCorner className="top-12 sm:top-14 right-4 opacity-90" />

                <div className="p-5 sm:px-7 sm:py-5 flex flex-col gap-3.5">
                  <div className="min-w-0 pr-10">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-[#4A5A54] mb-1">
                      <span className="text-[#21463A] font-extrabold">Studio Créateur</span>
                      <span aria-hidden="true" className="text-[#C99A3B]">·</span>
                      <span>Mode Administrateur</span>
                      <span aria-hidden="true" className="text-[#C99A3B]">·</span>
                      <span className="text-[#B82E3D] font-extrabold">
                        {standaloneCatalogGames.length} jeu{standaloneCatalogGames.length > 1 ? 'x' : ''}
                        {adventures.length > 0
                          ? ` · ${adventures.length} aventure${adventures.length > 1 ? 's' : ''}`
                          : ''}{' '}
                        au catalogue
                      </span>
                    </div>
                    <DirectText
                      as="h2"
                      editing={isAdminDirectEditingGames}
                      value={activeAdminGamesCopy.adminTitle}
                      onChange={(val) => setAdminGamesCopyDraft((d) => ({ ...d, adminTitle: val }))}
                      className="font-editorial font-bold text-[#1D3B31] text-xl sm:text-2xl leading-tight"
                    />
                    <DirectText
                      as="p"
                      multiline
                      editing={isAdminDirectEditingGames}
                      value={activeAdminGamesCopy.adminSubtitle}
                      onChange={(val) => setAdminGamesCopyDraft((d) => ({ ...d, adminSubtitle: val }))}
                      className="text-xs sm:text-sm text-[#4A5A54] font-medium mt-1 leading-relaxed w-full"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#C99A3B]/25">
                    <button
                      onClick={() => {
                        setEditingGame(null);
                        setActiveTab('create');
                      }}
                      className="bg-[#B82E3D] hover:bg-[#9E2431] text-[#FAF6EE] border border-[#F3D27A]/50 px-3.5 py-1.5 rounded-full text-xs font-extrabold shadow-2xs transition-all cursor-pointer active:scale-95 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <PlusCircle className="w-3.5 h-3.5 text-[#F3D27A]" />
                      <span>Créer un nouveau jeu</span>
                    </button>
                    <label
                      className="bg-[#FAF6EE] hover:bg-[#F2EAD8] text-[#21463A] border border-[#21463A]/30 px-3 py-1.5 rounded-full text-xs font-bold shadow-2xs transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      title="Importer des jeux en JSON"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#21463A]" />
                      <span>Importer des jeux (Tous styles)</span>
                      <input
                        type="file"
                        accept=".json,application/json"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleImportAllGamesJson(file);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </label>
                    <button
                      onClick={handleExportAllGameTemplatesJson}
                      className="bg-[#8E202C] hover:bg-[#721922] text-[#FAF6EE] border border-[#F3D27A]/40 px-3 py-1.5 rounded-full text-xs font-bold shadow-2xs transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      title="Télécharger le fichier JSON contenant tous les modèles de jeux avec structures et exemples pour IA externe"
                    >
                      <FileJson className="w-3.5 h-3.5 text-[#F3D27A]" />
                      <span>Exporter tous les modèles de jeux</span>
                    </button>
                    <button
                      onClick={() => {
                        void import('./utils/adventureSpecification').then((m) =>
                          m.downloadAdventureSpecificationJson()
                        );
                      }}
                      className="bg-[#21463A] hover:bg-[#17332A] text-[#FAF6EE] border border-[#F3D27A]/45 px-3 py-1.5 rounded-full text-xs font-bold shadow-2xs transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      title="Télécharger la spécification JSON complète des Aventures multi-jeux, embranchements et objets virtuels pour IA externe"
                    >
                      <Compass className="w-3.5 h-3.5 text-[#F3D27A]" />
                      <span>Exporter les spécifications des aventures</span>
                    </button>
                    <button
                      onClick={() => setActiveTab('adventures')}
                      className="bg-[#FAF6EE] hover:bg-[#F2EAD8] text-[#1D3B31] border border-[#C99A3B]/50 px-3 py-1.5 rounded-full text-xs font-bold shadow-2xs transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Compass className="w-3.5 h-3.5 text-[#B82E3D]" />
                      <span>Gérer les Aventures ({adventures.length})</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* GAME TYPE FILTER & SEARCH BAR (FESTIVE CHRISTMAS EDITION) */}
              <div className="p-4 sm:px-7 sm:py-4 border-b border-[#C99A3B]/30 bg-[#FAF6EE]/60">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  {/* LEFT: DROPDOWN SELECT FOR GAME TYPE */}
                  <div className="flex items-center gap-2.5 w-full sm:w-auto">
                    {(() => {
                      const GAME_TYPE_NAMES: Record<string, { label: string; icon: string }> = {
                        wordsearch: { label: 'Mots Mêlés', icon: '🔍' },
                        coded_phrase: { label: 'Phrase Codée', icon: '🔤' },
                        text_ajoure: { label: 'Texte Ajouré & Pochoir', icon: '✂️' },
                        fortune_wheel: { label: 'Roue de la Fortune', icon: '🎡' },
                        slidingpuzzle: { label: 'Puzzle Coulissant', icon: '🧩' },
                        nonogram: { label: 'Nonogramme', icon: '⬛' },
                        logigramme: { label: 'Logigramme', icon: '📊' },
                        sudoku: { label: 'Sudoku', icon: '🔢' },
                        crossword: { label: 'Mots Croisés', icon: '✏️' },
                        hangman: { label: 'Le Pendu', icon: '🪢' },
                        scramble: { label: 'Brouillage de mots', icon: '🔀' },
                        quiz: { label: 'Quiz Interactif', icon: '🧠' },
                        memory: { label: 'Jeu de Mémoire', icon: '🃏' },
                        flashcards: { label: 'Cartes Éclair', icon: '💡' },
                        secret_code: { label: 'Code Secret', icon: '🔐' },
                        maze: { label: 'Labyrinthe', icon: '🌀' },
                        hidden_objects: { label: 'Cherche & Trouve', icon: '🔎' },
                        spot_difference: { label: 'Trouve les Différences', icon: '🎯' },
                        odd_one_out: { label: 'Trouver l’Intrus', icon: '❓' },
                        cryptogram: { label: 'Cryptogramme', icon: '📜' },
                        takuzu: { label: 'Takuzu', icon: '⚪' },
                        kakuro: { label: 'Kakuro', icon: '📐' },
                        battleship: { label: 'Bataille Navale', icon: '🚢' },
                        magic_square: { label: 'Carré Magique', icon: '🧮' },
                        hitori: { label: 'Hitori', icon: '⬛' },
                        futoshiki: { label: 'Futoshiki', icon: '↔️' },
                        hashi: { label: 'Hashi (Ponts)', icon: '🌉' },
                        slitherlink: { label: 'Slitherlink', icon: '➰' },
                        shadow_match: { label: 'Jeu des Ombres', icon: '👥' },
                        fenetres: { label: 'Les fenêtres de Valbrume', icon: '🪟' },
                        static_local: { label: 'Jeux locaux (Ateliers)', icon: '🕰️' },
                        association: { label: 'Association', icon: '🔗' },
                        true_false: { label: 'Vrai ou Faux', icon: '✅' },
                        who_am_i: { label: 'Qui suis-je ?', icon: '🎭' },
                        logical_sequence: { label: 'Suite Logique', icon: '➡️' },
                        adventure: { label: 'Aventure interactive', icon: '🧭' }
                      };

                      const typeCounts: Record<string, number> = {};
                      if (adventures.length > 0) {
                        typeCounts['adventure'] = adventures.length;
                      }
                      [...standaloneCatalogGames, ...STATIC_GAME_ITEMS].forEach(g => {
                        const t = (g.gameType === 'phrase') ? 'coded_phrase' : g.gameType;
                        typeCounts[t] = (typeCounts[t] || 0) + 1;
                      });

                      const existingTypes = Object.keys(typeCounts).map(t => ({
                        type: t,
                        label: GAME_TYPE_NAMES[t]?.label || t,
                        icon: GAME_TYPE_NAMES[t]?.icon || '🎮',
                        count: typeCounts[t] || 0
                      })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

                      return (
                        <div className="relative w-full sm:w-72">
                          <Gamepad2 className="w-4 h-4 text-[#B82E3D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <select
                            value={selectedGameTypeFilter}
                            onChange={(e) => setSelectedGameTypeFilter(e.target.value)}
                            className={`w-full appearance-none pl-9.5 pr-8 py-2.5 text-xs font-extrabold rounded-full border transition-all cursor-pointer shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#21463A]/20 ${
                              selectedGameTypeFilter !== 'all'
                                ? 'bg-[#21463A] text-[#FAF6EE] border-[#C99A3B]'
                                : 'bg-white hover:bg-[#FAF6EE] text-[#1D3B31] border-[#C99A3B]/45'
                            }`}
                          >
                            <option value="all">
                              {studioTokens.themeEmoji} Tous les types ({standaloneCatalogGames.length + STATIC_GAME_ITEMS.length + adventures.length})
                            </option>
                            {existingTypes.map((gt) => (
                              <option key={gt.type} value={gt.type}>
                                {gt.icon} {gt.label} ({gt.count})
                              </option>
                            ))}
                          </select>
                          <ChevronDown className={`w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none ${selectedGameTypeFilter !== 'all' ? 'text-[#FAF6EE]' : 'text-[#21463A]'}`} />
                          {selectedGameTypeFilter !== 'all' && (
                            <button
                              type="button"
                              onClick={() => setSelectedGameTypeFilter('all')}
                              className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-[#B82E3D] text-white rounded-full text-[9px] font-black flex items-center justify-center shadow-xs hover:bg-[#9E2431] cursor-pointer"
                              title="Réinitialiser le filtre type"
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  {/* RIGHT: SEARCH INPUT */}
                  <div className="relative shrink-0 w-full sm:w-72">
                    <Search className="w-4 h-4 text-[#21463A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      placeholder="Rechercher un jeu de l'atelier..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full bg-white hover:bg-[#FDFBF7] focus:bg-white border border-[#C99A3B]/45 rounded-full pl-9.5 pr-8 py-2.5 text-xs font-bold text-[#1D3B31] placeholder:text-[#7A8682] focus:outline-none focus:border-[#21463A] focus:ring-2 focus:ring-[#21463A]/15 shadow-2xs transition-all"
                    />
                    {searchQuery && (
                      <button
                        onClick={() => setSearchQuery('')}
                        aria-label="Effacer la recherche"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7A8682] hover:text-[#B82E3D] text-xs font-black cursor-pointer p-0.5"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* GAME & ADVENTURE CARDS GRID */}
              {(() => {
                const qLower = searchQuery.trim().toLowerCase();

                const displayAdventures = adventures
                  .filter((adv) => {
                    if (selectedGameTypeFilter && selectedGameTypeFilter !== 'all' && selectedGameTypeFilter !== 'adventure') {
                      return false;
                    }
                    if (
                      selectedCategoryFilters &&
                      selectedCategoryFilters.length > 0 &&
                      !selectedCategoryFilters.includes('Toutes')
                    ) {
                      const matchesCat = selectedCategoryFilters.some((filterId) => {
                        if (filterId === 'Club') return adv.accessType === 'members';
                        if (filterId === 'Gratuit') return !adv.accessType || adv.accessType === 'public';
                        if (filterId === 'Abonnés') return adv.accessType === 'subscribers';
                        if (filterId === 'Aventures') return true;
                        return false;
                      });
                      if (!matchesCat) return false;
                    }
                    if (qLower) {
                      const matchesTitle = adv.title.toLowerCase().includes(qLower);
                      const matchesDesc = (adv.description || '').toLowerCase().includes(qLower);
                      const matchesTag = 'aventure'.includes(qLower) || 'enquête'.includes(qLower);
                      if (!matchesTitle && !matchesDesc && !matchesTag) return false;
                    }
                    return true;
                  })
                  .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

                const displayGames = [...standaloneCatalogGames, ...STATIC_GAME_ITEMS].filter(game => {
                  const isStatic = isStaticLocalGame(game);
                  const matchesCategory = (() => {
                    if (!selectedCategoryFilters || selectedCategoryFilters.length === 0 || selectedCategoryFilters.includes('Toutes')) {
                      return true;
                    }
                    return selectedCategoryFilters.some(filterId => {
                      if (filterId === 'Club') return !isStatic && Boolean(game.isClubGame || game.accessType === 'members');
                      if (filterId === 'Gratuit') return isStatic || game.accessType === 'public' || (!game.accessType && !game.isClubGame);
                      if (filterId === 'Abonnés') return !isStatic && game.accessType === 'subscribers';
                      if (filterId === 'Favoris') return !isStatic && favorites.includes(game.id);
                      return getGameCategory(game) === filterId;
                    });
                  })();

                  const matchesGameType = (() => {
                    if (!selectedGameTypeFilter || selectedGameTypeFilter === 'all') return true;
                    if (selectedGameTypeFilter === 'adventure') return false;
                    if (selectedGameTypeFilter === 'coded_phrase') return game.gameType === 'coded_phrase' || game.gameType === 'phrase';
                    if (selectedGameTypeFilter === 'phrase') return game.gameType === 'coded_phrase' || game.gameType === 'phrase';
                    return game.gameType === selectedGameTypeFilter;
                  })();

                  const matchesSearch = isStatic
                    ? matchesStaticGameSearch(game, qLower)
                    : !qLower ||
                      game.title.toLowerCase().includes(qLower) ||
                      game.description.toLowerCase().includes(qLower) ||
                      (game.shortCode && game.shortCode.toLowerCase().includes(qLower)) ||
                      (game.data?.text && String(game.data.text).toLowerCase().includes(qLower));

                  return matchesCategory && matchesGameType && matchesSearch;
                }).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

                if (displayGames.length === 0 && displayAdventures.length === 0) {
                  return (
                    <div className="p-12 text-center max-w-md mx-auto">
                      <p className="font-editorial text-base font-bold text-[#1D3B31] mb-2">
                        Aucun jeu trouvé
                      </p>
                      <p className="text-xs text-[#5C534A] mb-4">
                        Modifie ou réinitialise tes critères de filtrage pour afficher tes jeux.
                      </p>
                      <button
                        onClick={() => {
                          setSelectedCategoryFilters(['Toutes']);
                          setSelectedGameTypeFilter('all');
                          setSearchQuery('');
                        }}
                        className="text-xs font-bold bg-[#21463A] hover:bg-[#B82E3D] text-[#FAF6EE] px-5 py-2.5 rounded-full border border-[#C99A3B]/40 transition-colors cursor-pointer"
                      >
                        Réinitialiser tous les filtres
                      </button>
                    </div>
                  );
                }

                return (
                  <div className="p-6 sm:p-7 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 bg-gradient-to-b from-white to-[#FAF6EE]/40">
                    {displayAdventures.map((adv) => (
                      <AdventureCatalogCard
                        key={`adv-${adv.id}`}
                        adventure={adv}
                        progress={adventureProgressMap[adv.id]}
                        canEdit={true}
                        onOpenAdventure={(a) => handleOpenAdventure(a)}
                        onManageAdventure={() => setActiveTab('adventures')}
                      />
                    ))}
                    {displayGames.map(game => {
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
                      return (
                        <GameCard
                          key={game.id}
                          game={game}
                          canEdit={!isStatic}
                          isFavorite={!isStatic && favorites.includes(game.id)}
                          onToggleFavorite={isStatic ? undefined : toggleFavorite}
                          onEdit={isStatic ? undefined : handleEditGame}
                          onToggleDraft={isStatic ? undefined : handleToggleDraft}
                          onToggleClubAccess={isStatic ? undefined : handleToggleClubAccess}
                          onToggleAccessType={isStatic ? undefined : handleToggleAccessType}
                          onPlay={(g) => {
                            if (isStatic) {
                              setActiveStaticGame(g);
                              return;
                            }
                            setPlayingGame(g);
                            navigateToPath(`/jeu/${encodeURIComponent(g.shortCode || g.id.replace('game-', ''))}`, { silent: true });
                            window.scrollTo({ top: 0, behavior: 'instant' as any });
                          }}
                          onViewStats={isStatic ? undefined : (g => setSelectedGameForStats(g))}
                          onDelete={isStatic ? undefined : handleDeleteGame}
                          scores={isStatic ? [] : scores}
                        />
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          </div>
        )}
      </main>

      {activeStaticGame && (
        <StaticGameViewer
          game={activeStaticGame}
          onClose={() => setActiveStaticGame(null)}
        />
      )}

      {selectedGameForStats && (
        <SubscriberStatsModal
          game={selectedGameForStats}
          scores={scores}
          subscribers={allSubscribers}
          onClose={() => setSelectedGameForStats(null)}
        />
      )}

      {/* FOOTER */}
      <Footer />

      {/* LOGIN SUCCESS TOAST */}
      {loginSuccessToast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[100] animate-fade-in pointer-events-none">
          <div className="bg-white border-2 border-[#C99A3B] px-6 py-3 rounded-2xl shadow-xl flex items-center gap-3">
            <div className="w-8 h-8 bg-[#EEF6F3] rounded-full flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-[#21463A]" />
            </div>
            <p className="text-sm font-black text-[#1D3B31] whitespace-nowrap">
              {loginSuccessToast}
            </p>
          </div>
        </div>
      )}

      {showChangelogModal && isAdminEmail(currentUserEmail) && (
        <AdminChangelogModal onClose={() => setShowChangelogModal(false)} />
      )}

      {/* BOUTON REVENIR EN HAUT DE PAGE */}
      <ScrollToTopButton />

      {renderGlobalCartDrawer()}

      {syncToast && (
        <div className={`fixed bottom-6 right-4 sm:right-8 z-50 px-4 py-3 rounded-2xl shadow-xl border text-xs font-bold flex items-center gap-2 animate-bounce ${
          syncToast.type === 'success' 
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800' 
            : 'bg-rose-50 border-rose-200 text-rose-800'
        }`}>
          <span>{syncToast.message}</span>
        </div>
      )}
    </div>
    </>
  );
}
