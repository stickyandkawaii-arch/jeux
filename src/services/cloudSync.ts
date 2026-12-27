import { db, collection, doc, setDoc, deleteDoc, getDocs, query, limit, deserializeFromFirestore } from '../firebase';
import { GameItem, PlayerScore } from '../types';
import { DEFAULT_GAMES } from '../data/defaultGames';
import { deepCompressEmbeddedImages } from '../utils/imageUpload';
import { dedupeGameList } from '../utils/gameImportDedupe';

export const LAST_SYNC_KEY = 'gamecraft_last_cloud_sync';
export const LAST_SYNC_SLOT_KEY = 'gamecraft_last_sync_slot';

/**
 * Returns the timestamp of the last cloud sync, or null if never synced.
 */
export function getLastSyncTime(): number | null {
  try {
    const raw = localStorage.getItem(LAST_SYNC_KEY);
    if (!raw) return null;
    const num = parseInt(raw, 10);
    return isNaN(num) ? null : num;
  } catch (e) {
    return null;
  }
}

/**
 * Formats the last sync time nicely in French.
 */
export function formatLastSyncTime(timestamp: number | null): string {
  if (!timestamp) return 'Jamais synchronisé';
  const date = new Date(timestamp);
  const now = new Date();
  
  const isToday = date.toDateString() === now.toDateString();
  const timeStr = date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  
  if (isToday) {
    return `Aujourd'hui à ${timeStr}`;
  }
  
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) {
    return `Hier à ${timeStr}`;
  }

  return `${date.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })} à ${timeStr}`;
}

const BUILTIN_DELETED_GAME_IDS = [
  'game-valbrume01',
  'valbru',
  'valbrume01',
  'game-phrase01',
  'code01',
  'phrase01',
  'game-maze01',
  'laby01',
  'maze01'
];

export const DELETED_GAMES_STORAGE_KEY = 'gamecraft_deleted_game_ids';

export function getDeletedGameIds(): string[] {
  try {
    const raw = localStorage.getItem(DELETED_GAMES_STORAGE_KEY);
    const set = new Set<string>(BUILTIN_DELETED_GAME_IDS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        parsed.forEach(s => set.add(String(s).toLowerCase().trim()));
      }
    }
    return Array.from(set);
  } catch (e) {
    return [...BUILTIN_DELETED_GAME_IDS];
  }
}

export function addDeletedGameId(id: string) {
  try {
    const ids = getDeletedGameIds();
    const cleanId = String(id || '').trim().toLowerCase();
    const shortCode = cleanId.replace(/^game-/, '');
    const set = new Set([...ids, cleanId, shortCode, `game-${shortCode}`]);
    localStorage.setItem(DELETED_GAMES_STORAGE_KEY, JSON.stringify(Array.from(set)));
  } catch (e) {}
}

export function isGameDeleted(g: any): boolean {
  if (!g) return false;
  const deletedIds = getDeletedGameIds();
  if (deletedIds.length === 0) return false;
  const id = String(g.id || '').toLowerCase().trim();
  const shortCode = String(g.shortCode || '').toLowerCase().trim();
  const rawId = id.replace(/^game-/, '');
  return (
    (Boolean(id) && deletedIds.includes(id)) ||
    (Boolean(shortCode) && deletedIds.includes(shortCode)) ||
    (Boolean(rawId) && deletedIds.includes(rawId)) ||
    (Boolean(rawId) && deletedIds.includes(`game-${rawId}`))
  );
}

export function syncDeletedGameIds(serverDeletedIds: string[]) {
  if (!Array.isArray(serverDeletedIds)) return;
  try {
    const cleanList = serverDeletedIds.map(s => String(s).toLowerCase().trim());
    const merged = new Set([...BUILTIN_DELETED_GAME_IDS, ...cleanList]);
    localStorage.setItem(DELETED_GAMES_STORAGE_KEY, JSON.stringify(Array.from(merged)));
  } catch (e) {}
}

export function unmarkDeletedGameId(id?: string, shortCodeOverride?: string) {
  try {
    const toRemove = new Set<string>();
    const addVariants = (val?: string) => {
      const clean = String(val || '').trim().toLowerCase();
      if (!clean) return;
      const raw = clean.replace(/^game-/, '');
      toRemove.add(clean);
      if (raw) {
        toRemove.add(raw);
        toRemove.add(`game-${raw}`);
      }
    };
    addVariants(id);
    addVariants(shortCodeOverride);
    if (toRemove.size === 0) return;

    const existing = getDeletedGameIds();
    const filtered = existing.filter(x => !toRemove.has(x));
    localStorage.setItem(DELETED_GAMES_STORAGE_KEY, JSON.stringify(filtered));
  } catch (e) {}
}

export const isSampleGame = (g: any): boolean => {
  if (!g) return false;
  // Never treat adventure-only games as legacy samples unless explicitly deleted by exact ID
  if (g.visibility === 'adventure_only') {
    return isGameDeleted(g);
  }
  if (isGameDeleted(g)) return true;
  const id = String(g.id || '').toLowerCase().trim();
  const shortCode = String(g.shortCode || '').toLowerCase().trim();

  // Keep Gazette 178868 and Mots mêlés 344015 safe unless explicitly deleted
  if (id === 'game-178868' || shortCode === '178868') return false;
  if (id === 'game-344015' || shortCode === '344015') return false;

  // Exact match only for true legacy sample placeholders (never broad substring matches like 'valbrume')
  if (id === 'sample' || id.startsWith('sample-')) return true;
  if (shortCode === 'sample') return true;

  return false;
};

// Helper for timeout
function withTimeout<T>(promise: Promise<T>, ms: number, fallbackValue: T): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallbackValue), ms))
  ]);
}

/**
 * Performs a complete Cloud Backup & Sync:
 * 1. Bulk saves to Server `/api/backup/save` (instant & reliable)
 * 2. Parallel syncs to Firestore (with safe timeouts)
 * 3. Persists to LocalStorage
 */
export async function performCloudSync(
  currentGames: GameItem[],
  currentScores: PlayerScore[],
  currentSubscribers: any[] = []
): Promise<{
  games: GameItem[];
  scores: PlayerScore[];
  subscribers: any[];
  syncedGamesCount: number;
  syncedScoresCount: number;
  syncedSubscribersCount: number;
  timestamp: number;
}> {
  const now = Date.now();
  const cleanGames = currentGames
    .filter(g => !isSampleGame(g) && !isGameDeleted(g))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const cleanScores = currentScores || [];
  const cleanSubscribers = currentSubscribers || [];

  // 1. Instant bulk save to server
  try {
    await fetch('/api/backup/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ games: cleanGames, scores: cleanScores, subscribers: cleanSubscribers })
    });
  } catch (e) {
    console.warn("Server backup save error:", e);
  }

  // 2. Parallel Firestore Push (with automatic image slimming and no redundant full-collection scan)
  try {
    const firestoreSyncPromise = (async () => {
      // Compress any heavy embedded images before pushing to Firestore
      const slimGames: GameItem[] = [];
      for (const game of cleanGames) {
        const res = await deepCompressEmbeddedImages(game, { maxDimension: 800, quality: 0.72 }).catch(() => ({
          data: game,
          changed: false,
          savedBytes: 0,
          compressedCount: 0,
        }));
        slimGames.push(res.data);
      }

      // Push clean games
      await Promise.allSettled(
        slimGames.map(game => setDoc(doc(db, 'games', game.id), game))
      );

      // Push scores (bounded)
      await Promise.allSettled(
        cleanScores.slice(0, 250).map(score => setDoc(doc(db, 'plays', score.id), score, { merge: true }))
      );

      // Push subscribers (bounded)
      await Promise.allSettled(
        cleanSubscribers.filter(s => s && s.email).slice(0, 250).map(sub => setDoc(doc(db, 'subscribers', sub.email.trim().toLowerCase()), sub, { merge: true }))
      );

      return slimGames;
    })();

    await withTimeout(firestoreSyncPromise, 5000, cleanGames);
  } catch (e) {
    console.warn("Firestore sync warning (fallback to server active):", e);
  }

  // 3. Store current data in LocalStorage
  try {
    localStorage.setItem('gamecraft_games', JSON.stringify(cleanGames));
    localStorage.setItem('gamecraft_scores', JSON.stringify(cleanScores));
    localStorage.setItem('gamecraft_subscribers', JSON.stringify(cleanSubscribers));
    localStorage.setItem(LAST_SYNC_KEY, now.toString());
  } catch (e) {
    console.warn("Could not save to localStorage after sync:", e);
  }

  return {
    games: cleanGames,
    scores: cleanScores,
    subscribers: cleanSubscribers,
    syncedGamesCount: cleanGames.length,
    syncedScoresCount: cleanScores.length,
    syncedSubscribersCount: cleanSubscribers.length,
    timestamp: now
  };
}

/**
 * Restores all games, scores, and subscribers directly from Server Backup & Firestore.
 */
export async function restoreFromCloud(): Promise<{
  games: GameItem[];
  scores: PlayerScore[];
  subscribers: any[];
  timestamp: number;
}> {
  const now = Date.now();
  let cloudGames: GameItem[] = [];
  let cloudScores: PlayerScore[] = [];
  let cloudSubscribers: any[] = [];
  let hasServerGames = false;

  // 1. Fetch from Server API
  try {
    const [resGames, resSubs] = await Promise.all([
      fetch('/api/games').catch(() => null),
      fetch('/api/subscribers').catch(() => null)
    ]);

    if (resGames && resGames.ok) {
      const data = await resGames.json();
      if (data && data.games && Array.isArray(data.games)) {
        cloudGames = data.games.filter((g: GameItem) => !isSampleGame(g) && !isGameDeleted(g));
        hasServerGames = true;
      }
    }

    if (resSubs && resSubs.ok) {
      const subData = await resSubs.json();
      if (subData && subData.subscribers && Array.isArray(subData.subscribers)) {
        cloudSubscribers = subData.subscribers;
      }
    }
  } catch (e) {
    console.warn("Server restore fetch error:", e);
  }

  // 2. Fetch from Firestore (with timeout)
  try {
    const firestoreFetchPromise = (async () => {
      const gamesSnap = await getDocs(query(collection(db, 'games'), limit(250)));
      if (!gamesSnap.empty) {
        const gameMap = new Map<string, GameItem>();
        cloudGames.forEach(g => { if (g && g.id) gameMap.set(g.id, g); });

        for (const d of gamesSnap.docs) {
          const gData = deserializeFromFirestore(d.data()) as GameItem;
          if (!gData || !gData.id) continue;
          // Union Firestore + Server games; never delete Firestore games merely because they are absent from /api/games
          if (isGameDeleted(gData)) {
            continue;
          }
          if (!d.id.startsWith('sample-') && d.id !== 'sample' && !isSampleGame(gData)) {
            const existing = gameMap.get(gData.id);
            if (!existing) {
              gameMap.set(gData.id, gData);
            } else {
              const fsTime = gData.updatedAt || gData.createdAt || 0;
              const serverTime = existing.updatedAt || existing.createdAt || 0;
              const isDraftResolved = fsTime > serverTime
                ? (gData.isDraft !== undefined ? gData.isDraft : existing.isDraft)
                : (existing.isDraft !== undefined ? existing.isDraft : gData.isDraft);
              if (fsTime >= serverTime) {
                gameMap.set(gData.id, {
                  ...existing,
                  ...gData,
                  isDraft: isDraftResolved
                });
              } else {
                gameMap.set(gData.id, {
                  ...gData,
                  ...existing,
                  isDraft: isDraftResolved
                });
              }
            }
          }
        }
        cloudGames = Array.from(gameMap.values()).filter(g => !isGameDeleted(g)).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      }

      const playsSnap = await getDocs(query(collection(db, 'plays'), limit(250)));
      if (!playsSnap.empty) {
        cloudScores = playsSnap.docs.map(d => d.data() as PlayerScore);
      }

      const subSnap = await getDocs(query(collection(db, 'subscribers'), limit(250)));
      if (!subSnap.empty) {
        const subMap = new Map<string, any>();
        cloudSubscribers.forEach(s => {
          if (s && s.email) subMap.set(s.email.trim().toLowerCase(), s);
        });

        for (const d of subSnap.docs) {
          const sData = { email: d.id, ...d.data() } as any;
          const key = (sData.email || d.id).trim().toLowerCase();
          const existing = subMap.get(key);
          if (!existing) {
            subMap.set(key, sData);
          } else {
            subMap.set(key, { ...existing, ...sData });
          }
        }
        cloudSubscribers = Array.from(subMap.values());
      }
    })();

    await withTimeout(firestoreFetchPromise, 3500, null);
  } catch (e) {
    console.warn("Firestore restore fetch warning:", e);
  }

  // Merge with any cached subscribers in localStorage if any exist
  try {
    const cached = localStorage.getItem('gamecraft_subscribers');
    if (cached) {
      const localSubs = JSON.parse(cached);
      if (Array.isArray(localSubs)) {
        const subMap = new Map<string, any>();
        cloudSubscribers.forEach(s => {
          if (s && s.email) subMap.set(s.email.trim().toLowerCase(), s);
        });
        localSubs.forEach(s => {
          if (s && s.email) {
            const key = s.email.trim().toLowerCase();
            if (!subMap.has(key)) {
              subMap.set(key, s);
            }
          }
        });
        cloudSubscribers = Array.from(subMap.values());
      }
    }
  } catch (e) {}

  // Only if no games exist at all, add non-deleted default games
  if (cloudGames.length === 0) {
    for (const def of DEFAULT_GAMES) {
      if (!isSampleGame(def) && !isGameDeleted(def)) {
        cloudGames.push(def);
      }
    }
  }

  // 3. Save to LocalStorage
  if (cloudGames.length > 0) {
    try {
      localStorage.setItem('gamecraft_games', JSON.stringify(cloudGames));
    } catch (e) {}
  }
  if (cloudScores.length > 0) {
    try {
      localStorage.setItem('gamecraft_scores', JSON.stringify(cloudScores));
    } catch (e) {}
  }
  if (cloudSubscribers.length > 0) {
    try {
      localStorage.setItem('gamecraft_subscribers', JSON.stringify(cloudSubscribers));
    } catch (e) {}
  }
  try {
    localStorage.setItem(LAST_SYNC_KEY, now.toString());
  } catch (e) {}

  return {
    games: cloudGames,
    scores: cloudScores,
    subscribers: cloudSubscribers,
    timestamp: now
  };
}

/**
 * Exports all games, scores and settings as a downloadable .json file for Admin backup
 */
export function exportToJsonBackup(games: GameItem[], scores: PlayerScore[], subscribers: any[] = []) {
  const cleanGames = games.filter(g => !isSampleGame(g));
  const cleanScores = scores || [];
  const cleanSubscribers = subscribers || [];
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10);
  const timeStr = `${String(now.getHours()).padStart(2, '0')}h${String(now.getMinutes()).padStart(2, '0')}`;

  const backupData = {
    version: 2,
    appName: "Sticky & Kawaii - Gazette & Jeux",
    exportedAt: now.getTime(),
    exportedDate: now.toISOString(),
    totalGames: cleanGames.length,
    totalScores: cleanScores.length,
    totalSubscribers: cleanSubscribers.length,
    games: cleanGames,
    scores: cleanScores,
    subscribers: cleanSubscribers
  };

  const jsonString = JSON.stringify(backupData, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `sauvegarde_sticky_kawaii_${dateStr}_${timeStr}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Imports a JSON file, validates its structure, uploads to server, and merges with local state
 */
export async function importFromJsonFile(file: File): Promise<{
  success: boolean;
  games: GameItem[];
  scores: PlayerScore[];
  subscribers: any[];
  gamesCount: number;
  scoresCount: number;
  subscribersCount: number;
  duplicatesRemoved: number;
}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = async (event) => {
      try {
        const text = event.target?.result as string;
        if (!text) {
          throw new Error("Le fichier est vide.");
        }

        const parsed = JSON.parse(text);
        let importedGames: GameItem[] = [];
        let importedScores: PlayerScore[] = [];
        let importedSubscribers: any[] = [];

        if (Array.isArray(parsed)) {
          importedGames = parsed;
        } else if (typeof parsed === 'object' && parsed !== null) {
          importedGames = Array.isArray(parsed.games) ? parsed.games : [];
          importedScores = Array.isArray(parsed.scores) ? parsed.scores : [];
          importedSubscribers = Array.isArray(parsed.subscribers) ? parsed.subscribers : [];
        }

        const validRawGames = importedGames.filter(g => g && g.title && !isSampleGame(g));
        const { deduped: cleanGames, duplicateCount: duplicatesRemoved } = dedupeGameList(
          validRawGames.map((g, idx) => {
            if (g.id && typeof g.id === 'string' && g.id.trim()) return g;
            const cleanCode = (g.shortCode && String(g.shortCode).trim()) || `${Date.now().toString(36)}-${idx}`;
            return { ...g, id: `game-${cleanCode}`, shortCode: g.shortCode || cleanCode };
          })
        );
        if (cleanGames.length === 0 && importedScores.length === 0 && importedSubscribers.length === 0) {
          throw new Error("Aucun jeu, score ou abonné valide trouvé dans ce fichier JSON.");
        }

        // Send to server
        const res = await fetch('/api/backup/import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ data: { games: cleanGames, scores: importedScores, subscribers: importedSubscribers } })
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || "Erreur serveur lors de l'importation.");
        }

        const now = Date.now();
        if (cleanGames.length > 0) {
          localStorage.setItem('gamecraft_games', JSON.stringify(cleanGames));
        }
        if (importedScores.length > 0) {
          localStorage.setItem('gamecraft_scores', JSON.stringify(importedScores));
        }
        if (importedSubscribers.length > 0) {
          localStorage.setItem('gamecraft_subscribers', JSON.stringify(importedSubscribers));
        }
        localStorage.setItem(LAST_SYNC_KEY, now.toString());

        // Also push to Firestore in background
        Promise.allSettled([
          ...cleanGames.filter(g => g && g.id).map(g => setDoc(doc(db, 'games', g.id), g)),
          ...importedScores.filter(s => s && s.id).map(s => setDoc(doc(db, 'plays', s.id), s, { merge: true })),
          ...importedSubscribers.filter(s => s && s.email).map(s => setDoc(doc(db, 'subscribers', s.email.trim().toLowerCase()), s, { merge: true }))
        ]).catch(() => {});

        resolve({
          success: true,
          games: cleanGames,
          scores: importedScores,
          subscribers: importedSubscribers,
          gamesCount: cleanGames.length,
          scoresCount: importedScores.length,
          subscribersCount: importedSubscribers.length,
          duplicatesRemoved
        });
      } catch (err: any) {
        reject(err);
      }
    };

    reader.onerror = () => {
      reject(new Error("Erreur de lecture du fichier."));
    };

    reader.readAsText(file);
  });
}

/**
 * Returns the current sync slot identifier (e.g., "2026-09-16_00h" or "2026-09-16_12h").
 * Scheduled sync triggers 2 times a day: at 00:00 (00h) and 12:00 (12h).
 */
export function getCurrentScheduledSlot(date = new Date()): { slotId: string; targetHour: number } {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const h = date.getHours();

  if (h >= 12) {
    return { slotId: `${y}-${m}-${d}_12h`, targetHour: 12 };
  } else {
    return { slotId: `${y}-${m}-${d}_00h`, targetHour: 0 };
  }
}

/**
 * Force Hard Cache Reset:
 * Purges Service Workers, CacheStorage, cleans sample games from LocalStorage, and hard-refreshes.
 */
export async function forceHardCacheReset(): Promise<void> {
  try {
    if (typeof window !== 'undefined') {
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        for (const reg of registrations) {
          await reg.unregister();
        }
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        for (const k of keys) {
          await caches.delete(k);
        }
      }
      localStorage.removeItem('gamecraft_games');
      window.location.reload();
    }
  } catch (e) {
    window.location.reload();
  }
}
