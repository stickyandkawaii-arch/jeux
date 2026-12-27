import { GameItem } from '../types';

export function normalizeGameIdKey(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw.trim().toLowerCase().replace(/^game-/, '');
}

export function normalizeGameShortCodeKey(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw.trim().toLowerCase();
}

export function normalizeGameTitleTypeKey(game?: {
  title?: string | null;
  gameType?: string | null;
}): string {
  if (!game) return '';
  const rawTitle = typeof game.title === 'string' ? game.title : '';
  const normalizedTitle = rawTitle
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  if (!normalizedTitle) return '';
  const normalizedType =
    typeof game.gameType === 'string' ? game.gameType.trim().toLowerCase() : '';
  return `${normalizedType}::${normalizedTitle}`;
}

function stableStringify(value: any): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  }
  const keys = Object.keys(value)
    .filter((k) => value[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`;
}

export function computeGameFingerprint(game: any): string {
  if (!game || typeof game !== 'object') return '';
  const snapshot = {
    title: typeof game.title === 'string' ? game.title.trim() : '',
    description: typeof game.description === 'string' ? game.description.trim() : '',
    gameType: typeof game.gameType === 'string' ? game.gameType.trim().toLowerCase() : '',
    accessType: game.accessType || 'public',
    isClubGame: Boolean(game.isClubGame),
    visibility: game.visibility || 'public',
    isDraft: Boolean(game.isDraft),
    releaseDate: game.releaseDate || '',
    featuredInHome: Boolean(game.featuredInHome),
    data: game.data ?? null,
    settings: game.settings ?? null,
    victory: game.victory ?? null,
    sequel: game.sequel ?? null,
  };
  return stableStringify(snapshot);
}

function generateUniqueGameCode(usedIds: Set<string>, usedCodes: Set<string>): string {
  for (let attempt = 0; attempt < 50; attempt++) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const normCode = normalizeGameShortCodeKey(code);
    if (!usedCodes.has(normCode) && !usedIds.has(normCode)) {
      return code;
    }
  }
  const fallback = `${Date.now().toString(36).slice(-6)}${Math.random().toString(36).slice(2, 4)}`.toUpperCase();
  return fallback;
}

export function isSameGameIdentity(a: Partial<GameItem>, b: Partial<GameItem>): boolean {
  const aId = normalizeGameIdKey(a.id);
  const bId = normalizeGameIdKey(b.id);
  if (aId && bId && aId === bId) return true;

  const aCode = normalizeGameShortCodeKey(a.shortCode);
  const bCode = normalizeGameShortCodeKey(b.shortCode);
  if (aCode && bCode && aCode === bCode) return true;

  return false;
}

function pickPreferredGame<T extends Partial<GameItem>>(existing: T, candidate: T): T {
  const existingTs = Number(existing.updatedAt || existing.createdAt || 0);
  const candidateTs = Number(candidate.updatedAt || candidate.createdAt || 0);
  if (candidateTs !== existingTs) {
    return candidateTs > existingTs ? candidate : existing;
  }
  const existingHasIdentity = Boolean(normalizeGameIdKey(existing.id) || normalizeGameShortCodeKey(existing.shortCode));
  const candidateHasIdentity = Boolean(normalizeGameIdKey(candidate.id) || normalizeGameShortCodeKey(candidate.shortCode));
  if (candidateHasIdentity && !existingHasIdentity) return candidate;
  if (existingHasIdentity && !candidateHasIdentity) return existing;
  return existing;
}

/**
 * Deduplicates a single array of games internally by normalized id, shortCode,
 * and normalized (gameType + title).
 */
export function dedupeGameList<T extends Partial<GameItem>>(
  rawGames: T[]
): { deduped: T[]; duplicateCount: number } {
  const deduped: T[] = [];
  const idToIdx = new Map<string, number>();
  const codeToIdx = new Map<string, number>();
  const titleTypeToIdx = new Map<string, number>();
  let duplicateCount = 0;

  const registerKeys = (game: T, idx: number) => {
    const idKey = normalizeGameIdKey(game.id);
    const codeKey = normalizeGameShortCodeKey(game.shortCode);
    const titleKey = normalizeGameTitleTypeKey(game);
    if (idKey) idToIdx.set(idKey, idx);
    if (codeKey) codeToIdx.set(codeKey, idx);
    if (titleKey) titleTypeToIdx.set(titleKey, idx);
  };

  for (const item of rawGames) {
    if (!item || typeof item !== 'object') continue;
    const idKey = normalizeGameIdKey(item.id);
    const codeKey = normalizeGameShortCodeKey(item.shortCode);
    const titleKey = normalizeGameTitleTypeKey(item);

    const matchedIdx =
      (idKey && idToIdx.has(idKey) ? idToIdx.get(idKey)! : -1) !== -1
        ? idToIdx.get(idKey)!
        : (codeKey && codeToIdx.has(codeKey) ? codeToIdx.get(codeKey)! : -1) !== -1
          ? codeToIdx.get(codeKey)!
          : titleKey && titleTypeToIdx.has(titleKey)
            ? titleTypeToIdx.get(titleKey)!
            : -1;

    if (matchedIdx >= 0) {
      duplicateCount += 1;
      const kept = pickPreferredGame(deduped[matchedIdx], item);
      deduped[matchedIdx] = kept;
      registerKeys(kept, matchedIdx);
    } else {
      const idx = deduped.length;
      deduped.push(item);
      registerKeys(item, idx);
    }
  }

  return { deduped, duplicateCount };
}

export interface MergeImportedGamesResult {
  merged: GameItem[];
  added: GameItem[];
  updated: GameItem[];
  skippedIdenticalCount: number;
  skippedTitleConflictCount: number;
  internalDupesRemoved: number;
  titleConflicts: string[];
  totalDuplicatesAvoided: number;
}

/**
 * Merges imported JSON games into existing games with strict duplicate prevention:
 * 1) Deduplicates internally inside the JSON payload itself.
 * 2) Matches existing games by normalized id (ignoring `game-` prefix) or shortCode:
 *    - If identical content, skips cleanly (no duplicate, no unnecessary write).
 *    - If modified content, updates existing game in place keeping canonical id/createdAt.
 * 3) Matches existing games by normalized (gameType + title) when id/shortCode differ:
 *    - Skips cleanly (never duplicates and never silently overwrites another game).
 * 4) Assigns unique id & shortCode to genuinely new games that lack them.
 */
export function mergeImportedGamesNoDuplicates(
  existingGames: GameItem[],
  importedRaw: any[]
): MergeImportedGamesResult {
  const now = Date.now();
  const { deduped: cleanImported, duplicateCount: internalDupesRemoved } = dedupeGameList(
    importedRaw.filter((g) => g && typeof g === 'object' && (g.title || g.gameType || g.data))
  );

  // Also ensure the baseline list is free of pre-existing index collisions
  const nextExisting = existingGames.map((g) => g);
  const idToIdx = new Map<string, number>();
  const codeToIdx = new Map<string, number>();
  const titleTypeToIdx = new Map<string, number>();
  const usedIds = new Set<string>();
  const usedCodes = new Set<string>();

  const indexGame = (game: GameItem, idx: number) => {
    const idKey = normalizeGameIdKey(game.id);
    const codeKey = normalizeGameShortCodeKey(game.shortCode);
    const titleKey = normalizeGameTitleTypeKey(game);
    if (idKey) {
      usedIds.add(idKey);
      if (!idToIdx.has(idKey)) idToIdx.set(idKey, idx);
    }
    if (codeKey) {
      usedCodes.add(codeKey);
      if (!codeToIdx.has(codeKey)) codeToIdx.set(codeKey, idx);
    }
    if (titleKey && !titleTypeToIdx.has(titleKey)) {
      titleTypeToIdx.set(titleKey, idx);
    }
  };

  nextExisting.forEach((g, idx) => indexGame(g, idx));

  const added: GameItem[] = [];
  const updated: GameItem[] = [];
  const titleConflicts: string[] = [];
  let skippedIdenticalCount = 0;
  let skippedTitleConflictCount = 0;

  for (let i = 0; i < cleanImported.length; i++) {
    const raw = cleanImported[i];
    const idKey = normalizeGameIdKey(raw.id);
    const codeKey = normalizeGameShortCodeKey(raw.shortCode);
    const titleKey = normalizeGameTitleTypeKey(raw);

    const existingIdxByIdentity =
      idKey && idToIdx.has(idKey)
        ? idToIdx.get(idKey)!
        : codeKey && codeToIdx.has(codeKey)
          ? codeToIdx.get(codeKey)!
          : -1;

    if (existingIdxByIdentity >= 0) {
      const existing = nextExisting[existingIdxByIdentity];
      const existingFp = computeGameFingerprint(existing);
      const incomingFp = computeGameFingerprint(raw);

      if (existingFp === incomingFp) {
        skippedIdenticalCount += 1;
        continue;
      }

      const mergedGame: GameItem = {
        ...existing,
        ...raw,
        id: existing.id,
        shortCode: existing.shortCode || raw.shortCode,
        createdAt: existing.createdAt || raw.createdAt || now,
        updatedAt: now,
      };
      nextExisting[existingIdxByIdentity] = mergedGame;
      indexGame(mergedGame, existingIdxByIdentity);
      updated.push(mergedGame);
      continue;
    }

    if (titleKey && titleTypeToIdx.has(titleKey)) {
      skippedTitleConflictCount += 1;
      const label = String(raw.title || '').trim() || 'Sans titre';
      if (!titleConflicts.includes(label)) titleConflicts.push(label);
      continue;
    }

    // Genuinely new game: ensure valid non-colliding id & shortCode
    const rawId = typeof raw.id === 'string' ? raw.id.trim() : '';
    const rawCode = typeof raw.shortCode === 'string' ? raw.shortCode.trim() : '';
    let finalCode = rawCode;
    let finalId = rawId;

    if (!finalCode && !finalId) {
      finalCode = generateUniqueGameCode(usedIds, usedCodes);
      finalId = `game-${finalCode}`;
    } else if (!finalId) {
      finalId = `game-${finalCode.replace(/^game-/i, '')}`;
    } else if (!finalCode) {
      finalCode = finalId.replace(/^game-/i, '');
    }

    // Safety guard against rare collision after stripping prefix
    if (usedIds.has(normalizeGameIdKey(finalId)) || usedCodes.has(normalizeGameShortCodeKey(finalCode))) {
      finalCode = generateUniqueGameCode(usedIds, usedCodes);
      finalId = `game-${finalCode}`;
    }

    const newGame: GameItem = {
      ...raw,
      id: finalId,
      shortCode: finalCode,
      createdAt: raw.createdAt || now - i,
      updatedAt: now,
    };

    usedIds.add(normalizeGameIdKey(newGame.id));
    usedCodes.add(normalizeGameShortCodeKey(newGame.shortCode));
    const newTitleKey = normalizeGameTitleTypeKey(newGame);
    if (newTitleKey && !titleTypeToIdx.has(newTitleKey)) {
      titleTypeToIdx.set(newTitleKey, -1); // prevent duplicates within added[]
    }
    added.push(newGame);
  }

  // Keep newly added games on top, existing/updated games preserving relative order
  const merged = [...added, ...nextExisting];

  return {
    merged,
    added,
    updated,
    skippedIdenticalCount,
    skippedTitleConflictCount,
    internalDupesRemoved,
    titleConflicts,
    totalDuplicatesAvoided:
      internalDupesRemoved + skippedIdenticalCount + skippedTitleConflictCount,
  };
}
