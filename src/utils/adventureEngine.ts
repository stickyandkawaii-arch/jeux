import {
  AdventureBranchChoice,
  AdventureEnding,
  AdventureImportPayload,
  AdventureItem,
  AdventureProgressEntry,
  AdventureStep,
  AdventureValidationIssue,
  AdventureValidationReport,
  AdventureVirtualItem,
  GameItem,
  GameType,
} from '../types';
import {
  auth,
  collection,
  db,
  deleteDoc,
  deleteField,
  deserializeFromFirestore,
  doc,
  getDocs,
  limit,
  query,
  setDoc,
  updateDoc,
} from '../firebase';
import { parseAndValidateMazeData } from './mazeEngine';

export const ADVENTURES_STORAGE_KEY = 'gamecraft_adventures_v1';
export const ADVENTURE_PROGRESS_STORAGE_KEY = 'sk_adventure_progress_v1';

/**
 * Collects all normalized game identifiers referenced across all steps of the provided adventures.
 */
export function collectAdventureGameIdSet(adventures: AdventureItem[] = []): Set<string> {
  const ids = new Set<string>();
  const addVariants = (raw?: string) => {
    const trimmed = String(raw || '').trim();
    if (!trimmed) return;
    ids.add(trimmed);
    const lower = trimmed.toLowerCase();
    ids.add(lower);
    if (lower.startsWith('game-')) {
      ids.add(lower.slice(5));
    }
  };
  for (const adv of adventures || []) {
    for (const step of adv?.steps || []) {
      addVariants(step?.gameId);
    }
  }
  return ids;
}

/**
 * Checks whether a game belongs to the provided set of adventure step game IDs.
 */
export function isGameInAdventureSet(
  game: Partial<Pick<GameItem, 'id' | 'shortCode'>>,
  adventureGameIds?: Set<string>
): boolean {
  if (!adventureGameIds || adventureGameIds.size === 0) return false;
  const check = (raw?: string) => {
    const trimmed = String(raw || '').trim();
    if (!trimmed) return false;
    const lower = trimmed.toLowerCase();
    return (
      adventureGameIds.has(trimmed) ||
      adventureGameIds.has(lower) ||
      (lower.startsWith('game-') && adventureGameIds.has(lower.slice(5)))
    );
  };
  return check(game.id) || check(game.shortCode);
}

/**
 * Determines whether a game should appear in the main Salon de jeux ("Tous les jeux") catalog.
 * Backward compatible: undefined visibility defaults to 'individual' (visible),
 * UNLESS the game belongs to an adventure (excluded from "Tous les jeux").
 */
export function isGameVisibleInCatalog(
  game: Pick<GameItem, 'visibility'> & Partial<Pick<GameItem, 'id' | 'shortCode'>>,
  adventureGameIds?: Set<string>
): boolean {
  if (adventureGameIds && isGameInAdventureSet(game, adventureGameIds)) {
    return false;
  }
  const mode = game.visibility || 'individual';
  return mode === 'individual' || mode === 'both';
}

export function normalizeCompareText(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’'`]/g, "'")
    .replace(/\s+/g, ' ');
}

export function formatFrenchDateTime(isoOrDate: string): string {
  const ts = Date.parse(isoOrDate);
  if (Number.isNaN(ts)) return isoOrDate;
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return new Date(ts).toLocaleString('fr-FR');
  }
}

export interface PlayerAccessContext {
  isLoggedIn: boolean;
  isSubscriber: boolean;
  isAdmin?: boolean;
  clubFormula?: string;
  completedGameIds: string[];
  now?: number;
}

export interface StepUnlockResult {
  unlocked: boolean;
  reason?: string;
  needsPassword?: boolean;
  passwordHint?: string;
  unlockDateFormatted?: string;
  missingItemName?: string;
  requiredGameIds?: string[];
  requiresLogin?: boolean;
  requiresSubscriber?: boolean;
}

export function getAdventureStartStepId(adventure: AdventureItem): string | undefined {
  if (adventure.startStepId && adventure.steps.some((s) => s.id === adventure.startStepId)) {
    return adventure.startStepId;
  }
  return adventure.steps[0]?.id;
}

export function getDefaultNextStepForStep(
  adventure: AdventureItem,
  stepId: string
): AdventureStep | undefined {
  const idx = adventure.steps.findIndex((s) => s.id === stepId);
  if (idx === -1) return undefined;
  const step = adventure.steps[idx];
  if (step.nextStepId) {
    return adventure.steps.find((s) => s.id === step.nextStepId);
  }
  if (step.branches && step.branches.length > 0) {
    return undefined;
  }
  if (step.endingId) {
    return undefined;
  }
  return adventure.steps[idx + 1];
}

export function normalizeRewardItem(
  rawItem: any,
  fallbackStepId?: string
): AdventureVirtualItem | undefined {
  if (!rawItem || typeof rawItem !== 'object') return undefined;
  const name = String(rawItem.name ?? rawItem.title ?? '').trim();
  const rawId = String(rawItem.id ?? '').trim();
  const description = String(rawItem.description ?? '').trim();
  const iconSvgId = String(rawItem.iconSvgId ?? rawItem.icon ?? '').trim() || undefined;
  const imageUrl =
    String(
      rawItem.imageUrl ?? rawItem.illustrationUrl ?? rawItem.illustration ?? rawItem.image ?? ''
    ).trim() || undefined;
  const readableRaw =
    rawItem.readableContent ?? rawItem.readable_content ?? rawItem.content ?? '';
  const readableContent =
    typeof readableRaw === 'string' && readableRaw.trim().length > 0 ? readableRaw : undefined;
  const secretValue =
    String(rawItem.secretValue ?? rawItem.secret_value ?? rawItem.code ?? '').trim() || undefined;

  if (!name && !rawId && !description && !readableContent && !secretValue && !imageUrl) {
    return undefined;
  }

  const id =
    rawId ||
    (fallbackStepId ? `item-${fallbackStepId}` : `item-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'reward'}`);

  return {
    id,
    name: name || 'Objet mystérieux',
    description,
    ...(iconSvgId ? { iconSvgId } : {}),
    ...(imageUrl ? { imageUrl } : {}),
    ...(readableContent ? { readableContent } : {}),
    ...(secretValue ? { secretValue } : {}),
  };
}

export function findAllVirtualItemsInAdventure(adventure: AdventureItem): AdventureVirtualItem[] {
  const list: AdventureVirtualItem[] = [];
  const seen = new Set<string>();
  for (const step of adventure.steps || []) {
    const normalized = normalizeRewardItem(step.rewardItem, step.id);
    if (normalized && normalized.id && !seen.has(normalized.id)) {
      seen.add(normalized.id);
      list.push(normalized);
    }
  }
  return list;
}

export interface ParsedReadableDocument {
  hasVerso: boolean;
  recto: string;
  verso: string | null;
}

/**
 * Parses a readableContent string to detect "Recto — ..." and "Verso — ..." sections
 * (supporting em-dash, en-dash, hyphen, regular and non-breaking spaces).
 * Remains 100% compatible with legacy single-sided readableContent strings.
 */
export function parseRectoVersoContent(readableContent?: string | null): ParsedReadableDocument {
  const raw = typeof readableContent === 'string' ? readableContent.trim() : '';
  if (!raw) {
    return { hasVerso: false, recto: '', verso: null };
  }

  const rectoRegex = /(?:^|\n)[\s\u00A0]*recto[\s\u00A0]*[—–-][\s\u00A0]*/i;
  const rectoMatch = rectoRegex.exec(raw);
  if (!rectoMatch) {
    return { hasVerso: false, recto: raw, verso: null };
  }

  const afterRectoIndex = rectoMatch.index + rectoMatch[0].length;
  const restAfterRecto = raw.slice(afterRectoIndex);

  const versoLineRegex = /(?:^|\n)[\s\u00A0]*verso[\s\u00A0]*[—–-][\s\u00A0]*/i;
  const versoInlineRegex = /[\s\u00A0]+verso[\s\u00A0]*[—–-][\s\u00A0]*/i;
  const versoMatch = versoLineRegex.exec(restAfterRecto) || versoInlineRegex.exec(restAfterRecto);

  if (!versoMatch) {
    return { hasVerso: false, recto: raw, verso: null };
  }

  const beforeRecto = raw.slice(0, rectoMatch.index).trim();
  const rectoBody = restAfterRecto.slice(0, versoMatch.index).trim();
  const versoBody = restAfterRecto.slice(versoMatch.index + versoMatch[0].length).trim();

  if (!rectoBody || !versoBody) {
    return { hasVerso: false, recto: raw, verso: null };
  }

  const fullRecto = beforeRecto ? `${beforeRecto}\n\n${rectoBody}` : rectoBody;
  return {
    hasVerso: true,
    recto: fullRecto,
    verso: versoBody,
  };
}

/**
 * Resolves the player's currently obtained inventory items for a given adventure.
 * - ONLY returns items that the player has actually obtained (unobtained items stay invisible).
 * - Hydrates each obtained item with the latest rewardItem definition from the adventure
 *   so illustration (imageUrl / iconSvgId), name, description, readableContent, and secretValue
 *   automatically reflect adventure updates without losing player progress.
 */
export function getResolvedCollectedItems(
  adventure: AdventureItem | null | undefined,
  progress: AdventureProgressEntry | null | undefined
): AdventureVirtualItem[] {
  if (!adventure || !progress) return [];

  const completedStepSet = new Set<string>(progress.completedStepIds || []);
  const completedGameSet = new Set<string>();
  const addGameVariants = (id?: string) => {
    const raw = String(id || '').trim().toLowerCase();
    if (!raw) return;
    completedGameSet.add(raw);
    const bare = raw.replace(/^game-/, '');
    if (bare) {
      completedGameSet.add(bare);
      completedGameSet.add(`game-${bare}`);
    }
  };
  (progress.completedGameIds || []).forEach(addGameVariants);

  const stepItemById = new Map<string, AdventureVirtualItem>();
  const stepOrderById = new Map<string, number>();
  const orderedResult = new Map<string, AdventureVirtualItem>();

  (adventure.steps || []).forEach((step, idx) => {
    const norm = normalizeRewardItem(step.rewardItem, step.id);
    if (!norm) return;
    stepItemById.set(norm.id, norm);
    stepOrderById.set(norm.id, idx);

    const stepGameLower = String(step.gameId || '').trim().toLowerCase();
    const isCompleted =
      completedStepSet.has(step.id) ||
      (Boolean(stepGameLower) &&
        (completedGameSet.has(stepGameLower) ||
          completedGameSet.has(stepGameLower.replace(/^game-/, ''))));

    if (isCompleted) {
      orderedResult.set(norm.id, { ...norm });
    }
  });

  // Merge any persisted items from progress.collectedItems:
  // If an obtained item still exists in the updated adventure, always refresh its fields from latestDef!
  for (const rawSaved of progress.collectedItems || []) {
    const saved = normalizeRewardItem(rawSaved);
    if (!saved) continue;
    const latestDef = stepItemById.get(saved.id);
    if (latestDef) {
      orderedResult.set(saved.id, { ...latestDef });
    } else if (!orderedResult.has(saved.id)) {
      orderedResult.set(saved.id, saved);
    }
  }

  return Array.from(orderedResult.values()).sort((a, b) => {
    const oa = stepOrderById.has(a.id) ? stepOrderById.get(a.id)! : 9999;
    const ob = stepOrderById.has(b.id) ? stepOrderById.get(b.id)! : 9999;
    return oa - ob;
  });
}

/**
 * Refreshes already-obtained collectedItems in a player's progress map whenever an adventure
 * definition is updated, strictly preserving all completed steps, choices, and timestamps
 * and NEVER revealing or adding unobtained items.
 */
export function syncAdventureProgressItemsWithCatalog(
  progressMap: Record<string, AdventureProgressEntry>,
  adventures: AdventureItem[]
): { nextMap: Record<string, AdventureProgressEntry>; changed: boolean } {
  if (!progressMap || !adventures || adventures.length === 0) {
    return { nextMap: progressMap, changed: false };
  }
  const advById = new Map<string, AdventureItem>();
  adventures.forEach((a) => {
    if (a?.id) advById.set(a.id, a);
  });

  let changed = false;
  const nextMap: Record<string, AdventureProgressEntry> = { ...progressMap };

  for (const [advId, entry] of Object.entries(progressMap)) {
    const adv = advById.get(advId);
    if (!adv || !entry) continue;
    const refreshedItems = getResolvedCollectedItems(adv, entry);
    const prevSerialized = JSON.stringify(entry.collectedItems || []);
    const nextSerialized = JSON.stringify(refreshedItems);
    if (prevSerialized !== nextSerialized) {
      changed = true;
      nextMap[advId] = {
        ...entry,
        collectedItems: refreshedItems,
      };
    }
  }

  return { nextMap: changed ? nextMap : progressMap, changed };
}

/**
 * Evaluates all 9 unlock conditions for an adventure step.
 * Admins bypass membership/club access gates, while progression conditions
 * (previous_game_won, required_games_won, required_item, password, unlock_date)
 * always reflect the player's real saved progression.
 */
export function evaluateStepUnlock(
  step: AdventureStep,
  adventure: AdventureItem,
  progress: AdventureProgressEntry | null | undefined,
  context: PlayerAccessContext
): StepUnlockResult {
  const now = context.now ?? Date.now();
  const adventureOwnGameSet = new Set<string>();
  const adventureCompletedGameSet = new Set<string>();
  const globalCompletedGameSet = new Set<string>();
  const addVariantsTo = (target: Set<string>, id?: string) => {
    if (!id) return;
    const raw = String(id).trim();
    if (!raw) return;
    target.add(raw);
    const lower = raw.toLowerCase();
    target.add(lower);
    const stripped = lower.replace(/^game-/, '');
    if (stripped) {
      target.add(stripped);
      target.add(`game-${stripped}`);
    }
  };
  const completedStepSet = new Set<string>(progress?.completedStepIds || []);
  (adventure.steps || []).forEach((s) => {
    if (s.gameId) addVariantsTo(adventureOwnGameSet, s.gameId);
    if (completedStepSet.has(s.id) && s.gameId) {
      addVariantsTo(adventureCompletedGameSet, s.gameId);
    }
  });
  (progress?.completedGameIds || []).forEach((id) => addVariantsTo(adventureCompletedGameSet, id));
  (context.completedGameIds || []).forEach((id) => addVariantsTo(globalCompletedGameSet, id));

  const setHasGame = (target: Set<string>, gameId?: string): boolean => {
    if (!gameId) return false;
    const raw = String(gameId).trim();
    const lower = raw.toLowerCase();
    const stripped = lower.replace(/^game-/, '');
    return (
      target.has(raw) ||
      target.has(lower) ||
      (Boolean(stripped) && (target.has(stripped) || target.has(`game-${stripped}`)))
    );
  };

  // For steps belonging to THIS adventure, strictly require completion within THIS adventure's progress
  // so resetting an adventure never gets overridden by historical standalone scores.
  const hasCompletedAdventureGame = (gameId?: string): boolean =>
    setHasGame(adventureCompletedGameSet, gameId);

  const hasCompletedRequiredGame = (gameId?: string): boolean => {
    if (setHasGame(adventureOwnGameSet, gameId)) {
      return hasCompletedAdventureGame(gameId);
    }
    return hasCompletedAdventureGame(gameId) || setHasGame(globalCompletedGameSet, gameId);
  };

  const collectedItemIds = new Set<string>(
    getResolvedCollectedItems(adventure, progress).map((i) => i.id)
  );
  const passwordUnlockedSet = new Set<string>(progress?.unlockedByPasswordStepIds || []);

  // Adventure-level access guard (bypassed for admins so creators can play subscriber-only adventures)
  if (!context.isAdmin) {
    if (adventure.accessType === 'members' && !context.isLoggedIn) {
      return {
        unlocked: false,
        requiresLogin: true,
        reason: 'Connecte-toi à ton compte membre pour participer à cette aventure.',
      };
    }
    if (adventure.accessType === 'subscribers' && !context.isSubscriber) {
      return {
        unlocked: false,
        requiresSubscriber: true,
        reason: 'Cette aventure est réservée aux membres du Mail Club Sticky.',
      };
    }
    if (adventure.clubFormula && adventure.clubFormula.trim()) {
      const expectedFormula = normalizeCompareText(adventure.clubFormula);
      const actualFormula = normalizeCompareText(context.clubFormula || '');
      if (!context.isSubscriber || (actualFormula && actualFormula !== expectedFormula)) {
        return {
          unlocked: false,
          requiresSubscriber: true,
          reason: `Cette aventure est réservée à la formule « ${adventure.clubFormula} » du Club Sticky.`,
        };
      }
    }
  }

  const stepIdx = adventure.steps.findIndex((s) => s.id === step.id);
  const isFirstOrStartStep =
    stepIdx <= 0 ||
    step.id === adventure.startStepId ||
    step.id === adventure.steps[0]?.id;

  const cond = step.unlockCondition;
  if (!cond || cond.type === 'free' || (isFirstOrStartStep && cond.type === 'previous_game_won')) {
    return { unlocked: true };
  }

  const customMsg = cond.customLockedMessage?.trim();

  switch (cond.type) {
    case 'previous_game_won': {
      if (isFirstOrStartStep) return { unlocked: true };

      // Find steps that point to this step (via nextStepId, branches, or linear predecessor)
      const explicitPredecessors = adventure.steps.filter(
        (s) =>
          s.nextStepId === step.id ||
          (s.branches || []).some((b) => b.targetStepId === step.id)
      );
      const predecessors =
        explicitPredecessors.length > 0 ? explicitPredecessors : [adventure.steps[stepIdx - 1]];

      const anyPredecessorDone = predecessors.some(
        (p) => completedStepSet.has(p.id) || hasCompletedAdventureGame(p.gameId)
      );
      if (anyPredecessorDone) {
        return { unlocked: true };
      }
      return {
        unlocked: false,
        requiredGameIds: predecessors.map((p) => p.gameId),
        reason:
          customMsg ||
          'Termine l’étape précédente de l’aventure pour débloquer celle-ci.',
      };
    }

    case 'required_games_won': {
      const reqIds = (cond.requiredGameIds || []).filter(Boolean);
      const missing = reqIds.filter((id) => !hasCompletedRequiredGame(id));
      if (missing.length === 0) return { unlocked: true };
      return {
        unlocked: false,
        requiredGameIds: missing,
        reason:
          customMsg ||
          (missing.length === 1
            ? 'Tu dois d’abord réussir un jeu prérequis pour ouvrir cette étape.'
            : `Tu dois d’abord réussir ${missing.length} jeux prérequis pour ouvrir cette étape.`),
      };
    }

    case 'unlock_date': {
      if (!cond.unlockDate) return { unlocked: true };
      const targetTs = Date.parse(cond.unlockDate);
      if (Number.isNaN(targetTs) || now >= targetTs) {
        return { unlocked: true };
      }
      const formatted = formatFrenchDateTime(cond.unlockDate);
      return {
        unlocked: false,
        unlockDateFormatted: formatted,
        reason: customMsg || `Cette étape se débloquera le ${formatted}.`,
      };
    }

    case 'password': {
      if (!cond.password || !cond.password.trim()) return { unlocked: true };
      if (passwordUnlockedSet.has(step.id) || completedStepSet.has(step.id)) {
        return { unlocked: true };
      }
      return {
        unlocked: false,
        needsPassword: true,
        passwordHint: cond.passwordHint?.trim() || undefined,
        reason:
          customMsg ||
          'Cette étape est protégée par un mot de passe secret. Entre le code découvert pour l’ouvrir.',
      };
    }

    case 'required_item': {
      if (!cond.requiredItemId) return { unlocked: true };
      if (collectedItemIds.has(cond.requiredItemId)) {
        return { unlocked: true };
      }
      const itemDef = findAllVirtualItemsInAdventure(adventure).find(
        (i) => i.id === cond.requiredItemId
      );
      const itemName = itemDef?.name || 'un objet spécial';
      return {
        unlocked: false,
        missingItemName: itemName,
        reason:
          customMsg ||
          `Il te faut « ${itemName} » dans ton inventaire pour débloquer cette étape.`,
      };
    }

    case 'members_only': {
      if (context.isAdmin || context.isLoggedIn) return { unlocked: true };
      return {
        unlocked: false,
        requiresLogin: true,
        reason:
          customMsg ||
          'Connecte-toi à ton compte gratuit pour débloquer cette étape.',
      };
    }

    case 'club_subscribers_only': {
      if (context.isAdmin || context.isSubscriber) return { unlocked: true };
      return {
        unlocked: false,
        requiresSubscriber: true,
        reason:
          customMsg ||
          'Cette étape est réservée aux abonnés du Mail Club Sticky.',
      };
    }

    case 'club_formula': {
      if (context.isAdmin) return { unlocked: true };
      const targetFormula = (cond.clubFormula || '').trim();
      if (!targetFormula) {
        return context.isSubscriber
          ? { unlocked: true }
          : {
              unlocked: false,
              requiresSubscriber: true,
              reason: customMsg || 'Cette étape est réservée aux abonnés du Mail Club Sticky.',
            };
      }
      const matched =
        context.isSubscriber &&
        (!context.clubFormula ||
          normalizeCompareText(context.clubFormula) === normalizeCompareText(targetFormula));
      if (matched) return { unlocked: true };
      return {
        unlocked: false,
        requiresSubscriber: true,
        reason:
          customMsg ||
          `Cette étape est réservée à la formule « ${targetFormula} » du Club Sticky.`,
      };
    }

    default:
      return { unlocked: true };
  }
}

export interface StandaloneGameAccessResult {
  allowed: boolean;
  reason?: string;
  needsPassword?: boolean;
  passwordHint?: string;
  unlockDateFormatted?: string;
  parentGame?: GameItem;
  lockedAdventure?: AdventureItem;
  lockedStep?: AdventureStep;
}

/**
 * Enforces sequel & adventure unlock rules even when a player opens a game via direct URL (#g=...).
 */
export function checkStandaloneGameAccess(
  game: GameItem,
  allGames: GameItem[],
  adventures: AdventureItem[],
  allProgress: Record<string, AdventureProgressEntry>,
  context: PlayerAccessContext,
  activeAdventure?: AdventureItem | null,
  activeStepId?: string | null
): StandaloneGameAccessResult {
  if (context.isAdmin) {
    return { allowed: true };
  }

  const now = context.now ?? Date.now();
  const completedSet = new Set<string>(context.completedGameIds || []);
  Object.values(allProgress || {}).forEach((p) => {
    (p.completedGameIds || []).forEach((id) => completedSet.add(id));
  });

  // 1. If playing within an explicit adventure context, check that step's unlock condition
  if (activeAdventure) {
    const step = activeStepId
      ? activeAdventure.steps.find((s) => s.id === activeStepId)
      : activeAdventure.steps.find((s) => s.gameId === game.id);
    if (step) {
      const res = evaluateStepUnlock(
        step,
        activeAdventure,
        allProgress[activeAdventure.id],
        { ...context, completedGameIds: Array.from(completedSet), now }
      );
      if (!res.unlocked) {
        return {
          allowed: false,
          reason: res.reason,
          needsPassword: res.needsPassword,
          passwordHint: res.passwordHint,
          unlockDateFormatted: res.unlockDateFormatted,
          lockedAdventure: activeAdventure,
          lockedStep: step,
        };
      }
      return { allowed: true };
    }
  }

  // 2. If game is 'adventure_only', it MUST be unlocked in at least one non-draft adventure
  if (game.visibility === 'adventure_only') {
    const matchingEntries: Array<{ adv: AdventureItem; step: AdventureStep }> = [];
    for (const adv of adventures) {
      if (adv.isDraft) continue;
      for (const s of adv.steps) {
        if (s.gameId === game.id) {
          matchingEntries.push({ adv, step: s });
        }
      }
    }
    if (matchingEntries.length > 0) {
      let firstDenied: StepUnlockResult | null = null;
      let firstEntry = matchingEntries[0];
      for (const entry of matchingEntries) {
        const res = evaluateStepUnlock(
          entry.step,
          entry.adv,
          allProgress[entry.adv.id],
          { ...context, completedGameIds: Array.from(completedSet), now }
        );
        if (res.unlocked) {
          return { allowed: true };
        }
        if (!firstDenied) {
          firstDenied = res;
          firstEntry = entry;
        }
      }
      return {
        allowed: false,
        reason:
          firstDenied?.reason ||
          `Ce jeu fait partie de l’aventure « ${firstEntry.adv.title} ». Débloque cette étape pour y jouer !`,
        needsPassword: firstDenied?.needsPassword,
        passwordHint: firstDenied?.passwordHint,
        unlockDateFormatted: firstDenied?.unlockDateFormatted,
        lockedAdventure: firstEntry.adv,
        lockedStep: firstEntry.step,
      };
    }
  }

  // 3. Check standalone sequel gating (when another game explicitly links to this one with after_success or scheduled_date)
  const parentSequelGames = allGames.filter(
    (g) =>
      g.id !== game.id &&
      !g.isDraft &&
      g.sequel?.enabled &&
      g.sequel.nextGameId === game.id
  );
  if (parentSequelGames.length > 0 && game.visibility !== 'individual') {
    // Check if any parent allows access right now
    let allowedByAny = false;
    let firstReason = '';
    let firstDate: string | undefined;
    let firstParent: GameItem | undefined = parentSequelGames[0];

    for (const parent of parentSequelGames) {
      const seq = parent.sequel!;
      const condOk = seq.unlockCondition === 'always' || completedSet.has(parent.id);
      const dateTs =
        seq.availabilityMode === 'scheduled_date' && seq.availableAt
          ? Date.parse(seq.availableAt)
          : NaN;
      const dateOk = Number.isNaN(dateTs) || now >= dateTs;

      if (condOk && dateOk) {
        allowedByAny = true;
        break;
      }
      if (!firstReason) {
        firstParent = parent;
        if (!condOk) {
          firstReason = `Tu dois d’abord terminer « ${parent.title} » pour débloquer cette suite !`;
        } else if (!dateOk && seq.availableAt) {
          firstDate = formatFrenchDateTime(seq.availableAt);
          firstReason = `Cette suite sera disponible à partir du ${firstDate}.`;
        }
      }
    }

    if (!allowedByAny) {
      return {
        allowed: false,
        reason: firstReason,
        unlockDateFormatted: firstDate,
        parentGame: firstParent,
      };
    }
  }

  return { allowed: true };
}

// ---------------------------------------------------------------------------
// Local & Cloud Progress Persistence (User-Scoped, Never Mixed)
// ---------------------------------------------------------------------------

export function getScopedAdventureStorageKey(ownerKey?: string | null): string {
  const clean = String(ownerKey || '').trim().toLowerCase();
  const scope = clean && clean.includes('@') ? clean : 'guest';
  return `${ADVENTURE_PROGRESS_STORAGE_KEY}_${scope}`;
}

export function loadAllAdventureProgress(
  ownerKey?: string | null
): Record<string, AdventureProgressEntry> {
  try {
    const scopedKey = getScopedAdventureStorageKey(ownerKey);
    const raw = localStorage.getItem(scopedKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return parsed;
      }
    }
    // One-time safe migration from legacy unscoped key ONLY into 'guest'
    const isGuestScope = scopedKey === getScopedAdventureStorageKey('guest');
    if (isGuestScope) {
      const legacyRaw = localStorage.getItem(ADVENTURE_PROGRESS_STORAGE_KEY);
      if (legacyRaw) {
        const parsedLegacy = JSON.parse(legacyRaw);
        if (parsedLegacy && typeof parsedLegacy === 'object') {
          localStorage.setItem(scopedKey, JSON.stringify(parsedLegacy));
          return parsedLegacy;
        }
      }
    }
  } catch (e) {
    console.error('Erreur chargement progression aventures:', e);
  }
  return {};
}

export function saveAllAdventureProgress(
  map: Record<string, AdventureProgressEntry>,
  ownerKey?: string | null
): void {
  try {
    const scopedKey = getScopedAdventureStorageKey(ownerKey);
    localStorage.setItem(scopedKey, JSON.stringify(map));
  } catch (e) {
    console.error('Erreur sauvegarde progression aventures:', e);
  }
}

export function createEmptyAdventureProgress(
  adventureId: string,
  startStepId?: string
): AdventureProgressEntry {
  const now = Date.now();
  return {
    adventureId,
    completedStepIds: [],
    completedGameIds: [],
    unlockedByPasswordStepIds: [],
    collectedItems: [],
    currentStepId: startStepId,
    chosenBranches: {},
    effectivePlaySeconds: 0,
    lastSavedAt: now,
    saveVersion: 1,
    startedAt: now,
    updatedAt: now,
  };
}

export function touchAdventurePlayProgressInMap(
  currentMap: Record<string, AdventureProgressEntry>,
  adventure: AdventureItem,
  stepId: string | undefined,
  deltaEffectiveSeconds: number,
  ownerKey?: string | null
): Record<string, AdventureProgressEntry> {
  const existing =
    currentMap[adventure.id] ||
    createEmptyAdventureProgress(adventure.id, stepId || getAdventureStartStepId(adventure));
  const now = Date.now();
  const updated: AdventureProgressEntry = {
    ...existing,
    currentStepId: stepId || existing.currentStepId || getAdventureStartStepId(adventure),
    effectivePlaySeconds: Math.max(
      existing.effectivePlaySeconds || 0,
      (existing.effectivePlaySeconds || 0) + Math.max(0, Math.round(deltaEffectiveSeconds))
    ),
    lastSavedAt: now,
    updatedAt: now,
    saveVersion: 1,
  };
  const nextMap = { ...currentMap, [adventure.id]: updated };
  saveAllAdventureProgress(nextMap, ownerKey);
  return nextMap;
}

export function markAdventureStepCompletedInMap(
  currentMap: Record<string, AdventureProgressEntry>,
  adventure: AdventureItem,
  stepId: string,
  gameId: string,
  options?: {
    chosenBranchId?: string;
    reachedEndingId?: string;
    ownerKey?: string | null;
    addedPlaySeconds?: number;
  }
): Record<string, AdventureProgressEntry> {
  const existing =
    currentMap[adventure.id] ||
    createEmptyAdventureProgress(adventure.id, getAdventureStartStepId(adventure));

  const step = adventure.steps.find((s) => s.id === stepId);
  const completedStepIds = Array.from(new Set([...existing.completedStepIds, stepId]));
  const completedGameIds = Array.from(new Set([...existing.completedGameIds, gameId]));

  // Award virtual item if step has one (always normalized so all rewardItem fields are preserved)
  const collectedItems = [...(existing.collectedItems || [])];
  const normalizedReward = step ? normalizeRewardItem(step.rewardItem, step.id) : undefined;
  if (normalizedReward && normalizedReward.id) {
    const existingIdx = collectedItems.findIndex((i) => i.id === normalizedReward.id);
    if (existingIdx === -1) {
      collectedItems.push({ ...normalizedReward });
    } else {
      collectedItems[existingIdx] = { ...collectedItems[existingIdx], ...normalizedReward };
    }
  }

  const chosenBranches = { ...(existing.chosenBranches || {}) };
  let nextStepId: string | undefined = existing.currentStepId;
  let reachedEndingId = options?.reachedEndingId || existing.reachedEndingId;

  if (options?.chosenBranchId && step?.branches) {
    chosenBranches[stepId] = options.chosenBranchId;
    const choice = step.branches.find((b) => b.id === options.chosenBranchId);
    if (choice?.targetStepId) {
      nextStepId = choice.targetStepId;
    } else if (choice?.targetEndingId) {
      reachedEndingId = choice.targetEndingId;
    }
  } else if (step) {
    if (step.endingId) {
      reachedEndingId = step.endingId;
    } else if (!step.branches || step.branches.length === 0) {
      const nextStep = getDefaultNextStepForStep(adventure, stepId);
      // Replay safety: Do NOT regress currentStepId if an existing further step was already reached or current
      const currentStepIdx = existing.currentStepId
        ? adventure.steps.findIndex((s) => s.id === existing.currentStepId)
        : -1;
      const candidateNextIdx = nextStep
        ? adventure.steps.findIndex((s) => s.id === nextStep.id)
        : -1;

      if (currentStepIdx > candidateNextIdx && existing.currentStepId) {
        nextStepId = existing.currentStepId;
      } else if (nextStep) {
        nextStepId = nextStep.id;
      } else {
        // Reached natural end of linear adventure
        nextStepId = stepId;
      }
    }
  }

  // Check if adventure is completed (either reached an explicit ending, or completed final step without branches)
  const isTerminalLinearStep =
    step &&
    (!step.branches || step.branches.length === 0) &&
    !getDefaultNextStepForStep(adventure, stepId);
  const now = Date.now();
  const completedAt =
    reachedEndingId || isTerminalLinearStep ? existing.completedAt || now : existing.completedAt;

  const updated: AdventureProgressEntry = {
    ...existing,
    completedStepIds,
    completedGameIds,
    collectedItems,
    chosenBranches,
    currentStepId: nextStepId,
    reachedEndingId,
    effectivePlaySeconds:
      (existing.effectivePlaySeconds || 0) + Math.max(0, Math.round(options?.addedPlaySeconds || 0)),
    lastSavedAt: now,
    saveVersion: 1,
    updatedAt: now,
    completedAt,
  };

  const nextMap = { ...currentMap, [adventure.id]: updated };
  saveAllAdventureProgress(nextMap, options?.ownerKey);
  return nextMap;
}

export function unlockStepPasswordInMap(
  currentMap: Record<string, AdventureProgressEntry>,
  adventure: AdventureItem,
  stepId: string,
  enteredPassword: string,
  ownerKey?: string | null
): { success: boolean; nextMap: Record<string, AdventureProgressEntry> } {
  const step = adventure.steps.find((s) => s.id === stepId);
  const expected = step?.unlockCondition?.password || '';
  if (!expected.trim()) {
    return { success: true, nextMap: currentMap };
  }
  if (normalizeCompareText(enteredPassword) !== normalizeCompareText(expected)) {
    return { success: false, nextMap: currentMap };
  }
  const existing =
    currentMap[adventure.id] ||
    createEmptyAdventureProgress(adventure.id, getAdventureStartStepId(adventure));
  const unlockedByPasswordStepIds = Array.from(
    new Set([...(existing.unlockedByPasswordStepIds || []), stepId])
  );
  const now = Date.now();
  const nextMap = {
    ...currentMap,
    [adventure.id]: {
      ...existing,
      unlockedByPasswordStepIds,
      lastSavedAt: now,
      updatedAt: now,
    },
  };
  saveAllAdventureProgress(nextMap, ownerKey);
  return { success: true, nextMap };
}

export function resetAdventureProgressInMap(
  currentMap: Record<string, AdventureProgressEntry>,
  adventureId: string,
  ownerKey?: string | null
): Record<string, AdventureProgressEntry> {
  const nextMap = { ...currentMap };
  delete nextMap[adventureId];
  saveAllAdventureProgress(nextMap, ownerKey);

  // Also purge this adventureId from guest & legacy unscoped storage so nothing can resurrect it
  try {
    const cleanOwnerKey = getScopedAdventureStorageKey(ownerKey);
    const guestKey = getScopedAdventureStorageKey('guest');
    const keysToClean = [guestKey, ADVENTURE_PROGRESS_STORAGE_KEY].filter(
      (k) => k !== cleanOwnerKey
    );
    for (const k of keysToClean) {
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && adventureId in parsed) {
        delete parsed[adventureId];
        localStorage.setItem(k, JSON.stringify(parsed));
      }
    }
  } catch {}

  return nextMap;
}

export async function deleteAdventureProgressInFirestore(
  userEmail: string,
  adventureId: string
): Promise<void> {
  if (!userEmail || !userEmail.includes('@') || !adventureId) return;
  const cleanEmail = userEmail.trim().toLowerCase();
  const authedEmail = (auth.currentUser?.email || '').trim().toLowerCase();
  if (
    !authedEmail ||
    (authedEmail !== cleanEmail &&
      authedEmail !== 'stickyandkawaii@gmail.com' &&
      authedEmail !== 'gruyere59@gmail.com')
  ) {
    return;
  }
  try {
    await updateDoc(doc(db, 'subscribers', cleanEmail), {
      [`adventureProgress.${adventureId}`]: deleteField(),
      lastActive: Date.now(),
    });
  } catch (e) {
    console.warn('Suppression progression aventure Firestore ignorée:', e);
  }
}

export async function pushAdventureProgressToFirestore(
  userEmail: string,
  progressMap: Record<string, AdventureProgressEntry>
): Promise<void> {
  if (!userEmail || !userEmail.includes('@')) return;
  const cleanEmail = userEmail.trim().toLowerCase();
  const authedEmail = (auth.currentUser?.email || '').trim().toLowerCase();
  if (
    !authedEmail ||
    (authedEmail !== cleanEmail &&
      authedEmail !== 'stickyandkawaii@gmail.com' &&
      authedEmail !== 'gruyere59@gmail.com')
  ) {
    return;
  }
  try {
    await updateDoc(doc(db, 'subscribers', cleanEmail), {
      adventureProgress: progressMap,
      lastActive: Date.now(),
    });
  } catch (err) {
    // Fallback if doc doesn't exist yet
    try {
      const cleanEmail = userEmail.trim().toLowerCase();
      await setDoc(
        doc(db, 'subscribers', cleanEmail),
        {
          email: cleanEmail,
          adventureProgress: progressMap,
          lastActive: Date.now(),
        },
        { merge: true }
      );
    } catch (e) {
      console.warn('Synchronisation progression aventure Firestore ignorée:', e);
    }
  }
}

export function mergeAdventureProgressMaps(
  localMap: Record<string, AdventureProgressEntry>,
  cloudMap?: Record<string, AdventureProgressEntry> | null
): Record<string, AdventureProgressEntry> {
  if (!cloudMap || typeof cloudMap !== 'object') return localMap;
  const merged: Record<string, AdventureProgressEntry> = { ...localMap };
  for (const [advId, cloudEntry] of Object.entries(cloudMap)) {
    const localEntry = merged[advId];
    if (!localEntry) {
      merged[advId] = cloudEntry;
    } else {
      const localStepsCount = (localEntry.completedStepIds || []).length;
      const cloudStepsCount = (cloudEntry.completedStepIds || []).length;
      const preferCloud =
        cloudStepsCount !== localStepsCount
          ? cloudStepsCount > localStepsCount
          : (cloudEntry.updatedAt || 0) >= (localEntry.updatedAt || 0);
      const itemMap = new Map<string, AdventureVirtualItem>();
      [...(localEntry.collectedItems || []), ...(cloudEntry.collectedItems || [])].forEach(
        (it) => {
          if (it?.id) itemMap.set(it.id, it);
        }
      );
      merged[advId] = {
        ...(preferCloud ? cloudEntry : localEntry),
        completedStepIds: Array.from(
          new Set([
            ...(localEntry.completedStepIds || []),
            ...(cloudEntry.completedStepIds || []),
          ])
        ),
        completedGameIds: Array.from(
          new Set([
            ...(localEntry.completedGameIds || []),
            ...(cloudEntry.completedGameIds || []),
          ])
        ),
        unlockedByPasswordStepIds: Array.from(
          new Set([
            ...(localEntry.unlockedByPasswordStepIds || []),
            ...(cloudEntry.unlockedByPasswordStepIds || []),
          ])
        ),
        collectedItems: Array.from(itemMap.values()),
        chosenBranches: {
          ...(localEntry.chosenBranches || {}),
          ...(cloudEntry.chosenBranches || {}),
        },
        effectivePlaySeconds: Math.max(
          localEntry.effectivePlaySeconds || 0,
          cloudEntry.effectivePlaySeconds || 0
        ),
        lastSavedAt: Math.max(localEntry.lastSavedAt || 0, cloudEntry.lastSavedAt || 0),
        updatedAt: Math.max(localEntry.updatedAt || 0, cloudEntry.updatedAt || 0),
      };
    }
  }
  return merged;
}

// ---------------------------------------------------------------------------
// Adventures Catalog Storage (localStorage + Firestore)
// ---------------------------------------------------------------------------

export function loadAdventuresFromStorage(): AdventureItem[] {
  try {
    const raw = localStorage.getItem(ADVENTURES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAdventuresToStorage(adventures: AdventureItem[]): void {
  try {
    localStorage.setItem(ADVENTURES_STORAGE_KEY, JSON.stringify(adventures));
  } catch (e) {
    console.error('Erreur sauvegarde aventures locales:', e);
  }
}

export async function fetchAdventuresFromFirestore(): Promise<AdventureItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'adventures'), limit(100)));
    const list: AdventureItem[] = [];
    snap.forEach((d) => {
      const raw = deserializeFromFirestore(d.data()) as AdventureItem;
      if (raw && raw.id && raw.title) {
        list.push(raw);
      }
    });
    list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    return list;
  } catch (e) {
    console.warn('Lecture aventures Firestore impossible (repli local):', e);
    return [];
  }
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value as Record<string, any>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

const LEGACY_ADVENTURE_FIRESTORE_KEYS = new Set([
  'id', 'shortCode', 'title', 'description', 'coverImageUrl',
  'difficulty', 'estimatedDuration', 'accessType', 'requiredClubFormulas',
  'isDraft', 'hideFutureStepTitles', 'prologue', 'epilogue', 'epilogueImageUrl',
  'finalRewardLabel', 'finalRewardCode', 'finalRewardImageUrl',
  'startStepId', 'steps', 'endings', 'themeColor', 'mapTheme',
  'mapBackgroundImageUrl', 'mapBackgroundColor', 'createdAt', 'updatedAt',
]);

export async function saveAdventureToFirestore(adventure: AdventureItem): Promise<void> {
  const cleaned = stripUndefinedDeep(adventure);
  try {
    await setDoc(doc(db, 'adventures', adventure.id), cleaned, { merge: true });
  } catch (err: any) {
    const code = String(err?.code || err?.message || '').toLowerCase();
    if (code.includes('permission')) {
      const legacySafe: Record<string, any> = {};
      for (const [k, v] of Object.entries(cleaned as Record<string, any>)) {
        if (LEGACY_ADVENTURE_FIRESTORE_KEYS.has(k) && v !== undefined) {
          legacySafe[k] = v;
        }
      }
      await setDoc(doc(db, 'adventures', adventure.id), legacySafe, { merge: true });
      return;
    }
    throw err;
  }
}

export async function deleteAdventureFromFirestore(adventureId: string): Promise<void> {
  await deleteDoc(doc(db, 'adventures', adventureId));
}

// ---------------------------------------------------------------------------
// Strict Single-File JSON Export & Validation / Import Engine
// ---------------------------------------------------------------------------

export function exportAdventureBundleJson(
  adventure: AdventureItem,
  allGames: GameItem[]
): AdventureImportPayload & { exportedAt: string } {
  const referencedIds = new Set<string>();
  adventure.steps.forEach((s) => {
    if (s.gameId) referencedIds.add(s.gameId);
    (s.unlockCondition?.requiredGameIds || []).forEach((id) => referencedIds.add(id));
  });

  const games = allGames.filter((g) => referencedIds.has(g.id));
  return {
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    adventure,
    games,
  };
}

const KNOWN_GAME_TYPES = new Set<string>([
  'wordsearch', 'quiz', 'hangman', 'crossword', 'scramble', 'memory',
  'flashcards', 'association', 'categorization', 'sudoku', 'mathpuzzle',
  'sorting', 'coded_phrase', 'cryptogram', 'decomposer', 'bingo', 'typing',
  'slidingpuzzle', 'logigramme', 'nonogram', 'takuzu', 'kakuro', 'secret_code',
  'maze', 'odd_one_out', 'acrostic', 'phrase', 'strands', 'spot_difference',
  'hidden_objects', 'digital_lock', 'treasure_hunt', 'maze_quiz', 'fortune_wheel',
  'logical_sequence', 'true_false', 'who_am_i', 'battleship', 'magic_square',
  'hitori', 'futoshiki', 'hashi', 'slitherlink', 'shadow_match', 'text_ajoure', 'fenetres',
]);

/**
 * Strictly validates an embedded game's data payload so we NEVER silently fall back to demo content.
 */
export function validateEmbeddedGameStrict(
  rawGame: Partial<GameItem>,
  index: number
): AdventureValidationIssue[] {
  const issues: AdventureValidationIssue[] = [];
  const label = rawGame.title || rawGame.id || `Jeu #${index + 1}`;

  if (!rawGame || typeof rawGame !== 'object') {
    issues.push({
      level: 'error',
      code: 'GAME_INVALID_OBJECT',
      message: `Le jeu #${index + 1} n’est pas un objet JSON valide.`,
    });
    return issues;
  }
  if (!rawGame.id || typeof rawGame.id !== 'string' || !rawGame.id.trim()) {
    issues.push({
      level: 'error',
      code: 'GAME_MISSING_ID',
      target: label,
      message: `Le jeu « ${label} » ne possède pas d’identifiant "id".`,
    });
  }
  if (!rawGame.title || typeof rawGame.title !== 'string' || !rawGame.title.trim()) {
    issues.push({
      level: 'error',
      code: 'GAME_MISSING_TITLE',
      target: label,
      message: `Le jeu « ${label} » ne possède pas de titre ("title").`,
    });
  }
  if (!rawGame.gameType || !KNOWN_GAME_TYPES.has(rawGame.gameType)) {
    issues.push({
      level: 'error',
      code: 'GAME_UNKNOWN_TYPE',
      target: label,
      message: `Le jeu « ${label} » utilise un type de jeu inconnu : « ${String(rawGame.gameType || '')} ».`,
    });
    return issues;
  }

  const data = rawGame.data;
  if (!data || typeof data !== 'object') {
    issues.push({
      level: 'error',
      code: 'GAME_MISSING_DATA',
      target: label,
      message: `Le jeu « ${label} » (${rawGame.gameType}) ne contient aucune donnée jouable ("data").`,
    });
    return issues;
  }

  switch (rawGame.gameType as GameType) {
    case 'maze':
    case 'maze_quiz': {
      const check = parseAndValidateMazeData(data, {
        title: rawGame.title,
        description: rawGame.description,
      });
      if (check.status === 'invalid') {
        issues.push({
          level: 'error',
          code: 'MAZE_INVALID_DATA',
          target: label,
          message: `Labyrinthe « ${label} » invalide : ${check.errors.join(' ; ')}`,
        });
      }
      break;
    }
    case 'who_am_i': {
      const hasAnswer = typeof data.answer === 'string' && data.answer.trim().length > 0;
      const hasClues =
        Array.isArray(data.clues) &&
        data.clues.filter((c: unknown) => typeof c === 'string' && c.trim().length > 0).length > 0;
      const hasLegacyRounds = Array.isArray(data.rounds) && data.rounds.length > 0;
      if ((!hasAnswer || !hasClues) && !hasLegacyRounds) {
        issues.push({
          level: 'error',
          code: 'WHO_AM_I_INVALID',
          target: label,
          message: `« Qui suis-je ? » (${label}) doit contenir "answer" et au moins un indice non vide dans "clues".`,
        });
      }
      break;
    }
    case 'coded_phrase':
    case 'phrase':
    case 'cryptogram': {
      const phrase = data.text || data.phrase || data.sentence || '';
      if (typeof phrase !== 'string' || phrase.trim().length < 3) {
        issues.push({
          level: 'error',
          code: 'CODED_PHRASE_INVALID',
          target: label,
          message: `Le jeu « ${label} » (${rawGame.gameType}) doit contenir une phrase valide dans "data.text" ou "data.phrase".`,
        });
      }
      break;
    }
    case 'wordsearch': {
      if (!Array.isArray(data.words) || data.words.filter((w: unknown) => typeof w === 'string' && w.trim().length >= 2).length === 0) {
        issues.push({
          level: 'error',
          code: 'WORDSEARCH_INVALID',
          target: label,
          message: `Mots mêlés « ${label} » doit contenir un tableau "data.words" avec au moins un mot.`,
        });
      }
      break;
    }
    case 'logigramme': {
      const cats = Array.isArray(data.categories) ? data.categories : [];
      const diffs = data.difficulties;
      const hasClues =
        (diffs && Object.values(diffs).some((cfg: any) => cfg?.enabled && Array.isArray(cfg.clues) && cfg.clues.length > 0)) ||
        (Array.isArray(data.clues) && data.clues.length > 0);
      if (cats.length < 2 || !hasClues) {
        issues.push({
          level: 'error',
          code: 'LOGIGRAMME_INVALID',
          target: label,
          message: `Logigramme « ${label} » doit contenir au moins 2 catégories et des indices configurés.`,
        });
      }
      break;
    }
    case 'quiz': {
      if (!Array.isArray(data.questions) || data.questions.length === 0) {
        issues.push({
          level: 'error',
          code: 'QUIZ_INVALID',
          target: label,
          message: `Quiz « ${label} » doit contenir au moins une question dans "data.questions".`,
        });
      }
      break;
    }
    case 'secret_code':
    case 'digital_lock': {
      const code = data.secretCode || data.code || data.answer || '';
      const isArrayCode = Array.isArray(code) && code.length > 0;
      const isStringCode = typeof code === 'string' && code.trim().length > 0;
      const isNumberCode = typeof code === 'number';
      if (!isArrayCode && !isStringCode && !isNumberCode) {
        issues.push({
          level: 'error',
          code: 'SECRET_CODE_INVALID',
          target: label,
          message: `Code secret « ${label} » doit définir "data.code" ou "data.secretCode" valide.`,
        });
      }
      break;
    }
    case 'true_false': {
      const list = data.items || data.questions || data.statements;
      if (!Array.isArray(list) || list.length === 0) {
        issues.push({
          level: 'error',
          code: 'TRUE_FALSE_INVALID',
          target: label,
          message: `Vrai ou Faux « ${label} » doit contenir des affirmations dans "data.items", "data.questions" ou "data.statements".`,
        });
      }
      break;
    }
    case 'hangman': {
      const word = data.word || (Array.isArray(data.words) && data.words[0]) || (Array.isArray(data) && data[0]?.word);
      if (!word || String(word).trim().length < 2) {
        issues.push({
          level: 'error',
          code: 'HANGMAN_INVALID',
          target: label,
          message: `Pendu « ${label} » doit contenir "data.word" ou "data.words".`,
        });
      }
      break;
    }
    case 'memory': {
      const pairs = data.cards || data.pairs || data.items || (Array.isArray(data) ? data : []);
      if (!Array.isArray(pairs) || pairs.length < 2) {
        issues.push({
          level: 'error',
          code: 'PAIRS_INVALID',
          target: label,
          message: `Le jeu « ${label} » (memory) doit contenir au moins 2 paires.`,
        });
      }
      break;
    }
    case 'association': {
      const pairs = data.pairs || data.items || (Array.isArray(data) ? data : []);
      if (!Array.isArray(pairs) || pairs.length < 2) {
        issues.push({
          level: 'error',
          code: 'PAIRS_INVALID',
          target: label,
          message: `Le jeu « ${label} » (association) doit contenir au moins 2 paires dans "data.pairs".`,
        });
      }
      break;
    }
    case 'nonogram': {
      const grid = data.solution || data.grid;
      if (!Array.isArray(grid) || grid.length === 0) {
        issues.push({
          level: 'error',
          code: 'NONOGRAM_INVALID',
          target: label,
          message: `Nonogramme « ${label} » doit contenir une grille "data.solution" ou "data.grid".`,
        });
      }
      break;
    }
    case 'odd_one_out': {
      const rounds = data.rounds || data.groups || data.items;
      if (!Array.isArray(rounds) || rounds.length === 0) {
        issues.push({
          level: 'error',
          code: 'ODD_ONE_OUT_INVALID',
          target: label,
          message: `Intrus « ${label} » doit contenir des manches dans "data.rounds".`,
        });
      }
      break;
    }
    case 'logical_sequence': {
      const seqs = data.sequences || data.questions || data.items;
      if (!Array.isArray(seqs) || seqs.length === 0) {
        issues.push({
          level: 'error',
          code: 'LOGICAL_SEQUENCE_INVALID',
          target: label,
          message: `Suite logique « ${label} » doit contenir des suites dans "data.sequences".`,
        });
      }
      break;
    }
    default: {
      if (Object.keys(data).length === 0) {
        issues.push({
          level: 'error',
          code: 'GAME_EMPTY_DATA',
          target: label,
          message: `Le jeu « ${label} » (${rawGame.gameType}) a un objet "data" vide.`,
        });
      }
      break;
    }
  }

  return issues;
}

export interface PreparedAdventureImportResult {
  report: AdventureValidationReport;
  preparedAdventure?: AdventureItem;
  preparedGames?: GameItem[];
}

export function validateAndPrepareAdventureImport(
  rawInput: string | AdventureImportPayload,
  existingGames: GameItem[],
  existingAdventures: AdventureItem[]
): PreparedAdventureImportResult {
  const errors: AdventureValidationIssue[] = [];
  const warnings: AdventureValidationIssue[] = [];
  const conflicts: AdventureValidationReport['conflicts'] = [];

  let payload: AdventureImportPayload;
  if (typeof rawInput === 'string') {
    try {
      payload = JSON.parse(rawInput);
    } catch (e: any) {
      return {
        report: {
          valid: false,
          errors: [
            {
              level: 'error',
              code: 'JSON_SYNTAX_ERROR',
              message: `Le fichier JSON est invalide : ${e?.message || 'erreur de syntaxe'}.`,
            },
          ],
          warnings: [],
          conflicts: [],
          summary: {
            adventureTitle: 'Inconnu',
            stepsCount: 0,
            embeddedGamesCount: 0,
            branchesCount: 0,
            endingsCount: 0,
            virtualItemsCount: 0,
            reachableEndingsCount: 0,
          },
        },
      };
    }
  } else {
    payload = rawInput;
  }

  if (!payload || typeof payload !== 'object' || !payload.adventure) {
    errors.push({
      level: 'error',
      code: 'MISSING_ADVENTURE_ROOT',
      message: 'Le JSON doit contenir un objet racine "adventure" et un tableau "games".',
    });
    return {
      report: {
        valid: false,
        errors,
        warnings,
        conflicts,
        summary: {
          adventureTitle: 'Inconnu',
          stepsCount: 0,
          embeddedGamesCount: 0,
          branchesCount: 0,
          endingsCount: 0,
          virtualItemsCount: 0,
          reachableEndingsCount: 0,
        },
      },
    };
  }

  const rawAdv = payload.adventure;
  const rawGames = Array.isArray(payload.games) ? payload.games : [];

  if (!rawAdv.title || !String(rawAdv.title).trim()) {
    errors.push({
      level: 'error',
      code: 'ADV_MISSING_TITLE',
      message: 'L’aventure doit avoir un titre ("adventure.title").',
    });
  }

  const steps: AdventureStep[] = Array.isArray(rawAdv.steps) ? rawAdv.steps : [];
  if (steps.length === 0) {
    errors.push({
      level: 'error',
      code: 'ADV_NO_STEPS',
      message: 'L’aventure doit contenir au moins une étape dans "adventure.steps".',
    });
  }

  // 1. Validate every embedded game strictly
  const embeddedGameIds = new Set<string>();
  rawGames.forEach((g, idx) => {
    const gameIssues = validateEmbeddedGameStrict(g, idx);
    gameIssues.forEach((iss) => {
      if (iss.level === 'error') errors.push(iss);
      else warnings.push(iss);
    });
    if (g?.id) {
      if (embeddedGameIds.has(g.id)) {
        errors.push({
          level: 'error',
          code: 'DUPLICATE_EMBEDDED_GAME_ID',
          target: g.id,
          message: `L’identifiant de jeu « ${g.id} » apparaît plusieurs fois dans le fichier JSON.`,
        });
      }
      embeddedGameIds.add(g.id);
    }
  });

  const existingGameById = new Map(existingGames.map((g) => [g.id, g]));
  const allAvailableGameIds = new Set<string>([
    ...existingGameById.keys(),
    ...embeddedGameIds,
  ]);

  // 2. Validate steps, IDs, game references, branches, endings, virtual items
  const stepById = new Map<string, AdventureStep>();
  steps.forEach((s, idx) => {
    if (!s.id || !String(s.id).trim()) {
      errors.push({
        level: 'error',
        code: 'STEP_MISSING_ID',
        message: `L’étape #${idx + 1} ne possède pas d’identifiant "id".`,
      });
      return;
    }
    if (stepById.has(s.id)) {
      errors.push({
        level: 'error',
        code: 'DUPLICATE_STEP_ID',
        target: s.id,
        message: `L’identifiant d’étape « ${s.id} » est en doublon.`,
      });
    }
    stepById.set(s.id, s);

    if (!s.gameId || !allAvailableGameIds.has(s.gameId)) {
      errors.push({
        level: 'error',
        code: 'STEP_UNKNOWN_GAME',
        target: s.id,
        message: `L’étape « ${s.titleOverride || s.id} » référence un jeu introuvable : « ${s.gameId || 'vide'} ».`,
      });
    }
  });

  const endings: AdventureEnding[] = Array.isArray(rawAdv.endings) ? rawAdv.endings : [];
  const endingById = new Map(endings.map((e) => [e.id, e]));

  const itemAwardedByStep = new Map<string, string>(); // itemId -> stepId
  const virtualItemCountSet = new Set<string>();
  steps.forEach((s) => {
    const normItem = normalizeRewardItem(s.rewardItem, s.id);
    if (normItem?.id) {
      virtualItemCountSet.add(normItem.id);
      itemAwardedByStep.set(normItem.id, s.id);
    }
  });

  // Check references inside steps
  let branchesCount = 0;
  steps.forEach((s) => {
    if (s.nextStepId && !stepById.has(s.nextStepId)) {
      errors.push({
        level: 'error',
        code: 'INVALID_NEXT_STEP',
        target: s.id,
        message: `L’étape « ${s.id} » pointe vers une étape suivante inexistante : « ${s.nextStepId} ».`,
      });
    }
    if (s.endingId && !endingById.has(s.endingId)) {
      errors.push({
        level: 'error',
        code: 'INVALID_STEP_ENDING',
        target: s.id,
        message: `L’étape « ${s.id} » pointe vers une fin inexistante : « ${s.endingId} ».`,
      });
    }
    if (Array.isArray(s.branches)) {
      branchesCount += s.branches.length;
      s.branches.forEach((b: AdventureBranchChoice, bIdx: number) => {
        if (!b.label || !b.label.trim()) {
          errors.push({
            level: 'error',
            code: 'BRANCH_MISSING_LABEL',
            target: s.id,
            message: `Le choix #${bIdx + 1} de l’étape « ${s.id} » doit avoir un libellé ("label").`,
          });
        }
        if (!b.targetStepId && !b.targetEndingId) {
          errors.push({
            level: 'error',
            code: 'BRANCH_MISSING_TARGET',
            target: s.id,
            message: `Le choix « ${b.label || bIdx + 1} » de l’étape « ${s.id} » doit pointer vers un "targetStepId" ou un "targetEndingId".`,
          });
        }
        if (b.targetStepId && !stepById.has(b.targetStepId)) {
          errors.push({
            level: 'error',
            code: 'BRANCH_UNKNOWN_STEP',
            target: s.id,
            message: `Le choix « ${b.label} » pointe vers une étape inexistante : « ${b.targetStepId} ».`,
          });
        }
        if (b.targetEndingId && !endingById.has(b.targetEndingId)) {
          errors.push({
            level: 'error',
            code: 'BRANCH_UNKNOWN_ENDING',
            target: s.id,
            message: `Le choix « ${b.label} » pointe vers une fin inexistante : « ${b.targetEndingId} ».`,
          });
        }
      });
    }

    // Unlock condition coherence
    const cond = s.unlockCondition;
    if (cond) {
      if (cond.type === 'required_games_won') {
        const reqs = cond.requiredGameIds || [];
        if (reqs.length === 0) {
          warnings.push({
            level: 'warning',
            code: 'UNLOCK_EMPTY_REQUIRED_GAMES',
            target: s.id,
            message: `L’étape « ${s.id} » utilise "required_games_won" sans aucun jeu spécifié.`,
          });
        }
        reqs.forEach((rg) => {
          if (!allAvailableGameIds.has(rg)) {
            errors.push({
              level: 'error',
              code: 'UNLOCK_UNKNOWN_GAME',
              target: s.id,
              message: `L’étape « ${s.id} » exige la réussite d’un jeu inexistant : « ${rg} ».`,
            });
          }
          if (rg === s.gameId) {
            errors.push({
              level: 'error',
              code: 'UNLOCK_SELF_DEADLOCK',
              target: s.id,
              message: `Blocage détecté : l’étape « ${s.id} » exige de réussir son propre jeu avant d’y accéder.`,
            });
          }
        });
      }
      if (cond.type === 'password' && (!cond.password || !cond.password.trim())) {
        errors.push({
          level: 'error',
          code: 'UNLOCK_MISSING_PASSWORD',
          target: s.id,
          message: `L’étape « ${s.id} » exige un mot de passe mais "unlockCondition.password" est vide.`,
        });
      }
      if (cond.type === 'unlock_date' && (!cond.unlockDate || Number.isNaN(Date.parse(cond.unlockDate)))) {
        errors.push({
          level: 'error',
          code: 'UNLOCK_INVALID_DATE',
          target: s.id,
          message: `L’étape « ${s.id} » possède une date de déblocage invalide : « ${cond.unlockDate || ''} ».`,
        });
      }
      if (cond.type === 'required_item') {
        if (!cond.requiredItemId || !itemAwardedByStep.has(cond.requiredItemId)) {
          errors.push({
            level: 'error',
            code: 'UNLOCK_UNOBTAINABLE_ITEM',
            target: s.id,
            message: `Blocage détecté : l’étape « ${s.id} » exige l’objet « ${cond.requiredItemId || 'inconnu'} » qui n’est offert par aucune étape de l’aventure.`,
          });
        } else if (itemAwardedByStep.get(cond.requiredItemId) === s.id) {
          errors.push({
            level: 'error',
            code: 'UNLOCK_SELF_ITEM_DEADLOCK',
            target: s.id,
            message: `Blocage détecté : l’étape « ${s.id} » exige un objet qu’elle est la seule à offrir.`,
          });
        }
      }
    }
  });

  // 3. Graph reachability, infinite loop detection & reachable endings
  const startId =
    rawAdv.startStepId && stepById.has(rawAdv.startStepId)
      ? rawAdv.startStepId
      : steps[0]?.id;

  if (rawAdv.startStepId && !stepById.has(rawAdv.startStepId)) {
    errors.push({
      level: 'error',
      code: 'INVALID_START_STEP',
      message: `L’étape de départ "startStepId" (« ${rawAdv.startStepId} ») n’existe pas dans "steps".`,
    });
  }

  const getOutgoingStepIds = (s: AdventureStep): string[] => {
    const out: string[] = [];
    if (s.branches && s.branches.length > 0) {
      s.branches.forEach((b) => {
        if (b.targetStepId && stepById.has(b.targetStepId)) out.push(b.targetStepId);
      });
    } else if (s.nextStepId && stepById.has(s.nextStepId)) {
      out.push(s.nextStepId);
    } else if (!s.endingId) {
      const idx = steps.findIndex((st) => st.id === s.id);
      if (idx >= 0 && idx + 1 < steps.length) {
        out.push(steps[idx + 1].id);
      }
    }
    return out;
  };

  const isTerminalStep = (s: AdventureStep): boolean => {
    if (s.endingId) return true;
    if (s.branches && s.branches.length > 0) {
      return s.branches.some((b) => Boolean(b.targetEndingId));
    }
    return getOutgoingStepIds(s).length === 0;
  };

  const reachableSteps = new Set<string>();
  const reachableEndings = new Set<string>();

  if (startId) {
    const queue: string[] = [startId];
    reachableSteps.add(startId);

    while (queue.length > 0) {
      const currId = queue.shift()!;
      const curr = stepById.get(currId);
      if (!curr) continue;

      if (curr.endingId && endingById.has(curr.endingId)) {
        reachableEndings.add(curr.endingId);
      }
      if (curr.branches && curr.branches.length > 0) {
        curr.branches.forEach((b) => {
          if (b.targetEndingId && endingById.has(b.targetEndingId)) {
            reachableEndings.add(b.targetEndingId);
          }
        });
      }
      const outs = getOutgoingStepIds(curr);
      if (outs.length === 0 && !curr.endingId && !(curr.branches && curr.branches.length > 0)) {
        reachableEndings.add('__default_epilogue__');
      }
      for (const nextId of outs) {
        if (!reachableSteps.has(nextId)) {
          reachableSteps.add(nextId);
          queue.push(nextId);
        }
      }
    }

    // Warn on unreachable steps
    steps.forEach((s) => {
      if (!reachableSteps.has(s.id)) {
        warnings.push({
          level: 'warning',
          code: 'UNREACHABLE_STEP',
          target: s.id,
          message: `L’étape « ${s.titleOverride || s.id} » n’est pas atteignable depuis le début de l’aventure.`,
        });
      }
    });

    // Warn on unreachable endings
    endings.forEach((e) => {
      if (!reachableEndings.has(e.id)) {
        warnings.push({
          level: 'warning',
          code: 'UNREACHABLE_ENDING',
          target: e.id,
          message: `La fin « ${e.title || e.id} » n’est reliée à aucune étape atteignable.`,
        });
      }
    });

    // Reverse BFS from terminal nodes to detect trapped cycles (unintended infinite loops)
    const canReachExit = new Set<string>();
    steps.forEach((s) => {
      if (isTerminalStep(s)) canReachExit.add(s.id);
    });
    let changed = true;
    while (changed) {
      changed = false;
      for (const s of steps) {
        if (canReachExit.has(s.id)) continue;
        if (getOutgoingStepIds(s).some((nxt) => canReachExit.has(nxt))) {
          canReachExit.add(s.id);
          changed = true;
        }
      }
    }

    if (reachableEndings.size === 0 || !canReachExit.has(startId)) {
      errors.push({
        level: 'error',
        code: 'INFINITE_LOOP_OR_NO_ENDING',
        message:
          'Aucune fin n’est atteignable depuis le début de l’aventure (boucle infinie ou impasse détectée).',
      });
    } else {
      steps.forEach((s) => {
        if (reachableSteps.has(s.id) && !canReachExit.has(s.id)) {
          errors.push({
            level: 'error',
            code: 'STEP_TRAPPED_IN_CYCLE',
            target: s.id,
            message: `Boucle infinie involontaire détectée : depuis l’étape « ${s.titleOverride || s.id} », aucune fin n’est atteignable.`,
          });
        }
      });
    }

    // Check required_item deadlock: can the player reach the step that awards the item WITHOUT passing through the locked step?
    steps.forEach((lockedStep) => {
      const reqItemId =
        lockedStep.unlockCondition?.type === 'required_item'
          ? lockedStep.unlockCondition.requiredItemId
          : undefined;
      if (!reqItemId) return;
      const giverStepId = itemAwardedByStep.get(reqItemId);
      if (!giverStepId || giverStepId === lockedStep.id) return;

      // BFS avoiding lockedStep.id
      const visitedWithoutLock = new Set<string>();
      if (startId !== lockedStep.id) {
        const q = [startId];
        visitedWithoutLock.add(startId);
        while (q.length > 0) {
          const cid = q.shift()!;
          const cstep = stepById.get(cid);
          if (!cstep) continue;
          for (const nxt of getOutgoingStepIds(cstep)) {
            if (nxt !== lockedStep.id && !visitedWithoutLock.has(nxt)) {
              visitedWithoutLock.add(nxt);
              q.push(nxt);
            }
          }
        }
      }
      if (!visitedWithoutLock.has(giverStepId)) {
        errors.push({
          level: 'error',
          code: 'ITEM_ORDER_DEADLOCK',
          target: lockedStep.id,
          message: `Blocage détecté : l’étape « ${lockedStep.titleOverride || lockedStep.id} » exige un objet offert uniquement après elle (« ${giverStepId} »).`,
        });
      }
    });
  }

  // 4. Detect ID conflicts & build automatic clean remap table
  const usedGameIds = new Set(existingGames.map((g) => g.id));
  const usedShortCodes = new Set(
    existingGames.map((g) => (g.shortCode || '').toUpperCase()).filter(Boolean)
  );
  const gameIdRemap = new Map<string, string>();
  const suffix = Math.random().toString(36).slice(2, 6);

  const preparedGames: GameItem[] = rawGames.map((rawG, idx) => {
    const incomingId = String(rawG.id || `game-adv-${Date.now()}-${idx}`);
    let finalId = incomingId;
    if (usedGameIds.has(finalId)) {
      const existing = existingGameById.get(finalId);
      finalId = `${incomingId}-${suffix}`;
      while (usedGameIds.has(finalId)) {
        finalId = `${incomingId}-${Math.random().toString(36).slice(2, 6)}`;
      }
      conflicts.push({
        incomingId,
        incomingTitle: rawG.title || incomingId,
        existingId: existing?.id || incomingId,
        existingTitle: existing?.title || incomingId,
        remappedId: finalId,
      });
    }
    usedGameIds.add(finalId);
    gameIdRemap.set(incomingId, finalId);

    let finalShortCode = (rawG.shortCode || '')
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '');
    if (!finalShortCode || usedShortCodes.has(finalShortCode)) {
      finalShortCode = Math.floor(100000 + Math.random() * 900000).toString();
      while (usedShortCodes.has(finalShortCode)) {
        finalShortCode = Math.floor(100000 + Math.random() * 900000).toString();
      }
    }
    usedShortCodes.add(finalShortCode);

    return {
      ...rawG,
      id: finalId,
      shortCode: finalShortCode,
      title: String(rawG.title || `Jeu ${idx + 1}`),
      description: String(rawG.description || ''),
      gameType: rawG.gameType as GameType,
      creatorName: rawG.creatorName || 'Club Sticky',
      themeColor: rawG.themeColor || 'rose',
      createdAt: typeof rawG.createdAt === 'number' ? rawG.createdAt : Date.now(),
      accessType: rawG.accessType || 'public',
      visibility: 'adventure_only',
      isDraft: rawG.isDraft ?? false,
      data: rawG.data,
    } as GameItem;
  });

  // Update internal cross-references inside games (victory.nextGameId & sequel.nextGameId)
  preparedGames.forEach((g) => {
    if (g.victory?.nextGameId && gameIdRemap.has(g.victory.nextGameId)) {
      g.victory = { ...g.victory, nextGameId: gameIdRemap.get(g.victory.nextGameId)! };
    }
    if (g.sequel?.nextGameId && gameIdRemap.has(g.sequel.nextGameId)) {
      g.sequel = { ...g.sequel, nextGameId: gameIdRemap.get(g.sequel.nextGameId)! };
    }
  });

  // Remap adventure ID if conflict
  const existingAdvById = new Map(existingAdventures.map((a) => [a.id, a]));
  const incomingAdvId = String(rawAdv.id || `adv-${Date.now()}`);
  let finalAdvId = incomingAdvId;
  if (existingAdvById.has(finalAdvId)) {
    const ex = existingAdvById.get(finalAdvId)!;
    finalAdvId = `${incomingAdvId}-${suffix}`;
    conflicts.push({
      incomingId: incomingAdvId,
      incomingTitle: rawAdv.title || incomingAdvId,
      existingId: ex.id,
      existingTitle: ex.title,
      remappedId: finalAdvId,
    });
  }

  // Update all step gameId & requiredGameIds with remapped IDs, and normalize rewardItem cleanly
  const preparedSteps: AdventureStep[] = steps.map((s) => {
    const normalizedReward = normalizeRewardItem(s.rewardItem, s.id);
    return {
      ...s,
      gameId: gameIdRemap.get(s.gameId) || s.gameId,
      ...(normalizedReward ? { rewardItem: normalizedReward } : { rewardItem: undefined }),
      unlockCondition: s.unlockCondition
        ? {
            ...s.unlockCondition,
            requiredGameIds: s.unlockCondition.requiredGameIds?.map(
              (id) => gameIdRemap.get(id) || id
            ),
          }
        : undefined,
    };
  });

  const preparedAdventure: AdventureItem = {
    id: finalAdvId,
    shortCode:
      rawAdv.shortCode ||
      `ADV${Math.floor(1000 + Math.random() * 9000)}`,
    title: String(rawAdv.title || 'Nouvelle aventure'),
    coverImageUrl: rawAdv.coverImageUrl || '',
    description: String(rawAdv.description || ''),
    prologue: rawAdv.prologue || '',
    estimatedDuration: rawAdv.estimatedDuration || '15 à 20 min',
    difficulty: rawAdv.difficulty || 'intermediaire',
    accessType: rawAdv.accessType || 'public',
    clubFormula: rawAdv.clubFormula || '',
    isDraft: rawAdv.isDraft ?? false,
    hideFutureStepTitles: Boolean(rawAdv.hideFutureStepTitles),
    startStepId: rawAdv.startStepId || preparedSteps[0]?.id,
    steps: preparedSteps,
    endings: endings.length > 0 ? endings : undefined,
    epilogue: rawAdv.epilogue || '',
    endingImageUrl: rawAdv.endingImageUrl || '',
    virtualRewardTitle: rawAdv.virtualRewardTitle || '',
    virtualRewardDescription: rawAdv.virtualRewardDescription || '',
    virtualRewardImageUrl: rawAdv.virtualRewardImageUrl || '',
    ...(rawAdv.mapTheme && typeof rawAdv.mapTheme === 'object' ? { mapTheme: { ...rawAdv.mapTheme } } : {}),
    ...(rawAdv.mapBackgroundImageUrl ? { mapBackgroundImageUrl: rawAdv.mapBackgroundImageUrl } : {}),
    ...(rawAdv.mapBackgroundColor ? { mapBackgroundColor: rawAdv.mapBackgroundColor } : {}),
    createdAt: typeof rawAdv.createdAt === 'number' ? rawAdv.createdAt : Date.now(),
    updatedAt: Date.now(),
  };

  const report: AdventureValidationReport = {
    valid: errors.length === 0,
    errors,
    warnings,
    conflicts,
    summary: {
      adventureTitle: preparedAdventure.title,
      stepsCount: preparedSteps.length,
      embeddedGamesCount: preparedGames.length,
      branchesCount,
      endingsCount: endings.length > 0 ? endings.length : 1,
      virtualItemsCount: virtualItemCountSet.size,
      reachableEndingsCount: reachableEndings.size,
    },
  };

  if (!report.valid) {
    return { report };
  }

  return {
    report,
    preparedAdventure,
    preparedGames,
  };
}
