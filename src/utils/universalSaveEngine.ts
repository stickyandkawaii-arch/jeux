import {
  AdventureProgressEntry,
  GameItem,
  GuestMergeCandidateSummary,
  SaveStorageStatus,
  UniversalGameSaveRecord,
} from '../types';
import {
  auth,
  db,
  deleteField,
  deserializeFromFirestore,
  doc,
  getDoc,
  handleFirestoreError,
  OperationType,
  setDoc,
  updateDoc,
} from '../firebase';
import {
  getScopedAdventureStorageKey,
  loadAllAdventureProgress,
  mergeAdventureProgressMaps,
  pushAdventureProgressToFirestore,
  saveAllAdventureProgress,
} from './adventureEngine';

export const UNIVERSAL_SAVE_VERSION = 1;
export const UNIVERSAL_SAVES_LS_KEY = 'sk_universal_saves_v1';
const IDB_NAME = 'sk_universal_saves_db';
const IDB_STORE = 'saves';
const IDB_VERSION = 1;

// Storage status pub/sub so UI can display discreet warning banners if storage fails
let currentStatus: SaveStorageStatus = {
  localError: null,
  cloudError: null,
  lastSavedAt: null,
  lastCloudSyncAt: null,
  pendingSyncCount: 0,
};

const statusListeners = new Set<(status: SaveStorageStatus) => void>();

function emitStatus(patch: Partial<SaveStorageStatus>) {
  currentStatus = { ...currentStatus, ...patch };
  statusListeners.forEach((cb) => {
    try {
      cb(currentStatus);
    } catch {}
  });
}

export function getSaveStorageStatus(): SaveStorageStatus {
  return currentStatus;
}

export function subscribeSaveStorageStatus(
  cb: (status: SaveStorageStatus) => void
): () => void {
  statusListeners.add(cb);
  cb(currentStatus);
  return () => {
    statusListeners.delete(cb);
  };
}

export function normalizeOwnerKey(email?: string | null): string {
  const trimmed = String(email || '').trim().toLowerCase();
  if (!trimmed || !trimmed.includes('@')) return 'guest';
  return trimmed;
}

export function buildSaveId(
  ownerKey: string,
  gameId: string,
  adventureId?: string | null,
  stepId?: string | null
): string {
  const cleanOwner = normalizeOwnerKey(ownerKey);
  const advPart = adventureId ? `::adv:${adventureId}` : '';
  const stepPart = stepId ? `::step:${stepId}` : '';
  return `${cleanOwner}::${gameId}${advPart}${stepPart}`;
}

export function buildFirestoreSaveDocId(
  gameId: string,
  adventureId?: string | null,
  stepId?: string | null
): string {
  const raw = adventureId
    ? `${gameId}__adv_${adventureId}${stepId ? `__step_${stepId}` : ''}`
    : gameId;
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || 'default_save';
}

/**
 * Generates a lightweight structural fingerprint for a game so compatible cosmetic/wording edits
 * preserve saves while breaking incompatible structure changes are gracefully detected.
 */
export function computeGameSchemaFingerprint(game: Pick<GameItem, 'id' | 'gameType' | 'data'>): string {
  const d = game.data || {};
  let sig = `${game.id}|${game.gameType}|`;
  switch (game.gameType) {
    case 'wordsearch':
      sig += `words:${Array.isArray(d.words) ? d.words.length : 0}|shape:${d.shape || 'sq'}|hw:${d.hiddenWord || ''}`;
      break;
    case 'coded_phrase':
    case 'phrase':
      sig += `phrase:${String(d.phrase || '').length}|words:${Array.isArray(d.words) ? d.words.length : 0}`;
      break;
    case 'quiz':
    case 'who_am_i':
      sig += `q:${Array.isArray(d.questions) ? d.questions.length : 0}|hints:${Array.isArray(d.hints) ? d.hints.length : 0}`;
      break;
    case 'association':
      sig += `pairs:${Array.isArray(d.pairs) ? d.pairs.length : 0}`;
      break;
    case 'hidden_objects':
      sig += `items:${Array.isArray(d.items) ? d.items.length : 0}`;
      break;
    case 'slidingpuzzle':
      sig += `size:${d.gridSize || 3}`;
      break;
    case 'logigramme':
      sig += `cats:${Array.isArray(d.categories) ? d.categories.length : 0}`;
      break;
    case 'maze':
    case 'maze_quiz':
      sig += `mode:${d.generationMode || 'random'}|grid:${Array.isArray(d.mazeGrid) ? d.mazeGrid.length : 0}`;
      break;
    default:
      sig += `keys:${Object.keys(d).length}`;
  }
  // Simple deterministic hash
  let h = 5381;
  for (let i = 0; i < sig.length; i++) {
    h = (h * 33) ^ sig.charCodeAt(i);
  }
  return `v1_${(h >>> 0).toString(36)}`;
}

// ---------------------------------------------------------------------------
// IndexedDB Layer (large payloads & offline durability)
// ---------------------------------------------------------------------------

function openSaveIDB(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const dbInst = req.result;
        if (!dbInst.objectStoreNames.contains(IDB_STORE)) {
          const store = dbInst.createObjectStore(IDB_STORE, { keyPath: 'id' });
          store.createIndex('ownerKey', 'ownerKey', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeToIDB(record: UniversalGameSaveRecord): Promise<void> {
  const idb = await openSaveIDB();
  if (!idb) return;
  return new Promise((resolve) => {
    try {
      const tx = idb.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function deleteFromIDB(saveId: string): Promise<void> {
  const idb = await openSaveIDB();
  if (!idb) return;
  return new Promise((resolve) => {
    try {
      const tx = idb.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(saveId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function readAllSavesFromIDB(ownerKey?: string): Promise<UniversalGameSaveRecord[]> {
  const idb = await openSaveIDB();
  if (!idb) return [];
  return new Promise((resolve) => {
    try {
      const tx = idb.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = ownerKey ? store.index('ownerKey').getAll(ownerKey) : store.getAll();
      req.onsuccess = () => {
        const res = Array.isArray(req.result) ? req.result : [];
        resolve(res);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

// ---------------------------------------------------------------------------
// Synchronous LocalStorage Layer
// ---------------------------------------------------------------------------

function readRawLocalSavesMap(): Record<string, UniversalGameSaveRecord> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(UNIVERSAL_SAVES_LS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') return parsed;
  } catch (err: any) {
    emitStatus({
      localError: "Impossible de lire les sauvegardes locales sur cet appareil.",
    });
  }
  return {};
}

function writeRawLocalSavesMap(map: Record<string, UniversalGameSaveRecord>): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(UNIVERSAL_SAVES_LS_KEY, JSON.stringify(map));
    if (currentStatus.localError) {
      emitStatus({ localError: null });
    }
    return true;
  } catch (err: any) {
    // Attempt cleanup of very old *completed* saves only if storage quota exceeded (never delete unfinished!)
    try {
      const entries = Object.entries(map);
      const completedOld = entries
        .filter(([, rec]) => rec.completed)
        .sort((a, b) => (a[1].savedAt || 0) - (b[1].savedAt || 0));
      if (completedOld.length > 0) {
        const trimmed = { ...map };
        for (let i = 0; i < Math.ceil(completedOld.length / 2); i++) {
          delete trimmed[completedOld[i][0]];
        }
        window.localStorage.setItem(UNIVERSAL_SAVES_LS_KEY, JSON.stringify(trimmed));
        emitStatus({ localError: null });
        return true;
      }
    } catch {}
    emitStatus({
      localError:
        "Espace de stockage local saturé. Ta partie reste en mémoire dans IndexedDB si disponible, ou connecte-toi pour la sauvegarder dans le cloud.",
    });
    return false;
  }
}

export function loadAllLocalSavesForOwner(ownerKey: string): UniversalGameSaveRecord[] {
  const cleanOwner = normalizeOwnerKey(ownerKey);
  const map = readRawLocalSavesMap();
  return Object.values(map).filter((rec) => rec && rec.ownerKey === cleanOwner);
}

export function getLocalGameSave(
  ownerKey: string,
  gameId: string,
  adventureId?: string | null,
  stepId?: string | null
): UniversalGameSaveRecord | null {
  const cleanOwner = normalizeOwnerKey(ownerKey);
  const map = readRawLocalSavesMap();
  const exactId = buildSaveId(cleanOwner, gameId, adventureId, stepId);
  if (map[exactId]) return map[exactId];

  // Legacy migration fallback for Maze & Logigramme (only if reading for guest or active user has no save yet)
  if (!adventureId && typeof window !== 'undefined') {
    const migrated = tryMigrateLegacyPlayerSave(cleanOwner, gameId);
    if (migrated) return migrated;
  }
  return null;
}

export async function getGameSaveWithIDBFallback(
  ownerKey: string,
  gameId: string,
  adventureId?: string | null,
  stepId?: string | null
): Promise<UniversalGameSaveRecord | null> {
  const syncRec = getLocalGameSave(ownerKey, gameId, adventureId, stepId);
  const idbList = await readAllSavesFromIDB(normalizeOwnerKey(ownerKey));
  const exactId = buildSaveId(ownerKey, gameId, adventureId, stepId);
  const idbRec = idbList.find((r) => r.id === exactId) || null;
  if (!syncRec) return idbRec;
  if (!idbRec) return syncRec;
  return compareSaveAdvancement(idbRec, syncRec) > 0 ? idbRec : syncRec;
}

function tryMigrateLegacyPlayerSave(
  ownerKey: string,
  gameId: string
): UniversalGameSaveRecord | null {
  try {
    // Check legacy Maze v2 keys
    const mazeDiffs = ['facile', 'intermediaire', 'difficile', 'expert'];
    let bestMaze: any = null;
    for (const d of mazeDiffs) {
      const raw = window.localStorage.getItem(`sk_maze_v2_${gameId}_${d}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.layout && (!bestMaze || (parsed.savedAt || 0) > (bestMaze.savedAt || 0))) {
          bestMaze = parsed;
        }
      }
    }
    if (bestMaze) {
      const rec: UniversalGameSaveRecord = {
        saveVersion: UNIVERSAL_SAVE_VERSION,
        id: buildSaveId(ownerKey, gameId),
        saveDocId: buildFirestoreSaveDocId(gameId),
        ownerKey,
        gameId,
        gameType: 'maze',
        gameTitle: '',
        selectedDifficulty: bestMaze.difficulty,
        effectivePlaySeconds: bestMaze.elapsedSeconds || 0,
        progressPercent: Math.min(95, Math.max(5, Math.round(((bestMaze.moves || 1) / Math.max(10, bestMaze.layout?.optimalMoves || 20)) * 80))),
        completed: false,
        collectedItems: bestMaze.collectedIds || [],
        gameState: { ...bestMaze, phase: 'PLAYING' },
        schemaFingerprint: 'legacy_maze_v2',
        createdAt: bestMaze.savedAt || Date.now(),
        savedAt: bestMaze.savedAt || Date.now(),
      };
      return rec;
    }

    // Check legacy Logigramme v2 keys
    const logiDiffs = ['facile', 'intermediaire', 'difficile', 'expert'];
    let bestLogi: { diff: string; data: any } | null = null;
    for (const d of logiDiffs) {
      const raw = window.localStorage.getItem(`sk_logigramme_v2_${gameId}_${d}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && !parsed.solved && (Object.keys(parsed.gridValues || {}).length > 0 || parsed.moves > 0)) {
          bestLogi = { diff: d, data: parsed };
          break;
        }
      }
    }
    if (bestLogi) {
      const placed = Object.keys(bestLogi.data.gridValues || {}).length;
      const rec: UniversalGameSaveRecord = {
        saveVersion: UNIVERSAL_SAVE_VERSION,
        id: buildSaveId(ownerKey, gameId),
        saveDocId: buildFirestoreSaveDocId(gameId),
        ownerKey,
        gameId,
        gameType: 'logigramme',
        gameTitle: '',
        selectedDifficulty: bestLogi.diff,
        effectivePlaySeconds: bestLogi.data.seconds || 0,
        progressPercent: Math.min(95, Math.max(5, placed * 4)),
        completed: Boolean(bestLogi.data.solved),
        gameState: {
          selectedDifficulty: bestLogi.diff,
          ...bestLogi.data,
        },
        schemaFingerprint: 'legacy_logi_v2',
        createdAt: Date.now(),
        savedAt: Date.now(),
      };
      return rec;
    }
  } catch {}
  return null;
}

// ---------------------------------------------------------------------------
// Save Comparison (Never Overwrite More Advanced Progress)
// ---------------------------------------------------------------------------

/**
 * Returns > 0 if `a` is strictly more advanced than `b`, < 0 if `b` is more advanced, 0 if equivalent.
 */
export function compareSaveAdvancement(
  a: UniversalGameSaveRecord,
  b: UniversalGameSaveRecord
): number {
  if (a.completed !== b.completed) {
    return a.completed ? 1 : -1;
  }
  const pctDiff = (a.progressPercent || 0) - (b.progressPercent || 0);
  if (Math.abs(pctDiff) >= 5) return pctDiff;

  const secDiff = (a.effectivePlaySeconds || 0) - (b.effectivePlaySeconds || 0);
  if (Math.abs(secDiff) >= 3) return secDiff;

  return (a.savedAt || 0) - (b.savedAt || 0);
}

// ---------------------------------------------------------------------------
// Write & Delete Universal Saves (Local + IndexedDB + Firestore Sync)
// ---------------------------------------------------------------------------

const cloudSyncTimers = new Map<string, number>();

export function saveUniversalGameProgress(
  record: Omit<UniversalGameSaveRecord, 'saveVersion' | 'id' | 'saveDocId' | 'createdAt' | 'savedAt'> & {
    createdAt?: number;
    savedAt?: number;
  },
  options?: { immediateCloudSync?: boolean }
): UniversalGameSaveRecord {
  const cleanOwner = normalizeOwnerKey(record.ownerKey);
  const saveId = buildSaveId(cleanOwner, record.gameId, record.adventureId, record.stepId);
  const saveDocId = buildFirestoreSaveDocId(record.gameId, record.adventureId, record.stepId);
  const now = Date.now();
  const map = readRawLocalSavesMap();
  const prev = map[saveId];

  const isLoggedIn = cleanOwner !== 'guest';
  const fullRecord: UniversalGameSaveRecord = {
    ...record,
    saveVersion: UNIVERSAL_SAVE_VERSION,
    id: saveId,
    saveDocId,
    ownerKey: cleanOwner,
    progressPercent: Math.max(0, Math.min(100, Math.round(record.progressPercent || 0))),
    effectivePlaySeconds: Math.max(0, Math.round(record.effectivePlaySeconds || 0)),
    createdAt: prev?.createdAt || record.createdAt || now,
    savedAt: record.savedAt || now,
    dirtySync: isLoggedIn ? true : false,
  };

  map[saveId] = fullRecord;
  writeRawLocalSavesMap(map);
  void writeToIDB(fullRecord);
  emitStatus({
    lastSavedAt: fullRecord.savedAt,
    pendingSyncCount: countPendingSyncs(map, cleanOwner),
  });

  if (isLoggedIn) {
    if (options?.immediateCloudSync) {
      const existingTimer = cloudSyncTimers.get(saveId);
      if (existingTimer) window.clearTimeout(existingTimer);
      void pushGameSaveToFirestore(cleanOwner, fullRecord);
    } else {
      scheduleCloudSync(cleanOwner, fullRecord);
    }
  }

  return fullRecord;
}

function countPendingSyncs(
  map: Record<string, UniversalGameSaveRecord>,
  ownerKey: string
): number {
  if (ownerKey === 'guest') return 0;
  return Object.values(map).filter((r) => r.ownerKey === ownerKey && r.dirtySync).length;
}

function scheduleCloudSync(email: string, record: UniversalGameSaveRecord) {
  const existing = cloudSyncTimers.get(record.id);
  if (existing) window.clearTimeout(existing);
  const timer = window.setTimeout(() => {
    cloudSyncTimers.delete(record.id);
    void pushGameSaveToFirestore(email, record);
  }, 4000);
  cloudSyncTimers.set(record.id, timer);
}

const ADMIN_EMAILS = ['stickyandkawaii@gmail.com', 'gruyere59@gmail.com'];

function canAccessSubscriberCloudDoc(targetEmail: string): boolean {
  const authedEmail = (auth.currentUser?.email || '').trim().toLowerCase();
  if (!authedEmail) return false;
  return authedEmail === targetEmail || ADMIN_EMAILS.includes(authedEmail);
}

function pruneGameSavesMapForDocLimit(
  savesMap: Record<string, any>,
  protectedKey?: string
): Record<string, any> {
  const entries = Object.entries(savesMap).filter(([, val]) => val && typeof val === 'object');
  // Sort so least important (oldest completed, then oldest in-progress) are pruned first if needed
  const keepOrder = [...entries].sort((a, b) => {
    if (a[0] === protectedKey) return 1;
    if (b[0] === protectedKey) return -1;
    const aCompleted = Boolean(a[1]?.completed);
    const bCompleted = Boolean(b[1]?.completed);
    if (aCompleted !== bCompleted) return aCompleted ? -1 : 1;
    return Number(a[1]?.savedAt || 0) - Number(b[1]?.savedAt || 0);
  });

  // Cap at 25 saves and ~240KB JSON footprint so subscribers/{email} stays lightweight on Firestore Enterprise
  while (keepOrder.length > 25) {
    keepOrder.shift();
  }
  let result = Object.fromEntries(keepOrder);
  while (keepOrder.length > 1 && JSON.stringify(result).length > 240000) {
    keepOrder.shift();
    result = Object.fromEntries(keepOrder);
  }
  return result;
}

export async function pushGameSaveToFirestore(
  email: string,
  record: UniversalGameSaveRecord
): Promise<boolean> {
  const cleanEmail = normalizeOwnerKey(email);
  if (cleanEmail === 'guest') return false;
  if (!canAccessSubscriberCloudDoc(cleanEmail)) {
    // Not Firebase-authenticated for this account yet: keep dirtySync=true cleanly for retry on login
    return false;
  }

  const docPath = `subscribers/${cleanEmail}`;
  const docRef = doc(db, 'subscribers', cleanEmail);
  const payload = {
    ...record,
    ownerKey: cleanEmail,
    dirtySync: false,
  };

  try {
    try {
      await updateDoc(docRef, {
        [`gameSaves.${record.saveDocId}`]: payload,
        lastActive: Date.now(),
      });
    } catch (updateErr: any) {
      const code = String(updateErr?.code || '');
      const msg = String(updateErr?.message || '');
      if (code === 'not-found' || msg.includes('No document to update')) {
        await setDoc(
          docRef,
          {
            email: cleanEmail,
            gameSaves: { [record.saveDocId]: payload },
            lastActive: Date.now(),
          },
          { merge: true }
        );
      } else if (code === 'invalid-argument' || code === 'resource-exhausted') {
        const snap = await getDoc(docRef);
        const existingMap =
          snap.exists() && snap.data()?.gameSaves && typeof snap.data()?.gameSaves === 'object'
            ? (deserializeFromFirestore(snap.data()!.gameSaves) as Record<string, any>)
            : {};
        const pruned = pruneGameSavesMapForDocLimit(
          { ...existingMap, [record.saveDocId]: payload },
          record.saveDocId
        );
        await setDoc(
          docRef,
          {
            email: cleanEmail,
            gameSaves: pruned,
            lastActive: Date.now(),
          },
          { merge: true }
        );
      } else {
        throw updateErr;
      }
    }

    const map = readRawLocalSavesMap();
    if (map[record.id] && map[record.id].savedAt <= record.savedAt) {
      map[record.id] = { ...map[record.id], dirtySync: false };
      writeRawLocalSavesMap(map);
      void writeToIDB(map[record.id]);
    }
    emitStatus({
      cloudError: null,
      lastCloudSyncAt: Date.now(),
      pendingSyncCount: countPendingSyncs(map, cleanEmail),
    });
    return true;
  } catch (err: any) {
    try {
      handleFirestoreError(err, OperationType.WRITE, docPath);
    } catch {
      // handleFirestoreError logs JSON context and throws; catch gracefully for offline/retry resilience
    }
    emitStatus({
      cloudError:
        "Synchronisation cloud temporairement indisponible. Ta partie reste sauvegardée localement sur cet appareil.",
    });
    return false;
  }
}

export async function fetchCloudGameSaves(email: string): Promise<UniversalGameSaveRecord[]> {
  const cleanEmail = normalizeOwnerKey(email);
  if (cleanEmail === 'guest' || !canAccessSubscriberCloudDoc(cleanEmail)) return [];

  const docPath = `subscribers/${cleanEmail}`;
  try {
    const snap = await getDoc(doc(db, 'subscribers', cleanEmail));
    const list: UniversalGameSaveRecord[] = [];
    if (snap.exists()) {
      const data = deserializeFromFirestore(snap.data()) as any;
      const rawMap = data?.gameSaves;
      if (rawMap && typeof rawMap === 'object') {
        for (const [saveKey, rawEntry] of Object.entries(rawMap)) {
          const parsed = rawEntry as UniversalGameSaveRecord;
          if (parsed && parsed.gameId) {
            list.push({
              ...parsed,
              id: buildSaveId(cleanEmail, parsed.gameId, parsed.adventureId, parsed.stepId),
              saveDocId: parsed.saveDocId || saveKey,
              ownerKey: cleanEmail,
              dirtySync: false,
            });
          }
        }
      }
    }
    emitStatus({ cloudError: null, lastCloudSyncAt: Date.now() });
    return list;
  } catch (err: any) {
    try {
      handleFirestoreError(err, OperationType.GET, docPath);
    } catch {}
    emitStatus({
      cloudError: "Impossible de récupérer tes sauvegardes cloud pour le moment.",
    });
    return [];
  }
}

export async function syncCloudSavesForUser(email: string): Promise<UniversalGameSaveRecord[]> {
  const cleanEmail = normalizeOwnerKey(email);
  if (cleanEmail === 'guest') return loadAllLocalSavesForOwner('guest');

  const cloudSaves = await fetchCloudGameSaves(cleanEmail);
  const localMap = readRawLocalSavesMap();
  const idbSaves = await readAllSavesFromIDB(cleanEmail);

  const combinedById = new Map<string, UniversalGameSaveRecord>();
  for (const r of idbSaves) {
    combinedById.set(r.id, r);
  }
  for (const r of Object.values(localMap)) {
    if (r.ownerKey === cleanEmail) {
      const cur = combinedById.get(r.id);
      if (!cur || compareSaveAdvancement(r, cur) > 0) {
        combinedById.set(r.id, r);
      }
    }
  }

  const toPushToCloud: UniversalGameSaveRecord[] = [];
  for (const cloudRec of cloudSaves) {
    const localRec = combinedById.get(cloudRec.id);
    if (!localRec) {
      combinedById.set(cloudRec.id, cloudRec);
    } else {
      const cmp = compareSaveAdvancement(localRec, cloudRec);
      if (cmp > 0) {
        combinedById.set(cloudRec.id, { ...localRec, dirtySync: true });
        toPushToCloud.push({ ...localRec, dirtySync: true });
      } else {
        combinedById.set(cloudRec.id, cloudRec);
      }
    }
  }

  // Also queue any local dirty saves not yet in cloud
  for (const rec of combinedById.values()) {
    if (rec.dirtySync && !toPushToCloud.some((p) => p.id === rec.id)) {
      toPushToCloud.push(rec);
    }
  }

  // Persist merged user saves locally
  const updatedMap = { ...localMap };
  for (const rec of combinedById.values()) {
    updatedMap[rec.id] = rec;
    void writeToIDB(rec);
  }
  writeRawLocalSavesMap(updatedMap);

  // Push local-ahead saves to Firestore
  for (const rec of toPushToCloud) {
    await pushGameSaveToFirestore(cleanEmail, rec);
  }

  return Array.from(combinedById.values());
}

export async function deleteUniversalGameSave(
  ownerKey: string,
  gameId: string,
  adventureId?: string | null,
  stepId?: string | null
): Promise<void> {
  const cleanOwner = normalizeOwnerKey(ownerKey);
  const saveId = buildSaveId(cleanOwner, gameId, adventureId, stepId);
  const saveDocId = buildFirestoreSaveDocId(gameId, adventureId, stepId);

  const map = readRawLocalSavesMap();
  delete map[saveId];
  writeRawLocalSavesMap(map);
  await deleteFromIDB(saveId);

  // Clear legacy keys if standalone reset
  if (!adventureId && typeof window !== 'undefined') {
    ['facile', 'intermediaire', 'difficile', 'expert'].forEach((d) => {
      try {
        window.localStorage.removeItem(`sk_maze_v2_${gameId}_${d}`);
        window.localStorage.removeItem(`sk_logigramme_v2_${gameId}_${d}`);
      } catch {}
    });
  }

  if (cleanOwner !== 'guest' && canAccessSubscriberCloudDoc(cleanOwner)) {
    try {
      await updateDoc(doc(db, 'subscribers', cleanOwner), {
        [`gameSaves.${saveDocId}`]: deleteField(),
        lastActive: Date.now(),
      });
    } catch {}
  }
}

export async function deleteAllAdventureStepSaves(
  ownerKey: string,
  adventureId: string,
  adventureSteps?: Array<{ id: string; gameId?: string }>
): Promise<void> {
  const cleanOwner = normalizeOwnerKey(ownerKey);
  const stepGameIds = new Set<string>();
  (adventureSteps || []).forEach((st) => {
    const raw = String(st?.gameId || '').trim();
    if (!raw) return;
    stepGameIds.add(raw);
    const lower = raw.toLowerCase();
    stepGameIds.add(lower);
    const bare = lower.replace(/^game-/, '');
    if (bare) {
      stepGameIds.add(bare);
      stepGameIds.add(`game-${bare}`);
    }
  });

  const matchesStepGame = (gid?: string) => {
    if (!gid || stepGameIds.size === 0) return false;
    const raw = String(gid).trim();
    const lower = raw.toLowerCase();
    return (
      stepGameIds.has(raw) ||
      stepGameIds.has(lower) ||
      stepGameIds.has(lower.replace(/^game-/, ''))
    );
  };

  // 1. Synchronously clear ALL matching saves from localStorage immediately so UI re-reads see 0 saves
  const map = readRawLocalSavesMap();
  const toDeleteIds = new Set<string>();
  const cloudDocIdsToDelete = new Set<string>();

  for (const [saveId, rec] of Object.entries(map)) {
    if (!rec) continue;
    const ownerMatches =
      rec.ownerKey === cleanOwner || (cleanOwner !== 'guest' && rec.ownerKey === 'guest');
    const isThisAdventure =
      rec.adventureId === adventureId ||
      (!rec.adventureId && matchesStepGame(rec.gameId));
    if (ownerMatches && isThisAdventure) {
      toDeleteIds.add(saveId);
      if (rec.ownerKey === cleanOwner) {
        cloudDocIdsToDelete.add(
          rec.saveDocId || buildFirestoreSaveDocId(rec.gameId, rec.adventureId, rec.stepId)
        );
      }
      delete map[saveId];
    }
  }
  writeRawLocalSavesMap(map);

  // Also include deterministic Firestore saveDocIds for every step of this adventure
  for (const st of adventureSteps || []) {
    if (!st?.gameId) continue;
    cloudDocIdsToDelete.add(buildFirestoreSaveDocId(st.gameId, adventureId, st.id));
    cloudDocIdsToDelete.add(buildFirestoreSaveDocId(st.gameId, adventureId, null));
    cloudDocIdsToDelete.add(buildFirestoreSaveDocId(st.gameId, null, null));
    if (typeof window !== 'undefined') {
      ['facile', 'intermediaire', 'difficile', 'expert', 'easy', 'medium', 'hard'].forEach((d) => {
        try {
          window.localStorage.removeItem(`sk_maze_v2_${st.gameId}_${d}`);
          window.localStorage.removeItem(`sk_logigramme_v2_${st.gameId}_${d}`);
        } catch {}
      });
    }
  }

  // 2. Clean IndexedDB entries asynchronously
  await Promise.allSettled(Array.from(toDeleteIds).map((id) => deleteFromIDB(id)));

  // 3. Clean Firestore gameSaves entries in a single updateDoc batch
  if (
    cleanOwner !== 'guest' &&
    cloudDocIdsToDelete.size > 0 &&
    canAccessSubscriberCloudDoc(cleanOwner)
  ) {
    try {
      const patch: Record<string, any> = { lastActive: Date.now() };
      cloudDocIdsToDelete.forEach((docKey) => {
        patch[`gameSaves.${docKey}`] = deleteField();
      });
      await updateDoc(doc(db, 'subscribers', cleanOwner), patch);
    } catch {}
  }
}

// ---------------------------------------------------------------------------
// Guest -> Account Recovery Detection & Safe Merge (Never Overwrite Better Cloud)
// ---------------------------------------------------------------------------

export async function detectGuestMergeCandidates(
  userEmail: string
): Promise<GuestMergeCandidateSummary | null> {
  const cleanEmail = normalizeOwnerKey(userEmail);
  if (cleanEmail === 'guest') return null;

  const guestLocalSaves = loadAllLocalSavesForOwner('guest').filter(
    (s) => s.progressPercent > 0 || s.effectivePlaySeconds > 0 || s.completed
  );
  const guestAdventuresMap = loadAllAdventureProgress('guest');
  const guestAdventures = Object.values(guestAdventuresMap).filter(
    (p) =>
      p &&
      (p.completedStepIds.length > 0 ||
        p.collectedItems.length > 0 ||
        Boolean(p.currentStepId) ||
        (p.effectivePlaySeconds || 0) > 0)
  );

  if (guestLocalSaves.length === 0 && guestAdventures.length === 0) {
    return null;
  }

  const cloudSaves = await fetchCloudGameSaves(cleanEmail);
  const cloudByBaseKey = new Map<string, UniversalGameSaveRecord>();
  cloudSaves.forEach((c) => {
    const baseKey = `${c.gameId}::${c.adventureId || ''}::${c.stepId || ''}`;
    cloudByBaseKey.set(baseKey, c);
  });

  let cloudAheadCount = 0;
  let localAheadCount = 0;
  let equalCount = 0;

  guestLocalSaves.forEach((gs) => {
    const baseKey = `${gs.gameId}::${gs.adventureId || ''}::${gs.stepId || ''}`;
    const cs = cloudByBaseKey.get(baseKey);
    if (!cs) {
      localAheadCount++;
    } else {
      const cmp = compareSaveAdvancement(gs, cs);
      if (cmp > 0) localAheadCount++;
      else if (cmp < 0) cloudAheadCount++;
      else equalCount++;
    }
  });

  return {
    guestSaves: guestLocalSaves,
    guestAdventures,
    cloudSavesCount: cloudSaves.length,
    cloudAheadCount,
    localAheadCount,
    equalCount,
  };
}

export async function applyGuestMergeSelection(
  userEmail: string,
  mode: 'keep_best' | 'import_only_new' | 'discard_guest',
  currentAccountAdventureMap: Record<string, AdventureProgressEntry>
): Promise<{
  mergedAdventureMap: Record<string, AdventureProgressEntry>;
}> {
  const cleanEmail = normalizeOwnerKey(userEmail);
  if (cleanEmail === 'guest') {
    return { mergedAdventureMap: currentAccountAdventureMap };
  }

  const map = readRawLocalSavesMap();
  const guestSaves = Object.values(map).filter((r) => r.ownerKey === 'guest');
  const guestAdvMap = loadAllAdventureProgress('guest');

  if (mode !== 'discard_guest') {
    const cloudSaves = await fetchCloudGameSaves(cleanEmail);
    const accountByBase = new Map<string, UniversalGameSaveRecord>();

    cloudSaves.forEach((c) => {
      accountByBase.set(`${c.gameId}::${c.adventureId || ''}::${c.stepId || ''}`, c);
    });
    Object.values(map)
      .filter((r) => r.ownerKey === cleanEmail)
      .forEach((r) => {
        const key = `${r.gameId}::${r.adventureId || ''}::${r.stepId || ''}`;
        const cur = accountByBase.get(key);
        if (!cur || compareSaveAdvancement(r, cur) > 0) {
          accountByBase.set(key, r);
        }
      });

    for (const gs of guestSaves) {
      const key = `${gs.gameId}::${gs.adventureId || ''}::${gs.stepId || ''}`;
      const existingAccount = accountByBase.get(key);

      if (mode === 'import_only_new' && existingAccount) {
        continue;
      }
      // Never overwrite a more advanced cloud/account save
      if (existingAccount && compareSaveAdvancement(gs, existingAccount) <= 0) {
        continue;
      }

      const targetId = buildSaveId(cleanEmail, gs.gameId, gs.adventureId, gs.stepId);
      const migratedRecord: UniversalGameSaveRecord = {
        ...gs,
        id: targetId,
        ownerKey: cleanEmail,
        dirtySync: true,
      };
      map[targetId] = migratedRecord;
      void writeToIDB(migratedRecord);
      await pushGameSaveToFirestore(cleanEmail, migratedRecord);
    }
  }

  // Merge guest adventure progress (preserving most advanced steps/items/times)
  let nextAdvMap = currentAccountAdventureMap;
  if (mode !== 'discard_guest' && Object.keys(guestAdvMap).length > 0) {
    if (mode === 'import_only_new') {
      const onlyNew: Record<string, AdventureProgressEntry> = {};
      for (const [k, v] of Object.entries(guestAdvMap)) {
        if (!currentAccountAdventureMap[k]) onlyNew[k] = v;
      }
      nextAdvMap = mergeAdventureProgressMaps(currentAccountAdventureMap, onlyNew);
    } else {
      nextAdvMap = mergeAdventureProgressMaps(currentAccountAdventureMap, guestAdvMap);
    }
    saveAllAdventureProgress(nextAdvMap, cleanEmail);
    await pushAdventureProgressToFirestore(cleanEmail, nextAdvMap);
  }

  // Clear guest local saves & guest adventure progress cleanly so prompt doesn't repeat
  for (const gs of guestSaves) {
    delete map[gs.id];
    await deleteFromIDB(gs.id);
  }
  writeRawLocalSavesMap(map);
  try {
    window.localStorage.removeItem(getScopedAdventureStorageKey('guest'));
  } catch {}

  return { mergedAdventureMap: nextAdvMap };
}

export function formatPlayDurationFrench(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  if (m > 0) return `${m} min ${String(s).padStart(2, '0')} s`;
  return `${s} s`;
}

export function formatSavedDateTimeFrench(timestamp?: number): string {
  if (!timestamp) return 'À l’instant';
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return new Date(timestamp).toLocaleString('fr-FR');
  }
}
