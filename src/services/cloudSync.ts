import { db, collection, doc, setDoc, getDocs } from '../firebase';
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
 * Performs a complete manual or scheduled Cloud Sync with Firestore.
 * - Pushes all local games & scores to Firestore
 * - Pulls all cloud games & scores from Firestore
 * - Merges data safely keeping newest updates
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

  // 1. PUSH all current local games to Firestore
  for (const game of currentGames) {
    try {
      await setDoc(doc(db, 'games', game.id), game, { merge: true });
    } catch (e) {
      console.warn(`Error uploading game ${game.id} to cloud:`, e);
    }
  }

  // 2. PUSH all current local scores to Firestore
  for (const score of currentScores) {
    try {
      await setDoc(doc(db, 'plays', score.id), score, { merge: true });
    } catch (e) {
      console.warn(`Error uploading score ${score.id} to cloud:`, e);
    }
  }

  // 3. PULL games from Firestore
  let mergedGames = [...currentGames];
  try {
    const gamesSnap = await getDocs(collection(db, 'games'));
    if (!gamesSnap.empty) {
      const cloudGames = gamesSnap.docs.map(d => d.data() as GameItem);
      for (const cGame of cloudGames) {
        const idx = mergedGames.findIndex(g => g.id === cGame.id || (cGame.shortCode && g.shortCode === cGame.shortCode));
        if (idx >= 0) {
          const localGame = mergedGames[idx];
          const localTime = localGame.updatedAt || localGame.createdAt || 0;
          const cloudTime = cGame.updatedAt || cGame.createdAt || 0;
          if (cloudTime >= localTime) {
            mergedGames[idx] = cGame;
          }
        } else {
          mergedGames.unshift(cGame);
        }
      }
    }
  } catch (e) {
    console.warn("Error pulling games from Firestore:", e);
  }

  // 4. PULL scores from Firestore
  let mergedScores = [...currentScores];
  try {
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
    console.warn("Error pulling scores from Firestore:", e);
  }

  // 5. Store merged data in LocalStorage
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
      cloudGames = gamesSnap.docs.map(d => d.data() as GameItem);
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
          if (!existingIds.has(sg.id)) {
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
