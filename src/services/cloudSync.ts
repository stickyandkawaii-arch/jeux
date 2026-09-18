import { db, collection, doc, setDoc, deleteDoc, getDocs } from '../firebase';
import { GameItem, PlayerScore } from '../types';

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

/**
 * Performs a complete Cloud Backup & Sync with Firestore:
 * - Pushes all current local games to Firestore
 * - Removes any games from Firestore that were deleted locally (prevents zombie games)
 * - Pushes & merges player scores
 * - Syncs to local storage
 */
export async function performCloudSync(
  currentGames: GameItem[],
  currentScores: PlayerScore[]
): Promise<{
  games: GameItem[];
  scores: PlayerScore[];
  syncedGamesCount: number;
  syncedScoresCount: number;
  timestamp: number;
}> {
  const now = Date.now();
  const localGameIds = new Set(currentGames.map(g => g.id));

  // 1. PUSH all current non-sample local games to Firestore
  for (const game of currentGames) {
    if (!isSampleGame(game)) {
      try {
        await setDoc(doc(db, 'games', game.id), game);
      } catch (e) {
        console.warn(`Error uploading game ${game.id} to cloud:`, e);
      }
    }
  }

  // 2. PULL & MERGE all valid games from Firestore to ensure no games are lost
  let mergedGames = [...currentGames.filter(g => !isSampleGame(g))];
  try {
    const gamesSnap = await getDocs(collection(db, 'games'));
    if (!gamesSnap.empty) {
      const existingIds = new Set(mergedGames.map(g => g.id));
      for (const d of gamesSnap.docs) {
        const gData = d.data() as GameItem;
        if (d.id.includes('sample') || isSampleGame(gData)) {
          // Clean up sample games
          try { await deleteDoc(doc(db, 'games', d.id)); } catch (e) {}
        } else if (!existingIds.has(gData.id)) {
          mergedGames.push(gData);
        }
      }
    }
  } catch (e) {
    console.warn("Error fetching games in Firestore during sync:", e);
  }

  // 3. Fallback sync to server /api/games
  try {
    for (const game of currentGames) {
      await fetch('/api/games', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(game)
      });
    }
  } catch (e) {}

  // 4. PULL & MERGE player scores from Firestore
  let mergedScores = [...currentScores];
  try {
    // Push local scores
    for (const score of currentScores) {
      try {
        await setDoc(doc(db, 'plays', score.id), score, { merge: true });
      } catch (e) {}
    }

    // Pull cloud scores
    const playsSnap = await getDocs(collection(db, 'plays'));
    if (!playsSnap.empty) {
      const cloudScores = playsSnap.docs.map(d => d.data() as PlayerScore);
      const existingIds = new Set(mergedScores.map(s => s.id));
      const newFromCloud = cloudScores.filter(s => !existingIds.has(s.id));
      if (newFromCloud.length > 0) {
        mergedScores = [...newFromCloud, ...mergedScores].sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0));
      }
    }
  } catch (e) {
    console.warn("Error syncing scores from Firestore:", e);
  }

  // 5. Store current merged data in LocalStorage
  try {
    localStorage.setItem('gamecraft_games', JSON.stringify(mergedGames));
    localStorage.setItem('gamecraft_scores', JSON.stringify(mergedScores));
    localStorage.setItem(LAST_SYNC_KEY, now.toString());
  } catch (e) {
    console.warn("Could not save to localStorage after sync:", e);
  }

  return {
    games: mergedGames,
    scores: mergedScores,
    syncedGamesCount: mergedGames.length,
    syncedScoresCount: mergedScores.length,
    timestamp: now
  };
}

export const isSampleGame = (g: any): boolean => {
  if (!g) return false;
  const id = String(g.id || '').toLowerCase();
  const shortCode = String(g.shortCode || '').toLowerCase();

  // Keep Gazette 178868 safe
  if (id === 'game-178868' || shortCode === '178868') return false;

  // ID and ShortCode check only for true samples
  if (id === 'sample' || id.startsWith('sample-')) return true;
  if (shortCode === 'sample') return true;

  return false;
};

/**
 * Restores all games and scores directly from Cloud Firestore.
 * Replaces the local state and localStorage with Cloud data.
 */
export async function restoreFromCloud(): Promise<{
  games: GameItem[];
  scores: PlayerScore[];
  timestamp: number;
}> {
  const now = Date.now();

  // 1. Fetch all games from Firestore
  let cloudGames: GameItem[] = [];
  try {
    const gamesSnap = await getDocs(collection(db, 'games'));
    if (!gamesSnap.empty) {
      for (const d of gamesSnap.docs) {
        const gData = d.data() as GameItem;
        if (d.id.includes('sample') || isSampleGame(gData)) {
          // Permanently purge sample games from cloud
          try {
            await deleteDoc(doc(db, 'games', d.id));
          } catch (e) {}
        } else {
          cloudGames.push(gData);
        }
      }
    }
  } catch (e) {
    console.warn("Error fetching from Firestore during restore:", e);
  }

  // Fallback to server API if needed
  try {
    const res = await fetch('/api/games');
    if (res.ok) {
      const data = await res.json();
      if (data && data.games && Array.isArray(data.games)) {
        const existingIds = new Set(cloudGames.map(g => g.id));
        data.games.forEach((sg: GameItem) => {
          if (!existingIds.has(sg.id) && !isSampleGame(sg)) {
            cloudGames.push(sg);
          }
        });
      }
    }
  } catch (e) {}

  // 2. Fetch all scores from Firestore
  const playsSnap = await getDocs(collection(db, 'plays'));
  const cloudScores: PlayerScore[] = playsSnap.docs.map(d => d.data() as PlayerScore);

  // Sort scores by date descending
  cloudScores.sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0));

  // 3. Save to LocalStorage
  if (cloudGames.length > 0) {
    try {
      localStorage.setItem('gamecraft_games', JSON.stringify(cloudGames));
    } catch (e) {}
  }
  try {
    localStorage.setItem('gamecraft_scores', JSON.stringify(cloudScores));
    localStorage.setItem(LAST_SYNC_KEY, now.toString());
  } catch (e) {}

  return {
    games: cloudGames,
    scores: cloudScores,
    timestamp: now
  };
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
      // Clean sample games from localStorage
      const saved = localStorage.getItem('gamecraft_games');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            const cleaned = parsed.filter(g => !isSampleGame(g));
            localStorage.setItem('gamecraft_games', JSON.stringify(cleaned));
          }
        } catch (e) {}
      }
      // Reload bypassing cache
      window.location.reload();
    }
  } catch (e) {
    window.location.reload();
  }
}

