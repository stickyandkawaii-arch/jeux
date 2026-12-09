import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { GameItem, PlayerScore, GameType, UploadedImage, GameCategory, PostInteraction, PostInteractionLog, PostOfficeSettings, AdventDay, AdventCalendarSettings, AdventOpenLog, MailClubPageSettings, HomePageSettings, ContactPageSettings, ShopProduct, ShopStoreSettings, ShopOrder, ShopCartItem, ShopFlashSale, ShopCustomerProfile, ShopNewsletterSubscriber, ShopCartRecord, ShopReminderLog, ShopAnalyticsDailyDoc, ShopCartStage, ShopCustomerAddress } from './types';
import { DEFAULT_GAMES } from './data/defaultGames';
import { DEFAULT_POST_INTERACTIONS, DEFAULT_POST_OFFICE_SETTINGS } from './data/defaultPostInteractions';
import { DEFAULT_ADVENT_DAYS, DEFAULT_ADVENT_SETTINGS } from './data/defaultAdventDays';
import { Header } from './components/Header';
import { GameCard } from './components/GameCard';
import { GameCreator } from './components/GameCreator';
import { GeneratorHub } from './components/GeneratorHub';
import { CardGenerator } from './components/CardGenerator';
import { ImageUploader } from './components/ImageUploader';
import { SharedImageViewer } from './components/SharedImageViewer';
import { SubscriberStatsModal } from './components/SubscriberStatsModal';
import { SingleGamePortal } from './components/SingleGamePortal';
import { MemberDashboardView } from './components/MemberDashboardView';
import { VisitorPortalView } from './components/VisitorPortalView';
import { LoginScreen } from './components/SubscriberViews';
import { PostOfficePortal } from './components/postoffice/PostOfficePortal';
import { AdventCalendarPortal } from './components/advent/AdventCalendarPortal';
import { MailClubPage } from './components/mailclub/MailClubPage';
import { DEFAULT_MAIL_CLUB_SETTINGS } from './data/defaultMailClubSettings';
import { HomePage } from './components/home/HomePage';
import { DEFAULT_HOME_SETTINGS } from './data/defaultHomeSettings';
import { ContactPage } from './components/contact/ContactPage';
import { DEFAULT_CONTACT_SETTINGS } from './data/defaultContactSettings';
import { ShopPortal } from './components/shop/ShopPortal';
import { DEFAULT_SHOP_PRODUCTS, DEFAULT_SHOP_SETTINGS, DEFAULT_SHOP_EMAIL_TEMPLATES, formatPriceCents } from './data/defaultShopSettings';
import { resolveEffectiveProductPricing } from './utils/shopPricing';
import { readStoredConsent, shopAnalytics } from './utils/shopAnalytics';
import { OfficialShopHeader } from './components/OfficialShopHeader';
import { getGameCategory, isAdminEmail, getCustomSlugs } from './utils/categoriesAndUrls';
import {
  resolveAppRoute,
  navigateToMainHome,
  navigateToGamesSalon,
  ShopTabRoute,
} from './utils/appRouter';
import { db, collection, doc, setDoc, deleteDoc, getDoc, getDocs, updateDoc, runTransaction, onSnapshot, query, where, handleFirestoreError, OperationType, auth, onAuthStateChanged, deserializeFromFirestore, sanitizeForFirestore } from './firebase';
import { performCloudSync, restoreFromCloud, getCurrentScheduledSlot, getLastSyncTime, LAST_SYNC_SLOT_KEY, isSampleGame, isGameDeleted, addDeletedGameId, exportToJsonBackup, importFromJsonFile } from './services/cloudSync';
import { CloudSyncBar } from './components/CloudSyncBar';
import { AdminChangelogModal } from './components/AdminChangelogModal';
import { Footer } from './components/Footer';
import { ScrollToTopButton } from './components/ScrollToTopButton';
import {
  arrayBufferToBase64,
  inferMimeType,
  isUnexpectedHtmlResponse,
  saveRewardFileToFirestore,
} from './utils/rewardFiles';

import { Play, Trophy, Sparkles, CheckCircle2, User, Gamepad2, PlusCircle, Search, BookOpen, Brain, Puzzle, HelpCircle, LayoutGrid, LogOut, Cloud, RefreshCw, Check, Heart, Crown, Filter, ChevronDown, Users } from 'lucide-react';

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



function resolveGameSynchronously(codeOrId: string, payloadStr: string, currentGames: GameItem[], allowGenericFallback: boolean = true): GameItem | null {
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
      const directFound = currentGames.find(g => g.id === target || g.shortCode === target || g.id.replace('game-', '') === target);
      if (directFound) return directFound;
    }
  } catch (e) {}

  // 2. Search in current games (case-insensitive)
  const cleanLookup = codeOrId.trim().toLowerCase();
  const found = currentGames.find(g => 
    g.id.toLowerCase() === cleanLookup || 
    (g.shortCode && g.shortCode.toLowerCase() === cleanLookup) ||
    g.id.replace('game-', '').toLowerCase() === cleanLookup ||
    g.id.slice(0, 6).toLowerCase() === cleanLookup ||
    (cleanLookup === '178868' && (g.id === 'game-178868' || g.shortCode === '178868'))
  );
  if (found) return found;

  // 3. Search in localStorage
  try {
    const saved = localStorage.getItem('gamecraft_games');
    if (saved) {
      const parsed: GameItem[] = JSON.parse(saved);
      const localFound = parsed.find(g => 
        g.id.toLowerCase() === cleanLookup || 
        (g.shortCode && g.shortCode.toLowerCase() === cleanLookup) ||
        g.id.replace('game-', '').toLowerCase() === cleanLookup ||
        (cleanLookup === '178868' && (g.id === 'game-178868' || g.shortCode === '178868'))
      );
      if (localFound) return localFound;
    }
  } catch (e) {}

  // 3.5 Search in DEFAULT_GAMES
  const defaultFound = DEFAULT_GAMES.find(g => 
    g.id.toLowerCase() === cleanLookup || 
    (g.shortCode && g.shortCode.toLowerCase() === cleanLookup) ||
    g.id.replace('game-', '').toLowerCase() === cleanLookup ||
    (codeOrId.toUpperCase() === 'VALBRU' && g.id === 'game-valbrume01') ||
    (codeOrId.toLowerCase().includes('valbrume') && g.id === 'game-valbrume01') ||
    (codeOrId.toUpperCase() === 'CODE01' && g.id === 'game-phrase01') ||
    (codeOrId.toLowerCase().includes('phrase') && g.gameType === 'coded_phrase')
  );
  if (defaultFound) return defaultFound;

  // 4. Default fallback for Gazette 178868
  if (cleanLookup === '178868' || cleanLookup.includes('178868')) {
    return GAZETTE_178868_GAME;
  }

  if (!allowGenericFallback) {
    return null;
  }

  // 5. Generic dynamic fallback for direct URL payload links
  return {
    id: codeOrId.startsWith('game-') ? codeOrId : `game-${codeOrId}`,
    shortCode: codeOrId,
    title: `Jeu Spécial (${codeOrId})`,
    description: "Jeu interactif Sticky & Kawaii !",
    gameType: 'slidingpuzzle',
    category: 'Logique',
    creatorName: 'KarineCréa',
    themeColor: 'rose',
    createdAt: Date.now(),
    stats: { playsCount: 0, completionsCount: 0 },
    data: {
      gridSize: 3,
      imageUrl: "/assets/logo.png"
    }
  };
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
  const [subApp, setSubApp] = useState<'games' | 'poste' | 'avent' | 'mailclub' | 'home' | 'contact' | 'shop'>(() => resolveAppRoute().subApp);
  const [shopTab, setShopTab] = useState<ShopTabRoute>(() => resolveAppRoute().shopTab || 'all');
  const [selectedShopProductSlug, setSelectedShopProductSlug] = useState<string | null>(() => resolveAppRoute().productSlug || null);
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

  const [activeTab, setActiveTab] = useState<'games' | 'create' | 'stats' | 'dashboard' | 'generator' | 'uploader'>('games');
  const [selectedCategoryFilters, setSelectedCategoryFilters] = useState<string[]>(['Toutes']);
  const [selectedGameTypeFilter, setSelectedGameTypeFilter] = useState<string>('all');
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sharedImageViewing, setSharedImageViewing] = useState<UploadedImage | null>(null);

  const [selectedMemberStats, setSelectedMemberStats] = useState<string | null>(null);
  const [selectedGameForStats, setSelectedGameForStats] = useState<GameItem | null>(null);
  const [editingGame, setEditingGame] = useState<GameItem | null>(null);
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
      return localStorage.getItem('gazette_user_email') || '';
    } catch (e) {
      return '';
    }
  });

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
      return resolveGameSynchronously(urlCode.code, urlCode.payload, games);
    }
    return null;
  });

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

  const [mailClubSettings, setMailClubSettings] = useState<MailClubPageSettings>(() => {
    try {
      const saved = localStorage.getItem('mailclub_page_settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return { ...DEFAULT_MAIL_CLUB_SETTINGS, ...parsed };
        }
      }
    } catch (e) {}
    return DEFAULT_MAIL_CLUB_SETTINGS;
  });

  const handleSaveMailClubSettings = async (nextSettings: MailClubPageSettings) => {
    const withTs: MailClubPageSettings = {
      ...nextSettings,
      updatedAt: Date.now(),
    };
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
      } catch (e) {
        console.warn("Could not save mail_club_settings to Firestore:", e);
      }
    }
  };

  const [homeSettings, setHomeSettings] = useState<HomePageSettings>(() => {
    try {
      const saved = localStorage.getItem('mailclub_home_settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return { ...DEFAULT_HOME_SETTINGS, ...parsed };
        }
      }
    } catch (e) {}
    return DEFAULT_HOME_SETTINGS;
  });

  const handleSaveHomeSettings = async (nextSettings: HomePageSettings) => {
    const withTs: HomePageSettings = {
      ...nextSettings,
      updatedAt: Date.now(),
    };
    setHomeSettings(withTs);
    try {
      localStorage.setItem('mailclub_home_settings', JSON.stringify(withTs));
    } catch (e) {}
    try {
      await fetch('/api/home-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings: withTs }),
      });
    } catch (e) {}
    if (isFirebaseAuthed) {
      try {
        await setDoc(doc(db, 'home_settings', 'default'), sanitizeForFirestore(withTs), { merge: true });
      } catch (e) {
        console.warn("Could not save home_settings to Firestore:", e);
      }
    }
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
    const withTs: ContactPageSettings = {
      ...DEFAULT_CONTACT_SETTINGS,
      ...nextSettings,
      updatedAt: Date.now(),
    };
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
      } catch (e) {
        console.warn("Could not save contact_settings to Firestore:", e);
      }
    }
  };

  // E-COMMERCE SHOP & SUMUP BV STATE
  const [shopProducts, setShopProducts] = useState<ShopProduct[]>(() => {
    try {
      const saved = localStorage.getItem('sticky_shop_products');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return DEFAULT_SHOP_PRODUCTS;
  });

  const [shopSettings, setShopSettings] = useState<ShopStoreSettings>(() => {
    try {
      const saved = localStorage.getItem('sticky_shop_settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return { ...DEFAULT_SHOP_SETTINGS, ...parsed };
        }
      }
    } catch (e) {}
    return DEFAULT_SHOP_SETTINGS;
  });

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
    } catch (e) {}
  }, [shopCart]);

  const [firebaseUserUid, setFirebaseUserUid] = useState<string>('');
  const prevFirebaseUidRef = useRef<string>('');

  const [shopFlashSales, setShopFlashSales] = useState<ShopFlashSale[]>(() => {
    try {
      const saved = localStorage.getItem('sticky_shop_flash_sales');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return [];
  });

  const [shopCustomers, setShopCustomers] = useState<ShopCustomerProfile[]>(() => {
    try {
      const saved = localStorage.getItem('sticky_shop_customers');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return [];
  });

  const [shopNewsletterSubs, setShopNewsletterSubs] = useState<ShopNewsletterSubscriber[]>(() => {
    try {
      const saved = localStorage.getItem('sticky_shop_newsletter');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return [];
  });

  const [shopCarts, setShopCarts] = useState<ShopCartRecord[]>(() => {
    try {
      const saved = localStorage.getItem('sticky_shop_carts');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return [];
  });

  const [shopReminderLogs, setShopReminderLogs] = useState<ShopReminderLog[]>(() => {
    try {
      const saved = localStorage.getItem('sticky_shop_reminder_logs');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return [];
  });

  const [shopAnalyticsDaily, setShopAnalyticsDaily] = useState<ShopAnalyticsDailyDoc[]>([]);
  const [recoveredFromReminderId, setRecoveredFromReminderId] = useState<string | undefined>(undefined);
  const [recoveredPromoCode, setRecoveredPromoCode] = useState<string | undefined>(undefined);
  const [recoveryBannerMsg, setRecoveryBannerMsg] = useState<string | null>(null);
  const activeCartIdRef = useRef<string>(
    (() => {
      try {
        const existing = localStorage.getItem('sticky_shop_active_cart_id');
        if (existing) return existing;
        const created = `cart_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        localStorage.setItem('sticky_shop_active_cart_id', created);
        return created;
      } catch {
        return `cart_${Date.now()}`;
      }
    })()
  );
  const cartSyncTimerRef = useRef<number | null>(null);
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
    let nextTitle = 'Jeux Sticky and Kawaii';
    if (subApp === 'poste') {
      nextTitle = activePostInteraction?.title
        ? `${activePostInteraction.title} · Bureau de Poste - Sticky and Kawaii`
        : 'Bureau de Poste - Sticky and Kawaii';
    } else if (subApp === 'avent') {
      nextTitle = activeAdventDayNum
        ? `Jour ${activeAdventDayNum} · Calendrier de l’Avent - Sticky and Kawaii`
        : 'Calendrier de l’Avent - Sticky and Kawaii';
    } else if (subApp === 'mailclub') {
      nextTitle = 'Le Mail Club - Sticky and Kawaii';
    } else if (subApp === 'home') {
      nextTitle = 'Boutique & Accueil - Sticky and Kawaii';
    } else if (subApp === 'contact') {
      nextTitle = 'Contactez-moi - Sticky and Kawaii';
    } else if (subApp === 'shop') {
      if (shopTab === 'bv') nextTitle = 'Bureau Admin (BV) · Boutique - Sticky and Kawaii';
      else if (shopTab === 'cart') nextTitle = 'Mon Panier · Boutique - Sticky and Kawaii';
      else if (shopTab === 'checkout') nextTitle = 'Validation de commande · Boutique - Sticky and Kawaii';
      else if (shopTab === 'account') nextTitle = 'Mon Compte Client · Boutique - Sticky and Kawaii';
      else if (shopTab === 'flash') nextTitle = 'Ventes Flash · Boutique - Sticky and Kawaii';
      else if (shopTab === 'newsletter_unsub') nextTitle = 'Désinscription Newsletter - Sticky and Kawaii';
      else nextTitle = 'Boutique - Sticky and Kawaii';
    } else if (playingGame?.title) {
      nextTitle = `${playingGame.title} · Jeux Sticky and Kawaii`;
    }
    document.title = nextTitle;
  }, [subApp, shopTab, playingGame, activePostInteraction, activeAdventDayNum]);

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
    
    // Save/Ensure subscriber document exists in cloud
    if (isFirebaseAuthed) {
      setDoc(doc(db, 'subscribers', cleanEmail), {
        email: cleanEmail,
        lastActive: Date.now()
      }, { merge: true })
        .then(() => {
          // Update allSubscribers list locally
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

    getDoc(doc(db, 'subscribers', cleanEmail))
      .then((docSnap) => {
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
      const nextUid = user?.uid || '';
      setFirebaseUserUid(nextUid);
      if (user?.email) {
        const clean = user.email.trim().toLowerCase();
        setCurrentUserEmail((prev) => prev || clean);
      } else if (prevFirebaseUidRef.current && !nextUid) {
        setCurrentUserEmail('');
      }
      prevFirebaseUidRef.current = nextUid;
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

  const hasLoadedPublicCloudRef = useRef<boolean>(false);
  const apiAvailableRef = useRef<boolean | null>(null);

  // CLOUD FETCH ON STARTUP: Fetch current Cloud games, scores, and subscribers on load so the latest admin games and subscriber stats are always fully synchronized
  useEffect(() => {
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
        const shouldLoadPublic = !hasLoadedPublicCloudRef.current;

        // Probe /api/games once so static hosts skip all other /api/* requests immediately
        let prefetchedGames: any | null = null;
        let hasPrefetchedGames = false;
        if (apiAvailableRef.current === null) {
          prefetchedGames = await fetchApiJson('/api/games');
          hasPrefetchedGames = true;
          if (prefetchedGames && Array.isArray(prefetchedGames.games) && isMounted) {
            const serverGames = prefetchedGames.games.filter((g: GameItem) => g && g.id && !isSampleGame(g));
            if (serverGames.length > 0) {
              setGames(prevGames => {
                const merged = mergeCloudGamesWithLocal(serverGames, prevGames);
                try { localStorage.setItem('gamecraft_games', JSON.stringify(merged)); } catch (e) {}
                return merged;
              });
            }
          }
        }

        const tasks: Promise<void>[] = [];

        if (shouldLoadPublic) {
          hasLoadedPublicCloudRef.current = true;

          // 1. Games (Server API + Firestore in parallel)
          tasks.push((async () => {
            const [dataServer, gamesSnap] = await Promise.all([
              hasPrefetchedGames ? Promise.resolve(prefetchedGames) : fetchApiJson('/api/games'),
              getDocs(collection(db, 'games')).catch(() => null),
            ]);
            const cloudGamesList: GameItem[] = [];
            let hasServerGames = false;
            if (dataServer && Array.isArray(dataServer.games)) {
              hasServerGames = true;
              dataServer.games.forEach((g: GameItem) => {
                if (g && g.id && !isSampleGame(g)) cloudGamesList.push(g);
              });
            }
            if (gamesSnap && !gamesSnap.empty) {
              const existingMap = new Map<string, GameItem>();
              cloudGamesList.forEach(g => existingMap.set(g.id, g));
              const serverIds = hasServerGames ? new Set(cloudGamesList.map(g => g.id)) : null;

              gamesSnap.docs.forEach(d => {
                const gData = deserializeFromFirestore(d.data()) as GameItem;
                if (gData && gData.id && !isSampleGame(gData)) {
                  if (serverIds && !serverIds.has(d.id)) {
                    try { deleteDoc(doc(db, 'games', d.id)); } catch (e) {}
                    return;
                  }
                  const existing = existingMap.get(gData.id);
                  if (!existing) {
                    existingMap.set(gData.id, gData);
                  } else {
                    const fsTime = gData.updatedAt || gData.createdAt || 0;
                    const serverTime = existing.updatedAt || existing.createdAt || 0;
                    const isDraftResolved = fsTime > serverTime
                      ? (gData.isDraft !== undefined ? gData.isDraft : existing.isDraft)
                      : (existing.isDraft !== undefined ? existing.isDraft : gData.isDraft);
                    if (fsTime > serverTime) {
                      existingMap.set(gData.id, { ...existing, ...gData, isDraft: isDraftResolved });
                    } else {
                      existingMap.set(gData.id, { ...gData, ...existing, isDraft: isDraftResolved });
                    }
                  }
                }
              });

              cloudGamesList.length = 0;
              cloudGamesList.push(...Array.from(existingMap.values()));
            }
            if (cloudGamesList.length > 0 && isMounted) {
              setGames(prevGames => {
                const merged = mergeCloudGamesWithLocal(cloudGamesList, prevGames);
                try { localStorage.setItem('gamecraft_games', JSON.stringify(merged)); } catch (e) {}
                return merged;
              });
            }
          })());

          // 2. Server Subscribers
          tasks.push((async () => {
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

          // 3. Server Scores
          tasks.push((async () => {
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

          // 4. Bureau de Poste (interactions, logs, settings in parallel)
          tasks.push((async () => {
            const deletedSet = new Set(getDeletedPostIds());
            const postMap = new Map<string, PostInteraction>();
            DEFAULT_POST_INTERACTIONS.forEach((def) => {
              if (!deletedSet.has(def.id.toLowerCase()) && !deletedSet.has(def.shortCode.toLowerCase())) {
                postMap.set(def.id, def);
              }
            });

            const [dataPost, fsPostSnap, dataLogs, dataSettings] = await Promise.all([
              fetchApiJson('/api/post-interactions'),
              getDocs(collection(db, 'post_interactions')).catch(() => null),
              fetchApiJson('/api/post-logs'),
              fetchApiJson('/api/post-settings'),
            ]);

            let hasServerPosts = false;
            if (dataPost) {
              if (Array.isArray(dataPost.deletedIds) && dataPost.deletedIds.length > 0) {
                addDeletedPostIds(dataPost.deletedIds);
                dataPost.deletedIds.forEach((dId: string) => {
                  const clean = String(dId || '').toLowerCase().trim();
                  if (clean) {
                    deletedSet.add(clean);
                    for (const [k, v] of postMap.entries()) {
                      if (v.id.toLowerCase() === clean || String(v.shortCode || '').toLowerCase() === clean) {
                        postMap.delete(k);
                      }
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

          // 5. Calendrier de l'Avent (days, settings, logs in parallel)
          tasks.push((async () => {
            const adventMap = new Map<number, AdventDay>();
            DEFAULT_ADVENT_DAYS.forEach((d) => adventMap.set(d.day, d));

            const [dataAdvDays, fsAdvSnap, dataAdvSet, fsSetSnap, dataAdvLogs] = await Promise.all([
              fetchApiJson('/api/advent-days'),
              getDocs(collection(db, 'advent_days')).catch(() => null),
              fetchApiJson('/api/advent-settings'),
              getDoc(doc(db, 'advent_settings', 'global')).catch(() => null),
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

        // 5b. Mail Club page settings sync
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
                ? { ...DEFAULT_MAIL_CLUB_SETTINGS, ...remoteSettings }
                : prev;
              try { localStorage.setItem('mailclub_page_settings', JSON.stringify(chosen)); } catch (e) {}
              return chosen;
            });
          }
        })());

        // 5c. Storefront Home page settings sync
        tasks.push((async () => {
          const [dataHome, fsHomeSnap] = await Promise.all([
            fetchApiJson('/api/home-settings'),
            getDoc(doc(db, 'home_settings', 'default')).catch(() => null),
          ]);
          let remoteHome: HomePageSettings | null = dataHome?.settings || null;
          if (fsHomeSnap && fsHomeSnap.exists()) {
            const fsData = deserializeFromFirestore(fsHomeSnap.data()) as HomePageSettings;
            if (fsData && (fsData.updatedAt || 0) >= (remoteHome?.updatedAt || 0)) {
              remoteHome = fsData;
            }
          }
          if (remoteHome && isMounted) {
            setHomeSettings((prev) => {
              const chosen = (remoteHome!.updatedAt || 0) >= (prev.updatedAt || 0)
                ? { ...DEFAULT_HOME_SETTINGS, ...remoteHome }
                : prev;
              try { localStorage.setItem('mailclub_home_settings', JSON.stringify(chosen)); } catch (e) {}
              return chosen;
            });
          }
        })());

        // 5d. Contact page settings sync
        tasks.push((async () => {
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

        // 5e. E-Commerce Shop products & settings sync
        tasks.push((async () => {
          const productsQuery =
            isAdmin && isFirebaseAuthed
              ? getDocs(collection(db, 'shop_products')).catch(() => null)
              : getDocs(query(collection(db, 'shop_products'), where('status', '==', 'active'))).catch(() => null);

          const [dataProds, fsProdsSnap, dataShopSet, fsShopSetSnap, dataFlash, fsFlashSnap] = await Promise.all([
            fetchApiJson('/api/shop/products'),
            productsQuery,
            fetchApiJson('/api/shop/settings'),
            getDoc(doc(db, 'shop_settings', 'default')).catch(() => null),
            fetchApiJson('/api/shop/flash-sales'),
            getDocs(collection(db, 'shop_flash_sales')).catch(() => null),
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
          if (isMounted && (prodMap.size > 0 || (dataProds && Array.isArray(dataProds.products)))) {
            const mergedList = Array.from(prodMap.values()).sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
            setShopProducts(mergedList);
            try { localStorage.setItem('sticky_shop_products', JSON.stringify(mergedList)); } catch (e) {}
          }

          // Flash sales merge
          const flashMap = new Map<string, ShopFlashSale>();
          if (dataFlash && Array.isArray(dataFlash.flashSales)) {
            dataFlash.flashSales.forEach((fs: ShopFlashSale) => {
              if (fs && fs.id) flashMap.set(fs.id, fs);
            });
          }
          if (fsFlashSnap && !fsFlashSnap.empty) {
            fsFlashSnap.docs.forEach((d) => {
              const fsData = deserializeFromFirestore(d.data()) as ShopFlashSale;
              if (fsData && fsData.id) {
                const ex = flashMap.get(fsData.id);
                if (!ex || (fsData.updatedAt || 0) >= (ex.updatedAt || 0)) {
                  flashMap.set(fsData.id, fsData);
                }
              }
            });
          }
          if (isMounted && flashMap.size > 0) {
            const flashList = Array.from(flashMap.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
            setShopFlashSales(flashList);
            try { localStorage.setItem('sticky_shop_flash_sales', JSON.stringify(flashList)); } catch (e) {}
          }

          let remoteShopSet: ShopStoreSettings | null = dataShopSet?.settings || null;
          if (fsShopSetSnap && fsShopSetSnap.exists()) {
            const fsData = deserializeFromFirestore(fsShopSetSnap.data()) as ShopStoreSettings;
            if (fsData && (fsData.updatedAt || 0) >= (remoteShopSet?.updatedAt || 0)) {
              remoteShopSet = fsData;
            }
          }
          if (remoteShopSet && isMounted) {
            setShopSettings((prev) => {
              const chosen =
                (remoteShopSet!.updatedAt || 0) >= (prev.updatedAt || 0)
                  ? { ...DEFAULT_SHOP_SETTINGS, ...remoteShopSet }
                  : prev;
              try { localStorage.setItem('sticky_shop_settings', JSON.stringify(chosen)); } catch (e) {}
              return chosen;
            });
          }
        })());

        // 5f. Authenticated customer own profile & orders
        if (isFirebaseAuthed && currentUserEmail && !isAdmin) {
          tasks.push((async () => {
            const cleanEmail = currentUserEmail.trim().toLowerCase();
            const [custSnap, custOrdersSnap] = await Promise.all([
              getDoc(doc(db, 'shop_customers', cleanEmail)).catch(() => null),
              getDocs(query(collection(db, 'shop_orders'), where('customer.email', '==', cleanEmail))).catch(() => null),
            ]);
            if (custSnap && custSnap.exists() && isMounted) {
              const prof = deserializeFromFirestore(custSnap.data()) as ShopCustomerProfile;
              setShopCustomers((prev) => {
                const filtered = prev.filter((c) => c.email.trim().toLowerCase() !== cleanEmail);
                return [prof, ...filtered];
              });
            }
            if (custOrdersSnap && !custOrdersSnap.empty && isMounted) {
              const ownOrders = custOrdersSnap.docs.map((d) => deserializeFromFirestore(d.data()) as ShopOrder);
              setShopOrders((prev) => {
                const map = new Map<string, ShopOrder>();
                prev.forEach((o) => { if (o?.id) map.set(o.id, o); });
                ownOrders.forEach((o) => { if (o?.id) map.set(o.id, o); });
                return Array.from(map.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
              });
            }
          })());
        }

        // 6. Admin-only Firestore collections (only fetch when Admin AND Authenticated)
        if (isAdmin && isFirebaseAuthed) {
          tasks.push((async () => {
            const [
              playsSnap,
              subSnap,
              fsLogsSnap,
              dataOrders,
              fsOrdersSnap,
              fsCustomersSnap,
              fsNewsletterSnap,
              fsCartsSnap,
              fsRemindersSnap,
              fsAnalyticsSnap,
            ] = await Promise.all([
              getDocs(collection(db, 'plays')).catch(() => null),
              getDocs(collection(db, 'subscribers')).catch(() => null),
              getDocs(collection(db, 'advent_logs')).catch(() => null),
              fetchApiJson('/api/shop/orders'),
              getDocs(collection(db, 'shop_orders')).catch(() => null),
              getDocs(collection(db, 'shop_customers')).catch(() => null),
              getDocs(collection(db, 'shop_newsletter')).catch(() => null),
              getDocs(collection(db, 'shop_carts')).catch(() => null),
              getDocs(collection(db, 'shop_reminder_logs')).catch(() => null),
              getDocs(collection(db, 'shop_analytics_daily')).catch(() => null),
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

              if (fsCustomersSnap && !fsCustomersSnap.empty) {
                const custList = fsCustomersSnap.docs.map((d) => deserializeFromFirestore(d.data()) as ShopCustomerProfile);
                setShopCustomers(custList);
                try { localStorage.setItem('sticky_shop_customers', JSON.stringify(custList)); } catch (e) {}
              }
              if (fsNewsletterSnap && !fsNewsletterSnap.empty) {
                const nlList = fsNewsletterSnap.docs.map((d) => deserializeFromFirestore(d.data()) as ShopNewsletterSubscriber);
                setShopNewsletterSubs(nlList);
                try { localStorage.setItem('sticky_shop_newsletter', JSON.stringify(nlList)); } catch (e) {}
              }
              if (fsCartsSnap && !fsCartsSnap.empty) {
                const cList = fsCartsSnap.docs
                  .map((d) => deserializeFromFirestore(d.data()) as ShopCartRecord)
                  .sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt));
                setShopCarts(cList);
                try { localStorage.setItem('sticky_shop_carts', JSON.stringify(cList)); } catch (e) {}
              }
              if (fsRemindersSnap && !fsRemindersSnap.empty) {
                const rList = fsRemindersSnap.docs
                  .map((d) => deserializeFromFirestore(d.data()) as ShopReminderLog)
                  .sort((a, b) => (b.sentAt || 0) - (a.sentAt || 0));
                setShopReminderLogs(rList);
                try { localStorage.setItem('sticky_shop_reminder_logs', JSON.stringify(rList)); } catch (e) {}
              }
              if (fsAnalyticsSnap && !fsAnalyticsSnap.empty) {
                const aList = fsAnalyticsSnap.docs.map((d) => {
                  const data = deserializeFromFirestore(d.data()) as ShopAnalyticsDailyDoc;
                  return { ...data, id: d.id, date: data.date || d.id };
                });
                setShopAnalyticsDaily(aList);
              }
            }
          })());
        }

        if (tasks.length > 0) {
          await Promise.allSettled(tasks);
        }
      } catch (e) {
        console.warn("Error loading cloud data on startup:", e);
      }
    };

    loadCloudData();

    return () => { isMounted = false; };
  }, [isFirebaseAuthed, currentUserEmail]);

  useEffect(() => {
    const cleanGames = games.filter(g => !isSampleGame(g));
    localStorage.setItem('gamecraft_games', JSON.stringify(cleanGames));
  }, [games]);

  useEffect(() => {
    localStorage.setItem('gamecraft_scores', JSON.stringify(scores));
  }, [scores]);

  // One-time sanitization: purge sample placeholder games and ensure default admin accounts exist
  useEffect(() => {
    try {
      const isAdmin = currentUserEmail && isAdminEmail(currentUserEmail);
      if (isAdmin && isFirebaseAuthed) {
        // Purge all sample games from Firestore - ADMIN ONLY & AUTHENTICATED
        getDocs(collection(db, 'games')).then(snap => {
          snap.docs.forEach(async (d) => {
            if (d.id.includes('sample') || isSampleGame(d.data())) {
              try {
                await deleteDoc(doc(db, 'games', d.id));
                await fetch(`/api/games/${encodeURIComponent(d.id)}`, { method: 'DELETE' });
              } catch (e) {}
            }
          });
        }).catch(() => {});
      }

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

  // One-time automatic migration: ensure all games except Gazette Septembre 2026 are marked as drafts
  useEffect(() => {
    const migrationApplied = localStorage.getItem('gazette_draft_migration_sept2026_v4');
    if (!migrationApplied && games.length > 0) {
      localStorage.setItem('gazette_draft_migration_sept2026_v4', 'true');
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
    if (window.confirm("Êtes-vous sûr(e) de vouloir réinitialiser toutes les statistiques de jeux, scores et parties jouées à zéro ?")) {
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
      setSyncToast({
        message: `🎉 Importation réussie : ${result.gamesCount} jeux, ${result.scoresCount} scores et ${result.subscribersCount || 0} abonnés restaurés !`,
        type: 'success'
      });
      setTimeout(() => setSyncToast(null), 4500);
    } catch (e: any) {
      console.error("JSON import error:", e);
      setSyncToast({ message: `⚠️ Échec de l'importation JSON : ${e.message}`, type: 'error' });
      setTimeout(() => setSyncToast(null), 4500);
      throw e;
    }
  };

  // Scheduled Cloud Sync (Strictly 2 times per day: at 12:00 / 12h and 00:00 / 00h - Admin only)
  useEffect(() => {
    const checkAndRunScheduledSync = async () => {
      const now = new Date();
      const { slotId } = getCurrentScheduledSlot(now);
      const lastSlot = localStorage.getItem(LAST_SYNC_SLOT_KEY);

      // Only run scheduled backup if slot changed AND user is Admin
      if (lastSlot !== slotId) {
        if (currentUserEmail && isAdminEmail(currentUserEmail)) {
          try {
            const result = await performCloudSync(games, scores, allSubscribers);
            setGames(result.games);
            setScores(result.scores);
            if (result.subscribers && result.subscribers.length > 0) {
              setAllSubscribers(result.subscribers);
            }
            setLastSyncTime(result.timestamp);
            localStorage.setItem(LAST_SYNC_SLOT_KEY, slotId);
            console.log(`[CloudSync] Synchronisation planifiée effectuée pour le créneau : ${slotId}`);
          } catch (e) {
            console.warn("[CloudSync] Erreur lors de la synchronisation planifiée :", e);
          }
        } else {
          // Mark as checked for guests/subscribers so they never overwrite Cloud
          localStorage.setItem(LAST_SYNC_SLOT_KEY, slotId);
        }
      }
    };

    // Check on startup
    checkAndRunScheduledSync();

    // Re-check every minute to trigger precisely at 12:00 and 00:00
    const interval = setInterval(checkAndRunScheduledSync, 60000);
    return () => clearInterval(interval);
  }, [games, scores, currentUserEmail]);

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

  // Hash & URL Routing handling
  useEffect(() => {
    const handleHashChange = async () => {
      const hash = window.location.hash || '';
      const search = window.location.search || '';

      try {
        if (window.parent && window.parent !== window) {
          window.parent.postMessage({ type: 'sticky_hash_sync', hash }, '*');
        }
      } catch (e) {}

      const resolved = resolveAppRoute();

      // 0. Handle Bureau de Poste Virtuel URLs (#poste, #p=JANVIER, #poste/JANVIER)
      if (resolved.subApp === 'poste') {
        setSharedImageViewing(null);
        setPlayingGame(null);
        setActiveAdventDayNum(null);
        setSubApp('poste');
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
        setSharedImageViewing(null);
        setPlayingGame(null);
        setActivePostInteraction(null);
        setActiveAdventDayNum(resolved.adventDay);
        setSubApp('avent');
        return;
      }

      // 0c. Handle Mail Club presentation URLs (#mailclub, /mailclub, ?mailclub)
      if (resolved.subApp === 'mailclub') {
        setSharedImageViewing(null);
        setPlayingGame(null);
        setActivePostInteraction(null);
        setActiveAdventDayNum(null);
        setSubApp('mailclub');
        return;
      }

      // 0d. Handle Storefront Home Page URLs (stickyandkawaii.eu/, www.stickyandkawaii.eu/, /accueil, #accueil)
      if (resolved.subApp === 'home') {
        setSharedImageViewing(null);
        setPlayingGame(null);
        setActivePostInteraction(null);
        setActiveAdventDayNum(null);
        setSubApp('home');
        return;
      }

      // 0e. Handle Contactez-moi Page URLs (#contact, /contact, ?contact)
      if (resolved.subApp === 'contact') {
        setSharedImageViewing(null);
        setPlayingGame(null);
        setActivePostInteraction(null);
        setActiveAdventDayNum(null);
        setSubApp('contact');
        return;
      }

      // 0f. Handle Integrated E-Commerce Shop & Admin BV URLs (#boutique, #panier, #commande, #bv)
      if (resolved.subApp === 'shop') {
        setSharedImageViewing(null);
        setPlayingGame(null);
        setActivePostInteraction(null);
        setActiveAdventDayNum(null);
        setShopTab(resolved.shopTab || 'all');
        setSelectedShopProductSlug(resolved.productSlug || null);
        setSubApp('shop');
        return;
      }

      setSubApp('games');
      setActivePostInteraction(null);
      setActiveAdventDayNum(null);

      // 1. Handle Shortened Image URL
      if (resolved.isImageHash) {
        const shortId = hash.replace('#i=', '').replace('#img=', '').replace('#i_', '') || new URLSearchParams(search).get('i') || '';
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
        // Optimistic local resolve
        const found = resolveGameSynchronously(urlCode.code, urlCode.payload, gamesRef.current);
        if (found) {
          if (currentUserEmail) {
            unlockGameForUser(currentUserEmail, found.id);
          }
          setPlayingGame(found);
        }

        // ASYNC CLOUD FETCH TO ENSURE WE HAVE THE LATEST VERSION
        const code = urlCode.code;
        try {
          let latestGame: GameItem | null = null;
          const directId = code.startsWith('game-') ? code : `game-${code}`;
          
          // First try by ID
          const docSnap = await getDoc(doc(db, 'games', directId));
          if (docSnap.exists()) {
            latestGame = { id: docSnap.id, ...deserializeFromFirestore(docSnap.data()) } as GameItem;
          } else {
            // Then try by shortCode
            const q = query(collection(db, 'games'), where('shortCode', '==', code));
            const querySnap = await getDocs(q);
            if (!querySnap.empty) {
              const d = querySnap.docs[0];
              latestGame = { id: d.id, ...deserializeFromFirestore(d.data()) } as GameItem;
            }
          }
          
          if (latestGame) {
            // Check if latest game is newer or if we didn't have a found local version
            const localTime = found ? (found.updatedAt || found.createdAt || 0) : 0;
            const cloudTime = latestGame.updatedAt || latestGame.createdAt || 0;
            
            if (!found || cloudTime > localTime) {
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
            // Wait, we shouldn't reset if it's the 178868 fallback
            if (code !== '178868' && !code.includes('178868')) {
              setPlayingGame(null);
            }
          }
        } catch (err: any) {
          if (err?.message?.includes('offline') || err?.code === 'unavailable') {
            console.warn("Cloud sync unavailable (offline). Using local data.");
          } else {
            console.error("Error fetching latest game from cloud:", err);
          }
        }
      } else {
        setPlayingGame(null);
      }
    };

    handleHashChange();
    window.addEventListener('hashchange', handleHashChange);
    window.addEventListener('popstate', handleHashChange);
    return () => {
      window.removeEventListener('hashchange', handleHashChange);
      window.removeEventListener('popstate', handleHashChange);
    };
  }, [currentUserEmail]);

  const triggerImmediateCloudSync = async (
    targetGames: GameItem[],
    deletedGameId?: string
  ) => {
    const cleanGames = targetGames
      .filter(g => !isSampleGame(g) && !isGameDeleted(g))
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    // Immediate visual notification
    setSyncToast({
      message: '☁️ Synchronisation immédiate avec le Cloud...',
      type: 'success'
    });

    // 1. If a game was deleted, notify server DELETE endpoint
    if (deletedGameId) {
      try {
        await fetch(`/api/games/${encodeURIComponent(deletedGameId)}`, { method: 'DELETE' });
      } catch (e) {}
    }

    // 2. Direct server save (so any new or private browsing visitors immediately get the fresh list)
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

    // 3. Full Cloud Sync (including Firestore with deleted game cleanup)
    try {
      const result = await performCloudSync(cleanGames, scores, allSubscribers);
      setLastSyncTime(result.timestamp);
      setSyncToast({
        message: `☁️ Sauvegardé dans le Cloud (${cleanGames.length} jeux synchronisés) !`,
        type: 'success'
      });
      setTimeout(() => setSyncToast(null), 3000);
    } catch (e) {
      console.warn("performCloudSync error:", e);
      setSyncToast({
        message: '☁️ Données sauvegardées sur le serveur.',
        type: 'success'
      });
      setTimeout(() => setSyncToast(null), 3000);
    }
  };

  const handleSaveOrUpdateGame = async (savedGame: GameItem) => {
    const gameWithTimestamp: GameItem = {
      ...savedGame,
      createdAt: savedGame.createdAt || Date.now(),
      updatedAt: Date.now()
    } as any;

    let updatedSortedList: GameItem[] = [];
    setGames(prev => {
      const exists = prev.some(g => g.id === gameWithTimestamp.id);
      let updatedList: GameItem[];
      if (exists) {
        updatedList = prev.map(g => g.id === gameWithTimestamp.id ? gameWithTimestamp : g);
      } else {
        updatedList = [gameWithTimestamp, ...prev];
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

    // Immediate sync to Firestore if Admin AND Authenticated
    if (isFirebaseAuthed && currentUserEmail && isAdminEmail(currentUserEmail)) {
      try {
        await setDoc(doc(db, 'games', gameWithTimestamp.id), gameWithTimestamp);
      } catch (e: any) {
        handleFirestoreError(e, OperationType.UPDATE, `games/${gameWithTimestamp.id}`);
        console.warn("Could not save game to Firestore:", e);
      }
    }

    // Direct sync to local server API
    try {
      await fetch('/api/games', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(gameWithTimestamp)
      });
    } catch (e) {
      console.warn("Could not sync game to server:", e);
    }

    // Trigger immediate cloud sync
    triggerImmediateCloudSync(updatedSortedList.length > 0 ? updatedSortedList : [gameWithTimestamp, ...games]);
  };

  const handleEditGame = (game: GameItem) => {
    setEditingGame(game);
    setPlayingGame(null);
    window.location.hash = '';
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
    if (!confirm("Voulez-vous vraiment passer tous les jeux actuels en BROUILLON (sauf 'Gazette Septembre 2026') ?")) return;
    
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
    const withTs: PostInteraction = {
      ...saved,
      createdAt: saved.createdAt || Date.now(),
      updatedAt: Date.now(),
    };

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

  const migratedRewardIdsRef = useRef<Set<string>>(new Set());
  const syncedPostVersionsRef = useRef<Map<string, number>>(new Map());
  useEffect(() => {
    if (!isFirebaseAuthed || !currentUserEmail || !isAdminEmail(currentUserEmail)) return;
    let cancelled = false;

    const migrateAndSyncPostInteractions = async () => {
      try {
        const fsSnap = await getDocs(collection(db, 'post_interactions'));
        if (cancelled) return;
        const fsMap = new Map<string, PostInteraction>();
        const deletedSet = new Set(getDeletedPostIds());
        for (const d of fsSnap.docs) {
          const data = deserializeFromFirestore(d.data()) as PostInteraction;
          if (
            deletedSet.has(d.id.toLowerCase()) ||
            (data?.shortCode && deletedSet.has(String(data.shortCode).toLowerCase()))
          ) {
            try {
              await deleteDoc(doc(db, 'post_interactions', d.id));
            } catch {}
            continue;
          }
          fsMap.set(d.id, data);
        }

        for (const interaction of postInteractions) {
          if (cancelled) return;
          const version = interaction.updatedAt || interaction.createdAt || 0;
          if (syncedPostVersionsRef.current.get(interaction.id) === version) continue;

          const fsExisting = fsMap.get(interaction.id);
          const fsTime = fsExisting ? (fsExisting.updatedAt || fsExisting.createdAt || 0) : -1;
          const hasStaleRewardCode = Boolean(fsExisting?.resultPage?.rewardCode && !interaction.resultPage?.rewardCode);
          const hasStaleRewardLabel = Boolean(fsExisting?.resultPage?.rewardLabel && !interaction.resultPage?.rewardLabel);

          if (!fsExisting || version > fsTime || hasStaleRewardCode || hasStaleRewardLabel) {
            syncedPostVersionsRef.current.set(interaction.id, version);
            try {
              await setDoc(doc(db, 'post_interactions', interaction.id), interaction);
            } catch (syncErr) {
              console.warn('Firestore post_interaction sync deferred:', syncErr);
            }
          } else {
            syncedPostVersionsRef.current.set(interaction.id, version);
          }
        }
      } catch (e) {
        console.warn('Firestore post_interactions reconciliation error:', e);
      }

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

    migrateAndSyncPostInteractions();
    return () => {
      cancelled = true;
    };
  }, [isFirebaseAuthed, currentUserEmail, postInteractions]);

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
      window.location.hash = '#poste';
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
      await fetch('/api/post-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
    setPlayingGame(null);
    setSharedImageViewing(null);
    setActivePostInteraction(null);
    setActiveAdventDayNum(null);
    setSubApp('mailclub');
    window.location.hash = '#mailclub';
    window.scrollTo({ top: 0, behavior: 'instant' as any });
  };

  const handleOpenPostOffice = () => {
    setPlayingGame(null);
    setSharedImageViewing(null);
    setActivePostInteraction(null);
    setActiveAdventDayNum(null);
    setSubApp('poste');
    window.location.hash = '#poste';
    window.scrollTo({ top: 0, behavior: 'instant' as any });
  };

  const handleOpenAdvent = () => {
    setPlayingGame(null);
    setSharedImageViewing(null);
    setActivePostInteraction(null);
    setActiveAdventDayNum(null);
    setSubApp('avent');
    window.location.hash = '#avent';
    window.scrollTo({ top: 0, behavior: 'instant' as any });
  };

  const handleOpenHome = () => {
    navigateToMainHome(() => {
      setPlayingGame(null);
      setSharedImageViewing(null);
      setActivePostInteraction(null);
      setActiveAdventDayNum(null);
      setSubApp('home');
      window.scrollTo({ top: 0, behavior: 'instant' as any });
    });
  };

  const handleOpenGames = () => {
    navigateToGamesSalon(() => {
      setPlayingGame(null);
      setSharedImageViewing(null);
      setActivePostInteraction(null);
      setActiveAdventDayNum(null);
      setSubApp('games');
      window.scrollTo({ top: 0, behavior: 'instant' as any });
    });
  };

  const handleOpenContact = () => {
    setPlayingGame(null);
    setSharedImageViewing(null);
    setActivePostInteraction(null);
    setActiveAdventDayNum(null);
    setSubApp('contact');
    window.location.hash = '#contact';
    window.scrollTo({ top: 0, behavior: 'instant' as any });
  };

  const handleChangeShopTab = (nextTab: ShopTabRoute, productSlug: string | null = null) => {
    setPlayingGame(null);
    setSharedImageViewing(null);
    setActivePostInteraction(null);
    setActiveAdventDayNum(null);
    setShopTab(nextTab);
    setSelectedShopProductSlug(productSlug);
    setSubApp('shop');

    if (nextTab === 'bv') window.location.hash = '#bv';
    else if (nextTab === 'account') window.location.hash = '#compte-client';
    else if (nextTab === 'newsletter_unsub') window.location.hash = '#newsletter-unsub';
    else if (nextTab === 'flash') window.location.hash = '#vente-flash';
    else if (nextTab === 'cart') window.location.hash = '#panier';
    else if (nextTab === 'checkout') window.location.hash = '#commande';
    else if (nextTab === 'product' && productSlug) window.location.hash = `#produit/${encodeURIComponent(productSlug)}`;
    else if (nextTab === 'collections_actuelles') window.location.hash = '#boutique/collections-actuelles';
    else if (nextTab === 'anciennes_collections') window.location.hash = '#boutique/anciennes-collections';
    else if (nextTab === 'hors_collections') window.location.hash = '#boutique/hors-collections';
    else window.location.hash = '#boutique';

    window.scrollTo({ top: 0, behavior: 'instant' as any });
  };

  const handleOpenShop = (tab: ShopTabRoute = 'all') => handleChangeShopTab(tab, null);
  const handleOpenShopBV = () => handleChangeShopTab('bv', null);

  const handleSaveShopProduct = async (product: ShopProduct) => {
    const cleanProd = stripUndefinedFields({ ...product, updatedAt: Date.now() });
    setShopProducts((prev) => {
      const idx = prev.findIndex((p) => p.id === cleanProd.id);
      const next = idx >= 0 ? prev.map((p, i) => (i === idx ? cleanProd : p)) : [cleanProd, ...prev];
      try { localStorage.setItem('sticky_shop_products', JSON.stringify(next)); } catch (e) {}
      return next;
    });
    try {
      await fetch('/api/shop/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ product: cleanProd }),
      });
    } catch (e) {}
    if (isFirebaseAuthed && isAdminEmail(currentUserEmail)) {
      try {
        await setDoc(doc(db, 'shop_products', cleanProd.id), sanitizeForFirestore(cleanProd), { merge: true });
      } catch (e) {
        console.warn('Could not save shop_product to Firestore:', e);
      }
    }
  };

  const handleBulkImportShopProducts = async (items: ShopProduct[]) => {
    if (!Array.isArray(items) || items.length === 0) return;
    const cleaned = items.map((it) => stripUndefinedFields({ ...it, updatedAt: Date.now() }));
    let mergedList: ShopProduct[] = [];
    setShopProducts((prev) => {
      const map = new Map<string, ShopProduct>();
      prev.forEach((p) => map.set(p.id, p));
      cleaned.forEach((p) => map.set(p.id, p));
      mergedList = Array.from(map.values()).sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
      try { localStorage.setItem('sticky_shop_products', JSON.stringify(mergedList)); } catch (e) {}
      return mergedList;
    });
    try {
      await fetch('/api/shop/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ products: mergedList.length > 0 ? mergedList : cleaned }),
      });
    } catch (e) {}
    if (isFirebaseAuthed && isAdminEmail(currentUserEmail)) {
      try {
        await Promise.all(
          cleaned.map((prod) =>
            setDoc(doc(db, 'shop_products', prod.id), sanitizeForFirestore(prod), { merge: true })
          )
        );
      } catch (e) {
        console.warn('Firestore bulk import shop_products notice:', e);
      }
    }
  };

  const handleDeleteShopProduct = async (productId: string) => {
    setShopProducts((prev) => {
      const next = prev.filter((p) => p.id !== productId);
      try { localStorage.setItem('sticky_shop_products', JSON.stringify(next)); } catch (e) {}
      return next;
    });
    try {
      await fetch(`/api/shop/products/${encodeURIComponent(productId)}`, { method: 'DELETE' });
    } catch (e) {}
    if (isFirebaseAuthed && isAdminEmail(currentUserEmail)) {
      try {
        await deleteDoc(doc(db, 'shop_products', productId));
      } catch (e) {}
    }
  };

  const handleSaveShopSettings = async (next: ShopStoreSettings) => {
    const withTs: ShopStoreSettings = stripUndefinedFields({
      ...DEFAULT_SHOP_SETTINGS,
      ...next,
      updatedAt: Date.now(),
    });
    setShopSettings(withTs);
    try { localStorage.setItem('sticky_shop_settings', JSON.stringify(withTs)); } catch (e) {}
    try {
      await fetch('/api/shop/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings: withTs }),
      });
    } catch (e) {}
    if (isFirebaseAuthed && isAdminEmail(currentUserEmail)) {
      try {
        await setDoc(doc(db, 'shop_settings', 'default'), sanitizeForFirestore(withTs), { merge: true });
      } catch (e) {
        console.warn('Could not save shop_settings to Firestore:', e);
      }
    }
  };

  const handleAddToShopCart = (productId: string, variantId?: string, quantity: number = 1) => {
    const qtyAdd = Math.max(1, Math.round(quantity));
    setShopCart((prev) => {
      const idx = prev.findIndex(
        (it) => it.productId === productId && (it.variantId || '') === (variantId || '')
      );
      if (idx >= 0) {
        return prev.map((it, i) =>
          i === idx ? { ...it, quantity: it.quantity + qtyAdd } : it
        );
      }
      return [...prev, { productId, ...(variantId ? { variantId } : {}), quantity: qtyAdd }];
    });
  };

  const handleUpdateShopCartQty = (productId: string, variantId: string | undefined, quantity: number) => {
    const safeQty = Math.max(1, Math.round(quantity));
    setShopCart((prev) =>
      prev.map((it) =>
        it.productId === productId && (it.variantId || '') === (variantId || '')
          ? { ...it, quantity: safeQty }
          : it
      )
    );
  };

  const handleRemoveFromShopCart = (productId: string, variantId: string | undefined) => {
    setShopCart((prev) =>
      prev.filter(
        (it) => !(it.productId === productId && (it.variantId || '') === (variantId || ''))
      )
    );
  };

  const handleOrderConfirmed = async (confirmedOrder: ShopOrder) => {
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

    // 3. Decrement product stocks atomically in Firestore + server ONLY for real orders
    if (!cleanOrder.isTestOrder) {
      for (const item of cleanOrder.items || []) {
        const qty = Math.max(1, Number(item.quantity || 1));
        const prodRef = doc(db, 'shop_products', item.productId);
        try {
          await runTransaction(db, async (tx) => {
            const snap = await tx.get(prodRef);
            if (!snap.exists()) return;
            const pData = deserializeFromFirestore(snap.data()) as ShopProduct;
            if (item.variantId && Array.isArray(pData.variants) && pData.variants.length > 0) {
              const nextVars = pData.variants.map((v) =>
                v.id === item.variantId ? { ...v, stock: Math.max(0, Number(v.stock || 0) - qty) } : v
              );
              const totalStock = nextVars.reduce((acc, v) => acc + Math.max(0, Number(v.stock || 0)), 0);
              tx.update(prodRef, sanitizeForFirestore({ variants: nextVars, stock: totalStock, updatedAt: Date.now() }));
            } else {
              const nextStock = Math.max(0, Number(pData.stock || 0) - qty);
              tx.update(prodRef, sanitizeForFirestore({ stock: nextStock, updatedAt: Date.now() }));
            }
          });
        } catch (e) {
          console.warn('Transaction stock update notice:', e);
        }
      }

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
        return nextProd;
      });
      setShopProducts(updatedProducts);
      try { localStorage.setItem('sticky_shop_products', JSON.stringify(updatedProducts)); } catch (e) {}
      try {
        await fetch('/api/shop/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ products: updatedProducts }),
        });
      } catch (e) {}

      // 4. Increment promo usage + usageHistory ONLY for real paid orders
      if (cleanOrder.promoCode) {
        const nextPromos = (shopSettings.promoCodes || []).map((p) =>
          p.code.toUpperCase() === cleanOrder.promoCode!.toUpperCase()
            ? {
                ...p,
                usedCount: (p.usedCount || 0) + 1,
                usageHistory: [
                  {
                    orderNumber: cleanOrder.orderNumber,
                    customerEmail: cleanOrder.customer.email,
                    discountCents: cleanOrder.discountCents || 0,
                    usedAt: Date.now(),
                  },
                  ...(p.usageHistory || []).slice(0, 99),
                ],
              }
            : p
        );
        const nextSettings = { ...shopSettings, promoCodes: nextPromos, updatedAt: Date.now() };
        setShopSettings(nextSettings);
        try { localStorage.setItem('sticky_shop_settings', JSON.stringify(nextSettings)); } catch (e) {}
        try {
          await setDoc(doc(db, 'shop_settings', 'default'), sanitizeForFirestore(nextSettings), { merge: true });
        } catch (e) {}
      }

      // Mark active cart record as converted/recovered
      try {
        const cid = activeCartIdRef.current;
        const convertedStatus = cleanOrder.recoveredFromReminderId ? 'recovered' : 'converted';
        setShopCarts((prev) =>
          prev.map((c) => (c.id === cid ? { ...c, status: convertedStatus, updatedAt: Date.now() } : c))
        );
        await setDoc(
          doc(db, 'shop_carts', cid),
          sanitizeForFirestore({ status: convertedStatus, updatedAt: Date.now() }),
          { merge: true }
        );
      } catch (e) {}

      shopAnalytics.trackFunnelStage('payment_completed');

      // Best-effort transactional confirmation email
      try {
        await fetch('/api/shop/send-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: cleanOrder.customer.email,
            subject: `Merci pour votre commande ${cleanOrder.orderNumber} · Sticky & Kawaii`,
            html: `<p>Bonjour ${cleanOrder.customer.fullName},</p><p>Votre commande <strong>${cleanOrder.orderNumber}</strong> d'un montant de <strong>${formatPriceCents(cleanOrder.totalCents, cleanOrder.currency)}</strong> est bien confirmée.</p><p>${shopSettings.orderConfirmationNote || ''}</p>`,
          }),
        });
      } catch (e) {}
    }

    // 5. Clear active cart & reset active cart token for next session
    setShopCart([]);
    setRecoveredFromReminderId(undefined);
    setRecoveredPromoCode(undefined);
    setRecoveryBannerMsg(null);
    try {
      localStorage.removeItem('sticky_shop_cart');
      const nextCid = `cart_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      activeCartIdRef.current = nextCid;
      localStorage.setItem('sticky_shop_active_cart_id', nextCid);
    } catch (e) {}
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

  const handleSaveShopFlashSale = async (sale: ShopFlashSale) => {
    const clean = stripUndefinedFields({ ...sale, updatedAt: Date.now() });
    let nextAll: ShopFlashSale[] = [];
    setShopFlashSales((prev) => {
      const idx = prev.findIndex((s) => s.id === clean.id);
      nextAll = idx >= 0 ? prev.map((s, i) => (i === idx ? clean : s)) : [clean, ...prev];
      try { localStorage.setItem('sticky_shop_flash_sales', JSON.stringify(nextAll)); } catch (e) {}
      return nextAll;
    });
    try {
      await fetch('/api/shop/flash-sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ flashSales: nextAll.length > 0 ? nextAll : [clean] }),
      });
    } catch (e) {}
    if (isFirebaseAuthed && isAdminEmail(currentUserEmail)) {
      try {
        await setDoc(doc(db, 'shop_flash_sales', clean.id), sanitizeForFirestore(clean), { merge: true });
      } catch (e) {
        console.warn('Firestore shop_flash_sales notice:', e);
      }
    }
  };

  const handleDeleteShopFlashSale = async (saleId: string) => {
    let nextAll: ShopFlashSale[] = [];
    setShopFlashSales((prev) => {
      nextAll = prev.filter((s) => s.id !== saleId);
      try { localStorage.setItem('sticky_shop_flash_sales', JSON.stringify(nextAll)); } catch (e) {}
      return nextAll;
    });
    try {
      await fetch('/api/shop/flash-sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ flashSales: nextAll }),
      });
    } catch (e) {}
    if (isFirebaseAuthed && isAdminEmail(currentUserEmail)) {
      try {
        await deleteDoc(doc(db, 'shop_flash_sales', saleId));
      } catch (e) {}
    }
  };

  const handleSaveShopCustomerProfile = async (profile: ShopCustomerProfile) => {
    const emailKey = profile.email.trim().toLowerCase();
    const clean = stripUndefinedFields({ ...profile, id: emailKey, email: emailKey, updatedAt: Date.now() });
    setShopCustomers((prev) => {
      const next = [clean, ...prev.filter((c) => c.email.trim().toLowerCase() !== emailKey)];
      try { localStorage.setItem('sticky_shop_customers', JSON.stringify(next)); } catch (e) {}
      return next;
    });
    if (isFirebaseAuthed) {
      try {
        await setDoc(doc(db, 'shop_customers', emailKey), sanitizeForFirestore(clean), { merge: true });
      } catch (e) {
        console.warn('Firestore shop_customers notice:', e);
      }
    }
  };

  const handleSaveShopCustomerNotes = async (email: string, notes: string) => {
    const emailKey = email.trim().toLowerCase();
    const existing = shopCustomers.find((c) => c.email.trim().toLowerCase() === emailKey);
    const updated: ShopCustomerProfile = stripUndefinedFields({
      ...(existing || {
        id: emailKey,
        uid: '',
        email: emailKey,
        addresses: [],
        marketingOptIn: false,
        cartReminderOptIn: false,
        createdAt: Date.now(),
      }),
      adminNotes: notes,
      updatedAt: Date.now(),
    });
    await handleSaveShopCustomerProfile(updated);
  };

  const handleUpdateShopNewsletter = async (params: {
    email: string;
    firstName?: string;
    lastName?: string;
    subscribed: boolean;
    source: ShopNewsletterSubscriber['source'];
    unsubReason?: string;
  }) => {
    const emailKey = params.email.trim().toLowerCase();
    if (!emailKey) return;
    const now = Date.now();
    const existing = shopNewsletterSubs.find((s) => s.email.trim().toLowerCase() === emailKey);
    const rec: ShopNewsletterSubscriber = stripUndefinedFields({
      id: emailKey,
      email: emailKey,
      firstName: params.firstName ?? existing?.firstName,
      lastName: params.lastName ?? existing?.lastName,
      status: params.subscribed ? 'subscribed' : 'unsubscribed',
      subscribed: params.subscribed,
      consentGiven: params.subscribed,
      consentAt: params.subscribed ? now : (existing?.consentAt || existing?.consentTimestamp || now),
      consentTimestamp: params.subscribed ? now : (existing?.consentTimestamp || existing?.consentAt || now),
      unsubscribedAt: !params.subscribed ? now : undefined,
      unsubReason: !params.subscribed ? params.unsubReason : undefined,
      source: params.source,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    });
    setShopNewsletterSubs((prev) => {
      const next = [rec, ...prev.filter((s) => s.email.trim().toLowerCase() !== emailKey)];
      try { localStorage.setItem('sticky_shop_newsletter', JSON.stringify(next)); } catch (e) {}
      return next;
    });
    try {
      await setDoc(doc(db, 'shop_newsletter', emailKey), sanitizeForFirestore(rec), { merge: true });
    } catch (e) {}
    if (shopSettings.brevoSyncEnabled) {
      try {
        await fetch('/api/shop/brevo-sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: params.subscribed ? 'subscribe' : 'unsubscribe',
            email: emailKey,
            firstName: rec.firstName,
            lastName: rec.lastName,
            listId: shopSettings.brevoListId,
          }),
        });
      } catch (e) {}
    }
  };

  const handleCartStageChange = (
    stage: ShopCartStage,
    meta?: {
      customer?: Partial<ShopCustomerAddress>;
      promoCode?: string;
      reminderConsent?: boolean;
      errorReason?: string;
    }
  ) => {
    if (shopCart.length === 0) return;
    if (cartSyncTimerRef.current !== null) {
      window.clearTimeout(cartSyncTimerRef.current);
    }
    cartSyncTimerRef.current = window.setTimeout(async () => {
      const consent = readStoredConsent();
      const customerEmail = (meta?.customer?.email || currentUserEmail || '').trim().toLowerCase();
      const hasConsent = Boolean(meta?.reminderConsent || consent.marketingCartRecovery);
      if (!customerEmail && !hasConsent) return;

      const resolvedItems = shopCart
        .map((it) => {
          const prod = shopProducts.find((p) => p.id === it.productId);
          if (!prod) return null;
          const pr = resolveEffectiveProductPricing(prod, it.variantId, shopFlashSales);
          return {
            productId: prod.id,
            variantId: it.variantId,
            variantLabel: pr.variantLabel,
            name: prod.name,
            imageUrl: prod.imageUrl,
            unitPriceCents: pr.effectivePriceCents,
            quantity: it.quantity,
            lineTotalCents: pr.effectivePriceCents * it.quantity,
            category: prod.category,
          };
        })
        .filter(Boolean) as ShopCartRecord['items'];

      const subtotalCents = resolvedItems.reduce(
        (s, it) => s + (it.lineTotalCents ?? it.unitPriceCents * it.quantity),
        0
      );
      const now = Date.now();
      const cid = activeCartIdRef.current;
      const existingCart = shopCarts.find((c) => c.id === cid);
      const isAbandoned = stage !== 'payment_completed' && subtotalCents > 0 && Boolean(customerEmail);

      const record: ShopCartRecord = stripUndefinedFields({
        id: cid,
        sessionId: cid,
        visitorSessionId: cid,
        customerEmail: customerEmail || undefined,
        customerName: meta?.customer?.fullName || undefined,
        customerFirstName: meta?.customer?.fullName?.split(' ')[0] || undefined,
        customerPhone: meta?.customer?.phone || undefined,
        stage,
        status: existingCart?.status === 'converted' || existingCart?.status === 'recovered'
          ? existingCart.status
          : isAbandoned
          ? 'abandoned'
          : 'active',
        items: resolvedItems,
        subtotalCents,
        promoCode: meta?.promoCode || undefined,
        promoCodeEntered: meta?.promoCode || undefined,
        lastPaymentError: meta?.errorReason || undefined,
        marketingEmailAllowed: hasConsent,
        marketingOptIn: hasConsent,
        reminderConsent: hasConsent,
        consentTimestamp: hasConsent ? now : existingCart?.consentTimestamp,
        remindersSentCount: existingCart?.remindersSentCount || 0,
        lastReminderAt: existingCart?.lastReminderAt,
        recoveryToken: cid,
        recoveryUrl: `${typeof window !== 'undefined' ? window.location.origin : 'https://stickyandkawaii.eu'}/?recover=${encodeURIComponent(cid)}${meta?.promoCode ? `&promo=${encodeURIComponent(meta.promoCode)}` : ''}`,
        createdAt: existingCart?.createdAt || now,
        lastActivityAt: now,
        updatedAt: now,
        ...(isAbandoned && !existingCart?.abandonedAt ? { abandonedAt: now, abandonedDetectedAt: now } : {}),
      });

      setShopCarts((prev) => {
        const next = [record, ...prev.filter((c) => c.id !== cid)];
        try { localStorage.setItem('sticky_shop_carts', JSON.stringify(next)); } catch (e) {}
        return next;
      });
      try {
        await setDoc(doc(db, 'shop_carts', cid), sanitizeForFirestore(record), { merge: true });
      } catch (e) {}
    }, 1200);
  };

  const renderReminderEmailContent = (
    rawSubject: string,
    rawHtml: string,
    cart: ShopCartRecord,
    promoCode?: string
  ) => {
    const firstName = cart.customerFirstName || cart.customerName?.split(' ')[0] || 'là';
    const itemsHtml = `<ul>${(cart.items || [])
      .map((it) => `<li><strong>${it.name}</strong> × ${it.quantity} — ${formatPriceCents(it.lineTotalCents ?? it.unitPriceCents * it.quantity, shopSettings.currency)}</li>`)
      .join('')}</ul>`;
    const totalStr = formatPriceCents(cart.subtotalCents, shopSettings.currency);
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://stickyandkawaii.eu';
    const cartUrl = `${origin}/?recover=${encodeURIComponent(cart.id)}${promoCode ? `&promo=${encodeURIComponent(promoCode)}` : ''}`;
    const unsubUrl = `${origin}/#newsletter-unsub?email=${encodeURIComponent(cart.customerEmail || '')}`;
    const promoObj = promoCode
      ? (shopSettings.promoCodes || []).find((p) => p.code.toUpperCase() === promoCode.toUpperCase())
      : undefined;
    const expiryStr = promoObj?.expiresAt
      ? new Date(promoObj.expiresAt).toLocaleDateString('fr-FR')
      : 'bientôt';

    const replaceVars = (str: string) =>
      str
        .replace(/\{\{firstName\}\}/g, firstName)
        .replace(/\{\{cartItemsHtml\}\}/g, itemsHtml)
        .replace(/\{\{cartItems\}\}/g, itemsHtml)
        .replace(/\{\{cartTotal\}\}/g, totalStr)
        .replace(/\{\{recoveryUrl\}\}/g, cartUrl)
        .replace(/\{\{cartUrl\}\}/g, cartUrl)
        .replace(/\{\{promoCode\}\}/g, promoCode || '')
        .replace(/\{\{promoExpiry\}\}/g, expiryStr)
        .replace(/\{\{unsubscribeUrl\}\}/g, unsubUrl);

    return { subject: replaceVars(rawSubject), html: replaceVars(rawHtml) };
  };

  const handleSendManualReminder = async (params: {
    cart: ShopCartRecord;
    subject: string;
    bodyHtml: string;
    attachedPromoCode?: string;
    testOnlyToEmail?: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    const targetEmail = (params.testOnlyToEmail || params.cart.customerEmail || '').trim().toLowerCase();
    if (!targetEmail) return { ok: false, error: 'Adresse e-mail destinataire manquante.' };
    const { subject, html } = renderReminderEmailContent(
      params.subject,
      params.bodyHtml,
      params.cart,
      params.attachedPromoCode
    );
    try {
      const res = await fetch('/api/shop/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: targetEmail, subject, html }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        return { ok: false, error: data?.error || 'Serveur SMTP/Brevo non configuré.' };
      }

      if (!params.testOnlyToEmail) {
        const now = Date.now();
        const log: ShopReminderLog = {
          id: `rem_${now}_${Math.random().toString(36).slice(2, 6)}`,
          cartId: params.cart.id,
          recipientEmail: targetEmail,
          customerEmail: targetEmail,
          mode: 'manual',
          kind: 'manual',
          subject,
          promoCode: params.attachedPromoCode || undefined,
          promoCodeAttached: params.attachedPromoCode || undefined,
          cartSubtotalCents: params.cart.subtotalCents || 0,
          sentAt: now,
          createdAt: now,
          status: 'sent',
        };
        setShopReminderLogs((prev) => [log, ...prev]);
        try {
          await setDoc(doc(db, 'shop_reminder_logs', log.id), sanitizeForFirestore(log));
        } catch (e) {}

        const nextCount = (params.cart.remindersSentCount || 0) + 1;
        setShopCarts((prev) =>
          prev.map((c) =>
            c.id === params.cart.id
              ? { ...c, remindersSentCount: nextCount, lastReminderAt: now, updatedAt: now }
              : c
          )
        );
        try {
          await setDoc(
            doc(db, 'shop_carts', params.cart.id),
            sanitizeForFirestore({ remindersSentCount: nextCount, lastReminderAt: now, updatedAt: now }),
            { merge: true }
          );
        } catch (e) {}
      }
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Erreur réseau lors de l’envoi.' };
    }
  };

  const handleRunAutoRemindersNow = async (): Promise<{
    sent: number;
    skipped: number;
    failed: number;
    note?: string;
  }> => {
    if (!shopSettings.autoRemindersEnabled) {
      return { sent: 0, skipped: 0, failed: 0, note: 'Les relances automatiques sont désactivées.' };
    }
    const rules = (shopSettings.autoReminderRules || []).filter((r) => r.active ?? r.enabled);
    const templates = shopSettings.emailTemplates || DEFAULT_SHOP_EMAIL_TEMPLATES;
    const now = Date.now();
    let sent = 0;
    let skipped = 0;
    let failed = 0;

    for (const cart of shopCarts) {
      if (cart.status !== 'abandoned' || !cart.customerEmail || (cart.items || []).length === 0) {
        continue;
      }
      const hasPaidLater = shopOrders.some(
        (o) =>
          !o.isTestOrder &&
          o.paymentStatus === 'PAID' &&
          o.customer.email.trim().toLowerCase() === cart.customerEmail!.trim().toLowerCase() &&
          o.createdAt >= cart.createdAt
      );
      if (hasPaidLater) {
        skipped += 1;
        continue;
      }
      const nextStepIdx = cart.remindersSentCount || 0;
      const rule = rules[nextStepIdx];
      if (!rule) {
        skipped += 1;
        continue;
      }
      const needsConsent = rule.requireConsent ?? rule.requireMarketingConsent ?? true;
      const hasConsent = Boolean(cart.reminderConsent ?? cart.marketingOptIn ?? cart.marketingEmailAllowed);
      if (needsConsent && !hasConsent) {
        skipped += 1;
        continue;
      }
      const baseTs = cart.lastReminderAt || cart.abandonedAt || cart.abandonedDetectedAt || cart.updatedAt;
      if (now - baseTs < rule.delayMinutes * 60 * 1000) {
        skipped += 1;
        continue;
      }
      const tpl = templates.find((t) => t.id === rule.templateId) || templates[0];
      if (!tpl) {
        skipped += 1;
        continue;
      }
      const result = await handleSendManualReminder({
        cart,
        subject: rule.subject || tpl.subject,
        bodyHtml: tpl.bodyHtml || tpl.htmlBody || rule.htmlBody || '',
        attachedPromoCode: rule.attachedPromoCode || rule.promoCode,
      });
      if (result.ok) sent += 1;
      else failed += 1;
    }

    return {
      sent,
      skipped,
      failed,
      note: failed > 0 ? 'Configurez SMTP ou BREVO_API_KEY sur votre serveur.' : undefined,
    };
  };

  // Restore cart from ?recover=<cartId>&promo=<code>
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    const recoverId = sp.get('recover');
    const promo = sp.get('promo') || undefined;
    if (!recoverId || shopProducts.length === 0) return;

    let cancelled = false;
    (async () => {
      try {
        const snap = await getDoc(doc(db, 'shop_carts', recoverId)).catch(() => null);
        const rec = snap?.exists()
          ? (deserializeFromFirestore(snap.data()) as ShopCartRecord)
          : shopCarts.find((c) => c.id === recoverId);
        if (!rec || cancelled || !Array.isArray(rec.items) || rec.items.length === 0) return;

        const restored: ShopCartItem[] = [];
        rec.items.forEach((it) => {
          const prod = shopProducts.find((p) => p.id === it.productId && p.status === 'active');
          if (prod) {
            restored.push({
              productId: prod.id,
              ...(it.variantId ? { variantId: it.variantId } : {}),
              quantity: Math.max(1, it.quantity),
            });
          }
        });
        if (restored.length > 0 && !cancelled) {
          setShopCart(restored);
          setRecoveredFromReminderId(recoverId);
          if (promo) setRecoveredPromoCode(promo);
          setRecoveryBannerMsg('Votre panier a été restauré avec les tarifs et stocks en vigueur !');
          handleChangeShopTab('cart', null);
        }
      } catch (e) {}
    })();

    return () => {
      cancelled = true;
    };
  }, [shopProducts.length]);

  // Expose global navigators for Header components
  if (typeof window !== 'undefined') {
    (window as any).__onOpenMailClub = handleOpenMailClub;
    (window as any).__onOpenPostOffice = handleOpenPostOffice;
    (window as any).__onOpenAdvent = handleOpenAdvent;
    (window as any).__onOpenHome = handleOpenHome;
    (window as any).__onOpenGames = handleOpenGames;
    (window as any).__onOpenContact = handleOpenContact;
    (window as any).__onOpenShop = handleOpenShop;
    (window as any).__onOpenShopBV = handleOpenShopBV;
  }

  const stripUndefinedFields = <T extends Record<string, any>>(obj: T): T => {
    const clean: Record<string, any> = {};
    Object.entries(obj).forEach(([k, v]) => {
      if (v !== undefined) clean[k] = v;
    });
    return clean as T;
  };

  const handleSaveAdventDay = async (dayItem: AdventDay) => {
    const withTs: AdventDay = stripUndefinedFields({
      ...dayItem,
      updatedAt: Date.now(),
    });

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
            window.location.hash = day ? `#avent/${day}` : '#avent';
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
            window.location.hash = `#g=${game.shortCode || game.id.replace('game-', '')}`;
          }}
        />
        {showPostLoginModal && (
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 cursor-pointer"
            onClick={() => setShowPostLoginModal(false)}
          >
            <div
              className="w-full max-w-md cursor-default"
              onClick={(e) => e.stopPropagation()}
            >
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
            </div>
          </div>
        )}
      </>
    );
  }

  if (subApp === 'mailclub') {
    return (
      <MailClubPage
        settings={mailClubSettings}
        currentUserEmail={currentUserEmail}
        isSubscriber={isUserSubscriber(currentUserEmail)}
        onSaveSettings={handleSaveMailClubSettings}
        onSwitchToGames={handleOpenGames}
        onSwitchToPostOffice={handleOpenPostOffice}
        onSwitchToAdvent={handleOpenAdvent}
        onOpenLoginModal={() => setShowPostLoginModal(true)}
      />
    );
  }

  if (subApp === 'home') {
    return (
      <>
        <HomePage
          settings={homeSettings}
          mailClubSettings={mailClubSettings}
          currentUserEmail={currentUserEmail}
          isSubscriber={isUserSubscriber(currentUserEmail)}
          adventDays={adventDays}
          adventSettings={adventSettings}
          adventOpenedDays={openedAdventDays}
          games={games}
          onOpenAdventDay={handleRecordAdventOpen}
          onSaveAdventDay={handleSaveAdventDay}
          onPlayGame={(game) => {
            setSubApp('games');
            setPlayingGame(game);
            window.location.hash = `#g=${game.shortCode || game.id.replace('game-', '')}`;
          }}
          onSaveSettings={handleSaveHomeSettings}
          onSwitchToGames={handleOpenGames}
          onSwitchToPostOffice={handleOpenPostOffice}
          onSwitchToMailClub={handleOpenMailClub}
          onSwitchToAdvent={handleOpenAdvent}
          onSwitchToShop={() => handleOpenShop('all')}
          onOpenShopBV={handleOpenShopBV}
          onOpenLoginModal={() => setShowPostLoginModal(true)}
        />
        {showPostLoginModal && (
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 cursor-pointer"
            onClick={() => setShowPostLoginModal(false)}
          >
            <div
              className="w-full max-w-md cursor-default"
              onClick={(e) => e.stopPropagation()}
            >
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
            </div>
          </div>
        )}
      </>
    );
  }

  if (subApp === 'contact') {
    return (
      <ContactPage
        currentUserEmail={currentUserEmail}
        isSubscriber={isUserSubscriber(currentUserEmail)}
        settings={contactSettings}
        onSaveSettings={handleSaveContactSettings}
        onSwitchToHome={handleOpenHome}
        onSwitchToMailClub={handleOpenMailClub}
        onSwitchToPostOffice={handleOpenPostOffice}
        onSwitchToGames={handleOpenGames}
        onSwitchToAdvent={handleOpenAdvent}
        onAdminAccess={handleOpenGames}
      />
    );
  }

  if (subApp === 'shop') {
    const cleanEmailLower = currentUserEmail.trim().toLowerCase();
    const activeCustomerProf =
      cleanEmailLower
        ? shopCustomers.find((c) => c.email.trim().toLowerCase() === cleanEmailLower) || null
        : null;

    return (
      <ShopPortal
        products={shopProducts}
        settings={shopSettings}
        orders={shopOrders}
        cart={shopCart}
        flashSales={shopFlashSales}
        customers={shopCustomers}
        currentCustomerProfile={activeCustomerProf}
        carts={shopCarts}
        newsletterSubs={shopNewsletterSubs}
        reminderLogs={shopReminderLogs}
        analyticsDaily={shopAnalyticsDaily}
        activeTab={shopTab}
        selectedProductSlug={selectedShopProductSlug}
        recoveredFromReminderId={recoveredFromReminderId}
        recoveredPromoCode={recoveredPromoCode}
        recoveryBannerMsg={recoveryBannerMsg}
        currentUserEmail={currentUserEmail}
        currentUserUid={firebaseUserUid}
        isSubscriber={isUserSubscriber(currentUserEmail)}
        isFirebaseAuthed={isFirebaseAuthed}
        isWinterTheme={homeSettings.seasonalTheme === 'christmas_winter'}
        onChangeTab={handleChangeShopTab}
        onAddToCart={handleAddToShopCart}
        onUpdateCartQty={handleUpdateShopCartQty}
        onRemoveFromCart={handleRemoveFromShopCart}
        onOrderConfirmed={handleOrderConfirmed}
        onSaveProduct={handleSaveShopProduct}
        onBulkImportProducts={handleBulkImportShopProducts}
        onDeleteProduct={handleDeleteShopProduct}
        onSaveSettings={handleSaveShopSettings}
        onUpdateOrder={handleUpdateShopOrder}
        onDeleteOrder={handleDeleteShopOrder}
        onSaveFlashSale={handleSaveShopFlashSale}
        onDeleteFlashSale={handleDeleteShopFlashSale}
        onSaveCustomerProfile={handleSaveShopCustomerProfile}
        onSaveCustomerNotes={handleSaveShopCustomerNotes}
        onUpdateNewsletter={handleUpdateShopNewsletter}
        onToggleSubscriberStatus={async (sub, subscribed) => {
          await handleUpdateShopNewsletter({
            email: sub.email,
            firstName: sub.firstName,
            lastName: sub.lastName,
            subscribed,
            source: sub.source,
          });
        }}
        onCartStageChange={handleCartStageChange}
        onSendManualReminder={handleSendManualReminder}
        onRunAutoRemindersNow={handleRunAutoRemindersNow}
        onSwitchToHome={handleOpenHome}
        onSwitchToMailClub={handleOpenMailClub}
        onSwitchToPostOffice={handleOpenPostOffice}
        onSwitchToGames={handleOpenGames}
        onSwitchToAdvent={handleOpenAdvent}
        onSwitchToContact={handleOpenContact}
        onAdminAccess={handleOpenGames}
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
          activeInteraction={activePostInteraction}
          onSelectInteraction={(item) => {
            setActivePostInteraction(item);
            if (item) {
              window.location.hash = `#p=${encodeURIComponent(item.shortCode || item.id)}`;
            } else {
              window.location.hash = '#poste';
            }
          }}
          onSaveInteraction={handleSavePostInteraction}
          onDeleteInteraction={handleDeletePostInteraction}
          onToggleDraft={handleTogglePostDraft}
          onRecordUnlock={handleRecordPostUnlock}
          onSaveSettings={handleSavePostSettings}
          onSwitchToGames={handleOpenGames}
          onSwitchToAdvent={handleOpenAdvent}
          onOpenLoginModal={() => setShowPostLoginModal(true)}
        />
        {showPostLoginModal && (
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 cursor-pointer"
            onClick={() => setShowPostLoginModal(false)}
          >
            <div
              className="w-full max-w-md cursor-default"
              onClick={(e) => e.stopPropagation()}
            >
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
            </div>
          </div>
        )}
      </>
    );
  }

  // ==========================================
  // VIEW 1: DIRECT SINGLE GAME PORTAL (FOR GUEST OR MEMBER WITH DIRECT LINK)
  // ==========================================
  if (playingGame) {
    const isReleased = isGameReleased(playingGame);
    const isAdmin = currentUserEmail && isAdminEmail(currentUserEmail);

    // If game is in draft, only admins can view and play it
    if (playingGame.isDraft && !isAdmin) {
      return (
        <div className="min-h-screen bg-[#F5EEFE] flex flex-col items-center justify-center p-6 text-center select-none font-sans">
          <div className="bg-white p-8 rounded-3xl border border-[#FFE3E8] shadow-md max-w-sm w-full">
            <span className="text-4xl mb-3 inline-block">📝</span>
            <h2 className="text-lg font-black text-slate-800 mb-2">Jeu en cours de préparation</h2>
            <p className="text-xs text-slate-600 font-medium mb-5 leading-relaxed">
              Ce jeu est actuellement en mode brouillon (réservé à l'équipe de rédaction). Reviens très vite pour découvrir sa publication officielle !
            </p>
            <button
              onClick={() => {
                setPlayingGame(null);
                window.location.hash = '';
              }}
              className="text-xs font-bold text-white bg-[#FF758F] hover:bg-[#FF5277] px-5 py-2.5 rounded-xl transition-colors cursor-pointer shadow-2xs"
            >
              Retour à l'accueil
            </button>
          </div>
        </div>
      );
    }

    if (!isReleased && !isAdmin) {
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
                window.location.hash = '';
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
          window.location.hash = '#dashboard';
        }}
        onBackToPortal={() => {
          setPlayingGame(null);
          window.location.hash = '';
        }}
        scores={scores}
        userFirstName={userFirstName}
        onToggleClubAccess={handleToggleClubAccess}
      />
    </>
    );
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
          window.location.hash = '';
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
    if (!window.confirm(`Voulez-vous vraiment supprimer définitivement le compte de ${memberEmail} et toutes ses données d'inscription ? Cette action est irréversible.`)) {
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

    return (
      <>
        <MemberDashboardView
        currentUserEmail={currentUserEmail}
        subscriber={currentSubscriber}
        allGames={releasedGames}
        unlockedGames={unlockedGames}
        scores={scores}
        favorites={favorites}
        onToggleFavorite={toggleFavorite}
        isSubscriber={isSub}
        onPlayGame={(game) => {
          setPlayingGame(game);
          window.location.hash = `#g=${game.shortCode || game.id.replace('game-', '')}`;
        }}
        onUnlockGameWithCode={handleUnlockWithCode}
        onLogout={() => {
          setCurrentUserEmail('');
          setUserFirstName('');
          localStorage.removeItem('gazette_user_email');
          // No need to remove name per user so they don't have to re-enter it if they log back in
          window.location.hash = '';
        }}
        onUpdateAccount={handleUpdateAccount}
        onRequestDeletion={handleRequestDeletion}
        onOpenHome={handleOpenHome}
        onOpenMailClub={handleOpenMailClub}
        onOpenPostOffice={handleOpenPostOffice}
        onOpenAdvent={handleOpenAdvent}
      />
    </>
    );
  }

  // ==========================================
  // VIEW 4: UNAUTHENTICATED VISITOR PORTAL (ROOT URL)
  // ==========================================
  if (!currentUserEmail) {
    const releasedGames = games.filter(isGameReleased);
    return (
      <>
        <VisitorPortalView
        games={releasedGames}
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
          setPlayingGame(game);
          window.location.hash = `#g=${game.shortCode || game.id.replace('game-', '')}`;
        }}
        onPlayCode={async (code) => {
          const res = await handleUnlockWithCode(code);
          if (res.success && res.game) {
            setPlayingGame(res.game);
            window.location.hash = `#g=${res.game.shortCode || res.game.id.replace('game-', '')}`;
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
        onManualCloudSync={handleManualCloudSync}
        onManualCloudRestore={handleManualCloudRestore}
        isSyncingCloud={isSyncingCloud}
        isRestoringCloud={isRestoringCloud}
        lastSyncTime={lastSyncTime}
        gamesCount={games.length}
      />
    </>
    );
  }

  // ==========================================
  // VIEW 5: ADMIN CREATOR STUDIO (STICKY & KAWAII / KARINECREA ONLY)
  // ==========================================
  return (
    <>
      <div className="min-h-screen w-full bg-[#F5EEFE] font-sans text-slate-800 flex flex-col select-none">
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        gamesCount={games.length}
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
      />

      <main className={`flex-1 w-full py-6 md:py-8 space-y-8 transition-all ${
        activeTab === 'create'
          ? 'w-full max-w-[99vw] xl:max-w-[98%] 2xl:max-w-[1920px] mx-auto px-2 sm:px-4 md:px-6'
          : 'max-w-7xl mx-auto px-4 sm:px-8'
      }`}>
        {activeTab === 'create' ? (
          <GameCreator
            initialGame={editingGame}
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
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-800">Statistiques Globales • Studio Admin</h2>
                <p className="text-slate-500 text-sm mt-1 font-medium">Suivez l'engagement et les scores de vos abonnés sur l'ensemble de vos jeux.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={handleResetAllStats}
                  className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 rounded-2xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer shadow-2xs"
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
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                    <div className="bg-white p-5 rounded-3xl border border-purple-100 shadow-2xs">
                      <p className="text-xs font-extrabold text-purple-600 uppercase tracking-wider mb-1">Jeux Actifs</p>
                      <div className="flex items-baseline gap-2">
                        <span className="text-3xl font-extrabold text-slate-800">{games.length}</span>
                        <span className="text-xs text-purple-600 font-bold">Jeux ✨</span>
                      </div>
                    </div>
                    <div className="bg-white p-5 rounded-3xl border border-amber-100 shadow-2xs">
                      <p className="text-xs font-extrabold text-amber-700 uppercase tracking-wider mb-1">Parties Abonnés</p>
                      <div className="flex items-baseline gap-2">
                        <span className="text-3xl font-extrabold text-amber-800">
                          {activeScores.filter(s => s.isSubscriber || (!s.isGuest && s.playerName && s.playerName.includes('@'))).length}
                        </span>
                        <span className="text-xs text-amber-700 font-bold">👑 Abonnés</span>
                      </div>
                    </div>
                    <div className="bg-white p-5 rounded-3xl border border-emerald-100 shadow-2xs">
                      <p className="text-xs font-extrabold text-emerald-700 uppercase tracking-wider mb-1">Parties Non-Membres</p>
                      <div className="flex items-baseline gap-2">
                        <span className="text-3xl font-extrabold text-emerald-800">
                          {activeScores.filter(s => s.isGuest || !s.isSubscriber || (s.playerName && (s.playerName.toLowerCase().startsWith('invité') || s.playerName.toLowerCase().startsWith('invite') || !s.playerName.includes('@')))).length}
                        </span>
                        <span className="text-xs text-emerald-700 font-bold">👤 Visiteurs</span>
                      </div>
                    </div>
                    <div className="bg-white p-5 rounded-3xl border border-pink-100 shadow-2xs">
                      <p className="text-xs font-extrabold text-[#E11D48] uppercase tracking-wider mb-1">Total Parties Jouées</p>
                      <div className="flex items-baseline gap-2">
                        <span className="text-3xl font-extrabold text-[#E11D48]">{activeScores.length}</span>
                        <span className="text-xs text-pink-600 font-bold">Total 📊</span>
                      </div>
                    </div>
                  </div>

                  {!selectedMemberStats ? (
                    <div className="bg-white border border-purple-100 rounded-3xl shadow-2xs p-6 space-y-6">
                      <div>
                        <h3 className="font-extrabold text-slate-800 text-lg flex items-center gap-2">
                          <span>Membres Mail Club, Comptes gratuits & Visiteurs</span>
                        </h3>
                        <p className="text-xs text-slate-500 font-medium mt-1">Consultez les détails des parties jouées par vos abonnés ainsi que par les visiteurs non membres.</p>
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
                              <p className="text-sm text-slate-400 col-span-full py-4 text-center font-medium">Aucun membre ni joueur n'est encore enregistré.</p>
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
                                      : 'bg-purple-50/60 border-purple-100 hover:bg-purple-100/80 text-purple-950'
                                  }`}
                                >
                                  <div className="text-[10px] font-black uppercase tracking-widest mb-1.5 flex items-center gap-1 justify-center">
                                    {isDeleteRequested ? (
                                      <span className="text-rose-600 font-extrabold">🚨 Suppression Demandée</span>
                                    ) : (subData && ((subData as any).role === 'subscriber' || (subData as any).isSubscriber)) ? (
                                      <span className="text-amber-700 font-extrabold flex items-center gap-0.5">👑 Mail Club Sticky</span>
                                    ) : (
                                      <span className="text-[#5C534A]">Compte gratuit</span>
                                    )}
                                  </div>
                                  <div className="text-xs font-extrabold truncate max-w-full text-slate-800" title={member}>
                                    {hasFirstName ? `${hasFirstName} (${member})` : member}
                                  </div>
                                  <div className={`text-[10px] font-bold mt-2 px-2 py-0.5 rounded-full inline-block ${
                                    isDeleteRequested ? 'bg-rose-200 text-rose-800' : 'bg-purple-100 text-purple-600'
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
                                className="p-4 bg-emerald-50 hover:bg-emerald-100 text-emerald-950 rounded-2xl font-bold transition-colors text-center shadow-2xs cursor-pointer border border-emerald-200 flex flex-col justify-center min-h-[115px]"
                              >
                                <div className="text-[10px] text-emerald-700 font-black uppercase tracking-widest mb-1.5 flex items-center gap-1 justify-center">
                                  👤 Non-Membres & Invités
                                </div>
                                <div className="text-xs font-extrabold truncate max-w-full text-emerald-900" title="Tous les visiteurs sans compte">
                                  Joueurs Visiteurs
                                </div>
                                <div className="text-[10px] font-bold mt-2 bg-emerald-200/70 text-emerald-800 px-2 py-0.5 rounded-full inline-block">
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
                    <div className="bg-white border border-purple-100 rounded-3xl shadow-2xs p-6">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                        <div>
                          <h3 className="font-extrabold text-slate-800 text-lg flex items-center gap-2">
                            Activité de <span className="text-purple-700">{selectedMemberStats === '__GUESTS_ALL__' ? 'Non-Membres & Invités' : selectedMemberStats}</span>
                          </h3>
                          {(() => {
                            if (selectedMemberStats === '__GUESTS_ALL__') {
                              return (
                                <p className="text-xs text-slate-500 font-medium mt-1">
                                  Historique des parties jouées librement par les visiteurs sans compte.
                                </p>
                              );
                            }
                            const sub = allSubscribers.find(s => s.email.trim().toLowerCase() === selectedMemberStats.trim().toLowerCase());
                            if (sub) {
                              return (
                                <div className="flex flex-wrap items-center gap-2 mt-1.5">
                                  {sub.firstName && (
                                    <span className="text-xs font-bold text-slate-600 bg-stone-100 px-2 py-0.5 rounded-lg border border-stone-200">
                                      Prénom : {sub.firstName}
                                    </span>
                                  )}
                                  {((sub as any).role === 'subscriber' || (sub as any).isSubscriber) && (
                                    <span className="text-xs font-black text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-lg border border-amber-200 inline-flex items-center gap-1 shadow-2xs">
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
                                      : 'bg-[#FF758F]/10 hover:bg-[#FF758F] text-[#FF758F] hover:text-white border-[#FF758F]/20 hover:border-transparent'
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
                            className="text-xs font-bold text-purple-800 hover:text-purple-950 bg-purple-100 px-3 py-1.5 rounded-xl transition-colors cursor-pointer border border-purple-200"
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
                            <div key={gameId} className="p-4 bg-purple-50/40 rounded-2xl border border-purple-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                              <div>
                                <div className="font-bold text-slate-800 text-base">{game.title}</div>
                                <div className="text-xs text-slate-500 font-medium mt-1">
                                  Joué <span className="font-bold text-purple-700">{data.plays} fois</span> • Dernier essai : {new Date(data.date).toLocaleDateString()}
                                </div>
                              </div>
                              <div className="text-left sm:text-right">
                                <div className="text-[10px] uppercase tracking-wider font-extrabold text-slate-400 mb-0.5">Taux de réussite global</div>
                                <div className={`font-black text-xl ${rate >= 75 ? 'text-purple-700' : rate >= 40 ? 'text-purple-500' : 'text-slate-500'}`}>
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
            {/* TOP SUMMARY STATS - 2 BUTTONS SIDE-BY-SIDE ON MOBILE */}
            <div className="grid grid-cols-2 sm:grid-cols-2 gap-3 sm:gap-6">
              <div className="bg-[#FFF9C4]/60 p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-[#FEF08A] shadow-2xs">
                <p className="text-[10px] sm:text-xs font-extrabold text-[#FF6584] uppercase tracking-wider mb-1">
                  Jeux Actifs ({games.length})
                </p>
                <div className="flex items-baseline gap-1.5 sm:gap-2">
                  <span className="text-2xl sm:text-3xl font-extrabold text-slate-800">{games.length}</span>
                  <span className="text-[11px] sm:text-xs text-[#A16207] font-bold">Prêts 🌸</span>
                </div>
              </div>
              <div className="bg-[#FFE4E6]/60 p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-[#FECDD3] shadow-2xs">
                <p className="text-[10px] sm:text-xs font-extrabold text-[#FF6584] uppercase tracking-wider mb-1">
                  Parties Totales
                </p>
                <div className="flex items-baseline gap-1.5 sm:gap-2">
                  <span className="text-2xl sm:text-3xl font-extrabold text-[#E11D48]">{scores.length}</span>
                  <span className="text-[11px] sm:text-xs text-[#E11D48] font-bold">Jouées ✨</span>
                </div>
              </div>
            </div>

            {/* MAIN GAMES LIST CARD */}
            <div className="bg-white border border-[#FFE3E8] rounded-3xl shadow-2xs overflow-hidden">
              <div className="p-4 sm:px-6 sm:py-5 border-b border-[#FFE3E8] flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 bg-[#FFF5F7]/40">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                    <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-800 font-extrabold inline-flex items-center gap-1 shadow-2xs">
                      👑 Mode Administrateur
                    </span>
                    <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#FFE4E6] text-[#E11D48] font-bold">
                      {games.length} jeu{games.length > 1 ? 'x' : ''}
                    </span>
                  </div>
                  <h2 className="font-extrabold text-slate-800 text-base sm:text-lg">
                    Studio Créateur • Sticky & Kawaii
                  </h2>
                  <p className="text-xs text-slate-500 font-medium mt-0.5 leading-relaxed">
                    Gérez vos jeux, modifiez les paramètres, ou copiez les liens publics pour vos publications.
                  </p>
                </div>
                <button
                  onClick={() => {
                    setEditingGame(null);
                    setActiveTab('create');
                  }}
                  className="w-full sm:w-auto bg-[#FF758F] hover:bg-[#FF5277] text-white px-5 py-2.5 rounded-full text-xs sm:text-sm font-extrabold shadow-xs transition-all cursor-pointer active:scale-95 flex items-center justify-center gap-1.5 shrink-0"
                >
                  <PlusCircle className="w-4 h-4 text-white" />
                  <span>Créer un nouveau jeu</span>
                </button>
              </div>

              {/* GAME TYPE FILTER & SEARCH BAR (CLEAN DROPDOWN ONLY) */}
              <div className="p-3.5 sm:px-6 sm:py-4 border-b border-[#FFE3E8] bg-white">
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
                        association: { label: 'Association', icon: '🔗' },
                        true_false: { label: 'Vrai ou Faux', icon: '✅' },
                        who_am_i: { label: 'Qui suis-je ?', icon: '🎭' },
                        logical_sequence: { label: 'Suite Logique', icon: '➡️' }
                      };

                      const typeCounts: Record<string, number> = {};
                      games.forEach(g => {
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
                          <Gamepad2 className="w-4 h-4 text-[#FF758F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <select
                            value={selectedGameTypeFilter}
                            onChange={(e) => setSelectedGameTypeFilter(e.target.value)}
                            className={`w-full appearance-none pl-9.5 pr-8 py-2.5 text-xs font-extrabold rounded-2xl border transition-all cursor-pointer shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#FF758F]/20 ${
                              selectedGameTypeFilter !== 'all'
                                ? 'bg-[#FFE4E8] text-[#E11D48] border-[#FF758F]'
                                : 'bg-[#FFF8F9] hover:bg-white text-slate-700 border-[#FFE3E8]'
                            }`}
                          >
                            <option value="all">🎮 Tous les types ({games.length})</option>
                            {existingTypes.map((gt) => (
                              <option key={gt.type} value={gt.type}>
                                {gt.icon} {gt.label} ({gt.count})
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          {selectedGameTypeFilter !== 'all' && (
                            <button
                              type="button"
                              onClick={() => setSelectedGameTypeFilter('all')}
                              className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-[#E11D48] text-white rounded-full text-[9px] font-black flex items-center justify-center shadow-xs hover:bg-[#BE123C] cursor-pointer"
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
                  <div className="relative shrink-0 w-full sm:w-64">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      placeholder="Rechercher par titre..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full bg-[#FFF8F9] hover:bg-white focus:bg-white border border-[#FFE3E8] rounded-2xl pl-9.5 pr-8 py-2.5 text-xs font-bold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#FF758F] focus:ring-2 focus:ring-[#FF758F]/20 shadow-2xs transition-all"
                    />
                    {searchQuery && (
                      <button
                        onClick={() => setSearchQuery('')}
                        aria-label="Effacer la recherche"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-black cursor-pointer p-0.5"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* GAME CARDS GRID */}
              {(() => {
                const displayGames = games.filter(game => {
                  const matchesCategory = (() => {
                    if (!selectedCategoryFilters || selectedCategoryFilters.length === 0 || selectedCategoryFilters.includes('Toutes')) {
                      return true;
                    }
                    return selectedCategoryFilters.some(filterId => {
                      if (filterId === 'Club') return Boolean(game.isClubGame || game.accessType === 'members');
                      if (filterId === 'Gratuit') return game.accessType === 'public' || (!game.accessType && !game.isClubGame);
                      if (filterId === 'Abonnés') return game.accessType === 'subscribers';
                      if (filterId === 'Favoris') return favorites.includes(game.id);
                      return getGameCategory(game) === filterId;
                    });
                  })();

                  const matchesGameType = (() => {
                    if (!selectedGameTypeFilter || selectedGameTypeFilter === 'all') return true;
                    if (selectedGameTypeFilter === 'coded_phrase') return game.gameType === 'coded_phrase' || game.gameType === 'phrase';
                    if (selectedGameTypeFilter === 'phrase') return game.gameType === 'coded_phrase' || game.gameType === 'phrase';
                    return game.gameType === selectedGameTypeFilter;
                  })();

                  const matchesSearch = !searchQuery || 
                    game.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                    game.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    (game.shortCode && game.shortCode.toLowerCase().includes(searchQuery.toLowerCase())) ||
                    (game.data?.text && String(game.data.text).toLowerCase().includes(searchQuery.toLowerCase()));

                  return matchesCategory && matchesGameType && matchesSearch;
                }).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

                if (displayGames.length === 0) {
                  return (
                    <div className="p-12 text-center max-w-md mx-auto">
                      <p className="text-sm font-extrabold text-slate-700 mb-2">
                        Aucun jeu trouvé
                      </p>
                      <p className="text-xs text-slate-500 mb-4">
                        Modifiez ou réinitialisez vos critères de filtrage pour afficher vos jeux.
                      </p>
                      <button
                        onClick={() => {
                          setSelectedCategoryFilters(['Toutes']);
                          setSelectedGameTypeFilter('all');
                          setSearchQuery('');
                        }}
                        className="text-xs font-bold bg-[#FFF0F3] hover:bg-[#FFE4E8] text-[#E11D48] px-5 py-2.5 rounded-full border border-[#FECDD3] transition-colors cursor-pointer"
                      >
                        Réinitialiser tous les filtres
                      </button>
                    </div>
                  );
                }

                return (
                  <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {displayGames.map(game => (
                      <GameCard
                        key={game.id}
                        game={game}
                        canEdit={true}
                        isFavorite={favorites.includes(game.id)}
                        onToggleFavorite={toggleFavorite}
                        onEdit={handleEditGame}
                        onToggleDraft={handleToggleDraft}
                        onToggleClubAccess={handleToggleClubAccess}
                        onToggleAccessType={handleToggleAccessType}
                        onPlay={(g) => {
                          setPlayingGame(g);
                          window.location.hash = `#g=${g.shortCode || g.id.replace('game-', '')}`;
                          window.scrollTo({ top: 0, behavior: 'instant' as any });
                        }}
                        onViewStats={g => setSelectedGameForStats(g)}
                        onDelete={handleDeleteGame}
                        scores={scores}
                      />
                    ))}
                  </div>
                );
              })()}
            </div>
          </div>
        )}
      </main>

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
          <div className="bg-white border-2 border-[#FF758F] px-6 py-3 rounded-2xl shadow-xl flex items-center gap-3">
            <div className="w-8 h-8 bg-[#FFE4E6] rounded-full flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-[#E11D48]" />
            </div>
            <p className="text-sm font-black text-slate-800 whitespace-nowrap">
              {loginSuccessToast}
            </p>
          </div>
        </div>
      )}

      {/* BANDEAU DE SAUVEGARDE & RESTAURATION CLOUD FIRESTORE (ADMIN UNIQUEMENT - EN DESSOUS DU FOOTER) */}
      {isAdminEmail(currentUserEmail) && (
        <CloudSyncBar
          lastSyncTime={lastSyncTime}
          isSyncing={isSyncingCloud}
          isRestoring={isRestoringCloud}
          onBackup={handleManualCloudSync}
          onRestore={handleManualCloudRestore}
          onExportJson={handleExportJson}
          onImportJson={handleImportJson}
          onOpenChangelog={() => setShowChangelogModal(true)}
        />
      )}

      {showChangelogModal && isAdminEmail(currentUserEmail) && (
        <AdminChangelogModal onClose={() => setShowChangelogModal(false)} />
      )}

      {/* BOUTON REVENIR EN HAUT DE PAGE */}
      <ScrollToTopButton />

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
