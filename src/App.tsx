import React, { useState, useEffect, useRef, useCallback } from 'react';
import { GameItem, PlayerScore, GameType, UploadedImage, GameCategory } from './types';
import { DEFAULT_GAMES } from './data/defaultGames';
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
import { OfficialShopHeader } from './components/OfficialShopHeader';
import { getGameCategory, isAdminEmail, getCustomSlugs } from './utils/categoriesAndUrls';
import { db, collection, doc, setDoc, deleteDoc, getDoc, getDocs, updateDoc, onSnapshot, query, where, handleFirestoreError, OperationType, auth, onAuthStateChanged, deserializeFromFirestore } from './firebase';
import { performCloudSync, restoreFromCloud, getCurrentScheduledSlot, getLastSyncTime, LAST_SYNC_SLOT_KEY, isSampleGame, isGameDeleted, addDeletedGameId, unmarkDeletedGameId, syncDeletedGameIds, exportToJsonBackup, importFromJsonFile } from './services/cloudSync';
import { CloudSyncBar } from './components/CloudSyncBar';
import { Footer } from './components/Footer';
import { ScrollToTopButton } from './components/ScrollToTopButton';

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

function extractGameCodeFromUrl(): { code: string; payload: string } | null {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash || '';
  const search = window.location.search || '';

  // If this is an image link, don't treat it as a game
  if (hash.startsWith('#i=') || hash.startsWith('#img=') || hash.startsWith('#i_') || search.includes('i=')) {
    return null;
  }

  // 1. Check hash
  let rawHash = hash.replace(/^#\/?/, '').trim();
  let code = '';
  let payload = '';

  if (rawHash) {
    if (rawHash.includes('&') || rawHash.includes('=')) {
      const p = new URLSearchParams(rawHash);
      code = p.get('g') || p.get('play') || p.get('game') || p.get('id') || '';
      payload = p.get('p') || '';
    }
    if (!code) {
      if (rawHash.startsWith('g=')) code = rawHash.replace('g=', '');
      else if (rawHash.startsWith('play=')) code = rawHash.replace('play=', '');
      else if (rawHash.startsWith('g_')) code = rawHash.replace('g_', '');
      else if (rawHash.startsWith('game=')) code = rawHash.replace('game=', '');
      else if (rawHash.startsWith('game-')) code = rawHash;
      else if (!['dashboard', 'create', 'stats', 'uploader', 'generator', 'portal', 'login', ''].includes(rawHash.toLowerCase())) {
        code = rawHash;
      }
    }
  }

  // 2. Check search params
  if (!code && search) {
    const s = new URLSearchParams(search);
    code = s.get('g') || s.get('play') || s.get('game') || s.get('id') || '';
    payload = payload || s.get('p') || '';
  }

  if (code && code.trim()) {
    return { code: code.trim(), payload: payload.trim() };
  }
  return null;
}

function resolveGameSynchronously(codeOrId: string, payloadStr: string, currentGames: GameItem[]): GameItem | null {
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
          description: parsed.d || "Jeu exclusif partagé pour The Snail's Gazette !",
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

  // 2. Search in current games
  const found = currentGames.find(g => 
    g.id === codeOrId || 
    (g.shortCode && g.shortCode === codeOrId) ||
    g.id.replace('game-', '') === codeOrId ||
    g.id.slice(0, 6) === codeOrId ||
    (codeOrId === '178868' && (g.id === 'game-178868' || g.shortCode === '178868'))
  );
  if (found) return found;

  // 3. Search in localStorage
  try {
    const saved = localStorage.getItem('gamecraft_games');
    if (saved) {
      const parsed: GameItem[] = JSON.parse(saved);
      const localFound = parsed.find(g => 
        g.id === codeOrId || 
        (g.shortCode && g.shortCode === codeOrId) ||
        g.id.replace('game-', '') === codeOrId ||
        (codeOrId === '178868' && (g.id === 'game-178868' || g.shortCode === '178868'))
      );
      if (localFound) return localFound;
    }
  } catch (e) {}

  // 3.5 Search in DEFAULT_GAMES
  const defaultFound = DEFAULT_GAMES.find(g => 
    g.id === codeOrId || 
    (g.shortCode && g.shortCode.toLowerCase() === codeOrId.toLowerCase()) ||
    g.id.replace('game-', '').toLowerCase() === codeOrId.toLowerCase() ||
    g.id.toLowerCase() === codeOrId.toLowerCase() ||
    (codeOrId.toUpperCase() === 'VALBRU' && g.id === 'game-valbrume01') ||
    (codeOrId.toLowerCase().includes('valbrume') && g.id === 'game-valbrume01') ||
    (codeOrId.toUpperCase() === 'CODE01' && g.id === 'game-phrase01') ||
    (codeOrId.toLowerCase().includes('phrase') && g.gameType === 'coded_phrase')
  );
  if (defaultFound) return defaultFound;

  // 4. Default fallback for Gazette 178868
  if (codeOrId === '178868' || codeOrId.includes('178868')) {
    return GAZETTE_178868_GAME;
  }

  // 5. Generic dynamic fallback
  return {
    id: codeOrId.startsWith('game-') ? codeOrId : `game-${codeOrId}`,
    shortCode: codeOrId,
    title: `Jeu Spécial Gazette (${codeOrId})`,
    description: "Jeu exclusif partagé par KarineCréa pour The Snail's Gazette !",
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
  const [games, setGames] = useState<GameItem[]>(() => {
    unmarkDeletedGameId('game-344015');
    unmarkDeletedGameId('344015');
    unmarkDeletedGameId('game-178868');
    unmarkDeletedGameId('178868');

    // 1. Load saved local games if present
    const saved = localStorage.getItem('gamecraft_games');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const list = parsed
            .map(sanitizeGameItem)
            .filter(item => item && item.id && !isSampleGame(item) && !isGameDeleted(item))
            .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
          
          for (const def of DEFAULT_GAMES) {
            if (!list.some(g => g.id === def.id || (def.shortCode && g.shortCode === def.shortCode))) {
              list.push(def);
            }
          }
          if (list.length > 0) return list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        }
      } catch (e) {}
    }

    // 2. Fallback to DEFAULT_GAMES
    return DEFAULT_GAMES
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
      { email: "karinecrea@gmail.com", firstName: "Karine", role: "admin", isSubscriber: true, unlockedGameIds: [], lastActive: Date.now(), createdAt: 1789741081129 }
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
    const urlCode = extractGameCodeFromUrl();
    if (urlCode) {
      return resolveGameSynchronously(urlCode.code, urlCode.payload, games);
    }
    return null;
  });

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
      return { success: false, error: "Veuillez saisir un code de jeu." };
    }

    // 1. Check local games synchronously
    const found = resolveGameSynchronously(clean, '', games);
    if (found) {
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
      if (latestGame) {
        setGames(prev => prev.some(g => g.id === latestGame!.id) ? prev : [...prev, latestGame!]);
        if (currentUserEmail) {
          await unlockGameForUser(currentUserEmail, latestGame.id);
        }
        return { success: true, game: latestGame };
      }
    } catch (e) {
      console.error("Error finding game by code:", e);
    }

    return { success: false, error: "Code non reconnu. Vérifiez le code présent sur votre courrier." };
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
    });
    return () => unsubscribe();
  }, []);

  const mergeCloudGamesWithLocal = useCallback((cloudList: GameItem[], currentList: GameItem[]): GameItem[] => {
    // CLOUD BACKUP TAKES ABSOLUTE PRECEDENCE OVER LOCAL STORAGE / COOKIES
    if (cloudList && cloudList.length > 0) {
      const cleanCloudGames = cloudList
        .filter(g => g && g.id && !isSampleGame(g) && !isGameDeleted(g))
        .map(sanitizeGameItem);

      const cloudMap = new Map<string, GameItem>();
      cleanCloudGames.forEach(g => cloudMap.set(g.id, g));

      const finalGames = Array.from(cloudMap.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

      // Overwrite local storage immediately so stale cookies/localStorage never override cloud backup
      try {
        localStorage.setItem('gamecraft_games', JSON.stringify(finalGames));
      } catch (e) {}

      return finalGames;
    }

    // Fallback if cloudList is empty: return currentList (filtered)
    return (currentList || [])
      .map(sanitizeGameItem)
      .filter(g => !isSampleGame(g) && !isGameDeleted(g))
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }, []);

  // CLOUD FETCH ON STARTUP: Fetch current Cloud backup games, scores, and subscribers on load so the cloud backup always takes precedence over local storage/cookies
  useEffect(() => {
    let isMounted = true;

    const loadCloudData = async () => {
      try {
        // 1. Fetch games from both Server API/Backup and Firestore for complete cloud synchronization
        const cloudGamesList: GameItem[] = [];
        let hasServerGames = false;

        // 1a. Server API games (authoritative cloud backup)
        try {
          const res = await fetch('/api/games');
          if (res.ok) {
            const data = await res.json();
            if (data) {
              if (Array.isArray(data.deletedGameIds)) {
                syncDeletedGameIds(data.deletedGameIds);
              }
              if (Array.isArray(data.games)) {
                hasServerGames = true;
                data.games.forEach((g: GameItem) => {
                  if (g && g.id && !isSampleGame(g) && !isGameDeleted(g)) {
                    cloudGamesList.push(g);
                  } else {
                    console.log('Game filtered out:', g?.id, isSampleGame(g), isGameDeleted(g));
                  }
                });
              }
            }
          }
        } catch (e) {}

        // If /api/games was empty or failed, attempt /api/backup/latest
        if (cloudGamesList.length === 0) {
          try {
            const resBackup = await fetch('/api/backup/latest');
            if (resBackup.ok) {
              const dataBackup = await resBackup.json();
              if (dataBackup && dataBackup.backup && Array.isArray(dataBackup.backup.games)) {
                hasServerGames = true;
                dataBackup.backup.games.forEach((g: GameItem) => {
                  if (g && g.id && !isSampleGame(g) && !isGameDeleted(g)) {
                    cloudGamesList.push(g);
                  }
                });
              }
            }
          } catch (e) {}
        }

        // 1b. Firestore games
        try {
          const gamesSnap = await getDocs(collection(db, 'games'));
          if (!gamesSnap.empty) {
            const existingMap = new Map<string, GameItem>();
            cloudGamesList.forEach(g => existingMap.set(g.id, g));
            const serverIds = hasServerGames ? new Set(cloudGamesList.map(g => g.id)) : null;

            gamesSnap.docs.forEach(d => {
              const gData = deserializeFromFirestore(d.data()) as GameItem;
              if (gData && gData.id) {
                // If game was deleted on server or marked deleted, purge from Firestore
                if ((serverIds && !serverIds.has(d.id)) || isSampleGame(gData) || isGameDeleted(gData)) {
                  try { deleteDoc(doc(db, 'games', d.id)); } catch (e) {}
                  return;
                }
                const existing = existingMap.get(gData.id);
                if (!existing) {
                  existingMap.set(gData.id, gData);
                } else {
                  const fsTime = gData.updatedAt || gData.createdAt || 0;
                  const serverTime = existing.updatedAt || existing.createdAt || 0;
                  const isDraftResolved = (existing.isDraft === false || gData.isDraft === false) ? false : (fsTime >= serverTime ? (gData.isDraft ?? existing.isDraft) : (existing.isDraft ?? gData.isDraft));
                  if (fsTime >= serverTime) {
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
        } catch (e) {}

        if (cloudGamesList.length > 0 && isMounted) {
          setGames(prevGames => {
            const merged = mergeCloudGamesWithLocal(cloudGamesList, prevGames);
            try {
              localStorage.setItem('gamecraft_games', JSON.stringify(merged));
            } catch (e) {}
            return merged;
          });
        }

        // 2. Fetch subscribers from Server API (always fast and available)
        try {
          const resSubs = await fetch('/api/subscribers');
          if (resSubs.ok && isMounted) {
            const dataSubs = await resSubs.json();
            if (dataSubs && Array.isArray(dataSubs.subscribers) && dataSubs.subscribers.length > 0) {
              setAllSubscribers(prev => {
                const subMap = new Map<string, any>();
                prev.forEach(s => { if (s && s.email) subMap.set(s.email.trim().toLowerCase(), s); });
                dataSubs.subscribers.forEach((s: any) => {
                  if (s && s.email) {
                    const key = s.email.trim().toLowerCase();
                    const existing = subMap.get(key);
                    if (!existing) subMap.set(key, s);
                    else subMap.set(key, { ...existing, ...s });
                  }
                });
                return Array.from(subMap.values());
              });
            }
          }
        } catch (e) {}

        // 3. Fetch scores from Server API (fast and persists guest + subscriber plays)
        try {
          const resScores = await fetch('/api/scores');
          if (resScores.ok && isMounted) {
            const dataScores = await resScores.json();
            if (dataScores && Array.isArray(dataScores.scores) && dataScores.scores.length > 0) {
              setScores(prev => {
                const scoreMap = new Map<string, PlayerScore>();
                prev.forEach(s => { if (s && s.id) scoreMap.set(s.id, s); });
                dataScores.scores.forEach((s: PlayerScore) => {
                  if (s && s.id) scoreMap.set(s.id, s);
                });
                const mergedScores = Array.from(scoreMap.values());
                mergedScores.sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0));
                try {
                  localStorage.setItem('gamecraft_scores', JSON.stringify(mergedScores));
                } catch (e) {}
                return mergedScores;
              });
            }
          }
        } catch (e) {}

        // Only fetch plays and subscribers from Firestore if Admin AND Authenticated (prevents permission errors)
        const isAdmin = currentUserEmail && isAdminEmail(currentUserEmail);
        if (isAdmin && isFirebaseAuthed) {
          // 4. Fetch scores (plays) from Firestore
          const playsSnap = await getDocs(collection(db, 'plays'));
          if (!playsSnap.empty && isMounted) {
            const cloudScores = playsSnap.docs.map(d => d.data() as PlayerScore);
            cloudScores.sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0));
            setScores(cloudScores);
            try {
              localStorage.setItem('gamecraft_scores', JSON.stringify(cloudScores));
            } catch (e) {}
          }

          // 5. Fetch subscribers from Firestore
          const subSnap = await getDocs(collection(db, 'subscribers'));
          if (!subSnap.empty && isMounted) {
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
                  if (!existing) subMap.set(key, s);
                  else subMap.set(key, { ...existing, ...s });
                }
              });
              const merged = Array.from(subMap.values());
              try { localStorage.setItem('gamecraft_subscribers', JSON.stringify(merged)); } catch (e) {}
              return merged;
            });
          }
        }
      } catch (e) {
        console.warn("Error loading cloud data on startup:", e);
      }
    };

    loadCloudData();

    return () => { isMounted = false; };
  }, [isFirebaseAuthed, currentUserEmail]);

  const broadcastGameChange = useCallback((payload: any) => {
    try {
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        const ch = new BroadcastChannel('sticky_games_sync');
        ch.postMessage(payload);
        ch.close();
      }
    } catch (e) {}
  }, []);

  // REAL-TIME AUTOMATIC SYNCHRONIZATION: Polls server every 3.5s and listens to cross-tab & Firestore events
  useEffect(() => {
    let isCancelled = false;

    // 1. Cross-tab real-time sync via BroadcastChannel
    let channel: BroadcastChannel | null = null;
    try {
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        channel = new BroadcastChannel('sticky_games_sync');
        channel.onmessage = (event) => {
          const data = event.data;
          if (!data || !data.type) return;

          if (data.type === 'GAME_DELETED' && data.gameId) {
            const targetId = data.gameId;
            const targetShort = data.deletedShortCode || targetId.replace('game-', '');
            addDeletedGameId(targetId);
            setGames(prev => prev.filter(g => g.id !== targetId && g.shortCode !== targetShort && g.id !== `game-${targetShort}`));
            setPlayingGame(curr => (curr && (curr.id === targetId || curr.shortCode === targetShort)) ? null : curr);
          } else if ((data.type === 'GAME_SAVED' || data.type === 'GAME_UPDATED') && data.game) {
            const gameItem = data.game as GameItem;
            if (isGameDeleted(gameItem)) return;
            setGames(prev => {
              const idx = prev.findIndex(g => g.id === gameItem.id);
              let updated: GameItem[];
              if (idx >= 0) {
                updated = [...prev];
                updated[idx] = gameItem;
              } else {
                updated = [gameItem, ...prev];
              }
              const sorted = updated.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
              try { localStorage.setItem('gamecraft_games', JSON.stringify(sorted)); } catch (e) {}
              return sorted;
            });
            setPlayingGame(curr => curr && curr.id === gameItem.id ? gameItem : curr);
          }
        };
      }
    } catch (e) {}

    // 2. Periodic background poll to server /api/games (every 3.5 seconds)
    const autoSyncWithServer = async () => {
      try {
        const res = await fetch('/api/games?t=' + Date.now());
        if (!res.ok) return;
        const result = await res.json();
        if (isCancelled || !result.success || !Array.isArray(result.games)) return;

        // Sync server deleted game IDs
        if (Array.isArray(result.deletedGameIds) && result.deletedGameIds.length > 0) {
          syncDeletedGameIds(result.deletedGameIds);
        }

        setGames(prevGames => {
          const merged = mergeCloudGamesWithLocal(result.games, prevGames);
          
          // Check for differences
          const isDifferent = merged.length !== prevGames.length || 
            merged.some((g, i) => {
              const prev = prevGames[i];
              if (!prev) return true;
              return g.id !== prev.id || 
                     g.updatedAt !== prev.updatedAt || 
                     g.isDraft !== prev.isDraft || 
                     g.accessType !== prev.accessType ||
                     g.title !== prev.title;
            });

          if (isDifferent) {
            try {
              localStorage.setItem('gamecraft_games', JSON.stringify(merged));
            } catch (e) {}
            return merged;
          }
          return prevGames;
        });
      } catch (e) {}
    };

    const interval = setInterval(autoSyncWithServer, 3500);
    const handleFocus = () => autoSyncWithServer();
    window.addEventListener('focus', handleFocus);
    window.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') autoSyncWithServer();
    });

    // 3. Firestore Real-Time onSnapshot listener (when Firebase is available)
    let unsubscribeFirestore: (() => void) | null = null;
    try {
      unsubscribeFirestore = onSnapshot(collection(db, 'games'), (snapshot) => {
        if (isCancelled || snapshot.empty) return;
        const fsGames: GameItem[] = [];
        snapshot.docs.forEach(docSnap => {
          const g = deserializeFromFirestore(docSnap.data()) as GameItem;
          if (g && g.id && !isSampleGame(g) && !isGameDeleted(g)) {
            fsGames.push(g);
          }
        });
        if (fsGames.length > 0) {
          setGames(prevGames => {
            const merged = mergeCloudGamesWithLocal(fsGames, prevGames);
            try { localStorage.setItem('gamecraft_games', JSON.stringify(merged)); } catch (e) {}
            return merged;
          });
        }
      }, () => {});
    } catch (e) {}

    return () => {
      isCancelled = true;
      clearInterval(interval);
      channel?.close();
      if (unsubscribeFirestore) unsubscribeFirestore();
      window.removeEventListener('focus', handleFocus);
    };
  }, [mergeCloudGamesWithLocal]);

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
        'karinecrea@gmail.com': 'admin'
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

      // 1. Handle Shortened Image URL
      if (hash.startsWith('#i=') || hash.startsWith('#img=') || hash.startsWith('#i_') || search.includes('i=')) {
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
      const urlCode = extractGameCodeFromUrl();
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

    // Cross-tab broadcast
    broadcastGameChange({ type: 'GAME_SAVED', game: gameWithTimestamp });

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

    if (playingGame && (playingGame.id === gameId || playingGame.shortCode === deletedShortCode || playingGame.id === `game-${deletedShortCode}`)) {
      setPlayingGame(null);
      window.location.hash = '';
    }

    setScores(prev => {
      const updated = prev.filter(s => s.gameId !== gameId && s.gameId !== deletedShortCode && s.gameId !== `game-${deletedShortCode}`);
      try {
        localStorage.setItem('gamecraft_scores', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });

    // Cross-tab broadcast
    broadcastGameChange({ type: 'GAME_DELETED', gameId, deletedShortCode });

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

    broadcastGameChange({ type: 'GAME_UPDATED', game: updatedGame });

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

    broadcastGameChange({ type: 'GAME_UPDATED', game: updatedGame });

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

    broadcastGameChange({ type: 'GAME_UPDATED', game: updatedGame });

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
    const isSub = isUserSubscriber(currentUserEmail) || Boolean(currentUserEmail);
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
          setCurrentUserEmail(email);
          setLoginSuccessToast(`✨ Bienvenue, ${firstName || email.split('@')[0]} ! Ravie de vous revoir au Salon des Jeux.`);
          setTimeout(() => setLoginSuccessToast(null), 5000);
          if (firstName) {
            setUserFirstName(firstName);
            localStorage.setItem('gazette_user_first_name', firstName);
          }
          unlockGameForUser(email, playingGame.id);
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
          setCurrentUserEmail(email);
          setLoginSuccessToast(`✨ Bienvenue, ${firstName || email.split('@')[0]} ! Ravie de vous revoir au Salon des Jeux Sticky & Kawaii.`);
          setTimeout(() => setLoginSuccessToast(null), 5000);
          const cleanEmail = email.trim().toLowerCase();
          if (firstName) {
            setUserFirstName(firstName);
            localStorage.setItem(`gazette_user_first_name_${cleanEmail}`, firstName);
          }
          
          // Sauvegarde immédiate dans le serveur et Firestore sous la collection 'subscribers' pour que l'admin le voie
          const dataToSave: any = {
            email: cleanEmail,
            role: 'subscriber',
            isSubscriber: true,
            lastActive: Date.now()
          };
          if (firstName) {
            dataToSave.firstName = firstName;
          }

          // Always push to Server API immediately
          fetch('/api/subscribers', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ subscriber: dataToSave })
          }).catch(() => {});
          
          // Only sync to cloud if authenticated with Firebase
          if (isFirebaseAuthed) {
            setDoc(doc(db, 'subscribers', cleanEmail), dataToSave, { merge: true })
              .then(() => {
                // Update allSubscribers list locally
                setAllSubscribers(prev => {
                  if (prev.some(s => s.email === cleanEmail)) {
                    return prev.map(s => s.email === cleanEmail ? { ...s, lastActive: Date.now(), ...(firstName ? { firstName } : {}) } : s);
                  }
                  return [...prev, { email: cleanEmail, role: 'subscriber', isSubscriber: true, lastActive: Date.now(), unlockedGameIds: [], ...(firstName ? { firstName } : {}) }];
                });
              })
              .catch((err) => {
                if (err.code === 'permission-denied') {
                   // Silent if just permission denied, we still have local state
                } else {
                  console.error("Error saving subscriber to Firestore:", err);
                }
              });
          } else {
            // Local update
            setAllSubscribers(prev => {
              if (prev.some(s => s.email === cleanEmail)) {
                return prev.map(s => s.email === cleanEmail ? { ...s, lastActive: Date.now(), ...(firstName ? { firstName } : {}) } : s);
              }
              return [...prev, { email: cleanEmail, role: 'subscriber', isSubscriber: true, lastActive: Date.now(), unlockedGameIds: [], ...(firstName ? { firstName } : {}) }];
            });
          }
        }}
        onPlayGame={(game) => {
          setPlayingGame(game);
          window.location.hash = `#g=${game.shortCode || game.id.replace('game-', '')}`;
        }}
        onPlayCode={(code) => {
          const resolved = resolveGameSynchronously(code, '', games);
          if (resolved) {
            setPlayingGame(resolved);
            window.location.hash = `#g=${code}`;
          }
        }}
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
                          <span>⚔️ Membres, Abonnés & Visiteurs</span>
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
                                      <span className="text-amber-600 font-extrabold flex items-center gap-0.5">👑 Abonné Actif</span>
                                    ) : (
                                      <span className="text-[#E11D48]">⚔️ Membre</span>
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
        />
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
